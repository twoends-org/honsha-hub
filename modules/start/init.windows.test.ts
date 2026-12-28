// Tests of where no home is made, also where a link leads there, and of what `init` does with a link in the home:
// Windows makes one in its own way. The user's home directory is the tests' own.

import assert from "node:assert/strict";
import { existsSync, mkdirSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { delimiter, join, resolve } from "node:path";
import { test } from "node:test";
import { machine, run } from "../../base/cli-testing.ts";
import { HUB_FILE, placeFile } from "../../base/hub.ts";
import { honshaThat, quiet, refusal, said, slashes, temporaryFolder } from "../../base/testing.ts";
import { init } from "./init.ts";

process.env.PATH = `${honshaThat("")}${delimiter}${process.env.PATH}`;

const make = (root: string): void => init(temporaryFolder(), root, [], quiet);

const refusedAsUsers = (root: string): void =>
  assert.equal(
    refusal(() => make(root)),
    `${slashes(resolve(root))} is the user's home directory, or holds it, with all that the user keeps there: a home ` +
      "is a folder of its own, beside the projects",
  );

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

test("no home is made of the user's home directory, or of a folder that holds it, and one below it is made", () => {
  const users = join(temporaryFolder(), "users");
  const user = join(users, "someone");
  mkdirSync(user, { recursive: true });
  const links = temporaryFolder();
  const link = join(links, "a-link");
  symlinkSync(user, link, "junction");
  const { HOME: home, USERPROFILE: profile } = process.env;
  try {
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

test("settings of the home that are a link are refused before anything is written, and nothing is made where it leads", () => {
  for (const elsewhere of [join(temporaryFolder(), "not-there"), temporaryFolder()]) {
    const root = temporaryFolder();
    symlinkSync(elsewhere, join(root, HUB_FILE), "junction");
    const before = existsSync(elsewhere);
    assert.equal(
      refusal(() => make(root)),
      `${HUB_FILE} in the home, ${slashes(root)}, is a symbolic link, and nothing is read or written through one: the person looks ` +
        "at where it leads, and deletes it or puts a file or a folder in its place",
    );
    assert.deepEqual([readdirSync(root), existsSync(elsewhere)], [[HUB_FILE], before]);
    if (before) assert.deepEqual(readdirSync(elsewhere), []);
  }
});

test("a document of the home that is a link is kept and said to be one, and nothing is written where it leads", () => {
  const [root, elsewhere, nowhere] = [temporaryFolder(), temporaryFolder(), join(temporaryFolder(), "not-there")];
  symlinkSync(elsewhere, join(root, "README.md"), "junction");
  symlinkSync(nowhere, join(root, "CLAUDE.md"), "junction");
  const lines = said((log) => init(temporaryFolder(), root, [], log)).split("\n");
  for (const name of ["README.md", "CLAUDE.md"])
    assert.ok(
      lines.includes(`kept     ${name}, a symbolic link: whether it leads to anything was not looked at`),
      lines.join("\n"),
    );
  assert.ok(lines.includes("created  accepted.md"), lines.join("\n"));
  assert.deepEqual(readdirSync(elsewhere), []);
  assert.ok(!existsSync(nowhere));
  rmSync(placeFile());
});

test("`status` says of each document of the home that is a link, and of no other", () => {
  const own = machine();
  symlinkSync(temporaryFolder(), join(own.hub, "accepted.md"), "junction");
  symlinkSync(join(temporaryFolder(), "not-there"), join(own.hub, "CLAUDE.md"), "junction");
  writeFileSync(join(own.hub, "README.md"), "# A home\n");
  const told = run(["status"], own).out.split("\n");
  assert.deepEqual(
    told.filter((each) => each.includes("a session that reads it")),
    ["CLAUDE.md", "accepted.md"].map(
      (name) =>
        `wrong    ${name} in the home is a symbolic link, and a session that reads it reads what stands where it leads: ` +
        "the person looks at where that is, and puts a file in its place",
    ),
  );
});
