// Which modules the plugin holds, and which of them are on in a home. A module is found by its folder, so that taking
// the folder away takes the module away: nothing in the base names one.

import { existsSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { HUB_FILE, readSettings, type Settings } from "./hub.ts";
import type { Command, Finding, Module, ScheduledRun } from "./module.ts";
import { PLUGIN_ROOT } from "./paths.ts";
import { wordsOf } from "./printing.ts";
import type { Listed } from "./projects.ts";

// Loaded with `require`, which gives a module at once: a command is one short run, with nothing to wait for.
const load = createRequire(import.meta.url);

export function allModules(folder = join(PLUGIN_ROOT, "modules")): Module[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(folder, entry.name, "module.ts")))
    .map(({ name }) => {
      const module = (load(join(folder, name, "module.ts")) as { default: Module }).default;
      if (module.name !== name) throw new Error(`the module in modules/${name} calls itself "${module.name}"`);
      return module;
    })
    .toSorted((one, other) => one.name.localeCompare(other.name));
}

/** Refuses names that are of no module that can be off: a mistyped one would leave on what the person turned off. */
export function refuseNames(names: string[], modules: Module[], where: string): void {
  const can = modules.filter(({ always }) => always !== true).map(({ name }) => name);
  const wrong = names.find((name) => !can.includes(name));
  if (wrong !== undefined) {
    throw new Error(`${where} names "${wrong}", which is no module that a home can turn off: ${can.join(", ")} are`);
  }
}

/**
 * A name of no module stops nothing, since a module that went from the plugin leaves its name in the settings.
 * `honsha-hub modules` says it, for the one that a hand mistyped.
 */
export function modulesOn({ modulesOff }: Pick<Settings, "modulesOff">, modules = allModules()): Module[] {
  return modules.filter(({ name, always }) => always === true || !modulesOff.includes(name));
}

/** Null where no module that is on looks at the machine. */
export function foundOnMachine(root: string): string[] | null {
  const looking = modulesOn(readSettings(root)).flatMap(({ machine }) => (machine === undefined ? [] : [machine]));
  return looking.length === 0 ? null : looking.flatMap((machine) => machine(root));
}

export const foundInHome = (root: string): string[] =>
  modulesOn(readSettings(root)).flatMap((module) => module.home?.(root) ?? []);

/** A file that cannot be read is that project's trouble, and stops nothing. */
export function foundInProject(
  root: string,
  project: Listed,
  folder: string,
  modules = modulesOn(readSettings(root)),
): Finding[] {
  return modules.flatMap((module) => {
    try {
      return module.project?.(root, project, folder) ?? [];
    } catch (error) {
      return [{ word: "unknown", text: `what the module \`${module.name}\` looks at there: ${wordsOf(error)}` }];
    }
  });
}

export const lackingOnMachine = (root: string): string[] =>
  modulesOn(readSettings(root)).flatMap((module) => module.lacks?.(root) ?? []);

/**
 * Of the modules that every home has, and of no other: so the hook reads no settings of the home, and says this where they
 * are broken too.
 */
export const toldAtStart = (): string =>
  allModules()
    .map((module) => (module.always === true ? (module.atStart?.() ?? "") : ""))
    .join("");

/** Of every module: a command of one that is off in the home says so by itself. */
export const waitedFor = (modules = allModules()): Command[] =>
  modules.flatMap(({ commands = [] }) => commands.filter(({ waited }) => waited !== undefined));

export const runsOffered = (settings: Settings): ScheduledRun[] => modulesOn(settings).flatMap(({ runs = [] }) => runs);

export const offHere = ({ name, title }: Module): string =>
  `the module \`${name}\` (${title}) is off in this home, by \`modulesOff\` in ${HUB_FILE}: go on without it. The ` +
  "person alone turns it on";
