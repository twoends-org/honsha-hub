// What the hub asks of git: in its own folder, in a project's, and which version of the plugin is published. git runs with no
// shell, so no word given to it is read by one.

import { spawnSync } from "node:child_process";
import { PLUGIN_ROOT } from "./paths.ts";
import { slashes } from "./printing.ts";

/** How long a call of git in a folder may take: a hung one must not hold a command for ever. */
const LOCAL_MS = 60_000;

/**
 * What tells Windows to look for a program on the PATH alone, and not first in the folder that it runs in: the name of
 * the variable, which is written here alone.
 */
export const PATH_ALONE = "NoDefaultCurrentDirectoryInExePath";

/**
 * git asks nobody for a password, in the terminal or in a window of its own: a command that waits for an answer that
 * nobody gives would wait its time out. On Windows what git starts is not looked for in the folder.
 */
const QUIET = { GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never", [PATH_ALONE]: "1" };

/**
 * A folder of a project may hold the files of a repository among its own, with a configuration that names programs to
 * run: a clone brings it. Told so, git takes no such folder for a repository.
 */
const NO_PLANTED = ["-c", "safe.bareRepository=explicit"];

/**
 * No hook runs, since the folder where git looks for them may be one that a project holds. This one is below a file of the
 * plugin, where no folder can be: `/dev/null` would be a folder like any other on Windows, for anyone there to make.
 */
const NO_HOOKS = ["-c", `core.hooksPath=${slashes(import.meta.filename)}/none`];

/**
 * Has the programs that the hub starts with no shell looked for on the PATH alone. On Windows one is looked for first
 * in the folder that it is to run in, where a project could hold a `git` or a `gh` of its own, unless the variable is
 * set in the environment of the process that starts it: one given to the program alone comes too late for that.
 */
export function onThePathAlone(): void {
  process.env[PATH_ALONE] = "1";
}

/** How a run of git ended: its words, or why it did not run or did not end. */
interface Ran {
  ok: boolean;
  /** What git ended with, where it ran to its end: a question that git answers by it, as whether one commit holds another, is read from here. */
  status: number | null;
  out: string;
  /** What git said where it failed, or why it did not run: never empty where `ok` is false. */
  said: string;
}

/** Runs git in a folder with the words given, within a time limit. */
export function runGit(folder: string, args: string[]): Ran {
  onThePathAlone();
  const ran = spawnSync("git", [...NO_PLANTED, ...NO_HOOKS, ...args], {
    cwd: folder,
    encoding: "utf8",
    timeout: LOCAL_MS,
    env: { ...process.env, ...QUIET },
  });
  const out = (ran.stdout ?? "").trim();
  if (ran.error !== undefined) {
    return { ok: false, status: null, out, said: `git did not run to its end: ${ran.error.message}` };
  }
  const { status } = ran;
  if (status !== 0) {
    return { ok: false, status, out, said: (ran.stderr ?? "").trim() || out || `git ${args[0]} ended with ${status}` };
  }
  return { ok: true, status, out, said: "" };
}

/** The address of a folder's remote `origin`, or null where it has none. It is said nowhere: it may hold a token. */
export function originOf(folder: string): string | null {
  const asked = runGit(folder, ["remote", "get-url", "origin"]);
  return asked.ok ? asked.out : null;
}

/** How long the hub waits for the host of the plugin's repository, in milliseconds: a session waits for it to start. */
const PUBLISHED_MS = 6000;

/**
 * The last commit of the default branch of the repository at an address, or null where it does not answer in time. It is
 * asked from the plugin's own folder: the git of a project may send an address elsewhere.
 */
export function publishedHead(address: string, most = PUBLISHED_MS): string | null {
  onThePathAlone();
  const ran = spawnSync("git", ["ls-remote", "--quiet", "--", address, "HEAD"], {
    cwd: PLUGIN_ROOT,
    encoding: "utf8",
    timeout: most,
    stdio: ["ignore", "pipe", "ignore"],
    env: { ...process.env, ...QUIET },
  });
  return ran.status === 0 ? (/^[0-9a-f]+(?=\tHEAD$)/m.exec(ran.stdout)?.[0] ?? null) : null;
}
