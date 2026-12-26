// Copies, for a while, of what was merged into the repositories of some folders: what a project's own files have run is
// run there with nobody looking, and never what the folder itself holds, which may be a branch that someone pushed and
// the person only took to read, or a merge of it that stopped half way.

import { mkdtempSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { failure, runTogether } from "./plugin.ts";
import { slashes, wordsOf } from "./printing.ts";

/**
 * How long is waited for each copy, in milliseconds, all of them added up. No copy is stopped at it: what bounds one is
 * the limit that each of git's steps has.
 */
const COPY_MS = 300_000;

export interface Copies {
  /** Of each folder, in their order, where its copy is, or why there is none. */
  made: ({ at: string } | { why: string })[];
  /** Takes the copies away, with all that was written in them, and gives back why they are still there where they are. */
  remove: () => string | null;
}

/**
 * Copies what was merged into the repository of each folder, some at once. The copies are in the user's home directory,
 * and not among the system's temporary files: a package manager looks for its settings in the folders above too, and
 * those may be anyone's to write in.
 */
export function copiesOf(folders: string[]): Copies {
  let parent: string;
  try {
    parent = mkdtempSync(join(homedir(), ".honsha-hub-copies-"));
  } catch (error) {
    const why = `no folder could be made for a copy of it: ${wordsOf(error)}`;
    return { made: folders.map(() => ({ why })), remove: () => null };
  }
  const jobs = folders.map((from, index) => ({ from, folder: join(parent, String(index)), most: COPY_MS }));
  const made = runTogether(jobs).map((ran, index) =>
    ran.status === 0 ? { at: join(parent, String(index)) } : { why: failure(ran.stderr) },
  );
  const remove = (): string | null => {
    try {
      // A program that was stopped may hold its folder for a moment after it is gone, on Windows.
      rmSync(parent, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      return null;
    } catch (error) {
      return `the copies in ${slashes(parent)} could not be taken away: ${wordsOf(error)}`;
    }
  };
  return { made, remove };
}
