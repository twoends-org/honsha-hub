// What the plugin asks of git: in the home's folder, in a project's, and which version of the plugin is published. git runs with
// no shell, so no word given to it is read by one.

import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { anythingAt } from "./files.ts";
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
 * nobody gives would wait its time out. `GIT_ASKPASS` counts before `core.askPass`, and turns it off where it is empty.
 * On Windows what git starts is not looked for in the folder.
 */
const QUIET = {
  GIT_TERMINAL_PROMPT: "0",
  GIT_ASKPASS: "",
  SSH_ASKPASS: "",
  GCM_INTERACTIVE: "never",
  [PATH_ALONE]: "1",
};

/**
 * What git takes from the environment in the place of what the folder holds, which a hook of git gives to all that it
 * starts: with it, git would answer for the repository of that hook. What the environment configures stays. Nor does git
 * give another object in the place of the one that it is asked for by its number, as `git replace` has it do in a clone.
 */
const ELSEWHERE = {
  GIT_DIR: undefined,
  GIT_WORK_TREE: undefined,
  GIT_COMMON_DIR: undefined,
  GIT_INDEX_FILE: undefined,
  GIT_OBJECT_DIRECTORY: undefined,
  GIT_ALTERNATE_OBJECT_DIRECTORIES: undefined,
  GIT_SHALLOW_FILE: undefined,
  GIT_GRAFT_FILE: undefined,
  GIT_REPLACE_REF_BASE: undefined,
  GIT_NAMESPACE: undefined,
  GIT_PREFIX: undefined,
  GIT_NO_REPLACE_OBJECTS: "1",
};

/**
 * A folder of a project may hold the files of a repository among its own, with a configuration that names programs to
 * run: a clone brings it. Told so, git takes no such folder for a repository.
 */
const NO_PLANTED = ["-c", "safe.bareRepository=explicit"];

/**
 * No hook of a folder runs, since the one where git looks for them may be one that a project holds. This one is below a
 * file of the plugin, where no folder can be: `/dev/null` would be a folder like any other on Windows, for anyone there to make.
 * What `core.fsmonitor` names is a hook too, by git's own manual.
 */
const NO_HOOKS = ["-c", `core.hooksPath=${slashes(import.meta.filename)}/none`, "-c", "core.fsmonitor=false"];

/**
 * Has the programs that the plugin starts with no shell looked for on the PATH alone. On Windows one is looked for
 * first in the folder that it is to run in, where a project could hold a `git` or a `gh` of its own, unless the
 * variable is set in the environment of the process that starts it: one given to the program alone comes too late for
 * that.
 */
export function onThePathAlone(): void {
  process.env[PATH_ALONE] = "1";
}

/**
 * How a run of git ended. What it printed is there only where it ran well: a git that failed is not read as one that
 * found nothing.
 */
type Ran =
  | {
      ok: true;
      /** What git printed, without the blanks at its ends. */
      out: string;
      /** The same with them. */
      whole: string;
    }
  | Failed;

interface Failed {
  ok: false;
  /** What git ended with, where it ran to its end: a question that git answers by it, as whether a key is set, is read from here. */
  status: number | null;
  /** What git said, or why it did not run: never empty. */
  said: string;
}

/**
 * The keys of git's configuration that say how a remote is reached: by which program, through which proxy, with whose
 * certificates and sign-in, and by which ways. An alias is of them: git looks for the program of a way, and for the one that
 * signs in, among its own commands, and an alias makes a new one. git writes the first and the last word of a key in small
 * letters. Some commands that read a repository reach a remote too, where the clone lacks what they read.
 */
const REACHES =
  /^(?:core\.(?:askpass|sshcommand|gitproxy|alternaterefscommand)|(?:alias|credential|http|protocol)\..*|remote\..*\.(?:uploadpack|receivepack|vcs|proxy|proxyauthmethod))$/is;

/** Whose the configuration is that the folder of a repository holds, as git names it. */
const FOLDERS = new Set(["local", "worktree"]);

/**
 * Refuses a folder whose own configuration says how a remote is reached: it could have a program of someone else's started,
 * or the person's sign-in sent to a proxy of theirs. No clone brings one: it is there where someone handed the folder over
 * with its `.git` inside, or where the person set it by hand.
 */
function refuseReach(folder: string, keys: { whose: string; key: string }[]): void {
  const found = keys.find(({ whose, key }) => FOLDERS.has(whose) && REACHES.test(key));
  if (found === undefined) return;
  throw new Error(
    `git is not run in ${slashes(folder)}: the configuration in its .git sets ${JSON.stringify(found.key)}, which says how git reaches a remote. ` +
      "Where someone handed the folder over, clone its repository anew. Where the person set it, it goes in their own " +
      "configuration of git, by an `includeIf` for that folder, and out of this one",
  );
}

/** A key of git's configuration that defines a hook, with the name that the hook was given: 2.54.0 takes one with none too. */
const HOOK_KEY = /^hook\.(?:(.*)\.)?(?:command|event)$/s;

function hookIn(key: string): string[] {
  const found = HOOK_KEY.exec(key);
  return found === null ? [] : [found[1] ?? ""];
}

/** The names of those hooks, by the folder that git was asked in: a command lives a few seconds, and asks for each once. */
const hooksIn = new Map<string, string[]>();

/**
 * The environment in which the hooks of these names are off. git takes hooks from its configuration, the project's or the
 * machine's, from its version 2.54 on, beside the ones of a folder, and each is turned off by its own name: the switch
 * for all those of an event is not in that version. They go by the environment, since a name may hold a `=`, where a word
 * of the command line would be cut.
 */
function without(hooks: string[]): NodeJS.ProcessEnv {
  const first = Number(process.env.GIT_CONFIG_COUNT ?? 0);
  const env: NodeJS.ProcessEnv = { GIT_CONFIG_COUNT: String(first + hooks.length) };
  for (const [at, name] of hooks.entries()) {
    env[`GIT_CONFIG_KEY_${first + at}`] = `hook.${name}.enabled`;
    env[`GIT_CONFIG_VALUE_${first + at}`] = "false";
  }
  return env;
}

/**
 * What has git take what a clone lacks for lacking: in one that was made without some of its objects, git would else ask
 * the remote for them, whatever command it runs, and write them in the clone. git takes the variable from its version 2.45 on.
 */
export const NOT_FROM_THE_REMOTE = { GIT_NO_LAZY_FETCH: "1" };

/**
 * What has git read a folder's repository with another store of objects, which it writes in too: with an empty one, what a
 * remote gives is all that is there. git holds each thing that comes from a remote against its number, and reads what a
 * clone's own store holds without that look.
 */
export const withStore = (folder: string): NodeJS.ProcessEnv => ({ GIT_OBJECT_DIRECTORY: folder });

/**
 * Runs git in a folder with the words given, within a time limit, where the folder's own configuration does not say how a
 * remote is reached, and none of the hooks that it would run, but two that are the person's own: one that their
 * configuration brings to the folder of a `git init` once it is a repository, and one that a `git -c` around the command
 * keeps on, which counts before what is given here. `more` goes to its environment.
 */
export function runGit(folder: string, args: string[], more: NodeJS.ProcessEnv = {}): Ran {
  let hooks = hooksIn.get(folder);
  if (hooks === undefined) {
    // Where git cannot say which hooks there are, nothing is run.
    const asked = started(folder, ["config", "--null", "--show-scope", "--name-only", "--list"]);
    if (!asked.ok) return asked;
    const words = asked.out.split("\0");
    const keys = words.flatMap((key, at) => (at % 2 === 0 ? [] : [{ whose: words[at - 1] ?? "", key }]));
    refuseReach(folder, keys);
    hooks = [...new Set(keys.flatMap(({ key }) => hookIn(key)))];
    if (hooks.some((name) => name.includes("\uFFFD"))) {
      throw new Error(
        `git's configuration defines a hook whose name is no UTF-8 text, for ${folder}: git is not run, since the hook cannot be turned off`,
      );
    }
    hooksIn.set(folder, hooks);
  }
  const ran = started(folder, args, { ...without(hooks), ...more });
  // A folder that is a repository from now on may have a configuration of its own.
  if (args[0] === "init") hooksIn.delete(folder);
  return ran;
}

function started(folder: string, args: string[], more: NodeJS.ProcessEnv = {}): Ran {
  onThePathAlone();
  const ran = spawnSync("git", [...NO_PLANTED, ...NO_HOOKS, ...args], {
    cwd: folder,
    encoding: "utf8",
    timeout: LOCAL_MS,
    windowsHide: true,
    // `GIT_CONFIG` would have `git config` alone read another file, and miss the hooks that the rest of git runs.
    env: { ...process.env, ...QUIET, ...ELSEWHERE, ...more, GIT_CONFIG: undefined },
  });
  const out = (ran.stdout ?? "").trim();
  if (ran.error !== undefined) {
    return { ok: false, status: null, said: `git did not run to its end: ${ran.error.message}` };
  }
  const { status } = ran;
  if (status !== 0) {
    return { ok: false, status, said: (ran.stderr ?? "").trim() || out || `git ${args[0]} ended with ${status}` };
  }
  return { ok: true, out, whole: ran.stdout ?? "" };
}

/** The nearest folder that holds a `.git`, from this one up, or null where none does. git goes up from where a link leads. */
export function holderOfGit(folder: string): string | null {
  if (anythingAt(join(folder, ".git"))) return folder;
  const above = dirname(folder);
  return above === folder ? null : holderOfGit(above);
}

/**
 * The address of a folder's remote `origin`, or null where its configuration gives none: git would then take the word for
 * a path in the folder. The address may hold a token: it is said nowhere, but by `machine apply`, which leaves that out
 * (`placeOf` in `modules/machine/apply.ts`).
 */
export function originOf(folder: string): string | null {
  // Where git refuses the repository, as one of another user of the machine, it answers for the person's configuration alone.
  const there = runGit(folder, ["rev-parse", "--git-dir"]);
  if (!there.ok) throw new Error(`git cannot work in ${slashes(folder)}: ${there.said}`);
  const held = runGit(folder, ["config", "--get", "remote.origin.url"]);
  // git ends with 1 where the key is not there, and with another number where it could not look.
  if (!held.ok && held.status !== 1) throw new Error(`git did not say what \`origin\` is in ${slashes(folder)}`);
  if (!held.ok || held.out === "") return null;
  // Asked for once more, since the person's configuration may have git write the address in another form.
  const asked = runGit(folder, ["remote", "get-url", "origin"]);
  if (!asked.ok) throw new Error(`git did not say what \`origin\` is in ${slashes(folder)}`);
  // Without that blank it would be the address of something else, as of a path from the top of the disk.
  if (asked.whole.replace(/\n$/, "") !== asked.out)
    throw new Error(
      `the address of \`origin\` in ${slashes(folder)} begins or ends with a blank, which git takes for a part of it`,
    );
  return asked.out;
}

/**
 * How long the plugin waits for the host of the plugin's repository, in milliseconds: a session waits for it to
 * start.
 */
const PUBLISHED_MS = 6000;

/** How much a remote may say of its refs, in bytes: a repository of many years holds some thousand tags. */
const REFS_LIMIT = 32 * 1024 * 1024;

/**
 * What the repository at an address says of its refs, or null where it does not answer in time. It is asked from the
 * plugin's own folder: the git of a project may send an address elsewhere.
 */
export function askedRemote(options: string[], address: string, refs: string[], most: number): string | null {
  onThePathAlone();
  const ran = spawnSync("git", ["ls-remote", "--quiet", ...options, "--", address, ...refs], {
    cwd: PLUGIN_ROOT,
    encoding: "utf8",
    timeout: most,
    maxBuffer: REFS_LIMIT,
    windowsHide: true,
    stdio: ["ignore", "pipe", "ignore"],
    env: { ...process.env, ...QUIET, ...ELSEWHERE },
  });
  return ran.status === 0 ? ran.stdout : null;
}

/** The last commit of the default branch of the repository at an address, or null where it does not answer in time. */
export function publishedHead(address: string, most = PUBLISHED_MS): string | null {
  return /^[0-9a-f]+(?=\tHEAD$)/m.exec(askedRemote([], address, ["HEAD"], most) ?? "")?.[0] ?? null;
}
