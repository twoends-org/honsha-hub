// Tests of how git is started, and of what is asked of it.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { test } from "node:test";
import { printed } from "./git-testing.ts";
import { originOf, runGit } from "./git.ts";
import { configured, git, refusal, repository, slashes, temporaryFolder } from "./testing.ts";

test("the address of a folder's `origin` is the one that git holds, and a folder with none has none", () => {
  const folder = temporaryFolder();
  repository(folder);
  assert.equal(originOf(folder), null);
  git(folder, "remote", "add", "origin", "git@example.invalid:an-owner/a-hub.git");
  assert.equal(originOf(folder), "git@example.invalid:an-owner/a-hub.git");
});

test("the address of `origin` where git cannot work is an error, and not that there is none", () => {
  const folder = temporaryFolder();
  assert.ok(refusal(() => originOf(folder)).startsWith(`git cannot work in ${slashes(folder)}: `));
  repository(folder);
  // A remote with some setting and no address is none.
  git(folder, "config", "remote.origin.prune", "false");
  assert.equal(originOf(folder), null);
  git(folder, "config", "--add", "remote.origin.url", "short:a-hub");
  git(folder, "config", "url.https://example.invalid/.insteadOf", "short:");
  assert.equal(originOf(folder), "https://example.invalid/a-hub");
});

test("git answers for the folder that it is asked in, whatever repository a hook of git names in the environment", () => {
  const folder = temporaryFolder();
  repository(folder);
  const other = temporaryFolder();
  repository(other);
  git(other, "remote", "add", "origin", "git@example.invalid:an-owner/another.git");
  Object.assign(process.env, { GIT_DIR: join(other, ".git"), GIT_WORK_TREE: other, GIT_INDEX_FILE: "none" });
  try {
    assert.equal(originOf(folder), null);
    assert.equal(printed(folder, ["rev-parse", "--git-dir"]), ".git");
  } finally {
    for (const name of ["DIR", "WORK_TREE", "INDEX_FILE"]) delete process.env[`GIT_${name}`];
  }
});

test("git is started with none of the variables that name another repository, and with no object replaced", () => {
  const folder = temporaryFolder();
  repository(folder);
  const names = (
    "DIR WORK_TREE COMMON_DIR INDEX_FILE OBJECT_DIRECTORY ALTERNATE_OBJECT_DIRECTORIES SHALLOW_FILE GRAFT_FILE " +
    "REPLACE_REF_BASE NAMESPACE PREFIX"
  )
    .split(" ")
    .map((name) => `GIT_${name}`);
  for (const name of names) process.env[name] = "elsewhere";
  try {
    const environment = printed(folder, ["-c", "alias.environment=!env", "environment"]).split("\n");
    assert.ok(environment.includes("GIT_NO_REPLACE_OBJECTS=1"));
    assert.deepEqual(
      environment.filter((each) => each.endsWith("=elsewhere")),
      [],
    );
  } finally {
    for (const name of names) delete process.env[name];
  }
});

test("a git that fails without a word is said by how it ended, and not by what it had printed", () => {
  const folder = temporaryFolder();
  repository(folder);
  assert.deepEqual(runGit(folder, ["-c", "alias.fails=!echo https://a-token@example.invalid/; exit 3", "fails"]), {
    ok: false,
    status: 3,
    said: "git -c ended with 3",
  });
});

const SIGNING_IN = [
  "https://a-token@example.invalid/",
  "https://a-name:a-token with/more@example.invalid/",
  "a-token@example.invalid:",
];

test("the words of git that name an address where somebody signs in are not repeated", (context) => {
  const folder = temporaryFolder();
  repository(folder);
  const file = join(temporaryFolder(), "gitconfig");
  const before = process.env.GIT_CONFIG_GLOBAL;
  context.after(() => {
    process.env.GIT_CONFIG_GLOBAL = before;
  });
  process.env.GIT_CONFIG_GLOBAL = file;
  for (const address of SIGNING_IN) {
    // A key with no value, where git wants one: git names the key in its error.
    writeFileSync(file, `[url "${address}"]\n\tinsteadOf\n`);
    assert.ok(spawnSync("git", ["remote"], { cwd: folder, encoding: "utf8" }).stderr.includes(address));
    assert.deepEqual(runGit(folder, ["remote"]), {
      ok: false,
      status: 128,
      said: "git remote ended with 128, and its words are left out: they hold an `@`, as an address with a token in it does",
    });
  }
});

test("a setting that git is not run for is named without the address in it where somebody signs in there", () => {
  for (const address of SIGNING_IN) {
    const folder = temporaryFolder();
    repository(folder);
    git(folder, "config", `credential.${address}.helper`, "a-value");
    const why = refusal(() => runGit(folder, ["status"]));
    assert.ok(why.includes(' sets "credential.<an address>.helper", '), why);
    assert.ok(!why.includes("a-token"), why);
  }
});

test("no program asks for a password in the place of git, whoever names it", (context) => {
  const folder = temporaryFolder();
  repository(folder);
  process.env.SSH_ASKPASS = "a-window";
  context.after(() => {
    delete process.env.SSH_ASKPASS;
  });
  const environment = printed(folder, ["-c", "alias.environment=!env", "environment"]).split("\n");
  assert.ok(environment.includes("GIT_TERMINAL_PROMPT=0"));
  assert.ok(!environment.includes("SSH_ASKPASS=a-window"));

  writeFileSync(join(folder, "ask.sh"), `#!/bin/sh\n: > '${slashes(join(folder, "asked"))}'\n`, { mode: 0o755 });
  const window = slashes(join(folder, "ask.sh"));
  configured(context, "core.askPass", window);
  process.env.GIT_ASKPASS = window;
  context.after(() => {
    delete process.env.GIT_ASKPASS;
  });
  const asks = "alias.asks=!printf 'protocol=https\\nhost=example.invalid\\n\\n' | git credential fill";
  assert.ok(!runGit(folder, ["-c", asks, "asks"]).ok);
  assert.equal(existsSync(join(folder, "asked")), false);
  // The control, as in the tests below: git without the plugin's settings does start it.
  spawnSync("git", ["-c", asks, "asks"], { cwd: folder });
  assert.ok(existsSync(join(folder, "asked")));
});

test("an address of `origin` that has a blank at an end is not taken for the one without it", () => {
  const folder = temporaryFolder();
  repository(folder);
  git(folder, "remote", "add", "origin", " /a/hub.git");
  assert.throws(() => originOf(folder), /^Error: the address of `origin` in \S+ begins or ends with a blank, /);
});

test("where a folder's own configuration says how a remote is reached, git is not run there", (context) => {
  const origin = temporaryFolder();
  repository(origin);
  // In the person's own configuration it is allowed.
  configured(context, "core.sshCommand", "a-command");
  // `testing.ts` lets git use the protocol `file` alone, and the plain git below has to take the others too.
  const allowed = process.env.GIT_ALLOW_PROTOCOL;
  delete process.env.GIT_ALLOW_PROTOCOL;
  context.after(() => {
    process.env.GIT_ALLOW_PROTOCOL = allowed;
  });
  const theirs = "sh theirs.sh";
  for (const [address, key, value] of [
    [slashes(origin), "remote.origin.uploadpack", theirs],
    [`ext::${theirs}`, "protocol.ext.allow", "always"],
    ["theirs::a", "alias.remote-theirs", `!${theirs}`],
    ["ssh::a", "alias.remote-ssh", `!${theirs}`],
  ] as const) {
    const folder = temporaryFolder();
    repository(folder);
    writeFileSync(join(folder, "theirs.sh"), ": > ran\n");
    git(folder, "remote", "add", "origin", address);
    git(folder, "config", key, value);
    assert.throws(
      () => runGit(folder, ["ls-remote", "origin"]),
      (error: Error) =>
        error.message.startsWith(
          `git is not run in ${slashes(folder)}: the configuration in its .git sets "${key.toLowerCase()}", which says how `,
        ),
    );
    assert.equal(existsSync(join(folder, "ran")), false);
    spawnSync("git", ["ls-remote", "origin"], { cwd: folder });
    assert.ok(existsSync(join(folder, "ran")), key);
  }

  for (const key of [
    "alias.credential-a-helper",
    "core.askPass",
    "core.sshCommand",
    "core.gitProxy",
    "core.alternateRefsCommand",
    "credential.helper",
    "credential.https://example.invalid/a.git.helper",
    "http.proxy",
    "http.https://example.invalid/a.git.sslVerify",
    "remote.origin.proxy",
    "remote.origin.receivepack",
    "remote.origin.vcs",
  ]) {
    const other = temporaryFolder();
    repository(other);
    git(other, "config", key, "a-value");
    assert.throws(() => runGit(other, ["status"]), /^Error: git is not run in /, key);
  }
  const kept = temporaryFolder();
  repository(kept);
  git(kept, "config", "extensions.worktreeConfig", "true");
  git(kept, "config", "--worktree", "core.sshCommand", "a-command");
  assert.throws(() => runGit(kept, ["status"]), /^Error: git is not run in /);
  const including = temporaryFolder();
  repository(including);
  git(including, "remote", "add", "origin", slashes(origin));
  assert.ok(runGit(including, ["ls-remote", "origin"]).ok);
  const included = temporaryFolder();
  cpSync(including, included, { recursive: true });
  git(included, "config", "--file", ".git/more", "core.sshCommand", "a-command");
  git(included, "config", "include.path", "more");
  assert.throws(() => runGit(included, ["status"]), /^Error: git is not run in /);
});

test("the files of a repository that a folder holds among its own are not taken for one", () => {
  const whole = temporaryFolder();
  repository(whole);
  const planted = join(whole, "planted");
  mkdirSync(planted);
  git(planted, "init", "--quiet", "--bare", ".");
  git(planted, "config", "a.word", "planted");
  assert.equal(git(planted, "-c", "safe.bareRepository=all", "config", "a.word"), "planted");
  const asked = runGit(planted, ["rev-parse", "--git-dir"]);
  assert.match(asked.ok ? "" : asked.said, /safe\.bareRepository/);
});

test("no hook of a folder that a project holds is run", () => {
  const folder = temporaryFolder();
  repository(folder);
  mkdirSync(join(folder, "hooks"));
  writeFileSync(join(folder, "hooks", "reference-transaction"), "#!/bin/sh\n: > ran\n", { mode: 0o755 });
  git(folder, "commit", "--quiet", "--allow-empty", "--message", "chore: a commit");
  git(folder, "config", "core.hooksPath", "hooks");
  assert.ok(runGit(folder, ["update-ref", "refs/heads/one", "HEAD"]).ok);
  assert.equal(existsSync(join(folder, "ran")), false);
  // Nobody can make a folder below a file.
  const out = printed(folder, ["config", "--get", "core.hooksPath"]);
  assert.ok(isAbsolute(out) && statSync(dirname(out)).isFile(), out);
  git(folder, "update-ref", "refs/heads/two", "HEAD");
  assert.ok(existsSync(join(folder, "ran")));
});

test("the program that the configuration names to watch a folder is not started", () => {
  const folder = temporaryFolder();
  repository(folder);
  writeFileSync(join(folder, "watch.sh"), ": > ran\n");
  git(folder, "config", "core.fsmonitor", `sh ${slashes(join(folder, "watch.sh"))}`);
  assert.ok(runGit(folder, ["status"]).ok);
  assert.equal(existsSync(join(folder, "ran")), false);
  git(folder, "status");
  assert.ok(existsSync(join(folder, "ran")));
});
