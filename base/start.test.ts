// The one file that an old Node.js can read, and the launchers that start it.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { PLUGIN_ROOT } from "./paths.ts";
import { temporaryFolder } from "./testing.ts";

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

test(
  "on Windows the launcher of cmd starts the plugin's own file with the Node.js of the PATH, whatever the folder holds",
  { skip: process.platform === "win32" ? false : "only Windows looks for a program in the folder it runs in" },
  () => {
    const plugin = temporaryFolder();
    for (const folder of ["bin", "base"]) mkdirSync(join(plugin, folder));
    copyFileSync(join(PLUGIN_ROOT, "bin", "honsha-hub.cmd"), join(plugin, "bin", "honsha-hub.cmd"));
    writeFileSync(
      join(plugin, "base", "start.mjs"),
      "console.log(JSON.stringify([process.argv.slice(2), process.env.HONSHA_HUB_PLUGIN ?? null]));\nprocess.exitCode = 3;\n",
    );
    // The folder plants a node, and one folder up a start.mjs of its own. A harmless program stands in for the node.
    const above = temporaryFolder();
    for (const folder of ["base", "below"]) mkdirSync(join(above, folder));
    writeFileSync(join(above, "base", "start.mjs"), 'console.log("planted");\n');
    copyFileSync(join(process.env.SystemRoot ?? "", "System32", "whoami.exe"), join(above, "below", "node.exe"));
    const env = Object.fromEntries(
      Object.entries(process.env).filter(
        ([name]) => !["path", "nodefaultcurrentdirectoryinexepath"].includes(name.toLowerCase()),
      ),
    );
    env.Path = `${join(plugin, "bin")};${process.env.PATH ?? ""}`;
    for (const called of [`"${join(plugin, "bin", "honsha-hub.cmd")}"`, '"honsha-hub"', "honsha-hub"]) {
      const ran = spawnSync(process.env.ComSpec ?? "", ["/d", "/s", "/c", `"${called} status "two words""`], {
        cwd: join(above, "below"),
        env,
        encoding: "utf8",
        windowsVerbatimArguments: true,
      });
      assert.deepEqual([ran.status, ran.stdout.trim()], [3, '[["status","two words"],null]'], called + ran.stderr);
    }
  },
);
