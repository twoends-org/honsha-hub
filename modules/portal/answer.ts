// What the portal's server says to a request. It decides who is let in, and starts nothing by itself: `serve.ts` gives it
// the requests.

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export interface Asked {
  method: string | undefined;
  host: string | undefined;
  url: string | undefined;
  cookie: string | undefined;
  language: string | undefined;
}

export interface Answer {
  status: number;
  headers: Record<string, string>;
  body: string;
  /** Whether the server goes on for it: not for who is refused, nor for the page that says that it ends. */
  keeps: boolean;
}

/** `old` where the person opens the page, `unread` where it asks by itself to be loaded again, `all` where they ask for all. */
export type Which = "unread" | "old" | "all";

export interface Page {
  html: string;
  /** Whether something is still being read, so that the page is out of date soon. */
  isReading: boolean;
  /** Of the readings, as it was made. */
  endedCount: number;
}

export interface Pages {
  /** Reads what is due and gives the page as it is now, without waiting for what it reads. */
  shown(which: Which, language: string | undefined, again: string): Page;
  /** Comes back once a page that was made after so many readings is out of date, or after a while. */
  outOfDate(endedCount: number): Promise<void>;
  ended(language: string | undefined): string;
}

/** The address by which a page asks for the one after it: it ends with how many readings had ended. */
const NEXT = /^reading\/(\d{1,15})$/;

/**
 * It holds where the escape of a page would fail: whatever got in could run nothing, and load nothing. Nor can a page of
 * another address show this one inside it.
 */
const POLICY =
  "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

const HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Content-Security-Policy": POLICY,
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Cross-Origin-Opener-Policy": "same-origin",
};

const secret = (): string => randomBytes(32).toString("base64url");

const digest = (text: string): Buffer => createHash("sha256").update(text).digest();

/** The time that it takes says nothing of how much of the two is alike, nor of how long they are. */
const isSame = (one: string, other: string): boolean => timingSafeEqual(digest(one), digest(other));

const plain = (status: number, body: string, headers: Record<string, string> = {}): Answer => ({
  status,
  headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8", ...headers },
  body: `${body}\n`,
  keeps: status < 400,
});

/** One answer for each request that is not let in, which tells nobody what was wrong with it, nor that a home is here. */
const refused = (): Answer => plain(403, "Refused.");

/** One run of the server, whose key, ticket and path are of no other. */
export class Door {
  readonly #host: string;
  readonly #pages: Pages;
  readonly #endsAfterSeconds: number;
  readonly #key = secret();
  /** Whether the page that comes next is the one that a reading ended with. */
  #hasRead = false;
  /** Null once it was used. */
  #ticket: string | null = secret();
  /**
   * The browser sends a cookie of 127.0.0.1 to every port there. A path that no other server is asked for keeps it from
   * them: it lets nobody in by itself.
   */
  readonly #root = `/${secret()}/`;
  readonly #cookie: string;

  /** The page says that the server ends after so long, a little before it does, while there is who can answer. */
  constructor(port: number, pages: Pages, endsAfterSeconds: number) {
    this.#host = `127.0.0.1:${port}`;
    this.#cookie = `honsha-portal-${port}`;
    this.#pages = pages;
    this.#endsAfterSeconds = endsAfterSeconds;
  }

  /** Lets one browser in, once: it is said in no command line, which other users of the machine can read. */
  get address(): string {
    return `http://${this.#host}/open/${this.#ticket ?? ""}`;
  }

  get isOpened(): boolean {
    return this.#ticket === null;
  }

  /** Null where the browser went elsewhere while its request was held. Nobody waits who is not let in. */
  async respond(asked: Asked, isGone: () => boolean): Promise<Answer | null> {
    const { method, host, url = "", cookie = "" } = asked;
    const endedCount = this.#endedCountIn(url);
    if (endedCount !== null && host === this.#host && method === "GET" && this.#holdsKey(cookie))
      await this.#pages.outOfDate(endedCount);
    return isGone() ? null : this.answer(asked);
  }

  answer({ method, host, url = "", cookie = "", language }: Asked): Answer {
    // Another name for this address is how a page of elsewhere would have the person's browser read this one.
    if (host !== this.#host) return refused();
    if (method !== "GET") return plain(405, "Refused.", { Allow: "GET" });
    if (url.startsWith("/open/")) return this.#open(url.slice("/open/".length));
    if (!this.#holdsKey(cookie)) return refused();
    if (url === this.#root) {
      // What was read first may be old by now, where there are many projects: it would be read again without end.
      const which = this.#hasRead ? "unread" : "old";
      this.#hasRead = false;
      return this.#page(which, language);
    }
    if (url === `${this.#root}reading` || this.#endedCountIn(url) !== null) return this.#whileReading(language);
    if (url === `${this.#root}ended`)
      return { status: 200, headers: HEADERS, body: this.#pages.ended(language), keeps: false };
    if (url === `${this.#root}again`) {
      this.#pages.shown("all", language, "");
      return plain(303, "", { Location: `${this.#root}reading` });
    }
    return plain(404, "There is nothing here.");
  }

  #open(given: string): Answer {
    if (this.#ticket === null || !isSame(given, this.#ticket)) return refused();
    this.#ticket = null;
    // `Lax`, since the browser comes here from a file, and would not send a `Strict` one along to where this leads it.
    const cookie = `${this.#cookie}=${this.#key}; Path=${this.#root}; HttpOnly; SameSite=Lax`;
    return plain(303, "", { Location: this.#root, "Set-Cookie": cookie });
  }

  #endedCountIn(url: string): number | null {
    const [, count] = (url.startsWith(this.#root) && NEXT.exec(url.slice(this.#root.length))) || [];
    return count === undefined ? null : Number(count);
  }

  #holdsKey(cookie: string): boolean {
    const opens = `${this.#cookie}=`;
    const held = cookie.split("; ").find((each) => each.startsWith(opens));
    return held !== undefined && isSame(held.slice(opens.length), this.#key);
  }

  /** It ends at the page's own address: there the person's own reload reads what is old. */
  #whileReading(language: string | undefined): Answer {
    const page = this.#pages.shown("unread", language, `${this.#root}again`);
    if (page.isReading) return this.#given(page);
    this.#hasRead = true;
    return plain(303, "", { Location: this.#root });
  }

  #page(which: Which, language: string | undefined): Answer {
    return this.#given(this.#pages.shown(which, language, `${this.#root}again`));
  }

  /** The browser asks for the next page at once, and shows this one until that comes. */
  #given({ html, isReading, endedCount }: Page): Answer {
    const [seconds, next] = isReading ? [0, `reading/${endedCount}`] : [this.#endsAfterSeconds, "ended"];
    const headers = { ...HEADERS, Refresh: `${seconds}; url=${this.#root}${next}` };
    return { status: 200, headers, body: html, keeps: true };
  }
}
