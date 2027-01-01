// Tests of what is kept of a choice, and of what is read of it.

import { expect, test } from "vitest";
import { cookieOf } from "./kept.ts";
import { foldIn } from "./fold.ts";

test("a choice is kept for a year, for every page of this address, and none is taken away", () => {
  expect(cookieOf("honsha-theme", "dark")).toBe("honsha-theme=dark; Max-Age=31536000; Path=/; SameSite=Lax");
  expect(cookieOf("honsha-theme", "")).toBe("honsha-theme=; Max-Age=0; Path=/; SameSite=Lax");
});

test("a menu is folded by one word alone", () => {
  expect(["folded", "", "Folded", 'folded" onload="x', undefined].map(foldIn)).toEqual(["folded", "", "", "", ""]);
});
