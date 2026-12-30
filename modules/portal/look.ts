// A program of its own, which the portal's server starts for one project and one source: what it reads is waited for where
// it is asked, and would stop the server.
//
//   node look.ts standing|changes <folder>   (on stdout, a `Seen` as JSON)

import { pluginJob, type Ran, RUN_MS, runTogether } from "../../base/plugin.ts";
import { wordsOf } from "../../base/printing.ts";
import { reportOf } from "../../base/report.ts";
import { type Changes, changesIn } from "./changes.ts";
import { type Standing, standingOf, type Unknown, unknown } from "./standing.ts";

export type Source = "standing" | "changes";

export interface Seen {
  standing: Standing;
  changes: Changes | { unknown: Unknown };
}

const NOT_RUN: Ran = { status: null, stdout: "", stderr: "" };

/** Without `--read-only` the doctor puts git hooks in place. */
const DOCTOR = "doctor --read-only";

function standingIn(folder: string): Standing {
  const [upkeep = NOT_RUN, doctor = NOT_RUN] = runTogether([
    pluginJob("upkeep", folder, RUN_MS),
    pluginJob(DOCTOR, folder, RUN_MS),
  ]);
  return standingOf(reportOf("upkeep", folder, upkeep), reportOf(DOCTOR, folder, doctor));
}

function changesOr(folder: string): Seen["changes"] {
  try {
    return changesIn(folder);
  } catch (error) {
    return { unknown: unknown(null, "failed", wordsOf(error)) };
  }
}

if (import.meta.main) {
  const [source, folder = ""] = process.argv.slice(2);
  process.stdout.write(JSON.stringify(source === "standing" ? standingIn(folder) : changesOr(folder)));
}
