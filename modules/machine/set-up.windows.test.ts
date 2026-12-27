// Tests of what a link in the home's set-up is: Windows makes one of a folder in its own way, a junction.

import assert from "node:assert/strict";
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { temporaryFolder } from "../../base/testing.ts";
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
