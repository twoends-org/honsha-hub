// Tests of how git is started, and of what is asked of it.

import assert from "node:assert/strict";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { test } from "node:test";
import { originOf, publishedTags, runGit } from "./git.ts";
import { git, refusal, repository, slashes, temporaryFolder } from "./testing.ts";

/** What git prints in a folder, where it runs well. */
function printed(folder: string, args: string[]): string {
  const ran = runGit(folder, args);
  assert.ok(ran.ok, ran.ok ? "" : ran.said);
  return ran.out;
}

test("the address of a folder's `origin` is the one that git holds, and a folder with none has none", () => {
  const folder = temporaryFolder();
  repository(folder);
  assert.equal(originOf(folder), null);
  git(folder, "remote", "add", "origin", "git@example.invalid:an-owner/a-hub.git");
  assert.equal(originOf(folder), "git@example.invalid:an-owner/a-hub.git");
});

test("the address of `origin` where git cannot work is an error, and not that there is none", () => {
  const folder = temporaryFolder();
  assert.ok(refusal(() => originOf(folder)).startsWith(`git cannot work in ${slashes(folder)}: `));
  repository(folder);
  // The key alone is asked for: a remote with some setting and no address is none.
  git(folder, "config", "remote.origin.prune", "false");
  assert.equal(originOf(folder), null);
  git(folder, "config", "--add", "remote.origin.url", "short:a-hub");
  git(folder, "config", "url.https://example.invalid/.insteadOf", "short:");
  assert.equal(originOf(folder), "https://example.invalid/a-hub");
});

test("git answers for the folder that it is asked in, whatever repository a hook of git names in the environment", () => {
  const folder = temporaryFolder();
  repository(folder);
  const other = temporaryFolder();
  repository(other);
  git(other, "remote", "add", "origin", "git@example.invalid:an-owner/another.git");
  Object.assign(process.env, { GIT_DIR: join(other, ".git"), GIT_WORK_TREE: other, GIT_INDEX_FILE: "none" });
  try {
    assert.equal(originOf(folder), null);
    assert.equal(printed(folder, ["rev-parse", "--git-dir"]), ".git");
  } finally {
    for (const name of ["DIR", "WORK_TREE", "INDEX_FILE"]) delete process.env[`GIT_${name}`];
  }
});

test("git is started with none of the variables that name another repository, and with no object replaced", () => {
  const folder = temporaryFolder();
  repository(folder);
  const names = (
    "DIR WORK_TREE COMMON_DIR INDEX_FILE OBJECT_DIRECTORY ALTERNATE_OBJECT_DIRECTORIES SHALLOW_FILE GRAFT_FILE " +
    "REPLACE_REF_BASE NAMESPACE PREFIX"
  )
    .split(" ")
    .map((name) => `GIT_${name}`);
  for (const name of names) process.env[name] = "elsewhere";
  try {
    const environment = printed(folder, ["-c", "alias.environment=!env", "environment"]).split("\n");
    assert.ok(environment.includes("GIT_NO_REPLACE_OBJECTS=1"));
    assert.deepEqual(
      environment.filter((each) => each.endsWith("=elsewhere")),
      [],
    );
  } finally {
    for (const name of names) delete process.env[name];
  }
});

test("the files of a repository that a folder holds among its own are not taken for one", () => {
  const whole = temporaryFolder();
  repository(whole);
  const planted = join(whole, "planted");
  mkdirSync(planted);
  git(planted, "init", "--quiet", "--bare", ".");
  git(planted, "config", "a.word", "planted");
  // A git that is told nothing takes the folder for a repository, and obeys what it configures.
  assert.equal(git(planted, "-c", "safe.bareRepository=all", "config", "a.word"), "planted");
  const asked = runGit(planted, ["rev-parse", "--git-dir"]);
  assert.match(asked.ok ? "" : asked.said, /safe\.bareRepository/);
});

test("no hook of a folder that a project holds is run", () => {
  const folder = temporaryFolder();
  repository(folder);
  mkdirSync(join(folder, "hooks"));
  writeFileSync(join(folder, "hooks", "reference-transaction"), "#!/bin/sh\n: > ran\n", { mode: 0o755 });
  git(folder, "commit", "--quiet", "--allow-empty", "--message", "chore: a commit");
  git(folder, "config", "core.hooksPath", "hooks");
  assert.ok(runGit(folder, ["update-ref", "refs/heads/one", "HEAD"]).ok);
  assert.equal(existsSync(join(folder, "ran")), false);
  // The folder that git is told of can be made by nobody, on any system: it is below a file.
  const out = printed(folder, ["config", "--get", "core.hooksPath"]);
  assert.ok(isAbsolute(out) && statSync(dirname(out)).isFile(), out);
  // A git that is told nothing runs it.
  git(folder, "update-ref", "refs/heads/two", "HEAD");
  assert.ok(existsSync(join(folder, "ran")));
});

test("the program that the configuration names to watch a folder is not started", () => {
  const folder = temporaryFolder();
  repository(folder);
  writeFileSync(join(folder, "watch.sh"), ": > ran\n");
  git(folder, "config", "core.fsmonitor", `sh ${slashes(join(folder, "watch.sh"))}`);
  assert.ok(runGit(folder, ["status"]).ok);
  assert.equal(existsSync(join(folder, "ran")), false);
  // A git that is told nothing starts it.
  git(folder, "status");
  assert.ok(existsSync(join(folder, "ran")));
});

test("no hook that the configuration defines is run, whatever its name holds", (context) => {
  const folder = temporaryFolder();
  repository(folder);
  git(folder, "commit", "--quiet", "--allow-empty", "--message", "chore: a commit");
  for (const name of ["one", "Two.of=them", ""]) {
    git(folder, "config", `hook.${name}.command`, "echo >> ran");
    git(folder, "config", `hook.${name}.event`, "reference-transaction");
  }
  assert.ok(runGit(folder, ["update-ref", "refs/heads/one", "HEAD"]).ok);
  assert.equal(existsSync(join(folder, "ran")), false);
  assert.equal(printed(folder, ["config", "hook..enabled"]), "false");
  // One with no name at all, which 2.54.0 runs, is turned off as the empty one.
  const unnamed = temporaryFolder();
  repository(unnamed);
  git(unnamed, "config", "hook.event", "reference-transaction");
  assert.equal(printed(unnamed, ["config", "hook..enabled"]), "false");
  // So with one of a folder that was no repository when git was first asked there.
  const later = temporaryFolder();
  assert.ok(runGit(later, ["init", "--quiet"]).ok);
  git(later, "config", "hook.one.event", "reference-transaction");
  assert.equal(printed(later, ["config", "hook.one.enabled"]), "false");
  // A file that the environment has `git config` read in the place of the others hides none.
  const hidden = temporaryFolder();
  repository(hidden);
  git(hidden, "config", "hook.one.event", "reference-transaction");
  process.env.GIT_CONFIG = join(hidden, "none");
  try {
    assert.equal(printed(hidden, ["config", "hook.one.enabled"]), "false");
  } finally {
    delete process.env.GIT_CONFIG;
  }
  // One whose name cannot be read, and so not turned off, stops what is asked.
  const other = temporaryFolder();
  repository(other);
  const hook = [Buffer.from('[hook "caf'), Buffer.from([0xe9]), Buffer.from('"]\n\tcommand = echo >> ran\n')];
  appendFileSync(join(other, ".git", "config"), Buffer.concat(hook));
  assert.throws(() => runGit(other, ["status"]), /a hook whose name is no UTF-8 text/);
  // What the environment of the home configures already stays.
  process.env.GIT_CONFIG_COUNT = "1";
  process.env.GIT_CONFIG_KEY_0 = "a.word";
  process.env.GIT_CONFIG_VALUE_0 = "kept";
  try {
    assert.equal(printed(folder, ["config", "a.word"]), "kept");
    assert.equal(printed(folder, ["config", "hook.Two.of=them.enabled"]), "false");
  } finally {
    for (const name of ["COUNT", "KEY_0", "VALUE_0"]) delete process.env[`GIT_CONFIG_${name}`];
  }
  // A git that is told nothing runs them, from the version that takes hooks from there.
  git(folder, "update-ref", "refs/heads/two", "HEAD");
  if (!existsSync(join(folder, "ran"))) context.diagnostic("the git here takes no hook from its configuration");
});

test(
  "a `git` that a folder holds is not run in the place of the one on the PATH",
  { skip: process.platform !== "win32" },
  () => {
    // Windows looks for a program in the folder that it is to run in before the PATH, unless the process that starts
    // it is told otherwise: the folder's own program would answer here, and it is not git.
    const folder = temporaryFolder();
    copyFileSync(join(process.env.SystemRoot ?? "C:\\Windows", "System32", "whoami.exe"), join(folder, "git.exe"));
    const told = process.env.NoDefaultCurrentDirectoryInExePath;
    delete process.env.NoDefaultCurrentDirectoryInExePath;
    try {
      assert.match(printed(folder, ["--version"]), /^git version /);
    } finally {
      if (told === undefined) delete process.env.NoDefaultCurrentDirectoryInExePath;
      else process.env.NoDefaultCurrentDirectoryInExePath = told;
    }
  },
);

test("the tags of a remote are named, and one that does not answer names none", () => {
  const folder = temporaryFolder();
  repository(folder);
  git(folder, "commit", "--quiet", "--allow-empty", "--message", "chore: a commit");
  assert.deepEqual(publishedTags(slashes(folder)), []);
  git(folder, "tag", "v1.0.0");
  git(folder, "tag", "--annotate", "--message", "two", "a/v2");
  assert.deepEqual(publishedTags(slashes(folder)), ["a/v2", "v1.0.0"]);
  assert.equal(publishedTags(slashes(join(folder, "gone"))), null);
});
