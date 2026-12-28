// Tests of what the skill `due` takes away from the session that reads the list, which quotes what others wrote.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { PLUGIN_ROOT } from "../../base/paths.ts";

const skill = readFileSync(join(PLUGIN_ROOT, "modules/due/skills/due/SKILL.md"), "utf8").replaceAll("\r\n", "\n");
const [, frontmatter = ""] = /^---\n(.*?)\n---\n/s.exec(skill) ?? [];
const denied = /^disallowed-tools: (.+)$/m.exec(frontmatter)?.[1]?.split(" ") ?? [];

const WRITE = ["Edit", "Write", "NotebookEdit"];
const START = [
  "Agent",
  "Workflow",
  "Skill",
  "Monitor",
  "SendMessage",
  "CronCreate",
  "RemoteTrigger",
  "ScheduleWakeup",
  "EnterWorktree",
];
/** The page of the list names weak points: it is for the machine that it was made on alone. */
const SEND_A_FILE = ["SendUserFile"];
const REACH_A_PAGE = ["Artifact*", "Web*"];
/** Claude Code's own tools for what a connector holds, as `ReadMcpResourceTool`, and those that each connector gives. */
const REACH_A_CONNECTOR = ["*Mcp*", "mcp__*"];

/**
 * Claude Code takes a pattern as the name of a tool since 2.1.166, and corrected `mcp__*` in a list of denied tools in
 * 2.1.178. An earlier version passes over it without a word, so the README asks for none before the later of the two.
 */
const TAKES_PATTERNS_SINCE = "2.1.178";

test("the README asks for a version of Claude Code in which the patterns of the list hold", () => {
  const readme = readFileSync(join(PLUGIN_ROOT, "README.md"), "utf8").replaceAll(/\s+/g, " ");
  const asked =
    /\[Claude Code\]\(https:\/\/claude\.com\/claude-code\) \*\*([\d.]+) or later\*\*/.exec(readme)?.[1] ?? "";
  assert.ok(asked.localeCompare(TAKES_PATTERNS_SINCE, "en", { numeric: true }) >= 0, `the README asks for "${asked}"`);
});

test("the skill has the command waited for in words too, since the hook that refuses it in the background sees what is typed alone", () => {
  const words = skill.replaceAll(/\s+/g, " ");
  assert.ok(words.includes("Run it where you wait for it, and never in the background"));
  assert.ok(words.includes("Where it outlasts its wait and goes on there by itself, stop it before you end your turn"));
});

test("the session that reads the list has no tool to write, to start something, to send a file, or to reach a page or a connector, and keeps the shells", () => {
  assert.deepEqual(denied, [...WRITE, ...START, ...SEND_A_FILE, ...REACH_A_PAGE, ...REACH_A_CONNECTOR]);
});
