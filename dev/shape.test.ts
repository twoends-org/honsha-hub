// The shape of the plugin, which no compiler holds: the base names no module, no module names another, what the platform
// and the README know is what the modules' folders hold, and nothing of a person's own hub is here.

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { test } from "node:test";
import { FORMAT } from "../base/hub.ts";
import { PLUGIN_ROOT } from "../base/paths.ts";
import { slashes } from "../base/printing.ts";
import { allModules } from "../base/registry.ts";

const read = (path: string): string => readFileSync(join(PLUGIN_ROOT, path), "utf8").replaceAll("\r\n", "\n");
const modules = allModules();

/** The scripts that a command runs: no test, and nothing that tests alone share. */
const scripts = ["base", "modules"].flatMap((folder) =>
  readdirSync(join(PLUGIN_ROOT, folder), { recursive: true, encoding: "utf8" })
    .map((file) => slashes(join(folder, file)))
    .filter((file) => file.endsWith(".ts") && !/(?:\.test|testing|standin)\.ts$/.test(file)),
);

/** The files that a script imports by a path of its own, from the plugin's root. */
const importsOf = (file: string): string[] =>
  [...read(file).matchAll(/(?:from |import\(|import )"(\.[^"]+)"/g)].map(([, path = ""]) =>
    slashes(relative(PLUGIN_ROOT, join(PLUGIN_ROOT, dirname(file), path))),
  );

test("the base imports no module, and a module imports the base and its own files alone", () => {
  assert.ok(scripts.length > 15);
  for (const file of scripts) {
    const [, own] = /^modules\/([^/]+)\//.exec(file) ?? [];
    for (const imported of importsOf(file)) {
      const allowed = imported.startsWith("base/") || (own !== undefined && imported.startsWith(`modules/${own}/`));
      assert.ok(allowed, `${file} imports ${imported}`);
    }
  }
});

test("every folder of the modules is one, says what it is for, and no command is of two", () => {
  assert.equal(modules.length, readdirSync(join(PLUGIN_ROOT, "modules")).length);
  for (const { name, title, competences, without } of modules) {
    assert.ok(competences.length > 0 && title !== "" && without !== "", name);
  }
  const commands = modules.flatMap(({ commands: own = [] }) => own.map(({ name }) => name));
  assert.deepEqual([...new Set(commands)], commands);
});

test("each form of a hub's files after the first has a step that brings them to it, and none is of a form to come", () => {
  const forms = modules.flatMap(({ steps = [] }) => steps.map(({ to }) => to));
  assert.deepEqual(
    [...new Set(forms)].toSorted((one, other) => one - other),
    Array.from({ length: FORMAT - 1 }, (_, index) => index + 2),
  );
});

/** The folders of skills that the modules hold, and the skills in them. */
const skills = modules
  .map(({ name }) => `modules/${name}/skills`)
  .filter((folder) => existsSync(join(PLUGIN_ROOT, folder)))
  .map((folder) => ({ folder, names: readdirSync(join(PLUGIN_ROOT, folder)) }));

test("the plugin's manifest names every folder of skills, and each skill is called by its folder's name", () => {
  const manifest = JSON.parse(read(".claude-plugin/plugin.json"));
  assert.deepEqual(
    manifest.skills,
    skills.map(({ folder }) => `./${folder}/`),
  );
  assert.deepEqual(manifest.dependencies, ["honsha"]);
  for (const { folder, names } of skills)
    for (const name of names) assert.match(read(`${folder}/${name}/SKILL.md`), new RegExp(`^---\\nname: ${name}\\n`));
});

test("the README names every module, and the reference every command and every skill", () => {
  const readme = read("README.md");
  const reference = read("docs/reference.md");
  for (const { name, commands = [] } of modules) {
    assert.ok(readme.includes(`| \`${name}\``), `the README lacks the module ${name}`);
    for (const { usage } of commands) {
      const words = usage.split(" --")[0]?.replaceAll("|", "\\|") ?? "";
      assert.ok(reference.includes(`\`honsha-hub ${words.split(" [")[0] ?? ""}`), `the reference lacks \`${usage}\``);
    }
  }
  for (const name of skills.flatMap(({ names }) => names))
    assert.ok(reference.includes(`| \`honsha-hub:${name}\``), `the reference lacks the skill ${name}`);
});

test("the page of the two plugins finds what it reads of this one: its tables, and how it is installed", () => {
  // The page is built in the repository of the plugin Honsha, every day, from these headings and columns.
  const [readme, reference] = [read("README.md"), read("docs/reference.md")];
  assert.match(readme, /^## What you can ask\n[^#]*?^\| You say +\| What happens +\|$/m);
  assert.match(readme, /^## The modules\n[^#]*?^\| Module +\| What it does +\| Without it +\|$/m);
  assert.match(readme, /^## Start\n[\s\S]*?^```\n\/plugin [^#]*?^```$/m);
  assert.match(reference, /^## Commands\n[^#]*?^\| Command +\| Module +\| What it does +\|$/m);
  assert.match(reference, /^## The skills\n[^#]*?^\| Skill +\| When it acts +\| What it may do +\|$/m);
});

test("what a session reads names the commands as they are typed, and none that is gone", () => {
  const commands = new Set(modules.flatMap(({ commands: own = [] }) => own.map(({ name }) => name)));
  const texts = [
    ...skills.flatMap(({ folder, names }) => names.map((name) => `${folder}/${name}/SKILL.md`)),
    ...readdirSync(join(PLUGIN_ROOT, "modules/start/documents")).map((name) => `modules/start/documents/${name}`),
    "README.md",
    "docs/reference.md",
    "CLAUDE.md",
    ...scripts,
  ];
  for (const file of texts) {
    assert.doesNotMatch(read(file), /base\/cli\.ts[ `"']/, file);
    // A backtick in a template of the code is written after a backslash.
    for (const [, words = ""] of read(file).matchAll(/`honsha-hub ([a-z][a-z -]*)/g)) {
      const typed = words.trim().split(" ");
      const known = [typed.slice(0, 2).join(" "), typed[0] ?? ""].some((name) => commands.has(name));
      assert.ok(known || typed[0] === "help", `${file} names \`honsha-hub ${words}\``);
    }
  }
});

test("the plugin holds nothing of a person's hub", () => {
  for (const name of ["projects.json", "machine", "lessons", "baselines", "honsha-hub.json"])
    assert.ok(!existsSync(join(PLUGIN_ROOT, name)), name);
});
