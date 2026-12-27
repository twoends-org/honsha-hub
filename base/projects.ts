// The projects that the home manages: their names in `projects.json`, alike on every machine, and where each is on this
// one in `folders.json`, which git ignores.

import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { isFolder, objectIn, objectOf, onlyKeys, refuseLink } from "./files.ts";
import { trackedAs } from "./git.ts";
import { slashes } from "./printing.ts";

export const PROJECTS_FILE = "projects.json";

export const FOLDERS_FILE = "folders.json";

export const NONE = "The home manages no project: `honsha-hub projects add <folder>` names one.";

export interface Listed {
  name: string;
  /** Whole, with forward slashes; null where this machine was not told it. */
  path: string | null;
  /** A folder of the home's `baselines/`. */
  baseline?: string;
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
 * What git matches to a file of this name, for a line that is typed in a shell: a `?` stands for each byte of a sign that is
 * not seen, or that a shell may read.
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

function listed(each: unknown, position: number, folders: Map<string, string>): Listed {
  const held = objectOf(each);
  const { name } = held;
  if (typeof name !== "string" || name === "") {
    throw new Error(`${PROJECTS_FILE}: the project ${position} lacks its \`name\``);
  }
  onlyKeys(held, ["name", "baseline"], `${PROJECTS_FILE}: the project ${position}`);
  const problem = nameProblem(name);
  if (problem !== null) throw new Error(`${PROJECTS_FILE}: ${problem}`);
  const path = folders.get(name) ?? null;
  const { baseline } = held;
  if (baseline === undefined) return { name, path };
  if (typeof baseline !== "string" || !NAME.test(baseline)) {
    throw new Error(`${PROJECTS_FILE}: the baseline of ${name} is no name: ${NAME_IS}`);
  }
  return { name, path, baseline };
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
  return isListed ? looked : [...looked, { name: HOME, path: slashes(root) }];
}

const named = ({ name, baseline }: Listed): object => ({ name, ...(baseline === undefined ? {} : { baseline }) });

export function writeLists(root: string, { projects, beside }: Lists): void {
  const held = { projects: projects.map(named), ...(beside.length === 0 ? {} : { beside: beside.map(named) }) };
  const folders = [...projects, ...beside].flatMap(({ name, path }) => (path === null ? [] : [[name, path] as const]));
  const write = (file: string, data: object): void =>
    writeFileSync(join(root, file), `${JSON.stringify(data, null, 2)}\n`);
  for (const file of [FOLDERS_FILE, PROJECTS_FILE]) refuseLink(root, file);
  // The folders first: cut short between the two, a folder of no project is left, which nothing reads.
  write(FOLDERS_FILE, Object.fromEntries(folders));
  write(PROJECTS_FILE, held);
}
