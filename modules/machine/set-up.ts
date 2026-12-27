// The machine's set-up: the files of Claude Code's user folder that the home keeps a copy of, in `machine/claude/`,
// held here against the machine's own. Only `machine apply`, which the person runs, writes them.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { diff, isDeepStrictEqual } from "node:util";
import { isFolder, isLink, statOf, textIn, textOf } from "../../base/files.ts";
import { line, printable, slashes, wordsOf } from "../../base/printing.ts";
import { type Gitleaks, holdsSecret } from "../../base/secrets.ts";

export function setUpFolder(root: string): string {
  return join(root, "machine", "claude");
}

/** What is behind a symbolic link is not read, and a link is no file. */
function below(folder: string, from = ""): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((each) => {
    const path = `${from}${each.name}`;
    if (each.isDirectory()) return below(join(folder, each.name), `${path}/`);
    return each.isFile() ? [path] : [];
  });
}

/** Null where they can be read. What the copies hold is said, and what is behind a link is none of the home's. */
export function unreadCopies(root: string): string | null {
  const link = ["machine", "machine/claude"].find((path) => isLink(join(root, path)));
  return link === undefined ? null : `the home's ${link}/ is a symbolic link, and no copy is read through one`;
}

export function copiesIn(root: string): Map<string, Buffer> {
  const unread = unreadCopies(root);
  if (unread !== null) throw new Error(unread);
  const files = isFolder(setUpFolder(root)) ? below(setUpFolder(root)) : [];
  return new Map(files.toSorted().map((file) => [file, readFileSync(join(setUpFolder(root), file))]));
}

export interface Standing {
  /** The file's path in the home's set-up, and in Claude Code's folder, with forward slashes. */
  file: string;
  machinePath: string;
  state: "missing" | "differs" | "wrong";
  /** Of a settings file that differs, what differs; where a file does not parse, why: as `printable` writes them. */
  what: string[];
  /** Whether it is the home's copy that cannot be read, which nothing is then to be written from. */
  ofHub: boolean;
}

/**
 * The parser's words may quote a part of the text: they are given of the home's copy, for `copyLines` to leave out where it
 * holds a secret, and not of the machine's file. A mark of the encoding is wrong here, and not in the home's own files: what an apply writes,
 * Claude Code reads.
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

/** A key that is no plain word is put in quotes, so that it reads as one. */
function pathOf(at: string, key: string): string {
  const named = /^[\w$-]+$/.test(key) ? key : JSON.stringify(key);
  return at === "" ? named : `${at}.${named}`;
}

/**
 * Of a key that the home alone holds every value is said, so that whoever reads it sees what an apply would write. Of
 * the machine's only the paths are, and the items of lists as `beyond` says them: a value may be a secret, as a token
 * in `env`.
 */
function alone(value: unknown, path: string, side: "hub" | "machine"): string[] {
  const named = path === "" ? "the file" : path;
  if (isRecord(value) && Object.keys(value).length > 0) {
    return Object.entries(value).flatMap(([key, each]) => alone(each, pathOf(path, key), side));
  }
  if (isStrings(value) && value.length > 0) {
    if (side === "machine") return beyond(path, value);
    return value.map((each) => `${named} lacks ${JSON.stringify(each)}`);
  }
  return [
    side === "hub" ? `${named} is missing: the home holds ${JSON.stringify(value)}` : `${named} is the machine's alone`,
  ];
}

/**
 * The machine's rules that stop a tool, or ask before it runs, are said by their text: an apply would take them away,
 * and they name commands and folders, not what a secret holds.
 */
const GUARDS = new Set(["permissions.deny", "permissions.ask"]);

/**
 * The items of a list that is no guard are only counted: an allow rule quotes a command as it was typed, and a token
 * with it.
 */
function beyond(path: string, items: string[]): string[] {
  if (GUARDS.has(path)) return items.map((each) => `${path} also holds ${JSON.stringify(each)}`);
  const count = items.length;
  return [`${path} also holds ${count} ${count === 1 ? "item" : "items"} that the home does not`];
}

/** Claude Code reads the rules of the permissions in no order. In any other list, as the words of a command, it may count. */
const isOfNoOrder = (path: string): boolean => path.startsWith("permissions.");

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
  const areStrings = isStrings(hub) && isStrings(machine);
  const more = areStrings ? machine.filter((each) => !hub.includes(each)) : [];
  const besides = more.length === 0 ? [] : beyond(named, more);
  if (areStrings && isOfNoOrder(at))
    return [
      ...hub.filter((each) => !machine.includes(each)).map((each) => `${named} lacks ${JSON.stringify(each)}`),
      ...besides,
    ];
  if (isDeepStrictEqual(hub, machine)) return [];
  return [`${named} differs: the home holds ${JSON.stringify(hub)}`, ...besides];
}

function standingOf(copy: string, file: string, path: string): Standing | undefined {
  const at = { file, machinePath: slashes(path) };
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

export function setUpLines(found: Standing): string[] {
  const copy = printable(`machine/claude/${found.file}`);
  const machinePath = printable(found.machinePath);
  if (found.ofHub) return [line(found.state, `${copy}: ${found.what.join(" ")}`)];
  if (found.state === "missing") return [line("missing", `${machinePath}, which the home keeps as ${copy}`)];
  if (found.state === "wrong") return [line("wrong", `${machinePath}: ${found.what.join(" ")}`)];
  const said = line("differs", `${machinePath}, from the home's ${copy}`);
  return found.what.length === 0 ? [said] : [`${said}:`, ...found.what.map((each) => `  ${each}`)];
}

const linesIn = (text: string): string[] => text.replace(/\n$/, "").split("\n");

/**
 * What an apply would write of the home's copy and `setUpLines` does not say, for whoever is about to say yes to it: every
 * line that the machine's file lacks, where it would stand. Of the machine's own lines only how many go is said.
 */
export function linesToWrite({ file, machinePath, state }: Standing, copy: string): string[] {
  if (file.endsWith(".json")) return state === "differs" ? [] : alone(JSON.parse(copy), "", "hub").map(said);
  if (state === "missing") return linesIn(copy).map((each) => said(`+ ${each}`));
  const lines: string[] = [];
  let gone = 0;
  const sayGone = (): void => {
    if (gone > 0) lines.push(said(`- ${gone} ${gone === 1 ? "line" : "lines"} that the machine's file alone holds`));
    gone = 0;
  };
  for (const [side, each] of diff(linesIn(textOf(machinePath)), linesIn(copy))) {
    if (side === 1) gone += 1;
    else sayGone();
    if (side === -1) lines.push(said(`+ ${each}`));
  }
  sayGone();
  // One that ends its last line, and one that does not, hold the same lines.
  return lines.length === 0 ? [said("only how its last line ends differs")] : lines;
}

const said = (text: string): string => `  ${printable(text)}`;

/**
 * How the machine's files stand against the home's copies, as lines, and what gitleaks finds in these: they are in the
 * history of the home's repository, and a session reads the lines. Of a copy that holds a secret nothing that it holds
 * is said.
 */
export function copyLines(root: string, claude: string, gitleaks?: Gitleaks): { secrets: string[]; differs: string[] } {
  const copies = copiesIn(root);
  const secrets: string[] = [];
  const secret = new Set<string>();
  const unread = new Set<string>();
  for (const [file, held] of copies) {
    try {
      if (!holdsSecret(textIn(held), gitleaks)) continue;
      secret.add(file);
      secrets.push(
        line(
          "wrong",
          `${printable(`machine/claude/${file}`)}: gitleaks finds a secret in it, and nothing that it holds is said here. The person takes it out of the ` +
            "home, and has a new one made where it is used, since the home's history keeps this one",
        ),
      );
    } catch (error) {
      unread.add(printable(wordsOf(error)));
    }
  }
  // Where gitleaks is not there, each copy would say the same.
  for (const why of unread) secrets.push(line("unknown", `whether machine/claude/ holds a secret: ${why}`));
  const differs = setUpStanding(copies, claude).map((found) => (secret.has(found.file) ? withoutValues(found) : found));
  return { secrets, differs: differs.flatMap(setUpLines) };
}

function withoutValues(found: Standing): Standing {
  if (found.ofHub) return { ...found, what: ["the home's copy does not parse as JSON"] };
  return found.state === "differs" ? { ...found, what: [] } : found;
}

/**
 * Only the files that are not as the home's, in the order of the copies. What Claude Code's folder holds besides is the
 * machine's.
 */
export function setUpStanding(copies: Map<string, Buffer>, claude: string): Standing[] {
  return [...copies].flatMap(([file, held]) => standingOf(textIn(held), file, join(claude, file)) ?? []);
}
