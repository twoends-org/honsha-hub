// Tests of which tools of the machine are said to have a newer version.

import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "./printed.ts";
import { type AskTools, toolsBehind } from "./tools.ts";

const DOCTOR: Item[] = [
  { word: "ok", text: "git 2.56.1" },
  { word: "ok", text: "gh 2.106.0" },
  { word: "ok", text: "gitleaks 8.30.1" },
  { word: "ok", text: "osv-scanner 2.7.1" },
];

/** A machine whose tools are the last ones, but for what a test says. */
function asking(tags: Record<string, string[] | null>, more: Partial<AskTools> = {}): AskTools {
  const last: Record<string, string[] | null> = {
    "git-for-windows/git": ["v2.56.1.windows.1"],
    "nodejs/node": [`v${process.versions.node}`],
    "pnpm/pnpm": ["v12.30.1"],
    "cli/cli": ["v2.106.0"],
    "gitleaks/gitleaks": ["v8.30.1"],
    "google/osv-scanner": ["v2.7.1"],
    ...tags,
  };
  return {
    git: () => ({ version: "git version 2.56.1.windows.1" }),
    pnpm: () => ({ version: "12.30.1\n" }),
    tags: (address) => last[address.replace("https://github.com/", "")] ?? null,
    ...more,
  };
}

test("tools that are the last ones say nothing, whatever trial version or other tag is published", () => {
  const tags = { "pnpm/pnpm": ["v12.30.1", "v13.0.0-alpha.0", "@pnpm/exe@99.0.0", "v9", "v12.4.0"] };
  assert.deepEqual(toolsBehind(DOCTOR, asking(tags)), { lines: [], unknown: [] });
});

test("a tool that is behind is said with the last version, by the numbers and not by the letters", () => {
  const tags = { "cli/cli": ["v2.106.0", "v2.99.0", "v2.108.0", "v2.107.0"] };
  assert.deepEqual(toolsBehind(DOCTOR, asking(tags)).lines, ["gh 2.106.0, and 2.108.0 is published"]);
});

test("where the last version opens with another number, the last with the same one is said too", () => {
  const tags = { "pnpm/pnpm": ["v12.31.0", "v12.30.2", "v13.0.0", "v14.1.0"] };
  assert.deepEqual(toolsBehind(DOCTOR, asking(tags)).lines, ["pnpm 12.30.1, and 12.31.0 and 14.1.0 are published"]);
});

test("git for Windows is held against its own versions, and any other git against git's", () => {
  const windows = asking({ "git-for-windows/git": ["v2.57.0", "v2.56.1.windows.2"] });
  assert.deepEqual(toolsBehind(DOCTOR, windows).lines, ["git 2.56.1.windows.1, and 2.56.1.windows.2 is published"]);
  const other = asking({ "git/git": ["v2.57.0"] }, { git: () => ({ version: "git version 2.50.1 (Apple Git-155)" }) });
  assert.deepEqual(toolsBehind(DOCTOR, other).lines, ["git 2.50.1, and 2.57.0 is published"]);
});

test("what did not answer is not known, and a tool that is not there is said, and neither stops the others", () => {
  const doctor: Item[] = [
    { word: "missing", text: "gh: without it nothing is asked of GitHub. Install: `winget`" },
    { word: "ok", text: "gitleaks 8.30.1" },
  ];
  const ask = asking(
    { "gitleaks/gitleaks": null, "nodejs/node": ["main"] },
    { pnpm: () => ({ unknown: "it was stopped" }), git: () => ({ version: "git" }) },
  );
  assert.deepEqual(toolsBehind(doctor, ask), {
    lines: ["gh is not on this machine: `honsha doctor` says how it is installed"],
    unknown: [
      "git: it printed no version",
      `Node.js ${process.versions.node}: https://github.com/nodejs/node did not say which versions are published`,
      "pnpm: it was stopped",
      "gitleaks 8.30.1: https://github.com/gitleaks/gitleaks did not say which versions are published",
      "osv-scanner: the doctor of Honsha did not say its version",
    ],
  });
});

test("a tool that the plugin calls too old is held against the last version as any other", () => {
  const doctor = DOCTOR.map((each) =>
    each.text === "gitleaks 8.30.1"
      ? { word: "old", text: "gitleaks 8.18.2: the plugin needs 8.25 or later. Update: `winget`" }
      : each,
  );
  assert.deepEqual(toolsBehind(doctor, asking({})), {
    lines: ["gitleaks 8.18.2, and 8.30.1 is published"],
    unknown: [],
  });
});
