// What holds together the profile and the pipeline that a commit passes before `main` moves to it: `honsha publish` waits
// on a branch `publish/…` for the checks that the profile names, by the names that the host gives to the pipeline's jobs,
// and the pipeline does there what the profile has the machine of a developer do.

import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { objectIn, textOf } from "../base/files.ts";
import { PLUGIN_ROOT } from "../base/paths.ts";

const read = (path: string): string => textOf(join(PLUGIN_ROOT, path));

const { verify, publishChecks } = objectIn(read("honsha.json"), "honsha.json");

const uncommented = read(".github/workflows/check.yml").replaceAll(/^ *#.*\n/gm, "");
const [beforeJobs = "", afterJobs = ""] = uncommented.split(/^jobs:\n/m);

const linesOfJob = new Map(
  afterJobs.split(/^(?= {2}[\w-]+:$)/m).map((lines) => [/^ {2}([\w-]+):/.exec(lines)?.[1] ?? "", lines.trimEnd()]),
);

test("a publication waits for a job of the pipeline, which runs on the branch that the commit waits on alone", () => {
  assert.match(beforeJobs, /^on:\n {2}push:\n {4}branches: \["publish\/\*\*"\]\n\n/m);
  // A job with a name of its own is a check of that name, and not of its key's.
  assert.doesNotMatch(afterJobs, /^ {4}name:/m);
  // Not all of them: a job that is to go leaves the profile first, and the pipeline once that is published.
  assert.ok(Array.isArray(publishChecks) && publishChecks.includes("check"));
  for (const check of publishChecks) assert.ok(linesOfJob.has(String(check)), String(check));
});

test("the job `check` runs however the others ended, and passes only where each of them did", () => {
  const others = [...linesOfJob.keys()].filter((name) => name !== "check");
  assert.ok(others.length > 0);
  const lines = [
    "  check:",
    `    needs: [${others.join(", ")}]`,
    "    if: always()",
    "    runs-on: ubuntu-24.04",
    "    timeout-minutes: 4",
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

test("each job has four minutes at most, since `honsha publish` gives up on a `check` that waits for five", () => {
  for (const [name, lines] of linesOfJob) assert.match(lines, /^ {4}timeout-minutes: [1-4]$/m, name);
});

test("the pipeline does what the commands of `verify` do, the tests in parts that together are all of them", () => {
  // A command that is added there goes in the pipeline too, and then here.
  assert.deepEqual(verify, ["pnpm check", "node dev/tests.ts"]);
  assert.match(linesOfJob.get("scripts") ?? "", /^ {6}- run: pnpm check$/m);
  const tests = linesOfJob.get("tests") ?? "";
  assert.match(
    tests,
    /^ {6}- run: node --test --test-shard=\$\{\{ matrix\.part \}\}\/\$\{\{ strategy\.job-total \}\}$/m,
  );
  // Another key would make more jobs, by whose number the files are divided, and no more parts.
  const [, listed = ""] = /^ {6}matrix:\n {8}part: \[(.+)\]\n {4}\w/m.exec(tests) ?? [];
  const parts = listed.split(", ").map(Number);
  assert.deepEqual(
    parts,
    parts.map((_, at) => at + 1),
  );
});
