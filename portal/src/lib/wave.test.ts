// Tests of where the wave that opens a page begins, and of how far it goes.

import { expect, test } from "vitest";
import { type Point, waveIn } from "./wave.ts";

const panel = { left: 200, top: 10, right: 1000, bottom: 610 };

test.for<[string, Point, { x: number; y: number }]>([
  ["inside the panel it begins where the page was chosen", { x: 300, y: 110 }, { x: 100, y: 100 }],
  ["from the menu, at the edge beside it", { x: 40, y: 110 }, { x: 0, y: 100 }],
  ["from above it, at its top", { x: 300, y: 0 }, { x: 100, y: 0 }],
  ["past its end, at its last corner", { x: 2000, y: 2000 }, { x: 800, y: 600 }],
])("%s", ([, chosen, begins]) => {
  expect(waveIn(panel, chosen)).toMatchObject(begins);
});

test("it goes past the corner that is the furthest, so that no part of the page stays covered", () => {
  expect(waveIn(panel, { x: 200, y: 10 }).reach).toBeGreaterThan(1000);
  expect(waveIn(panel, { x: 1000, y: 610 }).reach).toBeGreaterThan(1000);
  // From the middle every corner is as near as another.
  const { reach } = waveIn(panel, { x: 600, y: 310 });
  expect(reach).toBeGreaterThan(500);
  expect(reach).toBeLessThan(600);
});
