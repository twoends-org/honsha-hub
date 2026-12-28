// Tests of which tools of the machine are said to have a newer version.

import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import type { Item } from "../../base/report.ts";
import { git, programThat, repository, slashes, temporaryFolder } from "../../base/testing.ts";
import { askTools, type AskTools, toolsBehind } from "./tools.ts";

const tool = (name: string, version: string | null, word = "ok"): Item => ({
  word,
  text: `${name} ${version ?? "is missing"}`,
  about: "tool",
  name,
  version,
});

const NOW = new Date("2026-12-27T12:00:00Z");
const daysAgo = (days: number): Date => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);

const DOCTOR = [tool("git", "2.56.1"), tool("gh", "2.106.0"), tool("gitleaks", "8.30.1"), tool("osv-scanner", "2.7.1")];

function asking(tags: Record<string, string[] | null>, more: Partial<AskTools> = {}): AskTools {
  const last: Record<string, string[] | null> = {
    "git-for-windows/git": ["v2.56.1.windows.1"],
    "nodejs/node": [`v${process.versions.node}`],
    "pnpm/pnpm": ["v12.30.1"],
    "cli/cli": ["v2.106.0"],
    "gitleaks/gitleaks": ["v8.30.1"],
    "google/osv-scanner": ["v2.7.1"],
    ...tags,
  };
  return {
    git: () => ({ version: "git version 2.56.1.windows.1" }),
    pnpm: () => ({ version: "12.30.1\n" }),
    tags: (addresses) => addresses.map((address) => last[address.replace("https://github.com/", "")] ?? null),
    days: (asked) => ({
      made: asked.map(({ tags: each }) => ({ days: new Map(each.map((tag) => [tag, daysAgo(10)])) })),
      wrong: null,
    }),
    ...more,
  };
}

test("tools that are the last ones say nothing, whatever trial version or other tag is published", () => {
  const tags = { "pnpm/pnpm": ["v12.30.1", "v13.0.0-alpha.0", "@pnpm/exe@99.0.0", "v9", "v12.4.0"] };
  assert.deepEqual(toolsBehind(DOCTOR, NOW, asking(tags)), { lines: [], waiting: [], unknown: [], wrong: null });
});

test("a tool that is behind is said with the last version, by the numbers and not by the letters", () => {
  const tags = { "cli/cli": ["v2.106.0", "v2.99.0", "v2.108.0", "v2.107.0"] };
  assert.deepEqual(toolsBehind(DOCTOR, NOW, asking(tags)).waiting, [
    "gh 2.106.0, and 2.108.0 of 2026-12-17 is published",
  ]);
});

test("where the last version opens with another number, the last with the same one is said too", () => {
  const tags = { "pnpm/pnpm": ["v12.31.0", "v12.30.2", "v13.0.0", "v14.1.0"] };
  assert.deepEqual(toolsBehind(DOCTOR, NOW, asking(tags)).waiting, [
    "pnpm 12.30.1, and 12.31.0 of 2026-12-17 and 14.1.0 of 2026-12-17 are published",
  ]);
});

test("a tool is due once the first version that is newer has been out for more than thirty days, and the days are said", () => {
  const tags = { "cli/cli": ["v2.105.0", "v2.106.0", "v2.107.0", "v2.108.0-rc.1", "v2.108.0"] };
  const outFor = (days: Record<string, number>, wrong: string | null = null): ReturnType<typeof toolsBehind> =>
    toolsBehind(
      DOCTOR,
      NOW,
      asking(tags, {
        days(asked) {
          assert.deepEqual(asked, [{ address: "https://github.com/cli/cli", tags: ["v2.107.0", "v2.108.0"] }]);
          return { made: [{ days: new Map(Object.entries(days).map(([tag, ago]) => [tag, daysAgo(ago)])) }], wrong };
        },
      }),
    );
  const last = "gh 2.106.0, and 2.108.0 of 2026-12-26 is published: the first newer one, 2.107.0, is of";
  const waiting = [`${last} 2026-11-27`];
  assert.deepEqual(outFor({ "v2.107.0": 30, "v2.108.0": 1 }), { lines: [], waiting, unknown: [], wrong: null });
  const lines = [`${last} 2026-11-26`];
  assert.deepEqual(outFor({ "v2.107.0": 31, "v2.108.0": 1 }), { lines, waiting: [], unknown: [], wrong: null });
  // One corrected for an older line comes out after the last one.
  assert.deepEqual(outFor({ "v2.107.0": 1, "v2.108.0": 31 }).lines, [
    "gh 2.106.0, and 2.108.0 of 2026-11-26 is published",
  ]);
  const unsaid =
    "it is not known when each newer version came out: a tag of https://github.com/cli/cli holds no day that can be read";
  const still = "the tags in C:/a could not be taken away: it is held";
  assert.deepEqual(outFor({}, still), {
    lines: [],
    waiting: [],
    unknown: [`gh 2.106.0, and 2.108.0 is published: ${unsaid}`],
    wrong: still,
  });
  assert.deepEqual(outFor({ "v2.108.0": 31 }).unknown, [
    `gh 2.106.0, and 2.108.0 of 2026-11-26 is published: ${unsaid}`,
  ]);
});

test("git for Windows is held against its own versions, and any other git against git's", () => {
  const windows = asking({ "git-for-windows/git": ["v2.57.0", "v2.56.1.windows.2"] });
  assert.deepEqual(toolsBehind(DOCTOR, NOW, windows).waiting, [
    "git 2.56.1.windows.1, and 2.56.1.windows.2 of 2026-12-17 is published",
  ]);
  const other = asking({ "git/git": ["v2.57.0"] }, { git: () => ({ version: "git version 2.50.1 (Apple Git-155)" }) });
  assert.deepEqual(toolsBehind(DOCTOR, NOW, other).waiting, ["git 2.50.1, and 2.57.0 of 2026-12-17 is published"]);
});

test("what did not answer is not known, a tool that is not there has no newer version, and neither stops the others", () => {
  const doctor = [tool("gh", null, "missing"), tool("gitleaks", "8.30.1")];
  const ask = asking(
    { "gitleaks/gitleaks": null, "nodejs/node": ["main"] },
    { pnpm: () => ({ unknown: "it was stopped" }), git: () => ({ version: "git" }) },
  );
  assert.deepEqual(toolsBehind(doctor, NOW, ask), {
    lines: [],
    waiting: [],
    unknown: [
      "git: it printed no version",
      "pnpm: it was stopped",
      "osv-scanner: the doctor of Honsha did not say its version",
      `Node.js ${process.versions.node}: https://github.com/nodejs/node did not say which versions are published`,
      "gitleaks 8.30.1: https://github.com/gitleaks/gitleaks did not say which versions are published",
    ],
    wrong: null,
  });
});

test("of a pnpm that is not on the PATH nothing is said, and of one that is there and fails that it is not known", (context) => {
  const path = process.env.PATH;
  context.after(() => {
    process.env.PATH = path;
  });
  process.env.PATH = temporaryFolder();
  assert.equal(askTools.pnpm(), "missing");
  assert.deepEqual(toolsBehind(DOCTOR, NOW, asking({}, { pnpm: askTools.pnpm })), {
    lines: [],
    waiting: [],
    unknown: [],
    wrong: null,
  });
  process.env.PATH = `${programThat("pnpm", 'console.log("12.30.1");')}${delimiter}${process.env.PATH}`;
  assert.deepEqual(askTools.pnpm(), { version: "12.30.1\n" });
  process.env.PATH = programThat("pnpm", 'console.error("no network"); process.exitCode = 1;');
  assert.deepEqual(askTools.pnpm(), { unknown: "no network" });
});

test("a tool that the plugin calls too old is held against the last version as any other", () => {
  const doctor = DOCTOR.map((each) => (each === DOCTOR[2] ? tool("gitleaks", "8.18.2", "old") : each));
  assert.deepEqual(toolsBehind(doctor, NOW, asking({})), {
    lines: [],
    waiting: ["gitleaks 8.18.2, and 8.30.1 of 2026-12-17 is published"],
    unknown: [],
    wrong: null,
  });
});

test("the tags of a remote are named, and one that does not answer names none", () => {
  const folder = temporaryFolder();
  repository(folder);
  git(folder, "commit", "--quiet", "--allow-empty", "--message", "chore: a commit");
  const bare = temporaryFolder();
  repository(bare);
  git(bare, "commit", "--quiet", "--allow-empty", "--message", "chore: a commit");
  git(folder, "tag", "v1.0.0");
  git(folder, "tag", "--annotate", "--message", "two", "a/v2");
  // Each is asked by a run of the script itself.
  assert.deepEqual(askTools.tags([folder, join(folder, "gone"), bare].map(slashes)), [["a/v2", "v1.0.0"], null, []]);
});

function withTemporaryFilesIn<Result>(folder: string, act: () => Result): Result {
  const names = ["TEMP", "TMP", "TMPDIR"];
  const before = names.map((name) => process.env[name]);
  for (const name of names) process.env[name] = folder;
  try {
    return act();
  } finally {
    for (const [at, name] of names.entries()) {
      const held = before[at];
      if (held === undefined) delete process.env[name];
      else process.env[name] = held;
    }
  }
}

test("each tag is of its own day, a mark on a commit or a tag of its own, and asking leaves nothing behind", (t) => {
  const folder = temporaryFolder();
  repository(folder);
  const at = (day: string, ...args: string[]): void => {
    process.env.GIT_COMMITTER_DATE = day;
    git(folder, ...args);
  };
  t.after(() => delete process.env.GIT_COMMITTER_DATE);
  at("2026-10-01T12:00:00Z", "commit", "--quiet", "--allow-empty", "--message", "chore: a commit");
  at("2026-10-01T12:00:00Z", "tag", "v1.0.0");
  at("2026-11-05T12:00:00Z", "tag", "--annotate", "--message", "two", "v1.1.0");
  // A day that whoever publishes the tag made up, past the last one of `Date`.
  at("@9000000000000 +0000", "tag", "--annotate", "--message", "three", "v1.2.0");
  const address = slashes(folder);
  const temporary = temporaryFolder();
  const asked = [
    { address, tags: ["v1.1.0", "v1.0.0"] },
    { address, tags: ["v1.0.0", "v9.0.0"] },
    { address: `${address}/gone`, tags: ["v1.0.0"] },
    { address, tags: ["v1.2.0", "v1.0.0"] },
  ];
  const { made, wrong } = withTemporaryFilesIn(temporary, () => askTools.days(asked));
  const [both, missing, gone, past] = made;
  const first: [string, Date] = ["v1.0.0", new Date("2026-10-01T12:00:00Z")];
  assert.deepEqual(both, { days: new Map([first, ["v1.1.0", new Date("2026-11-05T12:00:00Z")]]) });
  // Without the words of git, which may hold a token.
  assert.deepEqual(missing, { why: `git could not bring the tags of ${address}, or not in the time that it has` });
  assert.deepEqual(gone, { why: `git could not bring the tags of ${address}/gone, or not in the time that it has` });
  assert.deepEqual(past, { days: new Map([first]) });
  assert.equal(wrong, null);
  assert.deepEqual(readdirSync(temporary), []);
});

test("where no folder can be made for the tags, the versions that are published are said all the same", () => {
  const ask = asking({ "cli/cli": ["v2.108.0"] }, { days: askTools.days });
  const { unknown } = withTemporaryFilesIn(join(temporaryFolder(), "gone"), () => toolsBehind(DOCTOR, NOW, ask));
  assert.equal(unknown.length, 1);
  assert.match(
    unknown[0] ?? "",
    /^gh 2\.106\.0, and 2\.108\.0 is published: it is not known when each newer version came out: no folder could be made for the tags: \S/,
  );
});
