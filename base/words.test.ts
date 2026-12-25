// Tests of how the words after a command's name are read.

import assert from "node:assert/strict";
import { test } from "node:test";
import { refusal } from "./testing.ts";
import { given, type Takes } from "./words.ts";

const TAKES: Takes = {
  says: "one folder, and one name at most",
  words: [1, 2],
  flags: ["--all"],
  valued: ["--intent"],
  repeated: ["--after"],
};

test("the words and the options of a command are read in any order, and a value is taken as it was typed", () => {
  const read = given("add", ["--intent", "--all", "a folder", "--after", "1", "--all", "-", "--after", "2"], TAKES);
  assert.deepEqual(read.words, ["a folder", "-"]);
  assert.deepEqual(Object.fromEntries(read.options), { "--intent": "--all", "--after": "1,2", "--all": "" });
  assert.deepEqual(given("list", []), { words: [], options: new Map() });
});

/** What a command is refused with, for the words given. */
const said = (args: string[], takes?: Takes): string => refusal(() => given("add", args, takes));

test("what a command does not take is an error that says what it takes, or what of it is not known", () => {
  assert.equal(said([], TAKES), "`add` takes one folder, and one name at most");
  assert.equal(said(["a", "b", "c"], TAKES), '`add` takes one folder, and one name at most: "a b c"');
  assert.equal(said(["now"]), '`add` takes nothing after it: "now"');
  assert.equal(said(["a", "--soon"], TAKES), "`add` does not know --soon");
  assert.equal(said(["-h"], TAKES), "`add` does not know -h");
  assert.equal(said(["--all"]), "`add` does not know --all");
  assert.equal(said(["a", "--intent"], TAKES), "--intent takes a value after it");
  assert.equal(said(["a", "--intent", "", "--intent", "b"], TAKES), "--intent is given twice");
});
