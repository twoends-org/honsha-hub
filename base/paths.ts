// Where the plugin itself is. What a person's home holds is elsewhere, in a folder of theirs, which `hub.ts` finds.

import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { slashes } from "./printing.ts";

export const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * A command of the plugin as a person types it in a terminal of their own: `honsha-hub` is on the PATH of a session of
 * Claude Code alone. Node.js is named by its whole path, since cmd would take a `node` that the current folder holds
 * before the one of the PATH. PowerShell runs a quoted name after `&` alone, which cmd refuses.
 */
export const typedAs = (command: string, platform = process.platform, node = process.execPath): string =>
  `${platform === "win32" ? "& " : ""}"${slashes(node)}" "${slashes(join(PLUGIN_ROOT, "base", "start.mjs"))}" ${command}`;

/**
 * The terminal for a line that the person types, as a sentence that shows one names it. On Windows it is PowerShell's:
 * cmd would take a program that the current folder holds, as a `claude` that someone else put there, before the PATH's.
 */
export const terminalFor = (platform = process.platform): string =>
  `a terminal of their own${platform === "win32" ? " with PowerShell" : ""}`;
