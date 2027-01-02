// What is new, as a page or a theme, is uncovered by a circle that grows over what was there. `transitions.css` says how it grows.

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

let last: ViewTransition | null = null;

/** Ends once nothing of what was there is left. */
export async function uncover({ what, from, over, change }: Uncovered): Promise<void> {
  const { dataset } = document.documentElement;
  const update = async (): Promise<void> => {
    await change();
    dataset.uncovers = what;
    const { x, y, reach } = waveIn(over(), from);
    const { style } = document.documentElement;
    style.setProperty("--wave-x", `${x}px`);
    style.setProperty("--wave-y", `${y}px`);
    style.setProperty("--wave-reach", String(reach));
  };
  const passing = document.startViewTransition({ types: [what], update });
  last = passing;
  // The browser may give the circle up, as where the window turns meanwhile, and shows what is new at once: no fault of ours.
  // Where the change itself fails, `finished` says so.
  passing.ready.catch(() => null);
  try {
    await passing.finished;
  } finally {
    // Another may pass already, and has it still.
    if (last === passing) delete dataset.uncovers;
  }
}
