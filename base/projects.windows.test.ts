// Test of which folders are one, by the system's own rule on the letters of a path.

import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { samePath } from "./projects.ts";
import { temporaryFolder } from "./testing.ts";

test("a folder is one however its letters are written on Windows, and the other systems tell capital letters apart", () => {
  const shop = join(temporaryFolder(), "shop");
  mkdirSync(shop);
  assert.ok(samePath(shop, join(shop, "..", "shop")));
  assert.equal(samePath(shop, shop.toUpperCase()), process.platform === "win32");
  // Nor does it take a folder that is there: one that is gone is named by its path alone.
  const gone = join(shop, "gone");
  assert.equal(samePath(gone, gone.toUpperCase()), process.platform === "win32");
});
