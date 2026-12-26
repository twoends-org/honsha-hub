// The one file that an old Node.js can read, and the launchers that start it.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { PLUGIN_ROOT } from "./paths.ts";

const read = (path: string): string => readFileSync(join(PLUGIN_ROOT, path), "utf8").replaceAll("\r\n", "\n");

/** Has Node.js say, as the first thing it does, that it is an older one. */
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

test("the Node.js that the plugin asks for is one, wherever it is written", () => {
  const asked = /"node": ">=(\d+)"/.exec(read("package.json"))?.[1];
  assert.match(asked ?? "", /^\d+$/);
  assert.equal(/^const MINIMUM = (\d+);$/m.exec(read("base/start.mjs"))?.[1], asked);
  assert.equal(/node-version: (\d+)$/m.exec(read(".github/workflows/check.yml"))?.[1], asked);
  const named = [...read("README.md").matchAll(/Node\.js (\d+)/g)].map((found) => found[1]);
  assert.deepEqual([...new Set(named)], [asked]);
});

test("the three launchers start that one file, and hand it what they were given", () => {
  assert.match(read("bin/honsha-hub"), /base\/start\.mjs" "\$@"/);
  assert.match(read("bin/honsha-hub.cmd"), /base\\start\.mjs" %\*/);
  const ofPowerShell = read("bin/honsha-hub.ps1");
  assert.equal(ofPowerShell.match(/& node \$start @given/g)?.length, 2);
  // Windows PowerShell 5.1 reads a file with no mark as the system's own code page: ASCII reads alike in each.
  assert.doesNotMatch(ofPowerShell, /[^\n\x20-\x7e]/);
});
