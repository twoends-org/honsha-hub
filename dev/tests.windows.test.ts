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
  const [, major = "none"] = /node-version: (\d+)/.exec(read(".github", "workflows", "check.yml")) ?? [];
  assert.match(read("dev", "linux.Dockerfile"), new RegExp(`^FROM node:${major}-\\S+@sha256:[0-9a-f]{64}$`, "m"));
});

/** The number that a build gives to its image. */
const IMAGE = `sha256:${"0f".repeat(32)}`;

const ended = (status: number | null, stdout = "", stderr = ""): Ended => ({ status, stdout, stderr });

/** Runs the tests of a folder on a machine whose docker ends so, by the first word of what it is asked. */
async function on(platform: NodeJS.Platform, docker: Record<string, Ended> = {}, folder = committed(ignoring)) {
  const said: string[] = [];
  const ran: { what: string; args: string[]; input: string | undefined; most: number | undefined }[] = [];
  const answers: Record<string, Ended> = {
    info: ended(0, "linux 33 1000\n"),
    build: ended(0, `${IMAGE}\n`),
    run: ended(0, "SF:of-linux\n"),
    "of Windows": ended(0, "SF:of-windows\n"),
    all: ended(0, "SF:of-all\n"),
    ...docker,
  };
  const status = await runTests(folder, {
    platform,
    say: (line) => said.push(line),
    run(program, args, { input, most } = {}) {
      const here = args.at(-1) === "**/*.windows.test.ts" ? "of Windows" : "all";
      const what = program === "docker" ? (args[0] ?? "") : here;
      ran.push({ what, args, input, most });
      return Promise.resolve(answers[what] ?? ended(1));
    },
  });
  const file = join(folder, "coverage", "lcov.info");
  const report = existsSync(file) ? readFileSync(file, "utf8") : null;
  return { status, said: said.join("\n"), ran, words: ran.map(({ what }) => what), folder, report };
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
  // Two of them leave room for the other containers of the machine, and a suite that hangs ends by itself.
  const limits = ["--cpus=24.75", "--cpu-shares=512", "--memory=300"];
  assert.deepEqual(
    limits.filter((each) => !args.includes(each)),
    [],
  );
  const inside = args.at(-3) ?? "";
  assert.match(inside, /^timeout --kill-after=10 600 node --test /m);
  // A test that runs in neither place fails, and so do tests that end with docker's own status.
  assert.ok(inside.includes(" --test-reporter=./dev/skipped.ts ") && !inside.includes("=dot"), inside);
  assert.match(inside, /\n\[ "\$status" != 125 \] \|\| exit 1\nexit "\$status"$/);
  // What each run covers is in one report.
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
  assert.ok(ran.every(({ what, most }) => what === "of Windows" || (most ?? 0) > 0));
});

test("a program that is not there, or that does not end in time, gives no status, and one that ends all that it says", async () => {
  const none = await started("no-such-program-of-honsha-hub", []);
  assert.deepEqual([none.status, none.stdout], [null, ""]);
  assert.match(none.stderr, /ENOENT/);
  const slow = await started(process.execPath, ["-e", "setTimeout(() => {}, 60_000)"], { most: 500 });
  assert.equal(slow.status, null);
  assert.match(slow.stderr, / had not ended in 0\.5 seconds, and was stopped\n$/);
  // Nor is what it started waited for, where that outlives it and holds its output.
  const holds =
    "require('node:child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {}, 20_000)'], { stdio: 'inherit', detached: true, windowsHide: true });";
  const began = Date.now();
  assert.equal(
    (await started(process.execPath, ["-e", `${holds} setTimeout(() => {}, 60_000)`], { most: 1000 })).status,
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
