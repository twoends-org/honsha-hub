// `machine apply`: writes the machine's files of Claude Code as the home keeps them in `machine/claude/`, once the person
// saw what would change. They run it, in a terminal of their own: the files may hold the rules that keep the merge the
// person's, and a session of Claude Code does not change its own.

import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { anythingAt, isFolder, opensAs, textIn } from "../../base/files.ts";
import { originOf, runGit, withStore } from "../../base/git.ts";
import { bring, defaultOnOrigin, type Tip } from "../../base/origin.ts";
import {
  copiesIn,
  linesToWrite,
  setUpFolder,
  setUpLines,
  setUpStanding,
  type Standing,
  unreadCopies,
} from "./set-up.ts";
import { line, printable, shown, slashes, type Log } from "../../base/printing.ts";
import { terminalFor, typedAs } from "../../base/paths.ts";

export const BY_HAND = typedAs("machine apply");

/** From the home's root, as git names it. */
const COPIES = "machine/claude";

/** Never the name of an earlier backup, since the first one holds the machine's own file, nor that of a link. */
function keptAs(path: string): string {
  let number = 1;
  const at = (each: number): string => `${path}.hub${each === 1 ? "" : `.${each}`}.bak`;
  while (anythingAt(at(number))) number += 1;
  return at(number);
}

function write(found: Standing, text: Buffer): string {
  const copy = `${COPIES}/${found.file}`;
  mkdirSync(dirname(found.machinePath), { recursive: true });
  let kept = "which the machine lacked";
  if (found.state !== "missing") {
    const backup = keptAs(found.machinePath);
    copyFileSync(found.machinePath, backup);
    kept = `the one before kept as ${backup}`;
  }
  // A session that reads the file meanwhile finds the old one or the new one, never a part of either.
  // The name is a new one each time, and `wx` takes none that is there: the text is written through no link.
  const written = `${found.machinePath}.hub.${randomUUID()}.tmp`;
  try {
    writeFileSync(written, text, { flag: "wx" });
    renameSync(written, found.machinePath);
  } finally {
    rmSync(written, { force: true });
  }
  return printable(line("written", `${found.machinePath}, from the home's ${copy}, ${kept}`));
}

/** How many names of files an error holds, and how much of each. */
const NAMES_LIMIT = 20;
const NAME_LIMIT = 200;

function namesForError(files: string[]): string {
  const names = files.toSorted().map((file) => shown(file, NAME_LIMIT));
  const more = names.length - NAMES_LIMIT;
  return more > 0 ? `${names.slice(0, NAMES_LIMIT).join(", ")} and ${more} more` : names.join(", ");
}

/** git's number of a text, by SHA-1 or SHA-256 as that of `like`, another number of the same repository. */
function numberOf(text: Buffer, like: string): string {
  const digest = createHash(like.length === 40 ? "sha1" : "sha256");
  return digest.update(`blob ${text.length}\0`).update(text).digest("hex");
}

/**
 * The text with this number: the file's as it is, or with git's line ends again where a system's git changed them.
 * Undefined where the file holds another one.
 */
function heldAs(held: Buffer, number: string): Buffer | undefined {
  const plain = Buffer.from(held.toString("latin1").replaceAll("\r\n", "\n"), "latin1");
  return [held, plain].find((text) => numberOf(text, number) === number);
}

/**
 * By the path under `machine/claude/`, git's number of each plain file's text, read in `store` and not in the clone.
 * git's words are not said where it fails: it asks `origin` for a list that the store lacks, and they may then hold the
 * address.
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

/**
 * A part of a path, of signs that every protocol takes as they are written: no `.` or `..`, which some take out of an
 * address.
 */
const PART = String.raw`(?!\.\.?(?:/|$))(?:[\w.~+-]|%20)+`;

/**
 * A part of a path of this machine, in letters of any script. git on Windows takes a path that Windows does not allow,
 * as one that ends with a point or names a device, for a host called `C`.
 */
const WORD = String.raw`(?:(?!\p{DI})[\p{L}\p{M}\p{N}_.~+()&',-])+`;
const LOCAL = String.raw`(?!(?:\.\.?|(?:aux|con|nul|prn|com\p{N}|lpt\p{N}) *(?:\.[^/\\]*)?)(?:[/\\]|$))${WORD}(?: ${WORD})*(?<!\.)`;

/**
 * The forms of an address in which it is plain which host git asks. git, and what it starts, read an address by other
 * rules for each protocol, and may take its host from the middle of it: one that holds a sign with a meaning in any of
 * them is in none of these forms.
 * A form captures what may be said: all but who signs in over http, which may be a token. Over ssh the name is no
 * secret, and says whose repository a server answers with.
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
export function plainAddressOf(address: string): string | null {
  const [, ...kept] = PLAIN.map((form) => form.exec(address)).find((found) => found !== null) ?? [];
  const plain = kept.join("");
  return plain === "" || plain.length > NAME_LIMIT ? null : plain;
}

interface Published {
  branch: Tip;
  /** As `copiesOn` gives them. */
  files: Map<string, string>;
  plainAddress: string;
}

/**
 * It reads through a store of objects that is empty and made for this run: whatever writes in the home's folder could
 * have the clone's own store say that another list of files is the published one.
 */
function publishedOn(root: string): Published {
  const address = originOf(root);
  if (address === null) throw new Error(`${slashes(root)} has no remote \`origin\``);
  const plainAddress = plainAddressOf(address);
  if (plainAddress === null) {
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
    return { branch, files: copiesOn(root, branch, store), plainAddress };
  } finally {
    rmSync(store, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

/**
 * The published texts, taken from the home's folder: it throws where that holds others, line ends aside, since a text
 * that nobody approved would reach the machine, or an older one that lacks a rule added since. The texts themselves are
 * compared: what git says of the folder's changes is in the hands of whatever writes there.
 * `from` is a line that says which repository was asked: which one `origin` is, too, is in the hands of whatever writes in
 * the folder. It leaves the name of the branch out: the repository chooses it, and could write there the address of
 * another.
 */
function publishedCopies(root: string): { texts: Map<string, Buffer>; from: string } {
  let here: Map<string, Buffer>;
  let published: Published;
  try {
    here = copiesIn(root);
    published = publishedOn(root);
  } catch (error) {
    throw new Error(`nothing was written: ${(error as Error).message}`, { cause: error });
  }
  const { branch, files: there, plainAddress } = published;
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
  const said = wrong.filter(([, files]) => files.length > 0).map(([how, files]) => `${how}: ${namesForError(files)}`);
  if (said.length === 0) {
    return { texts, from: line("read", `${plainAddress}, whose default branch says what is published`) };
  }
  throw new Error(
    `nothing was written: ${COPIES}/ in this folder is not what ${ofOrigin} holds now ` +
      `(${said.join("; ")}). An apply writes what is published: publish the change of the home, or bring the folder level ` +
      "with `git pull --ff-only`",
  );
}

/** What this machine holds, as a file, where the way to a file of the set-up goes through a folder. */
function filesInTheWay(claude: string, file: string): string[] {
  const folders = file.split("/").slice(0, -1);
  const way = [claude, ...folders.map((_, at) => join(claude, ...folders.slice(0, at + 1)))];
  return way.filter((path) => anythingAt(path) && !isFolder(path)).map(slashes);
}

function inTheWay(claude: string, files: string[]): string[] {
  const kinds: [string, string[]][] = [
    ["a file where the home keeps a folder", files.flatMap((file) => filesInTheWay(claude, file))],
    ["a folder where the home keeps a file", files.map((file) => slashes(join(claude, file))).filter(isFolder)],
  ];
  return kinds
    .filter(([, paths]) => paths.length > 0)
    .map(([what, paths]) => `${what}: ${namesForError([...new Set(paths)])}`);
}

interface Change {
  file: string;
  told: string[];
}

/**
 * What stands last, after every published word, and holds none, a file's name included: a long text may have the terminal
 * let go of what is said before it, and a line of one may look as if it were of another file, or the first of all. The
 * settings are counted by themselves, since they name programs that Claude Code runs.
 */
function toRead(changes: Change[], claude: string): string {
  const linesOf = (some: Change[]): number => some.reduce((sum, { told }) => sum + told.length, 0);
  const changesOf = (name: string): Change[] => changes.filter(({ file }) => opensAs(claude, file, name));
  const [settings, rules] = [changesOf("settings.json"), changesOf("CLAUDE.md")];
  const others = changes.filter((each) => !settings.includes(each) && !rules.includes(each));
  return (
    `All that would change stands in the last ${linesOf(changes)} lines above: ${linesOf(settings)} of settings.json, ` +
    `${linesOf(rules)} of CLAUDE.md and ${linesOf(others)} of ${others.length} other files. Where all of it is wanted, this line ` +
    "writes it, and nothing that changes meanwhile:"
  );
}

/**
 * The digest of all that the person is told and of the texts that would be written: whole, since whoever publishes the
 * texts could look for two that share a part of it.
 */
function signOf(told: string[], texts: Map<string, Buffer>): string {
  const all = [told, [...texts].map(([file, text]) => [file, text.toString("base64")])];
  return createHash("sha256").update(JSON.stringify(all)).digest("hex");
}

/**
 * Without the `sign` of what stands now it says all that would change, and the line that writes it, and writes nothing:
 * so a yes holds for what the person was told, and not where that has changed since, by who published or on the machine.
 * It throws before it writes anything inside a session of Claude Code, where a copy of the home cannot be read, where the
 * folder's set-up is not the published one, and where the machine has a file in the place of a folder of the set-up, or
 * a folder in the place of a file.
 */
export function machineApply(
  root: string,
  claude: string,
  env: Record<string, string | undefined>,
  log: Log,
  sign?: string,
): void {
  if ((env.CLAUDECODE ?? "") !== "") {
    throw new Error(
      "`machine apply` writes Claude Code's own settings, the rules of its sessions among them, and a session does not " +
        `change its own. The person runs it in ${terminalFor()}, outside Claude Code: ${BY_HAND}`,
    );
  }
  // Of a link, `publishedCopies` says that no copy is read through one.
  if (unreadCopies(root) === null && !isFolder(setUpFolder(root))) {
    throw new Error("the home holds no set-up of the machine: machine/claude/ is not there");
  }
  const { texts: copies, from } = publishedCopies(root);
  log(from);
  const standing = setUpStanding(copies, claude);
  const broken = standing.filter((found) => found.ofHub);
  if (broken.length > 0) {
    const why = broken.map((found) => `${printable(`machine/claude/${found.file}`)}: ${found.what.join(" ")}`);
    throw new Error(`nothing was written: ${why.join("; ")}`);
  }
  const blocking = inTheWay(
    claude,
    standing.map(({ file }) => file),
  );
  if (blocking.length > 0) {
    throw new Error(
      `nothing was written: this machine holds ${blocking.join("; ")}. The person looks at what is there and moves it ` +
        "away, or takes what the home keeps in its place out of the home, and runs this again",
    );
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
  const changes = standing.map((each) => ({
    file: each.file,
    told: [...setUpLines(each), ...linesToWrite(each, textIn(copies.get(each.file) ?? Buffer.alloc(0)))],
  }));
  const told = changes.flatMap((each) => each.told);
  const wanted = signOf([from, ...told], copies);
  if (sign !== wanted) {
    told.forEach((each) => log(each));
    const typed = typedAs(`machine apply ${wanted}`);
    if (sign !== undefined)
      throw new Error(
        `nothing was written: what stands now is not what that sign was given for. ${toRead(changes, claude)} ${typed}`,
      );
    log(`Nothing is written yet. ${toRead(changes, claude)}`);
    log(typed);
    return;
  }
  if (standing.some(({ state }) => state !== "missing"))
    log(
      "A file that is replaced is kept beside the new one, as `.bak`, with all that it held, a key or a password too: " +
        "delete it once nothing in it is needed.",
    );
  for (const [file, text] of copies) {
    const found = standing.find((each) => each.file === file);
    if (found !== undefined) log(write(found, text));
  }
  log(
    "The sessions that start from now on take them; one that is open may take the rules of `settings.json` at once, and keeps the `CLAUDE.md` that it read at its start.",
  );
}
