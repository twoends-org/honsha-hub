// Tests of the line that a person types in a terminal of their own, and of where Claude Code's folder is.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { claudeFolder, PLUGIN_ROOT, terminalFor, typedAs } from "./paths.ts";
import { slashes } from "./printing.ts";
import { temporaryFolder } from "./testing.ts";

test("the line names Node.js by its whole path, and on Windows is one that PowerShell runs", () => {
  const start = slashes(join(PLUGIN_ROOT, "base", "start.mjs"));
  const node = "/a folder/node";
  assert.equal(typedAs("machine apply", "win32", node), `& "${node}" "${start}" machine apply`);
  assert.equal(typedAs("machine apply", "linux", node), `"${node}" "${start}" machine apply`);
  assert.deepEqual(
    [terminalFor("win32"), terminalFor("linux")],
    ["a terminal of their own with PowerShell", "a terminal of their own"],
  );
});

test("no `node` that the folder or the PATH holds is run: a shell runs the plugin, and cmd on Windows refuses the line", () => {
  const folder = temporaryFolder();
  const windows = process.platform === "win32";
  // What someone else planted says so where it runs.
  if (windows) writeFileSync(join(folder, "node.cmd"), "@echo planted\r\n");
  else writeFileSync(join(folder, "node"), "#!/bin/sh\necho planted\n", { mode: 0o755 });
  const [shell, args] = windows
    ? [process.env.ComSpec ?? "", ["/d", "/s", "/c", `"${typedAs("help")}"`]]
    : ["/bin/sh", ["-c", typedAs("help")]];
  const ran = spawnSync(shell, args, {
    cwd: folder,
    encoding: "utf8",
    env: { ...process.env, PATH: `${folder}${delimiter}${process.env.PATH ?? ""}` },
    windowsVerbatimArguments: true,
  });
  // That PowerShell runs the line is tried by hand: no test starts it.
  if (windows) assert.deepEqual([ran.status, ran.stdout], [1, ""], ran.stderr);
  else assert.match(ran.stdout, /^Usage:/, ran.stderr);
});

test("Claude Code's folder is the one that CLAUDE_CONFIG_DIR names, else .claude in the user's home directory", () => {
  const home = temporaryFolder();
  const other = temporaryFolder();
  assert.equal(claudeFolder({}, home), join(home, ".claude"));
  assert.equal(claudeFolder({ CLAUDE_CONFIG_DIR: "" }, home), join(home, ".claude"));
  assert.equal(claudeFolder({ CLAUDE_CONFIG_DIR: other }, home), other);
});
