// Tests of the links that `machine apply` meets, which Windows makes in its own way.

import assert from "node:assert/strict";
import { readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { git, published, said, temporaryFolder } from "../../base/testing.ts";
import { notPublished, OUTSIDE, refusal, RULES, setUp } from "./apply-testing.ts";
import { machineApply } from "./apply.ts";
import ofMachine from "./module.ts";

test("a symbolic link that is published is left out and said, whatever the folder holds in its place", () => {
  const { hub, claude } = setUp({ "CLAUDE.md": RULES });
  const leads = git(hub, "rev-parse", "HEAD:machine/claude/CLAUDE.md");
  git(hub, "update-index", "--add", "--cacheinfo", `120000,${leads},machine/claude/a-link`);
  git(hub, "commit", "--quiet", "--message", "feat: a link");
  published(hub);
  const left = "left     a-link: no plain file on origin/main, and an apply writes files alone";
  assert.equal(said((log) => machineApply(hub, claude, OUTSIDE, log)).split("\n")[0], left);
  assert.deepEqual(readdirSync(claude), ["CLAUDE.md"]);
  const link = join(hub, "machine", "claude", "a-link");
  // A link that leads to a folder, which every user of Windows can make: what the folder holds is no part of the set-up.
  const elsewhere = temporaryFolder();
  writeFileSync(join(elsewhere, "notes.md"), "# Notes\n");
  symlinkSync(elsewhere, link, "junction");
  assert.equal(said((log) => machineApply(hub, claude, OUTSIDE, log)).split("\n")[0], left);
  rmSync(link);
  // A git that makes no links, as is usual on Windows, writes a file that says where the link leads.
  writeFileSync(link, "CLAUDE.md");
  assert.equal(said((log) => machineApply(hub, claude, OUTSIDE, log)).split("\n")[0], left);
  assert.deepEqual(readdirSync(claude), ["CLAUDE.md"]);
  // `status` then asks for no apply, which would bring nothing.
  const before = process.env.CLAUDE_CONFIG_DIR;
  process.env.CLAUDE_CONFIG_DIR = claude;
  try {
    assert.deepEqual(ofMachine.machine?.(hub), []);
  } finally {
    process.env.CLAUDE_CONFIG_DIR = before;
  }
});

test("a link that the folder alone holds is not published, and stops an apply, whatever it leads to", () => {
  const { hub, claude } = setUp({ "CLAUDE.md": RULES });
  const elsewhere = temporaryFolder();
  writeFileSync(join(elsewhere, "notes.md"), "# Notes\n");
  symlinkSync(elsewhere, join(hub, "machine", "claude", "skills"), "junction");
  assert.equal(refusal(hub, claude), notPublished("not there: skills"));
});
