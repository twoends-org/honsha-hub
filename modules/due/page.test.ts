// Tests of the page of `due`: what a row says before it is opened, and that what others wrote is text there and no more.

import assert from "node:assert/strict";
import { test } from "node:test";
import { textOfPage } from "./page-testing.ts";
import { pageOf } from "./page.ts";
import { type Column, type Kind, kindOf, type Section } from "./sections.ts";
import type { Found } from "./updates.ts";

const NOW = new Date("2026-12-28T09:05:00Z");
const none: Found = { lines: [], unknown: [] };
const one: Found = { lines: ["a thing"], unknown: [] };
const unknown: Found = { lines: [], unknown: ["it did not answer"] };
const partly: Found = { lines: ["a thing"], unknown: ["it did not answer"] };

const took = kindOf("How long this list took", null, "this list", { lines: ["this one took 9s"], unknown: [] });

const page = (...sections: Section[]): string => pageOf(sections, took, NOW, null);

const shop = (due: Kind[]): Section => ({
  name: "shop",
  folder: "C:/shop",
  due,
  opens: "",
  information: [],
  wrong: [],
});

const security = (dependencies: Found, code: Found): Kind[] => [
  kindOf("Vulnerabilities", "security", "the dependencies", dependencies),
  kindOf("Alerts", "security", "the code", code),
];

/** What the row of a section says under a head, before it is opened. */
function cellIn(section: Section, column: Column): string {
  const [, cell = ""] = new RegExp(`<span class="cell ${column} .*?">(.+)</span>`).exec(page(section)) ?? [];
  return textOfPage(cell.split('<span class="cell ')[0] ?? "")
    .replace(/^[^:]+: /, "")
    .trim();
}

const says = (dependencies: Found, code: Found): string => cellIn(shop(security(dependencies, code)), "security");

test("a row says none only of what was read: of the dependencies alone where nothing is known of the code", () => {
  assert.equal(says(none, none), "none");
  assert.equal(says(none, unknown), "none in the dependencies not known: the code");
  assert.equal(says(unknown, none), "none in the code not known: the dependencies");
  assert.equal(says(unknown, unknown), "not known");
  assert.equal(says(one, none), "1");
  assert.equal(says(one, one), "2");
  assert.equal(says(one, unknown), "1 not known: the code");
  assert.equal(says(partly, none), "1 not all is known of the dependencies");
});

const unlooked = { ...none, unlooked: "the repository is private" };

test("where no scan looks at the code, which is no lack, the row says so and is not counted among those not known", () => {
  assert.equal(says(none, unlooked), "none in the dependencies not looked at: the code");
  assert.equal(says(one, unlooked), "1 not looked at: the code");
  assert.equal(says(unknown, unlooked), "not known not looked at: the code");
  const text = textOfPage(page(shop(security(none, unlooked))));
  assert.ok(!text.includes("not all is known"), text);
  assert.ok(text.includes("Alertsnone, but nothing looks there: the repository is private"), text);
});

test("the number of all the rows says in how many of them nothing looks at the code", () => {
  const head = "known vulnerabilities, and open alerts on the code\n";
  const text = textOfPage(
    page(shop(security(none, unlooked)), shop(security(one, unlooked)), shop(security(none, none))),
  );
  assert.ok(text.includes(`${head}1\nnothing looks at the code in 2 of 3 rows\n`), text);
  const both = textOfPage(page(shop(security(none, unlooked)), shop(security(none, unknown))));
  assert.ok(
    both.includes(`${head}0\nnot all is known in 1 of 2 rows; nothing looks at the code in 1 of 2 rows\n`),
    both,
  );
});

test("a row says which modules are off there that would have said more, and the number in how many rows", () => {
  const left = (found: Found): Section =>
    shop([kindOf("Left", "open", "what is left", { ...found, off: ["flow", "lessons"] })]);
  assert.equal(cellIn(left(none), "open"), "none off there: `flow`, `lessons`");
  assert.equal(cellIn(left(partly), "open"), "1 not all is known of what is left; off there: `flow`, `lessons`");
  assert.equal(cellIn(left(unknown), "open"), "not known off there: `flow`, `lessons`");
  for (const found of [none, one, unknown])
    assert.equal(textOfPage(page(left(found))).split("off there: `flow`, `lessons`").length - 1, 2);
  const text = textOfPage(page(left(none), shop([kindOf("Left", "open", "what is left", none)])));
  assert.ok(text.includes("left open\n0\na module that would say more is off in 1 of 2 rows\n"), text);
});

test("a list in which nothing could be counted has its number not known, and never none", () => {
  const list = { lines: ["`npm outdated` printed this:", "  a  1  2"], unknown: [], count: 0, uncounted: true };
  assert.equal(cellIn(shop([kindOf("Updates", "updates", "the dependencies", list)]), "updates"), "not known");
});

test("a folder where nothing was looked at is not known in each column, and says why once it is opened", () => {
  const gone: Section = { name: "gone", why: "the folder C:/gone is not there" };
  for (const column of ["security", "reviews", "open", "updates"] as const)
    assert.equal(cellIn(gone, column), "not known", column);
  assert.ok(textOfPage(page(gone)).includes("Not known: the folder C:/gone is not there"));
});

test("the row of the machine says that nobody looks for the vulnerabilities of its tools", () => {
  const machine: Section = {
    name: "this machine",
    folder: null,
    due: [kindOf("Set-up", "open", "the set-up", none), kindOf("Tools", "open", "the tools", one)],
    opens: "",
    information: [],
    wrong: [],
  };
  assert.equal(cellIn(machine, "security"), "not looked at");
  assert.equal(cellIn(machine, "reviews"), "none is asked for");
  assert.equal(cellIn(machine, "open"), "1");
});

test("the four numbers are of all the rows, and say in how many not all is known", () => {
  const text = textOfPage(page(shop(security(one, one)), shop(security(one, unknown)), { name: "gone", why: "x" }));
  assert.match(text, /known vulnerabilities, and open alerts on the code\n3\nnot all is known in 2 of 3 rows\n/);
  assert.match(text, /assessments and reviews that are due\n0\nnot all is known in 1 of 3 rows\n/);
});

const HOSTILE = `</li></ul><script>alert(1)</script><img src="https://example.invalid/x" onerror='alert(1)'>&lt;\u202e`;

const elements = (text: string): string[] => [...text.matchAll(/<[^>]*>/g)].map(([each]) => each);

test("what others wrote is text on the page: it opens no element, and turns no line around", () => {
  const found = { lines: [HOSTILE], unknown: [HOSTILE], off: [HOSTILE] };
  const section: Section = {
    name: HOSTILE,
    folder: HOSTILE,
    due: [
      kindOf(HOSTILE, "security", HOSTILE, found),
      kindOf(HOSTILE, "security", HOSTILE, { ...none, off: [HOSTILE] }),
    ],
    opens: HOSTILE,
    information: [],
    wrong: [HOSTILE],
  };
  const gone: Section = { name: HOSTILE, why: HOSTILE };
  const harmless = "a text";
  const same = JSON.parse(JSON.stringify([section, gone]).replaceAll(JSON.stringify(HOSTILE), `"${harmless}"`));
  const hostile = pageOf([section, gone], took, NOW, HOSTILE);
  assert.deepEqual(elements(hostile), elements(pageOf(same, took, NOW, harmless)));
  assert.ok(textOfPage(hostile).includes(HOSTILE.replace("\u202e", "\\u202e")));
  assert.doesNotMatch(hostile, /\u202e/);
});

test("the page runs no script, asks nothing of any address, not even a translation, and says when it was made", () => {
  const text = page(shop(security(one, none)));
  assert.match(text, /^<!doctype html>\n<html lang="en" translate="no">\n/);
  assert.ok(text.includes('<meta name="google" content="notranslate">'));
  assert.match(text, /<meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src /);
  assert.doesNotMatch(text, /<script|<link|<img|https?:|url\(|@import/);
  assert.ok(textOfPage(text).includes("As it was on 2026-12-28 at 09:05 UTC."));
});
