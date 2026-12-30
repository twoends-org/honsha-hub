// Opens the portal of the honsha-hub that is installed now, with no session of Claude Code. `honsha-hub portal --launcher`
// puts a copy of this in the user's home directory, after a line that says where Claude Code's user folder is: it imports
// nothing of the plugin, whose folder has another name at each version.

import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { pathToFileURL } from "node:url";

/** The window of a double click closes as the program ends: what went wrong waits to be read. */
async function failed(why) {
  if (why !== undefined) console.error(`honsha-hub: ${why}`);
  process.exitCode = 1;
  if (!process.stdin.isTTY) return;
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  await terminal.question("Press Enter to close.");
  terminal.close();
}

function installed() {
  const { plugins } = JSON.parse(readFileSync(join(CLAUDE, "plugins", "installed_plugins.json"), "utf8"));
  const [, copies] = Object.entries(plugins).find(([name]) => name.startsWith("honsha-hub@")) ?? [];
  const { installPath } = copies.find(({ scope }) => scope === "user") ?? copies[0];
  const start = join(installPath, "base", "start.mjs");
  if (!existsSync(start)) throw new Error("it is not in its folder");
  return start;
}

let start;
try {
  start = installed();
} catch {
  await failed(
    "the installed plugin was not found, so the portal is opened from a session of Claude Code: ask it for `honsha-hub portal`.",
  );
}
if (start !== undefined) {
  // The server looks for the plugin Honsha there too. The usual folder is left unsaid, as Claude Code leaves it.
  if (resolve(CLAUDE) !== join(homedir(), ".claude")) process.env.CLAUDE_CONFIG_DIR = CLAUDE;
  process.argv = [process.argv[0], start, "portal"];
  await import(pathToFileURL(start).href);
  if (process.exitCode !== 0 && process.exitCode !== undefined) await failed();
}
