// `machine apply`: writes the machine's files of Claude Code as the home keeps them in `machine/claude/`, so that a
// machine is set up by cloning the home's folder and running it. It is the person's to run, in a terminal of their own:
// the files may hold the rules that keep the merge the person's, and a session of Claude Code does not change its own.

import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { isFolder, statOf } from "../../base/files.ts";
import { originOf, runGit, withStore } from "../../base/git.ts";
import { bring, defaultOnOrigin, type Tip } from "../../base/origin.ts";
import { copiesIn, setUpFolder, setUpStanding, type Standing } from "./set-up.ts";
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
function heldAs(held: Buffer, number: string): Buffer | undefined {
  const plain = Buffer.from(held.toString("latin1").replaceAll("\r\n", "\n"), "latin1");
  return [held, plain].find((text) => numberOf(text, number) === number);
}

/**
 * The plain files that a branch of `origin` holds under `machine/claude/`, by their paths from there, each with git's
 * number of its text. `store` is what has git read them there and not in the clone. git's words are not said: where the store
 * lacks the list git asks `origin` for it, and they may then hold the address.
 */
function copiesOn(root: string, { name, commit }: Tip, store: string): Map<string, string> {
  const asked = runGit(root, ["ls-tree", "-r", "-z", commit, "--", COPIES], withStore(store));
  const on = shown(`origin/${name}`, NAME_LIMIT);
  if (!asked.ok) throw new Error(`git could not list ${COPIES}/ on ${on}`);
  const held = asked.out.split("\0").filter((each) => each !== "");
  const files = held.flatMap((each) => {
    const [, number = "", path = ""] = /^100\d+ blob ([0-9a-f]+)\t(.*)$/s.exec(each) ?? [];
    return path === "" ? [] : [[path.slice(`${COPIES}/`.length), number] as const];
  });
  // A git that makes no links writes a text in the place of one, which would be taken for a copy.
  if (files.length < held.length)
    throw new Error(`${COPIES}/ on ${on} holds what is no plain file, as a symbolic link: take it out of the home`);
  return new Map(files);
}

/** A part of a path, of signs that every way takes as they are written: no `.` or `..`, which some take out of an address. */
const PART = String.raw`(?!\.\.?(?:/|$))(?:[\w.~+-]|%20)+`;

/**
 * A part of a path of this machine: words of letters, of any script, and of a few signs, with one blank between them. git on
 * Windows takes a path that Windows does not allow, as one that ends with a point or names a device, for a host called `C`.
 */
const WORD = String.raw`(?:(?!\p{DI})[\p{L}\p{M}\p{N}_.~+()&',-])+`;
const LOCAL = String.raw`(?!(?:\.\.?|(?:aux|con|nul|prn|com\p{N}|lpt\p{N}) *(?:\.[^/\\]*)?)(?:[/\\]|$))${WORD}(?: ${WORD})*(?<!\.)`;

/**
 * The forms of an address in which it is plain what git asks: a way, the host and the path; the short one of ssh,
 * `host:path`; and a path of this machine. git, and what it starts, read an address by other rules for each way, and may take
 * its host from the middle of it. So nothing here follows those rules: an address holds the signs that no way gives a
 * meaning, or it is in none of these forms. What a form keeps is said: all of it, but who signs in over http, which may be a
 * token. Over ssh the name is no secret, and says whose repository a server answers with.
 */
const PLAIN = [
  new RegExp(String.raw`^((?:https?|git)://)(?:[\w.~+-]+(?::[\w.~+-]*)?@)?([\w.-]+(?::\d+)?(?:/${PART})+/?)$`, "i"),
  new RegExp(String.raw`^(ssh://(?:[\w.+-]+@)?[\w.-]+(?::\d+)?(?:/${PART})+/?)$`, "i"),
  new RegExp(String.raw`^(?![a-zA-Z]:)((?:[\w.+-]+@)?[\w.-]+:/?${PART}(?:/${PART})*/?)$`),
  new RegExp(String.raw`^(file://(?:/[a-z]:)?(?:/${PART})+/?)$`, "i"),
  new RegExp(String.raw`^((?:[a-z]:[/\\]|[/\\]{1,2}|(?:\.\.?[/\\])+)${LOCAL}(?:[/\\]${LOCAL})*[/\\]?)$`, "iu"),
];

/**
 * The address of a repository without the token that may sign in there, or null where it is in none of the plain forms, or
 * too long to be said whole.
 */
export function placeOf(address: string): string | null {
  const [, ...kept] = PLAIN.map((form) => form.exec(address)).find((found) => found !== null) ?? [];
  const place = kept.join("");
  return place === "" || place.length > NAME_LIMIT ? null : place;
}

/** What the default branch of the home's `origin` holds now. */
interface Published {
  branch: Tip;
  /** The files under `machine/claude/`, as `copiesOn` says them. */
  files: Map<string, string>;
  /** Which repository was asked. */
  place: string;
}

/**
 * Asks the home's `origin` for what is published, with a store of objects that is empty, made for this run and gone after it.
 * Whatever writes in the home's folder could have the clone's own store say that another list of files is the published
 * one. The address is the one that git asks, once the person's configuration wrote it in another form.
 */
function publishedOn(root: string): Published {
  const address = originOf(root);
  if (address === null) throw new Error(`${slashes(root)} has no remote \`origin\``);
  const place = placeOf(address);
  if (place === null) {
    throw new Error(
      `the address of \`origin\` in ${slashes(root)} does not say plainly which repository it is. The person gives it as ` +
        `\`https://<host>/<path>\` or \`<host>:<path>\`, of letters, digits and \`.\`, \`_\`, \`~\`, \`+\` and \`-\`, with no part that is \`..\`, and of ${NAME_LIMIT} ` +
        "signs at most: a sign-in that holds others goes in git's own store of them",
    );
  }
  const store = mkdtempSync(join(tmpdir(), "honsha-hub-published-"));
  try {
    const branch = defaultOnOrigin(root);
    bring(root, branch, store);
    return { branch, files: copiesOn(root, branch, store), place };
  } finally {
    rmSync(store, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

/**
 * The texts of the files under `machine/claude/` that the default branch of `origin` holds now, taken from the home's
 * folder, where it holds the same, line ends aside; an error where it does not. An apply writes every one of them, the
 * rules that keep the merge the person's among them: a text that nobody approved would reach the machine, and so would an
 * older one, which lacks a rule added since. The texts themselves are compared: what git says of the folder's changes is
 * in the hands of whatever writes there. So is which repository `origin` is: it is said before anything is written.
 */
function publishedCopies(root: string, log: Log): Map<string, Buffer> {
  let here: Map<string, Buffer>;
  let published: Published;
  try {
    here = copiesIn(root);
    published = publishedOn(root);
  } catch (error) {
    throw new Error(`nothing was written: ${(error as Error).message}`, { cause: error });
  }
  const { branch, files: there, place } = published;
  const texts = new Map<string, Buffer>();
  const changed: string[] = [];
  for (const [file, number] of there) {
    const held = here.get(file);
    if (held === undefined) continue;
    const text = heldAs(held, number);
    if (text === undefined) changed.push(file);
    else texts.set(file, text);
  }
  const wrong: [string, string[]][] = [
    ["changed", changed],
    ["not there", [...here.keys()].filter((file) => !there.has(file))],
    ["there alone", [...there.keys()].filter((file) => !here.has(file))],
  ];
  const ofOrigin = shown(`origin/${branch.name}`, NAME_LIMIT);
  const said = wrong.filter(([, files]) => files.length > 0).map(([how, files]) => `${how}: ${some(files)}`);
  if (said.length === 0) {
    // Without the name of the branch: the repository chooses it, and could write there the address of another.
    log(line("read", `${place}, whose default branch says what is published`));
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
