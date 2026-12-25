// Tests of how a text that others wrote is printed.

import assert from "node:assert/strict";
import { test } from "node:test";
import { failed, printed } from "./printing.ts";

test("an error is said on one line, with no sign that speaks to a terminal, and is cut where it is too long", () => {
  assert.equal(failed(new Error("no such file: a\u001b[2Kb\u202e")), "honsha-hub: no such file: a\\u001b[2Kb\\u202e");
  assert.equal(failed(new Error("fatal: one\r\n  fatal: two\n")), "honsha-hub: fatal: one fatal: two");
  assert.equal(failed("a word"), "honsha-hub: a word");
  assert.equal(failed(new Error("a".repeat(30_000))), `honsha-hub: ${"a".repeat(20_000)}…`);
});

test("a line that a command prints stays one line, keeps its letters and its tabs, and has every other sign escaped once", () => {
  assert.equal(printed("\tGià: «a»\nok  b\u001b[2K\u202e"), `\t${String.raw`Già: «a»\u000aok  b\u001b[2K\u202e`}`);
  assert.equal(printed(printed("a\u202e")), printed("a\u202e"));
});
