// The runs against the scheduled tasks of a machine: folders of the tests' own, and never the person's.

import assert from "node:assert/strict";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { lackingOnMachine } from "../../base/registry.ts";
import { hubOf, temporaryFolder } from "../../base/testing.ts";
import { missingRuns, tasksIn } from "./runs.ts";

const DAILY = { words: "/honsha-hub:due vulnerabilities", what: "the new ones, each day" };
const WEEKLY = { words: "/honsha-hub:due", what: "the whole list, each Monday" };
const RUNS = [WEEKLY, DAILY];

/** Claude Code's folder of a machine whose scheduled tasks say these words, each under a name of its own. */
function machineOf(...texts: string[]): string {
  const claude = temporaryFolder();
  texts.forEach((text, index) => {
    const task = join(claude, "scheduled-tasks", `task-${index}`);
    mkdirSync(task, { recursive: true });
    writeFileSync(join(task, "SKILL.md"), `---\nname: task-${index}\ndescription: A task.\n---\n\n${text}\n`);
  });
  return claude;
}

const missing = (claude: string): string[] => missingRuns(RUNS, () => tasksIn(claude));

const lineOf = (which: string): string =>
  `missing  no scheduled task of the Claude desktop app on this machine names ${which}: the person asks a session of ` +
  "the app for it with `/honsha-hub:start`; who does not want it, or has it in another way, adds " +
  '"schedule" to `modulesOff` of honsha-hub.json, and this is said no more';
const WEEKLY_LINE = lineOf("`/honsha-hub:due` (the whole list, each Monday)");
const DAILY_LINE = lineOf("`/honsha-hub:due vulnerabilities` (the new ones, each day)");
const BOTH = lineOf(
  "`/honsha-hub:due` (the whole list, each Monday) or `/honsha-hub:due vulnerabilities` (the new ones, each day)",
);

test("a machine with no scheduled task, or with others alone, lacks both runs, and one line says it", () => {
  assert.deepEqual(missing(temporaryFolder()), [BOTH]);
  assert.deepEqual(missing(join(temporaryFolder(), "gone")), [BOTH]);
  assert.deepEqual(missing(machineOf("Read the news.", "/honsha-hub:due-soon", "honsha-hub:dispatch")), [BOTH]);
});

test("a run is found by its words, whatever the task is called, and the longer words are not the shorter", () => {
  assert.deepEqual(missing(machineOf("/honsha-hub:due", "/honsha-hub:due vulnerabilities")), []);
  assert.deepEqual(missing(machineOf("Run `/honsha-hub:due`, in Italian.")), [DAILY_LINE]);
  assert.deepEqual(missing(machineOf("/honsha-hub:due  vulnerabilities")), [WEEKLY_LINE]);
  // The words after the end of a line are another sentence's.
  assert.deepEqual(missing(machineOf("/honsha-hub:due\n\nvulnerabilities first")), [DAILY_LINE]);
  assert.deepEqual(missing(machineOf("/honsha-hub:due, then /honsha-hub:due vulnerabilities.")), []);
});

test("what is no task is passed over, and what cannot be read is said as not known", () => {
  const claude = machineOf("/honsha-hub:due");
  const tasks = join(claude, "scheduled-tasks");
  writeFileSync(join(tasks, "a-file"), "/honsha-hub:due vulnerabilities");
  mkdirSync(join(tasks, "empty"));
  mkdirSync(join(tasks, "odd", "SKILL.md"), { recursive: true });
  assert.deepEqual(missing(claude), [DAILY_LINE]);
  // What is there and is no folder that can be read: a file, and a path that no system takes.
  const odd = temporaryFolder();
  writeFileSync(join(odd, "scheduled-tasks"), "");
  assert.match(missing(odd).join("\n"), /^unknown {2}whether a scheduled task names the runs of honsha-hub: ENOTDIR/);
  assert.match(missing("\0").join("\n"), /^unknown {2}whether /);
  const [line = "", ...more] = missingRuns(RUNS, () => {
    throw new Error("EACCES: permission denied");
  });
  assert.deepEqual(more, []);
  assert.match(
    line,
    /^unknown  whether a scheduled task names the runs of honsha-hub: EACCES: permission denied; who does not want it, or has it in another way, adds "schedule" to `modulesOff` of honsha-hub\.json, and this is said no more$/,
  );
});

test("a home is told of the runs of the modules that are on, and of none with the module off; nothing is written", () => {
  const [line = "", ...more] = lackingOnMachine(hubOf([]));
  assert.deepEqual(more, []);
  assert.match(line, /^missing .+`\/honsha-hub:due vulnerabilities` \(.+\) or `\/honsha-hub:due` \(/);
  assert.deepEqual(lackingOnMachine(hubOf([], { modulesOff: ["schedule"] })), []);
  assert.deepEqual(lackingOnMachine(hubOf([], { modulesOff: ["due"] })), []);
  assert.deepEqual(readdirSync(process.env.CLAUDE_CONFIG_DIR ?? ""), []);
});

test("the tasks are those of Claude Code's folder on this machine, as every session there has it", () => {
  const before = process.env.CLAUDE_CONFIG_DIR;
  const hub = hubOf([]);
  try {
    process.env.CLAUDE_CONFIG_DIR = machineOf("/honsha-hub:due", "/honsha-hub:due vulnerabilities");
    assert.deepEqual(lackingOnMachine(hub), []);
    process.env.CLAUDE_CONFIG_DIR = machineOf("/honsha-hub:due vulnerabilities");
    const [line = ""] = lackingOnMachine(hub);
    assert.match(line, / names `\/honsha-hub:due` \([^)]+\): the person asks /);
  } finally {
    process.env.CLAUDE_CONFIG_DIR = before;
  }
});
