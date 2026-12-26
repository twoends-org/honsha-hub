// The projects that the home manages, which the home's own commands write and no command of a project does: their names
// in `projects.json`, alike on every machine, and where each is on this one in `folders.json`, which git ignores.

import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { isFolder, objectIn, objectOf, onlyKeys } from "./files.ts";
import { slashes } from "./printing.ts";

export const PROJECTS_FILE = "projects.json";

/** The folder of each project on this machine, by its name: it is this machine's alone, and in no commit. */
export const FOLDERS_FILE = "folders.json";

export const NONE = "The home manages no project: `honsha-hub projects add <folder>` names one.";

/** What a command says of an entry for a folder beside the projects. */
export const noEntry = (name: string): string =>
  `${name} takes no entry: it stands beside the projects, and is changed in its own folder, as that folder says`;

export interface Listed {
  /** What the home calls the project: small letters, digits and hyphens. */
  name: string;
  /** The project's folder on this machine, whole, with forward slashes; null where this machine was not told it. */
  path: string | null;
  /** The baseline that the project follows, a folder of the home's `baselines/`, where it follows one. */
  baseline?: string;
}

/** A path as the system itself names it, so that two ways to write one folder are one. */
function real(path: string): string {
  const whole = existsSync(path) ? realpathSync.native(path) : resolve(path);
  return process.platform === "win32" ? whole.toLowerCase() : whole;
}

/** Whether two paths are one folder, however each is written. */
export function samePath(one: string, other: string): boolean {
  return real(one) === real(other);
}

const NAME = /^[a-z0-9][a-z0-9-]*$/;
const NAME_IS = "small letters, digits and hyphens make one";

/**
 * What is wrong with a name of a project or of a baseline, or null: a name is what a person types after a command,
 * and a baseline's is a folder of the home's, which no path that a name could be reaches out of.
 */
export function nameProblem(name: string, of: "project" | "baseline" = "project"): string | null {
  return NAME.test(name) ? null : `"${name}" is no name for a ${of}: ${NAME_IS}`;
}

/** What a command says of a name that is none of those that it looks at. */
export function noProject(projects: Listed[], name: string): string {
  const names = projects.length === 0 ? "none" : projects.map((each) => each.name).join(", ");
  return `the home knows no project named ${name}: it knows ${names}`;
}

/** The folder of a project where it can be looked at, or why it cannot. */
export function folderHere({ name, path }: Listed): { folder: string } | { none: string } {
  if (path === null) {
    return {
      none: `where its folder is on this machine is not said: \`honsha-hub projects add <folder> ${name}\` says it`,
    };
  }
  return isFolder(path) ? { folder: path } : { none: `the folder ${path} is not there` };
}

/** The folders that this machine was told, by the names of their projects. */
function readFolders(root: string): Map<string, string> {
  const file = join(root, FOLDERS_FILE);
  if (!existsSync(file)) return new Map();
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

/** One project of the file, or what is wrong with it. */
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

/** What `projects.json` holds. */
export interface Lists {
  /** The projects that the home manages. */
  projects: Listed[];
  /**
   * The folders that are looked at as the projects are, and are none: they take no entry, and each is changed in its
   * own folder. A person keeps there what the projects are worked with, as a plugin of their own.
   */
  beside: Listed[];
}

/**
 * The lists of the home at `root`, empty where the file is not there yet. A file that a hand broke is refused with
 * what is wrong in it: no command guesses at a list.
 */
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

/** The projects that the home manages. */
export const readProjects = (root: string): Listed[] => readLists(root).projects;

/** Every folder that is looked at: the projects, then what stands beside them. */
export function readLooked(root: string): Listed[] {
  const { projects, beside } = readLists(root);
  return [...projects, ...beside];
}

/** How a command calls the home, beside the names of the projects: none of those holds a space. */
const HOME = "the home";

/** Every folder that is looked at, in the order of the lists, and then the home, where it is none of them. */
export function readWithHome(root: string): Listed[] {
  const looked = readLooked(root);
  const isListed = looked.some(({ path }) => path !== null && samePath(path, root));
  return isListed ? looked : [...looked, { name: HOME, path: slashes(root) }];
}

/** A project as `projects.json` names it: alike on every machine. */
const named = ({ name, baseline }: Listed): object => ({ name, ...(baseline === undefined ? {} : { baseline }) });

export function writeLists(root: string, { projects, beside }: Lists): void {
  const held = { projects: projects.map(named), ...(beside.length === 0 ? {} : { beside: beside.map(named) }) };
  const folders = [...projects, ...beside].flatMap(({ name, path }) => (path === null ? [] : [[name, path] as const]));
  const write = (file: string, data: object): void =>
    writeFileSync(join(root, file), `${JSON.stringify(data, null, 2)}\n`);
  // The folders first: cut short between the two, a folder of no project is left, which nothing reads.
  write(FOLDERS_FILE, Object.fromEntries(folders));
  write(PROJECTS_FILE, held);
}
