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

/** Whether a branch holds the profile, as a file, where the folder has it; null where git cannot read the branch. */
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
}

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

/** What is said where git knows none of the branches of `origin` that it was to look at. */
function unknown(folder: string, names: string[]): Error {
  const looked = names.map((name) => shown(name, TITLE_LIMIT)).join(", ");
  return new Error(`git knows no default branch of \`origin\` in ${folder}: it looked for ${looked}`);
}

/**
 * The default branch of `origin`, by its whole name. `origin` is asked which one it is, since a clone keeps the name that
 * it had then, and one that names none has it under a usual name. The profile there says it before the one in the folder,
 * which may stand on a branch that nobody merged.
 */
function defaultOnOrigin(folder: string): string {
  const now = /^ref: refs\/heads\/(.+)\tHEAD$/m.exec(
    askOrigin(folder, ["ls-remote", "--symref", "origin", "HEAD"]),
  )?.[1];
  const names = now === undefined ? ["main", "master"] : [now];
  const [first] = knownOf(
    folder,
    names.map((name) => ORIGIN + name),
  );
  // Where the clone does not fetch the branch that `origin` named, no other one is looked at in its place.
  if (first === undefined && now !== undefined) throw unknown(folder, names);
  const published = first !== undefined && holdsProfile(folder, first) === true;
  const named = published
    ? namedIn(runGit(folder, ["cat-file", "blob", `${first}:./${PROFILE}`]).out)
    : branchIn(folder);
  const said = named !== null && named !== "wrong";
  const [name] = said ? knownOf(folder, [ORIGIN + named.name]) : [first];
  if (name !== undefined) return name;
  throw unknown(folder, said ? [named.name] : names);
}

/**
 * Fetches from `origin` of the project in a folder, and says what its default branch holds of an entry, whose works were
 * begun with `reference`, plain words that Honsha writes on a line of their own: a work that only speaks of the entry is
 * none of them.
 */
export function landedIn(folder: string, reference: string): Landed {
  askOrigin(folder, ["fetch", "--quiet", "--no-recurse-submodules", "--no-auto-maintenance", "origin"]);
  const name = defaultOnOrigin(folder);
  const branch = name.slice("refs/remotes/".length);
  const line = `^- Reference: ${reference}[[:space:]]*$`;
  const found = runGit(folder, ["grep", "--files-with-matches", "--basic-regexp", "-e", line, name, "--", "docs/work"]);
  // git answers this question by what it ends with: 1 says that nothing was found, and any other that it could not look.
  if (!found.ok && found.status !== 1) throw new Error(`git could not look for the works of \`origin\` in ${folder}`);
  if (found.ok) return { branch, works: found.out.split("\n").map((file) => file.slice(name.length + 1)), commits: [] };
  const last = runGit(folder, ["log", `--max-count=${LAST}`, "--no-show-signature", "--format=%h %s", name, "--"]);
  if (!last.ok) throw new Error(`git could not read the commits of \`origin\` in ${folder}`);
  return { branch, works: [], commits: last.out.split("\n") };
}
