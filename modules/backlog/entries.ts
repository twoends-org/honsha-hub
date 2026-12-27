// The entries of the backlog: the things to do on the projects, as a tracker holds them, with what an entry's text says
// that it waits for. The home's own commands open and change them, and no command of a project does.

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
export const signsIn = (text: string): number => [...text].length;

export function hiddenSign(text: string): string | undefined {
  const sign = HIDDEN.exec(text)?.[0];
  return sign === undefined ? undefined : codeOf(sign);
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

/**
 * Reads the first line that begins `Depends on:`; an entry that a hand opened may have none, and waits for nothing. A
 * line in another form is not guessed at: it makes the entry wrong.
 */
function dependsOf(text: string): Pick<Entry, "dependsOn" | "wrong"> {
  const line = text.split(/\r?\n/).find((each) => each.startsWith(DEPENDS));
  const value = line?.slice(DEPENDS.length).trim();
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

export function readEntry(tracker: Tracker, number: number): Entry {
  const found = oneOf(tracker, number);
  if (found === null) {
    throw new Error(`${numbered(number)} is of something else in ${tracker.place}, as a pull request, and no entry`);
  }
  return entryOf(found);
}

export const unsorted = (byHand: string): string => `nothing names one project for it, as ${byHand} does`;

export function folderOf(entry: Entry, projects: Listed[]): { project: string; folder: string } {
  const four = numbered(entry.number);
  if (entry.project === null) {
    throw new Error(
      `${four} is to sort: nothing names one project for it. \`honsha-hub backlog\` says how one is given`,
    );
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
        "no entry, a hand takes it out of the line on the host",
      { cause: error },
    );
  }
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
