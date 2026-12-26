// Which modules the plugin holds, and which of them are on in a home. A module is found by its folder, so that taking
// the folder away takes the module away: nothing in the base names one.

import { existsSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { HUB_FILE, readSettings, type Settings } from "./hub.ts";
import type { Module, ScheduledRun } from "./module.ts";
import { PLUGIN_ROOT } from "./paths.ts";

// Loaded with `require`, which gives a module at once: a command is one short run, with nothing to wait for.
const load = createRequire(import.meta.url);

/** Every module that the plugin holds, by name. */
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
 * The modules that are on in a home, by its settings: a module that every home has is on whatever they say. A name of
 * no module turns nothing off and stops nothing, since a module that went from the plugin leaves its name there:
 * `honsha-hub modules` says it, for the one that a hand mistyped.
 */
export function modulesOn({ modulesOff }: Pick<Settings, "modulesOff">, modules = allModules()): Module[] {
  return modules.filter(({ name, always }) => always === true || !modulesOff.includes(name));
}

/**
 * What the modules that are on in a home find not in order on this machine, as lines: none where all is, and null where
 * no module that is on looks at the machine.
 */
export function foundOnMachine(root: string): string[] | null {
  const looking = modulesOn(readSettings(root)).flatMap(({ machine }) => (machine === undefined ? [] : [machine]));
  return looking.length === 0 ? null : looking.flatMap((machine) => machine(root));
}

/** What the modules that are on in a home find that the person may have on this machine and has not, as lines. */
export const lackingOnMachine = (root: string): string[] =>
  modulesOn(readSettings(root)).flatMap((module) => module.lacks?.(root) ?? []);

/** The runs that the modules which are on offer for a schedule of the person's. */
export const runsOffered = (settings: Settings): ScheduledRun[] => modulesOn(settings).flatMap(({ runs = [] }) => runs);

/** What a command of a module that is off is refused with. */
export const offHere = ({ name, title }: Module): string =>
  `the module \`${name}\` (${title}) is off in this home, by \`modulesOff\` in ${HUB_FILE}: go on without it. The ` +
  "person alone turns it on";
