// `portal --launcher`: writes the file that opens the portal with a double click, in the form of each system, and the small
// script that it starts, in the user's home directory.

import { chmodSync, existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { isFolder, isLink, textOf } from "../../base/files.ts";
import { holderOfGit } from "../../base/git.ts";
import { claudeFolder } from "../../base/paths.ts";
import { line, type Log, slashes } from "../../base/printing.ts";

const SCRIPT = ".honsha-hub-portal.mjs";

/** In each file that this writes: one that lacks it is somebody else's. */
const OWN = "honsha-hub portal --launcher";

const quotedForSh = (word: string): string => `'${word.replaceAll("'", "'\\''")}'`;

/**
 * By the rules of a desktop entry, all at once: a word in quotes has a `\` before each of these signs, a text has each `\`
 * twice, and a `%` would begin a code.
 */
const SIGNS_FOR_DESKTOP: Record<string, string> = {
  '"': String.raw`\\"`,
  "`": "\\\\`",
  $: String.raw`\\$`,
  "\\": String.raw`\\\\`,
  "%": "%%",
};

const quotedForDesktop = (word: string): string =>
  `"${word.replaceAll(/["`$\\%]/g, (sign) => SIGNS_FOR_DESKTOP[sign] ?? sign)}"`;

/** cmd reads a file by its lines, in the code page that is set as it comes to each. */
const forWindows = (node: string): string =>
  [
    "@echo off",
    `rem Written by ${OWN}`,
    // By its whole path: cmd would first run one that the folder of this file holds.
    String.raw`"%SystemRoot%\System32\chcp.com" 65001 >nul`,
    `if not exist "${node.replaceAll("%", "%%")}" (`,
    "  echo Node.js is not where it was: ask a session of Claude Code to write this file anew.",
    "  pause",
    "  exit /b 1",
    ")",
    `"${node.replaceAll("%", "%%")}" "%USERPROFILE%\\${SCRIPT}"`,
    "",
  ].join("\r\n");

const forMac = (node: string, script: string): string =>
  `#!/bin/sh\n# Written by ${OWN}\nexec ${quotedForSh(node)} ${quotedForSh(script)}\n`;

const forLinux = (node: string, script: string): string =>
  [
    "[Desktop Entry]",
    `# Written by ${OWN}`,
    "Type=Application",
    "Name=Honsha",
    `Exec=${quotedForDesktop(node)} ${quotedForDesktop(script)}`,
    "Terminal=true",
    "",
  ].join("\n");

export function launcherFor(platform: NodeJS.Platform, node: string, script: string): { name: string; text: string } {
  if (platform === "win32") return { name: "Honsha.cmd", text: forWindows(node) };
  if (platform === "darwin") return { name: "Honsha.command", text: forMac(node, script) };
  return { name: "honsha.desktop", text: forLinux(node, script) };
}

function refuseOthers(file: string): void {
  if (isLink(file) || (existsSync(file) && !textOf(file).includes(OWN)))
    throw new Error(`${slashes(file)} is there already, and is no launcher of the portal: nothing was written`);
}

export function writeLauncher(folder: string, log: Log, platform = process.platform, home = homedir()): void {
  const whole = resolve(folder);
  if (folder === "" || !isFolder(whole)) throw new Error(`${slashes(whole)} is no folder`);
  const holder = holderOfGit(realpathSync(whole));
  if (holder !== null)
    throw new Error(
      `${slashes(whole)} is in the repository ${slashes(holder)}, where a pull can change the file: name a folder outside any repository`,
    );
  const script = join(home, SCRIPT);
  const { name, text } = launcherFor(platform, process.execPath, script);
  const file = join(whole, name);
  for (const each of [script, file]) refuseOthers(each);
  const claude = JSON.stringify(slashes(claudeFolder(process.env, home)));
  const body = readFileSync(new URL("./launcher.mjs", import.meta.url), "utf8");
  writeFileSync(script, `// Written by ${OWN}\nconst CLAUDE = ${claude};\n${body}`, { mode: 0o600 });
  writeFileSync(file, text);
  if (platform !== "win32") chmodSync(file, 0o755);
  log(line("ok", `${slashes(file)} opens the portal with a double click, with no session`));
  log(`It starts ${slashes(script)}, which finds the version that is installed at that moment.`);
}
