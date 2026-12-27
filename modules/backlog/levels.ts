// The model and the effort that a project asks for: the session of an entry is started with them.

import { objectOf } from "../../base/files.ts";
import { objectFrom, type Ran, RUN_MS, runPlugin, unknownForm } from "../../base/plugin.ts";
import { printable } from "../../base/printing.ts";

const ACTIVITIES = ["plan", "code"] as const;

/** A project writes the names of its models and efforts, and each goes in a line that is printed. */
const NAME_LIMIT = 100;

const isName = (value: unknown): value is string =>
  typeof value === "string" && value !== "" && value.length <= NAME_LIMIT;

export function levelsIn(
  folder: string,
  run: (folder: string, limitMs: number) => Ran = (at, limitMs) => runPlugin("levels", at, limitMs),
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
