// Tests of how a program that the home's list names is found on the PATH, which Windows does by the endings of names.

import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { programThat, temporaryFolder } from "../../base/testing.ts";
import { needsLines } from "./needs.ts";

test("a program is found in any folder of the PATH, and neither a folder nor a text of its name is one", (context) => {
  const root = temporaryFolder();
  mkdirSync(join(root, "machine"));
  const programs = { "a-tool": "why", "a-folder": "why", "a-text": "why" };
  writeFileSync(join(root, "machine", "needs.json"), JSON.stringify({ programs }));
  const [first, second] = [temporaryFolder(), temporaryFolder()];
  mkdirSync(join(first, "a-folder"));
  writeFileSync(join(first, "a-text"), "of no program", { mode: 0o644 });
  const before = process.env.PATH;
  context.after(() => {
    process.env.PATH = before;
  });
  process.env.PATH = `${first}${delimiter}${delimiter}${second}`;
  assert.equal(needsLines(root).length, 3);
  programThat("a-tool", "", second);
  assert.deepEqual(needsLines(root), [
    "missing  a-folder, which is not on the PATH: why",
    "missing  a-text, which is not on the PATH: why",
  ]);
});
