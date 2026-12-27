// Tests of how a command of the plugin Honsha is run, alone or beside others, and stopped with what it started: each
// system starts and ends programs in its own way.

import assert from "node:assert/strict";
import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { failure, pluginJob, runPlugin, runTogether, type Ran } from "./plugin.ts";
import { honshaThat, temporaryFolder } from "./testing.ts";

test("a `honsha` that a project holds in its own folder is not run in the plugin's place", () => {
  const project = temporaryFolder();
  writeFileSync(join(project, "honsha.cmd"), '@echo ran> "%~dp0ran.txt"\r\n');
  // The script of the other systems writes in the folder that it is run in, which is the project's, and asks no
  // program of the PATH for it: this PATH holds none, and a script that did not find one would write no file and
  // pass for one that did not run.
  writeFileSync(join(project, "honsha"), "#!/bin/sh\necho ran > ran.txt\n", { mode: 0o755 });
  // A PATH that holds no `honsha`: the plugin's own, on the machine of whoever runs the tests, must not run here.
  // And a machine that does not itself tell the shell of Windows to leave the folder it runs in alone.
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

/** Runs the plugin's `upkeep` in a folder, where `honsha` is this script. */
function runWith(script: string, folder: string, most: number, grace?: number): Ran {
  const path = process.env.PATH;
  process.env.PATH = `${honshaThat(script)}${delimiter}${path}`;
  try {
    return runPlugin("upkeep", folder, most, grace);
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

/** Stops the process whose pid a test's command wrote in this file. */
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
  // A process between them starts the one that is left and ends, so that the left one is of no tree that the stop
  // ends; the command itself runs past its limit.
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
    // Where the machine starts programs slowly, the call's own limit, a second after the command's, comes before the
    // program that would stop the command has done so: the command then runs on in the test's folder, which the end
    // of the tests could not take away while it does.
    stopWritten(join(project, "own"));
  }
});

test("a command that ends but leaves a process holding its output does not keep the call waiting, nor is taken to have ended well", () => {
  const project = temporaryFolder();
  // The process that it leaves is no longer of the tree that the stop would end, and holds the pipe of the output, but
  // no folder of the test. The command itself ends at once: its limit is long enough for a machine that starts
  // programs slowly.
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
  // The first ones end last, and one fails: neither changes the order, nor stops another.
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
