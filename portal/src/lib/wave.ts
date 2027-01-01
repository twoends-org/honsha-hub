// Where the wave that opens a page begins, and how far it goes. The circle that turns the theme is one too.

export interface Point {
  x: number;
  y: number;
}

export type Box = Pick<DOMRect, "left" | "top" | "right" | "bottom">;

export const middleOf = ({ left, top, right, bottom }: Box): Point => ({
  x: (left + right) / 2,
  y: (top + bottom) / 2,
});

/** Past the last corner, where the coloured edge of the wave goes out of sight. */
const EDGE = 60;

/** The point of the click, or the middle of the link where no pointer chose it: by keyboard a click has no place. */
export function chosenAt(event: MouseEvent): Point {
  const { clientX, clientY, target } = event;
  const pointed = event instanceof PointerEvent && event.pointerType !== "";
  const link = !pointed && target instanceof Element ? target.closest("a") : null;
  return link === null ? { x: clientX, y: clientY } : middleOf(link.getBoundingClientRect());
}

/** From the point of the box that is the nearest to where the page was chosen, as the box counts it. */
export function waveIn({ left, top, right, bottom }: Box, chosen: Point): Point & { reach: number } {
  const width = right - left;
  const height = bottom - top;
  const x = Math.min(Math.max(chosen.x - left, 0), width);
  const y = Math.min(Math.max(chosen.y - top, 0), height);
  return { x, y, reach: Math.hypot(Math.max(x, width - x), Math.max(y, height - y)) + EDGE };
}
