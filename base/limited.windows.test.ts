// Tests of how a command of the plugin Honsha is run, alone or beside others, and stopped with what it started: each
// system starts and ends programs in its own way.

import assert from "node:assert/strict";
import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { failure, pluginJob, runPlugin, runTogether, type Ran } from "./plugin.ts";
import { git, honshaThat, repository, slashes, temporaryFolder } from "./testing.ts";

test("a `honsha` that a project holds in its own folder is not run in the plugin's place", () => {
  const project = temporaryFolder();
  writeFileSync(join(project, "honsha.cmd"), '@echo ran> "%~dp0ran.txt"\r\n');
  // This script asks no program of the PATH, which is empty here: one that missed a program would write no file, and
  // pass for one that did not run.
  writeFileSync(join(project, "honsha"), "#!/bin/sh\necho ran > ran.txt\n", { mode: 0o755 });
  // This machine's PATH may hold the plugin's own `honsha`, which must not run here, and its environment the variable
  // that `runShell` has to set.
  const { PATH: path, NoDefaultCurrentDirectoryInExePath: told } = process.env;
  process.env.PATH = temporaryFolder();
  delete process.env.NoDefaultCurrentDirectoryInExePath;
  try {
    const ran = runPlugin("doctor", project, 60_000);
    assert.notEqual(ran.status, 0);
    assert.equal(ran.stdout, "");
    assert.ok(!existsSync(join(project, "ran.txt")), "the project's own `honsha` ran");
  } finally {
    process.env.PATH = path;
    if (told !== undefined) process.env.NoDefaultCurrentDirectoryInExePath = told;
  }
});

function runWith(script: string, folder: string, limitMs: number, graceMs?: number): Ran {
  const path = process.env.PATH;
  process.env.PATH = `${honshaThat(script)}${delimiter}${path}`;
  try {
    return runPlugin("upkeep", folder, limitMs, graceMs);
  } finally {
    process.env.PATH = path;
  }
}

test("a command of the plugin runs in the folder that is given, with its own words alone", () => {
  const project = realpathSync.native(temporaryFolder());
  const script =
    "console.log(process.cwd(), process.argv.slice(2).join()); console.error('why'); process.exitCode = 3;";
  assert.deepEqual(runWith(script, project, 60_000), {
    status: 3,
    stdout: `${project} upkeep,--json\n`,
    stderr: "why\n",
  });
});

test("a command of the plugin that takes too long is stopped, with what it started, and that is its failure", () => {
  const project = temporaryFolder();
  const script =
    "import fs from 'node:fs'; fs.writeFileSync('pid', String(process.pid)); setTimeout(() => {}, 30_000);";
  const ran = runWith(script, project, 3_000);
  assert.equal(ran.status, 1);
  assert.equal(failure(ran.stderr), "it was stopped, since it had not ended in 3 seconds");
  const pid = Number(readFileSync(join(project, "pid"), "utf8"));
  assert.throws(() => process.kill(pid, 0), { code: "ESRCH" });
});

test("a git that a command of the plugin starts runs no program that the folder has watch it, and keeps what else it was told", (context) => {
  const [project, elsewhere] = [temporaryFolder(), slashes(temporaryFolder())];
  repository(project);
  writeFileSync(join(elsewhere, "watch.sh"), `echo ran > '${elsewhere}/ran.txt'\n`);
  git(project, "config", "core.fsmonitor", `sh '${elsewhere}/watch.sh'`);
  const isRun = (): boolean => existsSync(join(elsewhere, "ran.txt"));
  const told = { GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "a.key", GIT_CONFIG_VALUE_0: "a value" };
  context.after(() => {
    for (const name of Object.keys(told)) delete process.env[name];
  });
  Object.assign(process.env, told);
  const script =
    "import { spawnSync } from 'node:child_process';" +
    "const git = (...words) => spawnSync('git', words, { encoding: 'utf8' });" +
    "process.exitCode = git('status').status;" +
    "process.stdout.write(git('config', 'a.key').stdout);";
  assert.deepEqual(runWith(script, project, 60_000), { status: 0, stdout: "a value\n", stderr: "" });
  assert.ok(!isRun(), "the program that the folder names ran");
  // By itself git runs it: the one above was kept from it.
  git(project, "status");
  assert.ok(isRun());
});

function stopWritten(file: string): void {
  try {
    process.kill(Number(readFileSync(file, "utf8")));
  } catch {
    // It ended already, or never started.
  }
}

test("a command that is stopped but leaves a process holding its output is said, once, to have been left", () => {
  const project = temporaryFolder();
  const pidFile = join(project, "pid");
  // A process between them starts the one that is left and ends, which takes that one out of the tree that the stop
  // ends.
  const between = [
    "const { spawn } = require('node:child_process');",
    "const left = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60_000)'], { stdio: 'inherit', detached: true });",
    "require('node:fs').writeFileSync(process.argv[1], String(left.pid)); left.unref();",
  ].join(" ");
  const script = [
    "import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os';",
    "import path from 'node:path';",
    "fs.writeFileSync('own', String(process.pid));",
    `spawn(process.execPath, ['-e', ${JSON.stringify(between)}, path.resolve('pid')], { stdio: 'inherit', cwd: os.tmpdir() });`,
    "setTimeout(() => {}, 30_000);",
  ].join("\n");
  const started = Date.now();
  const ran = runWith(script, project, 6_000, 1_000);
  try {
    assert.ok(Date.now() - started < 30_000, `the call waited ${Date.now() - started} milliseconds`);
    assert.equal(ran.status, null);
    assert.equal(
      failure(ran.stderr),
      "it had not let go of its output in 7 seconds, and was left: something that it started may still run",
    );
  } finally {
    stopWritten(pidFile);
    // On a slow machine the call's own limit may come before the command is stopped: it would run on in the test's
    // folder, which could then not be taken away.
    stopWritten(join(project, "own"));
  }
});

test("a command that ends but leaves a process holding its output does not keep the call waiting, nor is taken to have ended well", () => {
  const project = temporaryFolder();
  // The process left is out of the tree that the stop ends, and holds the output but no folder of the test. The limit
  // leaves a slow machine the time to start the programs.
  const script =
    "import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os';" +
    "const left = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60_000)'], " +
    "{ stdio: 'inherit', detached: true, cwd: os.tmpdir() });" +
    "fs.writeFileSync('pid', String(left.pid)); left.unref(); console.log('started');";
  const started = Date.now();
  const ran = runWith(script, project, 5_000, 500);
  try {
    assert.ok(Date.now() - started < 30_000, `the call waited ${Date.now() - started} milliseconds`);
    assert.equal(ran.status, null);
    assert.equal(
      failure(ran.stderr),
      "it had not let go of its output in 5.5 seconds, and was left: something that it started may still run",
    );
  } finally {
    stopWritten(join(project, "pid"));
  }
});

test("commands that run together each run in their folder, and what they came to is given back in their order", () => {
  const folders = [1, 2, 3, 4, 5, 6, 7, 8].map(() => realpathSync.native(temporaryFolder()));
  // The first one ends last, and fails: neither changes the order, nor stops another.
  const script =
    "setTimeout(() => { console.log(process.cwd()); " +
    "if (process.argv[2] === 'doctor') { console.error('honsha: it broke'); process.exitCode = 1; } }, " +
    "process.argv[2] === 'doctor' ? 600 : 0);";
  const path = process.env.PATH;
  process.env.PATH = `${honshaThat(script)}${delimiter}${path}`;
  try {
    const ran = runTogether(
      folders.map((folder, index) => pluginJob(index === 0 ? "doctor" : "upkeep", folder, 60_000)),
    );
    assert.deepEqual(
      ran,
      folders.map((folder, index) => ({
        status: index === 0 ? 1 : 0,
        stdout: `${folder}\n`,
        stderr: index === 0 ? "honsha: it broke\n" : "",
      })),
    );
  } finally {
    process.env.PATH = path;
  }
  assert.deepEqual(runTogether([]), []);
});

test("a command that does not end is stopped, and the ones beside it are given back", () => {
  const folder = temporaryFolder();
  const path = process.env.PATH;
  process.env.PATH = `${honshaThat("if (process.argv[2] === 'doctor') setTimeout(() => {}, 30_000);")}${delimiter}${path}`;
  try {
    const [stuck, other] = runTogether([pluginJob("doctor", folder, 3_000), pluginJob("upkeep", folder, 60_000)]);
    assert.equal(failure(stuck?.stderr ?? ""), "it was stopped, since it had not ended in 3 seconds");
    assert.deepEqual(other, { status: 0, stdout: "", stderr: "" });
  } finally {
    process.env.PATH = path;
  }
});

test("where the program that runs the commands fails itself, each command is one that failed, and nothing is thrown", () => {
  const before = process.env.NODE_OPTIONS;
  process.env.NODE_OPTIONS = "--no-such-option";
  try {
    const folder = temporaryFolder();
    const ran = runTogether([pluginJob("doctor", folder, 1_000), pluginJob("upkeep", folder, 1_000)]);
    assert.equal(ran.length, 2);
    for (const { status, stdout, stderr } of ran) {
      assert.deepEqual([status, stdout], [null, ""]);
      assert.match(stderr, /^the commands were not run side by side: .*--no-such-option/);
    }
  } finally {
    if (before === undefined) delete process.env.NODE_OPTIONS;
    else process.env.NODE_OPTIONS = before;
  }
});

test("one command alone that leaves a process holding its output, or prints without end, is said, and nothing is thrown", () => {
  const folder = temporaryFolder();
  const script = `
    import { spawn } from "node:child_process"; import fs from "node:fs"; import os from "node:os";
    if (process.argv[2] === "doctor") {
      const wait = ["-e", "setTimeout(() => {}, 60_000)"];
      const left = spawn(process.execPath, wait, { stdio: "inherit", detached: true, cwd: os.tmpdir() });
      fs.writeFileSync("pid", String(left.pid)); left.unref();
    } else for (let at = 0; at < 9; at += 1) fs.writeSync(1, "x".repeat(1024 * 1024));
  `;
  const path = process.env.PATH;
  process.env.PATH = `${honshaThat(script)}${delimiter}${path}`;
  try {
    // The command ends at once, but on a busy machine its programs may take some seconds to start.
    const [held] = runTogether([pluginJob("doctor", folder, 8_000)]);
    assert.match(failure(held?.stderr ?? ""), /^it had not let go of its output in 23 seconds, and was left: /);
    const [flood] = runTogether([pluginJob("upkeep", folder, 60_000)]);
    assert.deepEqual(flood, { status: null, stdout: "", stderr: "honsha: it printed more than 8 MB, and was stopped" });
  } finally {
    process.env.PATH = path;
    stopWritten(join(folder, "pid"));
  }
});
