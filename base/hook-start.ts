// The SessionStart hook: what it prints is read by the session that starts. In a person's home it says where a newer
// version of the plugin is published, and everywhere else nothing.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { objectIn } from "./files.ts";
import { HUB_FILE } from "./hub.ts";
import { newerAtStart } from "./newer.ts";

/** Whether a folder is a home, or is inside the repository of one. */
function inHub(start: string): boolean {
  let folder = resolve(start);
  for (;;) {
    if (existsSync(join(folder, HUB_FILE))) return true;
    const parent = dirname(folder);
    if (parent === folder || existsSync(join(folder, ".git"))) return false;
    folder = parent;
  }
}

/** The folder that the platform names in the hook's input, or the current one where it names none. */
function sessionFolder(): string {
  try {
    const { cwd } = objectIn(readFileSync(0, "utf8"), "the input");
    return typeof cwd === "string" && cwd !== "" ? cwd : process.cwd();
  } catch {
    return process.cwd();
  }
}

if (inHub(sessionFolder())) process.stdout.write(newerAtStart());
