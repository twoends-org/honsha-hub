// Tests of what a session in a home is told at its start, by the hook that Claude Code runs.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { HUB_FILE } from "../../base/hub.ts";
import { PLUGIN_ROOT } from "../../base/paths.ts";
import { committed, hubOf } from "../../base/testing.ts";

const RULES = readFileSync(join(import.meta.dirname, "at-start.md"), "utf8");

function toldIn(folder: string, source = "startup"): string {
  const started = spawnSync(process.execPath, [join(PLUGIN_ROOT, "base", "start.mjs"), "hook-start"], {
    input: JSON.stringify({ cwd: folder, source }),
    encoding: "utf8",
  });
  assert.equal(started.stderr, "");
  assert.equal(started.status, 0);
  return started.stdout;
}

test("a session in a home, or in a folder of it, is told its rules at each start, and one elsewhere nothing", () => {
  const hub = hubOf([]);
  mkdirSync(join(hub, "lessons"));
  assert.match(RULES, /^ {2}- A point of `accepted\.md` is open once what opens it again came true/m);
  assert.equal(toldIn(hub), RULES);
  assert.equal(toldIn(join(hub, "lessons")), RULES);
  assert.equal(toldIn(committed()), "");
});

test("a session whose context was made shorter is told them again, since that may have dropped them", () => {
  assert.equal(toldIn(hubOf([]), "compact"), RULES);
  const { hooks } = JSON.parse(readFileSync(join(PLUGIN_ROOT, "hooks", "hooks.json"), "utf8")) as {
    hooks: { SessionStart: { matcher: string }[] };
  };
  assert.deepEqual(
    hooks.SessionStart.map(({ matcher }) => matcher),
    ["startup|resume|clear|compact"],
  );
});

test("a session is told them whatever the settings of the home hold, which the hook does not read", () => {
  const hub = hubOf([]);
  writeFileSync(join(hub, HUB_FILE), "{");
  assert.equal(toldIn(hub), RULES);
  rmSync(join(hub, HUB_FILE));
  mkdirSync(join(hub, HUB_FILE));
  assert.equal(toldIn(hub), RULES);
});
