// What stands over the title of a page leans towards a pointer that is near. `solid`, of `app.css`, draws it.

import type { Attachment } from "svelte/attachments";
import { on } from "svelte/events";
import { prefersReducedMotion } from "svelte/motion";

/** In pixels from its middle: from there on it leans, it opens, and it leans no more the further the pointer goes. */
const NEAR = 170;
const OPENS = 84;
const EDGE = 46;
/** In degrees, at its edge. */
const MOST = 17;

/** In degrees, to the right and up, for a pointer that is this far from the middle. */
function leanAt(right: number, down: number): { x: number; y: number } {
  const far = Math.hypot(right, down);
  const near = Math.min(1, Math.max(0, (NEAR - far) / (NEAR - EDGE)));
  const most = (MOST * near * near * (3 - 2 * near)) / Math.max(EDGE, far);
  return { x: right * most, y: -down * most };
}

export const leans: Attachment<HTMLElement> = (solid) => {
  let isFlat = true;

  function lean(x: number, y: number, open: 0 | 1): void {
    // Most moves are far from it, and change nothing.
    const willBeFlat = x === 0 && y === 0 && open === 0;
    if (isFlat && willBeFlat) return;
    isFlat = willBeFlat;
    solid.style.setProperty("--lean-x", x.toFixed(2));
    solid.style.setProperty("--lean-y", y.toFixed(2));
    solid.style.setProperty("--open", String(open));
  }

  const offMove = on(window, "pointermove", ({ pointerType, clientX, clientY }) => {
    if (pointerType === "touch" || prefersReducedMotion.current) return;
    const { left, top, width, height } = solid.getBoundingClientRect();
    const right = clientX - left - width / 2;
    const down = clientY - top - height / 2;
    const { x, y } = leanAt(right, down);
    lean(x, y, Math.hypot(right, down) < OPENS ? 1 : 0);
  });
  const offLeave = on(document.documentElement, "pointerleave", () => lean(0, 0, 0));
  return () => {
    offMove();
    offLeave();
  };
};
