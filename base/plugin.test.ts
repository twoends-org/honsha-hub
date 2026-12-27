// Tests of how a run of the plugin Honsha is told to have ended well or not. How it is run is tested in
// `limited.windows.test.ts`, and what is read of what it says in the tests of `status`, `cross-review` and `due`.

import assert from "node:assert/strict";
import { test } from "node:test";
import { judged, objectFrom, OLDER, pluginJob, type Ran, runTogether } from "./plugin.ts";

test("a run of the plugin is judged once for every command: it did not run, it failed, or it printed something", () => {
  assert.deepEqual(judged("times", { status: 0, stdout: "{}\n", stderr: "" }), { printed: "{}\n" });
  // What ran was not the plugin: the shell says why, over more lines than one.
  assert.deepEqual(
    judged("upkeep", { status: 1, stdout: "", stderr: "'honsha' is not recognized\r\nas a command.\r\n" }),
    { ran: false, why: "`honsha upkeep` did not run there: 'honsha' is not recognized as a command." },
  );
  assert.deepEqual(judged("levels", { status: null, stdout: "", stderr: "" }), {
    ran: false,
    why: "`honsha levels` did not run there: nothing said why",
  });
  // The plugin ran and failed: its own words say why.
  assert.deepEqual(judged("doctor", { status: 1, stdout: "", stderr: "a warning\nhonsha: it\n broke\n" }), {
    ran: true,
    why: "`honsha doctor` failed there: it broke",
  });
  assert.deepEqual(judged("doctor", { status: 2, stdout: "something\n", stderr: "" }), {
    ran: true,
    why: "`honsha doctor` failed there: it said nothing of why",
  });
});

const refused = (stderr: string): Ran => ({ status: 1, stdout: "", stderr: `honsha: ${stderr}\n` });

test("a Honsha that lacks a command, or the option by which it is asked, is said to be older, and any other failure is not", () => {
  for (const lacking of [
    '"times" is not a command.\nUsage:',
    '"levels --json" is not a command.\nUsage:',
    "Unknown option '--json'. To specify a positional argument starting with a '-', place it at the end",
    '`honsha doctor` takes nothing after it, and has no option: "--read-only"',
    "upkeep takes `all`, or nothing",
  ])
    assert.deepEqual(judged("doctor", refused(lacking)), { ran: true, why: OLDER }, lacking);
  assert.match(
    JSON.stringify(judged("doctor", refused('the profile holds "Unknown option": it is no key'))),
    /failed there/,
  );
});

const words = (command: Parameters<typeof pluginJob>[0]): string => pluginJob(command, "a", 1).words;

test("a command is asked for its object, and `times` for its lines", () => {
  assert.deepEqual(
    [words("doctor --read-only"), words("upkeep"), words("times"), words("lesson share .")],
    ["honsha doctor --read-only --json", "honsha upkeep --json", "honsha times", "honsha lesson share ."],
  );
});

test("an object is read where the command printed one, and anything else is in a form that is not known", () => {
  assert.deepEqual(objectFrom("levels", { status: 0, stdout: '{"root": "a"}\n', stderr: "" }), { held: { root: "a" } });
  const why = "`honsha levels` printed what honsha-hub does not know how to read: the two are not of one time";
  for (const stdout of ["", "All is well.\n", "[]\n", "3\n"])
    assert.deepEqual(objectFrom("levels", { status: 0, stdout, stderr: "" }), { ran: true, why }, stdout);
});

test("no job is run where there is none", () => {
  assert.deepEqual(runTogether([]), []);
});
