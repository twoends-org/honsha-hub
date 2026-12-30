// Tests of the baselines: which ones a project follows, and how its files stand against them.

import assert from "node:assert/strict";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { emptyHub, quiet, said, slashes, temporaryFolder } from "../../base/testing.ts";
import { apart, baseline, follow } from "./baseline.ts";
import { BASELINE, write } from "./baselines-testing.ts";
import { type Listed, NONE, readProjects, writeProjects } from "../../base/projects.ts";

function held(folder: string): string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .map((each) => {
      const path = join(each.parentPath, each.name);
      return each.isFile() ? `${path}: ${readFileSync(path, "utf8")}` : path;
    })
    .toSorted();
}

function manage(hub: string, from: string, ...names: string[]): void {
  const projects: Listed[] = names.map((name) => ({ name, path: slashes(join(from, name)), baselines: [] }));
  writeProjects(hub, projects);
}

function hubWith(...baselines: string[]): string {
  const hub = emptyHub();
  for (const name of baselines) mkdirSync(join(hub, "baselines", name), { recursive: true });
  return hub;
}

test("a project follows the baselines of the home that are given, in the place of those before, or none", () => {
  const hub = hubWith("typescript-7", "java-21", "a-plugin");
  const from = temporaryFolder();
  manage(hub, from, "shop", "blog");

  assert.equal(
    said((log) => follow(hub, "shop", ["typescript-7"], log)),
    "ok       shop follows the baseline typescript-7",
  );
  const followed = (): string[][] => readProjects(hub).map((each) => each.baselines);
  assert.deepEqual(followed(), [["typescript-7"], []]);
  follow(hub, "blog", ["java-21"], quiet);
  assert.equal(
    said((log) => follow(hub, "shop", ["java-21", "a-plugin"], log)),
    "ok       shop follows the baselines java-21, a-plugin",
  );
  assert.deepEqual(followed(), [["java-21", "a-plugin"], ["java-21"]]);
  assert.equal(
    said((log) => follow(hub, "shop", [], log)),
    "ok       shop follows no baseline",
  );
  assert.deepEqual(followed(), [[], ["java-21"]]);
  // A home that kept a second list is left with one here too.
  writeFileSync(join(hub, "projects.json"), '{"projects": [{"name": "blog"}], "beside": [{"name": "shop"}]}');
  follow(hub, "shop", ["typescript-7"], quiet);
  assert.deepEqual(JSON.parse(readFileSync(join(hub, "projects.json"), "utf8")), {
    projects: [{ name: "blog" }, { name: "shop", baselines: ["typescript-7"] }],
  });
});

test("a baseline that the home does not hold, or those that the project follows already, are refused, and the list stays", () => {
  const hub = hubWith("a-plugin", "typescript-7");
  // A file of the folder is no baseline.
  writeFileSync(join(hub, "baselines", "notes"), "");
  const from = temporaryFolder();
  manage(hub, from, "shop");
  follow(hub, "shop", ["typescript-7"], quiet);
  const before = readFileSync(join(hub, "projects.json"), "utf8");

  assert.throws(
    () => follow(hub, "blog", ["typescript-7"], quiet),
    /the home knows no project named blog: it knows shop/,
  );
  // A name is all that a baseline is given: no path reaches out of the folder of the baselines.
  assert.throws(
    () => follow(hub, "shop", ["../shop"], quiet),
    /"\.\.\/shop" is no name for a baseline: small letters, digits and hyphens make one/,
  );
  assert.throws(
    () => follow(hub, "shop", ["java-21"], quiet),
    /the home holds no baseline named java-21: it holds a-plugin, typescript-7/,
  );
  assert.throws(
    () => follow(hub, "shop", ["notes"], quiet),
    /the home holds no baseline named notes: it holds a-plugin, typescript-7/,
  );
  assert.throws(() => follow(hub, "shop", ["typescript-7"], quiet), /shop follows the baseline typescript-7 already/);
  assert.throws(() => follow(hub, "shop", ["a-plugin", "typescript-7", "a-plugin"], quiet), /a-plugin is given twice/);
  assert.equal(readFileSync(join(hub, "projects.json"), "utf8"), before);

  // Their order says nothing.
  follow(hub, "shop", ["typescript-7", "a-plugin"], quiet);
  assert.throws(
    () => follow(hub, "shop", ["a-plugin", "typescript-7"], quiet),
    /shop follows the baselines typescript-7, a-plugin already/,
  );
  follow(hub, "shop", [], quiet);
  assert.throws(() => follow(hub, "shop", [], quiet), /shop follows no baseline already/);

  const bare = emptyHub();
  manage(bare, from, "shop");
  assert.throws(
    () => follow(bare, "shop", ["typescript-7"], quiet),
    /the home holds no baseline named typescript-7: it holds none/,
  );
});

test("a home with no project says so", () => {
  assert.equal(
    said((log) => baseline(emptyHub(), log)),
    NONE,
  );
});

test("each project is held against each of its baselines, file by file, and nothing is written", () => {
  const hub = emptyHub();
  write(join(hub, "baselines", "ts-7"), BASELINE);
  mkdirSync(join(hub, "baselines", "java-21"));
  write(join(hub, "baselines", "a-plugin"), { "rules.md": "- A rule.\n" });
  const from = temporaryFolder();
  const crlf = Object.entries(BASELINE).map(([file, text]) => [file, text.replaceAll("\n", "\r\n")]);
  write(join(from, "same"), { ...Object.fromEntries(crlf), "README.md": "mine\n" });
  // The second is much longer than the baseline's, and is not read whole.
  write(join(from, "apart"), {
    ".gitattributes": "* text=auto\n",
    "config/lint.json": BASELINE["config/lint.json"].repeat(9),
  });
  mkdirSync(join(from, "apart", "tsconfig.json"));
  // A project whose `config` is a file, where the baseline's is a folder.
  write(join(from, "flat"), {
    ".gitattributes": BASELINE[".gitattributes"],
    "tsconfig.json": BASELINE["tsconfig.json"],
    config: "",
  });
  for (const name of ["loose", "gone", "lost"]) mkdirSync(join(from, name));

  write(join(from, "half"), BASELINE);

  manage(hub, from, "same", "apart", "flat", "loose", "gone", "lost", "half");
  for (const name of ["same", "flat", "gone"]) follow(hub, name, ["ts-7"], quiet);
  for (const name of ["apart", "half"]) follow(hub, name, ["ts-7", "a-plugin"], quiet);
  follow(hub, "lost", ["java-21"], quiet);
  rmSync(join(hub, "baselines", "java-21"), { recursive: true });
  rmSync(join(from, "gone"), { recursive: true });

  const before = [held(hub), held(from)];
  assert.equal(
    said((log) => baseline(hub, log)),
    [
      "ok       same, ts-7",
      "wrong    apart, ts-7: .gitattributes differs; config/lint.json differs; tsconfig.json is missing",
      "wrong    apart, a-plugin: rules.md is missing",
      "wrong    flat, ts-7: config/lint.json is missing",
      "off      loose follows no baseline",
      `missing  gone, ts-7: the folder ${slashes(join(from, "gone"))} is not there`,
      "wrong    lost, java-21: the home holds no baseline of that name",
      "ok       half, ts-7",
      "wrong    half, a-plugin: rules.md is missing",
    ].join("\n"),
  );
  assert.deepEqual([held(hub), held(from)], before);
});

test("each file that is apart is said by itself, and of more than 50 how many are left out and where all are", () => {
  const hub = emptyHub();
  const names = Array.from({ length: 52 }, (_, at) => `rules/${String(at).padStart(2, "0")}.md`);
  write(join(hub, "baselines", "many"), Object.fromEntries(names.map((name) => [name, "- A rule.\n"])));
  const project = { name: "shop", path: null, baselines: ["none", "many"] };
  const texts = (folder: string): string[] =>
    apart(hub, project, folder).map(({ word, text }) => (assert.equal(word, "wrong"), text));
  const folder = temporaryFolder();
  const missing = names.map((name) => `${name} is missing, which the baseline many holds`);
  assert.deepEqual(texts(folder), [
    "the home holds no baseline named none, which the project follows",
    "2 lines before these are left out: `honsha-hub baseline` prints them all",
    ...missing.slice(2),
  ]);
  write(folder, { ...Object.fromEntries(names.map((name) => [name, "- A rule.\n"])), "rules/00.md": "- Mine.\n" });
  assert.deepEqual(texts(folder), [
    "the home holds no baseline named none, which the project follows",
    "rules/00.md differs from the baseline many",
  ]);
});
