// What the plugin asks of git: in the home's folder, in a project's, and of a repository at an address. git runs with
// no shell, so none reads a word given to it.

import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { anythingAt, opensAs } from "./files.ts";
import { PLUGIN_ROOT } from "./paths.ts";
import { slashes } from "./printing.ts";

const LOCAL_MS = 60_000;

/** The variable that has Windows look for a program on the PATH alone, and not first in the folder that it runs in. */
export const PATH_ALONE = "NoDefaultCurrentDirectoryInExePath";

/**
 * git asks nobody for a password, in the terminal or in a window: nobody would answer, and the command would wait its
 * time out. An empty `GIT_ASKPASS` counts before `core.askPass`, and turns it off. `PATH_ALONE` is here for the
 * programs that git itself starts.
 */
const QUIET = {
  GIT_TERMINAL_PROMPT: "0",
  GIT_ASKPASS: "",
  SSH_ASKPASS: "",
  GCM_INTERACTIVE: "never",
  [PATH_ALONE]: "1",
};

/**
 * A hook of git gives these variables to all that it starts, and git would then answer for the hook's repository.
 * `GIT_NO_REPLACE_OBJECTS` keeps it from giving another object for the one asked for, as `git replace` has it do.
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
 * A clone may bring a folder that holds the files of a repository, with a configuration that names programs to run.
 * With this, git takes no such folder for a repository.
 */
const NO_PLANTED = ["-c", "safe.bareRepository=explicit"];

/**
 * No hook of a folder runs, nor the program that `core.fsmonitor` names: a project may hold them. The path is below a
 * file, where no folder can be, since on Windows anyone could make a folder `/dev/null`.
 */
const NO_HOOKS = ["-c", `core.hooksPath=${slashes(import.meta.filename)}/none`, "-c", "core.fsmonitor=false"];

/** Whatever a folder's own configuration says, git tidies up nothing by itself there, as it would after a fetch. */
const NO_TIDYING = ["-c", "maintenance.auto=false"];

/**
 * On Windows a program is looked for first in the folder that it is to run in, where a project could hold a `git` of
 * its own. The variable has to be set in this process: given to the program alone, it comes too late.
 */
export function onThePathAlone(): void {
  process.env[PATH_ALONE] = "1";
}

/** More than any file that is read here holds: git's answer is then an error, and not a part of the file. */
const OUTPUT_LIMIT_BYTES = 1024 * 1024;

/** A repository of many years holds some thousand tags, and as many files. */
const NAMES_LIMIT_BYTES = 32 * 1024 * 1024;

/** There is no `out` where git failed, so that it is not read as one that found nothing. */
type Ran =
  | {
      ok: true;
      /** Without the blanks at its ends, which `whole` keeps. */
      out: string;
      whole: string;
    }
  | Failed;

interface Failed {
  ok: false;
  /** Null where git did not run to its end. Some questions, as whether a key is set, are answered by it. */
  status: number | null;
  /** What git said on its error output where that `maySignIn` nowhere, or how it ended: never empty. */
  said: string;
}

/**
 * Who signs in at an address, which may be a token, stands before its `@`, in whatever form the address is. Such a text
 * is not repeated: what a sign-in may hold, and where it begins, is not the same for each form.
 */
const maySignIn = (text: string): boolean => text.includes("@");

/**
 * The keys that say how a remote is reached: by which program, proxy or protocol, with whose certificates and sign-in.
 * An alias is one, since git looks for the program of a protocol or of a sign-in among its own commands.
 */
const REACHES =
  /^(?:core\.(?:askpass|sshcommand|gitproxy|alternaterefscommand)|(?:alias|credential|http|protocol)\..*|remote\..*\.(?:uploadpack|receivepack|vcs|proxy|proxyauthmethod))$/is;

const FOLDER_SCOPES = new Set(["local", "worktree"]);

/**
 * A `.git` that someone handed over, unlike a clone, may start a program of theirs, or send the person's sign-in to
 * their proxy. Commands that only read are refused too: they reach a remote where the clone lacks what they read.
 */
function refuseReach(folder: string, keys: { whose: string; key: string }[]): void {
  const found = keys.find(({ whose, key }) => FOLDER_SCOPES.has(whose) && REACHES.test(key));
  if (found === undefined) return;
  const { key } = found;
  const said = maySignIn(key) ? key.replace(/\..*\./s, ".<an address>.") : key;
  throw new Error(
    `git is not run in ${slashes(folder)}: the configuration in its .git sets ${JSON.stringify(said)}, which says how git reaches a remote. ` +
      "Where someone handed the folder over, clone its repository anew. Where the person set it, it goes in their own " +
      "configuration of git, by an `includeIf` for that folder, and out of this one",
  );
}

/** git 2.54.0 takes a hook with no name too. */
const HOOK_KEY = /^hook\.(?:(.*)\.)?(?:command|event)$/s;

function hookIn(key: string): string[] {
  const found = HOOK_KEY.exec(key);
  return found === null ? [] : [found[1] ?? ""];
}

/** One with no name is none for git. */
const FILTER_KEY = /^filter\.(.*)\.[^.]*$/s;

interface Configured {
  hooks: string[];
  filters: string[];
}

/** The names of the hooks and of the filters by folder, asked for once: a command lives a few seconds. */
const configuredIn = new Map<string, Configured>();

/** Counts before whatever a folder's own configuration says, for git and for every git that a program so started starts. */
function environmentWith(settings: [key: string, value: string][]): NodeJS.ProcessEnv {
  const first = Number(process.env.GIT_CONFIG_COUNT ?? 0);
  const env: NodeJS.ProcessEnv = { GIT_CONFIG_COUNT: String(first + settings.length) };
  for (const [at, [key, value]] of settings.entries()) {
    env[`GIT_CONFIG_KEY_${first + at}`] = key;
    env[`GIT_CONFIG_VALUE_${first + at}`] = value;
  }
  return env;
}

/**
 * git takes hooks from its configuration too from 2.54 on, a version with no switch for all those of an event: each is
 * turned off by its own name. The names go by the environment, since a `=` in one would cut a word of the command line.
 */
const withoutHook = (name: string): [string, string][] => [[`hook.${name}.enabled`, "false"]];

const withoutFilter = (name: string): [string, string][] => [
  [`filter.${name}.clean`, ""],
  [`filter.${name}.smudge`, ""],
  [`filter.${name}.process`, ""],
  [`filter.${name}.required`, "false"],
];

/** For a program that starts a git of its own in the folder of a project, as Honsha: `core.fsmonitor` may name a program. */
export const environmentWithoutWatcher = (): NodeJS.ProcessEnv => environmentWith([["core.fsmonitor", "false"]]);

/**
 * In a clone made without some of its objects, any command of git would otherwise ask the remote for a missing one, and
 * write it in the clone. git knows the variable from 2.45 on.
 */
export const NOT_FROM_THE_REMOTE = { GIT_NO_LAZY_FETCH: "1" };

/**
 * Has git read and write another store of objects than the folder's. In an empty one all comes from the remote, and git
 * checked it against its number: what a clone's own store holds it reads without that check.
 */
export const withStore = (folder: string): NodeJS.ProcessEnv => ({ GIT_OBJECT_DIRECTORY: folder });

/**
 * Throws where the folder's own configuration says how a remote is reached, or a hook cannot be turned off. Two hooks
 * of the person's own still run: one that their configuration brings to a folder once `git init` made it a repository,
 * and one that a `git -c` around the command keeps on.
 */
export const runGit = (folder: string, args: string[], more?: NodeJS.ProcessEnv): Ran =>
  asConfigured(folder, args, more, ({ hooks }) => hooks.flatMap(withoutHook));

/**
 * As `runGit`, with no filter of files, the person's own neither. A file that git keeps filtered then counts as changed
 * once its time did.
 */
export const runGitUnfiltered = (folder: string, args: string[], more?: NodeJS.ProcessEnv): Ran =>
  asConfigured(folder, args, more, ({ hooks, filters }) => {
    refuseUnnamed(folder, "filter", filters);
    return [...hooks.flatMap(withoutHook), ...filters.flatMap(withoutFilter)];
  });

function asConfigured(
  folder: string,
  args: string[],
  more: NodeJS.ProcessEnv = {},
  settings: (configured: Configured) => [string, string][],
): Ran {
  let configured = configuredIn.get(folder);
  if (configured === undefined) {
    // Where git cannot say which hooks there are, nothing is run.
    const asked = started(folder, ["config", "--null", "--show-scope", "--name-only", "--list"]);
    if (!asked.ok) return asked;
    const words = asked.out.split("\0");
    const keys = words.flatMap((key, at) => (at % 2 === 0 ? [] : [{ whose: words[at - 1] ?? "", key }]));
    refuseReach(folder, keys);
    const namedBy = (nameIn: (key: string) => string[]): string[] => [
      ...new Set(keys.flatMap(({ key }) => nameIn(key))),
    ];
    configured = { hooks: namedBy(hookIn), filters: namedBy((key) => FILTER_KEY.exec(key)?.slice(1) ?? []) };
    refuseUnnamed(folder, "hook", configured.hooks);
    configuredIn.set(folder, configured);
  }
  const ran = started(folder, args, { ...environmentWith(settings(configured)), ...more });
  // A folder that is a repository from now on may have a configuration of its own.
  if (args[0] === "init") configuredIn.delete(folder);
  return ran;
}

/** What a clone made without some of its objects says of itself. */
const PARTIAL = /^(?:extensions\.partialclone|remote\..*\.(?:promisor|partialclonefilter))$/s;

/**
 * git asks the remote for what such a clone lacks, and has only from 2.45 on a way to be told not to: before, `NOT_FROM_THE_REMOTE`
 * says nothing to it.
 */
export function refuseToFetch(folder: string): void {
  const asked = runGit(folder, ["config", "--null", "--name-only", "--list"]);
  if (!asked.ok) throw new Error(`git cannot work in ${folder}: ${asked.said}`);
  if (!asked.whole.split("\0").some((key) => PARTIAL.test(key))) return;
  if (!runGit(folder, ["--no-lazy-fetch", "--version"]).ok)
    throw new Error(
      `${folder} is not looked at: it is a clone that lacks some of its objects, and this git, older than 2.45, would ask the remote for them`,
    );
}

function refuseUnnamed(folder: string, what: string, names: string[]): void {
  if (names.some((name) => name.includes("\uFFFD")))
    throw new Error(
      `git's configuration defines a ${what} whose name is no UTF-8 text, for ${folder}: git is not run, since the ${what} cannot be turned off`,
    );
}

function started(folder: string, args: string[], more: NodeJS.ProcessEnv = {}, limitBytes = OUTPUT_LIMIT_BYTES): Ran {
  onThePathAlone();
  const ran = spawnSync("git", [...NO_PLANTED, ...NO_HOOKS, ...NO_TIDYING, ...args], {
    cwd: folder,
    encoding: "utf8",
    timeout: LOCAL_MS,
    maxBuffer: limitBytes,
    windowsHide: true,
    // `GIT_CONFIG` would have `git config` alone read another file, and miss the hooks that the rest of git runs.
    env: { ...process.env, ...QUIET, ...ELSEWHERE, ...more, GIT_CONFIG: undefined },
  });
  if (ran.error !== undefined) {
    return { ok: false, status: null, said: `git did not run to its end: ${ran.error.message}` };
  }
  const { status } = ran;
  if (status !== 0) {
    const ended = `git ${args[0]} ended with ${status}`;
    const words = (ran.stderr ?? "").trim();
    // What it had printed before is never said: it may be a list of the configuration, or of addresses. Nor is a command
    // named that shows the words left out: git run by hand starts programs that the folder's configuration names.
    const said = maySignIn(words)
      ? `${ended}, and its words are left out: they hold an \`@\`, as an address with a token in it does`
      : words || ended;
    return { ok: false, status, said };
  }
  const whole = ran.stdout ?? "";
  return { ok: true, out: whole.trim(), whole };
}

/** Takes a real path: git goes up from where a link leads, and this from the path as it is written. */
export function holderOfGit(folder: string): string | null {
  if (anythingAt(join(folder, ".git"))) return folder;
  const above = dirname(folder);
  return above === folder ? null : holderOfGit(above);
}

/**
 * The name by which the repository of `folder` holds, in that folder itself, the file that is opened by `name`, on
 * this system or on another.
 * git reads its index for this, with no hook, no program that watches and no remote: so it is asked where `runGit` refuses
 * to run too. Throws where git does not answer.
 */
export function trackedAs(folder: string, name: string): string | undefined {
  if (holderOfGit(realpathSync(folder)) === null) return undefined;
  const asked = started(folder, ["ls-files", "-z"], NOT_FROM_THE_REMOTE, NAMES_LIMIT_BYTES);
  if (!asked.ok)
    throw new Error(`git did not say whether ${name} is in the repository of ${slashes(folder)}: ${asked.said}`);
  const here = asked.whole.split("\0").filter((each) => each !== "" && !each.includes("/"));
  return here.find((each) => opensAs(folder, each, name));
}

/**
 * The folders that hold a working tree of a folder's repository, its own among them. git reads its own files for this, with
 * no hook and no remote, so it is asked where `runGit` refuses to run too.
 */
export function worktreesOf(folder: string): string[] {
  const asked = started(folder, ["worktree", "list", "--porcelain", "-z"], NOT_FROM_THE_REMOTE);
  if (!asked.ok) throw new Error(`git did not say which worktrees ${slashes(folder)} has: ${asked.said}`);
  const opens = "worktree ";
  return asked.whole.split("\0").flatMap((each) => (each.startsWith(opens) ? [each.slice(opens.length)] : []));
}

/**
 * Null where the configuration gives none: git would then take the word `origin` for a path in the folder. The address
 * may hold a token: whoever says it takes out first all that may sign in there.
 */
export function originOf(folder: string): string | null {
  // Asked first: where git refuses the repository, as one of another user, `git config` answers for the person's
  // configuration alone.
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

/** A session waits for this before it starts. */
const PUBLISHED_MS = 6000;

/**
 * Null where the repository gives no answer, or not in time. It is asked from the plugin's own folder, since the git of
 * a project may send an address elsewhere.
 */
export function askedRemote(options: string[], address: string, refs: string[], limitMs: number): string | null {
  onThePathAlone();
  const ran = spawnSync("git", ["ls-remote", "--quiet", ...options, "--", address, ...refs], {
    cwd: PLUGIN_ROOT,
    encoding: "utf8",
    timeout: limitMs,
    maxBuffer: NAMES_LIMIT_BYTES,
    windowsHide: true,
    stdio: ["ignore", "pipe", "ignore"],
    env: { ...process.env, ...QUIET, ...ELSEWHERE },
  });
  return ran.status === 0 ? ran.stdout : null;
}

export function publishedHead(address: string, limitMs = PUBLISHED_MS): string | null {
  return /^[0-9a-f]+(?=\tHEAD$)/m.exec(askedRemote([], address, ["HEAD"], limitMs) ?? "")?.[0] ?? null;
}
