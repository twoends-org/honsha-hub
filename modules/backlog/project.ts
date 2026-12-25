// What the backlog asks of a project's folder: how the project stands with Honsha, and what its default branch holds of an
// entry. git is asked, and of the project's own files the profile alone is read. Nothing is written in the project but what
// a fetch brings.

import { join } from "node:path";
import { objectIn, plainFileIn, textOf } from "../../base/files.ts";
import { runGit } from "../../base/git.ts";
import { shown } from "../../base/printing.ts";
import { TITLE_LIMIT } from "./entries.ts";

/** The profile of the plugin Honsha, which a project that has joined holds in its folder. */
const PROFILE = "honsha.json";

/** How many bytes of a profile are read at most: one that Honsha wrote holds a few hundred. */
const PROFILE_LIMIT = 1_000_000;

/** How a project stands with Honsha: a join that is `begun` wrote the profile, and the default branch does not hold it. */
export type Join = "joined" | "begun" | "none";

/** Where the default branch is looked for, on `origin` and on this machine, when no profile says it: in Honsha's own order. */
const USUAL = [
  "refs/remotes/origin/HEAD",
  "refs/remotes/origin/main",
  "refs/heads/main",
  "refs/remotes/origin/master",
  "refs/heads/master",
];

/** Where a branch of `origin` is kept, once it is fetched. */
const ORIGIN = "refs/remotes/origin/";

/** The branch that the person merges into, as a profile names it, or `wrong` where it is not to be read as one. */
type Named = { name: string } | "wrong";

function namedIn(profile: string): Named {
  let named: unknown;
  try {
    named = objectIn(profile, PROFILE).defaultBranch ?? "main";
  } catch {
    return "wrong";
  }
  return typeof named === "string" && /^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(named) ? { name: named } : "wrong";
}

/**
 * What the profile in a folder names, or null where there is none. One that is no plain file, as a symbolic link, is
 * none: so Honsha takes it.
 */
function branchIn(folder: string): Named | null {
  const there = plainFileIn(folder, PROFILE);
  if (there === undefined) return null;
  return there.size > PROFILE_LIMIT ? "wrong" : namedIn(textOf(join(folder, PROFILE)));
}

/** Those of some branches that git knows, in their order, by their whole names, which no tag takes the place of. */
function knownOf(folder: string, names: string[]): string[] {
  const held = runGit(folder, ["for-each-ref", "--format=%(refname)", ...names]).out.split("\n");
  return names.filter((name) => held.includes(name));
}

/** Whether a branch or a commit holds the profile, as a file, where the folder has it; null where git cannot read it. */
function holdsProfile(folder: string, name: string): boolean | null {
  // Asked from the folder, which may be one inside its repository.
  const { ok, out } = runGit(folder, ["ls-tree", name, "--", PROFILE]);
  return ok ? /^100\d{3} blob /.test(out) : null;
}

/**
 * How the project in a folder stands. With a profile there, by whether the branch that the profile names as the default
 * one holds it too, on `origin` as git knew it last or on this machine. Where nothing says it, a profile that cannot be
 * read or a branch that git does not know or cannot read, the project counts as joined: Honsha itself then tells its
 * session what is wrong. With none there, the folder may stand on a branch that lacks it: the first of the usual default
 * branches that git knows says whether the project has joined.
 */
export function joinOf(folder: string): Join {
  const branch = branchIn(folder);
  if (branch === "wrong") return "joined";
  if (branch === null) {
    const [usual] = knownOf(folder, USUAL);
    return usual !== undefined && holdsProfile(folder, usual) === true ? "joined" : "none";
  }
  const known = knownOf(folder, [`${ORIGIN}${branch.name}`, `refs/heads/${branch.name}`]);
  return known.length > 0 && known.every((name) => holdsProfile(folder, name) === false) ? "begun" : "joined";
}

/** What `origin`'s default branch holds of an entry: the files of the works that name it, or the last commits there. */
export interface Landed {
  /** The branch, as git calls it for short. */
  branch: string;
  works: string[];
  /** Each as its number and its title: none is asked for where a work names the entry. */
  commits: string[];
  /** Whether the clone's own fetch went well, by which `joinOf` knows what was merged. */
  refreshed: boolean;
}

/** How many signs of what git says of a folder are shown. */
const SAID_LIMIT = 300;

/** How many of the last commits are named, where no work names the entry. */
const LAST = 10;

/** What git says of `origin`, or an error that repeats none of its words: they may hold the address, and a token in it. */
function askOrigin(folder: string, args: string[]): string {
  const { ok, out } = runGit(folder, args);
  if (ok) return out;
  throw new Error(
    `git got no answer from \`origin\` in ${folder}, or not in the time that it has: the remote and the sign-in there are the person's to see to`,
  );
}

/** A branch as `origin` has it now: its name and the commit that it stands on. */
interface Tip {
  name: string;
  commit: string;
}

const tip = (name: string, commit: string | undefined): Tip[] => (commit === undefined ? [] : [{ name, commit }]);

const HEADS = "refs/heads/";

/** What a fetch leaves alone: the repositories inside the project's, and the upkeep of its files. */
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

/**
 * Has the clone hold a commit of `origin`. It is asked for by its number, which is all that git is given of what `origin`
 * said: the name of a branch comes from there too, and git would read some as an order to write.
 */
function bring(folder: string, commit: string): void {
  if (runGit(folder, ["cat-file", "-e", `${commit}^{commit}`]).ok) return;
  askOrigin(folder, ["fetch", "--quiet", "--no-tags", ...FETCH, "origin", commit]);
}

/** A project has an `origin` where its configuration says at which address: with none, git would take the word for a path in the folder. */
function hasOrigin(folder: string): boolean {
  // Where git refuses the repository, as one of another user of the machine, it answers for the person's configuration alone.
  const there = runGit(folder, ["rev-parse", "--git-dir"]);
  if (!there.ok) throw new Error(`git cannot work in ${folder}: ${shown(there.said, SAID_LIMIT)}`);
  return runGit(folder, ["config", "--get", "remote.origin.url"]).out !== "";
}

/**
 * The default branch of `origin` as it has it now, with its commits. What the clone remembers of its branches is not
 * asked, since `origin` may have moved or deleted them, and neither is the folder, which may stand on a branch that nobody
 * merged: the branch that `origin` calls its default one, or a usual name where it calls none so, holds the profile that
 * may name another.
 */
function defaultOnOrigin(folder: string): Tip & Pick<Landed, "refreshed"> {
  if (!hasOrigin(folder)) throw new Error(`the project in ${folder} has no remote \`origin\``);
  const { head, tips } = tipsOn(folder, ["main", "master"]);
  const first = head ?? tips[0];
  if (first === undefined) {
    throw new Error(`\`origin\` names no default branch to the clone in ${folder}, and has no main and no master`);
  }
  // The clone's own fetch, by which `joinOf` knows later what was merged. Nothing here depends on how it ends: a branch
  // that it does not take, or cannot, is brought by itself.
  const refreshed = runGit(folder, ["fetch", "--quiet", ...FETCH, "origin"]).ok;
  bring(folder, first.commit);
  const held = holdsProfile(folder, first.commit);
  if (held === false) return { ...first, refreshed };
  const profile = runGit(folder, ["cat-file", "blob", `${first.commit}:./${PROFILE}`]);
  if (held === null || !profile.ok) {
    throw new Error(`git could not read whether \`origin\` of ${folder} holds a ${PROFILE}, or what it says`);
  }
  const named = namedIn(profile.out);
  if (named === "wrong" || named.name === first.name) return { ...first, refreshed };
  const [other] = tipsOn(folder, [named.name]).tips;
  if (other === undefined) {
    const wanted = shown(named.name, TITLE_LIMIT);
    throw new Error(
      `\`origin\` of ${folder} has no branch ${wanted}, the default one by the profile there, which means main where it names none`,
    );
  }
  bring(folder, other.commit);
  return { ...other, refreshed };
}

/**
 * Fetches from `origin` of the project in a folder, and says what its default branch holds of an entry, whose works were
 * begun with `reference`, plain words that Honsha writes on a line of their own: a work that only speaks of the entry is
 * none of them.
 */
export function landedIn(folder: string, reference: string): Landed {
  const { name, commit, refreshed } = defaultOnOrigin(folder);
  const branch = `origin/${name}`;
  const line = `^- Reference: ${reference}[[:space:]]*$`;
  const found = runGit(folder, [
    "grep",
    "--files-with-matches",
    "--basic-regexp",
    "-e",
    line,
    commit,
    "--",
    "docs/work",
  ]);
  // git answers this question by what it ends with: 1 says that nothing was found, and any other that it could not look.
  if (!found.ok && found.status !== 1) throw new Error(`git could not look for the works of \`origin\` in ${folder}`);
  if (found.ok)
    return {
      branch,
      works: found.out.split("\n").map((file) => file.slice(commit.length + 1)),
      commits: [],
      refreshed,
    };
  const last = runGit(folder, ["log", `--max-count=${LAST}`, "--no-show-signature", "--format=%h %s", commit, "--"]);
  if (!last.ok) throw new Error(`git could not read the commits of \`origin\` in ${folder}`);
  return { branch, works: [], commits: last.out.split("\n"), refreshed };
}
