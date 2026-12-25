// What the tests of the trackers share: what each tracker gives the tests that every one passes, and a tracker that keeps
// the things to do in memory, for the tests of what uses one.

import type { Kept, Tracker } from "./module.ts";

/** A thing to do as a test gives it: an open one of normal priority, where it says nothing else. */
export type Given = Pick<Kept, "number" | "title"> & Partial<Kept>;

/** What the module of a tracker gives the tests that every one passes: its `testing.ts` exports one as `EXAMPLES`. */
export interface TrackerExamples {
  /**
   * Addresses of remotes that are of the host. A home of the tests has the first as its `origin`. None where the host
   * keeps no repository, and a home names the tracker in its settings.
   */
  addresses: string[];
  /** Addresses that look like the host's and are not. */
  others: string[];
  /**
   * A program that stands in for the host's own, with no host behind it: it holds what is given, and besides a number
   * that is of something else than a thing to do, as a pull request.
   */
  standIn(given: Given[], taken: number): readonly string[];
  /** The same for a place that anyone can read, or null where the host has no such place, as a tool for one person's tasks. */
  inPublic: ((given: Given[]) => readonly string[]) | null;
}

/** A thing to do, whole. */
export const kept = ({ number, title, ...more }: Given): Kept => ({
  number,
  title,
  text: "Depends on: none\n",
  project: null,
  priority: "normal",
  started: false,
  closed: null,
  marks: [],
  ...more,
});

/** The day on which the tracker in memory closes what it is told to close. */
const CLOSED_ON = "2026-12-11";

/** A tracker in memory, which says what it was asked to write, in order. */
export function memoryTracker(
  given: Given[],
  { taken = [], late, failing }: { taken?: number[]; late?: Given[]; failing?: keyof Tracker } = {},
): Tracker & { items: Kept[]; written: string[]; asked: () => number } {
  const items = given.map(kept);
  const written: string[] = [];
  let asked = 0;
  const ask = (what: keyof Tracker): void => {
    asked += 1;
    if (failing === what) throw new Error("the host did not answer");
  };
  const replace = (number: number, changes: Partial<Kept>): void => {
    const at = items.findIndex((each) => each.number === number);
    items[at] = { ...(items[at] as Kept), ...changes };
  };
  return {
    items,
    written,
    asked: () => asked,
    place: "the things to do of a test",
    read(which) {
      ask("read");
      // A host's list may follow a write by a moment: `late` is what it still answers then.
      return (late?.map(kept) ?? items).filter(({ closed }) => which === "all" || closed === null);
    },
    one(number) {
      ask("one");
      if (taken.includes(number)) return null;
      const found = items.find((each) => each.number === number);
      if (found === undefined) throw new Error("not found");
      return found;
    },
    open(item) {
      ask("open");
      const number = Math.max(0, ...taken, ...items.map((each) => each.number)) + 1;
      items.push(kept({ ...item, number }));
      written.push(`open ${number} ${item.project} ${item.priority}`);
      return number;
    },
    change({ number }, changes) {
      ask("change");
      replace(number, changes);
      written.push(`change ${number} ${JSON.stringify(changes)}`);
    },
    close({ number }, done) {
      ask("close");
      replace(number, { closed: { day: CLOSED_ON, done } });
      written.push(`close ${number} ${done ? "done" : "dropped"}`);
    },
  };
}
