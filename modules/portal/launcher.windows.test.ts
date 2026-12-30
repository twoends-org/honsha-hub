// Tests of the file that opens the portal with a double click: its form on each system, what it takes the place of, and a
// run of the one of this system, which starts the version of the plugin that is installed then.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { quiet, refusal, said, slashes, temporaryFolder } from "../../base/testing.ts";
import { launcherFor, writeLauncher } from "./launcher.ts";

const WINDOWS = process.platform === "win32";
const script = join(homedir(), ".honsha-hub-portal.mjs");

const started = (program: string, args: string[]) =>
  spawnSync(program, args, { encoding: "utf8", input: "", windowsHide: true });

test("each system has its own form, in which no sign of a path is read as anything else", () => {
  const windows = launcherFor("win32", String.raw`C:\100% node\node.exe`, "unused");
  assert.equal(windows.name, "Honsha.cmd");
  assert.ok(
    windows.text.includes('\r\n"C:\\100%% node\\node.exe" "%USERPROFILE%\\.honsha-hub-portal.mjs"\r\n'),
    windows.text,
  );
  const mac = launcherFor("darwin", "/a b/node", "/it's/portal.mjs");
  assert.equal(mac.name, "Honsha.command");
  assert.ok(mac.text.startsWith("#!/bin/sh\n") && mac.text.endsWith("\nexec '/a b/node' '/it'\\''s/portal.mjs'\n"));
  const linux = launcherFor("linux", "/a b/node", String.raw`/100%/$a"\portal.mjs`);
  assert.equal(linux.name, "honsha.desktop");
  assert.ok(linux.text.includes(String.raw`Exec="/a b/node" "/100%%/\\$a\\"\\\\portal.mjs"` + "\n"), linux.text);
});

test("the file and its script are written, and written anew over their own, and it says what they do", () => {
  const folder = temporaryFolder();
  const first = said((log) => writeLauncher(folder, log));
  assert.equal(
    said((log) => writeLauncher(folder, log)),
    first,
  );
  const { name } = launcherFor(process.platform, process.execPath, script);
  assert.ok(first.startsWith(`ok       ${slashes(join(folder, name))} opens the portal with a double click`), first);
  if (!WINDOWS) assert.equal(statSync(join(folder, name)).mode & 0o777, 0o755);
});

test("a file of somebody else, a link, and a folder that is not there are refused, and nothing is written", () => {
  const { name } = launcherFor(process.platform, process.execPath, script);
  const [folder, home] = [temporaryFolder(), temporaryFolder()];
  const refused = (to = folder): string => refusal(() => writeLauncher(to, quiet, process.platform, home));
  assert.match(refused(join(folder, "gone")), /gone is no folder$/);
  assert.match(refused(""), / is no folder$/);
  writeFileSync(join(folder, name), "mine");
  assert.match(refused(), /is there already, and is no launcher of the portal: nothing was written$/);
  assert.equal(readFileSync(join(folder, name), "utf8"), "mine");
  const other = temporaryFolder();
  symlinkSync(temporaryFolder(), join(other, name), "junction");
  assert.match(refused(other), /is there already/);
  assert.ok(!existsSync(join(home, ".honsha-hub-portal.mjs")));
});

/** A plugin that says that it was started, in the place of the installed one. */
function installed(says: string): string {
  const plugin = temporaryFolder();
  mkdirSync(join(plugin, "base"));
  writeFileSync(
    join(plugin, "base", "start.mjs"),
    `console.log("${says}", ...process.argv.slice(2)); if ("${says}" === "broken") process.exitCode = 1;\n`,
  );
  const claude = process.env.CLAUDE_CONFIG_DIR ?? "";
  mkdirSync(join(claude, "plugins"), { recursive: true });
  const plugins = { "honsha-hub@honsha": [{ scope: "user", installPath: plugin }] };
  writeFileSync(join(claude, "plugins", "installed_plugins.json"), JSON.stringify({ plugins }));
  return plugin;
}

test("it starts the portal of the version that is installed at that moment, and says where none is", () => {
  const folder = temporaryFolder();
  writeLauncher(folder, quiet);
  // The one of Linux is for a desktop, which reads the line of what it starts: here its script is started.
  const run = WINDOWS
    ? () => started(join(process.env.SystemRoot ?? "", "System32", "cmd.exe"), ["/d", "/c", join(folder, "Honsha.cmd")])
    : () => started(process.execPath, [script]);
  installed("first");
  assert.equal(run().stdout.trim(), "first portal");
  const plugin = installed("second");
  assert.deepEqual([run().stdout.trim(), run().status], ["second portal", 0]);
  installed("broken");
  assert.equal(run().status, 1);
  installed("third");
  renameSync(plugin, `${plugin}-moved`);
  assert.equal(run().stdout.trim(), "third portal");
  writeFileSync(join(process.env.CLAUDE_CONFIG_DIR ?? "", "plugins", "installed_plugins.json"), "{}");
  const none = run();
  assert.equal(none.status, 1);
  assert.match(none.stderr, /^honsha-hub: the installed plugin was not found, so the portal is opened from a session/);
});
