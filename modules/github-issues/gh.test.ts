// What the plugin asks of GitHub, asked of a stand-in for GitHub's command line that keeps what it was given.

import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { closeIssue, ensureLabel, issue, issues, labelIssue, openIssue, readersOf, repositoryOf } from "./gh.ts";
import { temporaryFolder } from "../../base/testing.ts";
import { anIssue, ghThat, type HeldIssue } from "./gh-testing.ts";

const REPOSITORY = "an-owner/a-shop";
const HUB = "an-owner/a-hub";

/** An ssh that says of each server which host its configuration gives it, among other things, and fails on any other. */
const sshThat = (hosts: Record<string, string>): string[] => [
  process.execPath,
  "-e",
  `const [option, server] = process.argv.slice(-2);
  const host = option === "-G" ? ${JSON.stringify(hosts)}[server] : undefined;
  if (host === undefined) process.exit(255);
  console.log("host " + server + "\\nuser git\\n" + (host === "" ? "" : "hostname " + host + "\\n") + "port 22");`,
  "--",
];

const NO_SSH = [join(temporaryFolder(), "no-such-program")];
const CALLS_ALL_GITHUB = [process.execPath, "-e", 'console.log("hostname github.com");', "--"];

test("a remote's address names a repository on GitHub in each form that git writes one, and nothing else does", () => {
  for (const address of [
    "https://github.com/an-owner/a-shop.git",
    "https://github.com/an-owner/a-shop",
    "https://github.com/an-owner/a-shop/",
    "https://someone@github.com/an-owner/a-shop.git",
    "git@github.com:an-owner/a-shop.git",
    "ssh://git@github.com/an-owner/a-shop.git\n",
  ]) {
    assert.equal(repositoryOf(address, NO_SSH), REPOSITORY, address);
  }
  assert.equal(repositoryOf("https://github.com/an-owner/a.shop.git", NO_SSH), "an-owner/a.shop");
  for (const address of [
    "https://gitlab.com/an-owner/a-shop.git",
    "https://github.com.example.invalid/an-owner/a-shop.git",
    "https://github.com/an-owner",
    "https://github.com/an-owner/a-shop/pull/7",
    "https://github.com/an-owner/..",
    "https://github.com/../a-shop.git",
    "https://github.com/an-owner/..git",
    "https://github-work/an-owner/a-shop.git",
    "github-work:an-owner/..",
    "-oProxyCommand=x:an-owner/a-shop",
    "ssh://-oProxyCommand=x/an-owner/a-shop",
    "ssh://git@-oProxyCommand/an-owner/a-shop",
    "github-work;x:an-owner/a-shop",
    "C:/a/folder",
    "",
  ]) {
    assert.equal(repositoryOf(address, CALLS_ALL_GITHUB), null, address);
  }
});

test("a host that the person's configuration of ssh gives to GitHub is GitHub, and one that it gives to another is not", () => {
  const github = sshThat({
    "github-work": "github.com",
    "git@github-work": "GitHub.com",
    "git@by-https": "ssh.github.com",
  });
  for (const address of [
    "github-work:an-owner/a-shop.git",
    "git@github-work:an-owner/a-shop.git",
    "ssh://git@github-work/an-owner/a-shop",
    "ssh://git@by-https:443/an-owner/a-shop.git",
  ]) {
    assert.equal(repositoryOf(address, github), REPOSITORY, address);
  }
  const others = sshThat({ "git@gitlab.com": "gitlab.com", "git@like": "github.com.example.invalid", "git@none": "" });
  for (const server of ["git@gitlab.com", "git@like", "git@none", "git@not-there"]) {
    assert.equal(repositoryOf(`${server}:an-owner/a-shop.git`, others), null, server);
  }
  assert.equal(repositoryOf("git@github-work:an-owner/a-shop.git", NO_SSH), null);
});

test("a gh that is not signed in, that fails or that is not there ends in an error that says so", () => {
  const where = temporaryFolder();
  const signedOut = ghThat({
    says: {
      issue: {
        fail: "To get started with GitHub CLI, please run:  gh auth login\n\u001b[31mnow\u001b[0m\n",
        status: 4,
      },
    },
  });
  assert.throws(() => issue(where, HUB, 7, signedOut.command), {
    message: "gh ended with 4: To get started with GitHub CLI, please run: gh auth login \\u001b[31mnow\\u001b[0m",
  });
  assert.throws(() => issue(where, HUB, 7, ghThat({ says: { issue: { fail: "" } } }).command), {
    message: "gh ended with 1: it said nothing of why",
  });
  assert.throws(() => issue(where, HUB, 7, [join(where, "no-such-program")]), {
    message: "gh, GitHub's command line, is not on the PATH",
  });
});

const PULL = anIssue(2, "feat: a work", [], { pull_request: { merged_at: null } });

const DONE = anIssue(3, "Sell the first book", ["project:shop", "started"], {
  body: "Depends on: #1\n\nBefore the fair.\n",
  state: "closed",
  state_reason: "completed",
  closed_at: "2026-12-11T11:00:00Z",
});

test("the issues of a repository are read page after page, the open ones or all, with no pull request among them", () => {
  const where = temporaryFolder();
  const gh = ghThat({ issues: [anIssue(1, "Publish the plugin", ["project:honsha"], { body: null }), PULL, DONE] });
  const first = { number: 1, title: "Publish the plugin", body: "", labels: ["project:honsha"], author: "someone" };
  assert.deepEqual(issues(where, HUB, "open", gh.command), [{ ...first, open: true, reason: null, closed: null }]);
  assert.deepEqual(issues(where, HUB, "all", gh.command), [
    { ...first, open: true, reason: null, closed: null },
    {
      number: 3,
      title: "Sell the first book",
      body: "Depends on: #1\n\nBefore the fair.\n",
      labels: ["project:shop", "started"],
      open: false,
      reason: "completed",
      closed: "2026-12-11T11:00:00Z",
      author: "someone",
    },
  ]);
  assert.deepEqual(gh.calls(), [
    ["api", "--paginate", "--jq", ".", "repos/an-owner/a-hub/issues?state=open&per_page=100"],
    ["api", "--paginate", "--jq", ".", "repos/an-owner/a-hub/issues?state=all&per_page=100"],
  ]);
  const pages = ghThat({ says: { issues: [[anIssue(1, "One")], [], [anIssue(2, "Two"), PULL]] } });
  assert.deepEqual(
    issues(where, HUB, "open", pages.command).map((each) => each.number),
    [1, 2],
  );
});

test("one issue is read by its number, and a number that GitHub gave to a pull request is none", () => {
  const where = temporaryFolder();
  const gh = ghThat({ issues: [anIssue(1, "Publish the plugin"), PULL, DONE] });
  assert.equal(issue(where, HUB, 3, gh.command)?.reason, "completed");
  assert.equal(issue(where, HUB, 2, gh.command), null);
  assert.deepEqual(gh.calls(), [
    ["api", "repos/an-owner/a-hub/issues/3"],
    ["api", "repos/an-owner/a-hub/issues/2"],
  ]);
  // An issue that was opened again is open, whatever GitHub says of why.
  const again = ghThat({ issues: [anIssue(1, "Publish the plugin", [], { state_reason: "reopened" })] });
  assert.deepEqual(
    [issue(where, HUB, 1, again.command)?.open, issue(where, HUB, 1, again.command)?.reason],
    [true, null],
  );
  const unnamed = ghThat({ issues: [anIssue(1, "Publish the plugin", [], { user: null })] });
  assert.equal(issue(where, HUB, 1, unnamed.command)?.author, null);
  assert.throws(() => issue(where, HUB, 7, gh.command), { message: "gh ended with 1: gh: Not Found (HTTP 404)" });
  const asked = gh.calls().length;
  for (const number of [0, -1, 1.5, 1e21, Number.NaN]) {
    assert.throws(() => issue(where, HUB, number, gh.command), { message: `${number} is no number of an issue` });
  }
  assert.equal(gh.calls().length, asked);
});

test("an issue that gh answers in a form that is not known here is an error, and never a state", () => {
  const where = temporaryFolder();
  const one = "gh answered what honsha-hub cannot read as issue 3 of an-owner/a-hub: ";
  const all = "gh answered what honsha-hub cannot read as the issues of an-owner/a-hub: ";
  const closed = { ...DONE };
  for (const [answer, what] of [
    ["closed", "it is no JSON"],
    [[closed], "no object where an issue is to be"],
    [{ ...closed, number: "3" }, "an issue with no number"],
    [{ ...closed, number: 4 }, "it is another issue's"],
    [{ ...closed, title: null }, "an issue with no title"],
    [{ ...closed, body: 7 }, "an issue whose text is neither a text nor null"],
    [{ ...closed, body: undefined }, "an issue whose text is neither a text nor null"],
    [{ ...closed, labels: "started" }, "an issue with no list of labels"],
    [{ ...closed, labels: [{ id: 1 }] }, "an issue with a label that has no name"],
    [{ ...closed, labels: ["started"] }, "an issue with a label that has no name"],
    [{ ...closed, user: undefined }, "an issue that does not say who opened it"],
    [{ ...closed, user: "someone" }, "an issue that does not say who opened it"],
    [{ ...closed, user: { login: null } }, "an issue that does not say who opened it"],
    [{ ...closed, state: "CLOSED" }, "an issue whose `state` is none that honsha-hub knows"],
    [{ ...closed, state: undefined }, "an issue whose `state` is none that honsha-hub knows"],
    [{ ...closed, state_reason: 1 }, "an issue whose `state_reason` is neither a word nor null"],
    [{ ...closed, state_reason: undefined }, "an issue whose `state_reason` is neither a word nor null"],
    [{ ...closed, closed_at: null }, "an issue that is closed, with no moment of its close"],
    [{ ...closed, closed_at: "yesterday" }, "an issue that is closed, with no moment of its close"],
  ] as const) {
    assert.throws(() => issue(where, HUB, 3, ghThat({ says: { issue: answer } }).command), {
      message: `${one}${what}`,
    });
  }
  for (const [answer, what] of [
    ["none", "it is no JSON"],
    // That nothing was printed is no list with nothing in it.
    ["", "it is no JSON"],
    [{ issues: [] }, "a page that is no list"],
    [[[], closed], "a page that is no list"],
    [[[closed, "another"]], "no object where an issue is to be"],
    // A pull request is read as strictly as an issue, before it is left out.
    [[[{ ...PULL, state: "merged" }]], "an issue whose `state` is none that honsha-hub knows"],
  ] as const) {
    assert.throws(() => issues(where, HUB, "all", ghThat({ says: { issues: answer } }).command), {
      message: `${all}${what}`,
    });
  }
});

test("an answer of gh that is longer than Node.js takes from a program by default is read whole", () => {
  // A program's output is cut at a megabyte where no other limit is given, and the issues of a repository are more.
  const long = "x".repeat(2 * 1024 * 1024);
  const gh = ghThat({ issues: [anIssue(1, "A long one", [], { body: long })] });
  assert.equal(issues(temporaryFolder(), HUB, "open", gh.command)[0]?.body.length, long.length);
});

const ofRepository = (repository: string | number): HeldIssue => ({
  repository_url: typeof repository === "number" ? repository : `https://api.github.com/repos/${repository}`,
});

test("an issue that GitHub answers from another repository, as one that was moved there, is refused", () => {
  const where = temporaryFolder();
  // GitHub writes a repository's name as its owner typed it: capital letters tell no two apart.
  const own = ghThat({ issues: [anIssue(1, "Publish the plugin", [], ofRepository("An-Owner/A-Hub"))] });
  assert.equal(issue(where, HUB, 1, own.command)?.number, 1);
  assert.equal(issues(where, HUB, "open", own.command).length, 1);
  for (const other of ["an-owner/another", "another/an-owner/a-hub", "an-owner/a-hub/issues", 7]) {
    const gh = ghThat({ issues: [anIssue(1, "Publish the plugin", [], ofRepository(other))] });
    assert.throws(() => issue(where, HUB, 1, gh.command), {
      message: "gh answered what honsha-hub cannot read as issue 1 of an-owner/a-hub: an issue of another repository",
    });
    assert.throws(() => issues(where, HUB, "all", gh.command), {
      message:
        "gh answered what honsha-hub cannot read as the issues of an-owner/a-hub: an issue of another repository",
    });
  }
  for (const none of [undefined, null]) {
    const gh = ghThat({ issues: [anIssue(1, "Publish the plugin", [], { repository_url: none })] });
    assert.throws(() => issue(where, HUB, 1, gh.command), {
      message:
        "gh answered what honsha-hub cannot read as issue 1 of an-owner/a-hub: an issue that names no repository",
    });
    assert.throws(() => issues(where, HUB, "open", gh.command), {
      message:
        "gh answered what honsha-hub cannot read as the issues of an-owner/a-hub: an issue that names no repository",
    });
  }
});

test("who reads a repository is as GitHub says it, and an answer that does not say it is an error", () => {
  const where = temporaryFolder();
  const asked = ghThat({ issues: [] });
  assert.equal(readersOf(where, HUB, asked.command), "invited");
  assert.deepEqual(asked.calls(), [["api", "repos/an-owner/a-hub"]]);
  const [organization, user] = [{ type: "Organization" }, { type: "User" }];
  for (const [answer, readers] of [
    [{ visibility: "public", owner: user }, "anyone"],
    [{ visibility: "internal", owner: organization }, "company"],
    [{ visibility: "private", owner: organization }, "organization"],
    [{ visibility: "private", owner: user }, "invited"],
  ] as const) {
    assert.equal(readersOf(where, HUB, ghThat({ says: { repository: answer } }).command), readers);
  }
  for (const [answer, what] of [
    ["private", "it is no JSON"],
    [[], "it does not say who can read it"],
    [{ private: true, owner: user }, "it does not say who can read it"],
    [{ visibility: "of a new kind", owner: user }, "it does not say who can read it"],
    [{ visibility: "private", owner: null }, "it does not say who can read it"],
    [{ visibility: "private", owner: { type: "of a new kind" } }, "it does not say who can read it"],
  ] as const) {
    assert.throws(() => readersOf(where, HUB, ghThat({ says: { repository: answer } }).command), {
      message: `gh answered what honsha-hub cannot read as the repository an-owner/a-hub: ${what}`,
    });
  }
});

test("every call of gh names github.com as its host, whatever the environment names, and keeps the rest of it", () => {
  const where = temporaryFolder();
  const gh = ghThat({
    issues: [anIssue(1, "Publish the plugin")],
    labels: [],
  });
  // A host that the environment names, as for a GitHub of a company, would have gh ask it for the home's repository.
  process.env.GH_HOST = "github.example.invalid";
  try {
    issues(where, HUB, "open", gh.command);
    issue(where, HUB, 1, gh.command);
    ensureLabel(where, HUB, "started", "fbca04", gh.command);
    openIssue(where, HUB, { title: "A title", body: "", labels: ["started"] }, gh.command);
    labelIssue(where, HUB, 1, { add: ["started"] }, gh.command);
    closeIssue(where, HUB, 1, "completed", gh.command);
  } finally {
    delete process.env.GH_HOST;
  }
  const asked = gh.environments();
  assert.equal(asked.length, 6);
  for (const each of asked) {
    assert.deepEqual(each, {
      GH_HOST: "github.com",
      GH_PROMPT_DISABLED: "1",
      GH_CONFIG_DIR: process.env.GH_CONFIG_DIR,
    });
  }
});

test("an issue is opened with its title and its labels in gh's words and its text on gh's input, and gh names its number", () => {
  const where = temporaryFolder();
  const gh = ghThat({ issues: [anIssue(4, "An older one")], labels: ["project:shop", "priority:high"] });
  // No shell reads a word: what one would change reaches gh as it was typed.
  const title = 'Sell "the first" book, in $HOME and `date` & more';
  const body = "Depends on: #4\n\nBefore the fair, in $HOME and `date`.\n";
  const labels = ["project:shop", "priority:high"];
  assert.equal(openIssue(where, HUB, { title, body, labels }, gh.command), 5);
  assert.deepEqual(gh.calls(), [
    [
      "issue",
      "create",
      "--repo",
      HUB,
      "--title",
      title,
      "--body-file",
      "-",
      "--label",
      "project:shop",
      "--label",
      "priority:high",
    ],
  ]);
  assert.deepEqual(gh.inputs(), [body]);
  assert.deepEqual(gh.issues().at(-1), anIssue(5, title, labels, { body }));

  for (const answer of [
    "",
    "https://github.com/an-owner/another/issues/5\n",
    "https://github.com/an-owner/a-hub/pull/5\n",
    "https://github.com/an-owner/a-hub/issues/5\nhttps://github.com/an-owner/a-hub/issues/6\n",
    "Creating issue in an-owner/a-hub\n",
  ]) {
    assert.throws(
      () => openIssue(where, HUB, { title, body, labels }, ghThat({ says: { "issue create": answer } }).command),
      {
        message:
          "gh answered what honsha-hub cannot read as the address of a new issue of an-owner/a-hub. It may be opened all " +
          "the same: `honsha-hub backlog` names it then",
      },
    );
  }
  const other = ghThat({ says: { "issue create": "https://github.com/An-Owner/A-Hub/issues/12\n" } });
  assert.equal(openIssue(where, HUB, { title, body, labels: [] }, other.command), 12);
  assert.throws(() => openIssue(where, HUB, { title, body, labels: ["project:books"] }, gh.command), {
    message:
      "gh ended with 1: could not add label: 'project:books' not found. It may be opened all the same: " +
      "`honsha-hub backlog` names it then",
  });
  // A gh that is stopped at the limit of what it may print: Node.js says it as it says one that ran out of time.
  const endless = [process.execPath, "-e", "process.stdout.write('x'.repeat(65 * 1024 * 1024))"];
  assert.throws(
    () => openIssue(where, HUB, { title, body, labels }, endless),
    /^Error: gh did not run to its end: .+\. It may be opened all the same: `honsha-hub backlog` names it then$/,
  );
  // A gh that did not run asked GitHub for nothing.
  assert.throws(() => openIssue(where, HUB, { title, body, labels }, [join(where, "no-such-program")]), {
    message: "gh, GitHub's command line, is not on the PATH",
  });
});

test("an issue is given labels and loses them, and is closed as done or as not planned", () => {
  const where = temporaryFolder();
  const gh = ghThat({
    issues: [anIssue(1, "Publish the plugin", ["project:honsha", "priority:low"]), anIssue(2, "Join the home")],
    labels: ["project:honsha", "priority:low", "priority:high", "started"],
  });
  const names = (): unknown => gh.issues()[0]?.labels;
  labelIssue(where, HUB, 1, { add: ["priority:high", "started"], remove: ["priority:low"] }, gh.command);
  assert.deepEqual(names(), [{ name: "project:honsha" }, { name: "priority:high" }, { name: "started" }]);
  labelIssue(where, HUB, 1, { remove: ["started"] }, gh.command);
  assert.deepEqual(names(), [{ name: "project:honsha" }, { name: "priority:high" }]);
  closeIssue(where, HUB, 1, "completed", gh.command);
  assert.deepEqual(
    [issue(where, HUB, 1, gh.command)?.open, issue(where, HUB, 1, gh.command)?.reason],
    [false, "completed"],
  );
  closeIssue(where, HUB, 2, "not planned", gh.command);
  assert.equal(issue(where, HUB, 2, gh.command)?.reason, "not_planned");
  assert.deepEqual(
    gh.calls().filter(([first]) => first !== "api"),
    [
      [
        "issue",
        "edit",
        "1",
        "--repo",
        HUB,
        "--add-label",
        "priority:high",
        "--add-label",
        "started",
        "--remove-label",
        "priority:low",
      ],
      ["issue", "edit", "1", "--repo", HUB, "--remove-label", "started"],
      ["issue", "close", "1", "--repo", HUB, "--reason", "completed"],
      ["issue", "close", "2", "--repo", HUB, "--reason", "not planned"],
    ],
  );
  const refusing = ghThat({ says: { "issue close": { fail: "error connecting to api.github.com\n" } } });
  assert.throws(() => closeIssue(where, HUB, 1, "completed", refusing.command), {
    message: "gh ended with 1: error connecting to api.github.com",
  });
});

test("a label is made where the repository lacks it, in a colour that stays, and a name that is no label of the home's reaches no program", () => {
  const where = temporaryFolder();
  const gh = ghThat({ issues: [anIssue(1, "Publish the plugin")], labels: ["started"] });
  ensureLabel(where, HUB, "project:honsha-hub", "1d76db", gh.command);
  ensureLabel(where, HUB, "started", "fbca04", gh.command);
  assert.deepEqual(gh.calls(), [
    ["label", "create", "project:honsha-hub", "--repo", HUB, "--force", "--color", "1d76db"],
    ["label", "create", "started", "--repo", HUB, "--force", "--color", "fbca04"],
  ]);
  labelIssue(where, HUB, 1, { add: ["project:honsha-hub"] }, gh.command);
  const asked = gh.calls().length;
  // A comma would make two labels of one for gh, and a name that begins with a hyphen an option.
  for (const name of ["started,priority:high", "--web", "Project:Shop", "a label", "", "started\u0007"]) {
    const wrong = `"${name.replace("\u0007", "\\u0007")}" is no label that honsha-hub writes`;
    assert.throws(() => ensureLabel(where, HUB, name, "fbca04", gh.command), { message: wrong });
    assert.throws(() => labelIssue(where, HUB, 1, { add: [name] }, gh.command), { message: wrong });
    assert.throws(() => labelIssue(where, HUB, 1, { remove: [name] }, gh.command), { message: wrong });
    assert.throws(() => openIssue(where, HUB, { title: "A title", body: "", labels: [name] }, gh.command), {
      message: wrong,
    });
  }
  assert.throws(() => ensureLabel(where, HUB, "started", "yellow", gh.command), {
    message: '"yellow" is no colour of a label: six signs of 0-9 and a-f make one',
  });
  assert.equal(gh.calls().length, asked);
});
