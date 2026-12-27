// What the tests share: folders of their own, which are gone when the tests end, and what a command says.

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FORMAT, type Settings, writeSettings } from "./hub.ts";
import { type Log, slashes } from "./printing.ts";
import { type Listed, writeLists } from "./projects.ts";

export { slashes } from "./printing.ts";

const made: string[] = [];

export function temporaryFolder(): string {
  const folder = mkdtempSync(join(tmpdir(), "honsha-hub-test-"));
  made.push(folder);
  return folder;
}

// A process that a test stopped may hold its folder for a moment after it is gone, on Windows: the removal is tried again.
process.on("exit", () => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

// The git of the tests reads nothing of the machine. A git that called them, as a hook does, would give them its own
// index through its variables; and a configuration of the person or of the system may hold hooks of its own.
// The tests reach no GitHub either, whose limits a run of them would spend: git takes no remote but a folder, and gh,
// with an empty configuration of its own and no token, knows no host that it is signed in to, and stops at its check
// of a sign-in before it calls GitHub. A token that gh keeps in the system's store of credentials is still there, and
// a command of gh that skips that check, as `gh auth token`, reads it on this machine alone; no test runs one.
for (const name of Object.keys(process.env)) {
  const upper = name.toUpperCase();
  if (upper.startsWith("GIT_") || upper.startsWith("GH_") || /^GITHUB_(ENTERPRISE_)?TOKEN$/.test(upper)) {
    delete process.env[name];
  }
}
const noConfiguration = join(temporaryFolder(), "gitconfig");
writeFileSync(noConfiguration, "");
/**
 * The user's home directory of the tests: the person's own says where their home is, and a test that wrote there would
 * move it.
 */
const home = temporaryFolder();
Object.assign(process.env, {
  GIT_CONFIG_GLOBAL: noConfiguration,
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_ALLOW_PROTOCOL: "file",
  // The name of every commit that a test makes, given once through the environment: no call of git sets it. The empty
  // configuration leaves a signature unset already.
  GIT_AUTHOR_NAME: "test",
  GIT_AUTHOR_EMAIL: "test@example.invalid",
  GIT_COMMITTER_NAME: "test",
  GIT_COMMITTER_EMAIL: "test@example.invalid",
  GH_CONFIG_DIR: temporaryFolder(),
  HOME: home,
  USERPROFILE: home,
  // Nor Claude Code's folder of the machine: a check of the set-up that is given no folder of its own reads this one.
  CLAUDE_CONFIG_DIR: temporaryFolder(),
});

/** What git says in a folder, with the words given. */
export function git(folder: string, ...args: string[]): string {
  const ran = spawnSync("git", args, { cwd: folder, encoding: "utf8" });
  if (ran.status !== 0) throw new Error(`git ${args.join(" ")}: ${ran.stderr}`);
  return ran.stdout.trim();
}

/** Has the person's own configuration of git, which the tests leave empty, hold this alone until a test ends. */
export function configured(context: { after: (then: () => void) => void }, key: string, value: string): void {
  const before = process.env.GIT_CONFIG_GLOBAL;
  const file = join(temporaryFolder(), "gitconfig");
  git(temporaryFolder(), "config", "--file", file, key, value);
  process.env.GIT_CONFIG_GLOBAL = file;
  context.after(() => {
    process.env.GIT_CONFIG_GLOBAL = before;
  });
}

/** Makes a folder a repository whose default branch is `main`. */
export function repository(folder: string): void {
  git(folder, "init", "--quiet", "--initial-branch=main");
}

/**
 * A repository on `main` as a home's, whose first commit holds a `.gitignore` and what `prepare` writes in its folder.
 */
export function committed(prepare: (folder: string) => void = () => {}): string {
  const folder = temporaryFolder();
  repository(folder);
  writeFileSync(join(folder, ".gitignore"), "/folders.json\n");
  prepare(folder);
  git(folder, "add", "--all");
  git(folder, "commit", "--quiet", "--message", "chore: a home");
  return folder;
}

/**
 * Has a repository hold `origin`'s default branch at the commit that its folder stands on, as after a merge and a
 * fetch. No remote is there, and nothing is fetched: git is told the two names alone.
 */
export function asMerged(folder: string): void {
  git(folder, "update-ref", "refs/remotes/origin/main", "HEAD");
  git(folder, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/main");
}

/**
 * Has the `origin` of a repository hold the commit that its folder stands on, on its default branch `main`. Where the
 * folder has none, a folder of the tests is made its `origin`, and given back.
 */
export function published(folder: string): string {
  if (git(folder, "remote") === "") {
    const origin = temporaryFolder();
    git(origin, "init", "--quiet", "--bare", "--initial-branch=main");
    git(folder, "remote", "add", "origin", slashes(origin));
  }
  git(folder, "push", "--quiet", "--force", "origin", "HEAD:refs/heads/main");
  return git(folder, "remote", "get-url", "origin");
}

/** Makes a folder a home that manages the projects named, each in a folder of its name inside it. */
export function hubOf(names: string[], settings: Partial<Settings> = {}, hub = temporaryFolder()): string {
  repository(hub);
  writeSettings(hub, { format: FORMAT, modulesOff: [], ...settings });
  const projects: Listed[] = names.map((name) => ({ name, path: slashes(join(hub, name)) }));
  for (const name of names) mkdirSync(join(hub, name), { recursive: true });
  writeLists(hub, { projects, beside: [] });
  writeFileSync(join(hub, ".gitignore"), "/folders.json\n");
  return hub;
}

/** What a run is refused with, or nothing where it goes on. */
export function refusal(run: () => void): string {
  try {
    run();
  } catch (error) {
    return (error as Error).message;
  }
  return "";
}

/** What a command says. */
export function said(run: (log: Log) => void): string {
  const lines: string[] = [];
  run((line) => lines.push(line));
  return lines.join("\n");
}

export const quiet: Log = () => {};

/** A word as a shell of the other systems reads it whole: between single quotes, with each of its own written apart. */
const quoted = (word: string): string => `'${word.replaceAll("'", "'\\''")}'`;

/** A folder as `programThat` makes one, whose program is `honsha`. */
export const honshaThat = (script: string, bin?: string): string => programThat("honsha", script, bin);

/**
 * A folder to put first on the PATH, a temporary one where none is given, whose program of this name runs this script of Node.js.
 * The launcher needs no program of the PATH: the one of the other systems names Node.js and its own script by their
 * whole paths, and the one of Windows takes its folder from the shell itself. A test may give what it starts a PATH
 * that holds git alone.
 */
export function programThat(name: string, script: string, bin = temporaryFolder()): string {
  mkdirSync(bin, { recursive: true });
  const own = join(bin, `${name}.mjs`);
  writeFileSync(own, script);
  writeFileSync(join(bin, `${name}.cmd`), `@"${process.execPath}" "%~dp0${name}.mjs" %*\r\n`);
  const sh = `#!/bin/sh\nexec ${quoted(process.execPath)} ${quoted(own)} "$@"\n`;
  writeFileSync(join(bin, name), sh, { mode: 0o755 });
  return bin;
}
