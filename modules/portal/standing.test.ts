// Tests of how a project stands by what Honsha says: what is counted, what is not known, and that no words of a weak point
// go further.

import assert from "node:assert/strict";
import { test } from "node:test";
import { OLDER } from "../../base/plugin.ts";
import { type Item, reportOf, type Said } from "../../base/report.ts";
import {
  failureOf,
  type Settings,
  settingsOf,
  type Standing,
  standingOf,
  unknown,
  wholeOf,
  withFound,
} from "./standing.ts";

const SCANNED: Item = { word: "ok", text: "none", about: "scan" };
const CODE: Item = { word: "ok", text: "none", about: "code", stands: false, scanned: true };
const HOLE: Item = {
  word: "hole",
  text: "SECRET of a package",
  about: "hole",
  package: "SECRET",
  vulnerability: "SECRET-1",
  severity: "high",
};
const plain = (word: string, text = `SECRET ${word}`): Item => ({ word, text, about: null });
const review = (name: string, word = "ok", text = `SECRET ${name}`): Item => ({ word, text, about: "review", name });
const point = (word: string, title: string, asked?: boolean): Item => ({
  word,
  text: `${title}: ${asked === false ? "it was not asked" : "why"}`,
  about: "standard",
  title,
  ...(asked === undefined ? {} : { asked }),
});
/** Of a kind that is not known here. */
const readers = (word: string, asked?: boolean): Item => ({
  word,
  text: asked === false ? "it was not asked" : "who can read it",
  about: null,
  ...(asked === undefined ? {} : { asked }),
});
const UNSHOWN = { of: "security", why: "unshown", said: null, passes: true };
const REVIEWS = ["security", "quality", "upkeep"].map((name) => review(name));

const project = (...items: Item[]): Said => ({ project: items, machine: [] });
const standing = (upkeep: Item[], doctor: Item[] = REVIEWS): Standing =>
  standingOf(project(...upkeep), project(...doctor));

const WELL: Standing = {
  vulnerabilities: 0,
  alerts: 0,
  reviews: 0,
  open: 0,
  notes: 0,
  unknown: [],
  isCodeUnread: false,
};

test("a project in which nothing is to do is well, whatever it turned off or could have by the standard", () => {
  const proposed: Item = { word: "missing", text: "a point", about: "standard", title: "a point" };
  assert.deepEqual(standing([SCANNED, CODE, plain("ok"), plain("off")], [...REVIEWS, plain("ok"), proposed]), WELL);
});

test("vulnerabilities, alerts, reviews and open points are counted, and none of their words is given", () => {
  const alert: Item = { word: "finding", text: "SECRET", about: "alert", number: "7", severity: "high" };
  const gone: Item = { word: "hole", text: "SECRET", about: "gone" };
  const lesson: Item = { word: "lesson", text: "a", about: "lesson", topic: "git", lesson: "a" };
  const found = standing(
    [HOLE, HOLE, alert, gone, lesson, plain("open"), plain("wrong"), plain("left")],
    [review("security", "old"), review("quality", "missing"), review("upkeep"), plain("wrong"), plain("missing")],
  );
  assert.deepEqual(found, { ...WELL, vulnerabilities: 2, alerts: 1, reviews: 2, open: 5, notes: 1 });
  assert.doesNotMatch(JSON.stringify(found), /SECRET/);
});

test("what waits for the next review of the upkeep is counted as notes, and as nothing that asks for something now", () => {
  const notes = ["left", "finding", "held", "old", "double"].map((word) => plain(word));
  assert.deepEqual(standing([SCANNED, CODE, ...notes, ...notes]), { ...WELL, notes: 10 });
  assert.doesNotMatch(JSON.stringify(standing(notes)), /SECRET/);
});

test("a line of the doctor is an open point also where its word is one of a note", () => {
  const found = standing([SCANNED, CODE], [...REVIEWS, plain("old"), plain("left"), plain("finding")]);
  assert.deepEqual(found, { ...WELL, open: 3 });
});

test("a line of a word that is not known here, or about something that is not, is an open point", () => {
  const about = { word: "finding", text: "SECRET", about: "a kind to come" };
  const lines = [SCANNED, CODE, { ...about, word: "left" }, about, { ...about, about: undefined }, plain("a word")];
  const stdout = JSON.stringify({ root: "/shop", looked: null, project: lines, machine: [] });
  const upkeep = reportOf("upkeep", "/shop", { status: 0, stdout, stderr: "" });
  assert.deepEqual(standingOf(upkeep, { project: REVIEWS, machine: [] }), { ...WELL, open: 3, notes: 1 });
});

test("where a scan or the host did not answer, the vulnerabilities are not known, in no words of Honsha's", () => {
  const host: Item = { word: "unknown", text: "SECRET", about: "host", stands: false };
  const scan: Item = { word: "hole", text: "SECRET", about: "scan" };
  const code: Item = { word: "unknown", text: "SECRET", about: "code", stands: false, scanned: false };
  const stays = { ...UNSHOWN, passes: false };
  assert.deepEqual(standing([SCANNED, CODE, host]).unknown, [UNSHOWN]);
  assert.deepEqual(standing([SCANNED, CODE, { ...host, stands: true }]).unknown, [stays]);
  assert.deepEqual(standing([SCANNED, code]).unknown, [UNSHOWN]);
  assert.deepEqual(standing([SCANNED, { ...code, stands: true }]).unknown, [stays]);
  assert.deepEqual(standing([CODE, scan]), { ...WELL, unknown: [UNSHOWN] });
  // One that stays so until somebody acts is not lost in one that may pass.
  assert.deepEqual(standing([SCANNED, code, { ...host, stands: true }]).unknown, [UNSHOWN, stays]);
});

test("a line that the doctor did not ask the host for is neither counted nor said to be not known", () => {
  const unasked = [point("unknown", "a squash", false), readers("unknown", false), point("off", "a rule", false)];
  assert.deepEqual(standing([SCANNED, CODE], [...REVIEWS, ...unasked]), WELL);
  assert.equal(standing([SCANNED, CODE], [...REVIEWS, readers("unknown")]).unknown.length, 1);
});

const settings = (whole: Item[], without: Item[]): Settings => settingsOf(project(...whole), project(...without));

test("the settings are the lines that the doctor leaves unasked without the host, by what it says with it", () => {
  // What the two say alike is of the project itself.
  const alike = [review("quality"), plain("wrong"), plain("unknown"), point("unknown", "a README")];
  const without = [
    ...alike,
    point("unknown", "a squash", false),
    point("unknown", "a rule", false),
    readers("unknown", false),
  ];
  const well = [point("ok", "a squash"), point("missing", "a rule"), readers("ok")];
  assert.deepEqual(settings([...alike, ...well], without), { open: 0, unknown: [] });
  const found = [point("unknown", "a squash"), point("ok", "a rule"), readers("wrong")];
  assert.deepEqual(settings([...alike, ...found], without), {
    open: 1,
    unknown: [{ of: "open", why: "said", said: "a squash: why", passes: true }],
  });
  assert.deepEqual(settings(alike, alike), { open: 0, unknown: [] });
  // A review that is due between the one and the other is no setting.
  assert.deepEqual(settings([review("quality", "old")], [review("quality")]), { open: 0, unknown: [] });
});

test("a line that the doctor says only with the host is a setting too, though nothing marked it without", () => {
  const without = [...REVIEWS, plain("wrong"), readers("unknown", false)];
  const whole = [...REVIEWS, plain("wrong"), readers("ok"), plain("wrong", "a check of the host")];
  assert.deepEqual(settings(whole, without), { open: 1, unknown: [] });
});

test("where the doctor that asks the host says fewer lines than the other left unasked, some setting is not known", () => {
  assert.deepEqual(settings([readers("ok")], [readers("unknown", false), point("unknown", "a squash", false)]), {
    open: 0,
    unknown: [{ of: "open", why: "unsaid", said: null, passes: false }],
  });
  assert.equal(settings([], [readers("unknown", false)]).unknown[0]?.why, "unsaid");
  // One line too many does not hide it.
  const beside = [readers("ok"), plain("ok", "a check of the host")];
  const lacking = settings(beside, [readers("unknown", false), point("unknown", "a squash", false)]);
  assert.deepEqual(
    lacking.unknown.map(({ why }) => why),
    ["unsaid"],
  );
  // One that the person gave up needs no answer, and both say it alike.
  assert.deepEqual(settings([point("off", "a rule")], [{ ...point("off", "a rule"), asked: false }]).unknown, []);
});

test("where either of the two doctors failed the settings are not known, with why", () => {
  const well = project(readers("ok"));
  const cases: [Said, string, string | null][] = [
    [{ ran: true, why: "it failed", machine: [] }, "failed", "it failed"],
    [{ ran: true, why: OLDER, machine: [] }, "older", null],
    [{ ran: true, joined: false, why: "it has not joined", machine: [] }, "unjoined", null],
  ];
  for (const [said, why, words] of cases)
    for (const found of [settingsOf(said, well), settingsOf(well, said), settingsOf(said, said)])
      assert.deepEqual(
        [found.open, found.unknown.map((each) => [each.of, each.why, each.said])],
        [0, [["open", why, words]]],
      );
});

test("the card counts the open points of the two together, and says once what neither knows", () => {
  const [older, silent] = [unknown("open", "older"), unknown("open", "said", "no answer")];
  const own = unknown("reviews", "older");
  assert.deepEqual(wholeOf({ ...WELL, open: 2, alerts: 1 }, { open: 3, unknown: [silent] }), {
    ...WELL,
    open: 5,
    alerts: 1,
    unknown: [silent],
  });
  assert.deepEqual(wholeOf({ ...WELL, unknown: [own, older] }, { open: 0, unknown: [older] }).unknown, [own, older]);
  // Each command that failed says it in words of its own, and one line of them is enough.
  const [upkeep, doctor] = ["upkeep", "doctor"].map((name) => unknown("open", "failed", `${name} failed`));
  assert.ok(upkeep !== undefined && doctor !== undefined);
  assert.deepEqual(wholeOf({ ...WELL, unknown: [upkeep, doctor] }, { open: 0, unknown: [doctor] }).unknown, [upkeep]);
  const stays = unknown("security", "said", null, false);
  assert.equal(
    wholeOf({ ...WELL, unknown: [stays, unknown("security", "said")] }, { open: 0, unknown: [] }).unknown.length,
    1,
  );
  // Where nothing is known, the settings are not said apart.
  const unjoined = unknown(null, "unjoined");
  assert.deepEqual(
    wholeOf({ ...WELL, unknown: [unjoined] }, { open: 0, unknown: [unknown("open", "unjoined")] }).unknown,
    [unjoined],
  );
});

test("where Honsha says nothing of the vulnerabilities or of the code, they are not known, and not none", () => {
  const off: Item = { word: "off", text: "security", about: "module", name: "security" };
  for (const items of [[], [SCANNED], [CODE]])
    assert.deepEqual(standing(items).unknown, [{ of: "security", why: "unsaid", said: null, passes: false }]);
  assert.deepEqual(standing([off]).unknown, [{ of: "security", why: "off", said: null, passes: false }]);
});

test("a code that no scan reads is said, and one of which an older Honsha does not say it is not known", () => {
  assert.ok(
    standing([SCANNED, { word: "ok", text: "none", about: "code", stands: false, scanned: false }]).isCodeUnread,
  );
  const unsaid: Item = { word: "ok", text: "none", about: "code", stands: false };
  assert.deepEqual(standing([SCANNED, unsaid]), {
    ...WELL,
    unknown: [{ of: "security", why: "older", said: null, passes: false }],
  });
});

test("a review of which nothing is said, and any other line that is not known, are not known", () => {
  assert.deepEqual(standing([SCANNED, CODE], [review("security")]).unknown, [
    { of: "reviews", why: "unsaid", said: null, passes: false },
  ]);
  const found = standing(
    [SCANNED, CODE, plain("unknown", "one")],
    [...REVIEWS.slice(1), review("security", "unknown", "two"), plain("unknown", "three")],
  );
  assert.deepEqual(
    found.unknown.map(({ of, said }) => [of, said]),
    [
      ["open", "one"],
      ["reviews", "two"],
      ["open", "three"],
    ],
  );
  assert.equal(found.reviews + found.open, 0);
});

test("a folder that has not joined is said once, by the doctor alone: the other command fails there", () => {
  const failed: Said = { ran: true, why: "no honsha.json at or above it", machine: [] };
  const unjoined: Said = { ran: true, joined: false, why: "it has not joined", machine: [] };
  assert.deepEqual(standingOf(failed, unjoined), {
    ...WELL,
    unknown: [{ of: null, why: "unjoined", said: null, passes: false }],
  });
});

test("a Honsha that did not run, or that is too old, is said once, of all", () => {
  const cases: [Said, string][] = [
    [{ ran: false, why: "no such command", machine: [] }, "absent"],
    [{ ran: true, why: OLDER, machine: [] }, "older"],
  ];
  for (const [said, why] of cases)
    assert.deepEqual(standingOf(said, said), {
      ...WELL,
      unknown: [{ of: null, why, said: null, passes: why === "absent" }],
    });
});

test("where one of the two commands failed, what the other says stays, and the rest is not known, with why", () => {
  const failed: Said = { ran: true, why: `it failed${"!".repeat(400)}`, machine: [] };
  const found = standingOf(project(HOLE, CODE), failed);
  assert.equal(found.vulnerabilities, 1);
  assert.deepEqual(
    found.unknown.map(({ of, why }) => [of, why]),
    [
      ["reviews", "failed"],
      ["open", "failed"],
    ],
  );
  assert.equal(found.unknown[0]?.said?.length, 301);
  const other = standingOf(failed, project(...REVIEWS));
  assert.deepEqual(
    other.unknown.map(({ of }) => of),
    ["security", "open"],
  );
});

test("only a last answer that knew all stays, and only where the new one may know more by itself", () => {
  const [noAnswer, alertsOff] = [unknown("open", "said", "no answer"), unknown("open", "said", "off", false)];
  const failed = unknown(null, "failed", "it broke");
  assert.equal(failureOf([], []), null);
  assert.equal(failureOf([], [alertsOff]), null);
  assert.deepEqual(failureOf([], [failed]), { why: failed, stays: [] });
  assert.deepEqual(failureOf([], [alertsOff, noAnswer, failed]), { why: noAnswer, stays: [alertsOff] });
  for (const last of [noAnswer, alertsOff, failed]) assert.equal(failureOf([last], [noAnswer, failed]), null);
});

test("a last answer that stays never counts fewer of anything than the next one found", () => {
  const last: Standing = { ...WELL, alerts: 3, reviews: 1, open: 2 };
  const next: Standing = {
    ...WELL,
    vulnerabilities: 1,
    alerts: 1,
    open: 9,
    notes: 4,
    unknown: [unknown(null, "failed")],
  };
  assert.deepEqual(withFound(last, next), { ...last, vulnerabilities: 1, open: 9, notes: 4 });
  const settingsLeft: Settings = { open: 1, unknown: [] };
  assert.deepEqual(withFound(settingsLeft, { open: 2, unknown: [unknown("open", "failed")] }), {
    open: 2,
    unknown: [],
  });
});
