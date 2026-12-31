// What every tracker does, whichever it is: a module that gives a `tracker` passes these with the examples of its own
// `testing.ts`. `docs/trackers.md` says how one is made.

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { PRIORITIES, type Kept, type Tracker } from "../base/module.ts";
import { PLUGIN_ROOT } from "../base/paths.ts";
import { allModules } from "../base/registry.ts";
import { git, hubOf, refusal } from "../base/testing.ts";
import { trackerModule, trackerOf, trackers } from "../modules/backlog/tracker.ts";
import type { TrackerExamples } from "../base/tracker-testing.ts";

const known = trackers(allModules());

test("the plugin holds a tracker, and a home whose repository is on no host that it knows is told so", () => {
  assert.ok(known.length > 0);
  const hub = hubOf([]);
  assert.match(
    refusal(() => trackerModule(hub)),
    /has no remote `origin` on one that this honsha-hub knows/,
  );
  git(hub, "remote", "add", "origin", "https://someone:a-token@example.invalid/a-hub.git");
  const said = refusal(() => trackerModule(hub));
  assert.match(said, /docs\/trackers\.md/);
  assert.match(said, /an alias of ssh, the `ssh` on the PATH has to say which host that is, by `ssh -G <alias>`/);
  assert.ok(!said.includes("a-token"), said);
  assert.match(
    refusal(() => trackerModule(hubOf([], { tracker: "nowhere" }))),
    /^honsha-hub\.json: `tracker` names no module/,
  );
});

for (const tracker of known) {
  describe(`the tracker \`${tracker.name}\``, async () => {
    const file = join(PLUGIN_ROOT, "modules", tracker.name, "testing.ts");
    assert.ok(existsSync(file), `modules/${tracker.name}/testing.ts holds the tracker's examples`);
    const { EXAMPLES } = (await import(pathToFileURL(file).href)) as { EXAMPLES: TrackerExamples };

    /** A tracker that has no address is named in the home's settings. */
    const [first] = EXAMPLES.addresses;
    const hubThere = (modulesOff: string[] = []): string => {
      const hub = hubOf([], { modulesOff, ...(first === undefined ? { tracker: tracker.name } : {}) });
      if (first !== undefined) git(hub, "remote", "add", "origin", first);
      return hub;
    };

    const at = (given: Parameters<TrackerExamples["standIn"]>[0], taken = 9): ReturnType<typeof trackerOf> =>
      trackerOf(hubThere(), { tracker: EXAMPLES.standIn(given, taken) });

    test("it knows its own addresses, and no other tracker takes them", () => {
      assert.ok(EXAMPLES.others.length > 0);
      for (const address of EXAMPLES.addresses)
        assert.deepEqual(
          known.filter(({ holds }) => holds(address)).map(({ name }) => name),
          [tracker.name],
          address,
        );
      for (const address of EXAMPLES.others) assert.equal(tracker.holds(address), false, address);
      assert.notEqual(tracker.label, "");
    });

    test("a home on the host keeps its things to do there, also where its settings name it, and not where it is off", () => {
      assert.equal(trackerModule(hubThere()).name, tracker.name);
      assert.equal(trackerModule(hubOf([], { tracker: tracker.name })).name, tracker.name);
      assert.notEqual(
        refusal(() => trackerModule(hubThere([tracker.name]))),
        "",
      );
    });

    test("what is opened is read back as it was given, with the signs that a shell would read", () => {
      const kept = at([]);
      assert.match(kept.place, /\S/);
      assert.deepEqual(kept.read("all"), []);
      for (const priority of PRIORITIES) {
        const title = `Sell "the first" & $HOME, ${priority}`;
        const text = "Depends on: none\n\nBefore the fair, in $HOME and `date`.\n";
        const { number, readers } = kept.open({ title, text, project: "paint-shop", priority });
        assert.match(readers, /\S/);
        const found = kept.one(number) as Kept;
        assert.deepEqual(
          { ...found, marks: [], text: found.text.trimEnd(), openedBy: null },
          {
            number,
            title,
            text: text.trimEnd(),
            project: "paint-shop",
            priority,
            started: false,
            closed: null,
            marks: [],
            openedBy: null,
          },
        );
        assert.ok(found.openedBy === null || /\S/.test(found.openedBy));
      }
      assert.equal(kept.read("open").length, PRIORITIES.length);
    });

    const { inPublic } = EXAMPLES;
    // Where the host has no place that anyone can read the test is left out, and not passed over: the container fails
    // on one that runs nowhere.
    if (inPublic !== null)
      test("nothing is opened or rewritten where anyone can read it, and what is there is read, marked, closed and opened again", () => {
        const kept = trackerOf(hubThere(), { tracker: inPublic([{ number: 1, title: "One", project: "shop" }]) });
        assert.throws(() => kept.open({ title: "Two", text: "", project: "shop", priority: "normal" }));
        assert.equal(kept.read("all").length, 1);
        const item = kept.one(1) as Kept;
        for (const changes of [{ title: "Two" }, { text: "Two" }, { project: "blog" }])
          assert.throws(() => kept.rewrite(item, changes));
        assert.deepEqual(kept.one(1), item);
        kept.change(kept.one(1) as Kept, { started: true });
        kept.close(kept.one(1) as Kept, true);
        assert.equal(kept.one(1)?.closed?.done, true);
        kept.reopen(kept.one(1) as Kept);
        assert.equal(kept.one(1)?.closed, null);
      });

    /** What is asked back of one, but for its marks, which are the host's own. */
    const heldBy = (kept: Tracker, number: number): Partial<Kept> => {
      const { title, text, project, priority, started, closed } = kept.one(number) as Kept;
      return { title, text: text.trimEnd(), project, priority, started, closed };
    };

    test("the title, the text and the project are rewritten, each alone or together, and the rest stays", () => {
      const kept = at([
        { number: 1, title: "One", text: "First.", project: "shop", priority: "high", started: true },
        { number: 2, title: "Of no project" },
      ]);
      const stood = heldBy(kept, 1);
      const rewrite = (number: number, changes: Parameters<typeof kept.rewrite>[1]): unknown => {
        assert.match(kept.rewrite(kept.one(number) as Kept, changes), /\S/);
        return heldBy(kept, number);
      };
      const title = 'Sell "the first" & $HOME';
      assert.deepEqual(rewrite(1, { title }), { ...stood, title });
      const text = "Depends on: #2\n\nBefore the fair, in $HOME and `date`.";
      assert.deepEqual(rewrite(1, { text }), { ...stood, title, text });
      assert.deepEqual(rewrite(1, { project: "paint-shop" }), { ...stood, title, text, project: "paint-shop" });
      const all = { title: "Again", text: "Second.", project: "blog" };
      assert.deepEqual(rewrite(1, all), { ...stood, ...all });
      assert.equal((rewrite(2, { project: "shop" }) as Kept).project, "shop");
      assert.equal(kept.read("all").length, 2);
    });

    test("what is another by now than it was read, or is closed, is not written over", () => {
      const kept = at([{ number: 1, title: "One", text: "First.", project: "shop" }]);
      for (const changes of [{ title: "Two" }, { text: "Second." }, { project: "blog" }]) {
        const read = kept.one(1) as Kept;
        kept.rewrite(read, changes);
        const stands = heldBy(kept, 1);
        assert.throws(() => kept.rewrite(read, { title: "Mine", text: "Mine.", project: "mine" }), /changed since/);
        assert.deepEqual(heldBy(kept, 1), stands);
      }
      const read = kept.one(1) as Kept;
      // Neither the priority nor a start is written over by a rewriting.
      kept.change(read, { priority: "high", started: true });
      kept.rewrite(read, { title: "Three" });
      assert.deepEqual([kept.one(1)?.priority, kept.one(1)?.started], ["high", true]);
      const open = kept.one(1) as Kept;
      kept.close(open, true);
      assert.throws(() => kept.rewrite(open, { title: "Four" }), /changed since/);
    });

    test("what was closed is opened again, with all that it held", () => {
      const kept = at([{ number: 1, title: "One", text: "First.", project: "shop", priority: "low" }]);
      const stood = heldBy(kept, 1);
      for (const done of [true, false]) {
        kept.close(kept.one(1) as Kept, done);
        kept.reopen(kept.one(1) as Kept);
        assert.deepEqual(heldBy(kept, 1), stood);
      }
    });

    test("a priority and a start are given and taken away, each without the other", () => {
      const kept = at([{ number: 1, title: "Sell the first book", project: "shop" }]);
      const change = (changes: Parameters<typeof kept.change>[1]): unknown[] => {
        kept.change(kept.one(1) as Kept, changes);
        const { priority, started, project } = kept.one(1) as Kept;
        return [priority, started, project];
      };
      assert.deepEqual(change({ started: true }), ["normal", true, "shop"]);
      assert.deepEqual(change({ priority: "high" }), ["high", true, "shop"]);
      assert.deepEqual(change({ priority: "low" }), ["low", true, "shop"]);
      assert.deepEqual(change({ started: false }), ["low", false, "shop"]);
      assert.deepEqual(change({ priority: "normal" }), ["normal", false, "shop"]);
    });

    test("a close says whether the thing was done, and what is closed is among all and not among the open ones", () => {
      const closed = { day: "2026-12-10", done: true };
      const kept = at([
        { number: 1, title: "One", project: "shop" },
        { number: 2, title: "Two" },
        { number: 3, title: "Closed before", closed },
      ]);
      kept.close(kept.one(1) as Kept, true);
      kept.close(kept.one(2) as Kept, false);
      assert.deepEqual(kept.read("open"), []);
      assert.deepEqual(
        kept
          .read("all")
          .toSorted((one, other) => one.number - other.number)
          .map((each) => each.closed?.done),
        [true, false, true],
      );
      assert.deepEqual(kept.one(3)?.closed, closed);
      assert.match(kept.one(1)?.closed?.day ?? "", /^\d{4}-\d{2}-\d{2}$/);
      assert.equal(kept.one(2)?.project, null);
    });

    test("a number that the host gave to something else is null, is in no list, and one of nothing is an error", () => {
      const kept = at([{ number: 1, title: "One" }], 9);
      assert.equal(kept.one(9), null);
      assert.deepEqual(
        kept.read("all").map(({ number }) => number),
        [1],
      );
      assert.throws(() => kept.one(7));
    });
  });
}
