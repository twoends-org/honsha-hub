// Tests of `machine apply` where the machine holds a read-only file: Windows lets nothing replace one, and Linux does.

import assert from "node:assert/strict";
import { chmodSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { refusal as refusalOf } from "../../base/testing.ts";
import { apply, OUTSIDE, RULES, SETTINGS, setUp, shown } from "./apply-testing.ts";
import { machineApply } from "./apply.ts";

const windows = process.platform === "win32";

const MINE = "# Mine\n";

test(
  "on Windows, where a file to replace is read-only it writes nothing, not even the others, and names it",
  { skip: !windows },
  () => {
    const { hub, claude, at } = setUp({ "CLAUDE.md": RULES, "settings.json": SETTINGS }, { "settings.json": "{}\n" });
    const { sign } = shown(hub, claude);
    chmodSync(join(claude, "settings.json"), 0o444);
    // The line that writes, given before the file was read-only, writes no more than the first step.
    for (const given of [undefined, sign])
      assert.equal(
        refusalOf(() => machineApply(hub, claude, OUTSIDE, () => {}, given)),
        "nothing was written: this machine holds a read-only file, which Windows lets nothing replace until the person " +
          `makes it writable: ${at("settings.json")}. The person looks at what is there and moves it away, or takes what ` +
          "the home keeps in its place out of the home, and runs this again",
      );
    assert.deepEqual(readdirSync(claude), ["settings.json"]);
    assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), "{}\n");

    chmodSync(join(claude, "settings.json"), 0o666);
    apply(hub, claude);
    assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), SETTINGS);
    assert.equal(readFileSync(join(claude, "CLAUDE.md"), "utf8"), RULES);
  },
);

test("a read-only folder in the place of a file is named as a folder alone", () => {
  const { hub, claude, at } = setUp({ "CLAUDE.md": RULES });
  mkdirSync(join(claude, "CLAUDE.md"));
  chmodSync(join(claude, "CLAUDE.md"), 0o555);
  assert.ok(
    refusalOf(() => machineApply(hub, claude, OUTSIDE, () => {})).startsWith(
      `nothing was written: this machine holds a folder where the home keeps a file: ${at("CLAUDE.md")}. The person `,
    ),
  );
});

test("a read-only file that is as the home holds it stops nothing", () => {
  const { hub, claude } = setUp({ "CLAUDE.md": RULES, "settings.json": SETTINGS }, { "settings.json": SETTINGS });
  chmodSync(join(claude, "settings.json"), 0o444);
  apply(hub, claude);
  assert.equal(readFileSync(join(claude, "CLAUDE.md"), "utf8"), RULES);
});

test("elsewhere than on Windows a read-only file is replaced as any other", { skip: windows }, () => {
  const { hub, claude } = setUp({ "CLAUDE.md": RULES }, { "CLAUDE.md": MINE });
  chmodSync(join(claude, "CLAUDE.md"), 0o444);
  apply(hub, claude);
  assert.equal(readFileSync(join(claude, "CLAUDE.md"), "utf8"), RULES);
  assert.equal(readFileSync(join(claude, "CLAUDE.md.hub.bak"), "utf8"), MINE);
});
