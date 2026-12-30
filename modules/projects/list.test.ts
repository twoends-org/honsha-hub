// Tests of the list of the projects: how it is read, and how a project comes and goes.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  linkSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join, sep } from "node:path";
import { test } from "node:test";
import { FORMAT, HUB_FILE, readSettings } from "../../base/hub.ts";
import { NONE, readProjects } from "../../base/projects.ts";
import { emptyHub, git, quiet, refusal, repository, said, slashes, temporaryFolder } from "../../base/testing.ts";
import { projects, projectsAdd, projectsRemove } from "./list.ts";
import module from "./module.ts";

function written(hub: string): unknown {
  const read = (file: string): object => JSON.parse(readFileSync(join(hub, file), "utf8")) as object;
  return { ...read("projects.json"), folders: read("folders.json") };
}

function folders(...names: string[]): { from: string; path: (name: string) => string } {
  const from = temporaryFolder();
  for (const name of names) mkdirSync(join(from, name));
  return { from, path: (name) => slashes(join(from, name)) };
}

const WATCHED =
  "Once it has joined Honsha, `honsha host` in that folder says which settings of its host are still to turn on, as the " +
  "warnings of vulnerable dependencies.";

test("a home with no list manages no project, and saying so writes nothing", () => {
  const hub = emptyHub();
  assert.equal(
    said((log) => projects(hub, log)),
    NONE,
  );
  assert.ok(!existsSync(join(hub, "projects.json")), "listing the projects wrote the list");
});

test("a folder is added by its whole path, under its own name or under the one given", () => {
  const hub = emptyHub();
  const { from, path } = folders("shop", "Old Site");

  const added = said((log) => projectsAdd(hub, from, { folder: join("shop", "..", "shop") + sep }, log));
  assert.equal(added, `ok       the home manages shop, ${path("shop")}\n${WATCHED}`);

  projectsAdd(hub, from, { folder: path("Old Site"), name: "old-site" }, quiet);
  assert.deepEqual(written(hub), {
    projects: [{ name: "shop" }, { name: "old-site" }],
    folders: { shop: path("shop"), "old-site": path("Old Site") },
  });
  assert.equal(
    said((log) => projects(hub, log)),
    [`shop      ${path("shop")}`, `old-site  ${path("Old Site")}`].join("\n"),
  );
});

test("what cannot be a project of the list is refused, and the list stays what it was", (context) => {
  const hub = emptyHub();
  const { from, path } = folders("shop", "Old Site", "other", "handed");
  writeFileSync(join(from, "a-file"), "");
  projectsAdd(hub, from, { folder: "shop" }, quiet);
  const before = readFileSync(join(hub, "projects.json"), "utf8");

  // A folder that someone handed over, whose configuration has git start a program of theirs.
  repository(path("handed"));
  git(path("handed"), "config", "core.sshCommand", "a-command");
  assert.throws(
    () => projectsAdd(hub, from, { folder: "handed" }, quiet),
    /^Error: git is not run in \S+\/handed: the configuration in its \.git sets "core\.sshcommand", /,
  );
  // One whose configuration cannot be read is not taken in unseen.
  writeFileSync(join(path("handed"), ".git", "config"), "[core\n");
  assert.throws(
    () => projectsAdd(hub, from, { folder: "handed" }, quiet),
    /^Error: git cannot work in \S+\/handed, so what .+, clone its repository anew\. git says: fatal: bad config line 1 /,
  );
  // Nor one whose repository is another user's: git answers there for the person's configuration alone.
  writeFileSync(join(path("handed"), ".git", "config"), "[core]\nsshCommand = a-command\n");
  process.env.GIT_TEST_ASSUME_DIFFERENT_OWNER = "1";
  context.after(() => {
    delete process.env.GIT_TEST_ASSUME_DIFFERENT_OWNER;
  });
  assert.throws(
    () => projectsAdd(hub, from, { folder: "handed" }, quiet),
    /^Error: git cannot work in \S+\/handed, so what .+, clone its repository anew\. git says: fatal: detected dubious ownership /,
  );
  delete process.env.GIT_TEST_ASSUME_DIFFERENT_OWNER;
  assert.throws(() => projectsAdd(hub, from, { folder: "" }, quiet), /what it was given is empty/);
  assert.throws(
    () => projectsAdd(hub, from, { folder: "other", name: "-other" }, quiet),
    /"-other" is no name for a project/,
  );
  assert.throws(() => projectsAdd(hub, from, { folder: "nowhere" }, quiet), /nowhere is no folder/);
  assert.throws(() => projectsAdd(hub, from, { folder: "a-file" }, quiet), /a-file is no folder/);
  assert.throws(
    () => projectsAdd(hub, from, { folder: "Old Site" }, quiet),
    /"Old Site" is no name for a project: small letters, digits and hyphens.+projects add <folder> <name>/s,
  );
  assert.throws(
    () => projectsAdd(hub, from, { folder: "other", name: "Not-A-Name" }, quiet),
    /"Not-A-Name" is no name for a project/,
  );
  assert.throws(
    () => projectsAdd(hub, from, { folder: "other", name: "shop" }, quiet),
    /the home knows a project named shop already/,
  );
  assert.throws(
    () => projectsAdd(hub, from, { folder: path("shop") + sep, name: "shop-again" }, quiet),
    /the home knows that folder already, as shop/,
  );

  assert.equal(readFileSync(join(hub, "projects.json"), "utf8"), before);
});

test("a project is removed by its name, and its folder is left alone", () => {
  const hub = emptyHub();
  const { from, path } = folders("shop", "blog");
  projectsAdd(hub, from, { folder: "shop" }, quiet);
  projectsAdd(hub, from, { folder: "blog" }, quiet);

  assert.equal(
    said((log) => projectsRemove(hub, "shop", log)),
    `ok       the home no longer looks at shop: its folder is left as it is`,
  );
  assert.deepEqual(written(hub), { projects: [{ name: "blog" }], folders: { blog: path("blog") } });
  assert.ok(existsSync(join(from, "shop")), "removing a project from the list removed its folder");

  assert.throws(() => projectsRemove(hub, "shop", quiet), /the home knows no project named shop: it knows blog/);
  projectsRemove(hub, "blog", quiet);
  assert.deepEqual(written(hub), { projects: [], folders: {} });
  assert.throws(() => projectsRemove(hub, "blog", quiet), /the home knows no project named blog: it knows none/);
});

test("a list that an editor saved with the mark of its encoding is read as it is", () => {
  const hub = emptyHub();
  const { path } = folders("shop");
  const saved = (file: string, held: object): void => writeFileSync(join(hub, file), `\uFEFF${JSON.stringify(held)}`);
  saved("projects.json", { projects: [{ name: "shop" }] });
  saved("folders.json", { shop: path("shop") });
  assert.equal(
    said((log) => projects(hub, log)),
    `shop  ${path("shop")}`,
  );
});

test("a list that a hand broke is refused with what is wrong in it, by every command", () => {
  const hub = emptyHub();
  const { from } = folders("shop");
  const broken: [string, RegExp][] = [
    ["{", /projects\.json is not JSON/],
    ["[]", /projects\.json holds no list under `projects`/],
    ['{"projects": [{"baseline": "x"}]}', /projects\.json: the project 1 lacks its `name`/],
    ['{"projects": [{"name": "Shop"}]}', /projects\.json: "Shop" is no name for a project/],
    ['{"projects": [{"name": "shop"}, {"name": "shop"}]}', /projects\.json names shop twice/],
    ['{"projects": [{"name": "shop"}], "beside": [{"name": "shop"}]}', /projects\.json names shop twice/],
    ['{"projects": [], "beside": {}}', /projects\.json holds something else than a list under `beside`/],
    // A command that rewrote the file would drop a key that the plugin does not know. A path is one machine's alone,
    // and is not said in this file.
    ['{"projects": [], "comment": "x"}', /projects\.json holds `comment`, which honsha-hub does not know/],
    [
      '{"projects": [{"name": "shop", "note": "y"}]}',
      /projects\.json: the project 1 holds `note`, which honsha-hub does not know/,
    ],
    [
      '{"projects": [{"name": "shop", "path": "/x"}]}',
      /projects\.json: the project 1 holds `path`, which honsha-hub does not know/,
    ],
    // A baseline is a folder of the home's, which a name and nothing else reaches.
    [
      '{"projects": [{"name": "shop", "baseline": "../x"}]}',
      /projects\.json: a baseline of shop is no name: small letters, digits and hyphens make one/,
    ],
    [
      '{"projects": [{"name": "shop", "baseline": 7}]}',
      /projects\.json: a baseline of shop is no name: small letters, digits and hyphens make one/,
    ],
    [
      '{"projects": [{"name": "shop", "baselines": ["typescript-7", "../x"]}]}',
      /projects\.json: a baseline of shop is no name: small letters, digits and hyphens make one/,
    ],
    ['{"projects": [{"name": "shop", "baselines": "x"}]}', /projects\.json: the baselines of shop are no list/],
    ['{"projects": [{"name": "shop", "baselines": null}]}', /projects\.json: the baselines of shop are no list/],
    ['{"projects": [{"name": "shop", "baselines": ["x", "x"]}]}', /projects\.json: shop names the baseline x twice/],
    [
      '{"projects": [{"name": "shop", "baseline": "x", "baselines": ["x"]}]}',
      /projects\.json: the project 1 holds `baselines`, which honsha-hub does not know/,
    ],
  ];
  for (const [text, wrong] of broken) {
    writeFileSync(join(hub, "projects.json"), text);
    assert.throws(() => projects(hub, quiet), wrong);
    assert.throws(() => projectsAdd(hub, from, { folder: "shop", name: "another" }, quiet), wrong);
    assert.throws(() => projectsRemove(hub, "shop", quiet), wrong);
    assert.equal(readFileSync(join(hub, "projects.json"), "utf8"), text);
  }
});

const settingsOf = (format: number): object => ({ format, modulesOff: ["backlog"] });

test("a home of the form 1 is read as it is, and brought to the last one by the first command that writes its list", () => {
  const hub = emptyHub(["backlog"]);
  const { from, path } = folders("shop", "blog");
  writeFileSync(join(hub, HUB_FILE), JSON.stringify(settingsOf(1)));
  writeFileSync(join(hub, "projects.json"), '{"projects": [{"name": "shop", "baseline": "typescript-7"}]}');
  assert.deepEqual(readProjects(hub), [{ name: "shop", path: null, baselines: ["typescript-7"] }]);
  assert.deepEqual(readSettings(hub), settingsOf(1));

  projectsAdd(hub, from, { folder: "blog" }, quiet);
  assert.deepEqual(written(hub), {
    projects: [{ name: "shop", baselines: ["typescript-7"] }, { name: "blog" }],
    folders: { blog: path("blog") },
  });
  assert.deepEqual(readSettings(hub), settingsOf(FORMAT));
});

/** As a home was written while it kept two lists. */
const TWO_LISTS =
  '{"projects": [{"name": "shop"}], "beside": [{"name": "a-tool", "baselines": ["typescript-7"]}, {"name": "gone"}]}';

test("a home that holds a second list is read as one of projects alone, with nothing lost and nothing written", () => {
  const hub = emptyHub();
  const { path } = folders("shop", "a-tool");
  const places = JSON.stringify({ "a-tool": path("a-tool"), shop: path("shop") });
  writeFileSync(join(hub, "projects.json"), TWO_LISTS);
  writeFileSync(join(hub, "folders.json"), places);
  assert.deepEqual(readProjects(hub), [
    { name: "shop", path: path("shop"), baselines: [] },
    { name: "a-tool", path: path("a-tool"), baselines: ["typescript-7"] },
    { name: "gone", path: null, baselines: [] },
  ]);
  assert.equal(
    said((log) => projects(hub, log)),
    [
      `shop    ${path("shop")}`,
      `a-tool  ${path("a-tool")}`,
      "gone    (its folder on this machine is not said: `honsha-hub projects add <folder> <name>` says it)",
    ].join("\n"),
  );
  assert.equal(readFileSync(join(hub, "projects.json"), "utf8"), TWO_LISTS);
  assert.equal(readFileSync(join(hub, "folders.json"), "utf8"), places);
});

test("a home that holds a second list is left with one by each command that writes it, in the form that it has", () => {
  const { from, path } = folders("a-tool", "blog");
  const tool = { name: "a-tool", baselines: ["typescript-7"] };
  const [shop, gone] = [{ name: "shop" }, { name: "gone" }];
  const here = { "a-tool": path("a-tool") };
  for (const [write, projectsLeft, foldersLeft] of [
    [
      (hub: string) => projectsAdd(hub, from, { folder: "blog" }, quiet),
      [shop, tool, gone, { name: "blog" }],
      { ...here, blog: path("blog") },
    ],
    [
      (hub: string) => projectsAdd(hub, from, { folder: "blog", name: "gone" }, quiet),
      [shop, tool, gone],
      { ...here, gone: path("blog") },
    ],
    [(hub: string) => projectsRemove(hub, "gone", quiet), [shop, tool], here],
  ] as const) {
    const hub = emptyHub();
    writeFileSync(join(hub, "projects.json"), TWO_LISTS);
    writeFileSync(join(hub, "folders.json"), JSON.stringify(here));
    write(hub);
    assert.deepEqual(written(hub), { projects: projectsLeft, folders: foldersLeft });
    assert.equal(readSettings(hub).format, 2);
  }
});

test("on another machine the projects are the same, and each says once where it is there", () => {
  const hub = emptyHub();
  const { from, path } = folders("shop", "moved", "a-tool", "other");
  writeFileSync(
    join(hub, "projects.json"),
    '{"projects": [{"name": "shop", "baselines": ["typescript-7"]}, {"name": "a-tool"}]}',
  );
  assert.match(
    said((log) => projects(hub, log)),
    /^shop {4}\(its folder on this machine is not said: `honsha-hub projects add <folder> <name>` says it\)$/m,
  );
  assert.equal(
    said((log) => projectsAdd(hub, from, { folder: "shop" }, log)),
    `ok       shop is ${path("shop")} on this machine\n${WATCHED}`,
  );
  projectsAdd(hub, from, { folder: "a-tool" }, quiet);
  const same = { projects: [{ name: "shop", baselines: ["typescript-7"] }, { name: "a-tool" }] };
  assert.deepEqual(written(hub), { ...same, folders: { shop: path("shop"), "a-tool": path("a-tool") } });
  // A folder that is there is not taken from its project; one that is gone is, as where the person moved it.
  assert.throws(() => projectsAdd(hub, from, { folder: "moved", name: "shop" }, quiet), /knows a project named shop/);
  rmSync(join(from, "shop"), { recursive: true });
  projectsAdd(hub, from, { folder: "moved", name: "shop" }, quiet);
  assert.deepEqual(written(hub), { ...same, folders: { shop: path("moved"), "a-tool": path("a-tool") } });
  // What this machine was told of a project that another took out is read by nothing.
  writeFileSync(join(hub, "projects.json"), '{"projects": []}');
  assert.deepEqual(readProjects(hub), []);
  writeFileSync(join(hub, "folders.json"), '{"shop": "x/y"}');
  assert.throws(
    () => projects(hub, quiet),
    /^Error: folders\.json holds what is no whole path\. It is this machine's alone, in the home's folder: delete it, /,
  );
});

test("a `folders.json` that is in the repository of the home is read by nothing, in other capitals too", () => {
  const hub = emptyHub();
  const { from, path } = folders("shop");
  repository(hub);
  projectsAdd(hub, from, { folder: "shop" }, quiet);
  const listed = `shop  ${path("shop")}`;
  assert.equal(
    said((log) => projects(hub, log)),
    listed,
  );
  const refused = (taken: string): { message: string } => ({
    message:
      "folders.json is in the repository of the home, and nothing is read from it: it says where the projects are on one " +
      "machine alone, and a commit may have written another's over this one's. The person takes it out, with " +
      `${taken} in ${slashes(hub)} and a commit, and says where each project is here with ` +
      "`honsha-hub projects add <folder> <name>`",
  });
  const text = git(hub, "hash-object", "-w", join(hub, "folders.json"));
  // The last two open as `folders.json` on some disks of a Mac.
  for (const [name, pattern] of [
    ["folders.json", "folders.json"],
    ["Folders.JSON", "Folders.JSON"],
    ["folder\u017f.json", "folder??.json"],
    ["folders\u200c.json", "folders???.json"],
  ] as const) {
    git(hub, "update-index", "--add", "--cacheinfo", `100644,${text},${name}`);
    const taken = refused(`\`git rm --force -- "${pattern}"\``);
    assert.throws(() => projects(hub, quiet), taken);
    assert.throws(() => projectsAdd(hub, from, { folder: "shop" }, quiet), taken);
    git(hub, "rm", "--quiet", "--cached", "--", pattern);
    assert.equal(
      said((log) => projects(hub, log)),
      listed,
    );
  }
});

test("a file of the home's repository that the system opens as `folders.json` is found by the file, and not by its name", () => {
  const hub = emptyHub();
  const { from, path } = folders("shop");
  repository(hub);
  projectsAdd(hub, from, { folder: "shop" }, quiet);
  // This stands for the names that a system has for a file besides its own, as the short ones of Windows.
  const name = "a $(second) name.json";
  linkSync(join(hub, "folders.json"), join(hub, name));
  const listed = `shop  ${path("shop")}`;
  assert.equal(
    said((log) => projects(hub, log)),
    listed,
  );
  git(hub, "add", name);
  const why = refusal(() => projects(hub, quiet));
  const [, pattern = ""] = / with `git rm --force -- "([^"]+)"` in /.exec(why) ?? [];
  assert.equal(pattern, "a???second??name.json");
  git(hub, "rm", "--quiet", "--force", "--", pattern);
  assert.equal(
    said((log) => projects(hub, log)),
    listed,
  );
});

test("a home of many files is read as any other", () => {
  const hub = emptyHub();
  const { from, path } = folders("shop");
  repository(hub);
  projectsAdd(hub, from, { folder: "shop" }, quiet);
  const text = git(hub, "hash-object", "-w", join(hub, "projects.json"));
  const files = Array.from({ length: 6000 }, (_, at) => `100644 ${text}\tlessons/${"a".repeat(200)}-${at}.md\n`);
  assert.equal(spawnSync("git", ["update-index", "--index-info"], { cwd: hub, input: files.join("") }).status, 0);
  assert.equal(
    said((log) => projects(hub, log)),
    `shop  ${path("shop")}`,
  );
});

test("where git cannot say whether the home's repository holds `folders.json`, the file is not read", () => {
  const hub = emptyHub();
  const { from } = folders("shop");
  repository(hub);
  projectsAdd(hub, from, { folder: "shop" }, quiet);
  writeFileSync(join(hub, ".git", "config"), "[core\n");
  assert.throws(
    () => projects(hub, quiet),
    /^Error: git did not say whether folders\.json is in the repository of \S+: fatal: bad config line 1 /,
  );
});

test("the folders of a machine are in no commit of the home: a line of `.gitignore` leaves them out", () => {
  const hub = emptyHub();
  repository(hub);
  writeFileSync(join(hub, ".gitignore"), "/mine");
  assert.deepEqual(module.begins?.(hub), [
    "changed  .gitignore, which leaves out folders.json",
    "created  projects.json",
  ]);
  assert.equal(readFileSync(join(hub, ".gitignore"), "utf8"), "/mine\n/folders.json\n");
  assert.equal(git(hub, "ls-files", "--others", "--exclude-standard"), ".gitignore\nhonsha-hub.json\nprojects.json");
  assert.deepEqual(module.begins?.(hub), ["kept     .gitignore", "kept     projects.json"]);
});

test("the list, also of a project that is added, and the line of `.gitignore` are written through no link", () => {
  const elsewhere = temporaryFolder();
  for (const name of ["projects.json", "folders.json", ".gitignore"]) {
    const hub = emptyHub();
    // Windows lets every user make a link to a folder of this kind, and only some make one to a file.
    symlinkSync(join(elsewhere, "not-there"), join(hub, name), "junction");
    const refused = {
      message:
        `${name} in the home, ${slashes(hub)}, is a symbolic link, and nothing is read or written through one: the person looks ` +
        "at where it leads, and deletes it or puts a file or a folder in its place",
    };
    assert.throws(() => module.begins?.(hub), refused);
    if (name === ".gitignore") continue;
    const project = temporaryFolder();
    repository(project);
    assert.throws(() => projectsAdd(hub, hub, { folder: project, name: "shop" }, quiet), refused);
  }
  assert.deepEqual(readdirSync(elsewhere), []);
});

test("the list and the folders are read through no link, and not taken for empty where the link leads nowhere", () => {
  for (const name of ["projects.json", "folders.json"]) {
    const hub = emptyHub();
    if (name === "folders.json") writeFileSync(join(hub, "projects.json"), '{"projects": []}');
    symlinkSync(join(temporaryFolder(), "not-there"), join(hub, name), "junction");
    const why = refusal(() => readProjects(hub));
    assert.ok(why.startsWith(`${name} in the home, `) && why.includes(" and nothing is read or written "), why);
  }
});

test(
  "a file of the home that is a link to a file is refused, and nothing of what that one holds is said",
  // Windows lets only some users make one.
  { skip: process.platform === "win32" },
  () => {
    const elsewhere = join(temporaryFolder(), "a-file");
    writeFileSync(elsewhere, "of-another-folder");
    for (const [name, read] of [
      ["projects.json", readProjects],
      ["folders.json", readProjects],
      [HUB_FILE, readSettings],
    ] as const) {
      const hub = temporaryFolder();
      if (name === "folders.json") writeFileSync(join(hub, "projects.json"), '{"projects": []}');
      symlinkSync(elsewhere, join(hub, name));
      const why = refusal(() => read(hub));
      assert.ok(why.startsWith(`${name} in the home, `) && !why.includes("of-a"), why);
    }
  },
);

test(
  "a `.gitignore` that is a link to a file is refused, with the line in that file too, and the file stays as it is",
  // Windows lets only some users make one.
  { skip: process.platform === "win32" },
  () => {
    for (const text of ["of another folder\n", "/folders.json\n"]) {
      const [hub, elsewhere] = [temporaryFolder(), join(temporaryFolder(), "a-file")];
      writeFileSync(elsewhere, text);
      symlinkSync(elsewhere, join(hub, ".gitignore"));
      assert.throws(() => module.begins?.(hub), /\.gitignore in the home, .+, is a symbolic link, /);
      assert.equal(readFileSync(elsewhere, "utf8"), text);
    }
  },
);
