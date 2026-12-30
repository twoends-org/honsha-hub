// The last answer of each source for each project, in the memory of the server, with when it came. Asking for one waits for
// nothing: what is old is read again behind it.

import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { failure } from "../../base/plugin.ts";
import type { Seen, Source } from "./look.ts";
import { type Standing, unknown } from "./standing.ts";

export interface Reading<What> {
  /** Null where it was never read. */
  last: { at: Date; what: What } | null;
  isReading: boolean;
}

export type Look = <Of extends Source>(source: Of, folder: string) => Promise<Seen[Of]>;

/** What is younger is not read again but where the person asks. */
const FRESH_MS = 60_000;

/**
 * How many programs of each source run at once: one that reads how a project stands runs two commands of Honsha's, and the
 * machine is the person's. The changes, which come at once, wait for none of these.
 */
const AT_ONCE: Record<Source, number> = { standing: 3, changes: 3 };

const LOOK = fileURLToPath(new URL("./look.ts", import.meta.url));

/** Each step of the program has a limit of its own: this one is for where several of them come near it. */
const LOOK_MS = 200_000;

const failed = <Of extends Source>(source: Of, why: string): Seen[Of] => {
  const said = unknown(null, "failed", why);
  const nothing: Standing = {
    vulnerabilities: 0,
    alerts: 0,
    reviews: 0,
    open: 0,
    unknown: [said],
    isCodeUnread: false,
  };
  return { standing: nothing, changes: { unknown: said } }[source] as Seen[Of];
};

/** Where the program fails, that is what is said of the project. */
export const lookWith =
  (program: readonly string[], limitMs = LOOK_MS): Look =>
  (source, folder) =>
    new Promise((resolve) => {
      const [name = "", ...words] = [...program, source, folder];
      // No folder of a project is held by a program that waits, nor one of the plugin's by the server.
      const child = spawn(name, words, { cwd: homedir(), windowsHide: true, timeout: limitMs });
      const printed = { stdout: "", stderr: "" };
      for (const stream of ["stdout", "stderr"] as const) {
        child[stream].setEncoding("utf8").on("data", (text: string) => {
          printed[stream] += text;
        });
      }
      child.on("error", (error) => resolve(failed(source, error.message)));
      child.on("close", (status) => {
        if (child.killed)
          resolve(failed(source, `it was stopped, since it had not ended in ${limitMs / 1000} seconds`));
        else if (status !== 0) resolve(failed(source, failure(printed.stderr)));
        else resolve(JSON.parse(printed.stdout) as Seen[typeof source]);
      });
    });

export class Readings {
  readonly #look: Look;
  readonly #now: () => Date;
  readonly #held = new Map<string, Reading<Seen[Source]>>();
  readonly #waiting: Record<Source, (() => Promise<void>)[]> = { standing: [], changes: [] };
  readonly #running: Record<Source, number> = { standing: 0, changes: 0 };

  constructor(look: Look = lookWith([process.execPath, LOOK]), now: () => Date = () => new Date()) {
    this.#look = look;
    this.#now = now;
  }

  of<Of extends Source>(source: Of, folder: string): Reading<Seen[Of]> {
    return this.#at(source, folder) as Reading<Seen[Of]>;
  }

  /** `unread` reads what was never read alone, `old` what is no longer fresh too, and `all` whatever is not being read. */
  read(folder: string, which: "unread" | "old" | "all"): void {
    for (const source of ["changes", "standing"] as const) {
      const reading = this.#at(source, folder);
      if (reading.isReading || !this.#isDue(reading, which)) continue;
      reading.isReading = true;
      this.#waiting[source].push(async () => {
        const what = await this.#look(source, folder);
        reading.last = { at: this.#now(), what };
        reading.isReading = false;
      });
      this.#next(source);
    }
  }

  #isDue({ last }: Reading<unknown>, which: "unread" | "old" | "all"): boolean {
    if (last === null || which === "all") return true;
    return which === "old" && this.#now().getTime() - last.at.getTime() >= FRESH_MS;
  }

  #at(source: Source, folder: string): Reading<Seen[Source]> {
    const key = `${source} ${folder}`;
    const held = this.#held.get(key) ?? { last: null, isReading: false };
    this.#held.set(key, held);
    return held;
  }

  #next(source: Source): void {
    if (this.#running[source] >= AT_ONCE[source]) return;
    const run = this.#waiting[source].shift();
    if (run === undefined) return;
    this.#running[source] += 1;
    void run().finally(() => {
      this.#running[source] -= 1;
      this.#next(source);
    });
  }
}
