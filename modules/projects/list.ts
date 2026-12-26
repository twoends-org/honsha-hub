// `projects`, `projects add` and `projects remove`: the list of the projects that the home manages. They write the
// home's list and nothing of a project.

import { basename, resolve } from "node:path";
import { isFolder } from "../../base/files.ts";
import { line, slashes, type Log } from "../../base/printing.ts";
import {
  folderHere,
  type Listed,
  nameProblem,
  NONE,
  noProject,
  readLists,
  samePath,
  writeLists,
} from "../../base/projects.ts";

const NOT_SAID = "(its folder on this machine is not said: `honsha-hub projects add <folder> <name>` says it)";

/** What is said of a folder that is taken in: who watches it is a setting of its host, which no command turns on here. */
const WATCHED =
  "What of its host's settings is yours to turn on, the warnings of vulnerable dependencies among them, `honsha host` " +
  "says in that folder, once it has joined the plugin Honsha.";

/** Names each project and its folder, then what stands beside the projects. */
export function projects(root: string, log: Log): void {
  const { projects: managed, beside } = readLists(root);
  if (managed.length === 0) log(NONE);
  const width = Math.max(0, ...[...managed, ...beside].map(({ name }) => name.length)) + 2;
  const name = (each: Listed): void => log(`${each.name.padEnd(width)}${each.path ?? NOT_SAID}`);
  managed.forEach(name);
  if (beside.length === 0) return;
  log("");
  log("Beside the projects, looked at with them and with no entry of the backlog:");
  beside.forEach(name);
}

/**
 * Has the home manage the project of a folder, read from `from` where its path is not whole, under the name given or
 * under the folder's own; or, with `beside`, look at a folder that is no project. A project that the home knows, and
 * whose folder this machine lacks or was not told, is said where it is, and stays what it was. Whether it has joined the plugin
 * Honsha is for `status` to say.
 */
export function projectsAdd(
  root: string,
  from: string,
  { folder, name, beside = false }: { folder: string; name?: string; beside?: boolean },
  log: Log,
): void {
  const lists = readLists(root);
  // An empty path would be the folder that the command runs in, which nobody named.
  if (folder === "") throw new Error("projects add takes a folder, and what it was given is empty");
  const whole = resolve(from, folder);
  const path = slashes(whole);
  if (!isFolder(whole)) throw new Error(`${path} is no folder`);

  const given = name ?? basename(whole);
  const problem = nameProblem(given);
  if (problem !== null) {
    throw new Error(
      name === undefined ? `${problem}. Give the project one: \`honsha-hub projects add <folder> <name>\`` : problem,
    );
  }
  const known = [...lists.projects, ...lists.beside];
  const named = known.find((each) => each.name === given);
  if (named !== undefined && "folder" in folderHere(named)) {
    throw new Error(`the home knows a project named ${given} already, ${named.path}`);
  }
  const same = known.find((each) => each.path !== null && samePath(each.path, whole));
  if (same !== undefined) throw new Error(`the home knows that folder already, as ${same.name}`);
  if (named !== undefined) {
    const placed = (list: Listed[]): Listed[] => list.map((each) => (each === named ? { ...each, path } : each));
    writeLists(root, { projects: placed(lists.projects), beside: placed(lists.beside) });
    log(line("ok", `${given} is ${path} on this machine`));
    log(WATCHED);
    return;
  }

  const added = { name: given, path };
  if (beside) writeLists(root, { ...lists, beside: [...lists.beside, added] });
  else writeLists(root, { ...lists, projects: [...lists.projects, added] });
  log(line("ok", `the home ${beside ? "looks beside the projects at" : "manages"} ${given}, ${path}`));
  log(WATCHED);
}

/** Has the home look at a project, or at a folder beside them, no longer. The folder is not the home's to touch. */
export function projectsRemove(root: string, name: string, log: Log): void {
  const { projects: managed, beside } = readLists(root);
  const looked = [...managed, ...beside];
  const found = looked.find((each) => each.name === name);
  if (found === undefined) throw new Error(noProject(looked, name));
  const others = (list: Listed[]): Listed[] => list.filter((each) => each !== found);
  writeLists(root, { projects: others(managed), beside: others(beside) });
  log(line("ok", `the home no longer looks at ${name}: its folder is left as it is`));
}
