// The baselines: the files that projects of one kind share, each set in a folder of `baselines/`. One of a technology is
// named for it and its version, since another version's files differ. The plugin reads a project's files to hold them
// against its baselines, and writes none of them.

import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { filesOf, isFolder, isLink, plainFileIn, textOf } from "../../base/files.ts";

const BASELINES = "baselines";

/** Whoever calls it has checked the name: one that is a path would reach another folder. */
export function baselineFolder(root: string, name: string): string {
  return join(root, BASELINES, name);
}

/**
 * By their exact names, capitals too, on every system alike. Whoever writes in the home's repository may have a link lead
 * out of there: none is a baseline.
 */
export function baselinesHeld(root: string): string[] {
  const folder = join(root, BASELINES);
  if (isLink(folder) || !isFolder(folder)) return [];
  return readdirSync(folder, { withFileTypes: true })
    .filter((each) => each.isDirectory())
    .map((each) => each.name)
    .toSorted();
}

export type Found = "missing" | "differs";

/** What the project holds besides the baseline's files is its own, and is not named. */
export function standing(baseline: string, project: string): [string, Found][] {
  const found: [string, Found][] = [];
  for (const file of filesOf(baseline)) {
    const ours = join(baseline, file);
    const theirs = join(project, file);
    // A folder in the file's place is no file of the baseline, and a link is none either.
    const stat = plainFileIn(project, file);
    if (stat === undefined) found.push([file, "missing"]);
    // Line ends of two characters at most double a text: a file longer than that is another, and is not read whole.
    else if (stat.size > 2 * statSync(ours).size || textOf(theirs) !== textOf(ours)) found.push([file, "differs"]);
  }
  return found;
}
