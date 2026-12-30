// Tests of the last answers: nobody waits for one, how many are read at once, and what is read again.

import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { setImmediate as turn } from "node:timers/promises";
import { temporaryFolder } from "../../base/testing.ts";
import type { Seen, Source } from "./look.ts";
import { type Look, lookWith, Readings } from "./readings.ts";

const CHANGES: Seen["changes"] = { branch: "main", last: [] };

/** Each look waits until the test ends it. */
function readings(): { all: Readings; begun: string[]; end: () => Promise<void>; pass: (ms: number) => void } {
  const begun: string[] = [];
  const ending: (() => void)[] = [];
  let now = 0;
  const look = ((source: Source, folder: string) =>
    new Promise((resolve) => {
      begun.push(`${source} ${folder}`);
      ending.push(() => resolve(CHANGES as never));
    })) as Look;
  return {
    all: new Readings(look, () => new Date(now)),
    begun,
    end: async () => {
      for (const each of ending.splice(0)) each();
      await turn();
    },
    pass: (ms) => {
      now += ms;
    },
  };
}

test("an answer is there once it came, with when, and until then it is said to be read", async () => {
  const { all, begun, end, pass } = readings();
  assert.deepEqual(all.of("changes", "a"), { last: null, isReading: false });
  all.read("a", "old");
  assert.deepEqual(begun, ["changes a", "standing a"]);
  assert.deepEqual(all.of("changes", "a"), { last: null, isReading: true });
  pass(5000);
  await end();
  assert.deepEqual(all.of("changes", "a"), { last: { at: new Date(5000), what: CHANGES }, isReading: false });
});

test("what is being read is not asked for twice, nor what is a minute old at most, but where the person asks", async () => {
  const { all, begun, end, pass } = readings();
  all.read("a", "old");
  all.read("a", "all");
  assert.equal(begun.length, 2);
  await end();
  pass(59_999);
  all.read("a", "old");
  assert.equal(begun.length, 2);
  pass(1);
  all.read("a", "unread");
  assert.equal(begun.length, 2);
  all.read("a", "old");
  assert.equal(begun.length, 4);
  // The last answer stays while the next is read.
  assert.notEqual(all.of("standing", "a").last, null);
  await end();
  all.read("a", "all");
  assert.equal(begun.length, 6);
});

test("three of each source are read at once, and each that ends lets the next begin", async () => {
  const { all, begun, end } = readings();
  for (const folder of ["a", "b", "c", "d", "e"]) all.read(folder, "old");
  assert.equal(begun.length, 6);
  assert.ok(all.of("standing", "e").isReading);
  await end();
  assert.equal(begun.length, 10);
  await end();
  assert.ok(!all.of("standing", "e").isReading);
});

test("a program that fails, or that is not there, is an answer that is not known, with why", async () => {
  const script = join(temporaryFolder(), "fails.mjs");
  writeFileSync(script, 'console.error("honsha: it broke"); process.exit(1);\n');
  const { unknown } = await lookWith([process.execPath, script])("standing", "a");
  assert.deepEqual(unknown, [{ of: null, why: "failed", said: "it broke" }]);
  writeFileSync(script, "setInterval(() => {}, 1000);\n");
  const late = await lookWith([process.execPath, script], 300)("standing", "a");
  assert.equal(late.unknown[0]?.said, "it was stopped, since it had not ended in 0.3 seconds");
  const none = await lookWith([join(temporaryFolder(), "no-such-program")])("changes", "a");
  assert.ok("unknown" in none && none.unknown.why === "failed" && none.unknown.said?.includes("ENOENT"));
});
