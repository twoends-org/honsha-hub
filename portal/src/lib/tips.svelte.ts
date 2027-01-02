// The one tooltip of the menu, which goes from one thing to the next. `Tip.svelte` shows it. It says in words what an icon
// shows, for who points at it or comes to it by keyboard: for a screen reader the thing itself has them.

import type { Attachment } from "svelte/attachments";
import { on } from "svelte/events";
import { isWide } from "./fold.ts";

export interface Said {
  words: string;
  /** What to press for the same. */
  keys?: string;
  /** Beside the thing, where the menu is folded, or over it. */
  side: "right" | "above";
}
interface Shown extends Said {
  /** In pixels of the window, where the tooltip begins. */
  x: number;
  y: number;
}

/** In thousandths of a second. Long enough to go from the thing to its tooltip, which may be read at ease. */
const LEAVES = 140;
const COMES = { right: 60, above: 320 };

export class Tips {
  shown = $state.raw<Shown | null>(null);
  #later: ReturnType<typeof setTimeout> | undefined;

  /** For the thing that it is put on. Null is no tooltip, as long as the words stand beside the icon. */
  of(says: () => Said | null): Attachment<HTMLElement> {
    return (thing) => {
      const come = (): void => {
        const said = says();
        // In the menu of a phone every word stands there.
        if (said === null || !isWide()) return;
        this.#after(this.shown === null ? COMES[said.side] : 0, () => {
          const { left, right, top, bottom } = thing.getBoundingClientRect();
          const place = said.side === "right" ? { x: right + 11, y: (top + bottom) / 2 } : { x: left, y: top - 9 };
          this.shown = { ...said, ...place };
        });
      };
      const offs = [
        on(thing, "pointerenter", ({ pointerType }) => {
          if (pointerType !== "touch") come();
        }),
        on(thing, "pointerleave", () => this.leave()),
        on(thing, "focus", () => {
          if (thing.matches(":focus-visible")) come();
        }),
        on(thing, "blur", () => this.leave()),
        on(thing, "click", () => this.close()),
      ];
      return () => {
        for (const off of offs) off();
        this.close();
      };
    };
  }

  stay(): void {
    clearTimeout(this.#later);
  }

  leave(): void {
    this.#after(LEAVES, () => (this.shown = null));
  }

  close(): void {
    clearTimeout(this.#later);
    this.shown = null;
  }

  #after(wait: number, then: () => void): void {
    clearTimeout(this.#later);
    this.#later = setTimeout(then, wait);
  }
}
