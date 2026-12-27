// The SessionStart hook: what it prints is read by the session that starts. In a person's home it says the rules of the
// home's sessions and where a newer version of the plugin is published, and everywhere else nothing.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { objectIn } from "./files.ts";
import { HUB_FILE } from "./hub.ts";
import { newerAtStart } from "./newer.ts";
import { toldAtStart } from "./registry.ts";

function inHub(start: string): boolean {
  let folder = resolve(start);
  for (;;) {
    if (existsSync(join(folder, HUB_FILE))) return true;
    const parent = dirname(folder);
    if (parent === folder || existsSync(join(folder, ".git"))) return false;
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
// A session that goes on after a compaction said the newer version already, with its first answer.
if (inHub(folder)) process.stdout.write(`${toldAtStart()}${isCompacted ? "" : newerAtStart()}`);
