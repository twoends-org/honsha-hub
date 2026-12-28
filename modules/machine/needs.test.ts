// Tests of what a machine lacks of the home's list, on a PATH, a configuration of git and a gh of the tests' own.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { git, repository, temporaryFolder } from "../../base/testing.ts";
import ofMachine from "./module.ts";
import { accountsOf, needsLines } from "./needs.ts";

function homeThatNeeds(list: object | string): string {
  const root = temporaryFolder();
  mkdirSync(join(root, "machine"));
  writeFileSync(join(root, "machine", "needs.json"), typeof list === "string" ? list : JSON.stringify(list));
  return root;
}

const ghThatSays = (printed: string, status = 0, stream: "stdout" | "stderr" = "stdout"): string[] => [
  process.execPath,
  "-e",
  `process.${stream}.write(${JSON.stringify(printed)}); process.exitCode = ${status};`,
  "--",
];

const signedIn = (...accounts: [login: string, active: boolean, state?: string][]): string =>
  JSON.stringify({
    hosts: { "github.com": accounts.map(([login, active, state = "success"]) => ({ login, active, state })) },
  });

/** In the configuration of git that the tests have in place of the user's. */
const set = (key: string, value: string): unknown => spawnSync("git", ["config", "--global", key, value]);

const notAsked = (): never => assert.fail("gh was asked");

test("a home with no list, or whose list the machine keeps to, finds nothing to say", () => {
  assert.deepEqual(needsLines(temporaryFolder()), []);
  assert.deepEqual(needsLines(homeThatNeeds({})), []);
  assert.deepEqual(needsLines(homeThatNeeds({ programs: { node: "It runs the plugins.", git: "All needs it." } })), []);
});

test("a program that no folder of the PATH holds is missing, with the reason that the home gives", () => {
  const root = homeThatNeeds({ programs: { node: "It runs the plugins.", "no-such-program": "It is of a test." } });
  assert.deepEqual(needsLines(root), ["missing  no-such-program, which is not on the PATH: It is of a test."]);
});

test("a name or an address that git signs otherwise with is said, and the machine's own is not", () => {
  const root = homeThatNeeds({ git: { "user.name": "a $b", "user.email": "c" } });
  const opens = "The person writes it in what `git config --global --edit` opens";
  assert.deepEqual(needsLines(root), [
    `missing  git: \`user.name\`: the home has it as "a $b". ${opens}`,
    `missing  git: \`user.email\`: the home has it as "c". ${opens}`,
  ]);
  set("user.name", "a $b");
  set("user.email", "of-the-machine");
  assert.deepEqual(needsLines(root), [
    `wrong    git: \`user.email\` holds another value here: the home has it as "c". ${opens}`,
  ]);
  // A value may be in a file that the configuration includes.
  const included = join(temporaryFolder(), "more");
  writeFileSync(included, "[user]\n  email = c\n");
  set("include.path", included);
  assert.deepEqual(needsLines(root), []);
  // git goes by the last of two values.
  writeFileSync(included, "[user]\n  name = of-the-machine\n  email = c\n");
  assert.deepEqual(needsLines(root), [
    `wrong    git: \`user.name\` holds another value here: the home has it as "a $b". ${opens}`,
  ]);
});

test("where git cannot read the configuration, a value is not known and not called missing", (context) => {
  const before = process.env.GIT_CONFIG_GLOBAL;
  const broken = join(temporaryFolder(), "broken");
  writeFileSync(broken, "[user\n");
  process.env.GIT_CONFIG_GLOBAL = broken;
  context.after(() => {
    process.env.GIT_CONFIG_GLOBAL = before;
  });
  assert.deepEqual(needsLines(homeThatNeeds({ git: { "user.name": "a" } })), [
    "unknown  git: whether `user.name` is as the home has it",
  ]);
});

test("an account that gh lacks, whose sign-in is not confirmed, or that is not the one in use is said, and no other one", () => {
  const root = homeThatNeeds({ gh: ["agent", "person"] });
  const found = (...accounts: [string, boolean, string?][]): string[] =>
    needsLines(root, () => accountsOf(ghThatSays(signedIn(...accounts))));
  const [agent, person] = [["agent", true] as [string, boolean], ["person", false] as [string, boolean]];
  assert.deepEqual(found(person, agent), []);
  assert.deepEqual(found(agent), ["missing  gh: it is not signed in as person on github.com. `gh auth login`"]);
  const another = "wrong    gh: it works as another account than agent. `gh auth switch --user agent`";
  assert.deepEqual(found(["agent", false], ["person", true]), [another]);
  assert.deepEqual(found(["agent", false], person, ["of-the-machine", true]), [another]);
  // Why GitHub did not confirm one, as with no network, is gh's to say.
  for (const state of ["error", "timeout"])
    assert.deepEqual(found(agent, ["person", false, state]), [
      "unknown  gh: whether its sign-in as person on github.com holds: GitHub did not confirm it. `gh auth status`",
    ]);
  const none = "missing  gh: it is not signed in as ";
  assert.deepEqual(
    needsLines(root, () => accountsOf(ghThatSays('{"hosts":{}}'))).map((each) => each.startsWith(none)),
    [true, true],
  );
  assert.deepEqual(needsLines(homeThatNeeds({ gh: [] }), notAsked), []);
});

test("a gh that is not there, or that answers in no form that is known, is not known and stops nothing", () => {
  const root = homeThatNeeds({ gh: ["agent"], programs: { "no-such-program": "It is of a test." } });
  const lines = needsLines(root, () => accountsOf([join(temporaryFolder(), "no-gh")]));
  assert.match(lines.join("\n"), /^missing {2}no-such-program, .+\nunknown {2}the accounts of gh: .*ENOENT/);
  for (const gh of [
    ghThatSays("of no form", 1),
    ghThatSays('{"hosts":{"github.com":3}}', 1),
    ghThatSays("unknown flag: --hostname\n", 1, "stderr"),
  ])
    assert.deepEqual(accountsOf(gh), { why: "it ended with 1 and printed nothing that can be read" });
});

test("a gh that is too old to list its accounts is said to be so, with the version that does", () => {
  const usage = "unknown flag: --json\n\nUsage:  gh auth status [flags]\n\nFlags:\n  -a, --active\n";
  assert.deepEqual(
    needsLines(homeThatNeeds({ gh: ["agent"] }), () => accountsOf(ghThatSays(usage, 1, "stderr"))),
    ["unknown  the accounts of gh: this gh is too old to list them, which 2.81 or later does"],
  );
});

test("a sign that a terminal obeys, in a reason or in a value, is printed as an escape", () => {
  const root = homeThatNeeds({ programs: { "no-such-program": "one\ntwo\u001b[2J" } });
  const [line = "", ...more] = needsLines(root);
  assert.deepEqual([line.includes("\n"), line.includes("\u001b"), more], [false, false, []]);
});

test("a list that is not as it should be is said, and nothing is looked at by it", () => {
  for (const [list, why] of [
    ["{", /^wrong {4}machine\/needs\.json.*JSON/],
    [{ commands: {} }, /^wrong {4}machine\/needs\.json holds `commands`, which honsha-hub does not know$/],
    [{ programs: ["node"] }, /`programs` is no object that gives a text under each name that it can hold$/],
    [{ programs: { "../node": "why" } }, /`programs` is no object/],
    [{ git: { "user.name": 3 } }, /`git` is no object/],
    // git uses each value of such a key, and one more is no other value.
    [{ git: { "safe.directory": "x" } }, /`git` is no object/],
    [{ git: { "--unset": "x" } }, /`git` is no object/],
    [{ gh: "agent" }, /`gh` is no list of accounts$/],
    [{ gh: ["--web"] }, /`gh` is no list of accounts$/],
  ] as const) {
    const [line = "", ...more] = needsLines(homeThatNeeds(list), () => []);
    assert.match(line, why);
    assert.deepEqual(more, []);
  }
});

test("the module says them of the machine, before the files that differ and with no word on how these are brought", () => {
  const root = homeThatNeeds({ programs: { "no-such-program": "It is of a test." } });
  assert.deepEqual(ofMachine.machine?.(root), ["missing  no-such-program, which is not on the PATH: It is of a test."]);
});

test("where git is not run in the home's folder, only what git would say is not known", () => {
  const root = homeThatNeeds({ programs: { "no-such-program": "why" }, git: { "user.name": "a-name" } });
  repository(root);
  git(root, "config", "core.sshCommand", "a-command");
  const [program = "", name = "", ...others] = needsLines(root);
  assert.match(program, /^missing {2}no-such-program, /);
  assert.match(name, /^unknown {2}git: whether `user\.name` is as the home has it: git is not run in \S+: /);
  assert.deepEqual(others, []);
});
