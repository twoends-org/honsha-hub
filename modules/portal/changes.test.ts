// Tests of the last changes of a project: of which branch they are, and what is said where there are none.

import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { gitBefore245 } from "../../base/git-testing.ts";
import { NOT_FROM_THE_REMOTE, runGit } from "../../base/git.ts";
import { asMerged, committed, git, refusal, repository, temporaryFolder } from "../../base/testing.ts";
import { changesIn } from "./changes.ts";

const commit = (folder: string, title: string): string =>
  git(folder, "commit", "--quiet", "--allow-empty", "--message", title);

const titles = (folder: string): string[] => changesIn(folder).last.map(({ title }) => title);

test("the last three changes of `origin`'s default branch are given, the newest first, whatever the folder is on", () => {
  const folder = committed();
  for (const title of ["one", "two", "three"]) commit(folder, title);
  asMerged(folder);
  git(folder, "switch", "--quiet", "--create", "a-branch");
  commit(folder, "not merged");
  assert.equal(changesIn(folder).branch, "origin/main");
  assert.deepEqual(titles(folder), ["three", "two", "one"]);
  assert.match(changesIn(folder).last[0]?.at ?? "", /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/);
});

test("where the clone does not know that branch, or no longer holds it, they are of the one that the folder is on", () => {
  const folder = committed();
  assert.deepEqual([changesIn(folder).branch, titles(folder)], ["main", ["chore: a home"]]);
  git(folder, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/gone");
  assert.equal(changesIn(folder).branch, "main");
  git(folder, "checkout", "--quiet", "--detach");
  assert.deepEqual([changesIn(folder).branch, titles(folder)], [null, ["chore: a home"]]);
});

test("a tag of the branch's name does not take its place", () => {
  const folder = committed();
  git(folder, "tag", "main");
  commit(folder, "after the tag");
  assert.deepEqual(titles(folder), ["after the tag", "chore: a home"]);
});

test("in a clone made without some of its objects, a commit that it lacks is not asked of the remote", () => {
  const [from, clone] = [committed(), join(temporaryFolder(), "clone")];
  git(from, "config", "uploadpack.allowFilter", "true");
  git(from, "clone", "--quiet", "--filter=blob:none", pathToFileURL(from).href, clone);
  commit(from, "not fetched");
  const lacks = git(from, "rev-parse", "HEAD");
  const refs = join(clone, ".git", "refs", "remotes", "origin");
  mkdirSync(refs, { recursive: true });
  writeFileSync(join(refs, "main"), `${lacks}\n`);
  assert.deepEqual([changesIn(clone).branch, titles(clone)], ["main", ["chore: a home"]]);
  assert.ok(!runGit(clone, ["cat-file", "-e", lacks], NOT_FROM_THE_REMOTE).ok, "nothing was brought from the remote");
});

test(
  "the changes of such a clone are not read by a git that cannot be told to ask no remote",
  {
    skip: process.platform === "win32",
  },
  (context) => {
    const folder = committed();
    gitBefore245(context);
    assert.deepEqual(titles(folder), ["chore: a home"]);
    git(folder, "config", "remote.origin.promisor", "true");
    assert.match(
      refusal(() => changesIn(folder)),
      /is not looked at: .* older than 2\.45, would ask the remote for them$/,
    );
  },
);

test("a repository with no commit has no change, and a folder where git cannot work is an error", () => {
  const folder = temporaryFolder();
  assert.notEqual(
    refusal(() => changesIn(folder)),
    "",
  );
  repository(folder);
  assert.deepEqual(changesIn(folder), { branch: null, last: [] });
});

test("a change with no title keeps its day", () => {
  const folder = committed();
  git(folder, "commit", "--quiet", "--amend", "--allow-empty-message", "--message", "");
  const [only] = changesIn(folder).last;
  assert.equal(only?.title, "");
  assert.equal(only.at, git(folder, "log", "-1", "--format=%cI"));
});

test("a title is cut, and shows the signs that nobody sees", () => {
  const folder = committed();
  const file = join(temporaryFolder(), "message");
  writeFileSync(file, `a\u202Eb${"c".repeat(300)}\n`);
  git(folder, "commit", "--quiet", "--allow-empty", "--file", file);
  const [title = ""] = titles(folder);
  assert.ok(title.startsWith("a\\u202eb") && title.endsWith("…"), title);
});
