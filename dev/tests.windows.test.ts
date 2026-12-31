// Tests of how the tests are run, on a machine whose docker is a stand-in, and of the rule that says which of them run on
// Windows too.

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { PLUGIN_ROOT } from "../base/paths.ts";
import { committed, git, slashes } from "../base/testing.ts";
import { type Ended, runTests, started } from "./tests.ts";

const read = (...path: string[]): string => readFileSync(join(PLUGIN_ROOT, ...path), "utf8").replaceAll("\r\n", "\n");

test("the image is the Node.js of the pipeline, by its digest", () => {
  const named = read(".github", "workflows", "check.yml").matchAll(/node-version: (.+)/g);
  const [major = "none", ...others] = new Set([...named].map(([, version]) => version));
  assert.deepEqual(others, []);
  assert.match(read("dev", "linux.Dockerfile"), new RegExp(`^FROM node:${major}-\\S+@sha256:[0-9a-f]{64}$`, "m"));
});

const IMAGE = `sha256:${"0f".repeat(32)}`;

const ended = (status: number | null, stdout = "", stderr = ""): Ended => ({ status, stdout, stderr });

const WELL = ended(0, "linux 33 1000\n");
/** As docker ends where there is no engine, and where one that is starting answers with an error. */
const OFF = ended(1, " 0 0\n", "no such pipe\n");
const STARTING = ended(0, " 0 0\n", "the engine is starting\n");

/**
 * `docker` gives how each program ends, by docker's first word, or its first two for Docker Desktop, or by `all` and
 * `of Windows` for the tests that run here: with a list, one after the other, and then as the last. There is no Docker
 * Desktop unless it says so, and the clock moves by the pauses alone. `meanwhile` is what happens in the first of them.
 */
/** Which tests run on this machine, by the last word that node is given: none of the app of the portal, which has its own. */
const HERE: Record<string, string> = {
  "{base,dev,modules}/**/*.test.ts": "all",
  "{base,dev,modules}/**/*.windows.test.ts": "of Windows",
};

async function on(
  platform: NodeJS.Platform,
  docker: Record<string, Ended | Ended[]> = {},
  folder = committed(ignoring),
  meanwhile: () => void = () => {},
) {
  const said: string[] = [];
  const ran: { what: string; args: string[]; input?: string; limitMs?: number; linesSaid: number }[] = [];
  const clock = { ms: 0 };
  const answers: Record<string, Ended | Ended[]> = {
    info: WELL,
    build: ended(0, `${IMAGE}\n`),
    run: ended(0, "SF:of-linux\n"),
    "of Windows": ended(0, "SF:of-windows\n"),
    all: ended(0, "SF:of-all\n"),
    ...docker,
  };
  const status = await runTests(folder, {
    platform,
    say: (line) => said.push(line),
    now: () => clock.ms,
    pause(ms) {
      if (clock.ms === 0) meanwhile();
      return Promise.resolve((clock.ms += ms));
    },
    run(program, args, more = {}) {
      const here = HERE[args.at(-1) ?? ""] ?? "of no pattern that is known";
      const what = program === "docker" ? args.slice(0, args[0] === "desktop" ? 2 : 1).join(" ") : here;
      const inTurn = [answers[what] ?? []].flat();
      const answer = inTurn[ran.filter((each) => each.what === what).length] ?? inTurn.at(-1) ?? ended(1);
      ran.push({ what, args, ...more, linesSaid: said.length });
      return Promise.resolve(answer);
    },
  });
  const file = join(folder, "coverage", "lcov.info");
  const report = existsSync(file) ? readFileSync(file, "utf8") : null;
  return { status, said: said.join("\n"), ran, words: ran.map(({ what }) => what), folder, report, ms: clock.ms };
}

/** The report is no change of the folder, as in this repository. */
function ignoring(folder: string): void {
  writeFileSync(join(folder, ".gitignore"), "coverage/\n");
}

test("all the tests run in the container, which reads git's folder alone, and those of Windows on Windows too", async () => {
  const { status, said, ran, words, folder, report } = await on("win32");
  assert.equal(status, 0);
  assert.deepEqual(words, ["info", "build", "run", "of Windows"]);
  const args = ran[2]?.args ?? [];
  const folderOfGit = slashes(git(folder, "rev-parse", "--path-format=absolute", "--git-common-dir"));
  assert.deepEqual(
    args.filter((each) => /^(?:--mount|--volume|-v|--env|-e|--privileged|--network)/.test(each)),
    ["--network=none", `--mount=type=bind,source=${folderOfGit},target=/repository,readonly`],
  );
  assert.equal(args.at(-1), git(folder, "rev-parse", "HEAD"));
  assert.ok(args.includes("--cap-drop=ALL") && args.includes("--security-opt=no-new-privileges"), args.join(" "));
  const limits = ["--cpus=24.75", "--cpu-shares=512", "--memory=300"];
  assert.deepEqual(
    limits.filter((each) => !args.includes(each)),
    [],
  );
  const inside = args.at(-3) ?? "";
  assert.match(inside, /^timeout --kill-after=10 600 node --test /m);
  // The app of the portal is a package of its own, whose packages are not in the container.
  assert.ok(inside.includes(" '{base,dev,modules}/**/*.test.ts' || status=$?"), inside);
  // A test that runs in neither place fails, and so do tests that end with docker's own status.
  assert.ok(inside.includes(" --test-reporter=./dev/skipped.ts ") && !inside.includes("=dot"), inside);
  assert.match(inside, /\n\[ "\$status" != 125 \] \|\| exit 1\nexit "\$status"$/);
  assert.equal(report, "SF:of-linux\nSF:of-windows\n");
  assert.match(said, /^All the tests, in Linux: they passed\.$/m);
  assert.match(said, /^Those of Windows, on this machine: they passed\.$/m);
  // A system that is neither has no tests of its own.
  assert.deepEqual((await on("darwin")).words, ["info", "build", "run"]);
});

test("the image is built from its file alone, and run by the number of that build", async () => {
  const { ran } = await on("win32");
  const [, build, run] = ran;
  assert.deepEqual([build?.args.at(-1), build?.input], ["-", read("dev", "linux.Dockerfile")]);
  assert.equal(
    run?.args.find((each) => !each.startsWith("--") && each !== "run"),
    IMAGE,
  );
  // A docker that does not answer keeps nobody waiting: each call of it has an end.
  assert.ok(ran.every(({ what, limitMs }) => what === "of Windows" || (limitMs ?? 0) > 0));
});

test("a program that is not there, or that does not end in time, gives no status, and one that ends all that it says", async () => {
  const none = await started("no-such-program-of-honsha-hub", []);
  assert.deepEqual([none.status, none.stdout], [null, ""]);
  assert.match(none.stderr, /ENOENT/);
  const stays = "process.on('SIGTERM', () => {}); setTimeout(() => {}, 60_000);";
  const slow = await started(process.execPath, ["-e", stays], { limitMs: 500 });
  assert.equal(slow.status, null);
  assert.match(slow.stderr, / had not ended in 0\.5 seconds, and was stopped\n$/);
  // Nor is what it started waited for, where that outlives it and holds its output.
  const holds =
    "require('node:child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {}, 20_000)'], { stdio: 'inherit', detached: true, windowsHide: true });";
  const began = Date.now();
  assert.equal(
    (await started(process.execPath, ["-e", `${holds} setTimeout(() => {}, 60_000)`], { limitMs: 1000 })).status,
    null,
  );
  assert.ok(Date.now() - began < 15_000);
  const told = "process.stdin.pipe(process.stdout); console.error('why'); process.exitCode = 3;";
  assert.deepEqual(await started(process.execPath, ["-e", told], { input: "words" }), ended(3, "words", "why\n"));
});

test("where Docker does not do its part all the tests run on this machine, and the last line says so", async () => {
  const cases: [Record<string, Ended>, RegExp][] = [
    [
      { info: ended(null, "", "spawn docker ENOENT") },
      /^Docker does not run here, or runs no Linux: spawn docker ENOENT$/m,
    ],
    [{ info: ended(0, "windows 32 1000") }, /^Docker does not run here, or runs no Linux: windows$/m],
    [
      { build: ended(0, "honsha-hub-tests") },
      /^the image of dev\/linux\.Dockerfile was not built: docker gave no number /m,
    ],
    [{ build: ended(1, "", "no network") }, /^the image of dev\/linux\.Dockerfile .+: no network$/m],
    [{ run: ended(125, "", "no such mount") }, /^Docker did not run the container to its end: no such mount$/m],
    [{ run: ended(null, "", "gone") }, /^Docker did not run the container to its end: gone$/m],
  ];
  const all = await Promise.all(cases.map(async ([docker, why]) => ({ why, ...(await on("win32", docker)) })));
  for (const { why, status, said, words, report } of all) {
    assert.match(said, why);
    assert.match(said, /\nAll the tests, on this machine and not in Linux, .+: they passed\.$/);
    assert.deepEqual([status, words.at(-1), report], [0, "all", "SF:of-all\n"]);
  }
  assert.equal((await on("win32", { info: ended(1), all: ended(7) })).status, 7);
});

test("a Docker Desktop that is off is started, which is said first, and the tests run in Linux once it answers", async () => {
  // Another session may be starting it too: how the start ends does not count.
  const starts = [ended(0), ended(1, "", "it is starting"), ended(null)];
  const all = await Promise.all(
    starts.map((start) =>
      on("win32", { info: [OFF, OFF, STARTING, WELL], "desktop version": ended(0), "desktop start": start }),
    ),
  );
  for (const { status, said, ran, words } of all) {
    assert.equal(status, 0);
    assert.deepEqual(
      [words.slice(0, 3), words.slice(3)],
      [
        ["info", "desktop version", "desktop start"],
        ["info", "info", "info", "build", "run", "of Windows"],
      ],
    );
    assert.deepEqual([ran[1]?.linesSaid, ran[2]?.linesSaid], [0, 1]);
    assert.match(
      said,
      /^Docker does not answer: Docker Desktop is started now, .+ about 3 minutes at most\. .+ left run/,
    );
    assert.match(said, /^All the tests, in Linux: they passed\.$/m);
    // A docker that is starting may hold a question for good.
    assert.ok(ran.slice(0, 6).every(({ limitMs = 0 }) => limitMs > 0));
  }
});

test("an engine that answers with an error, as one that another session is starting, is waited for", async () => {
  const desktop = { "desktop version": ended(0), "desktop start": ended(0) };
  const starting = await on("win32", { info: [STARTING, STARTING, WELL], ...desktop });
  assert.deepEqual(starting.words.slice(0, 5), ["info", "desktop version", "desktop start", "info", "info"]);
  assert.match(starting.said, /^All the tests, in Linux: they passed\.$/m);
  const stuck = await on("win32", { info: STARTING, ...desktop });
  assert.deepEqual([stuck.ms, stuck.words.at(-1)], [180_000, "all"]);
  assert.match(stuck.said, /: Docker Desktop was asked to start, .+ 3 minutes\nthe engine is starting$/m);
});

test("a Docker Desktop that does not answer in time is waited for no longer, and all the tests run on this machine", async () => {
  const { status, said, words, ms } = await on("win32", {
    info: OFF,
    "desktop version": ended(0),
    "desktop start": ended(1, "", "it is broken\n"),
  });
  assert.deepEqual([status, ms, words.at(-1)], [0, 180_000, "all"]);
  assert.equal(words.filter((each) => each === "desktop start").length, 1);
  assert.match(
    said,
    /: Docker Desktop was asked to start, and did not answer in about 3 minutes\nit is broken\nno such pipe$/m,
  );
  assert.match(said, /\nAll the tests, on this machine and not in Linux, .+: they passed\.$/);
});

test("nothing is started where there is no Docker Desktop, or where Docker answers and runs no Linux", async () => {
  const off = await on("win32", { info: OFF });
  assert.deepEqual(off.words, ["info", "desktop version", "all"]);
  const windows = await on("win32", { info: ended(0, "windows 32 1000"), "desktop version": ended(0) });
  assert.deepEqual(windows.words, ["info", "all"]);
  for (const { said } of [off, windows]) assert.doesNotMatch(said, /Docker Desktop/);
});

test("tests that fail in either place fail, with what they said, and are not tried again", async () => {
  const places = [
    ["run", "All the tests, in Linux"],
    ["of Windows", "Those of Windows, on this machine"],
  ] as const;
  const all = await Promise.all(
    places.map(async ([failed, where]) => ({
      where,
      ...(await on("win32", { [failed]: ended(3, "", "why it failed\n") })),
    })),
  );
  for (const { where, status, said, words } of all) {
    assert.equal(status, 3);
    assert.ok(said.includes(`why it failed\n${where}: they ended with 3.`), said);
    assert.deepEqual(words, ["info", "build", "run", "of Windows"]);
  }
  assert.equal((await on("win32", { "of Windows": ended(null) })).status, 1);
});

test("what is not committed is tested by no container, and on Linux all the tests run where they are", async () => {
  const folder = committed(ignoring);
  writeFileSync(join(folder, "two.txt"), "two\n");
  const { status, said, words } = await on("win32", {}, folder);
  assert.deepEqual([status, words], [1, []]);
  assert.match(said, /changes that are not committed:\n\?\? two\.txt/);
  const linux = await on("linux", {}, folder);
  assert.deepEqual([linux.status, linux.words, linux.report], [0, ["all"], "SF:of-all\n"]);
});

/** A Docker Desktop that is off, and answers as `after` once it was waited for. */
const waitedFor = (after: Ended) => ({ info: [OFF, after], "desktop version": ended(0), "desktop start": ended(0) });

const another = (folder: string): string => git(folder, "commit", "--quiet", "--allow-empty", "--message", "another");

test("the commit that the container tests is the last one of before Docker was waited for", async () => {
  const folder = committed(ignoring);
  const chosen = git(folder, "rev-parse", "HEAD");
  const { status, ran, words } = await on("darwin", waitedFor(WELL), folder, () => another(folder));
  assert.notEqual(git(folder, "rev-parse", "HEAD"), chosen);
  assert.deepEqual([status, words.at(-1), ran.at(-1)?.args.at(-1)], [0, "run", chosen]);
});

test("no test runs on this machine where its folder left the chosen commit while Docker was waited for", async () => {
  const changes = [
    { change: another, how: /, and is now at [0-9a-f]{40}\. Run them again\.$/ },
    {
      change: (folder: string) => writeFileSync(join(folder, "two.txt"), "two\n"),
      how: /, and is now at [0-9a-f]{40}, with changes that are not committed:\n\?\? two\.txt$/,
    },
  ];
  const cases = changes.flatMap((each) => [WELL, OFF].map((after) => ({ ...each, after })));
  const all = await Promise.all(
    cases.map(async ({ change, how, after }) => {
      const folder = committed(ignoring);
      const chosen = git(folder, "rev-parse", "HEAD");
      return { how, chosen, ...(await on("win32", waitedFor(after), folder, () => change(folder))) };
    }),
  );
  for (const { how, chosen, status, said, words, report } of all) {
    assert.deepEqual([status, report], [1, null]);
    assert.ok(!words.some((each) => ["run", "of Windows", "all"].includes(each)), words.join(" "));
    assert.ok(said.includes(`which held the commit ${chosen} alone, and is now at `), said);
    assert.match(said, how);
  }
});

const files = ["base", "dev", "modules"].flatMap((folder) =>
  readdirSync(join(PLUGIN_ROOT, folder), { recursive: true, encoding: "utf8" })
    .map((file) => slashes(join(folder, file)))
    .filter((file) => file.endsWith(".ts")),
);

test("a script that does something else on Windows has a test that runs there", () => {
  const asking = files.filter((file) => !/test(?:ing)?\.ts$/.test(file) && read(file).includes('"win32"'));
  assert.ok(asking.length > 3, asking.join(" "));
  assert.deepEqual(
    asking.filter((file) => !files.includes(file.replace(/\.ts$/, ".windows.test.ts"))),
    [],
  );
});

test("a test that does something else on Windows runs there: the others may only be passed over there", () => {
  const skipped = /\{ skip: process\.platform === "win32" \}/g;
  assert.deepEqual(
    files.filter(
      (file) =>
        file.endsWith(".test.ts") &&
        !file.endsWith(".windows.test.ts") &&
        /process\.platform/.test(read(file).replaceAll(skipped, "")),
    ),
    [],
  );
});
