// What the tests of `machine apply` share: a home whose set-up is published, a folder of Claude Code, and how an apply is
// refused.

import assert from "node:assert/strict";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { committed, published, slashes, temporaryFolder } from "../../base/testing.ts";
import { machineApply } from "./apply.ts";

export const SETTINGS = `${JSON.stringify({ permissions: { deny: ["Bash(gh pr merge *)", "Bash(git push *)"] } }, null, 2)}\n`;

export const RULES = "# This machine\n\n- A rule.\n";

/**
 * A home whose set-up holds these files, in a commit that the default branch of its `origin` holds, and a folder of
 * Claude Code, which may not be there, that holds these.
 */
export function setUp(
  copies: Record<string, string>,
  held: Record<string, string> | null = {},
): { hub: string; claude: string; at: (file: string) => string } {
  const hub = committed((made) => {
    mkdirSync(join(made, "machine", "claude"), { recursive: true });
    for (const [file, text] of Object.entries(copies)) writeFileSync(join(made, "machine", "claude", file), text);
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

/** Whether an apply wrote nothing in Claude Code's folder, which was empty before it. */
const wroteNothing = (claude: string): boolean => readdirSync(claude).length === 0;

/** What an apply from a home's folder is refused with, having written nothing in Claude Code's folder. */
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

/** The refusal of an apply from a folder whose set-up is not the published one, with how it differs. */
export const notPublished = (how: string, branch = "main"): string =>
  `nothing was written: machine/claude/ in this folder is not what origin/${branch} holds now (${how}). An apply writes what ` +
  "is published: publish the change of the home, or bring the folder level with `git pull --ff-only`";
