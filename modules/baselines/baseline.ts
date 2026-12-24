// `baseline` and `baseline follow`: how the files of each project stand against the baseline that it follows. The hub
// reads a project's files here, and only here, and writes none: bringing a project to its baseline is a change of that
// project.

import { baselineFolder, baselinesHeld, standing } from "./baselines.ts";
import { isFolder } from "../../base/files.ts";
import { line, type Log } from "../../base/printing.ts";
import {
  folderHere,
  type Listed,
  nameProblem,
  NONE,
  noProject,
  readLists,
  readLooked,
  writeLists,
} from "../../base/projects.ts";

/**
 * Says each project of the hub, and what stands beside them, in a line: ok where its folder holds every file of its baseline with the baseline's
 * text, and otherwise the files that it lacks or holds with another text. It names files, and prints none of them.
 */
export function baseline(root: string, log: Log): void {
  const listed = readLooked(root);
  if (listed.length === 0) {
    log(NONE);
    return;
  }
  for (const project of listed) {
    const { name, baseline: followed } = project;
    if (followed === undefined) {
      log(line("off", `${name} follows no baseline`));
      continue;
    }
    const folder = baselineFolder(root, followed);
    if (!isFolder(folder)) {
      log(line("wrong", `${name}: the hub holds no baseline named ${followed}`));
      continue;
    }
    const here = folderHere(project);
    if ("none" in here) {
      log(line("missing", `${name}: ${here.none}`));
      continue;
    }
    const found = standing(folder, here.folder);
    const at = `${name}, ${followed}`;
    if (found.length === 0) log(line("ok", at));
    else {
      const what = found.map(([file, state]) => (state === "missing" ? `${file} is missing` : `${file} differs`));
      log(line("wrong", `${at}: ${what.join("; ")}`));
    }
  }
}

/**
 * Has a project, or a folder beside the projects, follow a baseline that the hub holds, or, where none is given, follow
 * none. Whether its files are the baseline's is for `baseline` to say.
 */
export function follow(root: string, name: string, wanted: string | undefined, log: Log): void {
  const lists = readLists(root);
  const looked = [...lists.projects, ...lists.beside];
  const found = looked.find((each) => each.name === name);
  if (found === undefined) throw new Error(noProject(looked, name));
  const write = (changed: Listed): void => {
    const changing = (list: Listed[]): Listed[] => list.map((each) => (each === found ? changed : each));
    writeLists(root, { projects: changing(lists.projects), beside: changing(lists.beside) });
  };
  if (wanted === undefined) {
    if (found.baseline === undefined) throw new Error(`${name} follows no baseline already`);
    write({ name: found.name, path: found.path });
    log(line("ok", `${name} follows no baseline`));
    return;
  }
  const problem = nameProblem(wanted, "baseline");
  if (problem !== null) throw new Error(problem);
  if (!isFolder(baselineFolder(root, wanted))) {
    const held = baselinesHeld(root);
    throw new Error(
      `the hub holds no baseline named ${wanted}: it holds ${held.length === 0 ? "none" : held.join(", ")}`,
    );
  }
  if (found.baseline === wanted) throw new Error(`${name} follows ${wanted} already`);
  write({ ...found, baseline: wanted });
  log(line("ok", `${name} follows the baseline ${wanted}`));
}
