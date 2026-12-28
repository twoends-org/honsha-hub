// Tests of how a text is put in the place of a file, where each system has its own way with links, with the rights of a
// file and with one that it does not let go.

import assert from "node:assert/strict";
import fs, { chmodSync, mkdirSync, readdirSync, readFileSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { basename, join } from "node:path";
import { test, type TestContext } from "node:test";
import { temporaryFolder } from "../../base/testing.ts";
import { putInPlace } from "./write.ts";

const NEW = Buffer.from("new\n");

function folderWithFile(): { folder: string; file: string } {
  const folder = temporaryFolder();
  const file = join(folder, "a.md");
  writeFileSync(file, "old\n");
  return { folder, file };
}

const textsIn = (folder: string): Record<string, string> =>
  Object.fromEntries(readdirSync(folder).map((name) => [name, readFileSync(join(folder, name), "utf8")]));

type Call = (...args: unknown[]) => unknown;

function justBefore(
  context: TestContext,
  name: "openSync" | "renameSync" | "rmSync" | "writeFileSync",
  first: (at: string) => void,
): void {
  const all = fs as unknown as Record<string, Call>;
  const real = all[name] as Call;
  context.mock.method(all, name, (...args: unknown[]) => {
    first(String(args[0]));
    return real(...args);
  });
  // The names that a script imports from a module of Node.js go on meaning the real function until this is called.
  syncBuiltinESMExports();
  context.after(() => {
    context.mock.restoreAll();
    syncBuiltinESMExports();
  });
}

test("a text takes the place of a file, which is kept beside it, and of none where none was", () => {
  const { folder, file } = folderWithFile();
  assert.equal(putInPlace(file, NEW, true), `${file}.hub.bak`);
  assert.deepEqual(textsIn(folder), { "a.md": "new\n", "a.md.hub.bak": "old\n" });
  assert.equal(putInPlace(join(folder, "more", "b.md"), NEW, false), undefined);
  assert.deepEqual(textsIn(join(folder, "more")), { "b.md": "new\n" });
});

test("a file, a folder and a link that have the name of a copy are left as they are and never opened, and the copy takes the next one", (context) => {
  const { folder, file } = folderWithFile();
  const elsewhere = temporaryFolder();
  writeFileSync(`${file}.hub.bak`, "an earlier one");
  mkdirSync(`${file}.hub.2.bak`);
  // Windows lets every user make a link of this kind.
  symlinkSync(join(elsewhere, "not-there"), `${file}.hub.3.bak`, "junction");
  symlinkSync(elsewhere, `${file}.hub.4.bak`, "junction");
  // By this name an earlier version wrote the text first.
  mkdirSync(`${file}.hub.tmp`);
  const opened: string[] = [];
  justBefore(context, "openSync", (at) => void opened.push(basename(at)));
  assert.equal(putInPlace(file, NEW, true), `${file}.hub.5.bak`);
  assert.deepEqual(
    opened.filter((name) => name.endsWith(".bak")),
    ["a.md.hub.5.bak"],
  );
  assert.equal(readFileSync(`${file}.hub.5.bak`, "utf8"), "old\n");
  assert.equal(readFileSync(`${file}.hub.bak`, "utf8"), "an earlier one");
  assert.deepEqual([readdirSync(`${file}.hub.2.bak`), readdirSync(elsewhere)], [[], []]);
  assert.equal(readFileSync(file, "utf8"), "new\n");
  assert.equal(readdirSync(folder).length, 7);
});

test("a name that is taken just before the copy is made is passed over, and what took it stays", (context) => {
  const { folder, file } = folderWithFile();
  justBefore(context, "openSync", (at) => {
    if (at === `${file}.hub.bak`) writeFileSync(at, "of another apply");
  });
  putInPlace(file, NEW, true);
  assert.deepEqual(textsIn(folder), {
    "a.md": "new\n",
    "a.md.hub.2.bak": "old\n",
    "a.md.hub.bak": "of another apply",
  });
});

for (const [what, name, isAt] of [
  ["the copy cannot be made", "openSync", (at: string) => at.endsWith(".hub.bak")],
  ["the text cannot be written", "openSync", (at: string) => at.endsWith(".tmp")],
  ["what is made cannot be filled", "writeFileSync", () => true],
  ["the text cannot take its place", "renameSync", () => true],
] as const) {
  test(`where ${what}, the file stays as it was and nothing is left beside it`, (context) => {
    const { folder, file } = folderWithFile();
    let isFirst = true;
    justBefore(context, name, (at) => {
      if (!isFirst || !isAt(at)) return;
      isFirst = false;
      throw new Error("the disk is full");
    });
    assert.throws(() => putInPlace(file, NEW, true), /^Error: the disk is full$/);
    assert.deepEqual(textsIn(folder), { "a.md": "old\n" });
  });
}

test("where what was made cannot be taken away either, it is said after why the write stopped, with why", (context) => {
  const { folder, file } = folderWithFile();
  justBefore(context, "renameSync", () => {
    throw new Error("the disk is full");
  });
  justBefore(context, "rmSync", (at) => {
    if (at.endsWith(".tmp")) throw new Error("another program holds it");
  });
  let message = "";
  assert.throws(
    () => putInPlace(file, NEW, true),
    (error: Error) => {
      ({ message } = error);
      return true;
    },
  );
  const [left = "", ...others] = readdirSync(folder).filter((name) => name !== "a.md");
  assert.deepEqual(others, []);
  assert.equal(
    message,
    `the disk is full. ${join(folder, left)} is left there, and can be deleted: another program holds it`,
  );
});

test(
  "nobody else who uses the machine reads the text or the copy, from before they hold anything",
  { skip: process.platform === "win32" },
  (context) => {
    const { folder, file } = folderWithFile();
    chmodSync(file, 0o644);
    const rights = (): string[] =>
      readdirSync(folder)
        .filter((name) => name !== "a.md")
        .map(
          (name) =>
            `${name.endsWith(".tmp") ? "text" : "copy"} ${(statSync(join(folder, name)).mode & 0o777).toString(8)}`,
        )
        .toSorted();
    const seen: string[][] = [];
    justBefore(context, "writeFileSync", () => void seen.push(rights()));
    putInPlace(file, NEW, true);
    assert.deepEqual(seen, [["copy 600"], ["copy 600", "text 600"]]);
    assert.equal(statSync(file).mode & 0o777, 0o600);
  },
);

test(
  "a read-only file, which Windows lets nothing replace, stays alone",
  { skip: process.platform !== "win32" },
  () => {
    const { folder, file } = folderWithFile();
    chmodSync(file, 0o444);
    assert.throws(() => putInPlace(file, NEW, true), { code: "EPERM", syscall: "rename" });
    assert.deepEqual(textsIn(folder), { "a.md": "old\n" });
  },
);
