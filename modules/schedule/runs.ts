// The runs held against the scheduled tasks of the Claude desktop app, which keeps the words of each in
// `scheduled-tasks/<task>/SKILL.md` of Claude Code's user folder. That file says neither when a task runs nor whether
// it is paused, and outlives the task: it can be said that no task names a run, and never that one is in force.

import { readdirSync } from "node:fs";
import { join } from "node:path";
import { anythingAt, statOf, textOf } from "../../base/files.ts";
import { HUB_FILE } from "../../base/hub.ts";
import type { ScheduledRun } from "../../base/module.ts";
import { line, shown, wordsOf } from "../../base/printing.ts";

export function tasksIn(claude: string): string[] {
  const folder = join(claude, "scheduled-tasks");
  // Anything else that cannot be read throws, so that no run is said to be missing because of it.
  if (!anythingAt(folder)) return [];
  return readdirSync(folder)
    .map((name) => join(folder, name, "SKILL.md"))
    .filter((file) => statOf(file)?.isFile() === true)
    .map(textOf);
}

/** Matches the words whole: `/honsha-hub:due` is no part of `/honsha-hub:due-soon`. */
const naming = (words: string): RegExp =>
  new RegExp(`${words.split(" ").map(RegExp.escape).join("[ \\t]+")}(?![\\w:-])`, "g");

/**
 * The words of one run may open those of another, so the longest are looked for first: a text that says the longer
 * names it alone.
 */
function unnamed(runs: ScheduledRun[], texts: string[]): ScheduledRun[] {
  const longestFirst = runs.toSorted((one, other) => other.words.length - one.words.length);
  const named = new Set<ScheduledRun>();
  for (const text of texts) {
    let left = text;
    for (const run of longestFirst) {
      const without = left.replaceAll(naming(run.words), "");
      if (without !== left) named.add(run);
      left = without;
    }
  }
  return runs.filter((run) => !named.has(run));
}

export function missingRuns(runs: ScheduledRun[], tasks: () => string[]): string[] {
  if (runs.length === 0) return [];
  const off = `who does not want it, or has it in another way, adds "schedule" to \`modulesOff\` of ${HUB_FILE}, and this is said no more`;
  let missing: ScheduledRun[];
  try {
    missing = unnamed(runs, tasks());
  } catch (error) {
    return [
      shown(line("unknown", `whether a scheduled task names the runs of honsha-hub: ${wordsOf(error)}; ${off}`), 600),
    ];
  }
  if (missing.length === 0) return [];
  const which = missing.map(({ words, what }) => `\`${words}\` (${what})`).join(" or ");
  return [
    line(
      "missing",
      `no scheduled task of the Claude desktop app on this machine names ${which}: the person asks a session of the app ` +
        `for it with \`/honsha-hub:start\`; ${off}`,
    ),
  ];
}
