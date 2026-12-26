// The runs held against the scheduled tasks of the Claude desktop app, which keeps the words of each in a file,
// `scheduled-tasks/<task>/SKILL.md` in Claude Code's user folder. That file says neither when a task runs nor whether it
// is paused, and it stays there once the task is deleted: so only that no task names a run can be said, and never that
// one is in force. Nothing is written there.

import { readdirSync } from "node:fs";
import { join } from "node:path";
import { anythingAt, statOf, textOf } from "../../base/files.ts";
import { HUB_FILE } from "../../base/hub.ts";
import type { ScheduledRun } from "../../base/module.ts";
import { line, shown, wordsOf } from "../../base/printing.ts";

/** What the tasks of a machine say, each whole, by Claude Code's user folder there. */
export function tasksIn(claude: string): string[] {
  const folder = join(claude, "scheduled-tasks");
  // Whatever else is there and cannot be read stops the reading, so that no run is said missing for it.
  if (!anythingAt(folder)) return [];
  return readdirSync(folder)
    .map((name) => join(folder, name, "SKILL.md"))
    .filter((file) => statOf(file)?.isFile() === true)
    .map(textOf);
}

/** The words of a run where a text names them, whole: `/honsha-hub:due` is no part of `/honsha-hub:due-soon`. */
const naming = (words: string): RegExp =>
  new RegExp(`${words.split(" ").map(RegExp.escape).join("[ \\t]+")}(?![\\w:-])`, "g");

/** The runs that no text names. The words of one may open those of another: a text that says the longer names it alone. */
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

/**
 * Says in one line which runs no scheduled task of this machine names, and what to ask for: nothing where each is named.
 * Tasks that cannot be read are said as not known, and stop nothing.
 */
export function missingRuns(runs: ScheduledRun[], tasks: () => string[]): string[] {
  if (runs.length === 0) return [];
  const off = `where the person does not want a run, or has it in another way, "schedule" in \`modulesOff\` of ${HUB_FILE} ends this line`;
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
