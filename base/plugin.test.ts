// Tests of how what the plugin Honsha prints is read. How it is run is tested in `limited.windows.test.ts`.

import assert from "node:assert/strict";
import { test } from "node:test";
import { judged, levelsIn, wordAndText, type Ran } from "./plugin.ts";

/** What is read of a project's levels where `honsha levels` ended so. */
const levelsOf = (ran: Ran): unknown => levelsIn("a/folder", () => ran);

test("a line of the plugin is a word of small letters and its text, which begins at the tenth sign, and nothing else is one", () => {
  assert.deepEqual(wordAndText("ok       honsha.json"), { word: "ok", text: "honsha.json" });
  assert.deepEqual(wordAndText("unknown  whether  it holds: a\ttab "), {
    word: "unknown",
    text: "whether  it holds: a\ttab ",
  });
  // A word of eight letters leaves one space before its text.
  assert.deepEqual(wordAndText("deferred the pipeline's check"), { word: "deferred", text: "the pipeline's check" });
  for (const none of [
    "",
    "On this machine:",
    // A sentence, which opens with a word and one space.
    "ok then",
    "plan is the session of a work until its plan is approved.",
    // A text that begins before the tenth sign, or after it.
    "old  the plugin",
    "ok        honsha.json",
    // A word of more letters than eight, of other signs, or after a space.
    "postponed the pipeline's check",
    "Ok       honsha.json",
    "ok2      honsha.json",
    "  ok     honsha.json",
    // A word with no text.
    "ok       ",
    "ok",
  ]) {
    assert.equal(wordAndText(none), null, none);
  }
});

test("a run of the plugin is judged once for every command: it did not run, it failed, or it printed its lines", () => {
  assert.deepEqual(judged("doctor", { status: 0, stdout: "On this machine:\r\nok       git 2.50.0\n", stderr: "" }), {
    lines: ["On this machine:", "ok       git 2.50.0", ""],
  });
  // What ran was not the plugin: the shell says why, over more lines than one.
  assert.deepEqual(
    judged("upkeep", { status: 1, stdout: "", stderr: "'honsha' is not recognized\r\nas a command.\r\n" }),
    {
      ran: false,
      why: "'honsha' is not recognized as a command.",
      says: "`honsha upkeep` did not run there: 'honsha' is not recognized as a command.",
      lines: [],
    },
  );
  assert.deepEqual(judged("levels", { status: null, stdout: "", stderr: "" }), {
    ran: false,
    why: "nothing said why",
    says: "`honsha levels` did not run there: nothing said why",
    lines: [],
  });
  // The plugin ran and failed: its own words say why, and what it printed before may end in the middle of a line.
  assert.deepEqual(
    judged("doctor", { status: 1, stdout: "On this machine:\nok       gi", stderr: "a warning\nhonsha: it\n broke\n" }),
    {
      ran: true,
      why: "it broke",
      says: "`honsha doctor` failed there: it broke",
      lines: ["On this machine:", "ok       gi"],
    },
  );
  assert.deepEqual(judged("doctor", { status: 2, stdout: "On this machine:\n", stderr: "" }), {
    ran: true,
    why: "it said nothing of why",
    says: "`honsha doctor` failed there: it said nothing of why",
    lines: ["On this machine:", ""],
  });
});

test("a project's levels are the lines of `plan` and of `code` that the plugin prints, and where it prints none, why", () => {
  const printed = [
    "The model and the effort of each activity in this project, a/folder:",
    "plan     model: that of the session that starts it, effort: `high`",
    "code     model: `a\u0007model`, effort: `low`",
    "review   model: `another`, effort: `xhigh`",
    "",
    "`plan` is the session of a work until its plan is approved.",
    "",
  ].join("\n");
  const asked: [string, number][] = [];
  const found = levelsIn("a/folder", (folder, most) => {
    asked.push([folder, most]);
    return { status: 0, stdout: printed, stderr: "" };
  });
  // A model's name is the project's own word: it is shown as a project's text is.
  assert.deepEqual(found, {
    lines: [
      "plan     model: that of the session that starts it, effort: `high`",
      "code     model: `a\\u0007model`, effort: `low`",
    ],
  });
  assert.deepEqual(asked, [["a/folder", 60_000]]);

  assert.deepEqual(levelsOf({ status: 1, stdout: "", stderr: "'honsha' is not recognized\r\nas a command.\r\n" }), {
    unknown: "`honsha levels` did not run there: 'honsha' is not recognized as a command.",
  });
  assert.deepEqual(levelsOf({ status: 1, stdout: "", stderr: "honsha: no honsha.json at or above a/folder\n" }), {
    unknown: "`honsha levels` failed there: no honsha.json at or above a/folder",
  });
  assert.deepEqual(
    levelsOf({ status: 0, stdout: "plan     model: `a-model`, effort: `high`\nplanned\n", stderr: "" }),
    {
      unknown: "`honsha levels` printed no line of `plan` and of `code` there",
    },
  );
  // A sentence that opens with an activity's name is no line of it: a line is read here as `status` and `upkeep` read one.
  const sentences = "plan     model: `a-model`, effort: `high`\ncode is the same session from there on.\n";
  assert.deepEqual(levelsOf({ status: 0, stdout: sentences, stderr: "" }), {
    unknown: "`honsha levels` printed no line of `plan` and of `code` there",
  });
});

test("the sentence that says why a project's levels were not read is cut at 300 signs, its opening words counted", () => {
  const failed = "`honsha levels` failed there: ";
  const unrun = "`honsha levels` did not run there: ";
  for (const [opening, stderr] of [
    [failed, (why: string) => `honsha: ${why}\n`],
    [unrun, (why: string) => `${why}\n`],
  ] as const) {
    // A sentence of 300 signs is said whole, and one of 301 is cut to 300 and the sign that says so.
    const whole = "x".repeat(300 - opening.length);
    assert.deepEqual(levelsOf({ status: 1, stdout: "", stderr: stderr(whole) }), { unknown: `${opening}${whole}` });
    assert.deepEqual(levelsOf({ status: 1, stdout: "", stderr: stderr(`${whole}y`) }), {
      unknown: `${opening}${whole}…`,
    });
  }
});
