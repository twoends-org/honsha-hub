// Copies, for a while, of what was merged into the repositories of some folders and the person has there already: what a
// project's own files have run is run there with nobody looking, and never what the folder itself holds, which may be a branch
// that someone pushed and the person only took to read, or a merge of it that stopped half way. Each copy is made by a run of this file:
//
//   node copies.ts <folder> <where the copy goes>

import { mkdtempSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { NOT_FROM_THE_REMOTE, runGit } from "../../base/git.ts";
import { defaultOnOrigin } from "../../base/origin.ts";
import { failure, runTogether } from "../../base/plugin.ts";
import { shown, slashes, wordsOf } from "../../base/printing.ts";

/**
 * How long is waited for each copy, in milliseconds, all of them added up. No copy is stopped at it: what bounds one is
 * the limit that each of git's steps has.
 */
const COPY_MS = 300_000;

/** How much of a branch's name is said: it comes from `origin`. */
const NAME_LIMIT = 200;

export interface Copies {
  /** Of each folder, in their order, where its copy is, or why there is none. */
  made: ({ at: string } | { why: string })[];
  /** Takes the copies away, with all that was written in them, and gives back why they are still there where they are. */
  remove: () => string | null;
}

/**
 * The commit that was merged last: the default branch's that `origin` has now, or in a repository with no remote its own.
 * What was merged runs here only once the person has it on that branch of their own clone: until then whoever can merge
 * into the project would have a program run on this machine with nobody there.
 */
function mergedIn(folder: string): string {
  const remotes = runGit(folder, ["remote"]);
  if (!remotes.ok) throw new Error(`git cannot work in ${folder}: ${remotes.said}`);
  if (remotes.out === "") {
    const own = runGit(folder, ["rev-parse", "--verify", "HEAD^{commit}"]);
    if (!own.ok) throw new Error(`the repository of ${folder} holds no commit`);
    return own.out;
  }
  const { name, commit } = defaultOnOrigin(folder);
  // By its whole name, which `--verify` takes for nothing else: the name of a branch comes from `origin`.
  const own = runGit(folder, ["show-ref", "--verify", "--hash", `refs/heads/${name}`]);
  const holds = ["merge-base", "--is-ancestor", commit];
  if (own.ok && runGit(folder, [...holds, own.out], NOT_FROM_THE_REMOTE).ok) return commit;
  const branch = shown(name, NAME_LIMIT);
  throw new Error(
    `${branch} in ${folder} lacks the last commit of ${branch} on \`origin\`, and what a project names is run only once ` +
      `the person has it there: bring ${branch} level, with \`git pull --ff-only\` on it`,
  );
}

/**
 * Copies what was merged into the repository of a folder to another folder, as a clone of its own that takes the objects
 * from there. The files of the folder decide nothing, nor does the branch that it is on where there is a remote; and
 * nothing of them changes.
 */
function copyMerged(folder: string, to: string): void {
  const commit = mergedIn(folder);
  const clone = ["clone", "--quiet", "--shared", "--no-checkout", "--no-tags", "--config", "core.longPaths=true"];
  for (const [at, args] of [
    [folder, [...clone, "--", slashes(folder), slashes(to)]],
    [to, ["checkout", "--quiet", "--detach", commit]],
  ] as const) {
    const ran = runGit(at, [...args]);
    if (!ran.ok) throw new Error(`git could not copy what was merged in ${folder}: ${ran.said}`);
  }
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
  const script = import.meta.filename;
  const jobs = folders.map((from, index) => ({ script, given: [from, join(parent, String(index))], most: COPY_MS }));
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

if (import.meta.main) {
  const [folder = "", to = ""] = process.argv.slice(2);
  try {
    copyMerged(folder, to);
  } catch (error) {
    process.stderr.write(`${wordsOf(error)}\n`);
    process.exitCode = 1;
  }
}
