// The lines of the plugin Honsha as this module reads them: those of `honsha upkeep`, and of `honsha doctor`, each a word
// and its text, under the heading of the project or of the machine.

import { MACHINE, PROJECT, wordAndText } from "../../base/plugin.ts";

/** A line of the plugin's: the word that says what it is, and its text. */
export interface Item {
  word: string;
  text: string;
}

export interface Parts {
  /** The project's folder, as the plugin found it. */
  root: string;
  project: Item[];
  machine: Item[];
}

/** The items that name something: `ok` says that all is well, and `off` that the project asked not to have it. */
export const notOk = (items: Item[]): Item[] => items.filter(({ word }) => word !== "ok" && word !== "off");

/** The two parts of what the plugin printed, in either order, or null where it is in no form that is known here. */
export function partsOf(lines: string[]): Parts | null {
  let root: string | undefined;
  let machine: Item[] | undefined;
  const project: Item[] = [];
  let part: Item[] | undefined;
  for (const each of lines) {
    if (each === "") continue;
    if (each === MACHINE) {
      machine ??= [];
      part = machine;
    } else if (each.startsWith(PROJECT)) {
      root ??= each.slice(PROJECT.length).replace(/:$/, "");
      part = project;
    } else {
      const item = wordAndText(each);
      if (item === null || part === undefined) return null;
      part.push(item);
    }
  }
  return root === undefined || machine === undefined ? null : { root, project, machine };
}
