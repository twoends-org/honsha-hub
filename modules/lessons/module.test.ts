// Tests of what the module says where a home begins: whether the projects of the machine read its lessons.

import assert from "node:assert/strict";
import { existsSync, mkdirSync, readdirSync, symlinkSync } from "node:fs";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { honshaThat, refusal, temporaryFolder } from "../../base/testing.ts";
import lessons from "./module.ts";

const PATH = process.env.PATH ?? "";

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

test("a `lessons/` that is a link is refused, and Honsha is not told of the folder where it leads", () => {
  const elsewhere = temporaryFolder();
  const script = "import { writeFileSync } from 'node:fs'; writeFileSync('told', '');";
  process.env.PATH = `${honshaThat(script)}${delimiter}${PATH}`;
  for (const where of [elsewhere, join(elsewhere, "not-there")]) {
    const root = temporaryFolder();
    symlinkSync(where, join(root, "lessons"), "junction");
    assert.match(
      refusal(() => lessons.begins?.(root)),
      /^lessons in the home, .+, is a symbolic link, and nothing is read or written /,
    );
  }
  assert.deepEqual(readdirSync(elsewhere), []);
});

test("a `lessons/` that became a link since is said, and a folder, or none, is not", () => {
  const root = temporaryFolder();
  assert.deepEqual(lessons.home?.(root), []);
  mkdirSync(join(root, "lessons"));
  assert.deepEqual(lessons.home?.(root), []);
  const linked = temporaryFolder();
  symlinkSync(temporaryFolder(), join(linked, "lessons"), "junction");
  assert.deepEqual(lessons.home?.(linked), [
    "wrong    lessons/ in the home is a symbolic link, and a shared lesson that a project writes goes where it leads: " +
      "the person looks at where that is, and puts a folder in its place",
  ]);
});

test("where Honsha does not take it, no project is said to read it, and why, with what to run", () => {
  assert.deepEqual(toldWhere('console.error("honsha: the list cannot be written"); process.exitCode = 1;'), [
    "created  lessons/",
    "wrong    no project reads lessons/ yet: `honsha lesson share .` failed there: the list cannot be written. " +
      "Run `honsha lesson share .` in it",
  ]);
});
