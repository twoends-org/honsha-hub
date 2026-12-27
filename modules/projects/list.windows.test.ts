// Test of a project that a person names in other letters than its folder's, which Windows takes for the same folder.

import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { emptyHub, quiet, slashes, temporaryFolder } from "../../base/testing.ts";
import { projectsAdd } from "./list.ts";

test("on Windows a folder is one however its letters are written", { skip: process.platform !== "win32" }, () => {
  const hub = emptyHub();
  const from = temporaryFolder();
  mkdirSync(join(from, "shop"));
  projectsAdd(hub, from, { folder: "shop" }, quiet);
  assert.throws(
    () => projectsAdd(hub, from, { folder: slashes(join(from, "shop")).toUpperCase(), name: "again" }, quiet),
    /the home knows that folder already, as shop/,
  );
});
