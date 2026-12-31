// The entries of the backlog: the things to do on the projects, as a tracker holds them, with what an entry's text says
// that it waits for. The home's own commands open and change them, and no command of a project does.

import { createHash } from "node:crypto";
import { type Kept, PRIORITIES, type Priority, type Tracker } from "../../base/module.ts";
import { shown } from "../../base/printing.ts";
import { nameProblem, type Listed } from "../../base/projects.ts";

/** Both limits are in signs, as `signsIn` counts them. */
export const TITLE_LIMIT = 100;
export const WORDS_LIMIT = 32_000;

const DEPENDS = "Depends on:";

const LINE_LIMIT = 60;

export interface Entry extends Kept {
  dependsOn: number[];
  /** Why its line `Depends on:` cannot be read, or null. */
  wrong: string | null;
}

export const statusOf = ({ closed }: Pick<Kept, "closed">): "open" | "done" | "dropped" =>
  closed === null ? "open" : closed.done ? "done" : "dropped";

export function numbered(number: number): string {
  return String(number).padStart(4, "0");
}

export function isPriority(value: string): value is Priority {
  return (PRIORITIES as readonly string[]).includes(value);
}

export function priorityProblem(priority: string): string {
  return `"${priority}" is no priority: an entry is ${PRIORITIES.slice(0, -1).join(", ")} or ${PRIORITIES.at(-1)}`;
}

const codeOf = (sign: string): string => `U+${(sign.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")}`;

/**
 * The signs that turn the direction of a line, and the tags and variation selectors, which no reader shows: with them a
 * line reads as another than the one written, or holds what nobody sees.
 */
const HIDDEN = /[\u202A-\u202E\u2066-\u2069\u{E0000}-\u{E007F}\p{Variation_Selector}]/u;

/** A sign beyond the first plane counts as one, though a text of JavaScript holds it in two units. */
const signsIn = (text: string): number => [...text].length;

function hiddenSign(text: string): string | undefined {
  const sign = HIDDEN.exec(text)?.[0];
  return sign === undefined ? undefined : codeOf(sign);
}

export function entryTitle(given: string): string {
  const title = given.trim();
  if (title === "") throw new Error("an entry takes a title, and what was given is empty");
  // The title goes on a command line and in one line of the list: no control character, and nothing that ends a line.
  if (/[\p{Cc}\p{Zl}\p{Zp}]/u.test(title) || signsIn(title) > TITLE_LIMIT) {
    throw new Error(`a title is one line of ${TITLE_LIMIT} signs at most: longer words go under --intent`);
  }
  const hidden = hiddenSign(title);
  if (hidden !== undefined) {
    throw new Error(
      `the title holds ${hidden}, a sign that turns the direction of a line or that no reader shows: a title holds none`,
    );
  }
  return title;
}

/**
 * Drops the marks of the encoding and makes every line end one, since neither says anything. Throws on what no entry
 * may hold.
 */
export function entryWords(given: string): string {
  const words = given.replaceAll("\uFEFF", "").replace(/\r\n?/g, "\n");
  const control = /(?![\t\n])\p{Cc}/u.exec(words)?.[0];
  if (control !== undefined) {
    throw new Error(
      `the entry's words hold a control sign, ${codeOf(control)}: an entry holds no sign of the kind but tab and line ends`,
    );
  }
  const ending = /[\u2028\u2029]/u.exec(words)?.[0];
  if (ending !== undefined) {
    throw new Error(
      `the entry's words hold ${codeOf(ending)}, which some readers take for a line end: a line of an entry ends with a line end alone`,
    );
  }
  const hidden = hiddenSign(words);
  if (hidden !== undefined) {
    throw new Error(
      `the entry's words hold ${hidden}, a sign that turns the direction of a line or that no reader shows: an entry holds none`,
    );
  }
  if (words.includes("\uFFFD")) {
    throw new Error(
      "the entry's words hold U+FFFD, which stands for bytes that were no UTF-8: write the file as UTF-8",
    );
  }
  const signs = signsIn(words);
  if (signs > WORDS_LIMIT) {
    throw new Error(
      `the entry's words are ${signs.toLocaleString("en")} signs, and an entry holds ${WORDS_LIMIT.toLocaleString("en")} at most`,
    );
  }
  return words;
}

/** The line `Depends on:` comes first, so that no line of the words is read in its place. */
export function textOf(dependsOn: number[], words: string): string {
  const waits = dependsOn.length === 0 ? "none" : dependsOn.map((number) => `#${number}`).join(", ");
  const said = words.trim();
  return `${DEPENDS} ${waits}\n${said === "" ? "" : `\n${said}\n`}`;
}

/** An entry that a hand opened may have no such line. */
function partsOf(text: string): { depends: string | undefined; words: string } {
  const lines = text.split(/\r?\n/);
  const at = lines.findIndex((each) => each.startsWith(DEPENDS));
  return {
    depends: lines[at],
    words: lines
      .filter((_, each) => each !== at)
      .join("\n")
      .trim(),
  };
}

export const wordsIn = (text: string): string => partsOf(text).words;

/** Whole, where `wrong` cuts it: what is written over is said to its end. */
export const dependsIn = (text: string): string => partsOf(text).depends ?? "";

/** The words of an entry as `backlog show` prints them come with that line: it is no part of them. */
export const beginsWithDepends = (words: string): boolean => words.trimStart().startsWith(DEPENDS);

/** An entry with no such line waits for nothing. One in another form is not guessed at: it makes the entry wrong. */
function dependsOf(text: string): Pick<Entry, "dependsOn" | "wrong"> {
  const value = partsOf(text).depends?.slice(DEPENDS.length).trim();
  if (value === undefined || value === "none") return { dependsOn: [], wrong: null };
  const numbers = value.split(",").map((each) => each.trim());
  if (numbers.every((each) => /^#\d+$/.test(each))) {
    return { dependsOn: [...new Set(numbers.map((each) => Number(each.slice(1))))], wrong: null };
  }
  const wrong =
    `its line \`${DEPENDS}\` holds "${shown(value, LINE_LIMIT)}", and not the numbers of entries, as \`#12, #15\`, ` +
    "or `none`";
  return { dependsOn: [], wrong };
}

/** A name that no project can have counts as none. */
export function entryOf(kept: Kept): Entry {
  const { project, text } = kept;
  return {
    ...kept,
    project: project !== null && nameProblem(project) === null ? project : null,
    ...dependsOf(text),
  };
}

/**
 * Whoever gives it read the entry as it stands. The digest is whole, since whoever writes on the host could look for two
 * that share a part.
 */
export const signOf = ({ title, text, project }: Entry): string =>
  createHash("sha256")
    .update(JSON.stringify([title, text, project]))
    .digest("hex");

export function readEntries(tracker: Tracker, which: "open" | "all"): Entry[] {
  return tracker
    .read(which)
    .map(entryOf)
    .toSorted((one, other) => one.number - other.number);
}

function oneOf(tracker: Tracker, number: number): Kept | null {
  try {
    return tracker.one(number);
  } catch (error) {
    throw new Error(`${numbered(number)} was not read from ${tracker.place}: ${(error as Error).message}`, {
      cause: error,
    });
  }
}

/** As the tracker holds it, which is what a rewriting is held against. */
export function readKept(tracker: Tracker, number: number): Kept {
  const found = oneOf(tracker, number);
  if (found === null) {
    throw new Error(`${numbered(number)} is of something else in ${tracker.place}, as a pull request, and no entry`);
  }
  return found;
}

export const readEntry = (tracker: Tracker, number: number): Entry => entryOf(readKept(tracker, number));

const changedBy = (number: number, option: string, whatItDoes: string): string =>
  `\`honsha-hub backlog change ${number} ${option}\` ${whatItDoes}, with the sign that \`honsha-hub backlog show ${number}\` prints`;

export const waitsAnew = (number: number): string =>
  changedBy(number, "--after <number>", "says anew what it waits for, or `none`");

export const unsorted = (number: number): string =>
  `nothing names one project for it. ${changedBy(number, "--project <project>", "gives it one")}`;

export const unmanaged = (number: number): string =>
  `\`honsha-hub projects add\` takes that in, or ${changedBy(number, "--project <project>", "gives it another")}`;

export const unreadable = (number: number): string => changedBy(number, "--after <number>", "writes it again");

export function folderOf(entry: Entry, projects: Listed[]): { project: string; folder: string } {
  const four = numbered(entry.number);
  if (entry.project === null) {
    throw new Error(`${four} is to sort: ${unsorted(entry.number)}`);
  }
  const folder = projects.find(({ name }) => name === entry.project)?.path;
  if (folder === undefined) {
    throw new Error(
      `${four} is of ${entry.project}, which the home does not manage: \`honsha-hub projects add\` takes it in`,
    );
  }
  if (folder === null) {
    throw new Error(
      `${four} is of ${entry.project}, whose folder on this machine is not said: ` +
        `\`honsha-hub projects add <folder> ${entry.project}\` says it`,
    );
  }
  return { project: entry.project, folder };
}

export function waitsFor(entry: Entry, entries: Entry[]): number[] {
  return entry.dependsOn.filter((number) => entries.some((each) => each.number === number && each.closed === null));
}

/**
 * Asks the tracker for each entry by itself: a host's list follows a write by a moment, and may lack one just opened or
 * hold one just closed. A number that the host gave to nothing is an error, since whoever wrote it meant some entry.
 */
export function stillWaitsFor(tracker: Tracker, { number, dependsOn }: Entry): number[] {
  try {
    return dependsOn.filter((each) => oneOf(tracker, each)?.closed === null);
  } catch (error) {
    throw new Error(
      `${numbered(number)} names in its line \`${DEPENDS}\` what cannot be asked for: ${(error as Error).message}. Where that is ` +
        `no entry, ${waitsAnew(number)}`,
      { cause: error },
    );
  }
}

/**
 * The entries by which one of `after` waits for `number`, that one first, or null where none does. `entries` holds the
 * closed ones too: one that is opened again waits for what it names.
 */
export function wayBack(number: number, after: Entry[], entries: Entry[]): number[] | null {
  const known = new Map([...entries, ...after].map((each) => [each.number, each]));
  /** Each entry that was reached, and the one that named it first: the loop goes on to those that it adds. */
  const reachedBy = new Map<number, number | null>(after.map((each) => [each.number, null]));
  for (const reached of reachedBy.keys()) {
    const dependsOn = known.get(reached)?.dependsOn ?? [];
    if (dependsOn.includes(number)) {
      const way: number[] = [];
      for (let at: number | null = reached; at !== null; at = reachedBy.get(at) ?? null) way.push(at);
      return way.toReversed();
    }
    for (const each of dependsOn) if (!reachedBy.has(each)) reachedBy.set(each, reached);
  }
  return null;
}

export function inOrder(entries: Entry[]): Entry[] {
  const rank = (entry: Entry): number =>
    entry.closed === null ? PRIORITIES.indexOf(entry.priority) : PRIORITIES.length;
  return entries.toSorted((one, other) => rank(one) - rank(other) || one.number - other.number);
}

/** `entries` holds every open entry: one of `among` may wait for another that is not in `among`. */
export function nextOf(entries: Entry[], among: Entry[]): Entry | undefined {
  return inOrder(among).find(
    (entry) => entry.closed === null && !entry.started && entry.wrong === null && waitsFor(entry, entries).length === 0,
  );
}
