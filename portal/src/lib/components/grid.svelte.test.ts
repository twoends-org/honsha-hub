// Tests in a browser of the grid that bends.

import { beforeEach, expect, test, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import "../../app.css";
import BentGrid from "./BentGrid.svelte";

let canvas: HTMLCanvasElement;

beforeEach(async () => {
  const main = document.createElement("main");
  main.style.cssText = "position: fixed; inset: 0 auto auto 0; isolation: isolate; width: 320px; height: 400px";
  document.body.replaceChildren(main);
  const { container } = await render(BentGrid, {}, { baseElement: main });
  const drawn = container.querySelector("canvas");
  if (drawn === null) throw new Error("the grid is not there");
  canvas = drawn;
  await vi.waitUntil(() => canvas.width === 320 * devicePixelRatio);
});

/** Where the lines from above pass, in the pixels of the page, this far from the top. */
function linesAt(top: number): number[] {
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("nothing is drawn");
  const { data, width } = context.getImageData(0, Math.round(top * devicePixelRatio), canvas.width, 1);
  const dark = Array.from({ length: width }, (_, at) => at).filter((at) => (data[at * 4 + 3] ?? 0) > 20);
  return dark.filter((at) => !dark.includes(at - 1)).map((at) => Math.round(at / devicePixelRatio));
}
const STRAIGHT = [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320];
const apart = (one: number[], other: number[]): number =>
  one.length === other.length ? Math.max(...one.map((at, place) => Math.abs(at - (other[place] ?? 0)))) : Infinity;
const pointAt = (on: EventTarget, clientX: number, clientY: number, type = "pointermove"): boolean =>
  on.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX, clientY }));

test("its lines are straight until something points at it, come towards this, and lie straight again as it goes", async () => {
  // One line is two dots wide, half at each side of its place.
  expect(apart(linesAt(240), STRAIGHT)).toBeLessThanOrEqual(1);
  // Between two lines, and a little under the row that is looked at.
  pointAt(canvas, 176, 248);
  await expect.poll(() => linesAt(240).filter((at) => Math.abs(at - 176) < 8)).toHaveLength(2);
  // Far from it they stay where they were.
  expect(apart(linesAt(16), STRAIGHT)).toBeLessThanOrEqual(3);
  document.body.dispatchEvent(new PointerEvent("pointerleave"));
  await expect.poll(() => apart(linesAt(240), STRAIGHT)).toBeLessThanOrEqual(1);
});

test("it does not follow what points at something that lies over the page", async () => {
  const menu = document.body.appendChild(document.createElement("nav"));
  pointAt(canvas, 176, 248);
  await expect.poll(() => apart(linesAt(240), STRAIGHT)).toBeGreaterThan(5);
  pointAt(menu, 176, 248);
  await expect.poll(() => apart(linesAt(240), STRAIGHT)).toBeLessThanOrEqual(1);
});
