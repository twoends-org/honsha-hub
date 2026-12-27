// The projects that the home manages: their names in `projects.json`, alike on every machine, and where each is on this
// one in `folders.json`, which git ignores.

import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { isFolder, objectIn, objectOf, onlyKeys, refuseLink } from "./files.ts";
import { trackedAs } from "./git.ts";
import { FORMAT, HUB_FILE, readSettings, writeSettings } from "./hub.ts";
import { slashes } from "./printing.ts";

export const PROJECTS_FILE = "projects.json";

export const FOLDERS_FILE = "folders.json";

export const NONE = "The home manages no project: `honsha-hub projects add <folder>` names one.";

export interface Listed {
  name: string;
  /** Whole, with forward slashes; null where this machine was not told it. */
  path: string | null;
  /** Folders of the home's `baselines/`. */
  baselines: string[];
}

function canonicalPath(path: string): string {
  const whole = existsSync(path) ? realpathSync.native(path) : resolve(path);
  return process.platform === "win32" ? whole.toLowerCase() : whole;
}

export function samePath(one: string, other: string): boolean {
  return canonicalPath(one) === canonicalPath(other);
}

const NAME = /^[a-z0-9][a-z0-9-]*$/;
const NAME_IS = "small letters, digits and hyphens make one";

/**
 * Null where the name is good. A person types it after a command, and a baseline's is a folder of the home's: no name
 * may be a path that leads out of there.
 */
export function nameProblem(name: string, of: "project" | "baseline" = "project"): string | null {
  return NAME.test(name) ? null : `"${name}" is no name for a ${of}: ${NAME_IS}`;
}

export function noProject(projects: Listed[], name: string): string {
  const names = projects.length === 0 ? "none" : projects.map((each) => each.name).join(", ");
  return `the home knows no project named ${name}: it knows ${names}`;
}

export function folderHere({ name, path }: Listed): { folder: string } | { none: string } {
  if (path === null) {
    return {
      none: `where its folder is on this machine is not said: \`honsha-hub projects add <folder> ${name}\` says it`,
    };
  }
  return isFolder(path) ? { folder: path } : { none: `the folder ${path} is not there` };
}

/**
 * What git matches to a file of this name, for a line that is typed in a shell. Only the letters from A to Z, small or
 * not, the digits, `_`, `.` and `-` stay: a `?` stands for each byte of any other sign, a letter with an accent too, since a
 * shell may read it in its own way, or nobody see it.
 */
const patternOf = (name: string): string =>
  [...name].map((sign) => (/[\w.-]/.test(sign) ? sign : "?".repeat(Buffer.byteLength(sign)))).join("");

function readFolders(root: string): Map<string, string> {
  const file = join(root, FOLDERS_FILE);
  if (!existsSync(file)) return new Map();
  // git writes a commit's file over one that it ignores, without a word: whoever writes in the home's repository would
  // say in which folder of this machine each project is worked on.
  const tracked = trackedAs(root, FOLDERS_FILE);
  if (tracked !== undefined) {
    throw new Error(
      `${FOLDERS_FILE} is in the repository of the home, and nothing is read from it: it says where the projects are on one ` +
        "machine alone, and a commit may have written another's over this one's. The person takes it out, with " +
        `\`git rm --force -- "${patternOf(tracked)}"\` in ${slashes(root)} and a commit, and says where each project is here with ` +
        "`honsha-hub projects add <folder> <name>`",
    );
  }
  try {
    return new Map(
      Object.entries(objectIn(readFileSync(file, "utf8"), FOLDERS_FILE)).map(([name, path]) => {
        // A path that is not whole would be another folder from each place that a command runs in.
        if (typeof path !== "string" || !isAbsolute(path))
          throw new Error(`${FOLDERS_FILE} holds what is no whole path`);
        return [name, path];
      }),
    );
  } catch (error) {
    throw new Error(
      `${(error as Error).message}. It is this machine's alone, in the home's folder: delete it, and say where each ` +
        "project is with `honsha-hub projects add <folder> <name>`",
      { cause: error },
    );
  }
}

/** The form 1 held one name at most, under `baseline`. */
function baselinesOf(held: Record<string, unknown>, name: string): string[] {
  const { baselines = [] } = held;
  const names = "baseline" in held ? [held.baseline] : baselines;
  if (!Array.isArray(names)) throw new Error(`${PROJECTS_FILE}: the baselines of ${name} are no list`);
  return names.map((each, at) => {
    if (typeof each !== "string" || !NAME.test(each))
      throw new Error(`${PROJECTS_FILE}: a baseline of ${name} is no name: ${NAME_IS}`);
    if (names.indexOf(each) !== at) throw new Error(`${PROJECTS_FILE}: ${name} names the baseline ${each} twice`);
    return each;
  });
}

function listed(each: unknown, position: number, folders: Map<string, string>): Listed {
  const held = objectOf(each);
  const { name } = held;
  if (typeof name !== "string" || name === "") {
    throw new Error(`${PROJECTS_FILE}: the project ${position} lacks its \`name\``);
  }
  onlyKeys(held, ["name", "baseline" in held ? "baseline" : "baselines"], `${PROJECTS_FILE}: the project ${position}`);
  const problem = nameProblem(name);
  if (problem !== null) throw new Error(`${PROJECTS_FILE}: ${problem}`);
  return { name, path: folders.get(name) ?? null, baselines: baselinesOf(held, name) };
}

export interface Lists {
  projects: Listed[];
  /**
   * Folders that are looked at as the projects are, but take no entry: what the projects are worked with, as a plugin
   * of the person's own.
   */
  beside: Listed[];
}

/** Empty where the file is not there yet. Throws where a hand broke it: no command guesses at a list. */
export function readLists(root: string): Lists {
  const file = join(root, PROJECTS_FILE);
  if (!existsSync(file)) return { projects: [], beside: [] };
  const held = objectIn(readFileSync(file, "utf8"), PROJECTS_FILE);
  const { projects: managed, beside = [] } = held;
  if (!Array.isArray(managed)) throw new Error(`${PROJECTS_FILE} holds no list under \`projects\``);
  if (!Array.isArray(beside)) throw new Error(`${PROJECTS_FILE} holds something else than a list under \`beside\``);
  onlyKeys(held, ["projects", "beside"], PROJECTS_FILE);
  const folders = readFolders(root);
  const names = new Set<string>();
  const read = (list: unknown[]): Listed[] =>
    list.map((each, index) => {
      const project = listed(each, index + 1, folders);
      if (names.has(project.name)) throw new Error(`${PROJECTS_FILE} names ${project.name} twice`);
      names.add(project.name);
      return project;
    });
  return { projects: read(managed), beside: read(beside) };
}

export const readProjects = (root: string): Listed[] => readLists(root).projects;

export function readLooked(root: string): Listed[] {
  const { projects, beside } = readLists(root);
  return [...projects, ...beside];
}

/** No project has this name: it holds a space. */
const HOME = "the home";

export function readWithHome(root: string): Listed[] {
  const looked = readLooked(root);
  const isListed = looked.some(({ path }) => path !== null && samePath(path, root));
  return isListed ? looked : [...looked, { name: HOME, path: slashes(root), baselines: [] }];
}

const named = ({ name, baselines }: Listed): object => ({ name, ...(baselines.length === 0 ? {} : { baselines }) });

/**
 * It writes them in the last form, and brings a home of an earlier one to it: last, since the lists in the new form are read
 * under the number of the earlier one too.
 */
export function writeLists(root: string, { projects, beside }: Lists): void {
  const held = { projects: projects.map(named), ...(beside.length === 0 ? {} : { beside: beside.map(named) }) };
  const folders = [...projects, ...beside].flatMap(({ name, path }) => (path === null ? [] : [[name, path] as const]));
  const write = (file: string, data: object): void =>
    writeFileSync(join(root, file), `${JSON.stringify(data, null, 2)}\n`);
  const settings = readSettings(root);
  const isEarlier = settings.format < FORMAT;
  for (const file of [FOLDERS_FILE, PROJECTS_FILE, ...(isEarlier ? [HUB_FILE] : [])]) refuseLink(root, file);
  // The folders first: cut short between the two, a folder of no project is left, which nothing reads.
  write(FOLDERS_FILE, Object.fromEntries(folders));
  write(PROJECTS_FILE, held);
  if (isEarlier) writeSettings(root, { ...settings, format: FORMAT });
}
