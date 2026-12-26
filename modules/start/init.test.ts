// How a folder becomes a home, and how its files follow the plugin. The user's home directory is the tests' own.

import assert from "node:assert/strict";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { beforeEach, test } from "node:test";
import { anySettings, FORMAT, HUB_FILE, hubFolder, placeFile, readSettings, writeSettings } from "../../base/hub.ts";
import type { Module } from "../../base/module.ts";
import { PLUGIN_ROOT } from "../../base/paths.ts";
import { samePath } from "../../base/projects.ts";
import { git, honshaThat, quiet, refusal, repository, said, slashes, temporaryFolder } from "../../base/testing.ts";
import { init, nameModules, upgrade } from "./init.ts";

/** Has a `honsha` on the PATH that keeps where it was told to share the lessons of. */
const shared = join(temporaryFolder(), "shared.txt");
const bin = honshaThat(`
  import { appendFileSync } from "node:fs";
  appendFileSync(${JSON.stringify(shared)}, process.argv.slice(2).join(" ") + " in " + process.cwd() + "\\n");
`);
process.env.PATH = `${bin}${process.platform === "win32" ? ";" : ":"}${process.env.PATH}`;

beforeEach(() => rmSync(placeFile(), { force: true }));

const make = (root: string, without: string[] = []): string[] =>
  said((log) => init(temporaryFolder(), root, without, log)).split("\n");

test("a folder becomes the home of the machine, a repository of its own, with what its modules need", () => {
  const root = join(temporaryFolder(), "my home");
  assert.equal(refusal(() => hubFolder()).startsWith("no home is set up on this machine: "), true);
  const lines = make(root);
  assert.deepEqual(lines.slice(0, 7), [
    "created  a repository of git, on the branch main",
    "created  honsha-hub.json",
    "created  .gitattributes",
    "created  CLAUDE.md",
    "created  README.md",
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

  // Run again it changes nothing that is there.
  writeFileSync(join(root, "README.md"), "mine\n");
  const again = make(root);
  assert.ok(again.includes("kept     README.md") && again.includes("kept     projects.json"), again.join("\n"));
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
  assert.match(
    refusal(() => make(other)),
    /^the home of this machine is .+, and a machine has one\. /,
  );
  assert.ok(!existsSync(other));
  // Where the first one is gone, its place is free.
  rmSync(join(root, HUB_FILE));
  make(other);
  assert.ok(samePath(hubFolder(), other));
});

test("a machine that does not know a home of an older form learns where it is, and that an upgrade comes first", () => {
  const root = firstForm();
  const lines = said((log) => init(temporaryFolder(), root, [], log, FORMAT + 1)).split("\n");
  assert.deepEqual(lines, [
    `ok       this machine's home is ${slashes(root)}`,
    "old      its files are of an older form: `honsha-hub upgrade` brings them to this version's, and makes the rest",
  ]);
  assert.ok(samePath(hubFolder(), root));
  assert.equal(git(root, "status", "--porcelain"), "");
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

/** Holds that `init` refuses a folder as the user's home directory, or one that holds it. */
const refusedAsUsers = (root: string): void =>
  assert.equal(
    refusal(() => make(root)),
    `${slashes(resolve(root))} is the user's home directory, or holds it, with all that the user keeps there: a home ` +
      "is a folder of its own, beside the projects",
  );

test("no home is made of the user's home directory, or of a folder that holds it, and one below it is made", () => {
  const users = join(temporaryFolder(), "users");
  const user = join(users, "someone");
  mkdirSync(user, { recursive: true });
  const links = temporaryFolder();
  const link = join(links, "a-link");
  symlinkSync(user, link, "junction");
  const { HOME: home, USERPROFILE: profile } = process.env;
  try {
    // The user's home directory may be a link itself: what holds the link is refused, and what holds where it leads.
    Object.assign(process.env, { HOME: link, USERPROFILE: link });
    for (const root of [link, links, user, users]) refusedAsUsers(root);
    Object.assign(process.env, { HOME: user, USERPROFILE: user });
    for (const root of [user, `${user}/`, users, link]) refusedAsUsers(root);
    assert.deepEqual([readdirSync(links), readdirSync(users), readdirSync(user)], [["a-link"], ["someone"], []]);
    make(join(user, "my-home"));
    assert.ok(existsSync(join(user, "my-home", HUB_FILE)));
  } finally {
    Object.assign(process.env, { HOME: home, USERPROFILE: profile });
  }
});

test("no home is made in or below a folder whose `.git` git cannot use, and that `.git` stays as it is", () => {
  const folder = temporaryFolder();
  // It lacks a HEAD, and git would complete it: its configuration, with the programs that it names, would be the
  // home's.
  mkdirSync(join(folder, ".git"));
  writeFileSync(
    join(folder, ".git", "config"),
    '[hook "one"]\n\tcommand = echo >> ran\n\tevent = reference-transaction\n',
  );
  mkdirSync(join(folder, "hub"));
  for (const root of [folder, join(folder, "hub")]) {
    const refused = refusal(() => make(root));
    assert.ok(
      refused.startsWith(`${slashes(folder)} holds a \`.git\`, and git cannot work there as things are: `),
      refused,
    );
    assert.ok(refused.includes("git says: fatal: "), refused);
  }
  // Nor where the folder is reached by a link from elsewhere: git goes up from where it leads.
  const link = join(temporaryFolder(), "a-link");
  symlinkSync(join(folder, "hub"), link, "junction");
  assert.ok(refusal(() => make(link)).includes(" holds a `.git`, and git cannot work there "));
  assert.deepEqual(readdirSync(join(folder, ".git")), ["config"]);
  assert.deepEqual(readdirSync(folder).toSorted(), [".git", "hub"]);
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

/** A home in the first form, whose files are in a commit. */
function firstForm(): string {
  const root = temporaryFolder();
  repository(root);
  writeSettings(root, { format: 1, modulesOff: [] });
  writeFileSync(join(root, "a.txt"), "1\n");
  git(root, "add", "--all");
  git(root, "commit", "--quiet", "--message", "chore: a home");
  return root;
}

const module = (steps: Module["steps"]): Module => ({
  name: "a-module",
  title: "",
  competences: [],
  without: "",
  steps,
  begins: () => ["begun"],
});

const step = (to: number): NonNullable<Module["steps"]>[number] => ({
  to,
  run(root) {
    writeFileSync(join(root, "a.txt"), `${to}\n`);
    return [`a.txt, to ${to}`];
  },
});

test("an upgrade brings the files from one form to the next, in order, and one that was cut short goes on from there", () => {
  const root = firstForm();
  const failing: Module = module([
    step(2),
    {
      to: 3,
      run() {
        throw new Error("the step failed");
      },
    },
  ]);
  // The settings of a form that is not this version's are not read as if they were: here the test's versions are to come.
  assert.throws(() => upgrade(quiet, [failing], 3, root), /the step failed/);
  assert.equal(JSON.parse(readFileSync(join(root, HUB_FILE), "utf8")).format, 2);
  assert.equal(readFileSync(join(root, "a.txt"), "utf8"), "2\n");
  // What it left is committed first, and the next run takes the form that is still to come, and no other.
  const again = (): string => said((log) => upgrade(log, [module([step(2), step(3)])], 3, root));
  assert.match(refusal(again), /where they are what an upgrade that stopped half-way left, commit them too/);
  git(root, "commit", "--quiet", "--all", "--message", "chore: half an upgrade");
  assert.deepEqual(again().split("\n"), [
    "changed  a.txt, to 3",
    "ok       the home's files are of the form 3",
    "created  .gitattributes",
    "created  CLAUDE.md",
    "created  README.md",
    "created  honsha.json",
    "begun",
    "Read what changed with `git status` and `git diff` in the home's folder, and commit it there.",
  ]);
});

test("an upgrade of files with a change that is not committed changes nothing", () => {
  const root = firstForm();
  writeFileSync(join(root, "a.txt"), "mine\n");
  assert.match(
    refusal(() => upgrade(quiet, [module([step(2)])], 2, root)),
    /^nothing was changed: .+ holds changes that are not committed/,
  );
  assert.equal(readFileSync(join(root, "a.txt"), "utf8"), "mine\n");
});

test("in the form of this version an upgrade makes what a module needs and the home lacks, and changes no form", () => {
  const root = firstForm();
  assert.deepEqual(said((log) => upgrade(log, [module([])], FORMAT, root)).split("\n"), [
    `ok       the home's files are of the form ${FORMAT} already`,
    "begun",
  ]);
  assert.deepEqual(anySettings(root), { format: FORMAT, modulesOff: [] });
});
