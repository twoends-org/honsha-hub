// Tests of where a portal that no session started finds the commands of Honsha.

import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { afterEach, test } from "node:test";
import { honshaThat, temporaryFolder } from "../../base/testing.ts";
import { pathWithHonsha } from "./honsha.ts";

const before = process.env.PATH;
const elsewhere = temporaryFolder();

afterEach(() => {
  process.env.PATH = before;
});

function claudeThat(holds: unknown): string {
  const claude = temporaryFolder();
  mkdirSync(join(claude, "plugins"));
  writeFileSync(join(claude, "plugins", "installed_plugins.json"), JSON.stringify(holds));
  return claude;
}

test("one that the PATH holds is the one that runs", () => {
  process.env.PATH = honshaThat("");
  const claude = claudeThat({ plugins: { "honsha@honsha": [{ scope: "user", installPath: temporaryFolder() }] } });
  assert.equal(pathWithHonsha(claude), process.env.PATH);
});

test("else it is the installed one, the person's own before that of one project", () => {
  process.env.PATH = elsewhere;
  const [own, other] = [temporaryFolder(), temporaryFolder()];
  const copies = [
    { scope: "project", installPath: other },
    { scope: "user", installPath: own },
  ];
  const with_ = (held: unknown): string => pathWithHonsha(claudeThat({ plugins: { "a@b": [], "honsha@any": held } }));
  assert.equal(with_(copies), [elsewhere, join(own, "bin")].join(delimiter));
  assert.equal(with_(copies.slice(0, 1)), [elsewhere, join(other, "bin")].join(delimiter));
});

test("where nothing says where it is, the PATH stays as it was", () => {
  process.env.PATH = elsewhere;
  const gone = { "honsha@honsha": [{ scope: "user", installPath: join(temporaryFolder(), "gone") }] };
  for (const holds of [{}, [], { plugins: {} }, { plugins: { "honsha@honsha": "a" } }, { plugins: gone }])
    assert.equal(pathWithHonsha(claudeThat(holds)), elsewhere);
  assert.equal(pathWithHonsha(temporaryFolder()), elsewhere);
});
