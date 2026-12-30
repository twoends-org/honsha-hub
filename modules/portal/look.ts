// A program of its own, which the portal's server starts for one project and one source: what it reads is waited for where
// it is asked, and would stop the server.
//
//   node look.ts standing|settings|changes <folder>   (on stdout, a `Seen` as JSON)

import { NOT_FROM_THE_REMOTE, refuseToFetch } from "../../base/git.ts";
import { pluginJob, type Ran, RUN_MS, runTogether } from "../../base/plugin.ts";
import { wordsOf } from "../../base/printing.ts";
import { type ReportCommand, reportOf, type Said } from "../../base/report.ts";
import { type Changes, changesIn } from "./changes.ts";
import { type Settings, settingsOf, type Standing, standingOf, type Unknown, unknown } from "./standing.ts";

export type Source = "standing" | "settings" | "changes";

export interface Seen {
  standing: Standing;
  settings: Settings;
  changes: Changes | { unknown: Unknown };
}

const NOT_RUN: Ran = { status: null, stdout: "", stderr: "" };

/** Without `--read-only` the doctor puts git hooks in place. */
const DOCTOR = "doctor --read-only --project";
const WITHOUT_HOST = "doctor --read-only --project --without-host";

/** Runs the two side by side. */
function reportsOf(folder: string, one: ReportCommand, other: ReportCommand): [Said, Said] {
  const [first = NOT_RUN, second = NOT_RUN] = runTogether(
    [one, other].map((command) => pluginJob(command, folder, RUN_MS)),
  );
  return [reportOf(one, folder, first), reportOf(other, folder, second)];
}

const READ: { [Of in Source]: (folder: string) => Seen[Of] } = {
  standing: (folder) => standingOf(...reportsOf(folder, "upkeep", WITHOUT_HOST)),
  settings: (folder) => settingsOf(...reportsOf(folder, DOCTOR, WITHOUT_HOST)),
  changes: changesIn,
};

export const failed = <Of extends Source>(source: Of, why: string): Seen[Of] => {
  const said = unknown(null, "failed", why);
  const nothing: Standing = {
    vulnerabilities: 0,
    alerts: 0,
    reviews: 0,
    open: 0,
    unknown: [said],
    isCodeUnread: false,
  };
  const settings: Settings = { open: 0, unknown: [unknown("open", "failed", why)] };
  return { standing: nothing, settings, changes: { unknown: said } }[source] as Seen[Of];
};

/**
 * Honsha's commands ask git too: so each git that is started from here on is kept from the remote, and no source is read
 * where it cannot be.
 */
export function seenIn(source: Source, folder: string): Seen[Source] {
  Object.assign(process.env, NOT_FROM_THE_REMOTE);
  try {
    refuseToFetch(folder);
    return READ[source](folder);
  } catch (error) {
    return failed(source, wordsOf(error));
  }
}

if (import.meta.main) {
  const [source = "", folder = ""] = process.argv.slice(2);
  process.stdout.write(JSON.stringify(seenIn(Object.hasOwn(READ, source) ? (source as Source) : "changes", folder)));
}
