// What holds the pipeline that a pull request passes before it can be merged: the host's rule on `main` asks for its job
// `check`, by that name, and the pipeline does what the profile has the machine of a developer do.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { objectIn, textOf } from "../base/files.ts";
import { PLUGIN_ROOT } from "../base/paths.ts";
import { git, repository, temporaryFolder } from "../base/testing.ts";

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
  const conditions = [...linesOfJob].flatMap(([name, job]) => [...job.matchAll(/\bif:/g)].map(() => name));
  assert.deepEqual(new Set(conditions), new Set(["portal", "check"]));
  assert.equal(conditions.filter((name) => name === "check").length, 1);
});

test("each machine of the portal's app does all that is its own, or nothing where the change touches neither the app nor the pipeline", () => {
  const [head = "", looks = "", ...steps] = (linesOfJob.get("portal") ?? "").split(/^(?= {6}- )/m).slice(1);
  // The commit before, to which git compares: with the change alone git fails, and the app would be tested each time.
  assert.match(
    head,
    /^ {6}- uses: actions\/checkout@.*\n {8}with:\n {10}fetch-depth: 2\n {10}persist-credentials: false\n$/,
  );
  assert.match(
    looks,
    /^ {6}- name: .*\n {8}id: app\n {8}run: git diff --quiet .* \|\| echo "changed=true" >> "\$GITHUB_OUTPUT"\n$/,
  );
  const isChanged = "steps.app.outputs.changed == 'true'";
  const besides = new Map([
    ["pnpm --dir portal run browser --with-deps ${{ matrix.browser }}", " && matrix.browser != 'edge'"],
    ["pnpm --dir portal check", " && matrix.browser == 'edge'"],
    ["pnpm --dir portal test:parts", " && matrix.browser == 'edge'"],
  ]);
  for (const step of steps) {
    const does = /\brun: (.*)$/m.exec(step)?.[1] ?? "";
    assert.deepEqual(step.match(/\bif:.*$/gm), [`if: ${isChanged}${besides.get(does) ?? ""}`], step);
    besides.delete(does);
  }
  assert.deepEqual([...besides.keys()], []);
});

/** The names of the projects of Playwright, in the form that Prettier gives the file: its packages are not here to run it. */
const browsersOf = (config: string): string[] => {
  const [, projects = ""] = /^ {2}projects: \[\n(.*?)^ {2}\],$/ms.exec(config) ?? [];
  const names = [...projects.matchAll(/\bname: "([^"]+)"/g)].map(([, name = ""]) => name);
  // Each entry begins a line, as one that is kept under a name or taken in from elsewhere does.
  const entries = projects.match(/^ {4}(?!\}|\/\/)\S/gm) ?? [];
  assert.equal(names.length, entries.length, "a browser whose name is not written in its entry");
  return names;
};

const configOf = (...entries: string[]): string => ["  projects: [", ...entries, "  ],", ""].join("\n");

test("a browser of the portal's tests is known by its name however its entry is written, and one with no name stops the test", () => {
  const edge = '    { name: "edge", use: { channel: "msedge" } },';
  const long = ["    {", '      name: "Mobile Safari",', "      use: {},", "    },"].join("\n");
  const phone = '    { name: "mobile-safari" },';
  assert.deepEqual(browsersOf(configOf(edge, "    // A phone.", long, phone)), [
    "edge",
    "Mobile Safari",
    "mobile-safari",
  ]);
  for (const other of ["    phone,", "    ...phones,", "    { name: phone },"]) {
    assert.throws(() => browsersOf(configOf(edge, other)), /whose name is not written/, other);
  }
});

test("the portal's app is tested in each browser that its tests name, each on a machine of its own, whatever becomes of the others", () => {
  const named = browsersOf(read("portal/playwright.config.ts"));
  assert.ok(named.includes("edge"));
  const lines = [
    "  portal:",
    "    strategy:",
    "      fail-fast: false",
    "      matrix:",
    `        browser: [${named.join(", ")}]`,
    "    runs-on: ubuntu-24.04",
  ];
  assert.equal(linesOfJob.get("portal")?.split("\n").slice(0, lines.length).join("\n"), lines.join("\n"));
});

test("git says that the app is to be tested where the change touches it or the pipeline, and where it cannot tell", () => {
  const looks = /run: git (diff --quiet .*) \|\| /.exec(linesOfJob.get("portal") ?? "")?.[1] ?? "";
  const folder = temporaryFolder();
  const isPassedOver = (): boolean => {
    const { error, status } = spawnSync("git", looks.split(" "), { cwd: folder, windowsHide: true });
    assert.equal(error, undefined);
    return status === 0;
  };
  const change = (...path: string[]): void => {
    mkdirSync(join(folder, ...path.slice(0, -1)), { recursive: true });
    writeFileSync(join(folder, ...path), "changed\n");
    git(folder, "add", ".");
    git(folder, "commit", "--quiet", "--message", "a change");
  };
  repository(folder);
  change("first");
  for (const [passedOver, ...path] of [
    [true, "modules", "portal", "portal.ts"],
    [true, "docs", "portal"],
    [false, "portal", "src", "app.css"],
    [false, ".github", "workflows", "check.yml"],
  ] as const) {
    change(...path);
    assert.equal(isPassedOver(), passedOver, path.join("/"));
  }
  // With no commit before, as where the checkout took the last one alone.
  git(folder, "checkout", "--quiet", "--orphan", "alone");
  git(folder, "commit", "--quiet", "--message", "alone");
  assert.equal(isPassedOver(), false);
});

test("each job has ten minutes at most, where the host would give it six hours", () => {
  for (const [name, lines] of linesOfJob) assert.match(lines, /^ {4}timeout-minutes: (?:[1-9]|10)$/m, name);
});

test("the pipeline does what the commands of `verify` do, the tests in parts that together are all of them", () => {
  // Another command that is added there goes in the pipeline too, and then here.
  const ofPortal = ["pnpm --dir portal check", "pnpm --dir portal test"];
  const { scripts } = objectIn(read("portal/package.json"), "portal/package.json");
  assert.ok(typeof scripts === "object" && scripts !== null && "test" in scripts);
  assert.equal(scripts.test, "pnpm test:parts && pnpm test:app");
  // The last one joins the reports of the coverage, which the review of the change alone reads: the pipeline leaves it out.
  assert.deepEqual(verify, ["pnpm check", "node dev/tests.ts", ...ofPortal, "node dev/coverage.ts"]);
  for (const command of ["check", "test:parts", "test:app --project=${{ matrix.browser }}"]) {
    assert.ok(linesOfJob.get("portal")?.includes(`\n      - run: pnpm --dir portal ${command}\n`), command);
  }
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
