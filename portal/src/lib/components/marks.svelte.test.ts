// Tests of the marks in a browser: that an initial can be read on every part of one, that no colour looks as another, and how a
// large one leans.

import { afterEach, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import "../../app.css";
import { COLOURS, type Colour } from "#lib/project.ts";
import HomeFolder from "./HomeFolder.svelte";
import Mark from "./Mark.svelte";
import Slab from "./Slab.svelte";

afterEach(() => document.documentElement.removeAttribute("style"));

type Dot = [red: number, green: number, blue: number];

/** What is drawn in the middle of it, as far as a round corner does not reach, without the initial. */
async function dotsOf(drawn: HTMLElement): Promise<Dot[]> {
  drawn.style.color = "transparent";
  const picture = await createImageBitmap(
    await (await fetch(`data:image/png;base64,${await page.screenshot({ element: drawn, save: false })}`)).blob(),
  );
  const { width, height } = picture;
  const canvas = new OffscreenCanvas(width, height).getContext("2d");
  if (canvas === null) throw new Error("nothing can be drawn");
  canvas.drawImage(picture, 0, 0);
  const [left, top] = [Math.ceil(width * 0.15), Math.ceil(height * 0.15)];
  const { data } = canvas.getImageData(left, top, width - 2 * left, height - 2 * top);
  return Array.from({ length: data.length / 4 }, (_, at) => [
    data[at * 4] ?? 0,
    data[at * 4 + 1] ?? 0,
    data[at * 4 + 2] ?? 0,
  ]);
}

const light = (part: number): number => (part <= 10 ? part / 3294.6 : ((part / 255 + 0.055) / 1.055) ** 2.4);

/** As WCAG 2 counts it. */
function contrastWithWhite(dot: Dot): number {
  const [red, green, blue] = dot;
  return 1.05 / (0.2126 * light(red) + 0.7152 * light(green) + 0.0722 * light(blue) + 0.05);
}

const draw = async (colour: Colour, large: boolean): Promise<HTMLElement> => {
  const { container } = await render(large ? Slab : Mark, { name: "Atlas", colour });
  const drawn = container.querySelector<HTMLElement>(".bg-mark");
  if (drawn === null) throw new Error("the mark is not there");
  return drawn;
};

test.for(COLOURS.flatMap((colour) => [false, true].map((large) => ({ colour, large }))))(
  "the initial can be read on every part: $colour, large $large",
  async ({ colour, large }) => {
    const drawn = await draw(colour, large);
    expect(drawn.textContent.trim()).toBe("A");
    expect(getComputedStyle(drawn).color).toBe("rgb(255, 255, 255)");
    expect(Math.min(...(await dotsOf(drawn)).map(contrastWithWhite))).toBeGreaterThanOrEqual(4.5);
  },
);

test("no colour looks as another", async () => {
  const means = new Map<Colour, Dot>();
  for (const colour of COLOURS) {
    // One picture at a time: each is of the same page.
    // oxlint-disable-next-line no-await-in-loop
    const dots = await dotsOf(await draw(colour, false));
    const mean = (part: 0 | 1 | 2): number => dots.reduce((sum, dot) => sum + dot[part], 0) / dots.length;
    means.set(colour, [mean(0), mean(1), mean(2)]);
  }
  const alike = [...means].flatMap(([one, [red, green, blue]], at) =>
    [...means]
      .slice(at + 1)
      .filter(([, other]) => Math.hypot(red - other[0], green - other[1], blue - other[2]) < 35)
      .map(([another]) => [one, another]),
  );
  expect(alike).toEqual([]);
});

test("a solid leans towards the pointer, the most at its edge, and no more the further this goes", async () => {
  const { container } = await render(Slab, { name: "Atlas", colour: "azure" });
  const solid = container.firstElementChild;
  if (solid === null) throw new Error("the solid is not there");
  const { left, top, width, height } = solid.getBoundingClientRect();
  const values = (): number[] =>
    ["--lean-x", "--lean-y", "--open"].map((name) => Number(getComputedStyle(solid).getPropertyValue(name)));
  /** From its middle, where its edge is at 1. */
  const pointAt = (right: number, down: number): void => {
    const at = { clientX: left + (width / 2) * (1 + right), clientY: top + (height / 2) * (1 + down) };
    dispatchEvent(new PointerEvent("pointermove", at));
  };
  // It takes a moment to come there.
  pointAt(0, 0);
  await expect.poll(values).toEqual([0, 0, 1]);
  pointAt(1, 0);
  await expect.poll(values).toEqual([24, 0, 1]);
  pointAt(0, 1);
  await expect.poll(values).toEqual([0, -24, 1]);
  pointAt(-1, 0);
  await expect.poll(values).toEqual([-24, 0, 1]);
  // Half the way to where it lies flat.
  pointAt(2.35, 0);
  await expect.poll(values).toEqual([12, 0, 0]);
  pointAt(3.7, 0);
  await expect.poll(values).toEqual([0, 0, 0]);
  pointAt(1, 0);
  await expect.poll(values).toEqual([24, 0, 1]);
  document.documentElement.dispatchEvent(new PointerEvent("pointerleave"));
  await expect.poll(values).toEqual([0, 0, 0]);
});

test("the folder of the home is whole: its back, three sheets and its front, with the sign of git", async () => {
  const { container } = await render(HomeFolder);
  const parts = [...container.querySelectorAll<HTMLElement>(":scope > * > * > *")];
  expect(parts.map(({ offsetWidth, offsetHeight }) => [offsetWidth, offsetHeight])).toEqual([
    [92, 74],
    [72, 64],
    [72, 64],
    [72, 64],
    [94, 58],
  ]);
  expect(parts.at(-1)?.querySelector("svg")).not.toBeNull();
});

/** How far to the front each part of a solid stands, in pixels. */
const depthsOf = (container: HTMLElement): number[] =>
  [...container.querySelectorAll(":scope > * > * > *")].map((part) =>
    parseFloat(getComputedStyle(part).translate.split(" ")[2] ?? "0"),
  );

test.for([9, 16, 24])("the parts of a solid stand one before the other with letters of %i pixels", async (letters) => {
  document.documentElement.style.fontSize = `${letters}px`;
  const folder = depthsOf((await render(HomeFolder)).container);
  expect(folder).toEqual([0, 3, 6, 9, 14].map((depth) => (depth * letters) / 16));
  const slab = depthsOf((await render(Slab, { name: "Atlas", colour: "azure" })).container);
  expect(slab).toEqual([-16, -14, -12, -10, -8, -6, -4, -2, 0].map((depth) => (depth * letters) / 16));
});
