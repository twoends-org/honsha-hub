// What is new, as a page or a theme, is uncovered by a circle that grows over what was there. `app.css` says how it grows.

import { prefersReducedMotion } from "svelte/motion";
import { type Box, type Point, waveIn } from "./wave.ts";

/** Not where less movement is asked for, nor in a browser that cannot draw both: there what is new is shown at once. */
export const canUncover = (): boolean =>
  !prefersReducedMotion.current && "ViewTransition" in globalThis && "types" in ViewTransition.prototype;

interface Uncovered {
  /** By this name the styles say which part of the page is drawn twice. */
  what: "page" | "theme";
  from: Point;
  /** The part of the window that the circle goes over, once what is new is there. */
  over: () => Box;
  change: () => Promise<void> | void;
}

/** Ends once nothing of what was there is left. */
export async function uncover({ what, from, over, change }: Uncovered): Promise<void> {
  const update = async (): Promise<void> => {
    await change();
    const { x, y, reach } = waveIn(over(), from);
    const { style } = document.documentElement;
    style.setProperty("--wave-x", `${x}px`);
    style.setProperty("--wave-y", `${y}px`);
    style.setProperty("--wave-reach", String(reach));
  };
  await document.startViewTransition({ types: [what], update }).finished;
}
