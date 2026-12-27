// The shape of the plugin, which no compiler holds: the base names no module, no module names another, what the platform
// and the README know is what the modules' folders hold, and nothing of a person's own home is here.

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { test } from "node:test";
import { PLUGIN_ROOT } from "../base/paths.ts";
import { slashes } from "../base/printing.ts";
import { allModules } from "../base/registry.ts";

const read = (path: string): string => readFileSync(join(PLUGIN_ROOT, path), "utf8").replaceAll("\r\n", "\n");
const modules = allModules();

const scripts = ["base", "modules"].flatMap((folder) =>
  readdirSync(join(PLUGIN_ROOT, folder), { recursive: true, encoding: "utf8" })
    .map((file) => slashes(join(folder, file)))
    .filter((file) => file.endsWith(".ts") && !/(?:\.test|testing|standin)\.ts$/.test(file)),
);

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

test("no script of the base names a file of a module, in a comment either", () => {
  const ofBase = [...scripts.filter((file) => file.startsWith("base/")), "base/start.mjs"];
  assert.ok(ofBase.length > 10);
  assert.deepEqual(
    ofBase.filter((file) => /\bmodules\/[a-z]/.test(read(file))),
    [],
  );
});

test("no file of the base is used by one module alone, whose own it would be", () => {
  const usersOf = new Map<string, Set<string>>();
  for (const file of scripts) {
    const [, own = "the base"] = /^modules\/([^/]+)\//.exec(file) ?? [];
    for (const imported of importsOf(file))
      if (imported.startsWith("base/")) usersOf.set(imported, (usersOf.get(imported) ?? new Set()).add(own));
  }
  assert.ok(usersOf.size > 5);
  assert.deepEqual(
    [...usersOf].filter(([, users]) => users.size === 1 && !users.has("the base")).map(([file]) => file),
    [],
  );
});

test("every program is started with no window of its own, which Windows opens where whoever starts it has none", () => {
  const starting = [...scripts, "dev/tests.ts"].filter((file) => /\bspawn(?:Sync)?\(/.test(read(file)));
  assert.ok(starting.length > 3 && starting.includes("dev/tests.ts"));
  for (const file of starting) {
    const text = read(file);
    assert.equal(text.split("windowsHide: true").length, text.split(/\bspawn(?:Sync)?\(/).length, file);
  }
});

test("every script opens with a comment that says what it is for", () => {
  const all = ["base", "bin", "dev", "hooks", "modules"].flatMap((folder) =>
    readdirSync(join(PLUGIN_ROOT, folder), { recursive: true, encoding: "utf8" })
      .filter((file) => /\.m?ts$|\.mjs$/.test(file))
      .map((file) => slashes(join(folder, file))),
  );
  assert.ok(all.length > scripts.length);
  assert.deepEqual(
    all.filter((file) => !/^(?:#!.+\n)?\/\/ \S/.test(read(file))),
    [],
  );
});

test("what a session is told at its start is of a module that no home turns off, since the hook does not look which are on", () => {
  const telling = modules.filter(({ atStart }) => atStart !== undefined);
  assert.ok(telling.length > 0);
  for (const { name, always } of telling) assert.equal(always, true, name);
});

test("every folder of the modules is one, says what it is for, and no command is of two", () => {
  assert.equal(modules.length, readdirSync(join(PLUGIN_ROOT, "modules")).length);
  for (const { name, title, competences, without } of modules) {
    assert.ok(competences.length > 0 && title !== "" && without !== "", name);
  }
  const commands = modules.flatMap(({ commands: own = [] }) => own.map(({ name }) => name));
  assert.deepEqual([...new Set(commands)], commands);
});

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

const inSection = (file: string, heading: string, first: RegExp): string | undefined =>
  read(file)
    .split(/^(?=## )/m)
    .find((section) => section.startsWith(`## ${heading}\n`))
    ?.match(first)?.[0]
    .replaceAll(/ +/g, " ");

test("the page of the two plugins finds what it reads of this one: its tables, and how it is installed", () => {
  // `dev/site.ts` of the plugin Honsha builds the page every day from the first table of each of these sections, by the
  // order of its columns, and the first block of code of "Start"; and from the `name`, `title`, `competences`,
  // `commands`, `keeps` and `always` of each module that `base/registry.ts` gives.
  const row = /^\|.*$/m;
  assert.equal(inSection("README.md", "What you can ask", row), "| You say | What happens |");
  assert.equal(inSection("README.md", "The modules", row), "| Module | What it does | Without it |");
  assert.match(inSection("README.md", "Start", /^```\n.*$/m) ?? "", /^```\n\/plugin /);
  assert.equal(inSection("docs/reference.md", "Commands", row), "| Command | Module | What it does |");
  assert.equal(inSection("docs/reference.md", "The skills", row), "| Skill | When it acts | What it may do |");
});

test("what a session reads names the commands as they are typed, and no command or skill that is gone", () => {
  const commands = new Set(modules.flatMap(({ commands: own = [] }) => own.map(({ name }) => name)));
  const named = new Set(skills.flatMap(({ names }) => names));
  const texts = [
    ...skills.flatMap(({ folder, names }) => names.map((name) => `${folder}/${name}/SKILL.md`)),
    ...readdirSync(join(PLUGIN_ROOT, "modules/start/documents")).map((name) => `modules/start/documents/${name}`),
    "modules/start/at-start.md",
    "README.md",
    "docs/reference.md",
    "CLAUDE.md",
    ...scripts,
  ];
  for (const file of texts) {
    assert.doesNotMatch(read(file), /base\/cli\.ts[ `"']/, file);
    if (file.endsWith(".md"))
      for (const [, skill = ""] of read(file).matchAll(/\bhonsha-hub:([a-z][a-z-]*)/g))
        assert.ok(named.has(skill), `${file} names the skill honsha-hub:${skill}`);
    // A backtick in a template of the code is written after a backslash.
    for (const [, words = ""] of read(file).matchAll(/`honsha-hub ([a-z][a-z -]*)/g)) {
      const typed = words.trim().split(" ");
      const known = [typed.slice(0, 2).join(" "), typed[0] ?? ""].some((name) => commands.has(name));
      assert.ok(known || typed[0] === "help", `${file} names \`honsha-hub ${words}\``);
    }
  }
});

test("the plugin holds nothing of a person's home", () => {
  for (const name of ["projects.json", "machine", "lessons", "baselines", "honsha-hub.json"])
    assert.ok(!existsSync(join(PLUGIN_ROOT, name)), name);
});
