// Tests of where no home is made, also where a link leads there, which Windows makes in its own way. The user's home
// directory is the tests' own.

import assert from "node:assert/strict";
import { existsSync, mkdirSync, readdirSync, symlinkSync, writeFileSync } from "node:fs";
import { delimiter, join, resolve } from "node:path";
import { test } from "node:test";
import { HUB_FILE, placeFile } from "../../base/hub.ts";
import { honshaThat, quiet, refusal, slashes, temporaryFolder } from "../../base/testing.ts";
import { init } from "./init.ts";

/** Has a `honsha` on the PATH that does nothing. */
process.env.PATH = `${honshaThat("")}${delimiter}${process.env.PATH}`;

const make = (root: string): void => init(temporaryFolder(), root, [], quiet);

/** Holds that `init` refuses a folder as the user's home directory, or one that holds it. */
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
