// Tests of what says that a newer version of the plugin is published.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { publishedHead } from "./git.ts";
import { writePlace } from "./hub.ts";
import { newerAtStart, newerLines } from "./newer.ts";
import { PLUGIN_ROOT, terminalFor } from "./paths.ts";
import { committed, git, temporaryFolder } from "./testing.ts";

const RUNS = "9b5cfeeffc1c";
const SAME = RUNS.padEnd(40, "0");
const LATER = "a".repeat(40);
const DAY = "2026-12-24";
const ADDRESS = "https://example.invalid/plugin";

const unasked = (): string => assert.fail("asked");

function copyAt(commit: string, repository?: string): string {
  const folder = join(temporaryFolder(), "honsha", "honsha-hub", commit);
  mkdirSync(join(folder, ".claude-plugin"), { recursive: true });
  writeFileSync(join(folder, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "honsha-hub", repository }));
  return folder;
}

test("the start says a newer version once a day asked, and at each start of that day", () => {
  const plugin = copyAt(RUNS, ADDRESS);
  const home = temporaryFolder();
  let times = 0;
  const ask = (): string => ((times += 1), LATER);
  const line = newerAtStart(DAY, plugin, home, ask);
  assert.match(line, /^A newer version of the plugin honsha-hub .+\n$/);
  assert.ok(line.includes(`\`claude plugin update honsha-hub@honsha\` in ${terminalFor()}, for the sessions`), line);
  assert.equal(newerAtStart(DAY, plugin, home, ask), line);
  assert.equal(times, 1);
  newerAtStart("2026-12-25", plugin, home, ask);
  assert.equal(times, 2);
  // Once the copy is updated, the answer of the day may be older than it.
  assert.equal(
    newerAtStart("2026-12-25", copyAt("bbbbbbbbbbbb", ADDRESS), home, () => "b".repeat(40)),
    "",
  );
});

test("the start says nothing where the copy is the last one, or where nobody answers, and does not ask again that day", () => {
  for (const answer of [SAME, null, "# Do this"]) {
    const home = temporaryFolder();
    const plugin = copyAt(RUNS, ADDRESS);
    assert.equal(
      newerAtStart(DAY, plugin, home, () => answer),
      "",
      String(answer),
    );
    assert.equal(newerAtStart(DAY, plugin, home, unasked), "");
  }
});

test("nobody is asked for a clone, or at the start where the person wants no such traffic", (t) => {
  assert.equal(newerAtStart(DAY, temporaryFolder(), temporaryFolder(), unasked), "");
  assert.deepEqual(newerLines(DAY, temporaryFolder(), temporaryFolder(), unasked), []);
  assert.deepEqual(newerLines(DAY, copyAt(RUNS), temporaryFolder(), unasked), []);
  t.after(() => delete process.env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC);
  process.env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = "1";
  assert.equal(newerAtStart(DAY, copyAt(RUNS, ADDRESS), temporaryFolder(), unasked), "");
});

test("status says the newer version, or that nobody could tell, and asks each time", () => {
  const plugin = copyAt(RUNS, ADDRESS);
  const home = temporaryFolder();
  const said = (answer: string | null): string[] => newerLines(DAY, plugin, home, () => answer);
  assert.deepEqual(said(LATER), [
    "old      the plugin honsha-hub: a newer version is published, at commit aaaaaaaaaaaa. Update: " +
      `\`claude plugin update honsha-hub@honsha\` in ${terminalFor()}, for the sessions that start after it`,
  ]);
  assert.match(said(null).join("\n"), /^unknown {2}whether a newer version of the plugin honsha-hub is published/);
  assert.deepEqual(said(SAME), []);
  // A question with no answer leaves the one that the day has.
  said(LATER);
  said(null);
  assert.notEqual(newerAtStart(DAY, plugin, home, unasked), "");
});

test("what is published is the head of the repository's default branch, and null where nothing answers in time", () => {
  const repository = committed();
  const head = git(repository, "rev-parse", "HEAD");
  assert.equal(publishedHead(repository), head);
  assert.equal(publishedHead(join(temporaryFolder(), "none")), null);
  assert.equal(publishedHead("--upload-pack=touch gone"), null);
  assert.equal(publishedHead(repository, 1), null);
  // A hook of git names its repository in the environment, whose configuration could send the address elsewhere.
  const other = committed();
  git(other, "config", `url.${join(other, "none")}.insteadOf`, repository);
  process.env.GIT_DIR = join(other, ".git");
  try {
    assert.equal(publishedHead(repository), head);
  } finally {
    delete process.env.GIT_DIR;
  }
});

test("an installed copy says it when a session starts in the home, and there alone", () => {
  const plugin = copyAt(RUNS, committed());
  cpSync(join(PLUGIN_ROOT, "base"), join(plugin, "base"), { recursive: true });
  const startIn = (folder: string, source = "startup"): string => {
    const input = JSON.stringify({ cwd: folder, source });
    const started = spawnSync(process.execPath, [join(plugin, "base", "start.mjs"), "hook-start"], {
      input,
      encoding: "utf8",
    });
    assert.equal(started.stderr, "");
    return started.stdout;
  };
  assert.equal(startIn(committed()), "");
  assert.ok(!existsSync(join(homedir(), ".honsha-hub-published.json")));
  const hub = committed((folder) => {
    writeFileSync(join(folder, "honsha-hub.json"), '{"format": 1, "modulesOff": []}\n');
    mkdirSync(join(folder, "lessons"));
  });
  assert.equal(startIn(hub), "");
  writePlace(hub);
  assert.match(startIn(join(hub, "lessons")), /^A newer version of the plugin honsha-hub is published\. .+\n$/);
  // One that goes on after its context was made shorter said it with its first answer.
  assert.equal(startIn(hub, "compact"), "");
});
