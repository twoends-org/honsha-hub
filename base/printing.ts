// How the plugin prints: what a command says its lines to, the line of a state, a path, and a text that someone else
// wrote, which says nothing to a terminal and is cut where it is too long. Every command prints with these, and
// nothing here asks anything of the projects, the plugin Honsha, the machine or GitHub.

import { sep } from "node:path";

export type Log = (line: string) => void;

/** How many lines of one kind are shown: what a project holds has no limit of its own. */
const LINES_LIMIT = 50;

/** A line as `honsha doctor` writes one: its state, then what is in that state. */
export function line(state: string, text: string): string {
  return `${state.padEnd(9)}${text}`;
}

/** A path as the plugin writes it and says it: with forward slashes, where the system's own separator is another. */
export function slashes(path: string): string {
  return sep === "/" ? path : path.replaceAll(sep, "/");
}

/**
 * A text as it is printed to a terminal: each control or format character in it written as an escape, where it could
 * otherwise move the cursor, erase the line above or turn the text around, and each selector of a variation, which no
 * reader shows. The letters of every language stay.
 */
export function printable(text: string): string {
  return text.replaceAll(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Variation_Selector}]/gu, (each) => {
    const code = (each.codePointAt(0) ?? 0).toString(16).padStart(4, "0");
    return `\\u${code}`;
  });
}

/**
 * A line that a command prints, whoever wrote the words in it: the one place that all of them go through. It stays one
 * line, whatever a name in it holds, and keeps its tabs, which an entry's text may indent with.
 */
export const printed = (text: string): string => text.split("\t").map(printable).join("\t");

/**
 * A line as it is shown: nothing in it speaks to a terminal, and one longer than `signs` is cut, and ends in `…`. The
 * cut counts signs and splits none: one beyond the first plane, which the text holds in two units, stays whole.
 */
export function shown(text: string, signs: number): string {
  const safe = printable(text);
  // A text of no more units than `signs` holds no more signs either: a longer one alone is counted sign by sign.
  if (safe.length <= signs) return safe;
  const all = [...safe];
  return all.length > signs ? `${all.slice(0, signs).join("")}…` : safe;
}

/** How many signs of an error are shown: the longest list of paths that a command names fits, and no flood does. */
const ERROR_LIMIT = 20_000;

/** What an error says, on one line and as it is shown, whoever wrote the words in it. */
export function wordsOf(why: unknown): string {
  const words = why instanceof Error ? why.message : String(why);
  const lines = words.split("\n").map((each) => each.trim());
  return shown(lines.filter((each) => each !== "").join(" "), ERROR_LIMIT);
}

/** What a command that failed says. */
export const failed = (why: unknown): string => `honsha-hub: ${wordsOf(why)}`;

/**
 * The last of these lines, each as it is shown, after how many are left out and where every one is printed: `place`
 * names the command and the folder, as "`honsha upkeep` in the project's folder".
 */
export function bounded(lines: string[], place: string, signs: number): string[] {
  const out = lines.length - LINES_LIMIT;
  const each = (text: string): string => shown(text, signs);
  if (out <= 0) return lines.map(each);
  const which = out === 1 ? "1 line before these is" : `${out} lines before these are`;
  return [
    `${which} left out: ${place} prints ${out === 1 ? "it" : "them"} all`,
    ...lines.slice(-LINES_LIMIT).map(each),
  ];
}
