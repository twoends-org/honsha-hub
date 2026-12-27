// Tests of where no home is made, also where a link leads there, and of what `init` does with a link in the home:
// Windows makes one in its own way. The user's home directory is the tests' own.

import assert from "node:assert/strict";
import { existsSync, mkdirSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { delimiter, join, resolve } from "node:path";
import { test } from "node:test";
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

test("a file of the home that is a link to nothing is refused before anything is written, and nothing is made where it leads", () => {
  const elsewhere = join(temporaryFolder(), "not-there");
  const refused = (root: string, name: string): void =>
    assert.equal(
      refusal(() => make(root)),
      `${name} in the home, ${slashes(root)}, is a symbolic link, and nothing is read or written through one: the person looks ` +
        "at where it leads, and deletes it or puts a file or a folder in its place",
    );
  for (const name of [HUB_FILE, "CLAUDE.md", "accepted.md"]) {
    const root = temporaryFolder();
    symlinkSync(elsewhere, join(root, name), "junction");
    refused(root, name);
    assert.deepEqual(readdirSync(root), [name]);
  }
  rmSync(placeFile(), { force: true });
  const home = join(temporaryFolder(), "home");
  make(home);
  rmSync(join(home, "accepted.md"));
  symlinkSync(elsewhere, join(home, "accepted.md"), "junction");
  refused(home, "accepted.md");
  assert.ok(!existsSync(elsewhere));
  rmSync(placeFile());
});

test("a document of the home that is a link to something is kept, and nothing is written where it leads", () => {
  const [root, elsewhere] = [temporaryFolder(), temporaryFolder()];
  symlinkSync(elsewhere, join(root, "README.md"), "junction");
  const lines = said((log) => init(temporaryFolder(), root, [], log)).split("\n");
  assert.ok(lines.includes("kept     README.md") && lines.includes("created  accepted.md"), lines.join("\n"));
  assert.deepEqual(readdirSync(elsewhere), []);
  rmSync(placeFile());
});
