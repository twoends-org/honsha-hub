// Tests of which git is run on Windows, which looks for a program in the folder that it runs in first, and of the hooks
// of git's configuration, which git runs from 2.54 on: the container's git is older. Of its filters and its tidying up too.

import assert from "node:assert/strict";
import { appendFileSync, copyFileSync, existsSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { printed } from "./git-testing.ts";
import { runGit, runGitUnfiltered } from "./git.ts";
import { git, repository, slashes, temporaryFolder } from "./testing.ts";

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

test("git tidies up nothing by itself in a folder, whatever its configuration says", () => {
  const from = temporaryFolder();
  repository(from);
  writeFileSync(join(from, "one.txt"), "one\n");
  git(from, "add", "--all");
  git(from, "commit", "--quiet", "--message", "chore: a commit");
  git(from, "config", "uploadpack.allowFilter", "true");
  const elsewhere = temporaryFolder();
  const ran = join(elsewhere, "ran");
  const program = join(elsewhere, "program.sh");
  writeFileSync(program, `#!/bin/sh\n: > "${slashes(ran)}"\n`, { mode: 0o755 });
  // Such a clone brings the list of the files once git is asked for it, by a fetch of its own.
  const lacking = (): string => {
    const folder = join(temporaryFolder(), "lacking");
    git(from, "clone", "--quiet", "--no-checkout", "--filter=tree:0", pathToFileURL(from).href, folder);
    for (const name of ["one", "two"]) {
      writeFileSync(join(elsewhere, name), name);
      const made = git(folder, "hash-object", "-w", join(elsewhere, name));
      utimesSync(join(folder, ".git", "objects", made.slice(0, 2), made.slice(2)), 1, 1);
    }
    for (const [key, value] of [
      ["maintenance.auto", "true"],
      ["maintenance.strategy", "gc"],
      ["maintenance.autoDetach", "false"],
      ["gc.auto", "1"],
      ["gc.autoPackLimit", "1"],
      ["gc.autoDetach", "false"],
      ["gc.recentObjectsHook", `sh "${slashes(program)}"`],
    ] as const)
      git(folder, "config", key, value);
    return folder;
  };
  assert.match(printed(lacking(), ["ls-tree", "HEAD"]), /one\.txt$/);
  assert.equal(existsSync(ran), false);
  // The control: git by itself does.
  git(lacking(), "ls-tree", "HEAD");
  assert.ok(existsSync(ran));
});
