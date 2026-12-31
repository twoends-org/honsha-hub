// How the things to do are issues, with a stand-in for GitHub's command line: no test reaches GitHub.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import type { Kept } from "../../base/module.ts";
import { git, refusal, repository, temporaryFolder } from "../../base/testing.ts";
import type { Issue } from "./gh.ts";
import { anIssue, ghThat } from "./gh-testing.ts";
import { githubIssues, keptOf } from "./github-issues.ts";

const HUB = "an-owner/a-hub";

const issueWith = (labels: string[], more: Partial<Issue> = {}): Issue => ({
  number: 8,
  title: "Sell the first book",
  body: "Depends on: none\n",
  labels,
  open: true,
  reason: null,
  closed: null,
  author: "someone",
  ...more,
});

test("a thing to do takes its project, its priority and its start from the labels of its issue, by their exact names", () => {
  assert.deepEqual(keptOf(issueWith(["project:shop", "priority:high", "started", "bug"])), {
    number: 8,
    title: "Sell the first book",
    text: "Depends on: none\n",
    project: "shop",
    priority: "high",
    started: true,
    closed: null,
    marks: ["project:shop", "priority:high", "started", "bug"],
    openedBy: "someone",
  } satisfies Kept);
  const read = (labels: string[]): unknown[] => {
    const { project, priority, started } = keptOf(issueWith(labels));
    return [project, priority, started];
  };
  assert.deepEqual(read(["project:shop"]), ["shop", "normal", false]);
  assert.deepEqual(read(["priority:low", "project:shop", "priority:high"]), ["shop", "high", false]);
  // GitHub holds one label for names that differ in capitals alone.
  assert.deepEqual(read(["Project:Shop"]), ["shop", "normal", false]);
  // A label in another form is none of the home's.
  assert.deepEqual(read(["a project:shop", "priority:urgent", "Started", "priority: high"]), [null, "normal", false]);
  assert.deepEqual(read(["project:shop", "project:blog"]), [null, "normal", false]);
});

const closed = (reason: string | null, moment = "2026-12-11T11:00:00Z"): Kept["closed"] =>
  keptOf(issueWith([], { open: false, reason, closed: moment })).closed;

test("it is done where its issue was closed as completed, and given up where it was closed otherwise", () => {
  assert.deepEqual(closed("completed"), { day: "2026-12-11", done: true });
  for (const reason of ["not_planned", "duplicate", null]) {
    assert.deepEqual(closed(reason), { day: "2026-12-11", done: false });
  }
});

const DAYS = `
const [source, ...moments] = process.argv.slice(1);
const { keptOf } = await import(source);
const issue = { number: 8, title: "A title", body: "", labels: [], open: false, reason: "completed" };
console.log(JSON.stringify(moments.map((closed) => [keptOf({ ...issue, closed }).closed.day, new Date(closed).getDate()])));
`;

test("the day of a close is the day of GitHub's moment as it is written, whatever the hour is where the plugin runs", () => {
  // The first is the next day already east of Greenwich, and the second the day before still west of it.
  const moments = ["2026-12-11T23:30:00Z", "2026-12-12T00:30:00Z"];
  const source = new URL("./github-issues.ts", import.meta.url).href;
  for (const [zone, shown] of [
    ["Pacific/Kiritimati", [12, 12]],
    ["Pacific/Pago_Pago", [11, 11]],
  ] as const) {
    const ran = spawnSync(process.execPath, ["--input-type=module", "--eval", DAYS, source, ...moments], {
      encoding: "utf8",
      env: { ...process.env, TZ: zone },
    });
    assert.equal(ran.status, 0, ran.stderr);
    assert.deepEqual(JSON.parse(ran.stdout), [
      ["2026-12-11", shown[0]],
      ["2026-12-12", shown[1]],
    ]);
  }
});

function hubAt(address: string | null): string {
  const hub = temporaryFolder();
  repository(hub);
  if (address !== null) git(hub, "remote", "add", "origin", address);
  return hub;
}

const hub = hubAt("git@github.com:an-owner/a-hub.git");

test("the issues are those of the repository that the home's own remote names, and an address that names none is not said", () => {
  assert.equal(githubIssues(hub, []).place, "the issues of an-owner/a-hub");
  // The address may hold a token.
  for (const address of ["https://someone:a-token@example.invalid/an-owner/a-hub.git", null]) {
    const said = refusal(() => githubIssues(hubAt(address), []));
    assert.match(said, /^the home's folder, .+, has no remote `origin` that names a repository on GitHub, /);
    assert.match(said, /by an alias of ssh, the `ssh` on the PATH has to say so, by `ssh -G <alias>`$/);
    assert.ok(!said.includes("a-token"), said);
  }
});

test("a new thing to do is an issue with the labels of its project and of a priority that is not normal, made where they lack", () => {
  const gh = ghThat({ issues: [anIssue(6, "An older one")] });
  const tracker = githubIssues(hub, gh.command);
  const text = "Depends on: none\n\nBefore the fair, in $HOME and `date`.\n";
  assert.equal(tracker.open({ title: "Sell $HOME", text, project: "shop", priority: "high" }).number, 7);
  assert.equal(tracker.open({ title: "Another", text: "", project: "shop", priority: "normal" }).number, 8);
  const create = ["issue", "create", "--repo", HUB, "--title"];
  assert.deepEqual(gh.calls(), [
    ["api", "repos/an-owner/a-hub"],
    ["label", "create", "project:shop", "--repo", HUB, "--force", "--color", "1d76db"],
    ["label", "create", "priority:high", "--repo", HUB, "--force", "--color", "b60205"],
    [...create, "Sell $HOME", "--body-file", "-", "--label", "project:shop", "--label", "priority:high"],
    ["api", "repos/an-owner/a-hub"],
    ["label", "create", "project:shop", "--repo", HUB, "--force", "--color", "1d76db"],
    [...create, "Another", "--body-file", "-", "--label", "project:shop"],
  ]);
  assert.equal(gh.inputs()[0], text);
});

test("nothing is opened in a repository that anyone can read, and what is there already is still read", () => {
  const gh = ghThat({ issues: [anIssue(6, "An older one")], says: { repository: { visibility: "public" } } });
  const tracker = githubIssues(hub, gh.command);
  assert.equal(
    refusal(() => tracker.open({ title: "Sell", text: "", project: "shop", priority: "normal" })),
    "an-owner/a-hub is public on GitHub, and no entry is opened there: anyone would read the names of the person's " +
      "projects, and the entry's words. The person makes it private, in its settings on GitHub",
  );
  assert.deepEqual(gh.calls(), [["api", "repos/an-owner/a-hub"]]);
  assert.equal(tracker.read("open").length, 1);
});

function readBy(visibility: string, type: string): string {
  const gh = ghThat({ issues: [], says: { repository: { visibility, owner: { type } } } });
  return githubIssues(hub, gh.command).open({ title: "Sell", text: "", project: "shop", priority: "normal" }).readers;
}

test("what is opened comes with who can read it there, a whole organization or company too", () => {
  assert.equal(readBy("private", "User"), "an-owner, and whom they invited to the repository");
  assert.equal(
    readBy("private", "Organization"),
    "whom the organization an-owner lets into the repository: by its settings on GitHub that may be all its members",
  );
  assert.equal(
    readBy("internal", "Organization"),
    "every member of the company that an-owner belongs to, since the repository is internal on GitHub and not private",
  );
});

test("a change of the priority or of the start is one edit of the labels, and what stands already asks nothing", () => {
  const gh = ghThat({
    issues: [
      anIssue(1, "Paint the door", ["project:shop", "bug"]),
      anIssue(2, "Of two priorities", ["priority:low", "priority:high"]),
    ],
    labels: ["project:shop", "bug", "priority:low"],
  });
  const tracker = githubIssues(hub, gh.command);
  const change = (number: number, changes: Parameters<typeof tracker.change>[1]): string[][] => {
    const before = gh.calls().length;
    const item = tracker.one(number);
    assert.ok(item !== null);
    tracker.change(item, changes);
    return gh.calls().slice(before + 1);
  };
  const edit = (number: number, ...words: string[]): string[] => [
    "issue",
    "edit",
    String(number),
    "--repo",
    HUB,
    ...words,
  ];
  assert.deepEqual(change(1, { priority: "high" }), [
    ["label", "create", "priority:high", "--repo", HUB, "--force", "--color", "b60205"],
    edit(1, "--add-label", "priority:high"),
  ]);
  assert.deepEqual(
    change(1, { priority: "low" }).at(-1),
    edit(1, "--add-label", "priority:low", "--remove-label", "priority:high"),
  );
  assert.deepEqual(change(1, { priority: "normal" }), [edit(1, "--remove-label", "priority:low")]);
  assert.deepEqual(change(1, { started: true }), [
    ["label", "create", "started", "--repo", HUB, "--force", "--color", "fbca04"],
    edit(1, "--add-label", "started"),
  ]);
  assert.deepEqual(change(1, { started: true }), []);
  assert.deepEqual(change(1, { started: false }), [edit(1, "--remove-label", "started")]);
  assert.deepEqual(gh.issues()[0]?.labels, [{ name: "project:shop" }, { name: "bug" }]);
  // An issue that a hand gave the labels of two priorities is left with the one asked for.
  change(2, { priority: "low" });
  assert.deepEqual(gh.issues()[1]?.labels, [{ name: "priority:low" }]);
});

test("a rewriting asks who reads the repository, looks at the issue again, and is one edit with the text on gh's input", () => {
  const text = "Depends on: none\n\nIn $HOME.\n";
  const gh = ghThat({ issues: [anIssue(1, "Paint the door", ["project:shop", 'project:A "big", shop', "bug"])] });
  const tracker = githubIssues(hub, gh.command);
  const item = tracker.one(1) as Kept;
  const before = gh.calls().length;
  assert.equal(
    tracker.rewrite(item, { title: "Paint $HOME", text, project: "blog" }),
    "an-owner, and whom they invited to the repository",
  );
  const edit = ["issue", "edit", "1", "--repo", HUB];
  assert.deepEqual(gh.calls().slice(before), [
    ["api", "repos/an-owner/a-hub"],
    ["label", "create", "project:blog", "--repo", HUB, "--force", "--color", "1d76db"],
    ["api", "repos/an-owner/a-hub/issues/1"],
    // gh reads the names of labels as a list with commas between, where quotes hold a name together.
    [
      ...edit,
      "--title",
      "Paint $HOME",
      "--body-file",
      "-",
      "--add-label",
      "project:blog",
      "--remove-label",
      '"project:shop"',
      "--remove-label",
      '"project:A ""big"", shop"',
    ],
  ]);
  assert.deepEqual(gh.inputs(), [text]);
  assert.deepEqual(gh.issues()[0]?.labels, [{ name: "bug" }, { name: "project:blog" }]);
  tracker.rewrite(tracker.one(1) as Kept, { title: "Paint the wall" });
  assert.deepEqual(gh.calls().at(-1), [...edit, "--title", "Paint the wall"]);
});

test("a project's label that differs in capitals alone is the same one, and stays where the thing is of that project", () => {
  const issues = [anIssue(1, "Paint the door", ["project:Shop", "project:blog"])];
  const gh = ghThat({ issues });
  const tracker = githubIssues(hub, gh.command);
  assert.equal(tracker.one(1)?.project, null);
  tracker.rewrite(tracker.one(1) as Kept, { project: "shop" });
  assert.equal(tracker.one(1)?.project, "shop");
  // One that the repository holds, and the issue does not, goes on the issue by the name that it has.
  const other = ghThat({ issues, labels: ["project:Books"] });
  const books = githubIssues(hub, other.command);
  books.rewrite(books.one(1) as Kept, { project: "books" });
  assert.deepEqual(other.issues()[0]?.labels, [{ name: "project:Books" }]);
  assert.equal(books.one(1)?.project, "books");
});

test("a rewriting that fails says that the issue may be changed all the same, and one in a public repository asks for no more", () => {
  const issues = [anIssue(1, "Paint the door", ["project:shop"])];
  const rewrite = (says: Record<string, object>): [string, string[][]] => {
    const gh = ghThat({ issues, says });
    const tracker = githubIssues(hub, gh.command);
    const item = tracker.one(1) as Kept;
    return [refusal(() => tracker.rewrite(item, { title: "Paint the wall" })), gh.calls().slice(1)];
  };
  assert.equal(
    rewrite({ "issue edit": { fail: "no answer\n" } })[0],
    "gh ended with 1: no answer. It may be changed all the same, whole or in part: `honsha-hub backlog show 1` says how it stands",
  );
  const [said, calls] = rewrite({ repository: { visibility: "public" } });
  assert.match(said, /^an-owner\/a-hub is public on GitHub, and no entry is changed there: /);
  assert.deepEqual(calls, [["api", "repos/an-owner/a-hub"]]);
});

test("what was closed is opened again by gh's own command", () => {
  const gh = ghThat({
    issues: [anIssue(1, "Paint the door", [], { state: "closed", closed_at: "2026-12-11T11:00:00Z" })],
  });
  const tracker = githubIssues(hub, gh.command);
  tracker.reopen(tracker.one(1) as Kept);
  assert.deepEqual(gh.calls().at(-1), ["issue", "reopen", "1", "--repo", HUB]);
  assert.equal(tracker.one(1)?.closed, null);
});

test("a close says to GitHub whether the thing was done, and what GitHub does not do is an error", () => {
  const issues = [anIssue(1, "Paint the door"), anIssue(2, "Paint the wall")];
  const gh = ghThat({ issues });
  const tracker = githubIssues(hub, gh.command);
  for (const item of tracker.read("open")) tracker.close(item, item.number === 1);
  assert.deepEqual(gh.calls().slice(1), [
    ["issue", "close", "1", "--repo", HUB, "--reason", "completed"],
    ["issue", "close", "2", "--repo", HUB, "--reason", "not planned"],
  ]);
  const refusing = githubIssues(hub, ghThat({ issues, says: { "issue close": { fail: "no answer\n" } } }).command);
  const [first] = refusing.read("open");
  assert.equal(
    refusal(() => first !== undefined && refusing.close(first, true)),
    "gh ended with 1: no answer",
  );
});
