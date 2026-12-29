// Tests of how a text that others wrote is printed.

import assert from "node:assert/strict";
import { test } from "node:test";
import { failed, printed, shown } from "./printing.ts";

test("an error is said on one line, with no sign that speaks to a terminal, and is cut where it is too long", () => {
  assert.equal(failed(new Error("no such file: a\u001b[2Kb\u202e")), "honsha-hub: no such file: a\\u001b[2Kb\\u202e");
  assert.equal(failed(new Error("fatal: one\r\n  fatal: two\n")), "honsha-hub: fatal: one fatal: two");
  assert.equal(failed("a word"), "honsha-hub: a word");
  assert.equal(failed(new Error("a".repeat(30_000))), `honsha-hub: ${"a".repeat(20_000)}…`);
});

test("a line that a command prints stays one line, keeps its letters and its tabs, and has every other sign escaped once", () => {
  assert.equal(printed("\tGià: «a»\nok  b\u001b[2K\u202e"), `\t${String.raw`Già: «a»\u000aok  b\u001b[2K\u202e`}`);
  assert.equal(printed(printed("a\u202e")), printed("a\u202e"));
});

// A heart, a gear, a key, a person at a computer, a hand of a colour, a flag of two letters and one of six tags; then
// some that the list has without the selector: lightning, a star, a cup, the person, the hand and the flag of letters.
const EMOJI = [
  "\u2764\ufe0f",
  "\u2699\ufe0f",
  "1\ufe0f\u20e3",
  "\u{1f469}\u200d\u{1f4bb}",
  "\u{1f44d}\u{1f3fd}",
  "\u{1f1ee}\u{1f1f9}",
  "\u{1f3f4}\u{e0067}\u{e0062}\u{e0073}\u{e0063}\u{e0074}\u{e007f}",
  "\u26a1\ufe0f",
  "\u2b50\ufe0f",
  "\u2615\ufe0f",
  "\u{1f469}\u200d\u{1f4bb}\ufe0f",
  "\u{1f44d}\u{1f3fd}\ufe0f",
  "\u{1f1ee}\u{1f1f9}\ufe0f",
];

test("an emoji is printed whole, alone and beside another", () => {
  for (const text of [...EMOJI, EMOJI.join(""), `a ${EMOJI.join(" b ")}.`]) assert.equal(printed(text), text);
});

test("a sign that nobody sees is escaped where it makes no emoji, beside one too", () => {
  for (const [text, out] of [
    ["a\ufe0fb", String.raw`a\ufe0fb`],
    ["1\ufe0f", String.raw`1\ufe0f`],
    ["\u2764\ufe0f\ufe0f", `\u2764\ufe0f${String.raw`\ufe0f`}`],
    ["\u26a1\ufe0f\ufe0f", `\u26a1\ufe0f${String.raw`\ufe0f`}`],
    ["1\ufe0f\u20e3\ufe0f", `1\ufe0f\u20e3${String.raw`\ufe0f`}`],
    ["\u2764\ufe0f\u200d\u{1f525}\ufe0f", `\u2764\ufe0f\u200d\u{1f525}${String.raw`\ufe0f`}`],
    ["\u{1f1ee}\ufe0f", `\u{1f1ee}${String.raw`\ufe0f`}`],
    ["a\u3164b\u115fc\u034fd\u{e0080}e", String.raw`a\u3164b\u115fc\u034fd\ue0080e`],
    ["\u{1f469}\u200d", `\u{1f469}${String.raw`\u200d`}`],
    ["\u{1f469}\u200da", `\u{1f469}${String.raw`\u200da`}`],
    ["\u{1f3f4}\u{e0068}\u{e0069}\u{e007f}", `\u{1f3f4}${String.raw`\ue0068\ue0069\ue007f`}`],
    ["\u2764\ufe0f\u{e0100}\u202e", `\u2764\ufe0f${String.raw`\ue0100\u202e`}`],
  ] as const) {
    assert.equal(printed(text), out);
    assert.equal(printed(out), out);
  }
});

test("a cut that would divide an emoji leaves no part of it that is then escaped", () => {
  const [heart = "", , key = "", person = ""] = EMOJI;
  const couple = `\u{1f468}\u200d${heart}\u200d\u{1f468}`;
  for (const [text, signs, out] of [
    [`${heart}ab`, 2, `${heart}…`],
    [`a${key}`, 3, "a1…"],
    [`a${person}`, 3, "a\u{1f469}…"],
    [`a${couple}`, 5, "a\u{1f468}…"],
    [`a${couple}`, 7, `a${couple}`],
  ] as const) {
    assert.equal(shown(text, signs), out);
    assert.equal(printed(out), out);
  }
});
