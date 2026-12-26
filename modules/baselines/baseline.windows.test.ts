// Test of a project's files that are links, which Windows makes in its own way, and some of them for some users alone.

import assert from "node:assert/strict";
import { rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { temporaryFolder } from "../../base/testing.ts";
import { BASELINE, write } from "./baselines-testing.ts";
import { standing } from "./baselines.ts";

test("a file that a project holds through a symbolic link is missing there, whatever the link leads to", () => {
  const [baselineOf, elsewhere, project] = [temporaryFolder(), temporaryFolder(), temporaryFolder()];
  write(baselineOf, BASELINE);
  write(elsewhere, BASELINE);
  write(project, BASELINE);
  assert.deepEqual(standing(baselineOf, project), []);
  rmSync(join(project, "config"), { recursive: true });
  // Windows lets every user make a link to a folder of this kind, and only some make one to a file.
  symlinkSync(join(elsewhere, "config"), join(project, "config"), "junction");
  assert.deepEqual(standing(baselineOf, project), [["config/lint.json", "missing"]]);
  if (process.platform === "win32") return;
  rmSync(join(project, "tsconfig.json"));
  symlinkSync(join(elsewhere, "tsconfig.json"), join(project, "tsconfig.json"));
  assert.deepEqual(standing(baselineOf, project), [
    ["config/lint.json", "missing"],
    ["tsconfig.json", "missing"],
  ]);
});
