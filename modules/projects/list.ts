// `projects`, `projects add` and `projects remove`: the list of the projects that the home manages. They write the
// home's list and nothing of a project.

import { realpathSync } from "node:fs";
import { basename, resolve } from "node:path";
import { isFolder } from "../../base/files.ts";
import { holderOfGit, runGit } from "../../base/git.ts";
import { line, slashes, type Log } from "../../base/printing.ts";
import {
  folderHere,
  type Listed,
  nameProblem,
  NONE,
  noProject,
  readProjects,
  samePath,
  writeProjects,
} from "../../base/projects.ts";

const NOT_SAID = "(its folder on this machine is not said: `honsha-hub projects add <folder> <name>` says it)";

/** Who watches a repository is a setting of its host, which no command turns on here. */
const WATCHED =
  "Once it has joined Honsha, `honsha host` in that folder says which settings of its host are still to turn on, as the " +
  "warnings of vulnerable dependencies.";

export function projects(root: string, log: Log): void {
  const managed = readProjects(root);
  if (managed.length === 0) log(NONE);
  const width = Math.max(0, ...managed.map(({ name }) => name.length)) + 2;
  for (const { name, path } of managed) log(`${name.padEnd(width)}${path ?? NOT_SAID}`);
}

/**
 * A project that the home knows, and whose folder this machine lacks or was not told, is given this folder and stays
 * what it was. Whether the folder has joined Honsha is for `status` to say.
 */
export function projectsAdd(
  root: string,
  from: string,
  { folder, name }: { folder: string; name?: string },
  log: Log,
): void {
  const known = readProjects(root);
  // An empty path would be the folder that the command runs in, which nobody named.
  if (folder === "") throw new Error("projects add takes a folder, and what it was given is empty");
  const whole = resolve(from, folder);
  const path = slashes(whole);
  if (!isFolder(whole)) throw new Error(`${path} is no folder`);
  // `runGit` throws where the folder's configuration says how a remote is reached. Where git cannot work in a
  // repository that is there, as one of another user of the machine, nothing says what its configuration holds.
  const there = runGit(path, ["rev-parse", "--git-dir"]);
  if (!there.ok && holderOfGit(realpathSync(whole)) !== null)
    throw new Error(
      `git cannot work in ${path}, so what its configuration has git do is not known. Where someone handed the folder ` +
        `over, or it is another user's, clone its repository anew. git says: ${there.said}`,
    );

  const given = name ?? basename(whole);
  const problem = nameProblem(given);
  if (problem !== null) {
    throw new Error(
      name === undefined ? `${problem}. Give the project one: \`honsha-hub projects add <folder> <name>\`` : problem,
    );
  }
  const named = known.find((each) => each.name === given);
  if (named !== undefined && "folder" in folderHere(named)) {
    throw new Error(`the home knows a project named ${given} already, ${named.path}`);
  }
  const same = known.find((each) => each.path !== null && samePath(each.path, whole));
  if (same !== undefined) throw new Error(`the home knows that folder already, as ${same.name}`);
  if (named !== undefined) {
    writeProjects(
      root,
      known.map((each) => (each === named ? { ...each, path } : each)),
    );
    log(line("ok", `${given} is ${path} on this machine`));
    log(WATCHED);
    return;
  }

  const added: Listed = { name: given, path, baselines: [] };
  writeProjects(root, [...known, added]);
  log(line("ok", `the home manages ${given}, ${path}`));
  log(WATCHED);
}

export function projectsRemove(root: string, name: string, log: Log): void {
  const managed = readProjects(root);
  const others = managed.filter((each) => each.name !== name);
  if (others.length === managed.length) throw new Error(noProject(managed, name));
  writeProjects(root, others);
  log(line("ok", `the home no longer looks at ${name}: its folder is left as it is`));
}
