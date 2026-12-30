// Where the commands of the plugin Honsha are, for a portal that no session started: only there are they on the PATH.

import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { objectIn, objectOf } from "../../base/files.ts";
import { claudeFolder, isOnThePath } from "../../base/paths.ts";

/**
 * The folder of an installed plugin, by the file that Claude Code keeps of them: its name holds the version, so it is
 * another after each update. `launcher.mjs` reads the same file, and imports nothing of a version that may be gone. Null
 * where the file is not there, or says it in a way that is not known here.
 */
function installed(plugin: string, claude: string): string | null {
  try {
    const { plugins } = objectIn(readFileSync(join(claude, "plugins", "installed_plugins.json"), "utf8"), "it");
    const found = Object.entries(objectOf(plugins)).find(([name]) => name.startsWith(`${plugin}@`))?.[1];
    if (!Array.isArray(found)) return null;
    const copies = found.map(objectOf);
    // One of a single project is of no use to the others.
    const { installPath } = copies.find(({ scope }) => scope === "user") ?? copies[0] ?? {};
    return typeof installPath === "string" && existsSync(installPath) ? installPath : null;
  } catch {
    return null;
  }
}

/** The PATH that finds `honsha`, or the one that is there where nothing says where it is: each project then says so. */
export function pathWithHonsha(claude = claudeFolder(process.env, homedir())): string {
  const { PATH = "" } = process.env;
  if (isOnThePath("honsha")) return PATH;
  const folder = installed("honsha", claude);
  // Its launcher starts `node` by name, which a desktop may not have on the PATH either.
  const more = folder === null ? [] : [join(folder, "bin"), dirname(process.execPath)];
  return [PATH, ...more].filter((each) => each !== "").join(delimiter);
}
