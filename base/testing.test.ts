// Tests of what the tests share: that they reach no GitHub, whatever a test runs, and that the stand-in for `honsha`
// runs with no program of the PATH.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { committed, git, honshaThat, temporaryFolder } from "./testing.ts";

test("git takes no remote but a folder: a test that reached GitHub would fail", () => {
  assert.throws(() => git(temporaryFolder(), "ls-remote", "https://github.invalid/hub.git"), {
    message: /transport 'https' not allowed/,
  });
});

test("gh knows no host that it is signed in to, and stops before it calls GitHub", (t) => {
  const configuration = process.env["GH_CONFIG_DIR"];
  assert.ok(configuration !== undefined, "gh reads the configuration of the machine");
  assert.ok(statSync(configuration).isDirectory());
  for (const name of ["GH_TOKEN", "GITHUB_TOKEN", "GH_ENTERPRISE_TOKEN", "GITHUB_ENTERPRISE_TOKEN"]) {
    assert.equal(process.env[name], undefined, `${name} reaches the tests`);
  }
  // A repository on GitHub, as a test that ran the real gh could meet: gh stops at its check of a sign-in, which the
  // empty configuration fails before gh looks for a token in the system's store of credentials.
  const folder = committed();
  git(folder, "remote", "add", "origin", "https://github.com/example-none/none-at-all.git");
  const ran = spawnSync("gh", ["pr", "list", "--json", "url"], { cwd: folder, encoding: "utf8" });
  if ((ran.error as NodeJS.ErrnoException | undefined)?.code === "ENOENT") {
    t.skip("gh is not on this machine, so nothing of the tests can call GitHub through it");
    return;
  }
  assert.equal(ran.error, undefined);
  // 4 is gh's status for a sign-in that is missing. Its words differ: inside GitHub Actions it asks for GH_TOKEN, and
  // elsewhere for `gh auth login`.
  assert.equal(ran.status, 4, ran.stderr);
  assert.match(ran.stderr, /gh auth login|set the GH_TOKEN environment variable/);
  assert.deepEqual(readdirSync(configuration), []);
});

test("the stand-in for `honsha` runs where the PATH holds no program, in a folder whose name a shell would read", () => {
  // The tests of the command line give what they start a PATH that holds git alone: a stand-in that asked a program
  // of the system, as `dirname`, for the folder of its own script would not run there.
  const bin = honshaThat('console.log(process.argv.slice(2).join(" "));', join(temporaryFolder(), "it's $HOME"));
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => name.toUpperCase() !== "PATH"));
  env.PATH = temporaryFolder();
  // On Windows the shell starts the launcher, as it does where this plugin runs `honsha`: the line is one string, with
  // nothing of a test's input in it.
  const ran =
    process.platform === "win32"
      ? spawnSync(`"${join(bin, "honsha.cmd")}" doctor now`, { encoding: "utf8", env, shell: true })
      : spawnSync(join(bin, "honsha"), ["doctor", "now"], { encoding: "utf8", env });
  assert.equal(ran.error, undefined);
  assert.deepEqual([ran.stderr, ran.stdout.trim(), ran.status], ["", "doctor now", 0]);
  // The script that a shell of the other systems runs names Node.js and its own file whole, between single quotes,
  // with the one of the folder's name written apart, and asks no program for either.
  const own = join(bin, "honsha.mjs").replace("'", "'\\''");
  assert.equal(readFileSync(join(bin, "honsha"), "utf8"), `#!/bin/sh\nexec '${process.execPath}' '${own}' "$@"\n`);
});

test("a commit takes its name from the environment, with no git config for it", () => {
  const folder = temporaryFolder();
  git(folder, "init", "--quiet", "--initial-branch=main");
  git(folder, "commit", "--quiet", "--allow-empty", "--message", "chore: a commit");
  assert.equal(git(folder, "log", "-1", "--format=%an <%ae>"), "test <test@example.invalid>");
  assert.equal(git(folder, "log", "-1", "--format=%cn <%ce>"), "test <test@example.invalid>");
  assert.equal(
    spawnSync("git", ["config", "--local", "--list"], { cwd: folder, encoding: "utf8" }).stdout.includes("user."),
    false,
  );
});
