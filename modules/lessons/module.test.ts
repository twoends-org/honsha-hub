// Tests of what the module says where a home begins: whether the projects of the machine read its lessons.

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { honshaThat, temporaryFolder } from "../../base/testing.ts";
import lessons from "./module.ts";

const PATH = process.env.PATH ?? "";

/** What a home is told of its lessons, on a machine whose `honsha` does this. */
function toldWhere(script: string): string[] {
  process.env.PATH = `${honshaThat(script)}${delimiter}${PATH}`;
  const root = temporaryFolder();
  const lines = lessons.begins?.(root) ?? [];
  assert.ok(existsSync(join(root, "lessons")));
  return lines;
}

test("where Honsha takes the folder of the lessons, every project is said to read it", () => {
  assert.deepEqual(toldWhere(""), [
    "created  lessons/",
    "ok       every project of this machine reads lessons/: `honsha lesson add shared <topic>` writes there",
  ]);
});

test("where Honsha does not take it, no project is said to read it, and why, with what to run", () => {
  assert.deepEqual(toldWhere('console.error("honsha: the list cannot be written"); process.exitCode = 1;'), [
    "created  lessons/",
    "wrong    no project reads lessons/ yet: `honsha lesson share .` failed there: the list cannot be written. " +
      "Run `honsha lesson share .` in it",
  ]);
});
