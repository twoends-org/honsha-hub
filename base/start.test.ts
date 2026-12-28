// The one file that an old Node.js can read, and the launchers that start it.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { PLUGIN_ROOT } from "./paths.ts";

const read = (path: string): string => readFileSync(join(PLUGIN_ROOT, path), "utf8").replaceAll("\r\n", "\n");

const OLDER =
  "data:text/javascript,Object.defineProperty(process,'versions',{value:{...process.versions,node:'20.11.1'}})";

test("on a Node.js too old for the plugin, the command says which one it needs, and runs nothing", () => {
  const ran = spawnSync(process.execPath, ["--import", OLDER, join(PLUGIN_ROOT, "base", "start.mjs"), "projects"], {
    encoding: "utf8",
  });
  assert.deepEqual(
    [ran.status, ran.stdout, ran.stderr],
    [1, "", "honsha-hub: Node.js 26 or later is needed, and this is 20.11.1.\n"],
  );
});

test("on a Node.js too old for the plugin a hook says nothing, and lets the session go on", () => {
  for (const hook of ["hook-start", "hook-shell"]) {
    const start = join(PLUGIN_ROOT, "base", "start.mjs");
    const ran = spawnSync(process.execPath, ["--import", OLDER, start, hook], { input: "{}", encoding: "utf8" });
    assert.deepEqual([ran.status, ran.stdout, ran.stderr], [0, "", ""], hook);
  }
});

test("the Node.js that the plugin asks for is one, wherever it is written", () => {
  const asked = /"node": ">=(\d+)"/.exec(read("package.json"))?.[1];
  assert.match(asked ?? "", /^\d+$/);
  assert.equal(/^const MINIMUM = (\d+);$/m.exec(read("base/start.mjs"))?.[1], asked);
  assert.equal(/node-version: (\d+)$/m.exec(read(".github/workflows/check.yml"))?.[1], asked);
  const named = [...read("README.md").matchAll(/Node\.js (\d+)/g)].map((found) => found[1]);
  assert.deepEqual([...new Set(named)], [asked]);
});

test("the two launchers start that one file and hand it what they were given, and cmd has none", () => {
  assert.deepEqual(readdirSync(join(PLUGIN_ROOT, "bin")).toSorted(), ["honsha-hub", "honsha-hub.ps1"]);
  assert.match(read("bin/honsha-hub"), /base\/start\.mjs" "\$@"/);
  const ofPowerShell = read("bin/honsha-hub.ps1");
  assert.equal(ofPowerShell.match(/& node \$start @given/g)?.length, 2);
  // Windows PowerShell 5.1 reads a file with no mark as the system's own code page: ASCII reads alike in each.
  assert.doesNotMatch(ofPowerShell, /[^\n\x20-\x7e]/);
});
