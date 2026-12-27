// What a home is by its files, and where a file of the user's home directory says that it is.

import assert from "node:assert/strict";
import { existsSync, mkdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { textInHome } from "./files.ts";
import { FORMAT, HUB_FILE, hubFolder, placeFile, placeOfHub, readSettings, writePlace, writeSettings } from "./hub.ts";
import { allModules, modulesOn } from "./registry.ts";
import { refusal, slashes, temporaryFolder } from "./testing.ts";

test("the settings of a home are read and written through no link", () => {
  const [hub, elsewhere] = [temporaryFolder(), join(temporaryFolder(), "not-there")];
  // Windows lets every user make a link of this kind.
  symlinkSync(elsewhere, join(hub, HUB_FILE), "junction");
  const refused = /^honsha-hub\.json in the home, .+, is a symbolic link, and nothing is read or written through one: /;
  assert.match(
    refusal(() => writeSettings(hub, { format: FORMAT, modulesOff: [] })),
    refused,
  );
  assert.match(
    refusal(() => readSettings(hub)),
    refused,
  );
  assert.ok(!existsSync(elsewhere));
});

test("a path in the home is read through no link at any part of it, and the one that is a link is named", () => {
  const [hub, elsewhere] = [temporaryFolder(), temporaryFolder()];
  mkdirSync(join(hub, "machine"));
  assert.equal(textInHome(hub, "machine/a-file"), undefined);
  writeFileSync(join(hub, "machine", "a-file"), "of the home");
  assert.equal(textInHome(hub, "machine/a-file"), "of the home");
  renameSync(join(hub, "machine"), join(elsewhere, "machine"));
  symlinkSync(join(elsewhere, "machine"), join(hub, "machine"), "junction");
  assert.match(
    refusal(() => textInHome(hub, "machine/a-file")),
    /^machine in the home, .+, is a symbolic link, /,
  );
});

test("the user's home directory says where the home is, and what it says is a whole path of a folder that is there", () => {
  const [home, hub] = [temporaryFolder(), temporaryFolder()];
  assert.equal(placeOfHub(home), null);
  assert.match(
    refusal(() => hubFolder(home)),
    /^no home is set up on this machine: `honsha-hub init <folder>`/,
  );
  writePlace(hub, home);
  assert.equal(slashes(hubFolder(home)), slashes(hub));
  rmSync(hub, { recursive: true });
  assert.match(
    refusal(() => hubFolder(home)),
    /^the home's folder, .+, is not there: /,
  );
  for (const text of ['{"hub": "a/folder"}', "{}", '{"hub": 7}']) {
    writeFileSync(placeFile(home), text);
    assert.match(
      refusal(() => hubFolder(home)),
      /holds no whole path under `hub`/,
      text,
    );
  }
});

test("the settings of a home are of the form that they say, and what the plugin does not know in them is refused", () => {
  const hub = temporaryFolder();
  assert.match(
    refusal(() => readSettings(hub)),
    / holds no honsha-hub\.json, and is no home$/,
  );
  const held = (text: string): string => {
    writeFileSync(join(hub, HUB_FILE), text);
    return refusal(() => readSettings(hub));
  };
  assert.equal(held(JSON.stringify({ format: FORMAT })), "");
  assert.deepEqual(readSettings(hub), { format: FORMAT, modulesOff: [] });
  for (const [text, said] of [
    ["[]", /honsha-hub\.json/],
    ["{}", /`format` is no whole number from 1 on/],
    ['{"format": "1"}', /`format` is no whole number from 1 on/],
    [`{"format": ${FORMAT}, "comment": "x"}`, /`comment`/],
    [`{"format": ${FORMAT}, "modulesOff": "backlog"}`, /`modulesOff` is no list of names/],
    [`{"format": ${FORMAT}, "tracker": 7}`, /`tracker` is no name/],
    [`{"format": ${FORMAT + 1}, "a-key-to-come": 1}`, /of the form \d+, and this honsha-hub knows up to /],
  ] as const) {
    assert.match(held(text), said, text);
  }
});

test("a module is off by its name in the settings, and those that every home has cannot be", () => {
  const all = allModules();
  const names = (modulesOff: string[]): string[] => modulesOn({ modulesOff }, all).map(({ name }) => name);
  assert.equal(names([]).length, all.length);
  assert.ok(!names(["backlog"]).includes("backlog"));
  // `tidy` is no module: one that the plugin no longer holds may still be named in the settings.
  for (const name of ["start", "projects", "tidy"]) assert.equal(names([name]).length, all.length, name);
});
