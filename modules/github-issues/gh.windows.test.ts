// Test of which gh is run on Windows, which looks for a program in the folder that it runs in first.

import assert from "node:assert/strict";
import { copyFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { temporaryFolder } from "../../base/testing.ts";
import { issue } from "./gh.ts";

const HUB = "an-owner/a-hub";

test(
  "a `gh` that a folder holds is not run in the place of the one on the PATH",
  { skip: process.platform !== "win32" },
  () => {
    // The folder holds a `gh` and the PATH none: gh is missing only where the folder's own did not run.
    const folder = temporaryFolder();
    copyFileSync(join(process.env.SystemRoot ?? "C:\\Windows", "System32", "whoami.exe"), join(folder, "gh.exe"));
    const { PATH: path, NoDefaultCurrentDirectoryInExePath: told } = process.env;
    process.env.PATH = temporaryFolder();
    delete process.env.NoDefaultCurrentDirectoryInExePath;
    try {
      assert.throws(() => issue(folder, HUB, 7), {
        message: "gh, GitHub's command line, is not on the PATH",
      });
    } finally {
      process.env.PATH = path;
      if (told === undefined) delete process.env.NoDefaultCurrentDirectoryInExePath;
      else process.env.NoDefaultCurrentDirectoryInExePath = told;
    }
  },
);
