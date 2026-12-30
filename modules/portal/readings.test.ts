// Tests of the last answers: nobody waits for one, how many are read at once, what is read again, and
// what one portal keeps for the next.

import assert from "node:assert/strict";
import fs, { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { join } from "node:path";
import { test } from "node:test";
import { setImmediate as turn } from "node:timers/promises";
import { temporaryFolder } from "../../base/testing.ts";
import type { Which } from "./answer.ts";
import { keptFile, readKept } from "./kept.ts";
import type { Seen, Source } from "./look.ts";
import { type Look, lookWith, Readings } from "./readings.ts";
import { type Standing, type Unknown, unknown } from "./standing.ts";

const CHANGES: Seen["changes"] = { branch: "main", last: [] };
const MINUTE = 60_000;
const OF_STANDING = 15 * MINUTE;
const FAILED = unknown(null, "failed", "it broke");

const standing = (open: number, ...unknowns: Unknown[]): Standing => ({
  vulnerabilities: 0,
  alerts: 0,
  reviews: 0,
  open,
  unknown: unknowns,
  isCodeUnread: false,
});

interface Trial {
  all: Readings;
  begun: string[];
  /** Ends what is being read: the changes with `CHANGES`, and how a project stands with what is given. */
  end: (what?: Standing) => Promise<void>;
}

/** The time of a machine, which several portals may share, and their file. */
function machine(file = keptFile(temporaryFolder())) {
  let now = 1_000_000;
  return {
    file,
    pass: (ms: number): void => {
      now += ms;
    },
    at: (): Date => new Date(now),
    /** Each look waits until the test ends it. */
    portal(): Trial {
      const begun: string[] = [];
      const ending: ((what: Standing) => void)[] = [];
      const look = ((source: Source, folder: string) =>
        new Promise((resolve) => {
          begun.push(`${source} ${folder}`);
          ending.push((what) => resolve((source === "standing" ? what : CHANGES) as never));
        })) as Look;
      const end = async (what = standing(0)): Promise<void> => {
        for (const each of ending.splice(0)) each(what);
        await turn();
      };
      return { all: new Readings(file, look, () => new Date(now)), begun, end };
    },
  };
}

test("an answer is there once it came, with when, and until then it is said to be read", async () => {
  const { portal, pass, at } = machine();
  const { all, begun, end } = portal();
  assert.deepEqual(all.of("changes", "a"), { last: null, failed: null, isReading: false });
  all.read("a", "old");
  assert.deepEqual(begun, ["changes a", "standing a"]);
  assert.deepEqual(all.of("changes", "a"), { last: null, failed: null, isReading: true });
  pass(5000);
  await end();
  assert.deepEqual(all.of("changes", "a"), { last: { at: at(), what: CHANGES }, failed: null, isReading: false });
});

test("what is being read is not asked for twice, nor what is fresh, but where the person asks", async () => {
  const { portal, pass } = machine();
  const { all, begun, end } = portal();
  const beginsNow = (which: Which): string[] => {
    begun.length = 0;
    all.read("a", which);
    return begun;
  };
  all.read("a", "old");
  assert.deepEqual(beginsNow("all"), []);
  await end();
  pass(MINUTE - 1);
  assert.deepEqual(beginsNow("old"), []);
  pass(1);
  assert.deepEqual(beginsNow("unread"), []);
  assert.deepEqual(beginsNow("old"), ["changes a"]);
  await end();
  pass(OF_STANDING - MINUTE - 1);
  assert.deepEqual(beginsNow("old"), ["changes a"]);
  await end();
  pass(1);
  assert.deepEqual(beginsNow("old"), ["standing a"]);
  // The last answer stays while the next is read.
  assert.notEqual(all.of("standing", "a").last, null);
  await end();
  assert.deepEqual(beginsNow("all"), ["changes a", "standing a"]);
});

test("three of each source are read at once, and each that ends lets the next begin", async () => {
  const { all, begun, end } = machine().portal();
  for (const folder of ["a", "b", "c", "d", "e"]) all.read(folder, "old");
  assert.equal(begun.length, 6);
  assert.ok(all.of("standing", "e").isReading);
  await end();
  assert.equal(begun.length, 10);
  await end();
  assert.ok(!all.of("standing", "e").isReading);
});

test("the next portal begins with the last answers and their times, and asks for nothing that is fresh", async () => {
  const { portal, pass, at } = machine();
  const first = portal();
  first.all.takeIn(["a"]);
  first.all.read("a", "old");
  await first.end(standing(3));
  const [read, second] = [at(), portal()];
  pass(OF_STANDING - 1);
  second.all.takeIn(["a"]);
  assert.deepEqual(second.all.of("standing", "a"), {
    last: { at: read, what: standing(3) },
    failed: null,
    isReading: false,
  });
  second.all.read("a", "old");
  assert.deepEqual(second.begun, ["changes a"]);
  pass(1);
  second.all.read("a", "old");
  assert.deepEqual(second.begun, ["changes a", "standing a"]);
  // It is there to be shown while the new one is read.
  assert.deepEqual(second.all.of("standing", "a").last?.what, standing(3));
});

test("an answer of a time that is still to come, as after the clock was set back, is old", async () => {
  const { portal, pass } = machine();
  const { all, begun, end } = portal();
  all.read("a", "old");
  await end();
  pass(-MINUTE);
  all.read("a", "old");
  assert.equal(begun.length, 4);
});

test("a reading that fails leaves the last answer, says so, and is not tried again until it would be old", async () => {
  const { portal, pass, at } = machine();
  const { all, begun, end } = portal();
  all.read("a", "old");
  await end(standing(3));
  const read = at();
  pass(OF_STANDING);
  all.read("a", "old");
  await end(standing(0, FAILED));
  const kept = {
    last: { at: read, what: standing(3) },
    failed: { at: at(), why: FAILED, stays: [] },
    isReading: false,
  };
  assert.deepEqual(all.of("standing", "a"), kept);
  begun.length = 0;
  const next = portal();
  next.all.takeIn(["a"]);
  assert.deepEqual(next.all.of("standing", "a"), kept);
  pass(OF_STANDING - 1);
  for (const each of [all, next.all]) each.read("a", "old");
  assert.deepEqual([...begun, ...next.begun], ["changes a"]);
  await end();
  pass(1);
  all.read("a", "old");
  await end(standing(4));
  assert.deepEqual(all.of("standing", "a"), { last: { at: at(), what: standing(4) }, failed: null, isReading: false });
});

test("a first reading that fails is what there is to show, and the next one takes its place", async () => {
  const { all, end } = machine().portal();
  const takesItsPlace = async (what: Standing): Promise<void> => {
    all.read("a", "all");
    await end(what);
    assert.deepEqual([all.of("standing", "a").last?.what, all.of("standing", "a").failed], [what, null]);
  };
  await takesItsPlace(standing(0, FAILED));
  await takesItsPlace(standing(1, FAILED));
  // Nor does one that knew some of it stay before one that knows less.
  await takesItsPlace(standing(1, unknown("open", "said", "no answer")));
  await takesItsPlace(standing(0, FAILED));
  await takesItsPlace(standing(2));
});

test("two portals at once lose none of each other's answers, and each shows the newer one as it is opened", async () => {
  const { portal, pass } = machine();
  const [one, other] = [portal(), portal()];
  for (const { all } of [one, other]) all.takeIn(["a", "b"]);
  one.all.read("a", "old");
  await one.end(standing(1));
  other.all.read("b", "old");
  await other.end(standing(2));
  pass(1);
  other.all.read("a", "all");
  await other.end(standing(3));
  // It ends after the other's, and writes nothing over it but its own.
  one.all.read("b", "all");
  await one.end(standing(4));
  const next = portal().all;
  for (const all of [one.all, other.all, next]) {
    all.takeIn(["a", "b"]);
    assert.deepEqual(
      [all.of("standing", "a").last?.what, all.of("standing", "b").last?.what],
      [standing(3), standing(4)],
    );
  }
});

test("a reading that fails is held against the last answer of any portal", async () => {
  const { portal, pass } = machine();
  const [one, other] = [portal(), portal()];
  one.all.read("a", "all");
  await one.end(standing(1));
  pass(1);
  other.all.read("a", "all");
  await other.end(standing(2));
  one.all.read("a", "all");
  await one.end(standing(0, FAILED));
  assert.deepEqual(one.all.of("standing", "a").last?.what, standing(2));
});

test("the file forgets a folder that the list no longer has", async () => {
  const { portal, file } = machine();
  const { all, end } = portal();
  for (const folder of ["a", "b"]) all.read(folder, "old");
  await end();
  assert.deepEqual([...readKept(file).keys()], ["a", "b"]);
  portal().all.takeIn(["b", "c"]);
  assert.deepEqual([...readKept(file).keys()], ["b"]);
});

test("where the file cannot be written the answers are shown all the same, and kept once it can", async () => {
  const folder = temporaryFolder();
  const { portal, file } = machine(join(folder, "gone", "kept.json"));
  const { all, end } = portal();
  all.read("a", "old");
  await end(standing(1));
  assert.match(all.notKept ?? "", /ENOENT/);
  assert.deepEqual(all.of("standing", "a").last?.what, standing(1));
  mkdirSync(join(folder, "gone"));
  all.read("b", "old");
  await end(standing(2));
  assert.equal(all.notKept, null);
  assert.deepEqual(
    [...readKept(file).values()].map(({ standing: each }) => each?.last?.what),
    [standing(1), standing(2)],
  );
});

test("an answer that could not be written takes no place of a newer one of another portal once it can", async () => {
  const folder = temporaryFolder();
  const { portal, pass, file } = machine(join(folder, "gone", "kept.json"));
  const [one, other] = [portal(), portal()];
  one.all.read("a", "old");
  await one.end(standing(1));
  mkdirSync(join(folder, "gone"));
  pass(1);
  other.all.read("a", "old");
  await other.end(standing(2));
  one.all.read("b", "old");
  await one.end(standing(3));
  const kept = readKept(file);
  assert.deepEqual(
    [kept.get("a")?.standing?.last?.what, kept.get("b")?.standing?.last?.what],
    [standing(2), standing(3)],
  );
});

test("a file that went while a portal was open is written whole again", async () => {
  const { portal, file } = machine();
  const { all, end } = portal();
  all.read("a", "old");
  await end();
  rmSync(file);
  all.read("b", "old");
  await end();
  assert.deepEqual([...readKept(file).keys()], ["a", "b"]);
});

test("a project that left the list while it was being read is not put back in the file", async () => {
  const { portal, file } = machine();
  const { all, end } = portal();
  all.takeIn(["a", "b"]);
  for (const folder of ["a", "b"]) all.read(folder, "old");
  all.takeIn(["b"]);
  await end();
  assert.deepEqual([...readKept(file).keys()], ["b"]);
});

test("a project that a portal opened since took off the list is not put back by one that still reads", async () => {
  const { portal, pass, file } = machine();
  const one = portal();
  one.all.takeIn(["a", "b", "c"]);
  for (const folder of ["a", "b"]) one.all.read(folder, "old");
  await one.end();
  pass(OF_STANDING);
  // One is being read as it leaves the list, and the other is there from before.
  for (const folder of ["b", "c"]) one.all.read(folder, "old");
  portal().all.takeIn(["c"]);
  await one.end();
  assert.deepEqual([...readKept(file).keys()], ["c"]);
  // It comes back with the list.
  one.all.takeIn(["a", "c"]);
  one.all.read("c", "all");
  await one.end();
  assert.deepEqual([...readKept(file).keys()], ["c", "a"]);
});

test("a file that is refused for good is tried for a while once, and then a single time at each reading", async (context) => {
  const { portal, file } = machine();
  mkdirSync(join(file, "a-folder"), { recursive: true });
  const { renameSync } = fs;
  let tries = 0;
  context.mock.method(fs, "renameSync", (from: string, to: string) => {
    tries += 1;
    if (to === file) throw Object.assign(new Error("EPERM"), { code: "EPERM" });
    renameSync(from, to);
  });
  syncBuiltinESMExports();
  context.after(() => {
    context.mock.restoreAll();
    syncBuiltinESMExports();
  });
  const { all, end } = portal();
  all.read("a", "old");
  // The marks of the two readings that begin: all the tries of the first, and one of the second.
  assert.equal(tries, 21 + 1);
  await end();
  assert.equal(tries, 21 + 3);
  assert.match(all.notKept ?? "", /EPERM/);
});

test("a last answer that stays says also how many vulnerabilities the reading that failed found", async () => {
  const { portal, pass, at } = machine();
  const { all, end } = portal();
  all.read("a", "all");
  await end(standing(0));
  const read = at();
  pass(1);
  all.read("a", "all");
  await end({ ...standing(0, FAILED), vulnerabilities: 1 });
  const { last, failed } = all.of("standing", "a");
  assert.deepEqual([last, failed?.why], [{ at: read, what: { ...standing(0), vulnerabilities: 1 } }, FAILED]);
  // It stays until a reading knows as much as the last answer did.
  all.read("a", "all");
  await end(standing(0, FAILED));
  assert.deepEqual(all.of("standing", "a").last, last);
  all.read("a", "all");
  await end(standing(0));
  assert.deepEqual(all.of("standing", "a").last?.what, standing(0));
});

test("what one portal is reading another does not ask for: it waits, and has the answer of the first", async (context) => {
  const { portal, pass } = machine();
  const [one, other] = [portal(), portal()];
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const later = async (): Promise<void> => {
    context.mock.timers.tick(500);
    await turn();
  };
  for (const { all } of [one, other]) {
    all.takeIn(["a"]);
    all.read("a", "old");
  }
  assert.deepEqual([one.begun, other.begun], [["changes a", "standing a"], []]);
  assert.ok(other.all.of("standing", "a").isReading);
  await later();
  assert.deepEqual(other.begun, []);
  pass(1);
  await one.end(standing(3));
  await later();
  assert.deepEqual(other.begun, []);
  assert.equal(other.all.endedCount, 2);
  const { last, isReading } = other.all.of("standing", "a");
  assert.deepEqual([last?.what, isReading], [standing(3), false]);
});

test("a reading of a portal that is gone is waited for no longer than one may take, and `all` waits for none", async (context) => {
  const { portal, pass } = machine();
  const [gone, other, asking] = [portal(), portal(), portal()];
  context.mock.timers.enable({ apis: ["setTimeout"] });
  gone.all.read("a", "old");
  asking.all.read("a", "all");
  assert.equal(asking.begun.length, 2);
  other.all.read("a", "old");
  pass(199_999);
  context.mock.timers.tick(500);
  await turn();
  assert.deepEqual(other.begun, []);
  pass(1);
  context.mock.timers.tick(500);
  await turn();
  assert.equal(other.begun.length, 2);
});

test("a portal that writes leaves what another one is reading marked as it is", async (context) => {
  const { portal, pass, file } = machine();
  const [one, other] = [portal(), portal()];
  context.mock.timers.enable({ apis: ["setTimeout"] });
  one.all.read("a", "old");
  await one.end();
  pass(OF_STANDING);
  one.all.read("a", "old");
  other.all.takeIn(["a", "b"]);
  for (const folder of ["a", "b"]) other.all.read(folder, "old");
  assert.deepEqual(other.begun, ["changes b", "standing b"]);
  pass(1);
  await other.end();
  assert.notEqual(readKept(file).get("a")?.standing?.begun ?? null, null);
  context.mock.timers.tick(500);
  await turn();
  assert.deepEqual(other.begun, ["changes b", "standing b"]);
});

test("where the person asks for all, what was waiting for another portal or for its turn is read whatever its age", async (context) => {
  const { portal, pass } = machine();
  const [gone, one] = [portal(), portal()];
  context.mock.timers.enable({ apis: ["setTimeout"] });
  gone.all.read("a", "old");
  one.all.read("a", "old");
  one.all.read("a", "all");
  context.mock.timers.tick(500);
  await turn();
  assert.deepEqual(one.begun, ["changes a", "standing a"]);
  // What is being read is what the person asks for: none of it is left for later.
  one.all.read("a", "all");
  pass(1);
  await one.end();
  pass(OF_STANDING);
  const next = portal();
  next.all.read("a", "old");
  one.all.read("a", "old");
  assert.deepEqual([next.begun.length, one.begun.length], [2, 2]);
});

test("a portal that could not write does so as it is loaded again, and says until then that it did not", async () => {
  const folder = temporaryFolder();
  const { portal, file } = machine(join(folder, "gone", "kept.json"));
  const { all, end } = portal();
  all.takeIn(["a"]);
  all.read("a", "old");
  await end(standing(1));
  all.takeIn(["a"]);
  assert.match(all.notKept ?? "", /ENOENT/);
  mkdirSync(join(folder, "gone"));
  all.takeIn(["a"]);
  assert.equal(all.notKept, null);
  assert.deepEqual(readKept(file).get("a")?.standing?.last?.what, standing(1));
});

test("what another portal read while this one waited for its turn is not asked for again", async () => {
  const { portal, pass } = machine();
  const [one, other] = [portal(), portal()];
  for (const folder of ["a", "b", "c", "d"]) one.all.read(folder, "old");
  assert.ok(!one.begun.includes("standing d"));
  other.all.read("d", "old");
  pass(1);
  await other.end(standing(4));
  await one.end();
  assert.ok(!one.begun.includes("standing d"));
  assert.deepEqual(one.all.of("standing", "d").last?.what, standing(4));
});

test("whoever waits for the next answer hears as a reading ends, and at once where one ended before or none is left", async (context) => {
  const { all, end } = machine().portal();
  await all.next(0);
  all.read("a", "old");
  context.mock.timers.enable({ apis: ["setTimeout"] });
  let heard = 0;
  const waits = (seen: number): void => void all.next(seen).then(() => (heard += 1));
  waits(0);
  await turn();
  assert.equal(heard, 0);
  await end();
  assert.equal(all.endedCount, 2);
  await turn();
  assert.equal(heard, 0, "those that end together are waited for");
  context.mock.timers.tick(250);
  await turn();
  assert.equal(heard, 1);
  all.read("a", "all");
  waits(0);
  await turn();
  assert.equal(heard, 2);
  // It comes back by itself too, before a browser would give up.
  waits(2);
  context.mock.timers.tick(25_000);
  await turn();
  context.mock.timers.tick(250);
  await turn();
  assert.equal(heard, 3);
});

test("a program that fails, or that is not there, is an answer that is not known, with why", async () => {
  const script = join(temporaryFolder(), "fails.mjs");
  writeFileSync(script, 'console.error("honsha: it broke"); process.exit(1);\n');
  const broke = await lookWith([process.execPath, script])("standing", "a");
  assert.deepEqual(broke.unknown, [FAILED]);
  writeFileSync(script, "setInterval(() => {}, 1000);\n");
  const late = await lookWith([process.execPath, script], 300)("standing", "a");
  assert.equal(late.unknown[0]?.said, "it was stopped, since it had not ended in 0.3 seconds");
  const none = await lookWith([join(temporaryFolder(), "no-such-program")])("changes", "a");
  assert.ok("unknown" in none && none.unknown.why === "failed" && none.unknown.said?.includes("ENOENT"));
});
