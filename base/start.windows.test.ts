// Test of the launcher of Windows, which cmd runs.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { PLUGIN_ROOT } from "./paths.ts";
import { temporaryFolder } from "./testing.ts";

test(
  "on Windows the launcher of cmd starts the plugin's own file with the Node.js of the PATH, whatever the folder holds",
  { skip: process.platform !== "win32" },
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
