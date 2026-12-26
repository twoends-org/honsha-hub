// The home: a folder of the person's, which holds what their projects have in common. The code names it `hub`, as the
// files do. The plugin holds the code and nothing of any home. A small file in the user's home directory says where the
// home is on this machine, so that a command acts on
// it from whatever folder it runs in, a project's among them.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { isFolder, objectIn, onlyKeys } from "./files.ts";
import { terminalFor } from "./paths.ts";
import { slashes } from "./printing.ts";

/** What the home is, for whoever reads the usage, or the brief of an entry in a project, where no document says it. */
export const THE_HOME =
  "The home is the folder, a repository of the person's, that holds what their projects have in common.";

/** The file that makes a folder a home, at its root. */
export const HUB_FILE = "honsha-hub.json";

/**
 * The form that this version of the plugin writes a home's files in. A change of the form counts one more, and comes
 * with the `steps` of the modules whose files it changes, which `honsha-hub upgrade` runs.
 */
export const FORMAT = 1;

export interface Settings {
  /** The form that the home's files are in. */
  format: number;
  /** The modules that the person turned off. */
  modulesOff: string[];
  /** The module that keeps the things to do, where the address of the home's `origin` does not tell it. */
  tracker?: string;
}

/** The file of the user's home directory that says where the home is. */
export const placeFile = (home = homedir()): string => join(home, ".honsha-hub.json");

/** Where that file says that the home is, or null where it says nothing. The folder may be gone. */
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

/** The folder of the person's home on this machine, or the error that says how one is set up. */
export function hubFolder(home = homedir()): string {
  const root = placeOfHub(home);
  const how =
    "`honsha-hub init <folder>` makes a home, the folder that holds what the projects have in common, or names one that is there";
  if (root === null) throw new Error(`no home is set up on this machine: ${how}`);
  if (!isFolder(root)) throw new Error(`the home's folder, ${root}, is not there: ${how}`);
  return root;
}

/**
 * The settings of the home at `root`, whatever form its files are in, up to the last that is known: nothing else of it
 * is read before that.
 */
export function anySettings(root: string, last = FORMAT): Settings {
  const file = join(root, HUB_FILE);
  if (!existsSync(file)) throw new Error(`${slashes(root)} holds no ${HUB_FILE}, and is no home`);
  const held = objectIn(readFileSync(file, "utf8"), HUB_FILE);
  const { format, modulesOff = [], tracker } = held;
  if (typeof format !== "number" || !Number.isSafeInteger(format) || format < 1) {
    throw new Error(`${HUB_FILE}: \`format\` is no whole number from 1 on`);
  }
  if (format > last) {
    throw new Error(
      `the home's files are of the form ${format}, and this honsha-hub knows up to ${last}: the person takes a later ` +
        `one with \`claude plugin update honsha-hub@honsha\` in ${terminalFor()}, for the sessions that start after`,
    );
  }
  if (format === last) onlyKeys(held, ["format", "modulesOff", "tracker"], HUB_FILE);
  if (!Array.isArray(modulesOff) || !modulesOff.every((each) => typeof each === "string")) {
    throw new Error(`${HUB_FILE}: \`modulesOff\` is no list of names`);
  }
  if (tracker !== undefined && typeof tracker !== "string") throw new Error(`${HUB_FILE}: \`tracker\` is no name`);
  return { format, modulesOff: modulesOff as string[], ...(tracker === undefined ? {} : { tracker }) };
}

/** The settings of a home whose files are in the form of this version, or the error that says how they get there. */
export function readSettings(root: string): Settings {
  const settings = anySettings(root);
  if (settings.format < FORMAT) {
    throw new Error(
      `the home's files are of the form ${settings.format}, and this honsha-hub writes the form ${FORMAT}: ` +
        "`honsha-hub upgrade` brings them to it",
    );
  }
  return settings;
}

export function writeSettings(root: string, settings: Settings): void {
  writeFileSync(join(root, HUB_FILE), `${JSON.stringify(settings, null, 2)}\n`);
}
