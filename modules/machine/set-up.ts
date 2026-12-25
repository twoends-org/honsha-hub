// The machine's set-up: the files of Claude Code's user folder that the home keeps a copy of, in `machine/claude/`, so
// that what a machine of the home needs does not hang on someone's memory when the home moves to another. The
// machine's files are held against these copies; only `machine apply`, which the person runs, writes them.

import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { isFolder, statOf, textIn, textOf } from "../../base/files.ts";
import { runGit } from "../../base/git.ts";
import { line, printable, slashes } from "../../base/printing.ts";

/** Where the home keeps its copies, by their paths in Claude Code's user folder. */
export function setUpFolder(root: string): string {
  return join(root, "machine", "claude");
}

/** The files and the symbolic links below a folder, by their paths from `from`. It goes into no link. */
function below(folder: string, from = ""): { path: string; link: boolean }[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((each) => {
    const path = `${from}${each.name}`;
    if (each.isDirectory()) return below(join(folder, each.name), `${path}/`);
    return each.isFile() || each.isSymbolicLink() ? [{ path, link: each.isSymbolicLink() }] : [];
  });
}

/** What the home's set-up holds of one kind, by the paths there, in order: nothing where there is no set-up. */
const kindIn = (root: string, links: boolean): string[] =>
  (isFolder(setUpFolder(root)) ? below(setUpFolder(root)) : [])
    .filter(({ link }) => link === links)
    .map(({ path }) => path)
    .toSorted();

/** The home's copies, by their paths there. A symbolic link is none, and neither is what lies past one. */
export const copiesIn = (root: string): Map<string, Buffer> =>
  new Map(kindIn(root, false).map((file) => [file, readFileSync(join(setUpFolder(root), file))]));

/** The symbolic links in the home's set-up, by their paths there. */
export const linksIn = (root: string): string[] => kindIn(root, true);

/**
 * The home's copies without the files that a git which makes no links wrote in the place of a symbolic link: an apply
 * leaves a link out, so none is to be said missing on the machine. Where git does not answer, all of them: what is said
 * from these is advice, and an apply asks `origin` for itself.
 */
export function copiesToBring(root: string): Map<string, Buffer> {
  const copies = copiesIn(root);
  const asked = runGit(setUpFolder(root), ["ls-files", "--stage", "-z"]);
  for (const each of asked.ok ? asked.out.split("\0") : []) {
    const [, link] = /^120000 [^\t]+\t(.+)$/s.exec(each) ?? [];
    if (link !== undefined) copies.delete(link);
  }
  return copies;
}

/**
 * Claude Code's user folder: the one that `CLAUDE_CONFIG_DIR` names, as Claude Code reads it, else `.claude` in the
 * user's home directory.
 */
export function claudeFolder(env: Record<string, string | undefined>, home: string): string {
  const named = env.CLAUDE_CONFIG_DIR;
  return named === undefined || named === "" ? join(home, ".claude") : resolve(named);
}

/** How a file of the machine stands against the home's copy. */
export interface Standing {
  /** The file's path in the home's set-up, and in Claude Code's folder, with forward slashes. */
  file: string;
  /** The machine's file. */
  path: string;
  state: "missing" | "differs" | "wrong";
  /** Of a settings file that differs, what differs; where a file does not parse, why: as `printable` writes them. */
  what: string[];
  /** Whether it is the home's copy that cannot be read, which nothing is then to be written from. */
  ofHub: boolean;
}

/**
 * A file's settings, or why they cannot be read. Of the home's copy, which holds no secret, the parser's words are
 * said; of the machine's file none, since a parser may quote a part of the text, and the machine's text may hold a
 * secret. A mark of its encoding is wrong here, and not in the home's own files: what an apply writes, Claude Code
 * reads.
 */
function parsed(text: string, whose: "hub" | "machine"): { value: unknown } | { problem: string } {
  try {
    return { value: JSON.parse(text) as unknown };
  } catch (error) {
    if (whose === "machine") return { problem: "the machine's file does not parse as JSON" };
    return {
      problem: `the home's copy does not parse as JSON: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStrings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((each) => typeof each === "string");
}

/** A key's path, with each name as it is where it is a plain word, and in quotes otherwise, so that it reads as one. */
function pathOf(at: string, key: string): string {
  const named = /^[\w$-]+$/.test(key) ? key : JSON.stringify(key);
  return at === "" ? named : `${at}.${named}`;
}

/**
 * A key that one side alone holds, said down to each value in it. Of the home's, every value, so that whoever reads it
 * sees what an apply would write, a hook's command or a rule's text, and not a name alone: the home's copy holds no
 * secret. Of the machine's, the paths of its keys and the items of its lists as `beyond` says them, and no other
 * value, which may be a secret, as a token in `env`.
 */
function alone(value: unknown, path: string, side: "hub" | "machine"): string[] {
  if (isRecord(value) && Object.keys(value).length > 0) {
    return Object.entries(value).flatMap(([key, each]) => alone(each, pathOf(path, key), side));
  }
  if (isStrings(value) && value.length > 0) {
    if (side === "machine") return beyond(path, value);
    return value.map((each) => `${path} lacks ${JSON.stringify(each)}`);
  }
  return [
    side === "hub" ? `${path} is missing: the home holds ${JSON.stringify(value)}` : `${path} is the machine's alone`,
  ];
}

/**
 * The lists of the machine whose items are said by their text: the rules that stop a tool or ask before it runs, which
 * an apply would take away, and which name commands and folders, not what a secret holds.
 */
const GUARDS = new Set(["permissions.deny", "permissions.ask"]);

/**
 * The items of a list that the machine holds and the home does not: a guard's by their text, any other list's by their
 * count alone, since an allow rule quotes a command as it was typed, and a token with it.
 */
function beyond(path: string, items: string[]): string[] {
  if (GUARDS.has(path)) return items.map((each) => `${path} also holds ${JSON.stringify(each)}`);
  const count = items.length;
  return [`${path} also holds ${count} ${count === 1 ? "item" : "items"} that the home does not`];
}

/**
 * What differs between the home's settings and the machine's, by the path of each key: a key that one side alone holds,
 * a value that is another, with the home's, and of a list of strings, as the rules of the permissions are, each item
 * that the home alone holds and those that the machine alone does, since Claude Code reads such a list in no order.
 */
function differences(hub: unknown, machine: unknown, at = ""): string[] {
  const named = at === "" ? "the file" : at;
  if (isRecord(hub) && isRecord(machine)) {
    const keys = [...Object.keys(hub), ...Object.keys(machine).filter((key) => !(key in hub))];
    return keys.flatMap((key) => {
      const path = pathOf(at, key);
      if (!(key in machine)) return alone(hub[key], path, "hub");
      if (!(key in hub)) return alone(machine[key], path, "machine");
      return differences(hub[key], machine[key], path);
    });
  }
  if (isStrings(hub) && isStrings(machine)) {
    const more = machine.filter((each) => !hub.includes(each));
    return [
      ...hub.filter((each) => !machine.includes(each)).map((each) => `${named} lacks ${JSON.stringify(each)}`),
      ...(more.length === 0 ? [] : beyond(named, more)),
    ];
  }
  if (isDeepStrictEqual(hub, machine)) return [];
  return [`${named} differs: the home holds ${JSON.stringify(hub)}`];
}

/** How one file of the machine stands against the home's copy, or nothing where it is the same. */
function standingOf(copy: string, file: string, path: string): Standing | undefined {
  const at = { file, path: slashes(path) };
  // The home's copy is read first: a copy that does not parse is never to be written, where the machine lacks it too.
  const hub = file.endsWith(".json") ? parsed(copy, "hub") : undefined;
  if (hub !== undefined && "problem" in hub) {
    return { ...at, state: "wrong", what: [printable(hub.problem)], ofHub: true };
  }
  const stat = statOf(path);
  if (stat === undefined || !stat.isFile()) return { ...at, state: "missing", what: [], ofHub: false };
  if (hub === undefined) {
    return copy === textOf(path) ? undefined : { ...at, state: "differs", what: [], ofHub: false };
  }
  const machine = parsed(textOf(path), "machine");
  if ("problem" in machine) return { ...at, state: "wrong", what: [machine.problem], ofHub: false };
  const what = differences(hub.value, machine.value).map(printable);
  return what.length === 0 ? undefined : { ...at, state: "differs", what, ofHub: false };
}

/**
 * How a file of the set-up stands, in lines as the plugin's `honsha doctor` writes them, with what differs below. A
 * file's name is printed as `printable` writes it; what differs is printed so already.
 */
export function setUpLines(found: Standing): string[] {
  const copy = printable(`machine/claude/${found.file}`);
  const path = printable(found.path);
  if (found.ofHub) return [line(found.state, `${copy}: ${found.what.join(" ")}`)];
  if (found.state === "missing") return [line("missing", `${path}, which the home keeps as ${copy}`)];
  if (found.state === "wrong") return [line("wrong", `${path}: ${found.what.join(" ")}`)];
  const said = line("differs", `${path}, from the home's ${copy}`);
  return found.what.length === 0 ? [said] : [`${said}:`, ...found.what.map((each) => `  ${each}`)];
}

/**
 * Each file of the home's set-up that Claude Code's folder lacks, holds otherwise or holds in a form that does not
 * parse, in the order of the files. What the folder holds besides is the machine's.
 */
export function setUpStanding(copies: Map<string, Buffer>, claude: string): Standing[] {
  return [...copies].flatMap(([file, held]) => standingOf(textIn(held), file, join(claude, file)) ?? []);
}
