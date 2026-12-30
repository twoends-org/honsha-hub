// How a command of the plugin Honsha is run in a folder, one or several side by side, and how it is told whether it ran
// and ended well. What the commands say of a project is read in `report.ts`.

import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { objectIn } from "./files.ts";
import { environmentWithoutWatcher, PATH_ALONE } from "./git.ts";
import { terminalFor } from "./paths.ts";

export interface Ran {
  status: number | null;
  stdout: string;
  stderr: string;
}

/** Each prints one object by `--json`, whose form docs/programs.md of Honsha holds. */
export type ObjectCommand = DoctorCommand | "upkeep" | "outdated" | "levels";

/** With `--project` it says nothing of the machine; with `--without-host` too, it asks the project's host nothing. */
export type DoctorCommand =
  "doctor" | "doctor --read-only" | "doctor --read-only --project" | "doctor --read-only --project --without-host";

/** Fixed strings, since a shell reads them. */
type PluginCommand = ObjectCommand | "times" | "lesson share .";

const AS_OBJECT: ReadonlySet<PluginCommand> = new Set([
  "doctor",
  "doctor --read-only",
  "doctor --read-only --project",
  "doctor --read-only --project --without-host",
  "upkeep",
  "outdated",
  "levels",
]);

const wordsFor = (command: PluginCommand): string => `honsha ${command}${AS_OBJECT.has(command) ? " --json" : ""}`;

export const RUN_MS = 60_000;

/**
 * What is waited past the limit for a command to be stopped. The call then comes back, though the stop failed or
 * something that the command started still holds its output.
 */
const GRACE_MS = 15_000;

/** Honsha opens the words of a failure of its own with this. */
const FAILURE_PREFIX = "honsha: ";

const LIMITED = fileURLToPath(new URL("./limited.ts", import.meta.url));

/** The dates of all the versions of a package are a few hundred thousand bytes. */
const OUTPUT_LIMIT_BYTES = 8 * 1024 * 1024;

/**
 * `honsha` is found on the PATH, which holds it in a session of Claude Code with that plugin: what runs with no session puts
 * it there first.
 */
export const runPlugin = (command: PluginCommand, folder: string, limitMs: number, graceMs = GRACE_MS): Ran =>
  runShell(wordsFor(command), folder, limitMs, graceMs);

/**
 * A shell finds the launcher of a program on every system, and reads all of `words`: put nothing in them that you did
 * not check. The one of Windows would run a `honsha` that the folder holds before the PATH's, but for `PATH_ALONE`.
 * A run is stopped after `limitMs`, and left where its output is not given back `graceMs` later:
 * both are said as failures of the plugin's own. A git that `words` starts runs no program that watches the folder.
 */
export function runShell(words: string, folder: string, limitMs: number, graceMs = GRACE_MS): Ran {
  const env = { ...process.env, ...environmentWithoutWatcher(), [PATH_ALONE]: "1" };
  const timeout = limitMs + graceMs;
  const ran = spawnSync(process.execPath, [LIMITED, words, folder, String(limitMs)], {
    encoding: "utf8",
    env,
    timeout,
    maxBuffer: OUTPUT_LIMIT_BYTES,
    windowsHide: true,
  });
  // After a timeout `status` may be the one of a child that has ended, 0 too.
  if ((ran.error as NodeJS.ErrnoException | undefined)?.code === "ETIMEDOUT") {
    // Either the stop failed, or the command ended and left a process that holds its output. This is true of both, so
    // what `limited.ts` said is left out.
    const late =
      `${FAILURE_PREFIX}it had not let go of its output in ${timeout / 1000} seconds, and was left: something that it ` +
      "started may still run";
    return { status: null, stdout: ran.stdout ?? "", stderr: late };
  }
  if ((ran.error as NodeJS.ErrnoException | undefined)?.code === "ENOBUFS") {
    // What it had printed ends anywhere, and is no answer.
    const flood = `${FAILURE_PREFIX}it printed more than ${OUTPUT_LIMIT_BYTES / 1024 / 1024} MB, and was stopped`;
    return { status: null, stdout: "", stderr: flood };
  }
  const stderr = [ran.stderr ?? "", ran.error?.message ?? ""].filter((each) => each !== "").join("\n");
  return { status: ran.status, stdout: ran.stdout ?? "", stderr };
}

/** `words` is a line for the shell. */
export interface Job {
  words: string;
  folder: string;
  limitMs: number;
}

export interface Script {
  script: string;
  given: string[];
  /**
   * How long `runTogether` waits for it. The script is not stopped then: each of its steps has a limit of its own.
   */
  limitMs: number;
}

export function runScript({ script, given }: Script): Ran {
  const ran = spawnSync(process.execPath, [script, ...given], {
    encoding: "utf8",
    env: { ...process.env, [PATH_ALONE]: "1" },
    maxBuffer: Infinity,
    windowsHide: true,
  });
  const { status, stdout, stderr, error } = ran;
  return {
    status,
    stdout: stdout ?? "",
    stderr: [stderr ?? "", error?.message ?? ""].filter((each) => each !== "").join("\n"),
  };
}

const TOGETHER = fileURLToPath(new URL("./together.ts", import.meta.url));

/**
 * Gives back how each job ended, in their order; none may need what another does. Where the program that runs them
 * fails, each job counts as failed, and nothing is thrown.
 */
export function runTogether(jobs: (Job | Script)[]): Ran[] {
  if (jobs.length === 0) return [];
  const ran = spawnSync(process.execPath, [TOGETHER], {
    encoding: "utf8",
    // Its threads start programs too, and what one sets in its environment is not the whole program's.
    env: { ...process.env, [PATH_ALONE]: "1" },
    input: JSON.stringify(jobs),
    timeout: jobs.reduce((sum, { limitMs }) => sum + limitMs + GRACE_MS, GRACE_MS),
    // Each run has a limit of its own, and JSON writes some characters in six.
    maxBuffer: Infinity,
    windowsHide: true,
  });
  if (ran.error === undefined && ran.status === 0) return JSON.parse(ran.stdout) as Ran[];
  const why = ran.error?.message ?? failure(ran.stderr);
  return jobs.map(() => ({ status: null, stdout: "", stderr: `the commands were not run side by side: ${why}` }));
}

export const pluginJob = (command: PluginCommand, folder: string, limitMs: number): Job => ({
  words: wordsFor(command),
  folder,
  limitMs,
});

/** Whether what ran was the plugin: it prints something, or says why not in words of its own. */
const answered = (ran: Ran): boolean => ran.status === 0 || ran.stdout !== "" || /^honsha: /m.test(ran.stderr);

export interface Unread {
  /** False where what ran was not the plugin. */
  ran: boolean;
  /** A sentence, as "`honsha doctor` failed there: <why>". */
  why: string;
}

/** How a Honsha that lacks a command, or the option by which it is asked, refuses it. */
const LACKING = /^(?:Unknown option |"[^"\n]+" is not a command\b|upkeep takes `all`)|has no option: "--/;

/** No older form of a command is run in the place of the one that is missing. */
export const OLDER =
  "the plugin Honsha that runs here is older than what honsha-hub asks of it: `claude plugin update honsha@honsha`, " +
  `which the person runs in ${terminalFor()}, brings a newer one to the sessions that start after it`;

export function judged(command: PluginCommand, ran: Ran): { printed: string } | Unread {
  if (!answered(ran)) return { ran: false, why: `\`honsha ${command}\` did not run there: ${notRun(ran.stderr)}` };
  if (ran.status === 0) return { printed: ran.stdout };
  const why = failure(ran.stderr);
  return { ran: true, why: LACKING.test(why) ? OLDER : `\`honsha ${command}\` failed there: ${why}` };
}

export const unknownForm = (command: PluginCommand): string =>
  `\`honsha ${command}\` printed what honsha-hub does not know how to read: the two are not of one time`;

export function objectFrom(command: ObjectCommand, ran: Ran): { held: Record<string, unknown> } | Unread {
  const ended = judged(command, ran);
  if ("why" in ended) return ended;
  // `objectIn` gives an empty object for a list, which is no answer.
  if (ended.printed.startsWith("{")) {
    try {
      return { held: objectIn(ended.printed, "it") };
    } catch {}
  }
  return { ran: true, why: unknownForm(command) };
}

/** The plugin's own words, which may run over several lines, or the last line where it said nothing itself. */
export function failure(stderr: string): string {
  const lines = stderr.trim().split(/\r?\n/);
  const own = lines.findIndex((each) => each.startsWith(FAILURE_PREFIX));
  const said = own === -1 ? (lines.at(-1) ?? "") : lines.slice(own).join(" ").slice(FAILURE_PREFIX.length);
  return said.trim() === "" ? "it said nothing of why" : said.replaceAll(/\s+/g, " ").trim();
}

function notRun(stderr: string): string {
  const why = stderr.replaceAll(/\s+/g, " ").trim();
  return why === "" ? "nothing said why" : why;
}

export function ranNowhere(command: PluginCommand): string {
  return (
    `\`honsha ${command}\` ran in no project. The commands of honsha-hub are run from a session of Claude Code that has the ` +
    "plugin Honsha: there `honsha` is on the PATH."
  );
}
