// How the hub runs a command of the plugin Honsha in a folder, and what it reads and shows of any of them: `status` runs
// `honsha doctor`, `cross-review` runs `honsha upkeep`, `backlog start` runs `honsha levels`, and the lessons are shared
// with `honsha lesson share`.

import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PATH_ALONE } from "./git.ts";
import { shown } from "./printing.ts";

/** How a run of a command of the plugin ended. */
export interface Ran {
  status: number | null;
  stdout: string;
  stderr: string;
}

/** Runs a command of the plugin in a folder, for these milliseconds at most. */
export type Run = (folder: string, most: number) => Ran;

/** The commands that the hub runs: each is a fixed word, since a shell reads it. */
type PluginCommand = "doctor" | "upkeep" | "levels" | "lesson share .";

/** How long the plugin's command may take in a project, in milliseconds. */
export const RUN_MS = 60_000;

/**
 * How long the call waits past the limit for the command to be stopped: where the stop fails, or something that it
 * started outlives it and holds its output, the call comes back all the same.
 */
const GRACE_MS = 15_000;

/** The headings that the plugin's commands print over what they say of the machine and of the project. */
export const MACHINE = "On this machine:";
export const PROJECT = "In this project, ";

/** What opens the plugin's own words where a command of it fails. */
const OWN_WORDS = "honsha: ";

/** The program that runs a command with a limit of time. */
const LIMITED = fileURLToPath(new URL("./limited.ts", import.meta.url));

/**
 * Runs the plugin's command in a folder. It is found on the PATH, which holds it in a Claude Code session with the
 * plugin: the hub does not know where it is. The command is one fixed string, so a shell can find the
 * launcher of every system, and nothing of a project is part of it. Nothing of a project is run in its place
 * either: the shell of Windows looks in the folder it runs in before the PATH, where a project could hold a
 * `honsha` of its own, unless this variable tells it not to. A run that has not ended in `most` milliseconds is
 * stopped by `limited.ts`, and said as the plugin says a failure of its own; one whose output is not given back in
 * `grace` milliseconds more is left, and said so in the same form.
 */
export function runPlugin(command: PluginCommand, folder: string, most: number, grace = GRACE_MS): Ran {
  const words = `honsha ${command}`;
  const env = { ...process.env, [PATH_ALONE]: "1" };
  const timeout = most + grace;
  const ran = spawnSync(process.execPath, [LIMITED, words, folder, String(most)], { encoding: "utf8", env, timeout });
  // At its own limit the call comes back with the status of a child that has ended, 0 too, beside the error.
  if ((ran.error as NodeJS.ErrnoException | undefined)?.code === "ETIMEDOUT") {
    // Either the stop failed, or the command ended and left a process that holds its output: what `limited.ts` said
    // is then not all that is true, and this, which is true of both, is said alone.
    const late =
      `${OWN_WORDS}it had not let go of its output in ${timeout / 1000} seconds, and was left: something that it ` +
      "started may still run";
    return { status: null, stdout: ran.stdout ?? "", stderr: late };
  }
  const stderr = [ran.stderr ?? "", ran.error?.message ?? ""].filter((each) => each !== "").join("\n");
  return { status: ran.status, stdout: ran.stdout ?? "", stderr };
}

/** Whether what ran was the plugin: it prints something, or says why not in words of its own. */
const answered = (ran: Ran): boolean => ran.status === 0 || ran.stdout !== "" || /^honsha: /m.test(ran.stderr);

/** A run of a command of the plugin that gave the hub nothing to read. */
export interface Unread {
  /** Whether what ran was the plugin: where it was not, in any project, the trouble is no project's. */
  ran: boolean;
  /** Why, on one line: in the plugin's own words where it ran and failed, else in the shell's. */
  why: string;
  /** The sentence that says it of the folder that the command ran in, as "`honsha doctor` failed there: <why>". */
  says: string;
  /** What it printed before it failed, which may end in the middle of a line. */
  lines: string[];
}

/**
 * What a run of a command of the plugin came to, judged in this one place for every command of the hub that reads
 * one: the lines that it printed, where it ended well, or that it did not run or failed, and why.
 */
export function judged(command: PluginCommand, ran: Ran): { lines: string[] } | Unread {
  const lines = ran.stdout.split(/\r?\n/);
  if (!answered(ran)) {
    const why = notRun(ran.stderr);
    return { ran: false, why, says: `\`honsha ${command}\` did not run there: ${why}`, lines: [] };
  }
  if (ran.status !== 0) {
    const why = failure(ran.stderr);
    return { ran: true, why, says: `\`honsha ${command}\` failed there: ${why}`, lines };
  }
  return { lines };
}

/** What a command of the hub says of lines that the plugin printed in another form than the one that the hub knows. */
export function unknownForm(command: PluginCommand): string {
  return `\`honsha ${command}\` printed what the hub does not know how to read: the two are not of one time`;
}

/** Where the text of a line of the plugin begins: its word is written in the signs before, and spaces fill them. */
const TEXT_AT = 9;

/**
 * A line of the plugin as its word and its text, or null for what is no such line: the word is small letters, eight at
 * most, the text begins at the tenth sign, and spaces alone stand between the two. It is the form that the hub's own
 * `line` writes. Every command of the hub reads a line of the plugin here, so that no two read one otherwise.
 */
export function wordAndText(printed: string): { word: string; text: string } | null {
  const [, word, gap, text] = /^([a-z]{1,8})( +)(\S.*)$/su.exec(printed) ?? [];
  if (word === undefined || gap === undefined || text === undefined) return null;
  return word.length + gap.length === TEXT_AT ? { word, text } : null;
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

/** How long a line of a project's levels may be: a model's name is the project's own word. */
const LEVEL_LIMIT = 300;

/**
 * What `honsha levels` says, in a project's folder, of the two activities of a work's session: the line of `plan` and
 * the line of `code`, each found by its first word and shown as a project's text is. Where the command did not run,
 * failed or printed neither line, why not, on one line.
 */
export function levelsIn(
  folder: string,
  levels: Run = (where, most) => runPlugin("levels", where, most),
): { lines: string[] } | { unknown: string } {
  const ran = judged("levels", levels(folder, RUN_MS));
  if ("says" in ran) return { unknown: shown(ran.says, LEVEL_LIMIT) };
  const lines = ["plan", "code"].flatMap(
    (activity) => ran.lines.find((each) => wordAndText(each)?.word === activity) ?? [],
  );
  if (lines.length < 2) return { unknown: "`honsha levels` printed no line of `plan` and of `code` there" };
  return { lines: lines.map((each) => shown(each, LEVEL_LIMIT)) };
}

/** What a command of the hub says where the plugin's ran in none of the projects: the trouble is then no project's. */
export function ranNowhere(command: PluginCommand): string {
  return (
    `\`honsha ${command}\` ran in no project. The hub's commands are run from a session of Claude Code that has the ` +
    "plugin Honsha: there `honsha` is on the PATH."
  );
}
