// `machine apply`: writes the machine's files of Claude Code as the hub keeps them in `machine/claude/`, so that a
// machine is set up by cloning the hub's folder and running it. It is the person's to run, in a terminal of their own:
// the files may hold the rules that keep the merge the person's, and a session of Claude Code does not change its own.

import { copyFileSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { isFolder, statOf } from "../../base/files.ts";
import { runGit } from "../../base/git.ts";
import { setUpFolder, setUpStanding, type Standing } from "./set-up.ts";
import { line, printable, shown, slashes, type Log } from "../../base/printing.ts";
import { typedAs } from "../../base/paths.ts";

/** What the person types to bring the copies to the machine. */
export const BY_HAND = typedAs("machine apply");

/** The folder of the copies, from the hub's root, as git and the commands' lines name it. */
const COPIES = "machine/claude";

/**
 * Where the file that an apply replaces is kept: `<name>.hub.bak`, or with a number where an earlier apply kept one
 * there, so that the machine's own file, which the first apply replaced, is never lost.
 */
function keptAs(path: string): string {
  let number = 1;
  const at = (each: number): string => `${path}.hub${each === 1 ? "" : `.${each}`}.bak`;
  while (statOf(at(number)) !== undefined) number += 1;
  return at(number);
}

/** Writes one file of the machine from the hub's copy, whole at every moment, and keeps the one that it replaces. */
function write(root: string, found: Standing): string {
  const copy = `machine/claude/${found.file}`;
  mkdirSync(dirname(found.path), { recursive: true });
  let kept = "which the machine lacked";
  if (found.state !== "missing") {
    const backup = keptAs(found.path);
    copyFileSync(found.path, backup);
    kept = `the one before kept as ${backup}`;
  }
  // A session that reads the file meanwhile finds the old one or the new one, never a part of either.
  const written = `${found.path}.hub.tmp`;
  writeFileSync(written, readFileSync(join(setUpFolder(root), found.file)));
  renameSync(written, found.path);
  return printable(line("written", `${found.path}, from the hub's ${copy}, ${kept}`));
}

/** How many names of files an error holds, and how much of each. */
const NAMES_LIMIT = 20;
const NAME_LIMIT = 200;

/** The files under `machine/claude/` that a question to git names, by their paths from that folder, as they are printed. */
function namedBy(root: string, args: string[]): string[] {
  const asked = runGit(root, [...args, "-z", "--", COPIES]);
  if (!asked.ok) {
    throw new Error(`nothing was written: git did not say how ${COPIES}/ stands: ${shown(asked.said, NAME_LIMIT)}`);
  }
  const names = asked.out.split("\0").filter((name) => name !== "");
  return names.toSorted().map((name) => shown(name.replace(`${COPIES}/`, ""), NAME_LIMIT));
}

/** Names as an error says them, the first of them where they are many. */
function some(names: string[]): string {
  const more = names.length - NAMES_LIMIT;
  return more > 0 ? `${names.slice(0, NAMES_LIMIT).join(", ")} and ${more} more` : names.join(", ");
}

/**
 * Refuses an apply from a folder whose set-up was not published. An apply writes every file under
 * `machine/claude/`, the rules that keep the merge the person's among them: a copy that something changed in the
 * folder with no commit, a file that no commit holds, one that git ignores included, and a commit that was not published
 * would each reach the machine with nobody having approved it. git is asked, with no shell. The default
 * branch is the one that `origin` has as git holds it here, since a commit made on the local branch alone was
 * published nowhere; where git names none, the question has no answer, and that refuses too.
 */
function refuseUnpublished(root: string): void {
  const changed = namedBy(root, ["diff", "--name-only", "HEAD"]);
  const untracked = namedBy(root, ["ls-files", "--others"]);
  // git passes over a file that it was told to take as unchanged: every letter but H says that it was told something.
  const passedOver = namedBy(root, ["ls-files", "-v"]).filter((name) => !name.startsWith("H "));
  if (changed.length > 0 || untracked.length > 0 || passedOver.length > 0) {
    const held = [
      ...(changed.length > 0 ? [`as changed ${some(changed)}`] : []),
      ...(untracked.length > 0 ? [`as untracked ${some(untracked)}`] : []),
      ...(passedOver.length > 0 ? [`as not to be looked at ${some(passedOver.map((name) => name.slice(2)))}`] : []),
    ];
    throw new Error(
      `nothing was written: under ${COPIES}/ git holds ${held.join(", and ")}: an apply writes the files of a commit ` +
        "that origin holds. Publish them with a change of the hub, or put them aside, as `git stash --include-untracked` " +
        "does of those that git does not ignore",
    );
  }
  const named = runGit(root, ["symbolic-ref", "--quiet", "--short", "refs/remotes/origin/HEAD"]);
  if (!named.ok || named.out === "") {
    throw new Error(
      "nothing was written: git names no default branch of `origin` here, so whether a default branch holds the " +
        "commit that this folder stands on cannot be told: `git remote set-head origin --auto` asks the host for it",
    );
  }
  const branch = shown(named.out, NAME_LIMIT);
  const held = runGit(root, ["merge-base", "--is-ancestor", "HEAD", `refs/remotes/${named.out}`]);
  if (held.ok) return;
  // git answers this question by what it ends with: 1 says no, and any other that it could not tell.
  if (held.status !== 1) {
    throw new Error(
      `nothing was written: git did not say whether ${branch} holds the commit that this folder stands on: ` +
        shown(held.said, NAME_LIMIT),
    );
  }
  const at = runGit(root, ["rev-parse", "--short=12", "HEAD"]).out;
  throw new Error(
    `nothing was written: this folder stands on the commit ${at}, which ${branch}, the default branch as git holds ` +
      "it here, does not hold: `machine apply` is run in the hub's main folder, on the default branch, once the " +
      "change is published",
  );
}

/**
 * Writes each file of the hub's set-up that Claude Code's folder lacks or holds otherwise, after it has read them all:
 * where a copy of the hub cannot be read, nothing is written. Refused inside a session of Claude Code, and from a
 * folder whose set-up is not that of a commit that the default branch holds.
 */
export function machineApply(root: string, claude: string, env: Record<string, string | undefined>, log: Log): void {
  if ((env.CLAUDECODE ?? "") !== "") {
    throw new Error(
      "`machine apply` writes Claude Code's own settings, the rules of its sessions among them, and a session does not " +
        `change its own. The person runs it in a terminal of their own, outside Claude Code: ${BY_HAND}`,
    );
  }
  if (!isFolder(setUpFolder(root))) {
    throw new Error("the hub holds no set-up of the machine: machine/claude/ is not there");
  }
  refuseUnpublished(root);
  const standing = setUpStanding(root, claude);
  const broken = standing.filter((found) => found.ofHub);
  if (broken.length > 0) {
    const why = broken.map((found) => `${printable(`machine/claude/${found.file}`)}: ${found.what.join(" ")}`);
    throw new Error(`nothing was written: ${why.join("; ")}`);
  }
  if (standing.length === 0) {
    log(
      line("ok", `Claude Code's files in ${printable(slashes(claude))} are as the hub holds them: nothing was written`),
    );
    return;
  }
  for (const found of standing) {
    // What differed, or why the machine's file could not be read, below what was written.
    const said = write(root, found);
    log(found.what.length === 0 ? said : `${said}:`);
    for (const each of found.what) log(`  ${each}`);
  }
  log(
    "The sessions that start from now on take them; one that is open may take the rules of `settings.json` at once, and keeps the `CLAUDE.md` that it read at its start.",
  );
}
