// What the tests of git share: what it prints, and one that is older than the one that is there.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { TestContext } from "node:test";
import { runGit } from "./git.ts";
import { temporaryFolder } from "./testing.ts";

export function printed(folder: string, args: string[]): string {
  const ran = runGit(folder, args);
  assert.ok(ran.ok, ran.ok ? "" : ran.said);
  return ran.out;
}

/** Puts on the PATH, until the test ends, a git that cannot be told to ask no remote. It is a script, which Windows does not start as `git`. */
export function gitBefore245(context: TestContext): void {
  const real = execFileSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).trim();
  const bin = temporaryFolder();
  const script = `#!/bin/sh\nfor each; do [ "$each" = --no-lazy-fetch ] && exit 129; done\nexec "${real}" "$@"\n`;
  writeFileSync(join(bin, "git"), script, { mode: 0o755 });
  const before = process.env.PATH;
  context.after(() => {
    process.env.PATH = before;
  });
  process.env.PATH = `${bin}:${before}`;
}
