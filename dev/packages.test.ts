// What holds the packages that check the plugin: the age of a version, by the file of pnpm's settings, and the pnpm of the
// pipeline, by its digest. No test reaches the registry.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { objectIn, textOf } from "../base/files.ts";
import { PLUGIN_ROOT } from "../base/paths.ts";
import { temporaryFolder } from "../base/testing.ts";
import { takePnpm, wantedPnpm } from "./pnpm.ts";

const read = (path: string): string => textOf(join(PLUGIN_ROOT, path));

// The file holds these lines and, below them, exceptions of the form of `EXCEPTIONS` alone: a setting that weakens the rule is written
// here too.
const SETTINGS = "minimumReleaseAge: 10080\nminimumReleaseAgeStrict: true\nminimumReleaseAgeIgnoreMissingTime: false\n";

/** Each is one exact version that corrects a known vulnerability, below a line that names it and the day on which the exception goes. */
const EXCEPTIONS =
  /^# [ -~]*\nminimumReleaseAgeExclude:\n(?: {2}# GHSA(?:-[0-9a-z]{4}){3}\b[ -~]*; until 20\d\d-\d\d-\d\d\.\n {2}- (?:[a-z][\w.-]*|"@[a-z][\w.-]*\/[a-z][\w.-]*)@\d+\.\d+\.\d+"?\n)+$/;

/** What is left of the settings, without what opens the file and the exceptions that may be there. */
const settingsOf = (text: string): string => {
  const settings = text.replace(/^(?:# [ -~]*\n)+/, "");
  const below = settings.slice(SETTINGS.length);
  return EXCEPTIONS.test(below) ? settings.slice(0, SETTINGS.length) : settings;
};

test("pnpm refuses a version younger than seven days, and no script changes its settings", () => {
  assert.equal(settingsOf(read("pnpm-workspace.yaml")), SETTINGS);
  assert.deepEqual(
    readdirSync(PLUGIN_ROOT).filter((name) => name.toLowerCase().startsWith(".pnpmfile")),
    [],
  );
});

test("an exception is of one exact version, with the vulnerability that it corrects and the day on which it goes", () => {
  const why = "  # GHSA-69rp-mmxg-f33g; until 2027-01-01.\n";
  const file = (...lines: string[]): string =>
    `# Why.\n${SETTINGS}# Why.\nminimumReleaseAgeExclude:\n${lines.join("")}`;
  const one = `${why}  - minimatch@11.0.25\n`;
  assert.equal(settingsOf(file(one)), SETTINGS);
  assert.equal(settingsOf(file(one, `${why}  - "@a-scope/a-name@1.1.13"\n`)), SETTINGS);
  for (const wrong of [
    "  - minimatch@11.0.25\n",
    "  # It is wanted sooner; until 2027-01-01.\n  - minimatch@11.0.25\n",
    "  # GHSA-69rp-mmxg-f33g.\n  - minimatch@11.0.25\n",
    `${why}  - minimatch\n`,
    `${why}  - minimatch@^11.0.25\n`,
    `${why}  - minimatch@11.0.25 || 11.0.26\n`,
    `${why}  - "@a-scope/*"\n`,
    `${one}  - eslint@10.17.0\n`,
    `${one}minimumReleaseAgeStrict: false\n`,
    "",
  ])
    assert.notEqual(settingsOf(file(wrong)), SETTINGS, wrong);
});

test("the app of the portal has the same rule, and its script changes no setting of it", async () => {
  assert.equal(settingsOf(read("portal/pnpm-workspace.yaml")), SETTINGS);
  const { hooks } = await import(pathToFileURL(join(PLUGIN_ROOT, "portal", ".pnpmfile.mjs")).href);
  assert.deepEqual(Object.keys(hooks), ["updateConfig"]);
  const given = { minimumReleaseAge: 10080, minimumReleaseAgeStrict: true, overrides: { one: "^1.0.0" } };
  assert.deepEqual(hooks.updateConfig(given), {
    ...given,
    virtualStoreDirMaxLength: 60,
    overrides: { one: "^1.0.0", "postcss-selector-parser@<6.1.6": "^6.1.6" },
  });
});

test("the pipeline holds each action to a commit, and runs no pnpm but the one that the script holds to its digest", () => {
  assert.deepEqual(readdirSync(join(PLUGIN_ROOT, ".github", "workflows")), ["check.yml"]);
  // Without the conditions, which `pipeline.test.ts` holds.
  const lines = read(".github/workflows/check.yml")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => !line.startsWith("if: "));
  assert.deepEqual(
    lines.flatMap((line) => /\buses: (.*)$/.exec(line)?.[1]?.replace(/@[0-9a-f]{40} # v[\d.]+$/, " at a commit") ?? []),
    ["scripts", "portal", "tests"].flatMap(() => ["actions/checkout at a commit", "actions/setup-node at a commit"]),
  );
  const taking = lines.flatMap((line, at) => (line.startsWith("- name: Take pnpm, ") ? [at] : []));
  assert.deepEqual(
    taking.map((from) => lines.slice(from + 1, from + 8)),
    ["pnpm install", "pnpm --dir portal install"].map((install) => [
      "run: |",
      'mkdir "$RUNNER_TEMP/pnpm"',
      'node dev/pnpm.ts "$RUNNER_TEMP/pnpm/pnpm.tgz"',
      'tar --extract --gzip --file "$RUNNER_TEMP/pnpm/pnpm.tgz" --directory "$RUNNER_TEMP/pnpm" --strip-components 1 package/pnpm',
      'echo "$RUNNER_TEMP/pnpm" >> "$GITHUB_PATH"',
      "- name: Install the packages, from the lockfile as it is",
      `run: ${install} --frozen-lockfile`,
    ]),
  );
  // All that a shell runs: a new line is written here too.
  assert.deepEqual(
    lines.flatMap((line) => /\brun: *(.*)$/.exec(line)?.[1] ?? []),
    [
      "|",
      "pnpm install --frozen-lockfile",
      "pnpm check",
      `git diff --quiet HEAD^1 HEAD -- portal .github/workflows/check.yml || echo "changed=true" >> "$GITHUB_OUTPUT"`,
      "|",
      "pnpm --dir portal install --frozen-lockfile",
      "pnpm --dir portal run browser --with-deps ${{ matrix.browser }}",
      "pnpm --dir portal check",
      "pnpm --dir portal test:parts",
      "pnpm --dir portal test:app --project=${{ matrix.browser }}",
      'node --test --test-shard=${{ matrix.part }}/${{ strategy.job-total }} "{base,dev,modules}/**/*.test.ts"',
      'test "$SCRIPTS" = success && test "$PORTAL" = success && test "$TESTS" = success',
    ],
  );
});

test("the lockfile holds the digest of the pnpm that package.json names, as the app of the portal does", () => {
  const { packageManager } = objectIn(read("package.json"), "package.json");
  assert.equal(objectIn(read("portal/package.json"), "portal/package.json").packageManager, packageManager);
  const { address, digest } = wantedPnpm(packageManager, read("pnpm-lock.yaml"));
  assert.match(address, /^https:\/\/registry\.npmjs\.org\/@pnpm\/exe\.linux-x64\/-\/exe\.linux-x64-[\d.]+\.tgz$/);
  assert.match(digest, /^sha512-/);
});

test("a pnpm of no exact version, or that the lockfile holds no digest of, is not looked for", () => {
  const lockfile = read("pnpm-lock.yaml");
  for (const named of [undefined, "npm@12.0.0", "pnpm@latest", "pnpm@^12.0.0", "pnpm@12.0.0/../x"]) {
    assert.throws(() => wantedPnpm(named, lockfile), /names no exact version of pnpm/);
  }
  assert.throws(() => wantedPnpm("pnpm@0.0.1", lockfile), /holds no digest of @pnpm\/exe\.linux-x64@0\.0\.1/);
});

test("the package is written where its bytes have the digest, and nothing is written where they have another", async () => {
  const bytes = "a package";
  const address = "https://registry.example/pnpm.tgz";
  const digest = `sha512-${createHash("sha512").update(bytes).digest("base64")}`;
  const file = join(temporaryFolder(), "pnpm.tgz");
  const answers = (body: string, status = 200) => {
    return (asked: string): Promise<Response> => {
      assert.equal(asked, address);
      return Promise.resolve(new Response(body, { status }));
    };
  };
  await assert.rejects(takePnpm(file, { address, digest }, answers("another")), /has the digest sha512-/);
  await assert.rejects(takePnpm(file, { address, digest }, answers(bytes, 503)), /answered 503/);
  assert.equal(existsSync(file), false);
  await takePnpm(file, { address, digest }, answers(bytes));
  assert.equal(readFileSync(file, "utf8"), bytes);
});
