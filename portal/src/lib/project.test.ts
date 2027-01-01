// Tests of the colours of the projects: which one each has among the others.

import { expect, test } from "vitest";
import { COLOURS, withColours } from "./project.ts";

const named = (count: number, of: string): { name: string; standing: "good" }[] =>
  Array.from({ length: count }, (_, at) => ({ name: `${of}-${at}`, standing: "good" }));
const coloursOf = (...given: Parameters<typeof withColours>): string[] =>
  withColours(...given).map(({ colour }) => colour);

test.for(["shop", "a", "Zebra", "über"])("no two of the first twelve have the same colour: %s", (of) => {
  expect(new Set(coloursOf(named(12, of)))).toEqual(new Set(COLOURS));
});

test("one that is added at the end changes no other's", () => {
  const all = named(30, "shop");
  const colours = coloursOf(all);
  for (let count = 1; count < all.length; count += 1)
    expect(coloursOf(all.slice(0, count))).toEqual(colours.slice(0, count));
});

test("past twelve they begin again, and the next twelve differ too", () => {
  const colours = coloursOf(named(24, "shop"));
  expect(new Set(colours.slice(12))).toEqual(new Set(COLOURS));
});

test("the name says which colour a project has where nobody took it, and the rest of it stays as it is", () => {
  const [alone] = withColours([{ name: "Atlas", standing: "due" }]);
  expect(alone).toMatchObject({ name: "Atlas", standing: "due" });
  expect(coloursOf([...named(1, "x"), { name: "Atlas", standing: "due" }])).toContain(alone?.colour);
  expect(new Set(named(40, "shop").flatMap((one) => coloursOf([one]))).size).toBeGreaterThan(8);
});
