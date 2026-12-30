// Tests of the file of the last answers: that it gives back what was put in it, for the user alone, and that what a hand or
// another version left there stops nothing.

import assert from "node:assert/strict";
import fs, { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { temporaryFolder } from "../../base/testing.ts";
import { type Kept, keptFile, ONCE, readKept, writeKept } from "./kept.ts";
import { unknown } from "./standing.ts";

const KEPT: Kept = new Map([
  [
    "C:/shop",
    {
      standing: {
        last: {
          at: new Date(1000),
          what: {
            vulnerabilities: 1,
            alerts: 0,
            reviews: 2,
            open: 3,
            notes: 4,
            unknown: [unknown("open", "said", "no answer")],
            isCodeUnread: true,
          },
        },
        failed: {
          at: new Date(2000),
          why: unknown(null, "failed", "it broke"),
          stays: [unknown("open", "said", "off", false)],
        },
        begun: null,
      },
      settings: {
        last: { at: new Date(6000), what: { open: 1, unknown: [unknown("open", "said", "no answer")] } },
        failed: null,
        begun: null,
      },
      changes: {
        last: {
          at: new Date(3000),
          what: { branch: "origin/main", last: [{ at: "2026-12-30T12:00:00Z", title: "Sell" }] },
        },
        failed: null,
        begun: new Date(4000),
      },
    },
  ],
  ["C:/new", { standing: { last: null, failed: null, begun: new Date(5000) } }],
  [
    "/a/__proto__",
    { changes: { last: { at: new Date(1), what: { unknown: unknown(null, "failed") } }, failed: null, begun: null } },
  ],
]);

const fileIn = (): string => keptFile(temporaryFolder());

test("what is written is read back, and the file is the user's alone, with none beside it", () => {
  const home = temporaryFolder();
  const file = keptFile(home);
  writeKept(file, KEPT);
  writeKept(file, KEPT);
  assert.deepEqual(readKept(file), KEPT);
  assert.deepEqual(readdirSync(home), [".honsha-hub-portal.json"]);
});

test("no other user of the machine can read the file", { skip: process.platform === "win32" }, () => {
  const file = fileIn();
  writeKept(file, KEPT);
  assert.equal(statSync(file).mode & 0o777, 0o600);
});

test("a file that is not there, that is no JSON or that is a list holds nothing", () => {
  const file = fileIn();
  assert.deepEqual(readKept(file), new Map());
  for (const text of ["", "broken", "[]", "null", "7"]) {
    writeFileSync(file, text);
    assert.deepEqual(readKept(file), new Map());
  }
});

test("a source that is lacking, or not known here, or in another form, leaves the others as they are", () => {
  const file = fileIn();
  writeKept(file, KEPT);
  const held = JSON.parse(readFileSync(file, "utf8"));
  held["C:/shop"].another = { last: { at: "2026-12-30T12:00:00Z", what: {} }, failed: null, begun: null };
  const { changes, settings } = KEPT.get("C:/shop") ?? {};
  const { standing } = held["C:/shop"];
  const wrong = [
    undefined,
    7,
    {},
    { ...standing, last: undefined },
    { ...standing, begun: undefined },
    { ...standing, begun: "yesterday" },
    { ...standing, failed: { ...standing.failed, why: { ...standing.failed.why, passes: undefined } } },
    { ...standing, failed: { ...standing.failed, stays: undefined } },
    { ...standing, last: { ...standing.last, at: "yesterday" } },
    { ...standing, last: { ...standing.last, what: { ...standing.last.what, open: "3" } } },
    { ...standing, last: { ...standing.last, what: { ...standing.last.what, open: -1 } } },
    // An earlier version kept no such number, and counted the notes among the open points.
    { ...standing, last: { ...standing.last, what: { ...standing.last.what, notes: undefined } } },
    {
      ...standing,
      last: { ...standing.last, what: { ...standing.last.what, unknown: [{ of: "all", why: "failed" }] } },
    },
    { ...standing, last: { ...standing.last, what: { ...standing.last.what, unknown: undefined } } },
    { ...standing, failed: { ...standing.failed, why: { ...standing.failed.why, why: "toString" } } },
    { ...standing, failed: undefined },
  ];
  for (const each of wrong) {
    held["C:/shop"].standing = each;
    writeFileSync(file, JSON.stringify(held));
    assert.deepEqual(readKept(file).get("C:/shop"), { changes, settings }, JSON.stringify(each));
  }
});

test("settings in another form are none, and a file with none gives the other two sources", () => {
  const file = fileIn();
  writeKept(file, KEPT);
  const held = JSON.parse(readFileSync(file, "utf8"));
  const { changes, standing } = KEPT.get("C:/shop") ?? {};
  const { settings } = held["C:/shop"];
  for (const what of [undefined, {}, { open: "1", unknown: [] }, { open: 1 }, { open: 1, unknown: [{ of: "open" }] }]) {
    held["C:/shop"].settings = { ...settings, last: { ...settings.last, what } };
    writeFileSync(file, JSON.stringify(held));
    assert.deepEqual(readKept(file).get("C:/shop"), { changes, standing }, JSON.stringify(what));
  }
  delete held["C:/shop"].settings;
  writeFileSync(file, JSON.stringify(held));
  assert.deepEqual(readKept(file).get("C:/shop"), { changes, standing });
});

test("the words that the version before kept of what is not known of the vulnerabilities are not read back", () => {
  const file = fileIn();
  writeKept(file, KEPT);
  const held = JSON.parse(readFileSync(file, "utf8"));
  const before = { of: "security", why: "said", said: "SECRET", passes: true };
  const { standing } = held["C:/shop"];
  standing.last.what.unknown = [before];
  Object.assign(standing.failed, { why: before, stays: [{ ...before, passes: false }] });
  writeFileSync(file, JSON.stringify(held));
  const read = readKept(file);
  const { last, failed } = read.get("C:/shop")?.standing ?? {};
  const now = { of: "security", why: "unshown", said: null, passes: true };
  assert.deepEqual([last?.what.unknown, failed?.why, failed?.stays], [[now], now, [{ ...now, passes: false }]]);
  writeKept(file, read);
  assert.doesNotMatch(readFileSync(file, "utf8"), /SECRET/);
});

test("changes in another form are none", () => {
  const file = fileIn();
  for (const what of [{}, { branch: 1, last: [] }, { branch: null, last: [{ at: "a day" }] }, { branch: null }]) {
    writeFileSync(
      file,
      JSON.stringify({ a: { changes: { last: { at: "2026-12-30T12:00:00Z", what }, failed: null, begun: null } } }),
    );
    assert.deepEqual(readKept(file), new Map([["a", {}]]), JSON.stringify(what));
  }
});

/** Has the system refuse so many times to replace the file, and to read it, as Windows does while another program is at it. */
function refusing(context: TestContext, times: number): void {
  for (const name of ["renameSync", "readFileSync"] as const) {
    const real = fs[name] as (...given: unknown[]) => unknown;
    let left = times;
    context.mock.method(fs, name, (...given: unknown[]) => {
      left -= 1;
      if (left >= 0) throw Object.assign(new Error("EPERM"), { code: "EPERM" });
      return real(...given);
    });
  }
  syncBuiltinESMExports();
  context.after(() => {
    context.mock.restoreAll();
    syncBuiltinESMExports();
  });
}

test("a file that another portal has for a moment is written and read once that is over", (context) => {
  const file = fileIn();
  refusing(context, 3);
  writeKept(file, KEPT);
  assert.deepEqual(readKept(file), KEPT);
});

test("whoever asks for one try waits for nobody", (context) => {
  const file = fileIn();
  writeKept(file, KEPT);
  refusing(context, 1);
  assert.throws(() => writeKept(file, KEPT, ONCE), /EPERM/);
  assert.deepEqual(readKept(file, ONCE), new Map());
});

test("a file that cannot be written is an error, and leaves nothing beside it", () => {
  const home = temporaryFolder();
  const file = keptFile(home);
  mkdirSync(join(file, "a-folder"), { recursive: true });
  assert.throws(() => writeKept(file, KEPT));
  assert.deepEqual(readdirSync(home), [".honsha-hub-portal.json"]);
});
