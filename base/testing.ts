// What the tests share: folders of their own, which are gone when the tests end, and what a command says.

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

// The git of the tests reads nothing of the machine: a git that called them, as a hook does, would give them its own
// index by its variables, and a configuration of the person or of the system may hold hooks.
// The tests reach no GitHub either, whose limits they would spend: git takes no remote but a folder, and gh, with an
// empty configuration and no token, stops at its check of a sign-in. A command of gh that skips the check, as `gh auth
// token`, still reads a token from the system's store: no test runs one.
for (const name of Object.keys(process.env)) {
  const upper = name.toUpperCase();
  if (upper.startsWith("GIT_") || upper.startsWith("GH_") || /^GITHUB_(ENTERPRISE_)?TOKEN$/.test(upper)) {
    delete process.env[name];
  }
}
const noConfiguration = join(temporaryFolder(), "gitconfig");
writeFileSync(noConfiguration, "");
/** The person's own home directory says where their home is, and a test that wrote there would move it. */
const home = temporaryFolder();
Object.assign(process.env, {
  GIT_CONFIG_GLOBAL: noConfiguration,
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_ALLOW_PROTOCOL: "file",
  GIT_AUTHOR_NAME: "test",
  GIT_AUTHOR_EMAIL: "test@example.invalid",
  GIT_COMMITTER_NAME: "test",
  GIT_COMMITTER_EMAIL: "test@example.invalid",
  GH_CONFIG_DIR: temporaryFolder(),
  HOME: home,
  USERPROFILE: home,
  // A check of the set-up that is given no folder reads this one, and not the machine's.
  CLAUDE_CONFIG_DIR: temporaryFolder(),
});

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

export function repository(folder: string): void {
  git(folder, "init", "--quiet", "--initial-branch=main");
}

export function committed(prepare: (folder: string) => void = () => {}): string {
  const folder = temporaryFolder();
  repository(folder);
  writeFileSync(join(folder, ".gitignore"), "/folders.json\n");
  prepare(folder);
  git(folder, "add", "--all");
  git(folder, "commit", "--quiet", "--message", "chore: a home");
  return folder;
}

/** As after a merge and a fetch, with no remote: git is told the two names alone. */
export function asMerged(folder: string): void {
  git(folder, "update-ref", "refs/remotes/origin/main", "HEAD");
  git(folder, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/main");
}

/** Gives back the address of `origin`, which is made where the folder has none. */
export function published(folder: string): string {
  if (git(folder, "remote") === "") {
    const origin = temporaryFolder();
    git(origin, "init", "--quiet", "--bare", "--initial-branch=main");
    git(folder, "remote", "add", "origin", slashes(origin));
  }
  git(folder, "push", "--quiet", "--force", "origin", "HEAD:refs/heads/main");
  return git(folder, "remote", "get-url", "origin");
}

/** The least that is a home. */
export function emptyHub(modulesOff: string[] = []): string {
  const hub = temporaryFolder();
  writeSettings(hub, { format: FORMAT, modulesOff });
  return hub;
}

export function hubOf(names: string[], settings: Partial<Settings> = {}, hub = temporaryFolder()): string {
  repository(hub);
  writeSettings(hub, { format: FORMAT, modulesOff: [], ...settings });
  const projects: Listed[] = names.map((name) => ({ name, path: slashes(join(hub, name)), baselines: [] }));
  for (const name of names) mkdirSync(join(hub, name), { recursive: true });
  writeLists(hub, { projects, beside: [] });
  writeFileSync(join(hub, ".gitignore"), "/folders.json\n");
  return hub;
}

/** Empty where nothing was thrown. */
export function refusal(run: () => void): string {
  try {
    run();
  } catch (error) {
    return (error as Error).message;
  }
  return "";
}

export function said(run: (log: Log) => void): string {
  const lines: string[] = [];
  run((line) => lines.push(line));
  return lines.join("\n");
}

export const quiet: Log = () => {};

/** Reads the README in the folder of a plugin: this one's and Honsha's ask for Claude Code in the same words. */
export function claudeCodeAskedIn(plugin: string): string {
  const readme = join(plugin, "README.md");
  const text = readFileSync(readme, "utf8").replaceAll(/\s+/g, " ");
  const asked = /\[Claude Code\]\(https:\/\/claude\.com\/claude-code\) \*\*([\d.]+) or later\*\*/.exec(text)?.[1];
  if (asked === undefined) throw new Error(`${slashes(readme)} asks for Claude Code in words that are not known here`);
  return asked;
}

const quotedForSh = (word: string): string => `'${word.replaceAll("'", "'\\''")}'`;

export const honshaThat = (script: string, bin?: string): string => programThat("honsha", script, bin);

/**
 * Gives back the folder to put first on the PATH. Its launchers ask no program of the PATH, since a test may give what
 * it starts one that holds git alone.
 */
export function programThat(name: string, script: string, bin = temporaryFolder()): string {
  mkdirSync(bin, { recursive: true });
  const own = join(bin, `${name}.mjs`);
  writeFileSync(own, script);
  writeFileSync(join(bin, `${name}.cmd`), `@"${process.execPath}" "%~dp0${name}.mjs" %*\r\n`);
  const sh = `#!/bin/sh\nexec ${quotedForSh(process.execPath)} ${quotedForSh(own)} "$@"\n`;
  writeFileSync(join(bin, name), sh, { mode: 0o755 });
  return bin;
}
