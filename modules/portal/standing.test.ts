// Tests of how a project stands by what Honsha says: what is counted, what is not known, and that no words of a weak point
// go further.

import assert from "node:assert/strict";
import { test } from "node:test";
import { OLDER } from "../../base/plugin.ts";
import type { Item, Said } from "../../base/report.ts";
import { lost, type Standing, standingOf, unknown, withFound } from "./standing.ts";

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
const saidOf = (what: string, text: string) => ({ of: "security", why: "said", said: text, passes: true, what });
const REVIEWS = ["security", "quality", "upkeep"].map((name) => review(name));

const project = (...items: Item[]): Said => ({ project: items, machine: [] });
const standing = (upkeep: Item[], doctor: Item[] = REVIEWS): Standing =>
  standingOf(project(...upkeep), project(...doctor));

const WELL: Standing = { vulnerabilities: 0, alerts: 0, reviews: 0, open: 0, unknown: [], isCodeUnread: false };

test("a project in which nothing is to do is well, whatever it turned off or could have by the standard", () => {
  const proposed: Item = { word: "missing", text: "a point", about: "standard", title: "a point" };
  assert.deepEqual(standing([SCANNED, CODE, plain("ok"), plain("off")], [...REVIEWS, plain("ok"), proposed]), WELL);
});

test("vulnerabilities, alerts, reviews and open points are counted, and none of their words is given", () => {
  const alert: Item = { word: "finding", text: "SECRET", about: "alert", number: "7", severity: "high" };
  const gone: Item = { word: "hole", text: "SECRET", about: "gone" };
  const lesson: Item = { word: "lesson", text: "a", about: "lesson", topic: "git", lesson: "a" };
  const found = standing(
    [HOLE, HOLE, alert, gone, lesson, plain("left"), plain("finding"), plain("held"), plain("open"), plain("double")],
    [review("security", "old"), review("quality", "missing"), review("upkeep"), plain("wrong"), plain("missing")],
  );
  assert.deepEqual(found, { ...WELL, vulnerabilities: 2, alerts: 1, reviews: 2, open: 8 });
  assert.doesNotMatch(JSON.stringify(found), /SECRET/);
});

test("where a scan or the host did not answer, the vulnerabilities are not known, with its words for why", () => {
  const host: Item = { word: "unknown", text: "the host did not answer", about: "host", stands: false };
  const scan: Item = { word: "hole", text: "the scan read nothing", about: "scan" };
  assert.deepEqual(standing([SCANNED, CODE, host]).unknown, [saidOf("host", "the host did not answer")]);
  assert.deepEqual(standing([SCANNED, CODE, { ...host, stands: true }]).unknown, [
    { ...saidOf("host", "the host did not answer"), passes: false },
  ]);
  const code: Item = { word: "unknown", text: "it is off", about: "code", stands: true, scanned: false };
  assert.deepEqual(standing([SCANNED, code]).unknown, [{ ...saidOf("code", "it is off"), passes: false }]);
  assert.deepEqual(standing([SCANNED, { ...code, stands: false }]).unknown, [saidOf("code", "it is off")]);
  assert.deepEqual(standing([CODE, scan]), { ...WELL, unknown: [saidOf("scan", "the scan read nothing")] });
});

test("where Honsha says nothing of the vulnerabilities or of the code, they are not known, and not none", () => {
  const off: Item = { word: "off", text: "security", about: "module", name: "security" };
  for (const items of [[], [SCANNED], [CODE]])
    assert.deepEqual(standing(items).unknown, [
      { of: "security", why: "unsaid", said: null, passes: false, what: null },
    ]);
  assert.deepEqual(standing([off]).unknown, [{ of: "security", why: "off", said: null, passes: false, what: null }]);
});

test("a code that no scan reads is said, and one of which an older Honsha does not say it is not known", () => {
  assert.ok(
    standing([SCANNED, { word: "ok", text: "none", about: "code", stands: false, scanned: false }]).isCodeUnread,
  );
  const unsaid: Item = { word: "ok", text: "none", about: "code", stands: false };
  assert.deepEqual(standing([SCANNED, unsaid]), {
    ...WELL,
    unknown: [{ of: "security", why: "older", said: null, passes: false, what: null }],
  });
});

test("a review of which nothing is said, and any other line that is not known, are not known", () => {
  assert.deepEqual(standing([SCANNED, CODE], [review("security")]).unknown, [
    { of: "reviews", why: "unsaid", said: null, passes: false, what: null },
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
    unknown: [{ of: null, why: "unjoined", said: null, passes: false, what: null }],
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
      unknown: [{ of: null, why, said: null, passes: why === "absent", what: null }],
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

test("a new answer loses what the last one knew only where the cause may pass", () => {
  const [noAnswer, alertsOff] = [
    unknown("security", "said", "no answer"),
    unknown("security", "said", "off", { passes: false }),
  ];
  const failed = unknown(null, "failed", "it broke");
  assert.equal(lost([], []), null);
  assert.equal(lost([], [noAnswer]), noAnswer);
  assert.equal(lost([], [alertsOff]), null);
  assert.equal(lost([], [alertsOff, noAnswer]), noAnswer);
  // What was not known for a cause that stays hides nothing of what the rest of the last answer knew.
  assert.equal(lost([alertsOff], [alertsOff, noAnswer]), noAnswer);
  assert.equal(lost([noAnswer], [noAnswer]), null);
  assert.equal(lost([unknown("open", "said", "no answer")], [noAnswer]), noAnswer);
  assert.equal(lost([noAnswer], [failed]), failed);
  assert.equal(lost([failed], [noAnswer]), null);
  assert.equal(lost([failed], [failed]), null);
});

const NO_SCAN: Item = { word: "hole", text: "no answer", about: "scan" };
const NO_HOST: Item = { word: "unknown", text: "no answer", about: "host", stands: false };
const point = (title: string): Item => ({ word: "unknown", text: "no answer", about: "standard", title });

test("what one thing did not say hides nothing of what another said before", () => {
  const [host, scan] = [standing([HOLE, CODE, NO_HOST]), standing([CODE, NO_SCAN, NO_HOST])];
  assert.equal(lost(host.unknown, scan.unknown)?.what, "scan");
  assert.equal(lost(scan.unknown, host.unknown), null);
  const doctor = (...items: Item[]) => standing([SCANNED, CODE], [...REVIEWS, ...items]).unknown;
  assert.equal(lost(doctor(point("one")), doctor(point("one"), point("two")))?.what, "standard two");
  assert.equal(lost(doctor(plain("unknown", "after 3 s")), doctor(plain("unknown", "after 4 s"))), null);
  const reviews = REVIEWS.slice(1);
  const [one, both] = [
    [review("security", "unknown"), ...reviews],
    [review("security", "unknown"), review("quality", "unknown")],
  ];
  assert.equal(lost(standing([SCANNED, CODE], one).unknown, standing([SCANNED, CODE], both).unknown)?.what, "quality");
  // A command that failed says nothing of any of them.
  assert.equal(lost([unknown("security", "failed")], scan.unknown), null);
  assert.equal(lost(scan.unknown, [unknown("security", "failed")])?.why, "failed");
});

test("a last answer that stays never counts fewer of anything than the next one found", () => {
  const last: Standing = { ...WELL, alerts: 3, reviews: 1, open: 2 };
  const next: Standing = { ...WELL, vulnerabilities: 1, alerts: 1, open: 9, unknown: [unknown(null, "failed")] };
  assert.deepEqual(withFound(last, next), { ...last, vulnerabilities: 1, open: 9 });
});
