// The model and the effort that a project asks for, of the work that a session begins: the session that is started for an
// entry is started with them.

import { objectOf } from "../../base/files.ts";
import { objectFrom, type Ran, RUN_MS, runPlugin, unknownForm } from "../../base/plugin.ts";
import { printable } from "../../base/printing.ts";

/** The activities of a session that is started, in their order. */
const ACTIVITIES = ["plan", "code"] as const;

/** How long a name of a model or of an effort may be: a project writes it, and it goes in a line of its own. */
const NAME_LIMIT = 100;

const isName = (value: unknown): value is string =>
  typeof value === "string" && value !== "" && value.length <= NAME_LIMIT;

/** The levels of the project in a folder, a line for each activity, or why they are not known. */
export function levelsIn(
  folder: string,
  run: (folder: string, most: number) => Ran = (at, most) => runPlugin("levels", at, most),
): { lines: string[] } | { unknown: string } {
  const ran = objectFrom("levels", run(folder, RUN_MS));
  if ("why" in ran) return { unknown: ran.why };
  const lines = ACTIVITIES.flatMap((activity) => {
    const level = ran.held[activity];
    if (typeof level !== "object" || level === null) return [];
    const { model, effort } = objectOf(level);
    if (!isName(effort) || (model !== null && !isName(model))) return [];
    return [
      printable(`${activity.padEnd(8)} model: ${model ?? "that of the session that starts it"}, effort: ${effort}`),
    ];
  });
  return lines.length === ACTIVITIES.length ? { lines } : { unknown: unknownForm("levels") };
}
