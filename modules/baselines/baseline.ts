// `baseline` and `baseline follow`: how the files of each project stand against the baselines that it follows, which
// `status` says too where one is not as it should be. They read the project's files and write none: bringing a project to
// a baseline is a change of that project.

import { baselineFolder, baselinesHeld, type Found, standing } from "./baselines.ts";
import type { Finding } from "../../base/module.ts";
import { bounded, line, type Log } from "../../base/printing.ts";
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

const TEXT_LIMIT = 500;

/**
 * By each baseline that the project follows, the files that its folder lacks or holds otherwise, and null of one that the
 * home does not hold.
 */
function standings(root: string, baselines: string[], folder: string): [string, [string, Found][] | null][] {
  const held = baselinesHeld(root);
  return baselines.map((each) => [each, held.includes(each) ? standing(baselineFolder(root, each), folder) : null]);
}

/**
 * For `status`: one for each baseline that is not there, and one for each file, of which the first are left out, and
 * counted, where they are many.
 */
export function apart(root: string, { baselines }: Listed, folder: string): Finding[] {
  const by = standings(root, baselines, folder);
  const files = by.flatMap(([name, found]) =>
    (found ?? []).map(([file, state]) =>
      state === "missing"
        ? `${file} is missing, which the baseline ${name} holds`
        : `${file} differs from the baseline ${name}`,
    ),
  );
  const texts = [
    ...by.flatMap(([name, found]) =>
      found === null ? [`the home holds no baseline named ${name}, which the project follows`] : [],
    ),
    ...bounded(files, "`honsha-hub baseline`", TEXT_LIMIT),
  ];
  return texts.map((text) => ({ word: "wrong", text }));
}

export function baseline(root: string, log: Log): void {
  const listed = readLooked(root);
  if (listed.length === 0) {
    log(NONE);
    return;
  }
  for (const project of listed) {
    const { name, baselines } = project;
    if (baselines.length === 0) {
      log(line("off", `${name} follows no baseline`));
      continue;
    }
    const here = folderHere(project);
    if ("none" in here) {
      log(line("missing", `${name}, ${baselines.join(", ")}: ${here.none}`));
      continue;
    }
    for (const [each, found] of standings(root, baselines, here.folder)) {
      const at = `${name}, ${each}`;
      if (found === null) log(line("wrong", `${at}: the home holds no baseline of that name`));
      else if (found.length === 0) log(line("ok", at));
      else {
        const what = found.map(([file, state]) => (state === "missing" ? `${file} is missing` : `${file} differs`));
        log(line("wrong", `${at}: ${what.join("; ")}`));
      }
    }
  }
}

const followed = (baselines: string[]): string => {
  if (baselines.length === 0) return "no baseline";
  return baselines.length === 1 ? `the baseline ${baselines[0]}` : `the baselines ${baselines.join(", ")}`;
};

/** `wanted` is all that the project follows from now on: what it followed and is not among them goes. */
export function follow(root: string, name: string, wanted: string[], log: Log): void {
  const lists = readLists(root);
  const looked = [...lists.projects, ...lists.beside];
  const found = looked.find((each) => each.name === name);
  if (found === undefined) throw new Error(noProject(looked, name));
  const held = baselinesHeld(root);
  for (const [at, each] of wanted.entries()) {
    const problem = nameProblem(each, "baseline");
    if (problem !== null) throw new Error(problem);
    if (wanted.indexOf(each) !== at) throw new Error(`${each} is given twice`);
    if (!held.includes(each)) {
      throw new Error(
        `the home holds no baseline named ${each}: it holds ${held.length === 0 ? "none" : held.join(", ")}`,
      );
    }
  }
  if (wanted.length === found.baselines.length && wanted.every((each) => found.baselines.includes(each)))
    throw new Error(`${name} follows ${followed(found.baselines)} already`);
  const changing = (list: Listed[]): Listed[] =>
    list.map((each) => (each === found ? { ...found, baselines: wanted } : each));
  writeLists(root, { projects: changing(lists.projects), beside: changing(lists.beside) });
  log(line("ok", `${name} follows ${followed(wanted)}`));
}
