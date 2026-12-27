// The SessionStart hook: what it prints is read by the session that starts. In the person's home it says the rules of the
// home's sessions and where a newer version of the plugin is published, and everywhere else nothing.

import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { anythingAt, isFolder, objectIn } from "./files.ts";
import { worktreesOf } from "./git.ts";
import { HUB_FILE, placeOfHub } from "./hub.ts";
import { newerAtStart } from "./newer.ts";
import { failed } from "./printing.ts";
import { samePath } from "./projects.ts";
import { toldAtStart } from "./registry.ts";

/**
 * Any repository may hold a file of that name: the home is the folder that the machine names, or a worktree of it, where
 * the app may start a session. No link is followed at the names that are looked for: a repository may hold one that leads to
 * another computer.
 */
function isHome(folder: string): boolean {
  if (!anythingAt(join(folder, HUB_FILE))) return false;
  const home = placeOfHub();
  if (home === null || !isFolder(home)) return false;
  return samePath(home, folder) || worktreesOf(home).some((each) => samePath(each, folder));
}

function inHome(start: string): boolean {
  let folder = resolve(start);
  for (;;) {
    if (isHome(folder)) return true;
    const parent = dirname(folder);
    if (parent === folder || anythingAt(join(folder, ".git"))) return false;
    folder = parent;
  }
}

function sessionStarting(): { folder: string; isCompacted: boolean } {
  try {
    const { cwd, source } = objectIn(readFileSync(0, "utf8"), "the input");
    return {
      folder: typeof cwd === "string" && cwd !== "" ? cwd : process.cwd(),
      isCompacted: source === "compact",
    };
  } catch {
    return { folder: process.cwd(), isCompacted: false };
  }
}

const { folder, isCompacted } = sessionStarting();
try {
  // A session that goes on after a compaction said the newer version already, with its first answer.
  if (inHome(folder)) process.stdout.write(`${toldAtStart()}${isCompacted ? "" : newerAtStart()}`);
} catch (error) {
  // Claude Code shows it to the person, and the session starts all the same.
  console.error(failed(error));
  process.exitCode = 1;
}
