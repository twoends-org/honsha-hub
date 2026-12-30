// The home, which the code calls `hub`: a folder of the person's that holds what their projects have in common. A small
// file in the user's home directory says where it is on this machine, so that a command acts on it from any folder.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { isFolder, objectIn, onlyKeys, refuseLink, textInHome } from "./files.ts";
import { terminalFor } from "./paths.ts";
import { slashes } from "./printing.ts";

export const THE_HOME =
  "The home is the folder, a repository of the person's, that holds what their projects have in common.";

export const HUB_FILE = "honsha-hub.json";

/**
 * A change of the form of a home's files counts one more here, and comes with what brings the homes that are there to
 * it: `writeProjects` does, for those of the form 1.
 */
export const FORMAT = 2;

export interface Settings {
  format: number;
  modulesOff: string[];
  /** The name of the module that keeps the things to do, where the address of the home's `origin` does not tell it. */
  tracker?: string;
}

export const placeFile = (home = homedir()): string => join(home, ".honsha-hub.json");

/** Null where no home is set up. The folder may be gone. */
export function placeOfHub(home = homedir()): string | null {
  const file = placeFile(home);
  if (!existsSync(file)) return null;
  const { hub } = objectIn(readFileSync(file, "utf8"), slashes(file));
  if (typeof hub !== "string" || !isAbsolute(hub)) {
    throw new Error(`${slashes(file)} holds no whole path under \`hub\`: delete it, and \`honsha-hub init <folder>\``);
  }
  return hub;
}

export function writePlace(root: string, home = homedir()): void {
  writeFileSync(placeFile(home), `${JSON.stringify({ hub: slashes(root) }, null, 2)}\n`);
}

export function hubFolder(home = homedir()): string {
  const root = placeOfHub(home);
  const how =
    "`honsha-hub init <folder>` makes a home, the folder that holds what the projects have in common, or names one that is there";
  if (root === null) throw new Error(`no home is set up on this machine: ${how}`);
  if (!isFolder(root)) throw new Error(`the home's folder, ${root}, is not there: ${how}`);
  return root;
}

/** The form is checked before the keys, since a later one may hold some that are not known here. */
export function readSettings(root: string): Settings {
  const text = textInHome(root, HUB_FILE);
  if (text === undefined) throw new Error(`${slashes(root)} holds no ${HUB_FILE}, and is no home`);
  const held = objectIn(text, HUB_FILE);
  const { format, modulesOff = [], tracker } = held;
  if (typeof format !== "number" || !Number.isSafeInteger(format) || format < 1) {
    throw new Error(`${HUB_FILE}: \`format\` is no whole number from 1 on`);
  }
  if (format > FORMAT) {
    throw new Error(
      `the home's files are of the form ${format}, and this honsha-hub knows up to ${FORMAT}: the person takes a later ` +
        `one with \`claude plugin update honsha-hub@honsha\` in ${terminalFor()}, for the sessions that start after`,
    );
  }
  onlyKeys(held, ["format", "modulesOff", "tracker"], HUB_FILE);
  if (!Array.isArray(modulesOff) || !modulesOff.every((each) => typeof each === "string")) {
    throw new Error(`${HUB_FILE}: \`modulesOff\` is no list of names`);
  }
  if (tracker !== undefined && typeof tracker !== "string") throw new Error(`${HUB_FILE}: \`tracker\` is no name`);
  return { format, modulesOff: modulesOff as string[], ...(tracker === undefined ? {} : { tracker }) };
}

export function writeSettings(root: string, settings: Settings): void {
  refuseLink(root, HUB_FILE);
  writeFileSync(join(root, HUB_FILE), `${JSON.stringify(settings, null, 2)}\n`);
}
