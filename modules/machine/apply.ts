// `machine apply`: writes the machine's files of Claude Code as the home keeps them in `machine/claude/`, so that a
// machine is set up by cloning the home's folder and running it. It is the person's to run, in a terminal of their own:
// the files may hold the rules that keep the merge the person's, and a session of Claude Code does not change its own.

import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { isFolder, statOf } from "../../base/files.ts";
import { runGit } from "../../base/git.ts";
import { bring, defaultOnOrigin, type Tip } from "../../base/origin.ts";
import { copiesIn, linksIn, setUpFolder, setUpStanding, type Standing } from "./set-up.ts";
import { line, printable, shown, slashes, type Log } from "../../base/printing.ts";
import { terminalFor, typedAs } from "../../base/paths.ts";

/** What the person types to bring the copies to the machine. */
export const BY_HAND = typedAs("machine apply");

/** The folder of the copies, from the home's root, as git and the commands' lines name it. */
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

/**
 * Writes one file of the machine with the text of the home's copy, whole at every moment, and keeps the one that it
 * replaces.
 */
function write(found: Standing, text: Buffer): string {
  const copy = `${COPIES}/${found.file}`;
  mkdirSync(dirname(found.path), { recursive: true });
  let kept = "which the machine lacked";
  if (found.state !== "missing") {
    const backup = keptAs(found.path);
    copyFileSync(found.path, backup);
    kept = `the one before kept as ${backup}`;
  }
  // A session that reads the file meanwhile finds the old one or the new one, never a part of either.
  const written = `${found.path}.hub.tmp`;
  writeFileSync(written, text);
  renameSync(written, found.path);
  return printable(line("written", `${found.path}, from the home's ${copy}, ${kept}`));
}

/** How many names of files an error holds, and how much of each. */
const NAMES_LIMIT = 20;
const NAME_LIMIT = 200;

/** Names of files as an error says them, in order, and the first of them where they are many. */
function some(files: string[]): string {
  const names = files.toSorted().map((file) => shown(file, NAME_LIMIT));
  const more = names.length - NAMES_LIMIT;
  return more > 0 ? `${names.slice(0, NAMES_LIMIT).join(", ")} and ${more} more` : names.join(", ");
}

/** The number by which git knows a text, of as many signs as `like`, another of the same repository. */
function numberOf(text: Buffer, like: string): string {
  const digest = createHash(like.length === 40 ? "sha1" : "sha256");
  return digest.update(`blob ${text.length}\0`).update(text).digest("hex");
}

/**
 * The text that git knows by a number, where a file holds it: as it is, or with the line ends that a system's git gave it
 * made those of git again. None where the file holds another one.
 */
function published(held: Buffer, number: string): Buffer | undefined {
  const plain = Buffer.from(held.toString("latin1").replaceAll("\r\n", "\n"), "latin1");
  return [held, plain].find((text) => numberOf(text, number) === number);
}

/** What a branch holds under `machine/claude/`, by the paths from there. */
interface OnBranch {
  /** The files, each with git's number of its text. */
  files: Map<string, string>;
  /** What is no plain file, as a symbolic link. */
  others: string[];
}

/**
 * What a branch of `origin` holds under `machine/claude/`. git's words are not said: a clone that lacks the list asks
 * `origin` for it, and they may then hold the address.
 */
function copiesOn(root: string, { name, commit }: Tip): OnBranch {
  const asked = runGit(root, ["ls-tree", "-r", "-z", commit, "--", COPIES]);
  if (!asked.ok) throw new Error(`git could not list ${COPIES}/ on ${shown(`origin/${name}`, NAME_LIMIT)}`);
  const all = asked.out.split("\0").flatMap((each) => {
    const [, mode = "", number = "", path = ""] = /^(\d+) \w+ ([0-9a-f]+)\t(.*)$/s.exec(each) ?? [];
    return path === "" ? [] : [{ plain: mode.startsWith("100"), number, file: path.slice(`${COPIES}/`.length) }];
  });
  return {
    files: new Map(all.filter(({ plain }) => plain).map(({ file, number }) => [file, number])),
    others: all.filter(({ plain }) => !plain).map(({ file }) => file),
  };
}

/**
 * The texts of the files under `machine/claude/` that the default branch of `origin` holds now, taken from the home's
 * folder, where it holds the same, line ends aside; an error where it does not. An apply writes every one of them, the
 * rules that keep the merge the person's among them: a text that nobody approved would reach the machine, and so would an
 * older one, which lacks a rule added since. `origin` is asked, and the texts themselves are compared: what the clone
 * remembers of `origin`, and what git says of the folder's changes, is in the hands of whatever writes there. What is no
 * plain file on `origin` is left out, and said: of a symbolic link some systems make a link in the folder, and others a
 * file that says where it leads.
 */
function publishedCopies(root: string, log: Log): Map<string, Buffer> {
  const here = copiesIn(root);
  let branch: Tip;
  let on: OnBranch;
  try {
    branch = defaultOnOrigin(slashes(root));
    bring(slashes(root), branch);
    on = copiesOn(root, branch);
  } catch (error) {
    throw new Error(`nothing was written: ${(error as Error).message}`, { cause: error });
  }
  const { files: there, others } = on;
  for (const file of others) here.delete(file);
  const texts = new Map<string, Buffer>();
  const changed: string[] = [];
  for (const [file, number] of there) {
    const held = here.get(file);
    if (held === undefined) continue;
    const text = published(held, number);
    if (text === undefined) changed.push(file);
    else texts.set(file, text);
  }
  const wrong: [string, string[]][] = [
    ["changed", changed],
    // A link too, which an apply leaves out only where `origin` holds it.
    [
      "not there",
      [...here.keys(), ...linksIn(root).filter((link) => !others.includes(link))].filter((file) => !there.has(file)),
    ],
    ["there alone", [...there.keys()].filter((file) => !here.has(file))],
  ];
  const ofOrigin = shown(`origin/${branch.name}`, NAME_LIMIT);
  const said = wrong.filter(([, files]) => files.length > 0).map(([how, files]) => `${how}: ${some(files)}`);
  if (said.length === 0) {
    if (others.length > 0)
      log(line("left", `${some(others)}: no plain file on ${ofOrigin}, and an apply writes files alone`));
    return texts;
  }
  throw new Error(
    `nothing was written: ${COPIES}/ in this folder is not what ${ofOrigin} holds now ` +
      `(${said.join("; ")}). An apply writes what is published: publish the change of the home, or bring the folder level ` +
      "with `git pull --ff-only`",
  );
}

/**
 * Writes each file of the home's set-up that Claude Code's folder lacks or holds otherwise, after it has read them all:
 * where a copy of the home cannot be read, nothing is written. Refused inside a session of Claude Code, and from a
 * folder whose set-up is not the one that the default branch of `origin` holds now.
 */
export function machineApply(root: string, claude: string, env: Record<string, string | undefined>, log: Log): void {
  if ((env.CLAUDECODE ?? "") !== "") {
    throw new Error(
      "`machine apply` writes Claude Code's own settings, the rules of its sessions among them, and a session does not " +
        `change its own. The person runs it in ${terminalFor()}, outside Claude Code: ${BY_HAND}`,
    );
  }
  if (!isFolder(setUpFolder(root))) {
    throw new Error("the home holds no set-up of the machine: machine/claude/ is not there");
  }
  const copies = publishedCopies(root, log);
  const standing = setUpStanding(copies, claude);
  const broken = standing.filter((found) => found.ofHub);
  if (broken.length > 0) {
    const why = broken.map((found) => `${printable(`machine/claude/${found.file}`)}: ${found.what.join(" ")}`);
    throw new Error(`nothing was written: ${why.join("; ")}`);
  }
  if (standing.length === 0) {
    log(
      line(
        "ok",
        `Claude Code's files in ${printable(slashes(claude))} are as the home holds them: nothing was written`,
      ),
    );
    return;
  }
  for (const [file, text] of copies) {
    const found = standing.find((each) => each.file === file);
    if (found === undefined) continue;
    // What differed, or why the machine's file could not be read, below what was written.
    const said = write(found, text);
    log(found.what.length === 0 ? said : `${said}:`);
    for (const each of found.what) log(`  ${each}`);
  }
  log(
    "The sessions that start from now on take them; one that is open may take the rules of `settings.json` at once, and keeps the `CLAUDE.md` that it read at its start.",
  );
}
