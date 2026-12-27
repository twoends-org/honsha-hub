// What a folder's remote `origin` holds now. The clone is not asked for it: what it remembers of `origin` may be old, and
// whatever runs git in the folder can write it.

import { originOf, runGit, withStore } from "./git.ts";
import { slashes } from "./printing.ts";

export interface Tip {
  name: string;
  commit: string;
}

/** Throws an error that repeats none of git's words: they may hold the address, and a token in it. */
function askOrigin(folder: string, args: string[], more: NodeJS.ProcessEnv = {}): string {
  const asked = runGit(folder, args, more);
  if (asked.ok) return asked.out;
  throw new Error(
    `git got no answer from \`origin\` in ${slashes(folder)}, or not in the time that it has: the remote and the sign-in there are the person's to see to`,
  );
}

const tip = (name: string, commit: string | undefined): Tip[] => (commit === undefined ? [] : [{ name, commit }]);

const HEADS = "refs/heads/";

const FETCH = ["--no-recurse-submodules", "--no-auto-maintenance"];

/** `tips` leaves out the names that `origin` lacks. `head` is its default branch, where it names one. */
function tipsOn(folder: string, names: string[]): { head: Tip | undefined; tips: Tip[] } {
  const asked = askOrigin(folder, ["ls-remote", "--symref", "origin", "HEAD", ...names.map((name) => HEADS + name)]);
  const lines = asked.split("\n").map((line) => line.split("\t"));
  const standing = (ref: string): string | undefined =>
    lines.find(([what, name]) => name === ref && /^[0-9a-f]{40,64}$/.test(what ?? ""))?.[0];
  const named = lines.find(([what, name]) => name === "HEAD" && what?.startsWith(`ref: ${HEADS}`))?.[0];
  const [head] = named === undefined ? [] : tip(named.slice(`ref: ${HEADS}`.length), standing("HEAD"));
  return { head, tips: names.flatMap((name) => tip(name, standing(HEADS + name))) };
}

export const branchOnOrigin = (folder: string, name: string): Tip | undefined => tipsOn(folder, [name]).tips[0];

export function defaultOnOrigin(folder: string): Tip {
  if (originOf(folder) === null) throw new Error(`${slashes(folder)} has no remote \`origin\``);
  const { head, tips } = tipsOn(folder, ["main", "master"]);
  const first = head ?? tips[0];
  if (first === undefined) {
    throw new Error(
      `\`origin\` names no default branch to the clone in ${slashes(folder)}, and has no main and no master`,
    );
  }
  return first;
}

/**
 * git checks what a fetch brings against the branches and the worktrees of the clone, to see that nothing is missing.
 * Another store than the clone's does not hold those, and the fetch would end in an error.
 */
const NO_BRANCHES = ["refs/", "HEAD", "worktrees/", "main-worktree/"].flatMap((each) => [
  "-c",
  `fetch.hideRefs=${each}`,
]);

/**
 * Brings a commit of `origin` to the clone, or to `store`, an empty store of objects. It is asked for by its number
 * alone: the name of a branch comes from `origin` too, and git would read some as an order to write.
 */
export function bring(folder: string, { commit }: Tip, store?: string): void {
  if (store === undefined && runGit(folder, ["cat-file", "-e", `${commit}^{commit}`]).ok) return;
  const [more, before] = store === undefined ? [{}, []] : [withStore(store), NO_BRANCHES];
  askOrigin(folder, [...before, "fetch", "--quiet", "--no-tags", ...FETCH, "origin", commit], more);
}

/** Moves what the clone remembers of `origin`. False where the fetch failed. */
export const refresh = (folder: string): boolean => runGit(folder, ["fetch", "--quiet", ...FETCH, "origin"]).ok;
