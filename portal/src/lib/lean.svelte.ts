// What stands over the title of a page leans towards a pointer that is near, and follows the finger that is put on it.
// `solid`, of `app.css`, draws it.

import type { Attachment } from "svelte/attachments";
import { on } from "svelte/events";
import { prefersReducedMotion, Spring } from "svelte/motion";

/** In pixels from its middle: from there on it leans, it opens, and it leans no more the further the pointer goes. */
const NEAR = 170;
const OPENS = 84;
const EDGE = 46;
/** In degrees, at its edge. */
const MOST = 24;
const FOLLOWS = { stiffness: 0.15, damping: 0.8 };
/** A pointer goes away little by little, and a finger all at once from where it leans most: so it takes its time. */
const SWINGS_BACK = { stiffness: 0.012, damping: 0.18 };

/** In degrees, to the right and up, for a pointer that is this far from the middle. */
function leanAt(right: number, down: number, isHeld: boolean): { x: number; y: number } {
  const far = Math.hypot(right, down);
  const near = isHeld ? 1 : Math.min(1, Math.max(0, (NEAR - far) / (NEAR - EDGE)));
  const most = (MOST * near * near * (3 - 2 * near)) / Math.max(EDGE, far);
  return { x: right * most, y: -down * most };
}

export const leans: Attachment<HTMLElement> = (solid) => {
  // No transition: a finger that is held still trembles, and at each move one would begin again. Safari shows none of it then.
  const turned = new Spring({ x: 0, y: 0 }, FOLLOWS);
  let isFlat = true;

  $effect(() => {
    const { x, y } = turned.current;
    solid.style.setProperty("--lean-x", x.toFixed(2));
    solid.style.setProperty("--lean-y", y.toFixed(2));
  });

  function lean(x: number, y: number, open: 0 | 1, { stiffness, damping } = FOLLOWS): void {
    // Most moves are far from it, and change nothing.
    const willBeFlat = x === 0 && y === 0 && open === 0;
    if (isFlat && willBeFlat) return;
    isFlat = willBeFlat;
    Object.assign(turned, { stiffness, damping });
    turned.target = { x, y };
    solid.style.setProperty("--open", String(open));
  }

  function follow({ pointerType, clientX, clientY, target }: PointerEvent): void {
    // A finger goes on moving what it was put on, wherever it goes.
    const isHeld = pointerType === "touch";
    if (prefersReducedMotion.current || (isHeld && !(target instanceof Node && solid.contains(target)))) return;
    const { left, top, width, height } = solid.getBoundingClientRect();
    const right = clientX - left - width / 2;
    const down = clientY - top - height / 2;
    const { x, y } = leanAt(right, down, isHeld);
    lean(x, y, isHeld || Math.hypot(right, down) < OPENS ? 1 : 0);
  }
  function letGo({ pointerType }: PointerEvent): void {
    if (pointerType === "touch") lean(0, 0, 0, SWINGS_BACK);
  }

  const offs = [
    on(window, "pointermove", follow),
    on(solid, "pointerdown", follow),
    on(solid, "pointerup", letGo),
    on(solid, "pointercancel", letGo),
    on(document.documentElement, "pointerleave", () => lean(0, 0, 0)),
  ];
  return () => {
    for (const off of offs) off();
  };
};
