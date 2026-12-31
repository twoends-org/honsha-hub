// Runs the tests, with their coverage: on Linux where they are, and elsewhere in a Linux container, since git takes
// many times as long to start on Windows, where the files `*.windows.test.ts` run too.
// The container tests the commit that is the last one as this starts, with no network and nothing of the machine to write
// in. A Docker Desktop that is off is started for it, which is said first. Where Docker does not do its part all the tests
// run here, and the last line says so. What runs here reads the folder: where that changed while Docker was waited for, no
// test runs here, and this says so and fails.
// Usage: `node dev/tests.ts`

import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { onThePathAlone, runGit } from "../base/git.ts";
import { PLUGIN_ROOT } from "../base/paths.ts";

/** `honsha.json` names it too. */
const REPORT = "coverage/lcov.info";

const TESTS = [
  "--test",
  "--experimental-test-coverage",
  "--test-reporter=dot",
  "--test-reporter-destination=stderr",
  "--test-reporter=lcov",
  "--test-reporter-destination=stdout",
];

/** Not those of `portal/`, a package of its own whose tests ask for its packages. */
const ALL = "{base,dev,modules}/**/*.test.ts";
const OF_WINDOWS = "{base,dev,modules}/**/*.windows.test.ts";

/**
 * Several times as long as they take. The container holds this limit itself, since it goes on where what started it is ended.
 */
const LONGEST_SECONDS = 600;

/** A docker that does not start may never end. */
const ANSWER_MS = 30_000;
const BUILD_MS = 300_000;

/** It takes some ten seconds, and longer while the machine itself is starting. */
const DESKTOP_MINUTES = 3;
const LOOK_EVERY_MS = 1000;

/** How long what a program printed is waited for once it ended: what it started may hold its output. */
const LEFT_MS = 3000;

/**
 * How much of Docker's processors and memory the container may take, so that those of two sessions run side by side and
 * leave memory for the machine's others. The processors are a ceiling: where all are taken it weighs less than another
 * container does.
 */
const OF_PROCESSORS = 0.75;
const OF_MEMORY = 0.3;
const SHARES = 512;

const IN_CONTAINER = TESTS.map((each) => (each === "--test-reporter=dot" ? "--test-reporter=./dev/skipped.ts" : each));

/** What `docker run` ends with where docker itself failed, in the place of the status of what it ran. */
const DOCKER_FAILED = 125;

/**
 * `$1` is the commit. The clone is the container's own, since the tests write in it and the repository is there to read
 * alone.
 */
const INSIDE = [
  "set -e",
  "status=0",
  "git init --quiet work",
  "cd work",
  'git fetch --quiet --no-tags /repository "$1"',
  "git checkout --quiet --detach FETCH_HEAD",
  `timeout --kill-after=10 ${LONGEST_SECONDS} node ${IN_CONTAINER.join(" ")} '${ALL}' || status=$?`,
  // Tests that end with the status of a docker that failed are tests that failed all the same.
  `[ "$status" != ${DOCKER_FAILED} ] || exit 1`,
  'exit "$status"',
].join("\n");

/** The status is null where the program did not start, or was stopped. */
export interface Ended {
  status: number | null;
  stdout: string;
  stderr: string;
}

/** Without `limitMs` there is no limit. */
export const started = (
  program: string,
  args: string[],
  { input = "", limitMs }: { input?: string; limitMs?: number } = {},
): Promise<Ended> =>
  new Promise((resolve) => {
    // A program may go on after the signal that asks it to end, and be waited for all the same.
    const ending = { timeout: limitMs, killSignal: "SIGKILL" } as const;
    const child = spawn(program, args, { cwd: PLUGIN_ROOT, windowsHide: true, ...ending });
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
        printed.stderr += `${program} had not ended in ${(limitMs ?? 0) / 1000} seconds, and was stopped\n`;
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
  now(): number;
  pause(ms: number): Promise<unknown>;
}

function asked(root: string, ...args: string[]): string {
  const ran = runGit(root, args);
  if (!ran.ok) throw new Error(`git ${args.join(" ")}: ${ran.said}`);
  return ran.out;
}

const information = ({ run }: Machine): Promise<Ended> =>
  run("docker", ["info", "--format", "{{.OSType}} {{.NCPU}} {{.MemTotal}}"], { limitMs: ANSWER_MS });

/** Where an engine that is starting answers with an error, docker ends with 0 all the same, and names no system. */
const isAnswer = ({ status, stdout }: Ended): boolean => status === 0 && /^\w/.test(stdout);

async function waited(machine: Machine, until: number): Promise<Ended> {
  await machine.pause(LOOK_EVERY_MS);
  const info = await information(machine);
  return isAnswer(info) || machine.now() >= until ? info : waited(machine, until);
}

/** What docker says of itself, once a Docker Desktop that is here and off was started. */
async function answered(machine: Machine): Promise<Ended> {
  const { run, say, now } = machine;
  const first = await information(machine);
  // A docker with no Docker Desktop does not know the word, and fails.
  if (isAnswer(first) || (await run("docker", ["desktop", "version"], { limitMs: ANSWER_MS })).status !== 0)
    return first;
  say(
    `Docker does not answer: Docker Desktop is started now, and waited for about ${DESKTOP_MINUTES} minutes at most. ` +
      "It is left running after the tests.",
  );
  const until = now() + DESKTOP_MINUTES * 60_000;
  // How this ends decides nothing, since another session may be starting it too: what counts is that docker answers.
  const start = await run("docker", ["desktop", "start", "--detach"], { limitMs: ANSWER_MS });
  const info = await waited(machine, until);
  if (isAnswer(info)) return info;
  const why = `Docker Desktop was asked to start, and did not answer in about ${DESKTOP_MINUTES} minutes`;
  const stderr = `${why}\n${start.stderr}${info.stderr}`;
  return { ...info, stderr };
}

async function container(
  root: string,
  commit: string,
  machine: Machine,
): Promise<{ why: string } | { words: string[] }> {
  const { run } = machine;
  const info = await answered(machine);
  const [system = "", processors = "", memory = ""] = info.stdout.trim().split(" ");
  if (info.status !== 0 || system !== "linux")
    return { why: `Docker does not run here, or runs no Linux: ${info.stderr.trim() || system}` };

  const file = readFileSync(join(PLUGIN_ROOT, "dev", "linux.Dockerfile"), "utf8").replaceAll("\r\n", "\n");
  // It is built each time, in a second or two by docker's cache, and run by the number that this build gives: another
  // image may bear its name here. The file is given alone, on stdin: nothing of the repository goes in.
  const building = ["build", "--quiet", "--provenance=false", "--tag", "honsha-hub-tests", "-"];
  const built = await run("docker", building, { input: file, limitMs: BUILD_MS });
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
      commit,
    ],
  };
}

export async function runTests(root: string, machine: Machine): Promise<number> {
  const { platform, run, say } = machine;
  const told = (where: string, { status, stderr }: Ended): number => {
    say(`${stderr.trimEnd()}\n${where}: ${status === 0 ? "they passed" : `they ended with ${status}`}.`);
    return status ?? 1;
  };
  /** The reports are joined as they are: whoever reads them adds up what two runs say of a file. */
  const report = (...reports: Ended[]): void => {
    mkdirSync(dirname(join(root, REPORT)), { recursive: true });
    writeFileSync(join(root, REPORT), reports.map(({ stdout }) => stdout).join(""));
  };
  const allHere = async (where: string): Promise<number> => {
    const ended = await run(process.execPath, [...TESTS, ALL]);
    report(ended);
    return told(where, ended);
  };
  if (platform === "linux") return allHere("All the tests, on this machine");

  const uncommitted = asked(root, "status", "--porcelain");
  if (uncommitted !== "") {
    say(`What the container tests is a commit, and there are changes that are not committed:\n${uncommitted}`);
    return 1;
  }
  const commit = asked(root, "rev-parse", "HEAD");
  /** The tests that run on this machine read the folder, which another session may change while Docker is waited for. */
  const stillThere = (): boolean => {
    const last = asked(root, "rev-parse", "HEAD");
    const changes = asked(root, "status", "--porcelain");
    if (last === commit && changes === "") return true;
    const how = changes === "" ? ". Run them again." : `, with changes that are not committed:\n${changes}`;
    say(
      `The tests on this machine read its folder, which held the commit ${commit} alone, and is now at ${last}${how}`,
    );
    return false;
  };
  const made = await container(root, commit, machine);
  let why: string;
  if ("why" in made) ({ why } = made);
  else {
    if (platform === "win32" && !stillThere()) return 1;
    const [linux, windows] = await Promise.all([
      run("docker", made.words, { limitMs: (LONGEST_SECONDS + 60) * 1000 }),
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
  say(why);
  if (!stillThere()) return 1;
  say("All the tests run on this machine, which takes many times as long.");
  return allHere("All the tests, on this machine and not in Linux, since Docker did not do its part");
}

if (import.meta.main) {
  onThePathAlone();
  process.exitCode = await runTests(PLUGIN_ROOT, {
    platform: process.platform,
    run: started,
    say: (line) => console.log(line),
    now: Date.now,
    pause,
  });
}
