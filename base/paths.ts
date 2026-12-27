// Where the plugin itself and Claude Code's user folder are, and how a person types a command of the plugin in a
// terminal of their own.

import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { slashes } from "./printing.ts";

export const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * `honsha-hub` is on the PATH of a session of Claude Code alone, and cmd would take a `node` of the current folder
 * before the PATH's: both are named by their whole paths. PowerShell runs a quoted name after `&` alone, which cmd
 * refuses.
 */
export const typedAs = (command: string, platform = process.platform, node = process.execPath): string =>
  `${platform === "win32" ? "& " : ""}"${slashes(node)}" "${slashes(join(PLUGIN_ROOT, "base", "start.mjs"))}" ${command}`;

/**
 * On Windows it is PowerShell: cmd would take a program of the current folder, as a `claude` that someone else put
 * there, before the PATH's.
 */
export const terminalFor = (platform = process.platform): string =>
  `a terminal of their own${platform === "win32" ? " with PowerShell" : ""}`;

/** Reads `CLAUDE_CONFIG_DIR` as Claude Code does. */
export function claudeFolder(env: Record<string, string | undefined>, home: string): string {
  const named = env.CLAUDE_CONFIG_DIR;
  return named === undefined || named === "" ? join(home, ".claude") : resolve(named);
}
