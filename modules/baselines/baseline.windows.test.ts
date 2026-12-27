// Tests of the files of a project, and of the baselines of a home, that are links, which Windows makes in its own way, and some of them for some users alone.

import assert from "node:assert/strict";
import { rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { writeLists } from "../../base/projects.ts";
import { emptyHub, quiet, said, slashes, temporaryFolder } from "../../base/testing.ts";
import { apart, baseline, follow } from "./baseline.ts";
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

test("a baseline that the home holds as a link, or in a folder that is one, is none, and what a link leads to is not said", () => {
  const [hub, elsewhere, folder] = [emptyHub(), temporaryFolder(), temporaryFolder()];
  write(join(elsewhere, "private"), { "a-name": "" });
  write(join(hub, "baselines", "ts-7"), BASELINE);
  write(folder, BASELINE);
  const project = { name: "shop", path: slashes(folder), baselines: ["private", "ts-7"] };
  writeLists(hub, { projects: [project], beside: [] });
  const none = "the home holds no baseline named private, which the project follows";
  const isNone = (rest: string): void => {
    assert.equal(
      said((log) => baseline(hub, log)),
      `wrong    shop, private: the home holds no baseline of that name\n${rest}`,
    );
    assert.equal(apart(hub, project, folder)[0]?.text, none);
    assert.throws(() => follow(hub, "shop", ["private"], quiet), /the home holds no baseline named private: it holds /);
  };
  symlinkSync(join(elsewhere, "private"), join(hub, "baselines", "private"), "junction");
  isNone("ok       shop, ts-7");

  // One inside a baseline is no part of it, wherever it leads: back to it, the walk would have no end.
  symlinkSync(join(elsewhere, "private"), join(hub, "baselines", "ts-7", "linked"), "junction");
  symlinkSync(join(hub, "baselines", "ts-7"), join(hub, "baselines", "ts-7", "config", "back"), "junction");
  isNone("ok       shop, ts-7");

  rmSync(join(hub, "baselines"), { recursive: true });
  symlinkSync(elsewhere, join(hub, "baselines"), "junction");
  isNone("wrong    shop, ts-7: the home holds no baseline of that name");
});
