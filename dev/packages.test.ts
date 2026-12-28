// What holds the packages that check the plugin: the age of a version, by the file of pnpm's settings, and the pnpm of the
// pipeline, by its digest. No test reaches the registry.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { objectIn, textOf } from "../base/files.ts";
import { PLUGIN_ROOT } from "../base/paths.ts";
import { temporaryFolder } from "../base/testing.ts";
import { takePnpm, wantedPnpm } from "./pnpm.ts";

const read = (path: string): string => textOf(join(PLUGIN_ROOT, path));

// The file holds these lines and no other: a setting that weakens the rule, or an exception to it, is written here too.
const SETTINGS = "minimumReleaseAge: 10080\nminimumReleaseAgeStrict: true\nminimumReleaseAgeIgnoreMissingTime: false\n";

test("pnpm refuses a version younger than seven days, with no exception, and no script changes its settings", () => {
  assert.equal(read("pnpm-workspace.yaml").replace(/^(?:# [ -~]*\n)+/, ""), SETTINGS);
  assert.deepEqual(
    readdirSync(PLUGIN_ROOT).filter((name) => name.toLowerCase().startsWith(".pnpmfile")),
    [],
  );
});

test("the pipeline holds each action to a commit, and runs no pnpm but the one that the script holds to its digest", () => {
  assert.deepEqual(readdirSync(join(PLUGIN_ROOT, ".github", "workflows")), ["check.yml"]);
  const lines = read(".github/workflows/check.yml")
    .split("\n")
    .map((line) => line.trim());
  assert.deepEqual(
    lines.flatMap((line) => /\buses: (.*)$/.exec(line)?.[1]?.replace(/@[0-9a-f]{40} # v[\d.]+$/, " at a commit") ?? []),
    ["scripts", "tests"].flatMap(() => ["actions/checkout at a commit", "actions/setup-node at a commit"]),
  );
  const from = lines.findIndex((line) => line.startsWith("- name: Take pnpm, "));
  assert.deepEqual(lines.slice(from + 1, from + 8), [
    "run: |",
    'mkdir "$RUNNER_TEMP/pnpm"',
    'node dev/pnpm.ts "$RUNNER_TEMP/pnpm/pnpm.tgz"',
    'tar --extract --gzip --file "$RUNNER_TEMP/pnpm/pnpm.tgz" --directory "$RUNNER_TEMP/pnpm" --strip-components 1 package/pnpm',
    'echo "$RUNNER_TEMP/pnpm" >> "$GITHUB_PATH"',
    "- name: Install the packages, from the lockfile as it is",
    "run: pnpm install --frozen-lockfile",
  ]);
  // All that a shell runs: a new line is written here too.
  assert.deepEqual(
    lines.flatMap((line) => /\brun: *(.*)$/.exec(line)?.[1] ?? []),
    [
      "|",
      "pnpm install --frozen-lockfile",
      "pnpm check",
      "node --test --test-shard=${{ matrix.part }}/${{ strategy.job-total }}",
      'test "$SCRIPTS" = success && test "$TESTS" = success',
    ],
  );
});

test("the lockfile holds the digest of the pnpm that package.json names", () => {
  const { packageManager } = objectIn(read("package.json"), "package.json");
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
