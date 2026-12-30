// Tests of which language a browser gets.

import assert from "node:assert/strict";
import { test } from "node:test";
import { wordsFor } from "./words.ts";

test("a browser gets the language that it wants most of those that are here, and English where there is none", () => {
  const cases: [string | undefined, string][] = [
    ["it-IT,it;q=0.9,en;q=0.8", "it"],
    ["en-GB,en;q=0.9,it;q=0.8", "en"],
    ["en;q=0.3, IT ;q=0.8", "it"],
    ["de-DE,de;q=0.9,it;q=0.5,en;q=0.1", "it"],
    ["de,it;q=0", "en"],
    ["de", "en"],
    ["*", "en"],
    ["", "en"],
    [undefined, "en"],
    [";;q=,,q", "en"],
  ];
  for (const [accepted, language] of cases) assert.equal(wordsFor(accepted).language, language, accepted);
});
