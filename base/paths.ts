// Where the plugin itself is. What a person's home holds is elsewhere, in a folder of theirs, which `hub.ts` finds.

import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { slashes } from "./printing.ts";

export const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * A command of the plugin as a person types it in a terminal of their own: `honsha-hub` is on the PATH of a session of
 * Claude Code alone.
 */
export const typedAs = (command: string): string =>
  `node "${slashes(join(PLUGIN_ROOT, "base", "start.mjs"))}" ${command}`;
