// Tests of which theme is chosen.

import { expect, test } from "vitest";
import { type Theme, themeIn, turned } from "./theme.ts";

test("a cookie that holds another value is no choice", () => {
  expect(["light", "dark", "", "Dark", 'dark" onload="x', undefined].map(themeIn)).toEqual([
    "light",
    "dark",
    null,
    null,
    null,
    null,
  ]);
});

test("the theme turns to the other one, and back to the system's own with no choice left", () => {
  const cases: [Theme | null, Theme, Theme | null][] = [
    [null, "light", "dark"],
    ["dark", "light", null],
    [null, "dark", "light"],
    ["light", "dark", null],
    ["dark", "dark", "light"],
    ["light", "light", "dark"],
  ];
  for (const [chosen, system, then] of cases) expect(turned(chosen, system)).toBe(then);
});
