// Tests of the file that opens the portal with a double click: its form on each system, what it takes the place of, and a
// run of the one of this system, which starts the version of the plugin that is installed then.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { committed, quiet, refusal, said, slashes, temporaryFolder } from "../../base/testing.ts";
import { launcherFor, writeLauncher } from "./launcher.ts";

const WINDOWS = process.platform === "win32";
const script = join(homedir(), ".honsha-hub-portal.mjs");

const started = (program: string, args: string[], env = withoutClaude()) =>
  spawnSync(program, args, { encoding: "utf8", input: "", windowsHide: true, env });

function withoutClaude(): NodeJS.ProcessEnv {
  const { CLAUDE_CONFIG_DIR: _, ...env } = process.env;
  return env;
}

test("each system has its own form, in which no sign of a path is read as anything else", () => {
  const windows = launcherFor("win32", String.raw`C:\100% node\node.exe`, "unused");
  assert.equal(windows.name, "Honsha.cmd");
  assert.ok(
    windows.text.includes('\r\n"C:\\100%% node\\node.exe" "%USERPROFILE%\\.honsha-hub-portal.mjs"\r\n'),
    windows.text,
  );
  // cmd takes a program that it is given by name alone from the folder of this file, where others may write.
  const starting = windows.text
    .split("\r\n")
    .filter((each) => !/^(?:@echo off|rem .*| {2}.*|if not exist .*|\)|)$/.test(each));
  assert.equal(starting.length, 2);
  for (const each of starting) assert.match(each, /^"(?:%SystemRoot%|C:)\\/);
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

test("a file of somebody else, a link, and a folder that is not there or is in a repository are refused, and nothing is written", () => {
  const { name } = launcherFor(process.platform, process.execPath, script);
  const [folder, home] = [temporaryFolder(), temporaryFolder()];
  const refused = (to = folder): string => refusal(() => writeLauncher(to, quiet, process.platform, home));
  assert.match(refused(join(folder, "gone")), /gone is no folder$/);
  assert.match(refused(""), / is no folder$/);
  const inside = join(committed(), "inside");
  mkdirSync(inside);
  assert.match(refused(inside), /inside is in the repository .*: name a folder outside any repository$/);
  const leading = join(temporaryFolder(), "link");
  symlinkSync(inside, leading, "junction");
  assert.match(refused(leading), /link is in the repository /);
  assert.ok(!existsSync(join(inside, name)));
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
    `console.log("${says}", ...process.argv.slice(2), process.env.CLAUDE_CONFIG_DIR); if ("${says}" === "broken") process.exitCode = 1;\n`,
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
  // Handed on, since a double click may lack the variable that names Claude Code's folder.
  const claude = slashes(process.env.CLAUDE_CONFIG_DIR ?? "");
  installed("first");
  assert.equal(run().stdout.trim(), `first portal ${claude}`);
  const plugin = installed("second");
  assert.deepEqual([run().stdout.trim(), run().status], [`second portal ${claude}`, 0]);
  installed("broken");
  assert.equal(run().status, 1);
  installed("third");
  renameSync(plugin, `${plugin}-moved`);
  assert.equal(run().stdout.trim(), `third portal ${claude}`);
  writeFileSync(join(process.env.CLAUDE_CONFIG_DIR ?? "", "plugins", "installed_plugins.json"), "{}");
  const none = run();
  assert.equal(none.status, 1);
  assert.match(none.stderr, /^honsha-hub: the installed plugin was not found, so the portal is opened from a session/);
});

test("the usual folder of Claude Code is left unsaid, as Claude Code leaves it", () => {
  const [home, before] = [temporaryFolder(), process.env.CLAUDE_CONFIG_DIR];
  process.env.CLAUDE_CONFIG_DIR = join(home, ".claude");
  writeLauncher(temporaryFolder(), quiet, process.platform, home);
  installed("usual");
  process.env.CLAUDE_CONFIG_DIR = before;
  const env = { ...withoutClaude(), HOME: home, USERPROFILE: home };
  const ran = started(process.execPath, [join(home, ".honsha-hub-portal.mjs")], env);
  assert.equal(ran.stdout.trim(), "usual portal undefined", ran.stderr);
});

test("after a failure the window waits to be read", { skip: WINDOWS && "no program here gives a terminal" }, () => {
  writeLauncher(temporaryFolder(), quiet);
  writeFileSync(join(process.env.CLAUDE_CONFIG_DIR ?? "", "plugins", "installed_plugins.json"), "{}");
  const line = `'${process.execPath}' '${script}'`;
  const ran = spawnSync("script", ["--quiet", "--return", "--command", line, "/dev/null"], {
    encoding: "utf8",
    input: "\n",
  });
  assert.equal(ran.status, 1, ran.error?.message);
  assert.match(ran.stdout, /the installed plugin was not found[\s\S]*Press Enter to close\./);
});
