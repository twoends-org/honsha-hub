// The last answer of each source for each project, with when it came: in the memory of the server, and in the file from which
// the next portal begins. Asking for one waits for nothing: what is old is read again behind it.

import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { failure } from "../../base/plugin.ts";
import { wordsOf } from "../../base/printing.ts";
import type { Which } from "./answer.ts";
import { type Failure, type KeptAnswer, readKept, writeKept } from "./kept.ts";
import { failed, type Seen, type Source } from "./look.ts";
import { lost, type Unknown } from "./standing.ts";

export interface Reading<What> {
  /** Null where it was never read. */
  last: { at: Date; what: What } | null;
  /** The reading that came after the last answer, and did not take its place. */
  failed: Failure | null;
  isReading: boolean;
}

export type Look = <Of extends Source>(source: Of, folder: string) => Promise<Seen[Of]>;

const SOURCES = ["changes", "standing"] as const;

/**
 * What was asked for less than this ago is not read again but where the person asks. How a project stands takes some ten
 * requests to GitHub, which allows an account 5000 an hour: with twenty projects, a portal opened again and again stays
 * under a fifth of them. The changes ask nobody.
 */
const FRESH_MS: Record<Source, number> = { standing: 15 * 60_000, changes: 60_000 };

/** For how long one request waits for a reading to end: a browser gives up on one that is never answered. */
const HOLD_MS = 25_000;

/** What ends so soon after another is shown with it. */
const TOGETHER_MS = 250;

/**
 * How many programs of each source run at once: one that reads how a project stands runs two commands of Honsha's, and the
 * machine is the person's. The changes, which come at once, wait for none of these.
 */
const AT_ONCE: Record<Source, number> = { standing: 3, changes: 3 };

const LOOK = fileURLToPath(new URL("./look.ts", import.meta.url));

/** Each step of the program has a limit of its own: this one is for where several of them come near it. */
const LOOK_MS = 200_000;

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

const unknownsIn = (what: Seen[Source]): Unknown[] => {
  if (!("unknown" in what)) return [];
  return Array.isArray(what.unknown) ? what.unknown : [what.unknown];
};

/** Of a reading that failed too: it asked as much as another. */
const askedAt = ({ last, failed: after }: Pick<Reading<unknown>, "last" | "failed">): number =>
  (after ?? last)?.at.getTime() ?? -Infinity;

interface Place {
  source: Source;
  folder: string;
}

export class Readings {
  readonly #file: string;
  readonly #look: Look;
  readonly #now: () => Date;
  readonly #held = new Map<string, Reading<Seen[Source]>>();
  readonly #waiting: Record<Source, (() => Promise<void>)[]> = { standing: [], changes: [] };
  readonly #running: Record<Source, number> = { standing: 0, changes: 0 };
  /** What the file lacks: more than the last answer where it could not be written. */
  readonly #unwritten = new Map<string, Place>();
  readonly #wakes = new Set<() => void>();
  #ended = 0;
  #notKept: string | null = null;

  /** `file` is where the last answers are kept. */
  constructor(file: string, look: Look = lookWith([process.execPath, LOOK]), now: () => Date = () => new Date()) {
    this.#file = file;
    this.#look = look;
    this.#now = now;
  }

  /** How many readings ended. */
  get ended(): number {
    return this.#ended;
  }

  /** Why the last answers could not be kept, where they could not. */
  get notKept(): string | null {
    return this.#notKept;
  }

  of<Of extends Source>(source: Of, folder: string): Reading<Seen[Of]> {
    return this.#at({ source, folder }) as Reading<Seen[Of]>;
  }

  /** Takes in what any portal kept of these folders, and has the file forget every other: they are all of the list. */
  takeIn(folders: string[]): void {
    const kept = readKept(this.#file);
    for (const folder of folders)
      for (const source of SOURCES) this.#take({ source, folder }, kept.get(folder)?.[source]);
    const others = [...kept.keys()].filter((folder) => !folders.includes(folder));
    if (others.length === 0) return;
    for (const folder of others) kept.delete(folder);
    this.#keep(() => writeKept(this.#file, kept));
  }

  /** `unread` reads what was never read alone, `old` what is no longer fresh too, and `all` whatever is not being read. */
  read(folder: string, which: Which): void {
    for (const source of SOURCES) {
      const reading = this.#at({ source, folder });
      if (reading.isReading || !this.#isDue(source, reading, which)) continue;
      reading.isReading = true;
      this.#waiting[source].push(async () => this.#end({ source, folder }, await this.#look(source, folder)));
      this.#next(source);
    }
  }

  /** Comes back once more readings ended than `seen`, or none is left to end, or after a while. */
  async next(seen: number): Promise<void> {
    if (this.#ended !== seen || ![...this.#held.values()].some(({ isReading }) => isReading)) return;
    await new Promise<void>((resolve) => {
      const wake = (): void => {
        clearTimeout(late);
        this.#wakes.delete(wake);
        setTimeout(resolve, TOGETHER_MS);
      };
      const late = setTimeout(wake, HOLD_MS);
      this.#wakes.add(wake);
    });
  }

  #isDue(source: Source, reading: Reading<unknown>, which: Which): boolean {
    if (reading.last === null || which === "all") return true;
    const age = this.#now().getTime() - askedAt(reading);
    // One of the future was kept before the clock was set back.
    return which === "old" && (age < 0 || age >= FRESH_MS[source]);
  }

  #at({ source, folder }: Place): Reading<Seen[Source]> {
    const key = `${source} ${folder}`;
    const held = this.#held.get(key) ?? { last: null, failed: null, isReading: false };
    this.#held.set(key, held);
    return held;
  }

  /** The file holds a newer one where another portal read it since. */
  #take(place: Place, kept: KeptAnswer<Seen[Source]> | undefined): void {
    const reading = this.#at(place);
    if (kept !== undefined && askedAt(kept) > askedAt(reading)) Object.assign(reading, kept);
  }

  #end(place: Place, what: Seen[Source]): void {
    const reading = this.#at(place);
    const kept = readKept(this.#file);
    this.#take(place, kept.get(place.folder)?.[place.source]);
    const at = this.#now();
    const why = reading.last === null ? null : lost(unknownsIn(reading.last.what), unknownsIn(what));
    if (why === null) Object.assign(reading, { last: { at, what }, failed: null });
    else reading.failed = { at, why };
    reading.isReading = false;
    this.#unwritten.set(`${place.source} ${place.folder}`, place);
    this.#keep(() => {
      for (const each of this.#unwritten.values()) {
        const { last, failed: after } = this.#at(each);
        kept.set(each.folder, { ...kept.get(each.folder), [each.source]: { last, failed: after } });
      }
      writeKept(this.#file, kept);
      this.#unwritten.clear();
    });
    this.#ended += 1;
    for (const wake of this.#wakes) wake();
  }

  /** The page says why it failed: what was read is shown all the same. */
  #keep(write: () => void): void {
    try {
      write();
      this.#notKept = null;
    } catch (error) {
      this.#notKept = wordsOf(error);
    }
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
