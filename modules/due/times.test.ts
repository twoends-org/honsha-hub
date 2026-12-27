// Tests of how long the checks, the reviews and the publications took, and the list itself.

import assert from "node:assert/strict";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { temporaryFolder } from "../../base/testing.ts";
import { listTook, timesIn } from "./times.ts";

const NOW = new Date("2026-12-26T12:00:00Z");

/** A line of `honsha times`, of a run that ended so many days before now and took so many seconds. */
const time = (what: string, days: number, seconds: number, more: Record<string, unknown> = {}): string =>
  JSON.stringify({
    at: new Date(NOW.getTime() - days * 86_400_000).toISOString(),
    platform: "linux x64",
    what,
    took: seconds * 1000,
    ...more,
  });
const checks = (days: number, seconds: number, more: Record<string, unknown> = {}): string =>
  time("checks", days, seconds, { key: "verify", commands: ["pnpm check"], passed: true, reused: false, ...more });
const round = (days: number, change: string, number: number, high = 0, passed = high === 0): string =>
  time("review", days, 100, {
    change,
    round: number,
    passed,
    findings: { critical: 0, high, medium: 0, low: 0 },
  });
const publish = (days: number): string => time("publish", days, 9, { change: "main-1", rounds: 2 });
const linesOf = (...printed: string[]): string[] | undefined => timesIn(printed, NOW)?.lines;

/** What is said where no run of a kind that can be read is kept. */
const NONE = ["the checks", "the reviewers of a round", "a publication"].map(
  (kind) => `${kind}: no run that can be read is kept there`,
);

test("a time is the one in the middle of its runs, in the last seven days and before, and says how many they are", () => {
  const week = [68, 300, 61, 70].map((seconds) => checks(1, seconds));
  const before = [241, 239, 250].map((seconds) => checks(20, seconds));
  assert.deepEqual(linesOf(...before, ...week), [
    "the checks `verify`, on linux x64: 1m 8s (4 runs), before 4m 1s (3 runs); found nothing 4 of 4, before 3 of 3; they are `pnpm check`",
  ]);
  // The seventh day is of the last week, and what came before it is not.
  assert.deepEqual(linesOf(...[8, 7.01, 7.01, 7, 7, 0].map(publish)), [
    "a publication, on linux x64: 9s (3 runs), before 9s (3 runs)",
  ]);
});

test("a time with fewer than three runs behind it is not known, and says how many there are", () => {
  assert.deepEqual(linesOf(checks(1, 60), checks(2, 60)), [
    "the checks `verify`, on linux x64: not known (2 runs), before not known (0 runs); found nothing 2 of 2, before 0 of 0; they are `pnpm check`",
  ]);
});

test("a run is held against those of the same key, commands and system alone", () => {
  const others = [{ key: "verifyAtEnd" }, { commands: ["pnpm check", "pnpm test"] }, { platform: "win32 x64" }];
  const lines = linesOf(checks(1, 10), ...others.map((more) => checks(1, 10, more))) ?? [];
  assert.equal(lines.length, 4);
  assert.ok(
    lines.every((each) => each.includes(": not known (1 run), ")),
    lines.join("\n"),
  );
  assert.ok(lines[2]?.endsWith("; they are `pnpm check`, `pnpm test`"));
  assert.ok(lines[3]?.startsWith("the checks `verify`, on win32 x64: "));
});

test("what was reused is no run, and one that failed gives no time and is counted as one that found something", () => {
  const runs = [checks(1, 60), checks(1, 61), checks(1, 62)];
  assert.deepEqual(linesOf(...runs, checks(1, 1, { passed: false }), checks(1, 500, { reused: true })), [
    "the checks `verify`, on linux x64: 1m 1s (3 runs), before not known (0 runs); found nothing 3 of 4, before 0 of 0; they are `pnpm check`",
  ]);
  assert.deepEqual(timesIn([checks(1, 1, { reused: true })], NOW), {
    lines: [],
    unknown: NONE,
  });
});

test("the rounds of each change are those of its last one, and each round says how often it found nothing", () => {
  const before = ["a", "b", "c"].flatMap((change) => [round(20, change, 1, 1), round(19, change, 2)]);
  // The one that began before the last week and ended in it is of the last week.
  const printed = [...before, round(8, "d", 1, 1), round(2, "d", 3), round(2, "d", 2, 1), round(1, "e", 1)];
  assert.deepEqual(linesOf(...printed), [
    "the reviewers of a round, on linux x64: 1m 40s (3 runs), before 1m 40s (7 runs)",
    "the rounds that each change took: 3, 1 (2 changes), before 2 in the middle (3 changes)",
    "round 1 of a change: found nothing 1 of 1, before 0 of 4",
    "round 2 of a change: found nothing 0 of 1, before 3 of 3",
    "round 3 of a change: found nothing 1 of 1, before 0 of 0",
  ]);
});

test("a round that sent the change back with no finding is none that found nothing", () => {
  const lines = linesOf(round(1, "a", 1, 0, false), round(1, "b", 1)) ?? [];
  assert.deepEqual(lines.slice(1), [
    "the rounds that each change took: 1, 1 (2 changes), before not known (0 changes)",
    "round 1 of a change: found nothing 1 of 2, before 0 of 0",
  ]);
});

test("what is kept of nothing, or cannot be read, is not known and never nothing", () => {
  assert.deepEqual(timesIn([""], NOW), { lines: [], unknown: NONE });
  assert.deepEqual(timesIn([publish(1)], NOW)?.unknown, NONE.slice(0, 2));
  assert.equal(timesIn(["ok       all is well"], NOW), null);
  const found = timesIn(
    [
      checks(1, 60),
      // A time of what is not known here is passed over.
      time("assessment", 1, 60),
      time("checks", 1, 60),
      checks(1, -1),
      checks(1, 60, { at: "yesterday" }),
      checks(1, 60, { platform: null }),
      checks(1, 60, { commands: [1] }),
      time("review", 1, 60),
      "[]",
      '{"what":"unread","lines":3}',
    ],
    NOW,
  );
  assert.equal(found?.lines.length, 1);
  assert.deepEqual(found?.unknown, ["10 lines of what is kept there cannot be read", ...NONE.slice(1)]);
});

test("a list says how long it took beside those before it of as many folders, and a year of them is kept", () => {
  const home = temporaryFolder();
  const file = join(home, ".honsha-hub-times.json");
  const list = (took: number, folders = 4): string[] =>
    listTook(home, { at: NOW.toISOString(), took: took * 1000, folders }).lines;
  const one = "this one took 50s, and those before it that looked at 4 folders too";
  assert.deepEqual(list(50), [`${one} not known (0 runs)`]);
  for (const took of [40, 45]) list(took);
  list(300, 1);
  assert.deepEqual(list(50), [`${one} 45s (3 runs)`]);
  for (let count = 0; count < 60; count += 1) list(40);
  assert.equal((JSON.parse(readFileSync(file, "utf8")) as unknown[]).length, 52);
  // One that cannot be kept is said all the same.
  rmSync(file);
  mkdirSync(file);
  const { lines, unknown } = listTook(home, { at: NOW.toISOString(), took: 50_000, folders: 4 });
  assert.deepEqual(lines, [`${one} not known (0 runs)`]);
  assert.match(unknown[0] ?? "", /^how long the next ones take beside it, since it could not be kept: /);
  rmSync(file, { recursive: true });
  // What a hand spoilt counts as no list, and stops nothing.
  for (const spoilt of ["{", "{}", '[1, {"took": 1}]']) {
    writeFileSync(file, spoilt);
    assert.deepEqual(list(50), [`${one} not known (0 runs)`]);
  }
});
