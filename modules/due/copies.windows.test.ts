// Tests of the copies of what was merged, of what Windows alone does: it runs a program of the folder that it stands in,
// and lets no folder go that a program holds.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { copiesOf } from "./copies.ts";
import { PATH_ALONE } from "../../base/git.ts";
import { committed } from "../../base/testing.ts";

test("a `git` that a project holds makes no copy of it", { skip: process.platform !== "win32" }, () => {
  // As in the test of the same in `git.windows.test.ts`: here git is started by a thread of another program.
  const shop = committed((folder) => writeFileSync(join(folder, "a.txt"), "merged"));
  copyFileSync(join(process.env.SystemRoot ?? "C:\\Windows", "System32", "whoami.exe"), join(shop, "git.exe"));
  const told = process.env[PATH_ALONE];
  delete process.env[PATH_ALONE];
  try {
    const { made, remove } = copiesOf([shop]);
    const [copy] = made;
    assert.ok(copy !== undefined && "at" in copy);
    assert.equal(readFileSync(join(copy.at, "a.txt"), "utf8"), "merged");
    assert.equal(remove(), null);
  } finally {
    if (told === undefined) delete process.env[PATH_ALONE];
    else process.env[PATH_ALONE] = told;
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
