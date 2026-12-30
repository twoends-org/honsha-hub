// Tests of the file of the last answers while another program has it open, which Windows lets nothing take the place of.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { temporaryFolder } from "../../base/testing.ts";
import { type Kept, keptFile, ONCE, readKept, writeKept } from "./kept.ts";

const keptAt = (ms: number): Kept =>
  new Map([["C:/shop", { standing: { last: null, failed: null, begun: new Date(ms) } }]]);

/** Has the file open until `letGo` is there, and for a little longer. */
const HOLDER = `
  const { closeSync, existsSync, openSync } = require("node:fs");
  const [file, letGo] = process.argv.slice(1);
  const held = openSync(file);
  const looking = setInterval(() => {
    if (!existsSync(letGo)) return;
    clearInterval(looking);
    setTimeout(() => closeSync(held), 30);
  }, 5);
  console.log("held");
`;

test(
  "the file takes the place of one that another program has open as soon as that one lets it go",
  { skip: process.platform !== "win32" },
  async (context) => {
    const home = temporaryFolder();
    const [file, letGo] = [keptFile(home), join(home, "let-go")];
    writeKept(file, keptAt(1));
    const holder = spawn(process.execPath, ["-e", HOLDER, file, letGo], { windowsHide: true });
    context.after(() => holder.kill());
    await once(holder.stdout, "data");
    assert.throws(() => writeKept(file, keptAt(2), ONCE));
    assert.deepEqual(readKept(file), keptAt(1));
    assert.ok(!existsSync(letGo));
    writeFileSync(letGo, "");
    writeKept(file, keptAt(2));
    assert.deepEqual(readKept(file), keptAt(2));
  },
);
