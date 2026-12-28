// Tests of what the files `links-<number>.test.ts` stand on: that a look through a link is seen, and that together they take
// every path. What a link of Windows is, the `*.windows.test.ts` of the modules hold.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs, { existsSync, lstatSync, readdirSync, readFileSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { temporaryFolder } from "../base/testing.ts";
import { filesOfPaths, keptPaths, pathsOf, watched } from "./links-testing.ts";

test("the files divide the paths and leave none out, and each does the same with its own", () => {
  assert.deepEqual(filesOfPaths.flatMap(pathsOf).toSorted(), keptPaths.toSorted());
  const texts = filesOfPaths.map((name) => readFileSync(join(import.meta.dirname, name), "utf8"));
  assert.equal(new Set(texts).size, 1);
});

const node = (args: string[], cwd?: string): unknown => spawnSync(process.execPath, ["--version", ...args], { cwd });

test("each way of looking through a link is seen here, and a look at the link itself is not", (context) => {
  const folder = temporaryFolder();
  const [link, further] = [join(folder, "a-link"), join(folder, "a-link", "a-file")];
  symlinkSync(temporaryFolder(), link, "junction");
  const seen = (run: () => unknown): string[] => watched(context, link, run).through;

  assert.deepEqual(
    watched(context, link, () => existsSync(link)),
    { gave: true, through: [`existsSync ${link}`] },
  );
  assert.deepEqual(
    seen(() => existsSync(further)),
    [`existsSync ${further}`],
  );
  assert.deepEqual(
    seen(() => fs.realpathSync.native(link)),
    [`native ${link}`],
  );
  assert.deepEqual(
    seen(() => readdirSync(folder, { recursive: true })),
    [`readdirSync ${folder}`],
  );
  assert.deepEqual(
    seen(() => node([], link)),
    [`spawnSync ${link}`],
  );
  assert.deepEqual(
    seen(() => node([further])),
    [`spawnSync ${further}`],
  );
  assert.deepEqual(
    seen(() => node([join("a-link", "a-file")], folder)),
    [`spawnSync ${further}`],
  );
  assert.deepEqual(
    seen(() => [lstatSync(link), readdirSync(folder), existsSync(`${link}-of-another-name`), node(["a-word"], folder)]),
    [],
  );
});
