// What the tests of `machine apply` share: a home whose set-up is published, a folder of Claude Code, and how an apply is
// made, in its two steps, and refused.

import assert from "node:assert/strict";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Log } from "../../base/printing.ts";
import { committed, published, quiet, said, slashes, temporaryFolder } from "../../base/testing.ts";
import { machineApply } from "./apply.ts";

export const SETTINGS = `${JSON.stringify({ permissions: { deny: ["Bash(gh pr merge *)", "Bash(git push *)"] } }, null, 2)}\n`;

export const RULES = "# This machine\n\n- A rule.\n";

/**
 * A home whose published set-up holds `copies`, and a folder of Claude Code that holds `held`, or that is not there
 * where it is null.
 */
export function setUp(
  copies: Record<string, string>,
  held: Record<string, string> | null = {},
): { hub: string; claude: string; at: (file: string) => string } {
  const hub = committed((made) => {
    mkdirSync(join(made, "machine", "claude"), { recursive: true });
    for (const [file, text] of Object.entries(copies)) {
      const copy = join(made, "machine", "claude", file);
      mkdirSync(dirname(copy), { recursive: true });
      writeFileSync(copy, text);
    }
  });
  published(hub);
  const claude = join(temporaryFolder(), ".claude");
  if (held !== null) {
    mkdirSync(claude);
    for (const [file, text] of Object.entries(held)) writeFileSync(join(claude, file), text);
  }
  return { hub, claude, at: (file) => slashes(join(claude, file)) };
}

export const OUTSIDE = {};

/** What the first step says, and the sign that its last line ends with: undefined where there is nothing to write. */
export function shown(hub: string, claude: string): { lines: string[]; sign: string | undefined } {
  const lines = said((log) => machineApply(hub, claude, OUTSIDE, log)).split("\n");
  return { lines, sign: / machine apply ([0-9a-f]{64})$/.exec(lines.at(-1) ?? "")?.[1] };
}

/** Both steps, as a person who says yes to what they saw: `log` is given what the second one says. */
export function apply(hub: string, claude: string, log: Log = quiet): void {
  const { sign } = shown(hub, claude);
  assert.ok(sign !== undefined, "the first step gave no line that writes");
  machineApply(hub, claude, OUTSIDE, log, sign);
}

/** Claude Code's folder has to be empty before the apply. */
const wroteNothing = (claude: string): boolean => readdirSync(claude).length === 0;

export function refusal(hub: string, claude: string): string {
  let message = "";
  assert.throws(
    () => machineApply(hub, claude, OUTSIDE, () => {}),
    (error: Error) => {
      ({ message } = error);
      return true;
    },
  );
  assert.ok(wroteNothing(claude), "an apply that was refused wrote a file");
  return message;
}

export const notPublished = (how: string, branch = "main"): string =>
  `nothing was written: machine/claude/ in this folder is not what origin/${branch} holds now (${how}). An apply writes what ` +
  "is published: publish the change of the home, or bring the folder level with `git pull --ff-only`";
