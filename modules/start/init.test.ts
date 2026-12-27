// Tests of how a folder becomes a home. The user's home directory is the tests' own.

import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { beforeEach, test } from "node:test";
import { FORMAT, HUB_FILE, hubFolder, placeFile, readSettings } from "../../base/hub.ts";
import { PLUGIN_ROOT } from "../../base/paths.ts";
import { samePath } from "../../base/projects.ts";
import { git, honshaThat, refusal, repository, said, slashes, temporaryFolder } from "../../base/testing.ts";
import { init, nameModules } from "./init.ts";

const shared = join(temporaryFolder(), "shared.txt");
const bin = honshaThat(`
  import { appendFileSync } from "node:fs";
  appendFileSync(${JSON.stringify(shared)}, process.argv.slice(2).join(" ") + " in " + process.cwd() + "\\n");
`);
process.env.PATH = `${bin}${delimiter}${process.env.PATH}`;

beforeEach(() => rmSync(placeFile(), { force: true }));

const make = (root: string, without: string[] = []): string[] =>
  said((log) => init(temporaryFolder(), root, without, log)).split("\n");

test("a folder becomes the home of the machine, a repository of its own, with what its modules need", () => {
  const root = join(temporaryFolder(), "my home");
  assert.equal(refusal(() => hubFolder()).startsWith("no home is set up on this machine: "), true);
  const lines = make(root);
  assert.deepEqual(lines.slice(0, 8), [
    "created  a repository of git, on the branch main",
    "created  honsha-hub.json",
    "created  .gitattributes",
    "created  CLAUDE.md",
    "created  README.md",
    "created  accepted.md",
    "created  honsha.json",
    `ok       this machine's home is ${slashes(root)}`,
  ]);
  assert.ok(lines.includes("created  projects.json") && lines.includes("created  lessons/"), lines.join("\n"));
  assert.ok(
    lines.some((line) =>
      line.startsWith("waiting  the things to do are kept on the host of the home's own repository"),
    ),
    lines.join("\n"),
  );
  assert.ok(samePath(hubFolder(), root));
  assert.deepEqual(readSettings(root), { format: FORMAT, modulesOff: [] });
  assert.equal(git(root, "branch", "--show-current"), "main");
  // The plugin Honsha is told of the lessons in their folder, by words that hold nothing of the person's.
  assert.match(readFileSync(shared, "utf8"), /^lesson share \. in .+lessons\n$/);

  writeFileSync(join(root, "README.md"), "mine\n");
  rmSync(join(root, "accepted.md"));
  const again = make(root);
  assert.ok(again.includes("kept     README.md") && again.includes("kept     projects.json"), again.join("\n"));
  assert.ok(again.includes("created  accepted.md"), again.join("\n"));
  assert.equal(readFileSync(join(root, "README.md"), "utf8"), "mine\n");
});

test("a new home leaves out the modules that the person names, and what is no such module is refused before anything is written", () => {
  const root = join(temporaryFolder(), "hub");
  for (const name of ["tidy", "start", "projects"]) {
    assert.match(
      refusal(() => make(root, [name])),
      new RegExp(`^--without names "${name}", which is no module that a home can turn off: `),
    );
  }
  assert.ok(!existsSync(root) && !existsSync(placeFile()));
  const lines = make(root, ["lessons", "backlog"]);
  assert.deepEqual(readSettings(root).modulesOff, ["lessons", "backlog"]);
  assert.ok(!existsSync(join(root, "lessons")));
  assert.ok(!lines.some((line) => line.includes("the things to do")), lines.join("\n"));
  assert.match(
    refusal(() => make(root, ["machine"])),
    /^--without is of a new home/,
  );
  const named = said((log) => nameModules(log)).split("\n");
  assert.ok(named.some((line) => line.startsWith("off      lessons: ")));
  assert.ok(named.some((line) => line.startsWith("on       machine: ")));
});

test("another machine learns where the home is that is there already, and one has one home", () => {
  const root = temporaryFolder();
  make(root, ["lessons"]);
  rmSync(placeFile());
  const lines = make(root);
  assert.deepEqual(lines.slice(0, 1), ["kept     honsha-hub.json"]);
  assert.deepEqual(readSettings(root).modulesOff, ["lessons"]);
  const other = join(temporaryFolder(), "other");
  const refused = (): void => {
    assert.match(
      refusal(() => make(other)),
      /^the home of this machine is .+, and a machine has one\. /,
    );
    assert.ok(!existsSync(other));
  };
  refused();
  rmSync(join(root, HUB_FILE));
  // A link that leads nowhere is broken, and not gone.
  symlinkSync(join(temporaryFolder(), "not-there"), join(root, HUB_FILE), "junction");
  refused();
  rmSync(join(root, HUB_FILE));
  make(other);
  assert.ok(samePath(hubFolder(), other));
});

test("no home is made inside the plugin, or inside another repository", () => {
  assert.match(
    refusal(() => make(PLUGIN_ROOT)),
    /^that folder is the plugin's own/,
  );
  assert.match(
    refusal(() => make(join(PLUGIN_ROOT, "docs"))),
    /^that folder is the plugin's own/,
  );
  const project = temporaryFolder();
  repository(project);
  mkdirSync(join(project, "hub"));
  assert.match(
    refusal(() => make(join(project, "hub"))),
    / is inside the repository /,
  );
  assert.match(
    refusal(() => make("  ")),
    /what it was given is empty/,
  );
  assert.ok(!existsSync(placeFile()));
});

test("where git does not run, no home is made, and no `.git` is blamed for it", () => {
  const folder = temporaryFolder();
  repository(folder);
  const { PATH: path } = process.env;
  process.env.PATH = temporaryFolder();
  try {
    assert.match(
      refusal(() => make(folder)),
      /^git did not say whether .+ is in a repository: git did not run to its end: /,
    );
  } finally {
    process.env.PATH = path;
  }
});
