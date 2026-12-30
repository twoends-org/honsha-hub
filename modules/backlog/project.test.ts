// Tests of how a project stands with Honsha, and of what landed on the default branch of its `origin`.

import assert from "node:assert/strict";
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { pathToFileURL } from "node:url";
import {
  asMerged,
  committed,
  configured,
  git,
  refusal,
  repository,
  slashes,
  temporaryFolder,
} from "../../base/testing.ts";
import { joinOf, landedIn, type Landed, standsOnDefault } from "./project.ts";

function aProject(): string {
  const shop = temporaryFolder();
  repository(shop);
  git(shop, "commit", "--quiet", "--allow-empty", "--message", "chore: a project");
  return shop;
}

function withOrigin(): { from: string; shop: string } {
  const from = aProject();
  const shop = join(temporaryFolder(), "shop");
  git(from, "clone", "--quiet", pathToFileURL(from).href, shop);
  return { from, shop };
}

function commitAll(folder: string): void {
  git(folder, "add", "--all");
  git(folder, "commit", "--quiet", "--message", "chore: join");
}

function work(folder: string, name: string, words: string): void {
  mkdirSync(join(folder, "docs", "work"), { recursive: true });
  writeFileSync(join(folder, "docs", "work", name), `# A work\n\n${words}\n`);
  commitAll(folder);
}

const landed = (shop: string, stale: () => void = () => assert.fail("the clone's own fetch failed")): Landed =>
  landedIn(slashes(shop), "entry 0012 of the hub", stale);

/** Leaves out the last commits, which are there where no work names the entry. */
const worksOf = (shop: string): Landed => ({ ...landed(shop), commits: [] });

const on = (branch: string, ...works: string[]): Landed => ({ branch: `origin/${branch}`, works, commits: [] });

test("the default branch is the one that the profile names, whatever the remote's is and whatever a tag is called", () => {
  const shop = aProject();
  asMerged(shop);
  // For short, `origin/develop` would mean this tag, which is another commit.
  git(shop, "tag", "origin/develop");
  git(shop, "switch", "--quiet", "--create", "develop");
  writeFileSync(join(shop, "honsha.json"), '{ "defaultBranch": "develop" }');
  commitAll(shop);
  git(shop, "update-ref", "refs/remotes/origin/develop", "HEAD");
  git(shop, "switch", "--quiet", "--create", "work/0002-a-change");
  git(shop, "branch", "--quiet", "--delete", "--force", "develop");
  assert.equal(joinOf(shop), "joined");
});

test("a profile that says no branch that git knows is of a project that has joined, whose session Honsha tells what is wrong", () => {
  const shop = aProject();
  for (const profile of ["{", '{ "defaultBranch": 1 }', '{ "defaultBranch": "--a" }', '{ "defaultBranch": "gone" }']) {
    writeFileSync(join(shop, "honsha.json"), profile);
    assert.equal(joinOf(shop), "joined", profile);
  }
  // Longer than any profile, it is not read.
  writeFileSync(join(shop, "honsha.json"), `{}${" ".repeat(1_000_000)}`);
  assert.equal(joinOf(shop), "joined");
});

test("a branch that git knows and cannot read says nothing, and the other one does not decide alone", () => {
  const from = aProject();
  git(from, "config", "uploadpack.allowFilter", "true");
  writeFileSync(join(from, "honsha.json"), "{}");
  const shop = join(temporaryFolder(), "shop");
  git(from, "clone", "--quiet", "--no-checkout", "--filter=tree:0", pathToFileURL(from).href, shop);
  // Only `origin`'s default branch holds the join, and this clone lacks its tree, which its remote no longer gives.
  commitAll(from);
  git(shop, "fetch", "--quiet", "origin");
  writeFileSync(join(shop, "honsha.json"), "{}");
  git(shop, "ls-tree", "refs/heads/main");
  git(shop, "remote", "set-url", "origin", join(shop, "gone"));
  assert.equal(joinOf(shop), "joined");
  // Neither does a branch that can be read, and that the folder's profile names in the place of the default one.
  git(shop, "branch", "--quiet", "an-old-one", "refs/heads/main");
  writeFileSync(join(shop, "honsha.json"), '{ "defaultBranch": "an-old-one" }');
  assert.equal(joinOf(shop), "joined");
  assert.equal(standsOnDefault(shop), false);
  // With no profile in the folder either, a branch that git cannot read is not taken for one that lacks it.
  rmSync(join(shop, "honsha.json"));
  git(shop, "update-ref", "refs/heads/main", "refs/remotes/origin/main");
  assert.equal(joinOf(shop), "joined");
});

test("a project whose folder stands on a branch without the profile has joined where the default branch holds it", () => {
  const shop = aProject();
  const before = git(shop, "rev-parse", "HEAD");
  writeFileSync(join(shop, "honsha.json"), "{}");
  commitAll(shop);
  const after = git(shop, "rev-parse", "HEAD");
  git(shop, "switch", "--quiet", "--create", "an-old-one", before);
  assert.equal(joinOf(shop), "joined");
  // `main` counts before `master`, wherever each is, and the branch that `origin` calls its default one before both.
  git(shop, "update-ref", "refs/remotes/origin/master", before);
  assert.equal(joinOf(shop), "joined");
  git(shop, "update-ref", "refs/remotes/origin/main", before);
  assert.equal(joinOf(shop), "none");
  git(shop, "update-ref", "refs/remotes/origin/trunk", after);
  git(shop, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/trunk");
  assert.equal(joinOf(shop), "joined");
  // Mode 120000 is a symbolic link: a profile that is held as one is none.
  const link = git(shop, "rev-parse", `${after}:honsha.json`);
  git(shop, "update-index", "--add", "--cacheinfo", `120000,${link},honsha.json`);
  git(shop, "update-ref", "refs/remotes/origin/trunk", git(shop, "commit-tree", "-m", "x", git(shop, "write-tree")));
  assert.equal(joinOf(shop), "none");
});

test("a project has joined where its default branch holds the profile, whatever branch the folder's own names", () => {
  const shop = aProject();
  git(shop, "branch", "--quiet", "an-old-one");
  writeFileSync(join(shop, "honsha.json"), "{}");
  commitAll(shop);
  git(shop, "switch", "--quiet", "--create", "a-change");
  writeFileSync(join(shop, "honsha.json"), '{ "defaultBranch": "an-old-one" }');
  commitAll(shop);
  // With no remote, and with one that calls `main` its default branch.
  assert.equal(joinOf(shop), "joined");
  asMerged(shop);
  git(shop, "update-ref", "refs/remotes/origin/main", "refs/heads/main");
  git(shop, "update-ref", "refs/remotes/origin/an-old-one", "refs/heads/an-old-one");
  assert.equal(joinOf(shop), "joined");
});

test("a folder stands on the default branch where the profile that is merged names it, and not where its own does", () => {
  const shop = aProject();
  assert.equal(standsOnDefault(shop), true);
  git(shop, "switch", "--quiet", "--create", "a-change");
  assert.equal(standsOnDefault(shop), false);
  writeFileSync(join(shop, "honsha.json"), '{ "defaultBranch": "a-change" }');
  commitAll(shop);
  assert.equal(standsOnDefault(shop), false);
  git(shop, "branch", "--quiet", "--force", "main", "HEAD");
  assert.equal(standsOnDefault(shop), true);
  git(shop, "switch", "--quiet", "main");
  assert.equal(standsOnDefault(shop), false);
  git(shop, "switch", "--quiet", "--detach", "a-change");
  assert.equal(standsOnDefault(shop), false);
});

test("with no profile merged, the default branch is the one that `origin` calls so, and else a usual one", () => {
  const shop = aProject();
  git(shop, "branch", "--quiet", "--move", "trunk");
  // No usual one is there, and nothing says that this is the default one. A join that names it is still told as one.
  assert.equal(standsOnDefault(shop), false);
  writeFileSync(join(shop, "honsha.json"), '{ "defaultBranch": "trunk" }');
  assert.equal(joinOf(shop), "begun");
  rmSync(join(shop, "honsha.json"));
  git(shop, "update-ref", "refs/remotes/origin/trunk", "HEAD");
  assert.equal(standsOnDefault(shop), false);
  git(shop, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/trunk");
  assert.equal(standsOnDefault(shop), true);
  git(shop, "switch", "--quiet", "--create", "main");
  assert.equal(standsOnDefault(shop), false);
  git(shop, "symbolic-ref", "--delete", "refs/remotes/origin/HEAD");
  assert.equal(standsOnDefault(shop), true);
  // Where there is an `origin`, a usual name alone makes no branch the default one.
  git(shop, "remote", "add", "origin", pathToFileURL(shop).href);
  assert.equal(standsOnDefault(shop), false);
});

test("a merged profile that cannot be read says no default branch, and a repository with no commit has nothing to look at", () => {
  const shop = aProject();
  writeFileSync(join(shop, "honsha.json"), "{");
  commitAll(shop);
  assert.equal(standsOnDefault(shop), false);
  // A commit with no branch and no tag, as of a revision that was fetched alone, is one to look at.
  const alone = temporaryFolder();
  repository(alone);
  git(alone, "fetch", "--quiet", pathToFileURL(shop).href, "HEAD");
  git(alone, "checkout", "--quiet", "FETCH_HEAD");
  assert.equal(standsOnDefault(alone), false);
  const empty = temporaryFolder();
  repository(empty);
  git(empty, "symbolic-ref", "HEAD", "refs/heads/trunk");
  assert.equal(standsOnDefault(empty), true);
  // With no commit of its own, a branch where others hold some is told by its name.
  const orphan = aProject();
  git(orphan, "symbolic-ref", "HEAD", "refs/heads/docs");
  assert.equal(standsOnDefault(orphan), false);
});

const OFF = '{ "modulesOff": ["guards", "upkeep", "flow"] }';

function merged(shop: string, profile: string): void {
  writeFileSync(join(shop, "honsha.json"), profile);
  commitAll(shop);
  asMerged(shop);
}

test("a project publishes from its default branch where its folder and that branch both turn `flow` and `guards` off", () => {
  const shop = aProject();
  writeFileSync(join(shop, "honsha.json"), OFF);
  commitAll(shop);
  // With no remote the branch on this machine is the merged one.
  assert.equal(joinOf(shop), "publishes");
  // With one, that branch is the default one only where `origin` is known to call it so.
  git(shop, "remote", "add", "origin", pathToFileURL(shop).href);
  assert.equal(joinOf(shop), "joined");
  asMerged(shop);
  assert.equal(joinOf(shop), "publishes");
});

test("a project with one of the two modules on, or with others alone off, is worked on as any that has joined", () => {
  for (const off of ['["flow"]', '["guards"]', '["upkeep", "due"]', "[]", '"flow guards"', "null"]) {
    const shop = aProject();
    merged(shop, `{ "modulesOff": ${off} }`);
    assert.equal(joinOf(shop), "joined", off);
  }
});

test("a change that turns the two modules off, or on, counts once it is merged", () => {
  for (const [before, after] of [
    ["{}", OFF],
    [OFF, "{}"],
    [OFF, "{"],
    ["{", OFF],
  ] as const) {
    const shop = aProject();
    merged(shop, before);
    writeFileSync(join(shop, "honsha.json"), after);
    assert.equal(joinOf(shop), "joined", after);
    // Neither does a commit here that `origin` does not hold.
    commitAll(shop);
    assert.equal(joinOf(shop), "joined", after);
  }
  // A folder that stands on a branch without the profile says nothing of the modules.
  const shop = aProject();
  merged(shop, OFF);
  rmSync(join(shop, "honsha.json"));
  assert.equal(joinOf(shop), "joined");
});

test("a project whose default branch is not known, or holds no profile, does not count as one that publishes", () => {
  const shop = aProject();
  asMerged(shop);
  git(shop, "switch", "--quiet", "--create", "develop");
  writeFileSync(join(shop, "honsha.json"), '{ "defaultBranch": "develop", "modulesOff": ["flow", "guards"] }');
  commitAll(shop);
  git(shop, "update-ref", "refs/remotes/origin/develop", "HEAD");
  assert.equal(joinOf(shop), "joined");
  git(shop, "symbolic-ref", "--delete", "refs/remotes/origin/HEAD");
  git(shop, "update-ref", "-d", "refs/remotes/origin/main");
  git(shop, "branch", "--quiet", "--delete", "--force", "main");
  assert.equal(joinOf(shop), "joined");
  git(shop, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/develop");
  assert.equal(joinOf(shop), "publishes");
  // The branch that the usual one names may hold a profile that cannot be read.
  git(shop, "update-ref", "refs/remotes/origin/main", "HEAD");
  git(shop, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/main");
  const own = readFileSync(join(shop, "honsha.json"), "utf8");
  writeFileSync(join(shop, "honsha.json"), "{");
  commitAll(shop);
  git(shop, "update-ref", "refs/remotes/origin/develop", "HEAD");
  writeFileSync(join(shop, "honsha.json"), own);
  assert.equal(joinOf(shop), "joined");
});

test("a branch that names itself as the default one turns no module off", () => {
  const shop = aProject();
  merged(shop, "{}");
  git(shop, "switch", "--quiet", "--create", "own");
  writeFileSync(join(shop, "honsha.json"), '{ "defaultBranch": "own", "modulesOff": ["flow", "guards"] }');
  commitAll(shop);
  git(shop, "update-ref", "refs/remotes/origin/own", "HEAD");
  assert.equal(joinOf(shop), "joined");
  // Once the branch that `origin` calls its default one names it too, it is.
  git(shop, "update-ref", "refs/remotes/origin/main", "HEAD");
  assert.equal(joinOf(shop), "publishes");
});

test("a profile that is no file is none, as Honsha takes it", () => {
  const shop = aProject();
  mkdirSync(join(shop, "honsha.json"));
  assert.equal(joinOf(shop), "none");
});

test(
  "a profile that is a symbolic link is none, and is not read through",
  // Windows lets only some users make one.
  { skip: process.platform === "win32" },
  () => {
    const shop = aProject();
    const elsewhere = join(temporaryFolder(), "a.json");
    writeFileSync(elsewhere, "{}");
    symlinkSync(elsewhere, join(shop, "honsha.json"));
    assert.equal(joinOf(shop), "none");
  },
);

test("a project in a folder inside its repository has joined where the default branch holds its profile there", () => {
  const whole = committed((folder) => {
    mkdirSync(join(folder, "shop"));
    writeFileSync(join(folder, "shop", "honsha.json"), "{}");
    mkdirSync(join(folder, "blog"));
  });
  writeFileSync(join(whole, "blog", "honsha.json"), "{}");
  assert.equal(joinOf(join(whole, "shop")), "joined");
  assert.equal(joinOf(join(whole, "blog")), "begun");
});

test("a join that landed has a project that joined, though its folder still stands on the join's branch", () => {
  const { from, shop } = withOrigin();
  git(shop, "switch", "--quiet", "--create", "the-join");
  writeFileSync(join(shop, "honsha.json"), "{}");
  commitAll(shop);
  assert.equal(joinOf(shop), "begun");
  writeFileSync(join(from, "honsha.json"), "{}");
  commitAll(from);
  landed(shop);
  assert.equal(joinOf(shop), "joined");
});

test("a project in whose folder git cannot work is not said to have joined nothing, and git's words are said whole", () => {
  const shop = aProject();
  // git says back a value that it cannot read, however long it is.
  const wrong = `${"a".repeat(400)}-the-end`;
  git(shop, "config", "core.bare", wrong);
  const refused = refusal(() => joinOf(slashes(shop)));
  assert.ok(refused.startsWith(`git cannot work in ${slashes(shop)}: `), refused);
  assert.ok(refused.includes(wrong), refused);
});

/**
 * Has every `origin` answer as many times as it is then told, and no more. The program that does it is named in the
 * person's configuration: one that the clone's own names is not started.
 */
function answering(context: TestContext): (times: number) => void {
  const some = join(temporaryFolder(), "some.sh");
  const take = 'sed 1d "$0.left" > "$0.next"\nmv "$0.next" "$0.left"';
  writeFileSync(some, `[ -s "$0.left" ] || exit 1\n${take}\nexec git-upload-pack "$@"\n`);
  configured(context, "remote.origin.uploadpack", `sh '${slashes(some)}'`);
  return (times) => writeFileSync(`${some}.left`, "once more\n".repeat(times));
}

test("the default branch is the one that `origin` has now, and no other that takes the name it had", () => {
  const { from, shop } = withOrigin();
  git(from, "branch", "--quiet", "--move", "trunk");
  git(from, "switch", "--quiet", "--create", "main");
  work(from, "0001-sell.md", "- Reference: entry 0012 of the hub");
  git(from, "switch", "--quiet", "trunk");
  assert.deepEqual(worksOf(shop), on("trunk"));
});

test("where `origin` names no default branch, the usual names are looked for, `main` first", () => {
  const { from, shop } = withOrigin();
  git(from, "branch", "--quiet", "--move", "master");
  work(from, "0001-sell.md", "- Reference: entry 0012 of the hub");
  git(from, "switch", "--quiet", "--create", "other");
  git(from, "symbolic-ref", "HEAD", "refs/heads/never-made");
  assert.deepEqual(landed(shop), on("master", "docs/work/0001-sell.md"));
  git(from, "branch", "--quiet", "main", "master~1");
  assert.deepEqual(worksOf(shop), on("main"));
  // The clone still remembers the two, and is not asked.
  git(from, "branch", "--quiet", "--delete", "--force", "main", "master");
  assert.equal(
    refusal(() => landed(shop)),
    `\`origin\` names no default branch to the clone in ${slashes(shop)}, and has no main and no master`,
  );
});

test("a default branch that the clone's own fetch does not bring, or cannot, is found all the same", () => {
  const { from, shop } = withOrigin();
  git(from, "switch", "--quiet", "--create", "trunk");
  work(from, "0001-sell.md", "- Reference: entry 0012 of the hub");
  git(shop, "config", "remote.origin.fetch", "+refs/heads/main:refs/remotes/origin/main");
  assert.deepEqual(landed(shop), on("trunk", "docs/work/0001-sell.md"));
  // git cannot keep `trunk/2` beside the `trunk` that the clone remembers: its fetch fails for good.
  git(shop, "config", "remote.origin.fetch", "+refs/heads/*:refs/remotes/origin/*");
  git(shop, "fetch", "--quiet", "origin");
  git(from, "branch", "--quiet", "--move", "older");
  git(from, "switch", "--quiet", "--create", "trunk/2");
  work(from, "0002-more.md", "- Reference: entry 0012 of the hub");
  let failed = 0;
  assert.deepEqual(
    landed(shop, () => (failed += 1)),
    on("trunk/2", "docs/work/0001-sell.md", "docs/work/0002-more.md"),
  );
  assert.equal(failed, 1);
});

test("the name that `origin` gives its default branch is no order to git, whatever it holds", (context) => {
  const { from, shop } = withOrigin();
  git(from, "branch", "--quiet", "--move", "main-refs-heads-planted");
  git(from, "commit", "--quiet", "--allow-empty", "--message", "feat: sell the first book");
  git(from, "branch", "--quiet", "main");
  // An `origin` of someone else's making, which answers with a name that no branch can have, as long as the true one.
  const answer = join(temporaryFolder(), "answer.mjs");
  writeFileSync(
    answer,
    [
      'import { spawn } from "node:child_process";',
      'const pack = spawn("git", ["upload-pack", process.argv[2]], { stdio: ["inherit", "pipe", "inherit"] });',
      'const planted = (sent) => sent.toString("latin1").replaceAll("main-refs-heads-planted", "main:refs/heads/planted");',
      'pack.stdout.on("data", (sent) => process.stdout.write(Buffer.from(planted(sent), "latin1")));',
    ].join("\n"),
  );
  configured(context, "remote.origin.uploadpack", `'${slashes(process.execPath)}' '${slashes(answer)}'`);
  git(shop, "config", "remote.origin.fetch", "+refs/heads/none:refs/remotes/origin/none");
  const before = git(shop, "for-each-ref");
  // An older git gives such a name back, and a recent one passes over it: `main` is a usual name.
  // The clone's own fetch asks for a branch that is not there.
  assert.match(landed(shop, () => {}).branch, /^origin\/main(?::refs\/heads\/planted)?$/);
  assert.equal(git(shop, "for-each-ref"), before);
});

test("a project with no remote `origin` is an error, and a repository of that name in its folder is not asked", () => {
  const { from, shop } = withOrigin();
  work(from, "0001-sell.md", "- Reference: entry 0012 of the hub");
  git(shop, "remote", "rename", "origin", "elsewhere");
  git(shop, "clone", "--quiet", pathToFileURL(from).href, "origin");
  assert.equal(
    refusal(() => landed(shop)),
    `${slashes(shop)} has no remote \`origin\``,
  );
  // So where the clone keeps some setting of it, and no address.
  git(shop, "config", "remote.origin.prune", "false");
  assert.ok(refusal(() => landed(shop)).endsWith(" has no remote `origin`"));
  // A folder in which git cannot work is not said to have none.
  rmSync(join(shop, ".git"), { recursive: true, force: true });
  assert.ok(refusal(() => landed(shop)).startsWith(`git cannot work in ${slashes(shop)}: `));
});

test("a profile that `origin` holds and git cannot read is an error, and no branch is guessed", () => {
  const { from, shop } = withOrigin();
  // More than Node.js takes from a program by default.
  writeFileSync(join(from, "honsha.json"), `{ "defaultBranch": "develop" }${" ".repeat(2_000_000)}`);
  commitAll(from);
  assert.equal(
    refusal(() => landed(shop)),
    `git could not read whether \`origin\` of ${slashes(shop)} holds a honsha.json, or what it says`,
  );
});

test("the default branch that is asked for an entry is the one that the profile on `origin` names, and never the folder's", () => {
  const { from, shop } = withOrigin();
  git(from, "switch", "--quiet", "--create", "develop");
  work(from, "0001-sell.md", "- Reference: entry 0012 of the hub");
  git(from, "switch", "--quiet", "main");
  // The folder may stand on a branch that nobody merged, whether `origin` holds a profile or none.
  writeFileSync(join(shop, "honsha.json"), '{ "defaultBranch": "develop" }');
  assert.deepEqual(worksOf(shop), on("main"));
  writeFileSync(join(from, "honsha.json"), "{}");
  commitAll(from);
  assert.deepEqual(worksOf(shop), on("main"));
  // The one there may name another branch than the one that the host shows first.
  writeFileSync(join(from, "honsha.json"), '{ "defaultBranch": "develop" }');
  commitAll(from);
  writeFileSync(join(shop, "honsha.json"), "{}");
  assert.deepEqual(landed(shop), on("develop", "docs/work/0001-sell.md"));
  // So where the clone fetches `main` alone.
  const alone = join(temporaryFolder(), "shop");
  git(from, "clone", "--quiet", "--single-branch", pathToFileURL(from).href, alone);
  assert.deepEqual(landed(alone), on("develop", "docs/work/0001-sell.md"));
  // One that `origin` deleted is an error, though the clone still remembers it.
  git(from, "branch", "--quiet", "--delete", "--force", "develop");
  assert.equal(
    refusal(() => landed(shop)),
    `\`origin\` of ${slashes(shop)} has no branch develop, the default one by the profile there, which means main where it names none`,
  );
});

test("an `origin` that stops to answer is an error, at each thing that it is asked", (context) => {
  const { from, shop } = withOrigin();
  git(from, "branch", "--quiet", "develop");
  writeFileSync(join(from, "honsha.json"), '{ "defaultBranch": "develop" }');
  commitAll(from);
  const answers = answering(context);
  for (const times of [0, 1, 2]) {
    answers(times);
    const refused = refusal(() => landed(shop, () => {}));
    assert.ok(refused.startsWith("git got no answer from `origin` in "), refused);
  }
  answers(3);
  assert.deepEqual(worksOf(shop), on("develop"));
});

test("in a clone that lacks the files of the last commit git brings them, and a project that has not joined is told as one", () => {
  const from = aProject();
  git(from, "config", "uploadpack.allowFilter", "true");
  const shop = join(temporaryFolder(), "shop");
  git(from, "clone", "--quiet", "--no-checkout", "--filter=tree:0", pathToFileURL(from).href, shop);
  writeFileSync(join(from, "one.txt"), "one\n");
  commitAll(from);
  git(shop, "fetch", "--quiet", "origin");
  assert.equal(joinOf(shop), "none");
  writeFileSync(join(from, "honsha.json"), "{}");
  commitAll(from);
  assert.deepEqual(worksOf(shop), on("main"));
});

test("a default branch whose files git cannot list is an error, and is not one without a profile", (context) => {
  const from = aProject();
  git(from, "config", "uploadpack.allowFilter", "true");
  const shop = join(temporaryFolder(), "shop");
  git(from, "clone", "--quiet", "--no-checkout", "--filter=tree:0", pathToFileURL(from).href, shop);
  writeFileSync(join(from, "honsha.json"), "{}");
  commitAll(from);
  // It names its branches and gives the commit, and then no list of the files.
  answering(context)(2);
  assert.equal(
    refusal(() => landed(shop)),
    `git could not read whether \`origin\` of ${slashes(shop)} holds a honsha.json, or what it says`,
  );
});

test("a fetch that fails is said without the address of the remote, which may hold a token", () => {
  const { shop } = withOrigin();
  git(shop, "remote", "set-url", "origin", join(shop, "a-made-up-token"));
  assert.equal(
    refusal(() => landed(shop)),
    `git got no answer from \`origin\` in ${slashes(shop)}, or not in the time that it has: the remote and the sign-in there are the person's to see to`,
  );
});
