// Tests of what the tests share: that git reaches no GitHub, whatever a test runs, and who makes their commits.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { git, temporaryFolder } from "./testing.ts";

test("git takes no remote but a folder: a test that reached GitHub would fail", () => {
  assert.throws(() => git(temporaryFolder(), "ls-remote", "https://github.invalid/hub.git"), {
    message: /transport 'https' not allowed/,
  });
});

test("a commit takes its name from the environment, with no git config for it", () => {
  const folder = temporaryFolder();
  git(folder, "init", "--quiet", "--initial-branch=main");
  git(folder, "commit", "--quiet", "--allow-empty", "--message", "chore: a commit");
  assert.equal(git(folder, "log", "-1", "--format=%an <%ae>"), "test <test@example.invalid>");
  assert.equal(git(folder, "log", "-1", "--format=%cn <%ce>"), "test <test@example.invalid>");
  assert.equal(
    spawnSync("git", ["config", "--local", "--list"], { cwd: folder, encoding: "utf8" }).stdout.includes("user."),
    false,
  );
});
