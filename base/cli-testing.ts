// What the tests of the command line share: a machine with a home, a PATH that holds git and no `honsha`, gh or gitleaks,
// and the commands as they are typed there.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { gitleaksThat } from "../modules/backlog/gitleaks-testing.ts";
import { type Settings, writePlace } from "./hub.ts";
import { PLUGIN_ROOT } from "./paths.ts";
import { git, hubOf, temporaryFolder } from "./testing.ts";

/** What a command of the backlog ends in here, where it would ask gh for something. */
export const NO_GH = "gh, GitHub's command line, is not on the PATH";

/** What `backlog add` ends in here, where it would have gitleaks read a new entry. */
export const NO_GITLEAKS = "no entry is opened: the text was not read for secrets, since gitleaks is not on the PATH";

/** Whether a folder holds a program, by its name on this system. */
export const holds = (folder: string, program: string): boolean =>
  [program, `${program}.exe`].some((name) => existsSync(join(folder, name)));

/**
 * A folder for the PATH that holds git and neither gh nor gitleaks, of the folders given: one of them that holds git
 * without the two, or, where each that holds git holds one of them too, as `/usr/bin` holds gh on Linux, a folder of
 * the tests' own that holds a link to git and nothing else. None where git is in no folder, and on Windows where no
 * folder holds git without them: a link needs a right there, which a session may lack.
 */
export function folderOfGitAlone(folders: string[], windows: boolean): string | null {
  const withGit = folders.filter((folder) => holds(folder, "git"));
  const alone = withGit.find((folder) => !holds(folder, "gh") && !holds(folder, "gitleaks"));
  if (alone !== undefined) return alone;
  const [found] = withGit;
  if (found === undefined || windows) return null;
  const folder = temporaryFolder();
  symlinkSync(realpathSync(join(found, "git")), join(folder, "git"));
  return folder;
}

const onThePath = (process.env.PATH ?? "").split(delimiter);

const gitAlone = folderOfGitAlone(onThePath, process.platform === "win32");

/** Why the tests that need a PATH with no gh and no gitleaks are passed over, where this machine gives none. */
export const NO_PATH_WITHOUT_GH =
  gitAlone === null
    ? "no folder of the PATH holds git without gh or gitleaks, and none can be made to on this system"
    : false;

/** The environment of whoever runs the tests, with that PATH. */
export const bare = Object.fromEntries(Object.entries(process.env).filter(([name]) => name.toUpperCase() !== "PATH"));
bare.PATH = gitAlone ?? onThePath.find((folder) => holds(folder, "git")) ?? temporaryFolder();

/**
 * A machine: a user's home directory that says where the home is, and the home, whose `origin` is a repository on
 * GitHub.
 */
export interface Machine {
  hub: string;
  home: string;
  env: NodeJS.ProcessEnv;
}

export function machine(settings: Partial<Settings> = {}): Machine {
  const [hub, home] = [hubOf([], settings), temporaryFolder()];
  git(hub, "remote", "add", "origin", "https://github.com/an-owner/a-hub.git");
  git(hub, "add", "--all");
  git(hub, "commit", "--quiet", "--message", "chore: a home");
  writePlace(hub, home);
  return { hub, home, env: { ...bare, HOME: home, USERPROFILE: home } };
}

export interface Ran {
  status: number | null;
  out: string;
  err: string;
}

export const START = join(PLUGIN_ROOT, "base", "start.mjs");

/** Starts Node.js with these words, in a folder that is no home's, and with a folder of programs first on the PATH. */
function node(words: string[], env: NodeJS.ProcessEnv, from: string, bin?: string): Ran {
  const ran = spawnSync(process.execPath, words, {
    cwd: from,
    encoding: "utf8",
    env: bin === undefined ? env : { ...env, PATH: `${bin}${delimiter}${env.PATH}` },
  });
  return { status: ran.status, out: ran.stdout.trim(), err: ran.stderr.trim() };
}

/** Runs a command on the home of a machine, from a folder elsewhere or from the one given. */
export const run = (args: string[], { env }: Machine, from = temporaryFolder(), bin?: string): Ran =>
  node([START, ...args], env, from, bin);

/** A program that runs the commands as their own entry does, with the stand-ins that it is given. */
const withStandIns = join(temporaryFolder(), "with-stand-ins.mjs");

writeFileSync(
  withStandIns,
  "const [cli, tracker, gitleaks, ...args] = process.argv.slice(2);\n" +
    "const { main } = await import(cli);\n" +
    "process.exitCode = main(args, { tracker: JSON.parse(tracker), gitleaks: JSON.parse(gitleaks) });\n",
);

const CLI = pathToFileURL(join(PLUGIN_ROOT, "base", "cli.ts")).href;

/** A stand-in for gitleaks that finds no secret. */
const CLEAN = gitleaksThat().command;

/** A gh that is not there: a command ends where it would start it, on every machine. */
export const MISSING_GH = [join(temporaryFolder(), "no-such-gh")];

/** The words that start the commands with stand-ins, which no environment and no option can give them. */
export const standingIn = (gh: readonly string[], gitleaks: readonly string[], args: string[]): string[] => [
  withStandIns,
  CLI,
  JSON.stringify(gh),
  JSON.stringify(gitleaks),
  ...args,
];

export const runWith = (gh: readonly string[], args: string[], { env, hub }: Machine, gitleaks = CLEAN): Ran =>
  node(standingIn(gh, gitleaks, args), env, hub);

/** Has the home of a machine manage a project, which is a folder of its name inside the home. */
export function manage(one: Machine, name: string): string {
  mkdirSync(join(one.hub, name));
  assert.equal(run(["projects", "add", name], one, one.hub).status, 0);
  return run(["projects"], one).out.replace(`${name}  `, "");
}

/** What a command that ends in an error gives back, having said nothing else. */
export const refused = (said: string): Ran => ({ status: 1, out: "", err: `honsha-hub: ${said}` });

/** Writes a file, and the folders that it is in. */
export function write(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}
