// The baselines: the files that the projects of one technology share, each set in a folder of `baselines/` named for
// the technology and its version, since another version's files differ. The plugin reads a project's files to hold them
// against its baseline, and writes none of them.

import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { filesOf, isFolder, plainFileIn, textOf } from "../../base/files.ts";

const BASELINES = "baselines";

/** The folder of a baseline, which may not be there. Its name is checked before: it reaches no other folder. */
export function baselineFolder(root: string, name: string): string {
  return join(root, BASELINES, name);
}

/** The names of the baselines that the home holds, in order. */
export function baselinesHeld(root: string): string[] {
  const folder = join(root, BASELINES);
  if (!isFolder(folder)) return [];
  return readdirSync(folder, { withFileTypes: true })
    .filter((each) => each.isDirectory())
    .map((each) => each.name)
    .toSorted();
}

/** How a file of a project stands against the baseline's. */
export type Found = "missing" | "differs";

/**
 * Each file of a baseline that a project's folder lacks, or holds with another text, in the order of the baseline's
 * files; none where the folder holds them all as the baseline does. What the project holds besides is its own.
 */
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
