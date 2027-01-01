// The menu at the side, whole or folded to its icons. `<html>` says which, as the server wrote it or as it was chosen since,
// and the variant `folded` of `app.css` goes by it. `kept.ts` says how the choice is kept.

import { cookieOf } from "./kept.ts";

export const MENU_COOKIE = "honsha-menu";

export const foldIn = (held: string | undefined): "folded" | "" => (held === "folded" ? held : "");

/** On a narrow window, where the menu is not at the side, it is whole. The width is `wide`'s, of `app.css`. */
export const isFolded = (): boolean =>
  document.documentElement.dataset.menu === "folded" && matchMedia("(width >= 56.25rem)").matches;

export function fold(): void {
  const word = isFolded() ? "" : "folded";
  document.documentElement.dataset.menu = word;
  document.cookie = cookieOf(MENU_COOKIE, word);
}

const isMac = (): boolean => navigator.platform.startsWith("Mac");

export const keyOfFold = (): string => (isMac() ? "⌘B" : "Ctrl+B");

export function isKeyOfFold({ key, ctrlKey, metaKey, shiftKey, altKey }: KeyboardEvent): boolean {
  const [held, other] = isMac() ? [metaKey, ctrlKey] : [ctrlKey, metaKey];
  return held && !other && !shiftKey && !altKey && key.toLowerCase() === "b";
}
