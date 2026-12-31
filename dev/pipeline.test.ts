// What holds the pipeline that a pull request passes before it can be merged: the host's rule on `main` asks for its job
// `check`, by that name, and the pipeline does what the profile has the machine of a developer do.

import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { objectIn, textOf } from "../base/files.ts";
import { PLUGIN_ROOT } from "../base/paths.ts";

const read = (path: string): string => textOf(join(PLUGIN_ROOT, path));

const { verify } = objectIn(read("honsha.json"), "honsha.json");

const uncommented = read(".github/workflows/check.yml").replaceAll(/^ *#.*\n/gm, "");
const [beforeJobs = "", afterJobs = ""] = uncommented.split(/^jobs:\n/m);

const linesOfJob = new Map(
  afterJobs.split(/^(?= {2}[\w-]+:$)/m).map((lines) => [/^ {2}([\w-]+):/.exec(lines)?.[1] ?? "", lines.trimEnd()]),
);

test("the pipeline runs on each pull request and on nothing else, and has the job `check` that the host asks for", () => {
  // Whole, up to the key that follows: `pull_request_target` would give a stranger's code the rights of the repository,
  // and a filter by branch or by path would leave a pull request without the check, which could then not be merged.
  assert.match(beforeJobs, /^on:\n {2}pull_request:\n\npermissions:\n {2}contents: read\n$/m);
  // A job with a name of its own is a check of that name, and not of its key's.
  assert.doesNotMatch(afterJobs, /^ {4}name:/m);
  assert.ok(linesOfJob.has("check"));
});

test("the job `check` runs however the others ended, and passes only where each of them did", () => {
  const others = [...linesOfJob.keys()].filter((name) => name !== "check");
  assert.ok(others.length > 0);
  const lines = [
    "  check:",
    `    needs: [${others.join(", ")}]`,
    "    if: always()",
    "    runs-on: ubuntu-24.04",
    "    timeout-minutes: 10",
    "    steps:",
    `      - run: ${others.map((name) => `test "$${name.toUpperCase()}" = success`).join(" && ")}`,
    "        env:",
    ...others.map((name) => `          ${name.toUpperCase()}: \${{ needs.${name}.result }}`),
  ];
  assert.equal(linesOfJob.get("check"), lines.join("\n"));
  // A job passes too where what failed in it was let go on, or was passed over by a condition.
  assert.doesNotMatch(afterJobs, /continue-on-error/);
  assert.equal([...afterJobs.matchAll(/\bif:/g)].length, 1);
});

test("each job has ten minutes at most, where the host would give it six hours", () => {
  for (const [name, lines] of linesOfJob) assert.match(lines, /^ {4}timeout-minutes: (?:[1-9]|10)$/m, name);
});

test("the pipeline does what the commands of `verify` do, the tests in parts that together are all of them", () => {
  // Another command that is added there goes in the pipeline too, and then here.
  const ofPortal = ["pnpm --dir portal check", "pnpm --dir portal test"];
  // The last one joins the reports of the coverage, which the review of the change alone reads: the pipeline leaves it out.
  assert.deepEqual(verify, ["pnpm check", "node dev/tests.ts", ...ofPortal, "node dev/coverage.ts"]);
  for (const command of ofPortal)
    assert.ok(`${linesOfJob.get("portal")}\n`.includes(`\n      - run: ${command}\n`), command);
  assert.match(linesOfJob.get("scripts") ?? "", /^ {6}- run: pnpm check$/m);
  const tests = linesOfJob.get("tests") ?? "";
  assert.match(
    tests,
    /^ {6}- run: node --test --test-shard=\$\{\{ matrix\.part \}\}\/\$\{\{ strategy\.job-total \}\} "\{base,dev,modules\}\/\*\*\/\*\.test\.ts"$/m,
  );
  // Another key would make more jobs, by whose number the files are divided, and no more parts.
  const [, listed = ""] = /^ {6}matrix:\n {8}part: \[(.+)\]\n {4}\w/m.exec(tests) ?? [];
  const parts = listed.split(", ").map(Number);
  assert.deepEqual(
    parts,
    parts.map((_, at) => at + 1),
  );
});
