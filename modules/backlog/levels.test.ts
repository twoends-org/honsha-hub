// Tests of the levels that a project asks for, as they are read from the plugin.

import assert from "node:assert/strict";
import { test } from "node:test";
import { printing } from "../../base/report-testing.ts";
import { levelsIn } from "./levels.ts";

const HIGH = { model: null, effort: "high" };

test("a project's levels are a line for the plan and one for the code, a name in them as a project's text is shown", () => {
  const asked: [string, number][] = [];
  const found = levelsIn("a/folder", (folder, limitMs) => {
    asked.push([folder, limitMs]);
    return printing({ root: "a/folder", plan: HIGH, code: { model: "a\u0007model", effort: "low" }, review: HIGH });
  });
  assert.deepEqual(found, {
    lines: [
      "plan     model: that of the session that starts it, effort: high",
      "code     model: a\\u0007model, effort: low",
    ],
  });
  assert.deepEqual(asked, [["a/folder", 60_000]]);
});

test("where the levels cannot be read, why is said", () => {
  assert.deepEqual(
    levelsIn("a", () => ({ status: 1, stdout: "", stderr: "honsha: no honsha.json at or above a\n" })),
    { unknown: "`honsha levels` failed there: no honsha.json at or above a" },
  );
  const why = "`honsha levels` printed what honsha-hub does not know how to read: the two are not of one time";
  for (const code of [
    undefined,
    null,
    "high",
    { effort: "high" },
    { model: "", effort: "high" },
    { model: null },
    { model: "x".repeat(101), effort: "high" },
  ])
    assert.deepEqual(
      levelsIn("a", () => printing({ root: "a", plan: HIGH, code })),
      { unknown: why },
      JSON.stringify(code),
    );
});
