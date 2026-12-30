// The last answer of each source for each project, with when it came: in the memory of the server, and in the file from which
// the next portal begins. Asking for one waits for nothing: what is old is read again behind it.

import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { failure } from "../../base/plugin.ts";
import { wordsOf } from "../../base/printing.ts";
import type { Which } from "./answer.ts";
import { type Failure, type Kept, type KeptAnswer, ONCE, PATIENT, readKept, writeKept } from "./kept.ts";
import { failed, type Seen, type Source } from "./look.ts";
import { failureOf, type Unknown, withFound } from "./standing.ts";

export interface Reading<What> {
  /** Null where it was never read. */
  last: { at: Date; what: What } | null;
  /** The reading that came after the last answer, and did not take its place. */
  failed: Failure | null;
  isReading: boolean;
}

export type Look = <Of extends Source>(source: Of, folder: string) => Promise<Seen[Of]>;

const SOURCES = ["changes", "standing", "settings"] as const;

const MINUTE_MS = 60_000;

/**
 * What was asked for less than this ago is not read again but where the person asks. How a project stands takes some five
 * requests to GitHub, and its settings some four, of the 5000 an hour that GitHub allows an account: with twenty projects, a
 * portal opened again and again stays under a tenth of them. The changes ask nobody.
 */
const FRESH_MS: Record<Source, number> = {
  standing: 15 * MINUTE_MS,
  settings: 24 * 60 * MINUTE_MS,
  changes: MINUTE_MS,
};

/** For the settings, where not all is known: what kept it from being known, as a plugin that is too old, may be gone today. */
const FRESH_IN_PART_MS = 15 * MINUTE_MS;

/** For how long one request waits for a reading to end: a browser gives up on one that is never answered. */
const HOLD_MS = 25_000;

/** What ends so soon after another is shown with it. */
const TOGETHER_MS = 250;

/**
 * How many programs of each source run at once: one that reads how a project stands, or its settings, runs two commands of
 * Honsha's, of which one asks GitHub two things at once, and the machine is the person's. The changes, which come at once, wait
 * for none of these.
 */
const AT_ONCE: Record<Source, number> = { standing: 3, settings: 2, changes: 3 };

const LOOK = fileURLToPath(new URL("./look.ts", import.meta.url));

/** Each step of the program has a limit of its own: this one is for where several of them come near it. */
const LOOK_MS = 200_000;

/** How often a portal looks whether another has ended a reading. */
const LOOK_AGAIN_MS = 500;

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

const freshFor = (source: Source, what: Seen[Source], after: Failure | null): number =>
  after === null && unknownsIn(what).length === 0 ? FRESH_MS[source] : Math.min(FRESH_MS[source], FRESH_IN_PART_MS);

interface Place {
  source: Source;
  folder: string;
}

const keyOf = ({ source, folder }: Place): string => `${source} ${folder}`;

const NOTHING = { last: null, failed: null, begun: null };

export class Readings {
  readonly #file: string;
  readonly #look: Look;
  readonly #now: () => Date;
  readonly #held = new Map<string, Reading<Seen[Source]>>();
  readonly #waiting: Record<Source, (() => Promise<void>)[]> = { standing: [], settings: [], changes: [] };
  readonly #running: Record<Source, number> = { standing: 0, settings: 0, changes: 0 };
  /** When each reading began that this portal has not ended. */
  readonly #begun = new Map<string, Date>();
  /** What the person asked to have read, whatever its age, and has not begun. */
  readonly #wanted = new Set<string>();
  readonly #wakes = new Set<() => void>();
  #folders = new Set<string>();
  /** The folders that the file had when this portal took it in or wrote it last. */
  #inFile = new Set<string>();
  #endedCount = 0;
  #notKept: string | null = null;

  constructor(file: string, look: Look = lookWith([process.execPath, LOOK]), now: () => Date = () => new Date()) {
    this.#file = file;
    this.#look = look;
    this.#now = now;
  }

  get endedCount(): number {
    return this.#endedCount;
  }

  /** Why, in English, the last answers could not be written. */
  get notKept(): string | null {
    return this.#notKept;
  }

  of<Of extends Source>(source: Of, folder: string): Reading<Seen[Of]> {
    return this.#at({ source, folder }) as Reading<Seen[Of]>;
  }

  /** Takes in what any portal kept of these folders, and has the file forget every other: they are all of the list. */
  takeIn(folders: string[]): void {
    this.#folders = new Set(folders);
    const kept = this.#readFile();
    this.#inFile = new Set(kept.keys());
    for (const folder of folders) for (const source of SOURCES) this.#take({ source, folder }, kept);
    const others = [...kept.keys()].filter((folder) => !this.#folders.has(folder));
    for (const folder of others) kept.delete(folder);
    if (others.length > 0 || this.#notKept !== null) this.#write(kept);
  }

  /** `unread` reads what was never read alone, `old` what is no longer fresh too, and `all` whatever is not being read. */
  read(folder: string, which: Which): void {
    this.#folders.add(folder);
    for (const source of SOURCES) {
      const place = { source, folder };
      const reading = this.#at(place);
      if (which === "all" && !this.#begun.has(keyOf(place))) this.#wanted.add(keyOf(place));
      if (reading.isReading || !this.#isDue(source, reading, which)) continue;
      reading.isReading = true;
      this.#waiting[source].push(() => this.#run(place));
      this.#next(source);
    }
  }

  /** Comes back once more readings ended than `seen`, or none is left to end, or after a while. */
  async next(seen: number): Promise<void> {
    if (this.#endedCount !== seen || ![...this.#held.values()].some(({ isReading }) => isReading)) return;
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

  /** A time still to come, as after the clock was set back, counts as long past. */
  #since(at: Date | null): number {
    const ms = at === null ? Infinity : this.#now().getTime() - at.getTime();
    return ms < 0 ? Infinity : ms;
  }

  /** Of the last reading, also where that one failed. */
  #ageOf({ last, failed: after }: Pick<Reading<unknown>, "last" | "failed">): number {
    return this.#since((after ?? last)?.at ?? null);
  }

  #isDue(source: Source, reading: Reading<Seen[Source]>, which: Which): boolean {
    if (reading.last === null || which === "all") return true;
    return which === "old" && this.#ageOf(reading) >= freshFor(source, reading.last.what, reading.failed);
  }

  #at(place: Place): Reading<Seen[Source]> {
    const held = this.#held.get(keyOf(place)) ?? { last: null, failed: null, isReading: false };
    this.#held.set(keyOf(place), held);
    return held;
  }

  /** The file holds a newer one where another portal read it since. */
  #take({ source, folder }: Place, kept: Kept): void {
    const reading = this.#at({ source, folder });
    const there: KeptAnswer<Seen[Source]> = kept.get(folder)?.[source] ?? NOTHING;
    if (there.last !== null && (reading.last === null || this.#ageOf(there) < this.#ageOf(reading)))
      Object.assign(reading, { last: there.last, failed: there.failed });
  }

  /** What another portal reads, or read while this waited for its turn, is not asked for twice. */
  async #run(place: Place): Promise<void> {
    if (this.#isLeftToAnother(place)) await this.#endedElsewhere(place);
    const reading = this.#at(place);
    const kept = this.#readFile();
    this.#take(place, kept);
    if (this.#isDue(place.source, reading, this.#wanted.delete(keyOf(place)) ? "all" : "old")) {
      this.#begun.set(keyOf(place), this.#now());
      this.#write(kept);
      const what = await this.#look(place.source, place.folder);
      this.#begun.delete(keyOf(place));
      this.#end(place, what);
    }
    reading.isReading = false;
    this.#endedCount += 1;
    for (const wake of this.#wakes) wake();
  }

  /** One that began longer ago than a reading may take was left by a portal that is gone. */
  #isLeftToAnother({ source, folder }: Place): boolean {
    if (this.#wanted.has(keyOf({ source, folder }))) return false;
    return this.#since(this.#readFile().get(folder)?.[source]?.begun ?? null) < LOOK_MS;
  }

  async #endedElsewhere(place: Place): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, LOOK_AGAIN_MS));
    if (this.#isLeftToAnother(place)) await this.#endedElsewhere(place);
  }

  #end(place: Place, what: Seen[Source]): void {
    const reading = this.#at(place);
    const kept = this.#readFile();
    this.#take(place, kept);
    const { last } = reading;
    const at = this.#now();
    const cause = last === null ? null : failureOf(unknownsIn(last.what), unknownsIn(what));
    if (last === null || cause === null) Object.assign(reading, { last: { at, what }, failed: null });
    else {
      reading.failed = { at, ...cause };
      if ("open" in last.what && "open" in what) reading.last = { ...last, what: withFound(last.what, what) };
    }
    this.#write(kept, place);
  }

  get #tries(): number {
    return this.#notKept === null ? PATIENT : ONCE;
  }

  #readFile(): Kept {
    return readKept(this.#file, this.#tries);
  }

  /** Where the file lost a folder, a portal that was opened since took it out: the list has it no longer. */
  #stillListed(kept: Kept): string[] {
    if (kept.size === 0) return [...this.#folders];
    return [...this.#folders].filter((folder) => kept.has(folder) || !this.#inFile.has(folder));
  }

  /**
   * Puts in the file, as it was just read, what this portal knows better. The page says why it failed: what was
   * read is shown all the same.
   */
  #write(kept: Kept, ended?: Place): void {
    for (const folder of this.#stillListed(kept))
      for (const source of SOURCES) {
        const place = { source, folder };
        const [own, there] = [this.#at(place), kept.get(folder)?.[source] ?? NOTHING];
        const isOver = ended !== undefined && keyOf(ended) === keyOf(place);
        const isNewer = isOver || there.last === null || this.#ageOf(own) < this.#ageOf(there);
        const { last, failed: after } = isNewer ? own : there;
        const begun = this.#begun.get(keyOf(place)) ?? (isOver ? null : there.begun);
        if (last !== null || begun !== null)
          kept.set(folder, { ...kept.get(folder), [source]: { last, failed: after, begun } });
      }
    try {
      writeKept(this.#file, kept, this.#tries);
      this.#notKept = null;
      for (const folder of kept.keys()) this.#inFile.add(folder);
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
