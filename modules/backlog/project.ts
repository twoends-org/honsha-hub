// What the backlog asks of a project's folder: how the project stands with Honsha, and what its default branch holds of
// an entry. Of the project's own files it reads the profile alone, and it writes nothing there but what a fetch brings.

import { join } from "node:path";
import { objectIn, plainFileIn, textOf } from "../../base/files.ts";
import { NOT_FROM_THE_REMOTE, originOf, runGit } from "../../base/git.ts";
import { branchOnOrigin, bring, defaultOnOrigin, refresh, type Tip } from "../../base/origin.ts";
import { shown } from "../../base/printing.ts";
import { TITLE_LIMIT } from "./entries.ts";

const PROFILE = "honsha.json";

/** A profile that Honsha wrote holds a few hundred bytes. */
const PROFILE_LIMIT_BYTES = 1_000_000;

/**
 * `publishes`: it has joined with the modules `flow` and `guards` off, so a change is made on its default branch and goes
 * out by `honsha publish`. `begun`: the folder holds the profile, and the default branch does not.
 */
export type Join = "joined" | "publishes" | "begun" | "none";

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

/** Whether a profile turns off both modules that keep a change from the default branch, as `honsha publish` asks. */
function letsPublish(profile: string): boolean {
  try {
    const { modulesOff } = objectIn(profile, PROFILE);
    return Array.isArray(modulesOff) && modulesOff.includes("flow") && modulesOff.includes("guards");
  } catch {
    return false;
  }
}

/**
 * Null where there is no profile. One that is no plain file, as a symbolic link, counts as none, as it does for Honsha.
 * One that is longer than any is given as empty, which no profile is.
 */
function profileIn(folder: string): string | null {
  const there = plainFileIn(folder, PROFILE);
  if (there === undefined) return null;
  return there.size > PROFILE_LIMIT_BYTES ? "" : textOf(join(folder, PROFILE));
}

/** `names` are whole, as `refs/heads/main`: a tag can take the place of a short one. */
function knownOf(folder: string, names: string[]): string[] {
  const asked = runGit(folder, ["for-each-ref", "--format=%(refname)", ...names]);
  if (!asked.ok) throw new Error(`git cannot work in ${folder}: ${asked.said}`);
  const held = asked.out.split("\n");
  return names.filter((name) => held.includes(name));
}

/** Null where git cannot read the branch or the commit. A profile that is held as a symbolic link is none. */
function holdsProfile(folder: string, name: string, more?: NodeJS.ProcessEnv): boolean | null {
  // Asked from the folder, which may be one inside its repository.
  const asked = runGit(folder, ["ls-tree", name, "--", PROFILE], more);
  return asked.ok ? /^100\d{3} blob /.test(asked.out) : null;
}

/** Null where the branch holds no profile, or git cannot read it. */
function profileOn(folder: string, name: string, more?: NodeJS.ProcessEnv): string | null {
  if (holdsProfile(folder, name, more) !== true) return null;
  const asked = runGit(folder, ["cat-file", "blob", `${name}:./${PROFILE}`], more);
  return asked.ok ? asked.out : null;
}

/**
 * Null where git does not know the default branch. One with a usual name may be anybody's: where there is an `origin`, it
 * says which one is the default.
 */
function surelyDefault(folder: string): string | null {
  const [usual] = knownOf(folder, USUAL);
  return usual === undefined || (usual !== USUAL[0] && originOf(folder) !== null) ? null : usual;
}

/**
 * A module is off where the folder's profile and the merged one both say so, as Honsha counts it: a change that turns one
 * off is held to it until it is merged. The branch that the folder's profile names is the default one only where the
 * profile on the usual default branch names it too. Whatever is not known makes the answer no.
 */
function publishes(folder: string, profile: string, branch: string, branchRef: string): boolean {
  if (!letsPublish(profile)) return false;
  const usual = surelyDefault(folder);
  const own = usual === null ? null : profileOn(folder, usual);
  if (own === null) return false;
  const named = namedIn(own);
  return named !== "wrong" && named.name === branch && letsPublish(profileOn(folder, branchRef) ?? "");
}

/**
 * Where the profile cannot be read, or git does not know or cannot read the branch that it names, the project counts as
 * joined: Honsha itself then tells its session what is wrong. A folder with no profile may stand on a branch that lacks
 * it: then the first usual default branch that git knows decides.
 */
export function joinOf(folder: string): Join {
  const profile = profileIn(folder);
  if (profile === null) {
    const [usual] = knownOf(folder, USUAL);
    return usual === undefined || holdsProfile(folder, usual) === false ? "none" : "joined";
  }
  const branch = namedIn(profile);
  if (branch === "wrong") return "joined";
  // `origin`'s comes first: what is only on this machine's branch is not merged.
  const known = knownOf(folder, [`${ORIGIN}${branch.name}`, `refs/heads/${branch.name}`]);
  const [branchRef] = known;
  if (branchRef === undefined) return "joined";
  if (known.every((name) => holdsProfile(folder, name) === false)) {
    // The folder's own profile may name a branch that is not the default one.
    const [usual] = knownOf(folder, USUAL);
    return usual === undefined || holdsProfile(folder, usual) === false ? "begun" : "joined";
  }
  return publishes(folder, profile, branch.name, branchRef) ? "publishes" : "joined";
}

/** The project's default branch, or why it is not known, as a line goes on after "and". */
type Default = { name: string } | { unknown: string };

const NOT_TOLD: Default = {
  unknown:
    "git does not know there which its default branch is, as `git remote set-head origin --auto` may tell it where it has an `origin`",
};

const NOT_READ: Default = {
  unknown: "the `honsha.json` that is merged there, which would name its default branch, cannot be read",
};

function defaultOf(folder: string): Default {
  const usual = surelyDefault(folder);
  if (usual === null) return NOT_TOLD;
  if (holdsProfile(folder, usual, NOT_FROM_THE_REMOTE) !== false) {
    const named = namedIn(profileOn(folder, usual, NOT_FROM_THE_REMOTE) ?? "");
    return named === "wrong" ? NOT_READ : named;
  }
  const points = runGit(folder, ["for-each-ref", "--format=%(symref)", usual]);
  if (!points.ok) return NOT_TOLD;
  return { name: (points.out.trim() || usual).replace(/^refs\/(?:heads|remotes\/origin)\//, "") };
}

/** What is merged of a branch comes first, as `origin` holds it. */
export const refOf = (folder: string, branch: string, below = [ORIGIN, "refs/heads/"]): string | undefined =>
  knownOf(
    folder,
    below.map((each) => `${each}${branch}`),
  )[0];

/** False on a branch that was just made and has no commit yet, whatever the others hold. */
export function standsOnCommit(folder: string): boolean {
  const asked = runGit(folder, ["rev-parse", "--quiet", "--verify", "HEAD"]);
  return asked.ok || asked.status !== 1;
}

/** The folder may also stand on a commit that no branch and no tag holds. */
export function isEmpty(folder: string): boolean {
  // By its default format git reads what the ref points to, which a clone may lack.
  const any = runGit(folder, ["for-each-ref", "--count=1", "--format=%(refname)"]);
  return any.ok && any.out === "" && !standsOnCommit(folder);
}

export interface Standing {
  /** Null where the folder stands on a commit alone. */
  branch: string | null;
  /**
   * The merged profile says which that is, and never the folder's own, which comes with the branch that is asked about.
   */
  standard: Default;
}

export function standingOf(folder: string): Standing {
  const head = runGit(folder, ["symbolic-ref", "--quiet", "HEAD"]);
  return { branch: head.ok ? head.out.replace(/^refs\/heads\//, "") : null, standard: defaultOf(folder) };
}

/** Whatever is not known makes the answer no. */
export function standsOnDefault(folder: string): boolean {
  const { branch, standard } = standingOf(folder);
  return isEmpty(folder) || ("name" in standard && branch === standard.name);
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
 * Honsha writes a work's reference on a line of its own: a work that only speaks of the entry does not count. Each of
 * `references` holds plain words, and any one is enough. `stale` is called where the clone's own fetch fails: `joinOf`
 * goes by what that fetch brings, and nothing here does.
 */
export function landedIn(folder: string, references: string[], stale: () => void): Landed {
  const first = defaultOnOrigin(folder);
  // Said before anything else is asked: what comes after may end in an error of its own.
  if (!refresh(folder)) stale();
  const { name, commit } = mergedOn(folder, first);
  const branch = `origin/${name}`;
  const lines = references.flatMap((each) => ["-e", `^- Reference: ${each}[[:space:]]*$`]);
  const found = runGit(folder, [
    "grep",
    "--files-with-matches",
    "--basic-regexp",
    ...lines,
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
