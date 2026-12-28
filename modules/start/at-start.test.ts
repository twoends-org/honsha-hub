// Tests of what a session in a home is told at its start, by the hook that Claude Code runs, and of what its rule on the
// accepted points has in common with the head of the file that holds them.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { HUB_FILE, placeFile, writePlace } from "../../base/hub.ts";
import { PLUGIN_ROOT } from "../../base/paths.ts";
import { committed, git, hubOf, temporaryFolder } from "../../base/testing.ts";

const RULES = readFileSync(join(import.meta.dirname, "at-start.md"), "utf8");

const startIn = (folder: string, source = "startup") =>
  spawnSync(process.execPath, [join(PLUGIN_ROOT, "base", "start.mjs"), "hook-start"], {
    input: JSON.stringify({ cwd: folder, source }),
    encoding: "utf8",
  });

function toldIn(folder: string, source?: string): string {
  const started = startIn(folder, source);
  assert.equal(started.stderr, "");
  assert.equal(started.status, 0);
  return started.stdout;
}

function namedHub(): string {
  const hub = hubOf([]);
  writePlace(hub);
  return hub;
}

test("a session in the home, or in a folder of it, is told its rules at each start, and one elsewhere nothing", () => {
  const hub = namedHub();
  mkdirSync(join(hub, "lessons"));
  assert.match(RULES, /^ {2}- A point of `accepted\.md` is open once what opens it again came true/m);
  assert.equal(toldIn(hub), RULES);
  assert.equal(toldIn(join(hub, "lessons")), RULES);
  assert.equal(toldIn(committed()), "");
});

test("what goes in the accepted points is said to each session, and at the head of the file that a new home gets", () => {
  const head = readFileSync(join(import.meta.dirname, "documents", "accepted.md"), "utf8");
  for (const text of [RULES, head].map((each) => each.replaceAll(/\s+/g, " "))) {
    assert.match(
      text,
      /lets somebody do a thing that they could not do already, and costs more to correct than it is worth/,
    );
    assert.match(
      text,
      /What bears on the security and lets nobody do anything new is told to (?:them|the person), and written nowhere\./,
    );
    assert.match(
      text,
      /A fault with no bearing on the security .*is written where the instructions of its repository say/,
    );
    assert.match(text, /A hole in the security is never accepted/);
  }
});

test("a session is told that a weak point is corrected, and declared nowhere, and written only as the person says", () => {
  const text = RULES.replaceAll(/\s+/g, " ");
  assert.match(
    text,
    /is corrected, by an entry where it is a project's, and no README and no other file declares it\./,
  );
  assert.match(
    text,
    /where others than they can, write a weak point here, .+, only once they, told who reads it, said yes\./,
  );
});

test("of an assessment a session leaves out what is written as a fault, and gives the number of what changes nothing", () => {
  assert.match(
    RULES.replaceAll(/\s+/g, " "),
    /neither planned nor in `accepted\.md`\. Leave out a fault with no bearing on the security that is written where those of its repository go\. Of what bears on the security and lets nobody do anything new, say only how many there are\./,
  );
});

test("a folder that holds the file of a home, and is not the one that the machine names, is told nothing", () => {
  const other = hubOf([]);
  rmSync(placeFile(), { force: true });
  assert.equal(toldIn(other), "");
  const hub = namedHub();
  assert.equal(toldIn(other), "");
  // git is asked in the home alone: here it would fail.
  const broken = hubOf([]);
  rmSync(join(broken, ".git"), { recursive: true });
  writeFileSync(join(broken, ".git"), "gitdir: not-there\n");
  assert.equal(toldIn(broken), "");
  // A repository in the home is not the home either.
  renameSync(other, join(hub, "other"));
  assert.equal(toldIn(join(hub, "other")), "");
  writePlace(join(hub, "gone"));
  assert.equal(toldIn(hub), "");
});

test("what a session's folder holds is looked at through no link: one that leads nowhere counts as one that does", () => {
  const nowhere = join(temporaryFolder(), "not-there");
  const hub = namedHub();
  rmSync(join(hub, HUB_FILE));
  // Windows lets every user make a link of this kind.
  symlinkSync(nowhere, join(hub, HUB_FILE), "junction");
  assert.equal(toldIn(hub), RULES);
  const inner = join(hub, "inner");
  mkdirSync(inner);
  assert.equal(toldIn(inner), RULES);
  symlinkSync(nowhere, join(inner, ".git"), "junction");
  assert.equal(toldIn(inner), "");
});

test("a session in a worktree of the home is told its rules, wherever the worktree is", () => {
  const hub = namedHub();
  git(hub, "add", "--all");
  git(hub, "commit", "--quiet", "--message", "chore: a home");
  for (const folder of [join(hub, ".claude", "worktrees", "one"), join(temporaryFolder(), "a worktree è")]) {
    git(hub, "worktree", "add", "--quiet", "--detach", folder);
    assert.equal(toldIn(folder), RULES, folder);
  }
});

test("where git does not answer in the home, a session in a worktree of it is told nothing, and the person why", () => {
  const hub = namedHub();
  git(hub, "add", "--all");
  git(hub, "commit", "--quiet", "--message", "chore: a home");
  const folder = join(temporaryFolder(), "worktree");
  git(hub, "worktree", "add", "--quiet", "--detach", folder);
  writeFileSync(join(hub, ".git", "config"), "[core\n");
  const { status, stdout, stderr } = startIn(folder);
  assert.deepEqual([status, stdout], [1, ""]);
  assert.match(stderr, /^honsha-hub: git did not say which worktrees \S+ has: fatal: bad config line 1 [^\n]+\n$/);
  assert.equal(toldIn(hub), RULES);
});

test("where the machine's word on its home is broken, a session in one is told nothing, and the person why", () => {
  const hub = hubOf([]);
  writeFileSync(placeFile(), "{}");
  const { status, stdout, stderr } = startIn(hub);
  assert.deepEqual([status, stdout], [1, ""]);
  assert.match(stderr, /^honsha-hub: .+ holds no whole path under `hub`: [^\n]+\n$/);
  assert.equal(toldIn(committed()), "");
});

test("a session whose context was made shorter is told them again, since that may have dropped them", () => {
  assert.equal(toldIn(namedHub(), "compact"), RULES);
  const { hooks } = JSON.parse(readFileSync(join(PLUGIN_ROOT, "hooks", "hooks.json"), "utf8")) as {
    hooks: { SessionStart: { matcher: string }[] };
  };
  assert.deepEqual(
    hooks.SessionStart.map(({ matcher }) => matcher),
    ["startup|resume|clear|compact"],
  );
});

test("a session is told them whatever the settings of the home hold, which the hook does not read", () => {
  const hub = namedHub();
  writeFileSync(join(hub, HUB_FILE), "{");
  assert.equal(toldIn(hub), RULES);
  rmSync(join(hub, HUB_FILE));
  mkdirSync(join(hub, HUB_FILE));
  assert.equal(toldIn(hub), RULES);
});
