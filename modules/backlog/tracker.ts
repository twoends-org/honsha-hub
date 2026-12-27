// Where the things to do of a home are kept: on the host of the home's own repository, by the module that knows that
// host.

import { originOf } from "../../base/git.ts";
import { HUB_FILE, readSettings } from "../../base/hub.ts";
import type { Module, StandIns, Tracker, TrackerModule } from "../../base/module.ts";
import { slashes } from "../../base/printing.ts";
import { allModules, modulesOn } from "../../base/registry.ts";

/** The modules that keep the things to do on a host. */
export const trackers = (modules: Module[]): (TrackerModule & { name: string })[] =>
  modules.flatMap(({ name, tracker }) => (tracker === undefined ? [] : [{ ...tracker, name }]));

/**
 * The module that keeps the things to do of the home at `root`: the one that the settings name, or the one that knows
 * the address of the home's `origin`. Where there is none, an error says why.
 */
export function trackerModule(root: string, modules = allModules()): TrackerModule & { name: string } {
  const settings = readSettings(root);
  const known = trackers(modulesOn(settings, modules));
  const knows = known.length === 0 ? "none" : known.map(({ label }) => label).join(", ");
  if (settings.tracker !== undefined) {
    const named = known.find(({ name }) => name === settings.tracker);
    if (named !== undefined) return named;
    throw new Error(`${HUB_FILE}: \`tracker\` names no module that keeps the things to do and is on`);
  }
  const origin = originOf(root);
  const found = origin === null ? undefined : known.find(({ holds }) => holds(origin));
  if (found !== undefined) return found;
  throw new Error(
    `the things to do are kept on the host of the home's own repository, and ${slashes(root)} has no remote \`origin\` ` +
      `on one that this honsha-hub knows (${knows}). docs/trackers.md of honsha-hub says how another is made`,
  );
}

/** Where the things to do of the home at `root` are kept. */
export const trackerOf = (root: string, { tracker }: StandIns = {}): Tracker => trackerModule(root).at(root, tracker);
