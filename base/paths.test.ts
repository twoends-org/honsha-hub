// Tests of the line that a person types in a terminal of their own, and of where Claude Code's folder is.

import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { claudeFolder } from "./paths.ts";
import { temporaryFolder } from "./testing.ts";

test("Claude Code's folder is the one that CLAUDE_CONFIG_DIR names, else .claude in the user's home directory", () => {
  const home = temporaryFolder();
  const other = temporaryFolder();
  assert.equal(claudeFolder({}, home), join(home, ".claude"));
  assert.equal(claudeFolder({ CLAUDE_CONFIG_DIR: "" }, home), join(home, ".claude"));
  assert.equal(claudeFolder({ CLAUDE_CONFIG_DIR: other }, home), other);
});
