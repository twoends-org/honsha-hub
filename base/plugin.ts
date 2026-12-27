// How a command of the plugin Honsha is run in a folder, one or several side by side, and how it is told whether it ran
// and ended well. What the commands say of a project is read in `report.ts`.

import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { objectIn } from "./files.ts";
import { PATH_ALONE } from "./git.ts";
import { terminalFor } from "./paths.ts";

/** How a run of a command of the plugin ended. */
export interface Ran {
  status: number | null;
  stdout: string;
  stderr: string;
}

/** The commands that say what they find as one object, by `--json`: docs/programs.md of Honsha holds the forms. */
export type ObjectCommand = "doctor" | "doctor --read-only" | "upkeep" | "outdated" | "levels";

/** The commands that are run: each is a fixed word, since a shell reads it. */
type PluginCommand = ObjectCommand | "times" | "lesson share .";

const AS_OBJECT: ReadonlySet<PluginCommand> = new Set(["doctor", "doctor --read-only", "upkeep", "outdated", "levels"]);

const wordsFor = (command: PluginCommand): string => `honsha ${command}${AS_OBJECT.has(command) ? " --json" : ""}`;

/** How long the plugin's command may take in a project, in milliseconds. */
export const RUN_MS = 60_000;

/**
 * How long the call waits past the limit for the command to be stopped: where the stop fails, or something that it
 * started outlives it and holds its output, the call comes back all the same.
 */
const GRACE_MS = 15_000;

/** What opens the plugin's own words where a command of it fails. */
const OWN_WORDS = "honsha: ";

/** The program that runs a command with a limit of time. */
const LIMITED = fileURLToPath(new URL("./limited.ts", import.meta.url));

/** How much a run may print, in bytes: the dates of all the versions of a package are a few hundred thousand. */
const OUTPUT_LIMIT = 8 * 1024 * 1024;

/**
 * Runs the plugin's command in a folder. It is found on the PATH, which holds it in a Claude Code session with the
 * plugin: this one does not know where it is. The command is one fixed string, and nothing of a project is part of it.
 */
export const runPlugin = (command: PluginCommand, folder: string, most: number, grace = GRACE_MS): Ran =>
  runShell(wordsFor(command), folder, most, grace);

/**
 * Runs a line in the system's shell, which finds the launcher of a program on every system. The shell reads all of the
 * line: whoever calls this writes it, and puts nothing in it that it did not check. Nothing that the folder holds is run
 * in the program's place: the shell of Windows looks in the folder it runs in before the PATH, where a project could
 * hold a `honsha` of its own, unless this variable tells it not to. A run that has not ended in `most` milliseconds is
 * stopped by `limited.ts`, and said as the plugin says a failure of its own; one whose output is not given back in
 * `grace` milliseconds more is left, and said so in the same form.
 */
export function runShell(words: string, folder: string, most: number, grace = GRACE_MS): Ran {
  const env = { ...process.env, [PATH_ALONE]: "1" };
  const timeout = most + grace;
  const ran = spawnSync(process.execPath, [LIMITED, words, folder, String(most)], {
    encoding: "utf8",
    env,
    timeout,
    maxBuffer: OUTPUT_LIMIT,
    windowsHide: true,
  });
  // At its own limit the call comes back with the status of a child that has ended, 0 too, beside the error.
  if ((ran.error as NodeJS.ErrnoException | undefined)?.code === "ETIMEDOUT") {
    // Either the stop failed, or the command ended and left a process that holds its output: what `limited.ts` said
    // is then not all that is true, and this, which is true of both, is said alone.
    const late =
      `${OWN_WORDS}it had not let go of its output in ${timeout / 1000} seconds, and was left: something that it ` +
      "started may still run";
    return { status: null, stdout: ran.stdout ?? "", stderr: late };
  }
  if ((ran.error as NodeJS.ErrnoException | undefined)?.code === "ENOBUFS") {
    // What it had printed ends anywhere, and is no answer.
    const flood = `${OWN_WORDS}it printed more than ${OUTPUT_LIMIT / 1024 / 1024} MB, and was stopped`;
    return { status: null, stdout: "", stderr: flood };
  }
  const stderr = [ran.stderr ?? "", ran.error?.message ?? ""].filter((each) => each !== "").join("\n");
  return { status: ran.status, stdout: ran.stdout ?? "", stderr };
}

/** A line for the shell, the folder that it runs in, and for how many milliseconds at most. */
export interface Job {
  words: string;
  folder: string;
  most: number;
}

/** A script of this plugin to run in a process of its own, with what it is given. */
export interface Script {
  script: string;
  given: string[];
  /** How long is waited for it, in milliseconds. It is not stopped then: what bounds it is the limit of each of its steps. */
  most: number;
}

/** Runs a script of this plugin. */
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

/** The program that runs several jobs side by side. */
const TOGETHER = fileURLToPath(new URL("./together.ts", import.meta.url));

/**
 * Runs several jobs, some at once, each as `runShell` or `runScript` does, and gives back how each ended, in their order.
 * None may need what another does. It waits for no more than all of them could take one after the other, and the start of
 * the program. Where that program itself fails, each job is one that failed so: whoever asked goes on with what it has.
 */
export function runTogether(jobs: (Job | Script)[]): Ran[] {
  if (jobs.length === 0) return [];
  const ran = spawnSync(process.execPath, [TOGETHER], {
    encoding: "utf8",
    // Its threads start programs too, and what one sets in the environment is not the whole program's.
    env: { ...process.env, [PATH_ALONE]: "1" },
    input: JSON.stringify(jobs),
    timeout: jobs.reduce((sum, { most }) => sum + most + GRACE_MS, GRACE_MS),
    // Each run is held to its own limit, and JSON writes some signs in six.
    maxBuffer: Infinity,
    windowsHide: true,
  });
  if (ran.error === undefined && ran.status === 0) return JSON.parse(ran.stdout) as Ran[];
  const why = ran.error?.message ?? failure(ran.stderr);
  return jobs.map(() => ({ status: null, stdout: "", stderr: `the commands were not run side by side: ${why}` }));
}

/** A command of the plugin as a job. */
export const pluginJob = (command: PluginCommand, folder: string, most: number): Job => ({
  words: wordsFor(command),
  folder,
  most,
});

/** Whether what ran was the plugin: it prints something, or says why not in words of its own. */
const answered = (ran: Ran): boolean => ran.status === 0 || ran.stdout !== "" || /^honsha: /m.test(ran.stderr);

/** A run of a command of the plugin that gave nothing to read. */
export interface Unread {
  /** Whether what ran was the plugin: where it was not, in any project, the trouble is no project's. */
  ran: boolean;
  /** Why, as a sentence that says it of the folder that the command ran in: "`honsha doctor` failed there: <why>". */
  why: string;
}

/** How a Honsha that lacks a command, or the option by which it is asked, refuses it. */
const LACKING = /^(?:Unknown option |"[^"\n]+" is not a command\b|upkeep takes `all`)|has no option: "--/;

/** What is said of a Honsha that is older than what is asked of it here. No other form of the command is run in its place. */
export const OLDER =
  "the plugin Honsha that runs here is older than what honsha-hub asks of it: `claude plugin update honsha@honsha`, " +
  `which the person runs in ${terminalFor()}, brings a newer one to the sessions that start after it`;

/**
 * What a run of a command of the plugin came to, judged in this one place for every command of this plugin that reads
 * one: what it printed, where it ended well, or that it did not run or failed, and why.
 */
export function judged(command: PluginCommand, ran: Ran): { printed: string } | Unread {
  if (!answered(ran)) return { ran: false, why: `\`honsha ${command}\` did not run there: ${notRun(ran.stderr)}` };
  if (ran.status === 0) return { printed: ran.stdout };
  const why = failure(ran.stderr);
  return { ran: true, why: LACKING.test(why) ? OLDER : `\`honsha ${command}\` failed there: ${why}` };
}

/** What is said of what the plugin printed in another form than the one that is known here. */
export const unknownForm = (command: PluginCommand): string =>
  `\`honsha ${command}\` printed what honsha-hub does not know how to read: the two are not of one time`;

/** The object that a run of a command printed, or why there is none. */
export function objectFrom(command: ObjectCommand, ran: Ran): { held: Record<string, unknown> } | Unread {
  const ended = judged(command, ran);
  if ("why" in ended) return ended;
  // A list is read by `objectIn` as an object that holds nothing, and it is none.
  if (ended.printed.startsWith("{")) {
    try {
      return { held: objectIn(ended.printed, "it") };
    } catch {}
  }
  return { ran: true, why: unknownForm(command) };
}

/**
 * Why a command of the plugin failed, in its own words and on one line: what the plugin says of it, which may run over
 * several lines, or where it said nothing itself, the last line of what was said.
 */
export function failure(stderr: string): string {
  const lines = stderr.trim().split(/\r?\n/);
  const own = lines.findIndex((each) => each.startsWith(OWN_WORDS));
  const said = own === -1 ? (lines.at(-1) ?? "") : lines.slice(own).join(" ").slice(OWN_WORDS.length);
  return said.trim() === "" ? "it said nothing of why" : said.replaceAll(/\s+/g, " ").trim();
}

/** Why a command did not run, on one line. What says why is the shell, which may say it over more lines than one. */
function notRun(stderr: string): string {
  const why = stderr.replaceAll(/\s+/g, " ").trim();
  return why === "" ? "nothing said why" : why;
}

/** What a command says where the plugin's ran in none of the projects: the trouble is then no project's. */
export function ranNowhere(command: PluginCommand): string {
  return (
    `\`honsha ${command}\` ran in no project. The commands of honsha-hub are run from a session of Claude Code that has the ` +
    "plugin Honsha: there `honsha` is on the PATH."
  );
}
