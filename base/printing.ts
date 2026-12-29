// How the plugin prints lines, paths, and text that someone else wrote, which is escaped for the terminal and cut where
// it is too long. Nothing here asks anything of the projects, the plugin Honsha, the machine or GitHub.

import { sep } from "node:path";

export type Log = (line: string) => void;

const LINES_LIMIT = 50;

/** A line in the form of `honsha doctor`. */
export function line(state: string, text: string): string {
  return `${state.padEnd(9)}${text}`;
}

export function slashes(path: string): string {
  return sep === "/" ? path : path.replaceAll(sep, "/");
}

/** What could move the cursor, erase the line above or turn the text around, and what no reader shows. */
const UNSEEN = String.raw`[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]`;
const EACH_UNSEEN = new RegExp(UNSEEN, "gv");
const EACH_OR_EMOJI = new RegExp(String.raw`(\p{RGI_Emoji})(\ufe0f?)|${UNSEEN}`, "gv");

const escaped = (sign: string): string => `\\u${(sign.codePointAt(0) ?? 0).toString(16).padStart(4, "0")}`;

/**
 * Escapes each sign of `UNSEEN`, in an emoji too: of two texts held against each other, such a sign may be all that
 * differs. The letters of every language stay.
 */
export const exact = (text: string): string => text.replaceAll(EACH_UNSEEN, escaped);

/**
 * `exact`, but for each emoji that Unicode lists, which stays whole: the list is closed, so nobody hides words in one.
 * Some keyboards write the selector of the colours after one that the list has with none: there it stays too.
 */
export const printable = (text: string): string =>
  text.replaceAll(EACH_OR_EMOJI, (each, emoji: string | undefined, selector: string | undefined) => {
    if (emoji === undefined) return escaped(each);
    return emoji.includes("\ufe0f") ? emoji + exact(selector ?? "") : each;
  });

/**
 * Every line that a command prints goes through this, whoever wrote the words in it. Tabs stay, since an entry's text
 * may indent with them.
 */
export const printed = (text: string): string => text.split("\t").map(printable).join("\t");

/**
 * Cut after `signs` characters, with a `…`. One beyond the first plane, which the text holds in two units, stays whole.
 * A cut inside an emoji goes back until it leaves no sign that would be escaped where the text is printed.
 */
export function shown(text: string, signs: number): string {
  const safe = printable(text);
  // A text never holds more characters than units: only a longer one is counted.
  if (safe.length <= signs) return safe;
  const all = [...safe];
  if (all.length <= signs) return safe;
  const kept = all.slice(0, signs);
  while (printable(kept.join("")) !== kept.join("")) kept.pop();
  return `${kept.join("")}…`;
}

/** The longest list of paths that a command names fits, and no flood does. */
const ERROR_LIMIT = 20_000;

export function wordsOf(why: unknown): string {
  const words = why instanceof Error ? why.message : String(why);
  const lines = words.split("\n").map((each) => each.trim());
  return shown(lines.filter((each) => each !== "").join(" "), ERROR_LIMIT);
}

export const failed = (why: unknown): string => `honsha-hub: ${wordsOf(why)}`;

/** `place` is where all the lines are printed, as "`honsha upkeep` in the project's folder". */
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
