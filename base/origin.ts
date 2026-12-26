// What a folder's remote `origin` holds now. The clone is not asked for it: what it remembers of `origin` may be old, and
// whatever runs git in the folder can write it.

import { originOf, runGit } from "./git.ts";
import { slashes } from "./printing.ts";

/** A branch as `origin` has it now: its name and the commit that it stands on. */
export interface Tip {
  name: string;
  commit: string;
}

/** What git says of `origin`, or an error that repeats none of its words: they may hold the address, and a token in it. */
function askOrigin(folder: string, args: string[]): string {
  const asked = runGit(folder, args);
  if (asked.ok) return asked.out;
  throw new Error(
    `git got no answer from \`origin\` in ${folder}, or not in the time that it has: the remote and the sign-in there are the person's to see to`,
  );
}

const tip = (name: string, commit: string | undefined): Tip[] => (commit === undefined ? [] : [{ name, commit }]);

const HEADS = "refs/heads/";

/** What a fetch leaves alone: the repositories inside the folder's, and the upkeep of its files. */
const FETCH = ["--no-recurse-submodules", "--no-auto-maintenance"];

/** Asks `origin` for these branches: the ones that it has now, in their order, and before them its default one, where it names one. */
function tipsOn(folder: string, names: string[]): { head: Tip | undefined; tips: Tip[] } {
  const asked = askOrigin(folder, ["ls-remote", "--symref", "origin", "HEAD", ...names.map((name) => HEADS + name)]);
  const lines = asked.split("\n").map((line) => line.split("\t"));
  const standing = (ref: string): string | undefined =>
    lines.find(([what, name]) => name === ref && /^[0-9a-f]{40,64}$/.test(what ?? ""))?.[0];
  const named = lines.find(([what, name]) => name === "HEAD" && what?.startsWith(`ref: ${HEADS}`))?.[0];
  const [head] = named === undefined ? [] : tip(named.slice(`ref: ${HEADS}`.length), standing("HEAD"));
  return { head, tips: names.flatMap((name) => tip(name, standing(HEADS + name))) };
}

/** The branch of `origin` with this name, as it is now, or undefined where it has none. */
export const branchOnOrigin = (folder: string, name: string): Tip | undefined => tipsOn(folder, [name]).tips[0];

/** The branch that `origin` calls its default one now, or the first of the usual names where it calls none so. */
export function defaultOnOrigin(folder: string): Tip {
  if (originOf(folder) === null) throw new Error(`${folder} has no remote \`origin\``);
  const { head, tips } = tipsOn(folder, ["main", "master"]);
  const first = head ?? tips[0];
  if (first === undefined) {
    throw new Error(`\`origin\` names no default branch to the clone in ${folder}, and has no main and no master`);
  }
  return first;
}

/**
 * Has the clone hold a commit of `origin`. It is asked for by its number, which is all that git is given of what `origin`
 * said: the name of a branch comes from there too, and git would read some as an order to write.
 */
export function bring(folder: string, { commit }: Tip): void {
  if (runGit(folder, ["cat-file", "-e", `${commit}^{commit}`]).ok) return;
  askOrigin(folder, ["fetch", "--quiet", "--no-tags", ...FETCH, "origin", commit]);
}

/** The commit that was merged last: the default branch's that `origin` has now, or in a repository with no remote its own. */
function mergedIn(folder: string): string {
  const remotes = runGit(folder, ["remote"]);
  if (!remotes.ok) throw new Error(`git cannot work in ${folder}: ${remotes.said}`);
  if (remotes.out === "") {
    const own = runGit(folder, ["rev-parse", "--verify", "HEAD^{commit}"]);
    if (!own.ok) throw new Error(`the repository of ${folder} holds no commit`);
    return own.out;
  }
  const branch = defaultOnOrigin(folder);
  bring(folder, branch);
  return branch.commit;
}

/**
 * Copies what was merged into the repository of a folder to another folder, as a clone of its own that takes the objects
 * from there. The files of the folder decide nothing, nor does the branch that it is on where there is a remote; and
 * nothing of them changes.
 */
export function copyMerged(folder: string, to: string): void {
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

/** The clone's own fetch, which moves what it remembers of `origin`: whether it went well. */
export const refresh = (folder: string): boolean => runGit(folder, ["fetch", "--quiet", ...FETCH, "origin"]).ok;
