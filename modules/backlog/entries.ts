// The entries of the backlog: the things to do on the projects, as a tracker holds them, with what an entry's text says
// that it waits for. The hub's own commands open and change them, and no command of a project does.

import { type Kept, PRIORITIES, type Priority, type Tracker } from "../../base/module.ts";
import { shown } from "../../base/printing.ts";
import { nameProblem, type Listed } from "../../base/projects.ts";

/** The signs that an entry's title holds at most. */
export const TITLE_LIMIT = 100;
/** The signs that an entry's words hold at most. */
export const WORDS_LIMIT = 32_000;

/** What opens the line of an entry's text that says which entries are to close before it. */
const DEPENDS = "Depends on:";

/** How much of a line that cannot be read is shown. */
const LINE_LIMIT = 60;

export interface Entry extends Kept {
  /** The numbers of the entries that are to close before this one. */
  dependsOn: number[];
  /** What is wrong with it, where its text names what it waits for in a form that the hub cannot read. */
  wrong: string | null;
}

/** How a thing to do stands, in a word. */
export const statusOf = ({ closed }: Pick<Kept, "closed">): "open" | "done" | "dropped" =>
  closed === null ? "open" : closed.done ? "done" : "dropped";

/** A number as the backlog says it. */
export function numbered(number: number): string {
  return String(number).padStart(4, "0");
}

export function isPriority(value: string): value is Priority {
  return (PRIORITIES as readonly string[]).includes(value);
}

export function priorityProblem(priority: string): string {
  return `"${priority}" is no priority: an entry is ${PRIORITIES.slice(0, -1).join(", ")} or ${PRIORITIES.at(-1)}`;
}

/** A sign's code, as `U+001B`. */
const codeOf = (sign: string): string => `U+${(sign.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")}`;

/**
 * The signs that turn the direction of a line, its overrides and its isolates, and the tags and the selectors of a
 * variation, which no reader shows: with them a line reads as another than the one written, or holds what nobody
 * sees. The commands that print an entry escape them.
 */
const HIDDEN = /[\u202A-\u202E\u2066-\u2069\u{E0000}-\u{E007F}\p{Variation_Selector}]/u;

/** How many signs a text holds: one beyond the first plane is one, though a text of JavaScript holds it in two units. */
export const signsIn = (text: string): number => [...text].length;

/** The code of the first sign of a text that turns the direction of a line or that no reader shows, where it holds one. */
export function hiddenSign(text: string): string | undefined {
  const sign = HIDDEN.exec(text)?.[0];
  return sign === undefined ? undefined : codeOf(sign);
}

/**
 * The words of a new entry as its text holds them, or what in them no entry holds. A mark of the encoding is dropped
 * wherever it stands and every line end is made one, since neither says anything; a control sign, a separator of lines
 * or paragraphs, which some readers take for a line end, a sign that turns the direction of a line or that no reader
 * shows, the sign that stands for bytes that were no UTF-8, and words beyond the limit are refused.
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

/**
 * The text of a new entry: the line that says which entries are to close before it, then its words as they
 * were given. That line is the first, so that no line of the words is read in its place.
 */
export function textOf(dependsOn: number[], words: string): string {
  const waits = dependsOn.length === 0 ? "none" : dependsOn.map((number) => `#${number}`).join(", ");
  const said = words.trim();
  return `${DEPENDS} ${waits}\n${said === "" ? "" : `\n${said}\n`}`;
}

/**
 * What a text says that the entry waits for: the numbers of the first line that begins `Depends on:`, written as
 * `#12, #15`, each once, or none where it says `none` or the text has no such line, as that of an entry that a hand opened.
 * A line in another form is not guessed at: the entry is wrong, and says how.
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

/** An entry from what the tracker holds. A name that is no project's names none. */
export function entryOf(kept: Kept): Entry {
  const { project, text } = kept;
  return {
    ...kept,
    project: project !== null && nameProblem(project) === null ? project : null,
    ...dependsOf(text),
  };
}

/** The entries of a tracker, the open ones or all, by their numbers. */
export function readEntries(tracker: Tracker, which: "open" | "all"): Entry[] {
  return tracker
    .read(which)
    .map(entryOf)
    .toSorted((one, other) => one.number - other.number);
}

/** What a tracker holds under a number, or null where the host gave the number to something else. */
function oneOf(tracker: Tracker, number: number): Kept | null {
  try {
    return tracker.one(number);
  } catch (error) {
    throw new Error(`${numbered(number)} was not read from ${tracker.place}: ${(error as Error).message}`, {
      cause: error,
    });
  }
}

/** One entry of a tracker, by its number. A number that the host gave to something else, or to nothing, is none. */
export function readEntry(tracker: Tracker, number: number): Entry {
  const found = oneOf(tracker, number);
  if (found === null) {
    throw new Error(`${numbered(number)} is of something else in ${tracker.place}, as a pull request, and no entry`);
  }
  return entryOf(found);
}

/** Why an entry with no project is to sort. */
export const unsorted = (byHand: string): string => `nothing names one project for it, as ${byHand} does`;

/**
 * The project of an entry and that project's folder, where the entry's session starts, or the error that says why
 * the hub knows none: nothing names one project, or the one that it names is none of the hub's.
 */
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
      `${four} is of ${entry.project}, which the hub does not manage: \`honsha-hub projects add\` takes it in`,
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

/** The numbers of the entries that an entry still waits for: those that it depends on and that are open. */
export function waitsFor(entry: Entry, entries: Entry[]): number[] {
  return entry.dependsOn.filter((number) => entries.some((each) => each.number === number && each.closed === null));
}

/**
 * The entries that an entry still waits for, each asked of its tracker now, by itself: a host's list follows a write by a
 * moment, and may lack one that was just opened or hold one that was just closed. A number that the host gave to nothing
 * is an error: whoever wrote it meant some entry.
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

/**
 * The entries in the order of the list: the open ones by priority, high first, and by number within a priority; then
 * the closed ones, by number.
 */
export function inOrder(entries: Entry[]): Entry[] {
  const rank = (entry: Entry): number =>
    entry.closed === null ? PRIORITIES.indexOf(entry.priority) : PRIORITIES.length;
  return entries.toSorted((one, other) => rank(one) - rank(other) || one.number - other.number);
}

/**
 * The next entry to do among `among`: the first open one, in the order of the list, that no session was started for,
 * that is not wrong and that waits for no entry of `entries`, which holds every open one. None where nothing is open,
 * or where every open one is started, wrong or waits.
 */
export function nextOf(entries: Entry[], among: Entry[]): Entry | undefined {
  return inOrder(among).find(
    (entry) => entry.closed === null && !entry.started && entry.wrong === null && waitsFor(entry, entries).length === 0,
  );
}
