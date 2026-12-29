// Tests of `machine apply` where the machine holds a read-only file, which Windows lets nothing replace and Linux does, or
// one that the system opens by another name too.

import assert from "node:assert/strict";
import fs, { chmodSync, existsSync, linkSync, mkdirSync, readdirSync, readFileSync, symlinkSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { basename, join } from "node:path";
import { test, type TestContext } from "node:test";
import { refusal as refusalOf, temporaryFolder } from "../../base/testing.ts";
import { apply, OUTSIDE, RULES, SETTINGS, setUp, shown } from "./apply-testing.ts";
import { machineApply } from "./apply.ts";
import { copyLines } from "./set-up.ts";
import { gitleaksThat } from "../../base/gitleaks-testing.ts";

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

const HELD = `${JSON.stringify({ permissions: { deny: ["Bash(gh pr merge *)", "Read(./private/**)"] } })}\n`;

// Another name of the same file, which the folder lists first, is not the one that the system opened.
const LINK = "a link.bak";

for (const [name, beside] of [
  ["settings.JSON", []],
  ["settings.JSON", [LINK]],
  ["SETTIN~1.JSO", []],
  ["SETTIN~1.JSO", [LINK]],
] as const)
  test(`settings that the home keeps as ${name} are held against the file that the system opens so, and replace it under its own name, with ${beside.length} links to it beside it`, (context) => {
    const { hub, claude, at } = setUp({ [name]: SETTINGS }, { "settings.json": HELD });
    if (!existsSync(join(claude, name))) {
      context.skip("this system opens no other file by that name");
      return;
    }
    for (const link of beside) linkSync(join(claude, "settings.json"), join(claude, link));
    const { lines } = shown(hub, claude);
    assert.deepEqual(lines.slice(1, -2), [
      `differs  ${at("settings.json")}, from the home's machine/claude/${name}:`,
      '  permissions.deny lacks "Bash(git push *)"',
      '  permissions.deny also holds "Read(./private/**)"',
    ]);
    apply(hub, claude);
    assert.deepEqual(readdirSync(claude).toSorted(), [...beside, "settings.json", "settings.json.hub.bak"]);
    assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), SETTINGS);
    for (const before of [...beside, "settings.json.hub.bak"])
      assert.equal(readFileSync(join(claude, before), "utf8"), HELD);
    assert.equal(shown(hub, claude).sign, undefined);
  });

/** As a file system that numbers no file, which some shares are. */
function withoutNumbers(context: TestContext): void {
  const real = fs.lstatSync as (...args: unknown[]) => fs.BigIntStats | undefined;
  context.mock.method(fs as unknown as Record<string, typeof real>, "lstatSync", (...args: unknown[]) => {
    const found = real(...args);
    return found === undefined ? undefined : Object.assign(found, { ino: 0n });
  });
  syncBuiltinESMExports();
  context.after(() => {
    context.mock.restoreAll();
    syncBuiltinESMExports();
  });
}

/** As Linux, which gives a name back as it was asked for, in a folder of a disk of Windows too. */
function asAsked(context: TestContext): void {
  context.mock.method(fs.realpathSync, "native", (path: string) => path);
}

/** As Windows on some disks that live in memory. */
function withoutNames(context: TestContext): void {
  context.mock.method(fs.realpathSync, "native", () => {
    throw new Error("EISDIR: illegal operation on a directory, realpath");
  });
}

for (const [where, blind, name] of [
  ["numbers no file", withoutNumbers, "settings.JSON"],
  ["numbers no file", withoutNumbers, "SETTIN~1.JSO"],
  ["gives no name but the one asked for", asAsked, "settings.JSON"],
  ["gives no name", withoutNames, "settings.JSON"],
] as const)
  test(
    `on Windows ${name} is found by its own name, and counted so, where the system ${where}`,
    { skip: !windows },
    (context) => {
      const { hub, claude, at } = setUp({ [name]: SETTINGS }, { "settings.json": HELD });
      if (!existsSync(join(claude, name))) {
        context.skip("this system opens no other file by that name");
        return;
      }
      blind(context);
      assert.match(
        shown(hub, claude).lines.at(-2) ?? "",
        /: 3 of settings\.json, 0 of CLAUDE\.md and 0 of 0 other files\./,
      );
      apply(hub, claude);
      assert.deepEqual(readdirSync(claude).toSorted(), ["settings.json", "settings.json.hub.bak"]);
      assert.equal(readFileSync(at("settings.json"), "utf8"), SETTINGS);
    },
  );

for (const [why, beside] of [
  ["the file has no number", []],
  ["two names have its number", [LINK]],
] as const)
  test(
    `on Windows, where the system gives no name and ${why}, nothing is written, and all else is said`,
    { skip: !windows },
    (context) => {
      const { hub, claude, at } = setUp({ "CLAUDE.md": RULES, "settings.JSON": SETTINGS }, { "settings.json": HELD });
      for (const link of beside) linkSync(join(claude, "settings.json"), join(claude, link));
      asAsked(context);
      if (beside.length === 0) withoutNumbers(context);
      const unknown =
        `machine/claude/settings.JSON: it opens, as ${at("settings.JSON")}, a file that has another name there, and this system ` +
        "does not say which: the person gives both the name that Claude Code reads it by";
      assert.equal(
        refusalOf(() => machineApply(hub, claude, OUTSIDE, () => {})),
        `nothing was written: ${unknown}`,
      );
      assert.deepEqual(readdirSync(claude), [...beside, "settings.json"]);
      assert.equal(readFileSync(at("settings.json"), "utf8"), HELD);

      const { secrets, differs } = copyLines(hub, claude, gitleaksThat({ secret: "gh pr merge" }).command);
      assert.deepEqual(
        secrets.map((each) => each.split(": gitleaks finds a secret")[0]),
        ["wrong    machine/claude/settings.JSON"],
      );
      assert.deepEqual(differs, [
        `missing  ${at("CLAUDE.md")}, which the home keeps as machine/claude/CLAUDE.md`,
        `unknown  ${unknown}`,
      ]);
    },
  );

test("on Windows a link that the system opens by another name is named by its own", { skip: !windows }, () => {
  const target = temporaryFolder();
  // A file that has the name of what the link leads to is another one.
  const { hub, claude, at } = setUp({ "settings.JSON": SETTINGS }, { [basename(target)]: MINE });
  symlinkSync(target, join(claude, "settings.json"), "junction");
  assert.ok(
    refusalOf(() => machineApply(hub, claude, OUTSIDE, () => {})).startsWith(
      `nothing was written: this machine holds a folder where the home keeps a file: ${at("settings.json")}. The person `,
    ),
  );
});

test("on Windows a file is not taken for another whose name is the same in capitals alone", { skip: !windows }, () => {
  const { hub, claude, at } = setUp({ "Straße.md": RULES }, { "strasse.md": MINE, "straße.md": MINE });
  assert.equal(shown(hub, claude).lines[1], `differs  ${at("straße.md")}, from the home's machine/claude/Straße.md`);
  apply(hub, claude);
  assert.deepEqual(
    ["strasse.md", "straße.md"].map((file) => readFileSync(join(claude, file), "utf8")),
    [MINE, RULES],
  );
});

test(
  "on Windows a read-only file is named as the machine names it, whatever the home's name for it",
  { skip: !windows },
  () => {
    const { hub, claude, at } = setUp({ "settings.JSON": SETTINGS }, { "settings.json": HELD });
    chmodSync(join(claude, "settings.json"), 0o444);
    assert.match(
      refusalOf(() => machineApply(hub, claude, OUTSIDE, () => {})),
      new RegExp(`: this machine holds a read-only file, [^:]*: ${RegExp.escape(at("settings.json"))}\\. The person `),
    );
  },
);
