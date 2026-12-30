// Tests of the program that reads one source of a project: that it starts nothing which could ask the remote.

import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { gitBefore245 } from "../../base/git-testing.ts";
import { committed, git, honshaThat, temporaryFolder } from "../../base/testing.ts";
import { seenIn } from "./look.ts";

const ran = join(temporaryFolder(), "ran");
const honsha = honshaThat(`
  import { writeFileSync } from "node:fs";
  writeFileSync(${JSON.stringify(ran)}, String(process.env.GIT_NO_LAZY_FETCH));
`);
process.env.PATH = `${honsha}${delimiter}${process.env.PATH}`;

test("the git that Honsha's commands start is told to ask no remote", () => {
  seenIn("standing", committed());
  assert.equal(readFileSync(ran, "utf8"), "1");
});

test(
  "neither source of a clone that lacks some objects is read by a git that cannot be told to ask no remote",
  { skip: process.platform === "win32" },
  (context) => {
    gitBefore245(context);
    rmSync(ran, { force: true });
    const folder = committed();
    // The control: in a clone that is whole both are read.
    assert.match(JSON.stringify(seenIn("changes", folder)), /chore: a home/);
    seenIn("standing", folder);
    assert.ok(existsSync(ran));
    rmSync(ran);
    git(folder, "config", "remote.origin.promisor", "true");
    for (const source of ["changes", "standing"] as const)
      assert.match(
        JSON.stringify(seenIn(source, folder)),
        /"why":"failed","said":"[^"]* is not looked at: .*older than 2\.45/,
      );
    assert.ok(!existsSync(ran));
  },
);
