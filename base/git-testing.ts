// What the tests of git share: what it prints.

import assert from "node:assert/strict";
import { runGit } from "./git.ts";

/** What git prints in a folder, where it runs well. */
export function printed(folder: string, args: string[]): string {
  const ran = runGit(folder, args);
  assert.ok(ran.ok, ran.ok ? "" : ran.said);
  return ran.out;
}
