// Tests of the hook that Claude Code runs before a command of the shell, by what it answers to each call.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { PLUGIN_ROOT } from "./paths.ts";

function hookOn(input: string): { status: number | null; stdout: string; stderr: string } {
  const start = join(PLUGIN_ROOT, "base", "start.mjs");
  const { status, stdout, stderr } = spawnSync(process.execPath, [start, "hook-shell"], { input, encoding: "utf8" });
  return { status, stdout, stderr };
}

const call = (command: unknown, apart?: unknown): string =>
  JSON.stringify({ tool_name: "Bash", tool_input: { command, run_in_background: apart } });

const PASSED = { status: 0, stdout: "", stderr: "" };

test("a command that has to be waited for is refused in the background, wherever the line holds its words", () => {
  for (const command of [
    "honsha-hub due",
    "cd shop && honsha-hub  due --vulnerabilities | tail -n 5",
    'cd "/a/shop" && timeout 600 honsha-hub due > "list.txt"',
    'honsha-hub "due"',
    "honsha-hub 'due'",
    "honsha-hub \\\n  due",
    "honsha-hub `\n  due",
    "bash <<'EOF'\nhonsha-hub due\nEOF",
    "node base/start.mjs due",
    'bash -lc "honsha-hub due"',
    'echo "$(honsha-hub due)" > list.txt',
    String.raw`& "C:\First Last\honsha-hub\bin\honsha-hub.ps1" due`,
    '"/usr/bin/node" "/plugins/honsha-hub/base/start.mjs" due',
    // A text alone, which nothing tells from the ones above.
    'git commit -m "fix: honsha-hub due says it once"',
  ]) {
    const { status, stdout, stderr } = hookOn(call(command, true));
    assert.deepEqual([status, stderr], [0, ""], command);
    const { hookEventName, permissionDecision, permissionDecisionReason } = JSON.parse(stdout).hookSpecificOutput;
    assert.deepEqual([hookEventName, permissionDecision], ["PreToolUse", "deny"], command);
    assert.match(
      permissionDecisionReason,
      /^no command that holds `honsha-hub due` is run in the background: .+ where you wait for it\.$/,
    );
  }
});

test("the same command where the session waits for it passes, and so does any other in the background", () => {
  for (const input of [
    call("honsha-hub due"),
    call("honsha-hub due", false),
    call("honsha-hub status", true),
    call("honsha-hub due-again", true),
    call("honsha-hub backlog add shop 'what is due'", true),
    call(undefined, true),
  ]) {
    assert.deepEqual(hookOn(input), PASSED, input);
  }
});

test("an input that cannot be read refuses nothing, and is said", () => {
  const { status, stdout, stderr } = hookOn("{");
  assert.deepEqual([status, stdout], [1, ""]);
  assert.match(stderr, /^honsha-hub: the input is not JSON: /);
});

test("Claude Code starts the hook before every command of each shell, with no `if`, which would not see all that a command holds", () => {
  const { hooks } = JSON.parse(readFileSync(join(PLUGIN_ROOT, "hooks", "hooks.json"), "utf8"));
  assert.deepEqual(hooks.PreToolUse, [
    {
      matcher: "Bash|PowerShell",
      hooks: [
        {
          type: "command",
          command: "node",
          args: ["${CLAUDE_PLUGIN_ROOT}/base/start.mjs", "hook-shell"],
          timeout: 15,
        },
      ],
    },
  ]);
});
