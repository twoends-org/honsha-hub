// Tests of what a link in the home's set-up is: Windows makes one of a folder in its own way, a junction.

import assert from "node:assert/strict";
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { temporaryFolder } from "../../base/testing.ts";
import ofMachine from "./module.ts";
import { copiesIn } from "./set-up.ts";

test("a link in the set-up is no part of it, and nothing behind it is taken for a copy", () => {
  const root = temporaryFolder();
  const folder = join(root, "machine", "claude");
  mkdirSync(join(folder, "rules"), { recursive: true });
  writeFileSync(join(folder, "rules", "one.md"), "A rule.\n");
  const outside = temporaryFolder();
  writeFileSync(join(outside, "private.md"), "Of another folder.\n");
  symlinkSync(outside, join(folder, "linked"), "junction");
  assert.deepEqual([...copiesIn(root).keys()], ["rules/one.md"]);
});

test("where the way to the set-up is a link, no copy is read and what it leads to is not said", (context) => {
  const machine = process.env.CLAUDE_CONFIG_DIR;
  context.after(() => {
    process.env.CLAUDE_CONFIG_DIR = machine;
  });
  process.env.CLAUDE_CONFIG_DIR = temporaryFolder();
  const outside = temporaryFolder();
  mkdirSync(join(outside, "claude"));
  writeFileSync(join(outside, "needs.json"), '{ "programs": { "no-such-program": "a-secret" } }\n');
  writeFileSync(join(outside, "claude", "settings.json"), '{ "env": { "KEY": "a-secret" } }\n');
  const whole = temporaryFolder();
  symlinkSync(outside, join(whole, "machine"), "junction");
  const part = temporaryFolder();
  mkdirSync(join(part, "machine"));
  symlinkSync(join(outside, "claude"), join(part, "machine", "claude"), "junction");
  for (const [root, link] of [
    [whole, "machine"],
    [part, "machine/claude"],
  ] as const) {
    const why = `the home's ${link}/ is a symbolic link, and no copy is read through one`;
    assert.throws(() => copiesIn(root), new Error(why));
    const lines = ofMachine.machine?.(root) ?? [];
    assert.ok(lines.includes(`wrong    ${why}`) && !lines.join("\n").includes("a-secret"), lines.join("\n"));
    const list = "wrong    machine/needs.json is no plain file, or stands behind a symbolic link, and is not read";
    assert.equal(lines.includes(list), link === "machine");
  }
});
