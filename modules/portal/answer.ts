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
}

/** `old` where the person opens the page, `unread` where it asks by itself to be loaded again, `all` where they ask for all. */
export type Which = "unread" | "old" | "all";

export interface Page {
  html: string;
  /** Whether something is still being read, so that the page is out of date soon. */
  isReading: boolean;
}

/** Reads what is due and gives the page as it is now, without waiting for what it reads. */
export type Shown = (which: Which, language: string | undefined, again: string) => Page;

const RELOAD_SECONDS = 2;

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
});

/** One answer for each request that is not let in, which tells nobody what was wrong with it, nor that a home is here. */
const refused = (): Answer => plain(403, "Refused.");

/** One run of the server. What opens it is in memory alone, and goes with it. */
export class Door {
  readonly #host: string;
  readonly #shown: Shown;
  readonly #key = secret();
  /** Null once it was used. */
  #ticket: string | null = secret();
  /**
   * The browser sends a cookie of 127.0.0.1 to every port there. A path that no other server is asked for keeps it from
   * them: it lets nobody in by itself.
   */
  readonly #root = `/${secret()}/`;
  readonly #cookie: string;

  constructor(port: number, shown: Shown) {
    this.#host = `127.0.0.1:${port}`;
    this.#cookie = `honsha-portal-${port}`;
    this.#shown = shown;
  }

  /** Lets one browser in, once: it is said in no command line, which other users of the machine can read. */
  get address(): string {
    return `http://${this.#host}/open/${this.#ticket ?? ""}`;
  }

  get isOpened(): boolean {
    return this.#ticket === null;
  }

  answer({ method, host, url = "", cookie = "", language }: Asked): Answer {
    // Another name for this address is how a page of elsewhere would have the person's browser read this one.
    if (host !== this.#host) return refused();
    if (method !== "GET") return plain(405, "Refused.", { Allow: "GET" });
    if (url.startsWith("/open/")) return this.#open(url.slice("/open/".length));
    if (!this.#holdsKey(cookie)) return refused();
    if (url === this.#root) return this.#page("old", language);
    if (url === `${this.#root}reading`) return this.#page("unread", language);
    if (url === `${this.#root}again`) {
      this.#shown("all", language, "");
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

  #holdsKey(cookie: string): boolean {
    const opens = `${this.#cookie}=`;
    const held = cookie.split("; ").find((each) => each.startsWith(opens));
    return held !== undefined && isSame(held.slice(opens.length), this.#key);
  }

  #page(which: Which, language: string | undefined): Answer {
    const { html, isReading } = this.#shown(which, language, `${this.#root}again`);
    const reload = { Refresh: `${RELOAD_SECONDS}; url=${this.#root}reading` };
    return { status: 200, headers: { ...HEADERS, ...(isReading ? reload : {}) }, body: html };
  }
}
