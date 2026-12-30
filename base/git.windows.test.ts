// Tests of which git is run on Windows, which looks for a program in the folder that it runs in first, and of the hooks
// of git's configuration, which git runs from 2.54 on: the container's git is older.

import assert from "node:assert/strict";
import { appendFileSync, copyFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { printed } from "./git-testing.ts";
import { runGit, runGitUnfiltered } from "./git.ts";
import { git, repository, temporaryFolder } from "./testing.ts";

test(
  "a `git` that a folder holds is not run in the place of the one on the PATH",
  { skip: process.platform !== "win32" },
  () => {
    // `whoami` stands in for a `git` that the folder holds: it would not answer as git does.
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
  // The hooks of a folder are looked for again once it is made a repository.
  const later = temporaryFolder();
  assert.ok(runGit(later, ["init", "--quiet"]).ok);
  git(later, "config", "hook.one.event", "reference-transaction");
  assert.equal(printed(later, ["config", "hook.one.enabled"]), "false");
  const hidden = temporaryFolder();
  repository(hidden);
  git(hidden, "config", "hook.one.event", "reference-transaction");
  process.env.GIT_CONFIG = join(hidden, "none");
  try {
    assert.equal(printed(hidden, ["config", "hook.one.enabled"]), "false");
  } finally {
    delete process.env.GIT_CONFIG;
  }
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
  // The control: git without the plugin's settings runs them, from 2.54 on.
  git(folder, "update-ref", "refs/heads/two", "HEAD");
  if (!existsSync(join(folder, "ran"))) context.diagnostic("the git here takes no hook from its configuration");
});

test("no filter of files is on where git is run without them, whatever its name holds", () => {
  const folder = temporaryFolder();
  repository(folder);
  git(folder, "config", "filter.A.kind=of.smudge", "cat");
  for (const [key, value] of Object.entries({ clean: "", smudge: "", process: "", required: "false" })) {
    const ran = runGitUnfiltered(folder, ["config", `filter.A.kind=of.${key}`]);
    assert.deepEqual(ran.ok && ran.out, value, key);
  }
  assert.equal(printed(folder, ["config", "filter.A.kind=of.smudge"]), "cat");
});
