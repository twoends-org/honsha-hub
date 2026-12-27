// What the backlog asks of a project's folder: how the project stands with Honsha, and what its default branch holds of
// an entry. Of the project's own files it reads the profile alone, and it writes nothing there but what a fetch brings.

import { join } from "node:path";
import { objectIn, plainFileIn, textOf } from "../../base/files.ts";
import { runGit } from "../../base/git.ts";
import { branchOnOrigin, bring, defaultOnOrigin, refresh, type Tip } from "../../base/origin.ts";
import { shown } from "../../base/printing.ts";
import { TITLE_LIMIT } from "./entries.ts";

const PROFILE = "honsha.json";

/** A profile that Honsha wrote holds a few hundred bytes. */
const PROFILE_LIMIT_BYTES = 1_000_000;

/** `begun`: the folder holds the profile, and the default branch does not. */
export type Join = "joined" | "begun" | "none";

/** Where the default branch is looked for when no profile names it, in Honsha's own order. */
const USUAL = [
  "refs/remotes/origin/HEAD",
  "refs/remotes/origin/main",
  "refs/heads/main",
  "refs/remotes/origin/master",
  "refs/heads/master",
];

const ORIGIN = "refs/remotes/origin/";

/** The default branch by a profile, or `wrong` where the profile or the name in it cannot be read. */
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
 * Null where there is no profile. One that is no plain file, as a symbolic link, counts as none, as it does for Honsha.
 */
function branchIn(folder: string): Named | null {
  const there = plainFileIn(folder, PROFILE);
  if (there === undefined) return null;
  return there.size > PROFILE_LIMIT_BYTES ? "wrong" : namedIn(textOf(join(folder, PROFILE)));
}

/** `names` are whole, as `refs/heads/main`: a tag can take the place of a short one. */
function knownOf(folder: string, names: string[]): string[] {
  const asked = runGit(folder, ["for-each-ref", "--format=%(refname)", ...names]);
  if (!asked.ok) throw new Error(`git cannot work in ${folder}: ${asked.said}`);
  const held = asked.out.split("\n");
  return names.filter((name) => held.includes(name));
}

/** Null where git cannot read the branch or the commit. A profile that is held as a symbolic link is none. */
function holdsProfile(folder: string, name: string): boolean | null {
  // Asked from the folder, which may be one inside its repository.
  const asked = runGit(folder, ["ls-tree", name, "--", PROFILE]);
  return asked.ok ? /^100\d{3} blob /.test(asked.out) : null;
}

/**
 * Where the profile cannot be read, or git does not know or cannot read the branch that it names, the project counts as
 * joined: Honsha itself then tells its session what is wrong. A folder with no profile may stand on a branch that lacks
 * it: then the first usual default branch that git knows decides.
 */
export function joinOf(folder: string): Join {
  const branch = branchIn(folder);
  if (branch === "wrong") return "joined";
  if (branch === null) {
    const [usual] = knownOf(folder, USUAL);
    return usual === undefined || holdsProfile(folder, usual) === false ? "none" : "joined";
  }
  const known = knownOf(folder, [`${ORIGIN}${branch.name}`, `refs/heads/${branch.name}`]);
  return known.length > 0 && known.every((name) => holdsProfile(folder, name) === false) ? "begun" : "joined";
}

export interface Landed {
  /** As `origin/main`. */
  branch: string;
  works: string[];
  /** The short hash and the title of each of the last ones: empty where a work names the entry. */
  commits: string[];
}

const COMMITS_LIMIT = 10;

/**
 * Goes neither by what the clone remembers, since `origin` may have moved or deleted its branches, nor by the folder,
 * which may stand on a branch that nobody merged. The profile on `origin`'s own default branch may name another one.
 */
function mergedOn(folder: string, first: Tip): Tip {
  bring(folder, first);
  const held = holdsProfile(folder, first.commit);
  if (held === false) return first;
  const profile = runGit(folder, ["cat-file", "blob", `${first.commit}:./${PROFILE}`]);
  if (held === null || !profile.ok) {
    throw new Error(`git could not read whether \`origin\` of ${folder} holds a ${PROFILE}, or what it says`);
  }
  const named = namedIn(profile.out);
  if (named === "wrong" || named.name === first.name) return first;
  const other = branchOnOrigin(folder, named.name);
  if (other === undefined) {
    const wanted = shown(named.name, TITLE_LIMIT);
    throw new Error(
      `\`origin\` of ${folder} has no branch ${wanted}, the default one by the profile there, which means main where it names none`,
    );
  }
  bring(folder, other);
  return other;
}

/**
 * Honsha writes `reference`, which holds plain words, on a line of its own: a work that only speaks of the entry does
 * not count. `stale` is called where the clone's own fetch fails: `joinOf` goes by what that fetch brings, and nothing
 * here does.
 */
export function landedIn(folder: string, reference: string, stale: () => void): Landed {
  const first = defaultOnOrigin(folder);
  // Said before anything else is asked: what comes after may end in an error of its own.
  if (!refresh(folder)) stale();
  const { name, commit } = mergedOn(folder, first);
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
  if (found.ok) {
    return { branch, works: found.out.split("\n").map((file) => file.slice(commit.length + 1)), commits: [] };
  }
  if (found.status !== 1) throw new Error(`git could not look for the works of \`origin\` in ${folder}`);
  const last = runGit(folder, [
    "log",
    `--max-count=${COMMITS_LIMIT}`,
    "--no-show-signature",
    "--format=%h %s",
    commit,
    "--",
  ]);
  if (!last.ok) throw new Error(`git could not read the commits of \`origin\` in ${folder}`);
  return { branch, works: [], commits: last.out.split("\n") };
}
