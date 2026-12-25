// Tests of the baselines: which project follows one, and how its files stand against it.

import assert from "node:assert/strict";
import { mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { quiet, said, slashes, temporaryFolder } from "../../base/testing.ts";
import { baseline, follow } from "./baseline.ts";
import { standing } from "./baselines.ts";
import { type Listed, NONE, readLists, writeLists } from "../../base/projects.ts";

/** Writes files in a folder, each by its path from there. */
function write(folder: string, files: Record<string, string>): void {
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, file)), { recursive: true });
    writeFileSync(join(folder, file), text);
  }
}

const BASELINE = {
  ".gitattributes": "* text=auto eol=lf\n",
  "config/lint.json": '{\n  "rules": {}\n}\n',
  "tsconfig.json": '{\n  "strict": true\n}\n',
};

/** Every file under a folder, with its text: what a command that writes nothing leaves as it was. */
function held(folder: string): string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .map((each) => {
      const path = join(each.parentPath, each.name);
      return each.isFile() ? `${path}: ${readFileSync(path, "utf8")}` : path;
    })
    .toSorted();
}

/** Has a home manage projects, each a folder of its name in `from`. */
function manage(hub: string, from: string, ...names: string[]): void {
  const projects: Listed[] = names.map((name) => ({ name, path: slashes(join(from, name)) }));
  writeLists(hub, { projects, beside: [] });
}

/** A home that holds these baselines, each a folder of `baselines/`. */
function hubWith(...baselines: string[]): string {
  const hub = temporaryFolder();
  for (const name of baselines) mkdirSync(join(hub, "baselines", name), { recursive: true });
  return hub;
}

test("a file that a project holds through a symbolic link is missing there, whatever the link leads to", () => {
  const [baselineOf, elsewhere, project] = [temporaryFolder(), temporaryFolder(), temporaryFolder()];
  write(baselineOf, BASELINE);
  write(elsewhere, BASELINE);
  write(project, BASELINE);
  assert.deepEqual(standing(baselineOf, project), []);
  rmSync(join(project, "config"), { recursive: true });
  // Windows lets every user make a link to a folder of this kind, and only some make one to a file.
  symlinkSync(join(elsewhere, "config"), join(project, "config"), "junction");
  assert.deepEqual(standing(baselineOf, project), [["config/lint.json", "missing"]]);
  if (process.platform === "win32") return;
  rmSync(join(project, "tsconfig.json"));
  symlinkSync(join(elsewhere, "tsconfig.json"), join(project, "tsconfig.json"));
  assert.deepEqual(standing(baselineOf, project), [
    ["config/lint.json", "missing"],
    ["tsconfig.json", "missing"],
  ]);
});

test("a project follows a baseline of the home, another in its place, or none", () => {
  const hub = hubWith("typescript-7", "java-21");
  const from = temporaryFolder();
  manage(hub, from, "shop", "blog");

  assert.equal(
    said((log) => follow(hub, "shop", "typescript-7", log)),
    "ok       shop follows the baseline typescript-7",
  );
  const followed = (): (string | undefined)[] => readLists(hub).projects.map((each) => each.baseline);
  assert.deepEqual(followed(), ["typescript-7", undefined]);
  follow(hub, "blog", "java-21", quiet);
  follow(hub, "shop", "java-21", quiet);
  assert.deepEqual(followed(), ["java-21", "java-21"]);
  assert.equal(
    said((log) => follow(hub, "shop", undefined, log)),
    "ok       shop follows no baseline",
  );
  assert.deepEqual(followed(), [undefined, "java-21"]);
  // What stands beside the projects follows one as they do.
  const { projects } = readLists(hub);
  writeLists(hub, { projects: [], beside: projects });
  follow(hub, "shop", "typescript-7", quiet);
  assert.deepEqual(
    readLists(hub).beside.map((each) => each.baseline),
    ["typescript-7", "java-21"],
  );
});

test("a baseline that the home does not hold, or that the project follows already, is refused, and the list stays", () => {
  const hub = hubWith("typescript-7");
  // A file of the folder is no baseline.
  writeFileSync(join(hub, "baselines", "notes"), "");
  const from = temporaryFolder();
  manage(hub, from, "shop");
  follow(hub, "shop", "typescript-7", quiet);
  const before = readFileSync(join(hub, "projects.json"), "utf8");

  assert.throws(
    () => follow(hub, "blog", "typescript-7", quiet),
    /the home knows no project named blog: it knows shop/,
  );
  // A name is all that a baseline is given: no path reaches out of the folder of the baselines.
  assert.throws(
    () => follow(hub, "shop", "../shop", quiet),
    /"\.\.\/shop" is no name for a baseline: small letters, digits and hyphens make one/,
  );
  assert.throws(
    () => follow(hub, "shop", "java-21", quiet),
    /the home holds no baseline named java-21: it holds typescript-7/,
  );
  assert.throws(
    () => follow(hub, "shop", "notes", quiet),
    /the home holds no baseline named notes: it holds typescript-7/,
  );
  assert.throws(() => follow(hub, "shop", "typescript-7", quiet), /shop follows typescript-7 already/);
  assert.equal(readFileSync(join(hub, "projects.json"), "utf8"), before);

  follow(hub, "shop", undefined, quiet);
  assert.throws(() => follow(hub, "shop", undefined, quiet), /shop follows no baseline already/);

  const bare = temporaryFolder();
  manage(bare, from, "shop");
  assert.throws(
    () => follow(bare, "shop", "typescript-7", quiet),
    /the home holds no baseline named typescript-7: it holds none/,
  );
});

test("a home with no project says so", () => {
  assert.equal(
    said((log) => baseline(temporaryFolder(), log)),
    NONE,
  );
});

test("each project is held against its baseline, file by file, and nothing is written", () => {
  const hub = temporaryFolder();
  write(join(hub, "baselines", "ts-7"), BASELINE);
  mkdirSync(join(hub, "baselines", "java-21"));
  const from = temporaryFolder();
  // The baseline's texts with the line ends of Windows, and a file of the project's own beside them.
  const crlf = Object.entries(BASELINE).map(([file, text]) => [file, text.replaceAll("\n", "\r\n")]);
  write(join(from, "same"), { ...Object.fromEntries(crlf), "README.md": "mine\n" });
  // A file with another text, one much longer than the baseline's, and a folder in the place of a file.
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

  manage(hub, from, "same", "apart", "flat", "loose", "gone", "lost");
  for (const name of ["same", "apart", "flat", "gone"]) follow(hub, name, "ts-7", quiet);
  // A baseline that the home held once, and holds no longer.
  follow(hub, "lost", "java-21", quiet);
  rmSync(join(hub, "baselines", "java-21"), { recursive: true });
  rmSync(join(from, "gone"), { recursive: true });

  const before = [held(hub), held(from)];
  assert.equal(
    said((log) => baseline(hub, log)),
    [
      "ok       same, ts-7",
      "wrong    apart, ts-7: .gitattributes differs; config/lint.json differs; tsconfig.json is missing",
      "wrong    flat, ts-7: config/lint.json is missing",
      "off      loose follows no baseline",
      `missing  gone: the folder ${slashes(join(from, "gone"))} is not there`,
      "wrong    lost: the home holds no baseline named java-21",
    ].join("\n"),
  );
  assert.deepEqual([held(hub), held(from)], before);
});
