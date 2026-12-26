// Runs the tests, with their coverage, where they are quick. On Linux, as in the pipeline, all of them run where they are.
// From another system all of them run in a Linux container, since on Windows they wait for the start of git, which takes
// many times as long there; and on Windows those run too that hold what behaves otherwise there, each in a file whose
// name ends in `.windows.test.ts`. The container reads git's folder of this repository alone and tests the commit that
// is there. It has no network: what it prints comes back, and nothing of the machine can be written from inside. Where Docker does not do its
// part all of them run here, and the last line says so: none is ever passed over.
//
//   node dev/tests.ts

import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { onThePathAlone, runGit } from "../base/git.ts";
import { PLUGIN_ROOT } from "../base/paths.ts";

/** Where the coverage report is written, as `honsha.json` names it. */
const REPORT = "coverage/lcov.info";

/** The tests as they run anywhere: how they go is on stderr, and the coverage report on stdout. */
const TESTS = [
  "--test",
  "--experimental-test-coverage",
  "--test-reporter=dot",
  "--test-reporter-destination=stderr",
  "--test-reporter=lcov",
  "--test-reporter-destination=stdout",
];

/** The tests that run on Windows too. */
const OF_WINDOWS = "**/*.windows.test.ts";

/** How long the container may take, as long as the pipeline has: it goes on where what started it is ended. */
const LONGEST_SECONDS = 600;

/** How long docker may take to answer, and to build the image, in milliseconds: one that does not start may never end. */
const ANSWER_MS = 30_000;
const BUILD_MS = 300_000;

/** How long what a program printed is waited for once it ended, in milliseconds: what it started may hold its output. */
const LEFT_MS = 3000;

/**
 * How much of Docker's processors and memory the container may take, so that those of two sessions run side by side: the
 * memory of both leaves room for the other containers of the machine. The processors are a ceiling and no part of its
 * own: where all are taken it weighs half of what another container does.
 */
const OF_PROCESSORS = 0.75;
const OF_MEMORY = 0.3;
const SHARES = 512;

/** In the container a test that is passed over, and that does not run on Windows either, fails the run. */
const IN_CONTAINER = TESTS.map((each) => (each === "--test-reporter=dot" ? "--test-reporter=./dev/skipped.ts" : each));

/** The status of a docker that did not do its own part, in the place of the one of what it ran. */
const DOCKER_FAILED = 125;

/** What the container does with the commit, its first argument: the clone is its own, and so is what the tests write. */
const INSIDE = [
  "set -e",
  "status=0",
  "git init --quiet work",
  "cd work",
  'git fetch --quiet --no-tags /repository "$1"',
  "git checkout --quiet --detach FETCH_HEAD",
  `timeout --kill-after=10 ${LONGEST_SECONDS} node ${IN_CONTAINER.join(" ")} || status=$?`,
  // Tests that end with the status of a docker that failed are tests that failed all the same.
  `[ "$status" != ${DOCKER_FAILED} ] || exit 1`,
  'exit "$status"',
].join("\n");

/** How a program ended, with no status where it did not start, and what it printed. */
export interface Ended {
  status: number | null;
  stdout: string;
  stderr: string;
}

/** Runs a program in the repository's folder, with this on its stdin, for these milliseconds at most where it is told. */
export const started = (
  program: string,
  args: string[],
  { input = "", most }: { input?: string; most?: number } = {},
): Promise<Ended> =>
  new Promise((resolve) => {
    const child = spawn(program, args, { cwd: PLUGIN_ROOT, windowsHide: true, timeout: most });
    const printed = { stdout: "", stderr: "" };
    for (const name of ["stdout", "stderr"] as const) {
      child[name].setEncoding("utf8").on("data", (text: string) => {
        printed[name] += text;
      });
    }
    child.on("error", (error) => resolve({ status: null, stdout: "", stderr: error.message }));
    child.on("exit", () => {
      const left = setTimeout(() => {
        child.stdout.destroy();
        child.stderr.destroy();
      }, LEFT_MS);
      child.on("close", () => clearTimeout(left));
    });
    child.on("close", (status) => {
      if (child.killed)
        printed.stderr += `${program} had not ended in ${(most ?? 0) / 1000} seconds, and was stopped\n`;
      resolve({ status, ...printed });
    });
    // A program that is not there, or that ends before it read all of it, is said by how it ended.
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });

/** What this needs of the machine: the tests give another. */
export interface Machine {
  platform: NodeJS.Platform;
  run: typeof started;
  say(line: string): void;
}

/** What git says of the repository. */
function asked(root: string, ...args: string[]): string {
  const ran = runGit(root, args);
  if (!ran.ok) throw new Error(`git ${args.join(" ")}: ${ran.said}`);
  return ran.out;
}

/** The words with which docker runs the tests of a commit, or why it cannot. */
async function container(root: string, { run }: Machine): Promise<{ why: string } | { words: string[] }> {
  const asking = ["info", "--format", "{{.OSType}} {{.NCPU}} {{.MemTotal}}"];
  const info = await run("docker", asking, { most: ANSWER_MS });
  const [system = "", processors = "", memory = ""] = info.stdout.trim().split(" ");
  if (info.status !== 0 || system !== "linux")
    return { why: `Docker does not run here, or runs no Linux: ${info.stderr.trim() || system}` };

  const file = readFileSync(join(PLUGIN_ROOT, "dev", "linux.Dockerfile"), "utf8").replaceAll("\r\n", "\n");
  // It is built each time, by docker's cache in a second or two, and run by the number that this build gives: whatever
  // image bears its name here is not taken for it. The file is given alone, on stdin: nothing of the repository goes in.
  const building = ["build", "--quiet", "--provenance=false", "--tag", "honsha-hub-tests", "-"];
  const built = await run("docker", building, { input: file, most: BUILD_MS });
  const image = built.stdout.trim();
  if (built.status !== 0 || !/^sha256:[0-9a-f]{64}$/.test(image)) {
    const why = built.stderr.trim() || "docker gave no number of an image, and said nothing of why";
    return { why: `the image of dev/linux.Dockerfile was not built: ${why}` };
  }
  const folder = asked(root, "rev-parse", "--path-format=absolute", "--git-common-dir");
  return {
    words: [
      "run",
      "--rm",
      "--init",
      "--cap-drop=ALL",
      "--security-opt=no-new-privileges",
      "--network=none",
      `--cpus=${Number(processors) * OF_PROCESSORS}`,
      `--cpu-shares=${SHARES}`,
      `--memory=${Math.floor(Number(memory) * OF_MEMORY)}`,
      `--mount=type=bind,source=${folder},target=/repository,readonly`,
      image,
      "sh",
      "-c",
      INSIDE,
      "sh",
      asked(root, "rev-parse", "HEAD"),
    ],
  };
}

/** Runs the tests of the commit that a folder stands on, and gives the status that they end with. */
export async function runTests(root: string, machine: Machine): Promise<number> {
  const { platform, run, say } = machine;
  /** Says how some tests went, and gives their status: a run that never started is one that failed. */
  const told = (where: string, { status, stderr }: Ended): number => {
    say(`${stderr.trimEnd()}\n${where}: ${status === 0 ? "they passed" : `they ended with ${status}`}.`);
    return status ?? 1;
  };
  /** Writes the coverage reports as one: whoever reads it adds up what two runs say of a file. */
  const report = (...reports: Ended[]): void => {
    mkdirSync(dirname(join(root, REPORT)), { recursive: true });
    writeFileSync(join(root, REPORT), reports.map(({ stdout }) => stdout).join(""));
  };
  const allHere = async (where: string): Promise<number> => {
    const ended = await run(process.execPath, TESTS);
    report(ended);
    return told(where, ended);
  };
  if (platform === "linux") return allHere("All the tests, on this machine");

  const uncommitted = asked(root, "status", "--porcelain");
  if (uncommitted !== "") {
    say(`What the container tests is a commit, and there are changes that are not committed:\n${uncommitted}`);
    return 1;
  }
  const made = await container(root, machine);
  let why: string;
  if ("why" in made) ({ why } = made);
  else {
    const [linux, windows] = await Promise.all([
      run("docker", made.words, { most: (LONGEST_SECONDS + 60) * 1000 }),
      platform === "win32" ? run(process.execPath, [...TESTS, OF_WINDOWS]) : null,
    ]);
    if (linux.status !== null && linux.status !== DOCKER_FAILED) {
      report(linux, ...(windows === null ? [] : [windows]));
      const statuses = [
        told("All the tests, in Linux", linux),
        windows === null ? 0 : told("Those of Windows, on this machine", windows),
      ];
      return statuses.find((status) => status !== 0) ?? 0;
    }
    why = `Docker did not run the container to its end: ${linux.stderr.trim()}`;
  }
  say(`${why}\nAll the tests run on this machine, which takes many times as long.`);
  return allHere("All the tests, on this machine and not in Linux, since Docker did not do its part");
}

if (import.meta.main) {
  onThePathAlone();
  process.exitCode = await runTests(PLUGIN_ROOT, {
    platform: process.platform,
    run: started,
    say: (line) => console.log(line),
  });
}
