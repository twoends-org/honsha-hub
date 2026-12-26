// Tests of the copies of what was merged, against repositories of their own.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { copiesOf } from "./copies.ts";
import { PATH_ALONE } from "./git.ts";
import { committed, git, published, slashes, temporaryFolder } from "./testing.ts";

/** What the file `a.txt` holds in the copy of a folder, or why there is no copy; the copy is taken away. */
function copied(folder: string): string {
  const { made, remove } = copiesOf([folder]);
  const [copy] = made;
  assert.ok(copy !== undefined);
  try {
    return "at" in copy ? readFileSync(join(copy.at, "a.txt"), "utf8") : copy.why;
  } finally {
    remove();
    if ("at" in copy) {
      // Every folder above it is the user's or the system's own.
      assert.equal(dirname(dirname(copy.at)), homedir());
      assert.ok(!existsSync(dirname(copy.at)));
    }
  }
}

/** Writes the file and commits it, under what it holds. */
function commit(folder: string, text: string): void {
  writeFileSync(join(folder, "a.txt"), text);
  git(folder, "add", "--all");
  git(folder, "commit", "--quiet", "--message", `feat: ${text}`);
}

test("a copy holds what the default branch of `origin` holds, whatever the folder and the clone hold", () => {
  const shop = committed((folder) => writeFileSync(join(folder, "a.txt"), "merged"));
  assert.equal(copied(shop), "merged", "a repository with no remote");
  const origin = published(shop);

  // Someone's branch, that the person takes to read it, and that the clone is told to be the default one.
  git(shop, "switch", "--quiet", "--create", "theirs");
  commit(shop, "theirs");
  git(shop, "push", "--quiet", "origin", "theirs");
  git(shop, "update-ref", "refs/remotes/origin/main", "theirs");
  git(shop, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/main");
  assert.equal(copied(shop), "merged");

  // A branch that was merged with its history: the folder stays on a commit of it that a later one corrected.
  const other = join(temporaryFolder(), "other");
  git(shop, "clone", "--quiet", "--branch", "theirs", origin, other);
  commit(other, "corrected");
  git(other, "push", "--quiet", "origin", "theirs:main");
  assert.equal(copied(shop), "corrected");

  // Their files over a merged commit, and another default branch.
  writeFileSync(join(shop, "a.txt"), "in no commit");
  assert.equal(copied(shop), "corrected");
  git(other, "switch", "--quiet", "--create", "trunk");
  commit(other, "trunk");
  git(other, "push", "--quiet", "origin", "trunk");
  git(origin, "symbolic-ref", "HEAD", "refs/heads/trunk");
  assert.equal(copied(shop), "trunk");

  assert.equal(readFileSync(join(shop, "a.txt"), "utf8"), "in no commit");
  assert.equal(git(shop, "rev-parse", "--abbrev-ref", "HEAD"), "theirs");
});

test("no hook runs as a copy is made", () => {
  const shop = committed((folder) => writeFileSync(join(folder, "a.txt"), "merged"));
  const hooks = temporaryFolder();
  const ran = join(hooks, "ran");
  writeFileSync(join(hooks, "post-checkout"), `#!/bin/sh\necho ran > '${slashes(ran)}'\n`, { mode: 0o755 });
  const configuration = process.env.GIT_CONFIG_GLOBAL;
  const mine = join(hooks, "gitconfig");
  writeFileSync(mine, `[core]\n\thooksPath = ${slashes(hooks)}\n`);
  process.env.GIT_CONFIG_GLOBAL = mine;
  try {
    assert.equal(copied(shop), "merged");
    assert.ok(!existsSync(ran));
  } finally {
    process.env.GIT_CONFIG_GLOBAL = configuration;
  }
});

test("a folder that cannot be copied says why, and stops no other", () => {
  const well = committed((folder) => writeFileSync(join(folder, "a.txt"), "merged"));
  const silent = committed();
  git(silent, "remote", "add", "origin", slashes(join(silent, "nowhere")));
  const { made, remove } = copiesOf([silent, temporaryFolder(), well]);
  remove();
  const [first, second, third] = made;
  assert.match(first !== undefined && "why" in first ? first.why : "", /^git got no answer from `origin` in /);
  assert.match(second !== undefined && "why" in second ? second.why : "", /^git cannot work in /);
  assert.ok(third !== undefined && "at" in third);
});

test("a `git` that a project holds makes no copy of it", { skip: process.platform !== "win32" }, () => {
  // As in the test of the same in `git.test.ts`: here git is started by a thread of another program.
  const shop = committed((folder) => writeFileSync(join(folder, "a.txt"), "merged"));
  copyFileSync(join(process.env.SystemRoot ?? "C:\\Windows", "System32", "whoami.exe"), join(shop, "git.exe"));
  const told = process.env[PATH_ALONE];
  delete process.env[PATH_ALONE];
  try {
    assert.equal(copied(shop), "merged");
  } finally {
    if (told === undefined) delete process.env[PATH_ALONE];
    else process.env[PATH_ALONE] = told;
  }
});

test("where no folder can be made for the copies, each says why", () => {
  const before = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE };
  const nowhere = join(temporaryFolder(), "nowhere");
  Object.assign(process.env, { HOME: nowhere, USERPROFILE: nowhere });
  try {
    const { made, remove } = copiesOf([nowhere]);
    const [only] = made;
    assert.match(
      only !== undefined && "why" in only ? only.why : "",
      /^no folder could be made for a copy of it: ENOENT/,
    );
    assert.equal(remove(), null);
  } finally {
    Object.assign(process.env, before);
  }
});

test("copies that a program holds are said to be there still", { skip: process.platform !== "win32" }, async () => {
  const { made, remove } = copiesOf([committed()]);
  const [copy] = made;
  assert.ok(copy !== undefined && "at" in copy);
  // Windows lets no folder go that a program stands in.
  const held = spawn(process.execPath, ["-e", "console.log('here'); setTimeout(() => {}, 60_000)"], { cwd: copy.at });
  await new Promise((resolve) => {
    held.stdout.once("data", resolve);
  });
  assert.match(remove() ?? "", /^the copies in \S+\.honsha-hub-copies-\S+ could not be taken away: /);
  const ended = new Promise((resolve) => {
    held.once("exit", resolve);
  });
  held.kill();
  await ended;
  assert.equal(remove(), null);
});
