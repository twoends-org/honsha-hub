// Tests of the copies of what was merged, against repositories of their own.

import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { copiesOf } from "./copies.ts";
import { NOT_FROM_THE_REMOTE, runGit } from "../../base/git.ts";
import { committed, git, published, slashes, temporaryFolder } from "../../base/testing.ts";

/** What the file `a.txt` holds in the copy of a folder, or why there is no copy; the copy is taken away. */
function copied(folder: string): string {
  const { made, remove } = copiesOf([folder]);
  const [copy] = made;
  assert.ok(copy !== undefined);
  try {
    return "at" in copy ? readFileSync(join(copy.at, "a.txt"), "utf8") : copy.why;
  } finally {
    remove();
    if ("at" in copy) {
      // Every folder above it is the user's or the system's own.
      assert.equal(dirname(dirname(copy.at)), homedir());
      assert.ok(!existsSync(dirname(copy.at)));
    }
  }
}

/** Writes the file and commits it, under what it holds. */
function commit(folder: string, text: string): void {
  writeFileSync(join(folder, "a.txt"), text);
  git(folder, "add", "--all");
  git(folder, "commit", "--quiet", "--message", `feat: ${text}`);
}

/** What is said where the person's own branch of this name lacks what `origin` holds on it. */
const lacks = (branch: string, folder: string): string =>
  `${branch} in ${folder} lacks the last commit of ${branch} on \`origin\`, and what a project names is run only once the ` +
  `person has it there: bring ${branch} level, with \`git pull --ff-only\` on it`;

test("a copy holds what the default branch of `origin` holds, whatever the folder and the clone hold", () => {
  const shop = committed((folder) => writeFileSync(join(folder, "a.txt"), "merged"));
  assert.equal(copied(shop), "merged", "a repository with no remote");
  const origin = published(shop);

  // Someone's branch, that the person takes to read it, and that the clone is told to be the default one.
  git(shop, "switch", "--quiet", "--create", "theirs");
  commit(shop, "theirs");
  git(shop, "push", "--quiet", "origin", "theirs");
  git(shop, "update-ref", "refs/remotes/origin/main", "theirs");
  git(shop, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/main");
  assert.equal(copied(shop), "merged");

  // A branch that was merged with its history: the folder stays on a commit of it that a later one corrected.
  const other = join(temporaryFolder(), "other");
  git(shop, "clone", "--quiet", "--branch", "theirs", origin, other);
  commit(other, "corrected");
  git(other, "push", "--quiet", "origin", "theirs:main");
  // Nobody has it here yet: what it names is not run, though the clone holds the commit.
  git(shop, "fetch", "--quiet", "origin", "main");
  assert.equal(copied(shop), lacks("main", shop));
  git(shop, "fetch", "--quiet", "origin", "main:main");
  assert.equal(copied(shop), "corrected");
  // A commit of the person's own that is not published yet is not run either.
  git(shop, "switch", "--quiet", "main");
  commit(shop, "mine");
  assert.equal(copied(shop), "corrected");
  git(shop, "switch", "--quiet", "theirs");

  // Their files over a merged commit, and another default branch.
  writeFileSync(join(shop, "a.txt"), "in no commit");
  assert.equal(copied(shop), "corrected");
  git(other, "switch", "--quiet", "--create", "trunk");
  commit(other, "trunk");
  git(other, "push", "--quiet", "origin", "trunk");
  git(origin, "symbolic-ref", "HEAD", "refs/heads/trunk");
  assert.equal(copied(shop), lacks("trunk", shop));
  git(shop, "fetch", "--quiet", "origin", "trunk:trunk");
  assert.equal(copied(shop), "trunk");

  assert.equal(readFileSync(join(shop, "a.txt"), "utf8"), "in no commit");
  assert.equal(git(shop, "rev-parse", "--abbrev-ref", "HEAD"), "theirs");
});

test("a commit that a clone lacks is not brought to it, also where git would ask the remote for it by itself", () => {
  const from = committed((folder) => writeFileSync(join(folder, "a.txt"), "merged"));
  git(from, "config", "uploadpack.allowFilter", "true");
  const shop = join(temporaryFolder(), "shop");
  git(from, "clone", "--quiet", "--filter=blob:none", pathToFileURL(from).href, shop);
  commit(from, "later");
  assert.equal(copied(shop), lacks("main", shop));
  const later = git(from, "rev-parse", "HEAD");
  assert.equal(runGit(shop, ["cat-file", "-e", later], NOT_FROM_THE_REMOTE).ok, false);
  // A git that is told nothing brings it.
  git(shop, "cat-file", "-e", later);
  assert.ok(runGit(shop, ["cat-file", "-e", later], NOT_FROM_THE_REMOTE).ok);
});

test("no hook runs as a copy is made", () => {
  const shop = committed((folder) => writeFileSync(join(folder, "a.txt"), "merged"));
  const hooks = temporaryFolder();
  const ran = join(hooks, "ran");
  writeFileSync(join(hooks, "post-checkout"), `#!/bin/sh\necho ran > '${slashes(ran)}'\n`, { mode: 0o755 });
  const configuration = process.env.GIT_CONFIG_GLOBAL;
  const mine = join(hooks, "gitconfig");
  writeFileSync(mine, `[core]\n\thooksPath = ${slashes(hooks)}\n`);
  process.env.GIT_CONFIG_GLOBAL = mine;
  try {
    assert.equal(copied(shop), "merged");
    assert.ok(!existsSync(ran));
  } finally {
    process.env.GIT_CONFIG_GLOBAL = configuration;
  }
});

test("a folder that cannot be copied says why, and stops no other", () => {
  const well = committed((folder) => writeFileSync(join(folder, "a.txt"), "merged"));
  const silent = committed();
  git(silent, "remote", "add", "origin", slashes(join(silent, "nowhere")));
  const { made, remove } = copiesOf([silent, temporaryFolder(), well]);
  remove();
  const [first, second, third] = made;
  assert.match(first !== undefined && "why" in first ? first.why : "", /^git got no answer from `origin` in /);
  assert.match(second !== undefined && "why" in second ? second.why : "", /^git cannot work in /);
  assert.ok(third !== undefined && "at" in third);
});

test("where no folder can be made for the copies, each says why", () => {
  const before = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE };
  const nowhere = join(temporaryFolder(), "nowhere");
  Object.assign(process.env, { HOME: nowhere, USERPROFILE: nowhere });
  try {
    const { made, remove } = copiesOf([nowhere]);
    const [only] = made;
    assert.match(
      only !== undefined && "why" in only ? only.why : "",
      /^no folder could be made for a copy of it: ENOENT/,
    );
    assert.equal(remove(), null);
  } finally {
    Object.assign(process.env, before);
  }
});
