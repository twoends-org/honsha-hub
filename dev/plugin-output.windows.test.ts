// What `honsha-hub` reads, against the plugin that runs: `status`, `cross-review`, `due` and the reading of the levels read
// what the plugin's `doctor`, `upkeep`, `outdated`, `times` and `levels` print, and the other tests hold them against samples written
// here. Here the plugin's own commands run, started as this plugin starts them, in a project of the test's own: a
// sentence that the plugin changed fails here, on the machine, before `status` calls the projects wrong. Where the
// plugin does not run, as in the pipeline and in the container of `dev/tests.ts`, the tests are skipped and say why: they
// are of those that run on Windows too, where it is.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { PATH_ALONE } from "../base/git.ts";
import { copiesOf } from "../base/copies.ts";
import { FORMAT, writeSettings } from "../base/hub.ts";
import { judged, levelsIn, RUN_MS, runPlugin, runShell, runTogether, wordAndText } from "../base/plugin.ts";
import { committed, git, quiet, said, slashes, temporaryFolder } from "../base/testing.ts";
import { landedIn } from "../modules/backlog/project.ts";
import { projectsAdd } from "../modules/projects/list.ts";
import { status } from "../modules/projects/status.ts";
import { crossReview } from "../modules/cross-review/cross-review.ts";
import { partsOf } from "../modules/cross-review/printed.ts";
import { timesIn } from "../modules/cross-review/times.ts";
import { isOfVersion } from "../modules/cross-review/tools.ts";
import { updatesIn } from "../modules/cross-review/updates.ts";
import { due } from "../modules/cross-review/due.ts";

/** The states of a line of the doctor that `status` knows. */
const STATES = new Set(["ok", "wrong", "missing", "old", "off", "unknown"]);

/** A lesson in the plugin's form, which `honsha upkeep` names with its topic. */
const LESSON = [
  "# Lessons: tests",
  "",
  "## 2026-01-31",
  "",
  "- Symptom: a test passed on one system and failed on another.",
  "- Cause: the test read the clock of the machine.",
  "- Do: give the test its own clock.",
  "",
].join("\n");

// A folder of projects of the tests' own: one that has joined the plugin, with a profile and a lesson in a commit, and
// one that has not. Nothing of the person's projects is read.
const projects = temporaryFolder();
const bare = join(projects, "new");
mkdirSync(bare);
const made = committed((folder) => {
  const profile = { language: "en", defaultBranch: "main", provider: "github", verify: [], sensitivePaths: [] };
  writeFileSync(join(folder, "honsha.json"), `${JSON.stringify(profile, null, 2)}\n`);
  mkdirSync(join(folder, "docs", "lessons"), { recursive: true });
  writeFileSync(join(folder, "docs", "lessons", "tests.md"), LESSON);
});

/** A home that manages the two. */
const hub = temporaryFolder();
writeSettings(hub, { format: FORMAT, modulesOff: ["machine"] });
projectsAdd(hub, made, { folder: ".", name: "shop" }, quiet);
projectsAdd(hub, projects, { folder: "new" }, quiet);

const first = judged("levels", runPlugin("levels", made, RUN_MS));
/** Why these tests are passed over, where the plugin does not run. */
const NO_PLUGIN =
  "says" in first && !first.ran ? `the plugin does not run here, as outside a session with it: ${first.why}` : false;

/** Whether a line is one of the plugin's, in a state that `status` knows. */
const isState = (line: string): boolean => STATES.has(wordAndText(line)?.word ?? "");

test("the levels that the plugin prints are read: a line of `plan` and a line of `code`", { skip: NO_PLUGIN }, () => {
  assert.ok(!("says" in first), "says" in first ? first.says : "");
  const found = levelsIn(made);
  assert.ok("lines" in found, "unknown" in found ? found.unknown : "");
  assert.deepEqual(
    found.lines.map((line) => wordAndText(line)?.word),
    ["plan", "code"],
  );
});

test("a work that the plugin opens for an entry is found by the words that it was given", { skip: NO_PLUGIN }, () => {
  const from = committed((folder) => {
    const profile = { language: "en", defaultBranch: "main", provider: "none", verify: [], sensitivePaths: [] };
    writeFileSync(join(folder, "honsha.json"), `${JSON.stringify(profile, null, 2)}\n`);
  });
  const ran = spawnSync(
    'honsha work new sell --lane quick --reference "entry 0012 of the hub" --title "Sell the first book"',
    { cwd: from, encoding: "utf8", env: { ...process.env, [PATH_ALONE]: "1" }, shell: true, timeout: RUN_MS },
  );
  assert.equal(ran.status, 0, ran.stderr);
  git(from, "add", "--all");
  git(from, "commit", "--quiet", "--no-verify", "--message", "feat: sell the first book");
  git(from, "switch", "--quiet", "--force-create", "main");
  const folder = join(temporaryFolder(), "shop");
  git(from, "clone", "--quiet", pathToFileURL(from).href, folder);
  const { branch, works } = landedIn(folder, "entry 0012 of the hub", () => assert.fail("the fetch failed"));
  assert.deepEqual([branch, works], ["origin/main", ["docs/work/0001-sell.md"]]);
});

test(
  "what the plugin's doctor prints is read by `status`, of a project that has joined and of one that has not",
  { skip: NO_PLUGIN },
  () => {
    const out = said((log) => status(hub, log)).split("\n");
    const at = slashes(made);
    // The project that has joined is shown under a state, with its lines that are not ok below: an empty `verify` is
    // one. A doctor that could not be read would be said on the project's own line, after its colon.
    const own = out.findIndex((line) => line.endsWith(` shop, ${at}:`));
    assert.ok(own !== -1 && isState(out[own] ?? ""), out.join("\n"));
    const below = out.slice(own + 1, out.indexOf(`off      new, ${slashes(bare)}: it has not joined the plugin`));
    assert.ok(below.length > 0, out.join("\n"));
    for (const line of below) assert.ok(line.startsWith("  ") && isState(line.slice(2)), line);
    // What it says of the machine, where something there is not ok, is lines of the same form.
    const machine = out.indexOf("On this machine:");
    for (const line of machine === -1 ? [] : out.slice(machine + 1)) assert.ok(isState(line), line);
  },
);

test(
  "what the plugin's upkeep prints is read by `cross-review`, with the lessons and their topics",
  { skip: NO_PLUGIN },
  () => {
    const all = said((log) => crossReview(hub, undefined, log)).split("\n");
    const read = all.find((line) => line.startsWith(`read     shop, ${slashes(made)}: `));
    assert.ok(read !== undefined && / 1 lesson\b/.test(read), all.join("\n"));
    // In a folder with no profile the plugin fails in its own words, which are said of that project alone.
    const other = all.find((line) => line.startsWith(`wrong    new, ${slashes(bare)}: `));
    assert.ok(other?.includes("`honsha upkeep` failed there: "), all.join("\n"));
    assert.ok(all.includes("Topics on which more projects than one hold lessons: none"), all.join("\n"));

    const one = said((log) => crossReview(hub, "shop", log)).split("\n");
    assert.ok(
      one.includes("  lesson   tests, 2026-01-31: a test passed on one system and failed on another."),
      one.join("\n"),
    );
  },
);

test("what the plugin prints of a project is read by `due`, each kind of it", { skip: NO_PLUGIN }, (context) => {
  const none = { lines: [], unknown: [] };
  const out = said((log) =>
    due(hub, log, {
      run: runTogether,
      copy: copiesOf,
      tools: () => none,
      newer: () => [],
      setUp: () => [],
      now: new Date(),
      clock: () => 0,
      home: temporaryFolder(),
    }),
  ).split("\n");
  const at = out.indexOf(`shop, ${slashes(made)}:`);
  assert.ok(at !== -1, out.join("\n"));
  const shop = out.slice(at, out.indexOf("", at)).join("\n");
  const older = ["is older than `honsha doctor --read-only`", "names no command that lists them"];
  if (older.some((words) => shop.includes(words))) {
    context.skip("the plugin that runs here is of before the forms that are read");
    return;
  }
  // The project holds no file of dependencies, and was never assessed.
  assert.match(shop, /\n {2}Dependencies that can be updated, [^\n]+: none\n/);
  assert.match(shop, /\n {4}missing {2}the security assessment: /);
  assert.match(shop, /\n {4}missing {2}the quality assessment: /);
  assert.match(shop, /\n {4}missing {2}the review of the upkeep: /);
  // The project holds no lockfile, and is on no host: whatever is said of that is in a form that is known.
  const holes = /\n {2}Known vulnerabilities in the dependencies:(.*(?:\n {4}.+)*)/.exec(shop)?.[1] ?? "";
  assert.match(holes, /\n {4}not known: what \S.* warns of in the dependencies: /, shop);
  assert.doesNotMatch(holes, /\n(?! {4}not known: (?:dependencies[,:] |what ))/, shop);
  // An older Honsha keeps no times, and nothing ran the checks of this project.
  assert.match(
    shop,
    /, and before: the run in the middle:\n {4}not known: (?:the checks: no run that can be read is kept there\n|`honsha times` failed there: "times" is not a command\b)/,
  );
  assert.ok(!shop.includes("does not know how to read"), shop);
  assert.ok(!shop.includes("another folder"), shop);
});

test(
  "what the plugin keeps of a run of the checks is read, with nothing in it that is not known",
  { skip: NO_PLUGIN },
  (context) => {
    const checked = committed((folder) => {
      const profile = {
        language: "en",
        defaultBranch: "main",
        provider: "none",
        verify: ["node --version"],
        sensitivePaths: [],
      };
      writeFileSync(join(folder, "honsha.json"), `${JSON.stringify(profile, null, 2)}\n`);
    });
    const checks = runShell("honsha verify", checked, RUN_MS);
    assert.equal(checks.status, 0, checks.stderr);
    const ran = judged("times", runPlugin("times", checked, RUN_MS));
    if ("says" in ran) {
      assert.match(ran.why, /^"times" is not a command\b/);
      context.skip("the plugin that runs here is of before `honsha times`");
      return;
    }
    const found = timesIn(ran.lines, new Date());
    assert.match(
      found?.lines.join("\n") ?? "",
      /^the checks `verify`, on \S+ \S+: not known \(1 run\), .+; found nothing 1 of 1, .+; they are `node --version`$/,
    );
    assert.deepEqual(found?.unknown, [
      "the reviewers of a round: no run that can be read is kept there",
      "a publication: no run that can be read is kept there",
    ]);
  },
);

test(
  "the versions of the tools are found in what the plugin's doctor prints of the machine",
  { skip: NO_PLUGIN },
  () => {
    const ran = judged("doctor", runPlugin("doctor", made, RUN_MS));
    assert.ok(!("says" in ran), "says" in ran ? ran.says : "");
    const machine = partsOf(ran.lines)?.machine ?? [];
    for (const tool of ["git", "gh", "gitleaks", "osv-scanner"]) {
      const lines = machine.filter(({ text }) => text.startsWith(`${tool} `) || text.startsWith(`${tool}:`));
      assert.ok(
        lines.some((each) => isOfVersion(each) || (each.word === "missing" && each.text.startsWith(`${tool}:`))),
        ran.lines.join("\n"),
      );
    }
  },
);

test(
  "what the plugin prints of a list of updates is read, and what it cut from the file that it names",
  { skip: NO_PLUGIN },
  () => {
    const lists = committed((folder) => {
      const outdated = ["node list.mjs 101", "node list.mjs 0", "node list.mjs 1"];
      const profile = {
        language: "en",
        defaultBranch: "main",
        provider: "none",
        verify: [],
        sensitivePaths: [],
        outdated,
      };
      writeFileSync(join(folder, "honsha.json"), `${JSON.stringify(profile, null, 2)}\n`);
      const script = "for (let at = 1; at <= Number(process.argv[2]); at += 1) console.log('package', at);\n";
      writeFileSync(join(folder, "list.mjs"), script);
    });
    const ran = judged("outdated", runPlugin("outdated", lists, RUN_MS));
    assert.ok(!("says" in ran), "says" in ran ? ran.says : "");
    const found = updatesIn(ran.lines, lists, new Date(), () => assert.fail("a date was asked for"));
    assert.ok(found !== null, ran.lines.join("\n"));
    assert.deepEqual(found.unknown, []);
    assert.equal(found.lines.length, 1 + 101 + 1 + 1);
    assert.equal(found.lines[101], "  package 101");
    assert.equal(found.lines.at(-1), "  package 1");
  },
);

test("a module that a project turned off is found in what the plugin's doctor prints", { skip: NO_PLUGIN }, () => {
  const without = committed((folder) => {
    const profile = { language: "en", defaultBranch: "main", provider: "none", verify: [], sensitivePaths: [] };
    writeFileSync(join(folder, "honsha.json"), `${JSON.stringify({ ...profile, modulesOff: ["flow"] }, null, 2)}\n`);
  });
  const ran = judged("doctor", runPlugin("doctor", without, RUN_MS));
  assert.ok(!("says" in ran), "says" in ran ? ran.says : "");
  const off = partsOf(ran.lines)?.project.filter(({ word }) => word === "off") ?? [];
  assert.ok(
    off.some(({ text }) => text.startsWith("the module `flow` ")),
    ran.lines.join("\n"),
  );
});
