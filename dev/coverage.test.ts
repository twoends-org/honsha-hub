// Tests of how the coverage of the app in `portal/` comes into the report that `honsha.json` names.

import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { temporaryFolder } from "../base/testing.ts";
import { joinReports } from "./coverage.ts";

const folderWith = (files: Record<string, string>): string => {
  const root = temporaryFolder();
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
};
const ROOTS = "TN:\nSF:base/files.ts\nDA:1,1\nend_of_record\n";

test("the report of the app is added to the one of the root, with the paths that git writes", () => {
  const root = folderWith({
    "coverage/lcov.info": ROOTS,
    "portal/coverage/lcov.info": "TN:\nSF:portal\\src\\hooks.server.ts\nFN:1,a\\b\nDA:1,0\nend_of_record\n",
  });
  joinReports(root);
  assert.equal(
    readFileSync(join(root, "coverage/lcov.info"), "utf8"),
    `${ROOTS}TN:\nSF:portal/src/hooks.server.ts\nFN:1,a\\b\nDA:1,0\nend_of_record\n`,
  );
});

test("a report that is not there, or that names no file of the app, stops it, and the root's stays as it was", () => {
  for (const app of [undefined, "", "TN:\nSF:src/hooks.server.ts\nend_of_record\n"]) {
    const root = folderWith({
      "coverage/lcov.info": ROOTS,
      ...(app === undefined ? {} : { "portal/coverage/lcov.info": app }),
    });
    assert.throws(() => joinReports(root), app?.includes("SF:") ? /it names src\/hooks/ : /portal.coverage.lcov\.info/);
    assert.equal(readFileSync(join(root, "coverage/lcov.info"), "utf8"), ROOTS);
  }
  const alone = folderWith({ "portal/coverage/lcov.info": "TN:\nSF:portal/src/a.ts\nend_of_record\n" });
  assert.throws(() => joinReports(alone), /coverage.lcov\.info/);
});
