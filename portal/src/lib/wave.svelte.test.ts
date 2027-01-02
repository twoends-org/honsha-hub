// Tests in a browser of the point where a link was chosen.

import { afterEach, expect, test } from "vitest";
import { chosenAt } from "./wave.ts";

afterEach(() => document.documentElement.removeAttribute("style"));

/** Where the click was, on a link of 200 by 40 pixels whose corner is at 100, 50. */
function chosenBy(click: MouseEvent): ReturnType<typeof chosenAt> {
  const link = document.createElement("a");
  link.style.cssText = "position: fixed; left: 100px; top: 50px; width: 200px; height: 40px";
  const words = document.createElement("span");
  link.append(words);
  document.body.append(link);
  let chosen = { x: -1, y: -1 };
  link.addEventListener("click", (event) => (chosen = chosenAt(event)));
  words.dispatchEvent(click);
  link.remove();
  return chosen;
}

test("a link that was pointed at was chosen at that point", () => {
  const click = new PointerEvent("click", {
    bubbles: true,
    pointerType: "mouse",
    detail: 1,
    clientX: 120,
    clientY: 60,
  });
  expect(chosenBy(click)).toEqual({ x: 120, y: 60 });
});

test("one that no pointer chose was so in its middle, as by keyboard, also where the browser counts that as a click", () => {
  expect(chosenBy(new PointerEvent("click", { bubbles: true, detail: 0 }))).toEqual({ x: 200, y: 70 });
  // As Firefox does.
  expect(chosenBy(new PointerEvent("click", { bubbles: true, detail: 1 }))).toEqual({ x: 200, y: 70 });
});

test.for([
  ["16px", 676],
  ["24px", 664],
] as const)("one in the menu of a phone was chosen behind its pill, with letters of %s", ([letters, y]) => {
  document.documentElement.style.fontSize = letters;
  const menu = document.createElement("dialog");
  menu.style.cssText = "display: block; position: fixed; margin: 0; padding: 0; border: 0; inset: 100px auto auto 10px";
  menu.style.width = "340px";
  menu.style.height = "600px";
  document.body.append(menu);
  let chosen = { x: -1, y: -1 };
  menu.addEventListener("click", (event) => (chosen = chosenAt(event)));
  menu.click();
  menu.remove();
  expect(chosen).toEqual({ x: 180, y });
});
