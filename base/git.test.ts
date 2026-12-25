import assert from "node:assert/strict";
import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { originOf, runGit } from "./git.ts";
import { git, repository, temporaryFolder } from "./testing.ts";

test("the address of a folder's `origin` is the one that git holds, and a folder with none has none", () => {
  const folder = temporaryFolder();
  repository(folder);
  assert.equal(originOf(folder), null);
  git(folder, "remote", "add", "origin", "git@example.invalid:an-owner/a-hub.git");
  assert.equal(originOf(folder), "git@example.invalid:an-owner/a-hub.git");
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
  assert.equal(asked.ok, false);
  assert.match(asked.said, /safe\.bareRepository/);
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
      const ran = runGit(folder, ["--version"]);
      assert.match(ran.out, /^git version /, ran.said);
    } finally {
      if (told === undefined) delete process.env.NoDefaultCurrentDirectoryInExePath;
      else process.env.NoDefaultCurrentDirectoryInExePath = told;
    }
  },
);
