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

export const NO_GH = "gh, GitHub's command line, is not on the PATH";

export const NO_GITLEAKS = "no entry is opened: the text was not read for secrets, since gitleaks is not on the PATH";

export const holds = (folder: string, program: string): boolean =>
  [program, `${program}.exe`].some((name) => existsSync(join(folder, name)));

/**
 * A folder for the PATH that holds git without gh or gitleaks. Where git is only beside one of them, as in `/usr/bin`
 * on Linux, it is a new one with a link to git; on Windows it is then null, since a link needs a right that a session
 * may lack.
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

export const NO_PATH_WITHOUT_GH =
  gitAlone === null
    ? "no folder of the PATH holds git without gh or gitleaks, and none can be made to on this system"
    : false;

/** Its PATH may hold gh or gitleaks too where `NO_PATH_WITHOUT_GH` says so. */
export const environmentWithGitAlone = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => name.toUpperCase() !== "PATH"),
);
environmentWithGitAlone.PATH = gitAlone ?? onThePath.find((folder) => holds(folder, "git")) ?? temporaryFolder();

/** `hub` is the person's home, and `home` the user's home directory, which says where the hub is. */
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
  return { hub, home, env: { ...environmentWithGitAlone, HOME: home, USERPROFILE: home } };
}

export interface Ran {
  status: number | null;
  out: string;
  err: string;
}

export const START = join(PLUGIN_ROOT, "base", "start.mjs");

function node(words: string[], env: NodeJS.ProcessEnv, from: string, bin?: string): Ran {
  const ran = spawnSync(process.execPath, words, {
    cwd: from,
    encoding: "utf8",
    env: bin === undefined ? env : { ...env, PATH: `${bin}${delimiter}${env.PATH}` },
  });
  return { status: ran.status, out: ran.stdout.trim(), err: ran.stderr.trim() };
}

export const run = (args: string[], { env }: Machine, from = temporaryFolder(), bin?: string): Ran =>
  node([START, ...args], env, from, bin);

const withStandIns = join(temporaryFolder(), "with-stand-ins.mjs");

writeFileSync(
  withStandIns,
  "const [cli, tracker, gitleaks, ...args] = process.argv.slice(2);\n" +
    "const { main } = await import(cli);\n" +
    "process.exitCode = main(args, { tracker: JSON.parse(tracker), gitleaks: JSON.parse(gitleaks) });\n",
);

const CLI = pathToFileURL(join(PLUGIN_ROOT, "base", "cli.ts")).href;

const CLEAN = gitleaksThat().command;

export const MISSING_GH = [join(temporaryFolder(), "no-such-gh")];

export const standingIn = (gh: readonly string[], gitleaks: readonly string[], args: string[]): string[] => [
  withStandIns,
  CLI,
  JSON.stringify(gh),
  JSON.stringify(gitleaks),
  ...args,
];

export const runWith = (gh: readonly string[], args: string[], { env, hub }: Machine, gitleaks = CLEAN): Ran =>
  node(standingIn(gh, gitleaks, args), env, hub);

export function manage(one: Machine, name: string): string {
  mkdirSync(join(one.hub, name));
  assert.equal(run(["projects", "add", name], one, one.hub).status, 0);
  return run(["projects"], one).out.replace(`${name}  `, "");
}

export const refused = (said: string): Ran => ({ status: 1, out: "", err: `honsha-hub: ${said}` });

export function write(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}
