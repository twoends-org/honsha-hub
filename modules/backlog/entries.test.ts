// Tests of an entry as its tracker gives it: its text, its words, its order, its project.

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  type Entry,
  entryOf,
  entryWords,
  folderOf,
  inOrder,
  nextOf,
  readEntries,
  readEntry,
  statusOf,
  textOf,
  waitsFor,
  wayBack,
} from "./entries.ts";
import type { Kept } from "../../base/module.ts";
import { kept, memoryTracker } from "../../base/tracker-testing.ts";

const DONE = { day: "2026-12-11", done: true };

const shopping = (more: Partial<Kept> = {}): Kept =>
  kept({ number: 8, title: "Sell the first book", project: "shop", ...more });

test("an entry is what its tracker holds, with what it waits for; a name that is no project's names none", () => {
  const held = shopping({ priority: "high", started: true, marks: ["bug"] });
  assert.deepEqual(entryOf(held), { ...held, dependsOn: [], wrong: null });
  assert.equal(entryOf(shopping({ project: "A Shop\u001b[2J" })).project, null);
  assert.equal(entryOf(shopping({ project: "" })).project, null);
  assert.equal(entryOf(shopping({ project: null })).project, null);
});

test("an entry is open until it is closed, and then done or dropped", () => {
  assert.equal(statusOf(shopping()), "open");
  assert.equal(statusOf(shopping({ closed: DONE })), "done");
  assert.equal(statusOf(shopping({ closed: { ...DONE, done: false } })), "dropped");
});

function waits(text: string): unknown[] {
  const { dependsOn, wrong } = entryOf(shopping({ text }));
  return [dependsOn, wrong];
}

test("what an entry waits for is the first line `Depends on:` of its text, and one that cannot be read makes it wrong", () => {
  assert.deepEqual(waits("Depends on: #12, #15\n\nBefore the fair.\n"), [[12, 15], null]);
  assert.deepEqual(waits("Depends on: none"), [[], null]);
  assert.deepEqual(waits("Depends on:  #0012 ,#3  \r\n\r\nBefore the fair.\r\n"), [[12, 3], null]);
  assert.deepEqual(waits("Depends on: #12, #3, #12, #0012\n"), [[12, 3], null]);
  assert.deepEqual(waits("Before the fair.\n\nDepends on: #7\nDepends on: soon\n"), [[7], null]);
  assert.deepEqual(waits(""), [[], null]);
  assert.deepEqual(waits("Before the fair.\n- Depends on: #7\ndepends on: #8\n"), [[], null]);
  for (const [value, said] of [
    ["soon", "soon"],
    ["12", "12"],
    ["#12 and #15", "#12 and #15"],
    ["#12,", "#12,"],
    ["", ""],
    ["#12\u001b[2J", "#12\\u001b[2J"],
    [`#1, ${"x".repeat(80)}`, `#1, ${"x".repeat(56)}…`],
  ] as const) {
    assert.deepEqual(waits(`Depends on: ${value}\n`), [
      [],
      `its line \`Depends on:\` holds "${said}", and not the numbers of entries, as \`#12, #15\`, or \`none\``,
    ]);
  }
});

test("the text of a new entry opens with what it waits for, and holds its words as they were given", () => {
  assert.equal(textOf([], ""), "Depends on: none\n");
  assert.equal(textOf([], " \n"), "Depends on: none\n");
  const text = textOf([3, 12], "\nBefore the fair.\n\n## What is known\n\nDepends on: #99\n- Status: done\n\n");
  assert.equal(
    text,
    "Depends on: #3, #12\n\nBefore the fair.\n\n## What is known\n\nDepends on: #99\n- Status: done\n",
  );
  assert.deepEqual(entryOf(shopping({ text })).dependsOn, [3, 12]);
});

test("the entry's words lose the marks of the encoding and make their line ends one, and what no entry holds is refused", () => {
  assert.equal(entryWords("\uFEFFOne\r\ntwo\rthree\uFEFF\n\tfour"), "One\ntwo\nthree\n\tfour");
  for (const [words, wrong] of [
    [
      "One\u001b[31m",
      "the entry's words hold a control sign, U+001B: an entry holds no sign of the kind but tab and line ends",
    ],
    [
      "One\u0000",
      "the entry's words hold a control sign, U+0000: an entry holds no sign of the kind but tab and line ends",
    ],
    [
      "One\u0085",
      "the entry's words hold a control sign, U+0085: an entry holds no sign of the kind but tab and line ends",
    ],
    ["Caf\uFFFD", "the entry's words hold U+FFFD, which stands for bytes that were no UTF-8: write the file as UTF-8"],
    ["\u00e9".repeat(32_001), "the entry's words are 32,001 signs, and an entry holds 32,000 at most"],
    [
      "One\u2028Depends on: none",
      "the entry's words hold U+2028, which some readers take for a line end: a line of an entry ends with a line end alone",
    ],
    // What turns the direction of a line, and a tag or a selector of a variation, which no reader shows.
    ...[
      "\u202a",
      "\u202e",
      "\u2066",
      "\u2069",
      "\u{E0001}",
      "\u{E007F}",
      "\uFE00",
      "\uFE0F",
      "\u{E0100}",
      "\u{E01EF}",
    ].map(
      (sign) =>
        [
          `One${sign}two`,
          `the entry's words hold U+${(sign.codePointAt(0) ?? 0).toString(16).toUpperCase()}, a sign that turns the ` +
            "direction of a line or that no reader shows: an entry holds none",
        ] as const,
    ),
  ] as const) {
    assert.throws(() => entryWords(words), { message: wrong });
  }
  // A mark of a direction that turns nothing, and a joiner of signs, are of the writing of some languages.
  assert.equal(entryWords("One\u200e\u200dtwo"), "One\u200e\u200dtwo");
  // A sign beyond the first plane is two units of JavaScript, and counts as one.
  assert.equal(entryWords("\u{1F600}".repeat(32_000)).length, 64_000);
});

const entry = (number: number, more: Partial<Entry> = {}): Entry => ({
  ...entryOf(shopping({ number, text: "" })),
  ...more,
});

test("the entries are in order by priority and then by number, the closed ones last", () => {
  const entries = [
    entry(1, { priority: "low" }),
    entry(2, { closed: DONE, priority: "high" }),
    entry(3),
    entry(4, { priority: "high" }),
    entry(5, { closed: { ...DONE, done: false } }),
    entry(6, { priority: "high" }),
  ];
  assert.deepEqual(
    inOrder(entries).map((each) => each.number),
    [4, 6, 3, 1, 2, 5],
  );
});

test("the next entry is the first in that order that is not started, not wrong, and waits for no open entry", () => {
  const entries = [
    entry(1, { started: true }),
    entry(2, { priority: "high", dependsOn: [1, 7] }),
    entry(3, { wrong: "its line cannot be read" }),
    entry(4, { dependsOn: [6, 9] }),
    entry(5, { priority: "low" }),
    entry(6, { closed: DONE }),
  ];
  // 6 is closed, and 9 is not in the list: neither holds an entry back.
  assert.deepEqual(waitsFor(entries[1] as Entry, entries), [1]);
  assert.deepEqual(waitsFor(entries[3] as Entry, entries), []);
  assert.equal(nextOf(entries, entries)?.number, 4);
  // Among the entries of one project, what an entry waits for is still any entry of the list.
  assert.equal(nextOf(entries, entries.slice(0, 3)), undefined);
  assert.equal(nextOf(entries, [entries[4] as Entry, entries[5] as Entry])?.number, 5);
  assert.equal(nextOf(entries, [entries[5] as Entry]), undefined);
});

test("an entry's project gives the folder of its session, where the home manages it", () => {
  const projects = [{ name: "shop", path: "C:/projects/a-shop", baselines: [] }];
  assert.deepEqual(folderOf(entry(8), projects), { project: "shop", folder: "C:/projects/a-shop" });
  assert.throws(() => folderOf(entry(8, { project: "books" }), projects), {
    message: "0008 is of books, which the home does not manage: `honsha-hub projects add` takes it in",
  });
  assert.throws(() => folderOf(entry(8, { project: null }), projects), {
    message:
      "0008 is to sort: nothing names one project for it. `honsha-hub backlog change 8 --project <project>` gives it one, with the sign that `honsha-hub backlog show 8` prints",
  });
});

test("the way back from an entry is found along a long chain whose entries name many others, and is null where none is", () => {
  const LONG = 1000;
  const others = Array.from({ length: LONG }, (_, at) => at + 10_000);
  const chain = Array.from({ length: LONG }, (_, at) =>
    entry(at + 2, { dependsOn: at === LONG - 1 ? [1] : [at + 3, ...others] }),
  );
  const [first, second] = chain as [Entry, Entry];
  assert.deepEqual(
    wayBack(1, [first], chain),
    chain.map(({ number }) => number),
  );
  assert.equal(wayBack(9999, [first], chain), null);
  // Of two that lead there, the shorter way is said; two that name each other end the search.
  assert.equal(wayBack(1, [first, second], chain)?.[0], 3);
  assert.equal(wayBack(1, [entry(2, { dependsOn: [3] })], [entry(3, { dependsOn: [2] })]), null);
});

test("the entries are read from the tracker by their numbers, and a number of something else is no entry", () => {
  const tracker = memoryTracker(
    [
      { number: 3, title: "Sell the first book", project: "shop", text: "Depends on: #1\n" },
      { number: 1, title: "Paint the door", closed: { day: "2026-12-11", done: true } },
    ],
    { taken: [2] },
  );
  const read = (which: "open" | "all"): number[] => readEntries(tracker, which).map(({ number }) => number);
  assert.deepEqual([read("all"), read("open")], [[1, 3], [3]]);
  assert.deepEqual(readEntry(tracker, 3).dependsOn, [1]);
  assert.throws(() => readEntry(tracker, 2), {
    message: "0002 is of something else in the things to do of a test, as a pull request, and no entry",
  });
  assert.throws(() => readEntry(tracker, 7), {
    message: "0007 was not read from the things to do of a test: not found",
  });
});
