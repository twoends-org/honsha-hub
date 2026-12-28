// The PreToolUse hook of the shells: it refuses in the background a command that holds one of the plugin's that has to be
// waited for, and says why to the session. Of any other it says nothing.

import { readFileSync } from "node:fs";
import { objectIn, objectOf } from "./files.ts";
import type { Command } from "./module.ts";
import { failed } from "./printing.ts";
import { waitedFor } from "./registry.ts";

/** Blanks, quotes, and the sign by which a shell takes the next line for a part of this one. */
const BETWEEN = String.raw`[\s"'\\\x60]+`;

/**
 * Wherever the command holds the words, by either of the names that start the plugin: that of its launchers, or the
 * script that these start. A text that only names them, as the message of a commit, is refused too: what a shell runs of a
 * text in quotes no expression tells, and to run it again where the session waits costs little.
 */
const holds = (typed: string, { name }: Command): boolean =>
  new RegExp(
    String.raw`(?:honsha-hub(?:\.ps1)?|base[\\/]start\.mjs)${BETWEEN}${name.replace(" ", BETWEEN)}(?![\w-])`,
  ).test(typed);

function refusalOf(typed: string): string | undefined {
  const found = waitedFor().find((command) => holds(typed, command));
  return (
    found &&
    `no command that holds \`honsha-hub ${found.name}\` is run in the background: ${found.waited}. Run it again where you wait for it.`
  );
}

try {
  const { tool_input: given } = objectIn(readFileSync(0, "utf8"), "the input");
  const { command, run_in_background: apart } = objectOf(given);
  const refusal = apart === true && typeof command === "string" ? refusalOf(command) : undefined;
  if (refusal !== undefined) {
    const said = { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: refusal };
    process.stdout.write(JSON.stringify({ hookSpecificOutput: said }));
  }
} catch (error) {
  // Claude Code shows it to the person, and the command runs all the same.
  console.error(failed(error));
  process.exitCode = 1;
}
