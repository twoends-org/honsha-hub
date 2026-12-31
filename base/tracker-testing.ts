// What the tests of the trackers share: what each tracker gives the tests that every one passes, and a tracker that keeps
// the things to do in memory, for the tests of what uses one.

import { type Kept, refuseChanged, type Tracker } from "./module.ts";

export type Given = Pick<Kept, "number" | "title"> & Partial<Kept>;

/** What the `testing.ts` of a tracker's module exports as `EXAMPLES`, for the tests that every tracker passes. */
export interface TrackerExamples {
  /**
   * Addresses of remotes that are of the host, the first for the `origin` of a test's home. None where the host keeps
   * no repository: the home's settings then name the tracker.
   */
  addresses: string[];
  /** Addresses that look like the host's and are not. */
  others: string[];
  /**
   * A program that stands in for the host's own and holds what is given. The number `taken` is of something else than a
   * thing to do, as a pull request.
   */
  standIn(given: Given[], taken: number): readonly string[];
  /** The same for a place that anyone can read, or null where the host has no such place, as a tool for one person's tasks. */
  inPublic: ((given: Given[]) => readonly string[]) | null;
}

export const kept = ({ number, title, ...more }: Given): Kept => ({
  number,
  title,
  text: "Depends on: none\n",
  project: null,
  priority: "normal",
  started: false,
  closed: null,
  marks: [],
  openedBy: "someone",
  ...more,
});

const CLOSED_ON = "2026-12-11";

const READERS = "whoever runs the test";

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
      return { number, readers: READERS };
    },
    change({ number }, changes) {
      ask("change");
      replace(number, changes);
      written.push(`change ${number} ${JSON.stringify(changes)}`);
    },
    rewrite(item, changes) {
      ask("rewrite");
      refuseChanged(items.find(({ number }) => number === item.number) ?? null, item);
      replace(item.number, changes);
      written.push(`rewrite ${item.number} ${Object.keys(changes).join(" ")}`);
      return READERS;
    },
    close({ number }, done) {
      ask("close");
      replace(number, { closed: { day: CLOSED_ON, done } });
      written.push(`close ${number} ${done ? "done" : "dropped"}`);
    },
    reopen({ number }) {
      ask("reopen");
      replace(number, { closed: null });
      written.push(`reopen ${number}`);
    },
  };
}
