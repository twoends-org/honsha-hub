// Whoever writes in the home's repository may put a link at any name there, and it may lead anywhere, to another computer
// too. So no command looks through one: what each says is the same, whether the link leads to what stood there or to
// nothing. What a link of Windows is, the `*.windows.test.ts` of the modules hold.

import assert from "node:assert/strict";
import childProcess, { spawnSync } from "node:child_process";
import fs, { existsSync, lstatSync, readdirSync, readFileSync, renameSync, statSync, symlinkSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { delimiter, isAbsolute, join, sep } from "node:path";
import { test, type TestContext } from "node:test";
import { type Machine, machine, write } from "../base/cli-testing.ts";
import { main } from "../base/cli.ts";
import { gitleaksThat } from "../base/gitleaks-testing.ts";
import { writePlace } from "../base/hub.ts";
import { writeLists } from "../base/projects.ts";
import { allModules } from "../base/registry.ts";
import { committed, honshaThat, published, slashes, temporaryFolder } from "../base/testing.ts";
import { given } from "../base/words.ts";
import { anIssue, ghThat } from "../modules/github-issues/gh-testing.ts";

const modules = allModules();

const withTheFoldersAbove = (path: string): string[] => {
  const parts = path.replace(/\/$/, "").split("/");
  return parts.map((_, at) => parts.slice(0, at + 1).join("/"));
};

const keptPaths = [...new Set(modules.flatMap(({ keeps = [] }) => keeps).flatMap(withTheFoldersAbove))];

/**
 * What is typed after each command that takes something, from the fewest words that it takes to the most, with each of its
 * options at least once. None of it changes what the home holds.
 */
const typedAfter = (hub: string, shop: string): Record<string, string[][]> => ({
  backlog: [[], ["shop", "--all"]],
  "backlog show": [["1"]],
  "backlog add": [["shop", "A book", "--intent", "Sell it.", "--priority", "low", "--after", "1"]],
  "backlog start": [["1"]],
  "backlog stop": [["1"]],
  "backlog landed": [["1"]],
  "backlog close": [["1"], ["2", "--dropped"]],
  "backlog priority": [["3", "low"]],
  baseline: [[]],
  "baseline follow": [["no-such"], ["shop", "a-kind"]],
  "cross-review": [[], ["shop"]],
  due: [[], ["--vulnerabilities"]],
  // Both end where `origin` does not answer: after that it reads of the home what is published alone.
  "machine apply": [[], ["a-sign"]],
  projects: [[]],
  "projects add": [[shop], [shop, "shop", "--beside"]],
  "projects remove": [["no-such"]],
  init: [[hub], [hub, "--without", "due"]],
});

function everyCommand(hub: string, shop: string): string[][] {
  const after = typedAfter(hub, shop);
  return modules
    .flatMap(({ commands = [] }) => commands)
    .flatMap(({ name, takes }) => {
      if (takes === undefined) return [name.split(" ")];
      const typed = after[name] ?? [];
      const { words, flags = [], valued = [], repeated = [] } = takes;
      const counts = typed.map((args) => given(name, args, takes).words.length);
      const most = words[1] === Infinity ? words[0] + 1 : words[1];
      const lacking = [
        ...[words[0], most].filter((count) => !counts.some((each) => each === count)).map((count) => `${count} words`),
        ...[...flags, ...valued, ...repeated].filter((option) => !typed.flat().includes(option)),
      ];
      assert.deepEqual(lacking, [], `what is typed here after \`${name}\` lacks some of what it takes`);
      return typed.map((args) => [...name.split(" "), ...args]);
    });
}

type Call = (...args: unknown[]) => unknown;

/** These ask a link for itself: only a path that goes on after it takes them through. */
const OF_THE_LINK = new Set(["lstatSync", "readlinkSync", "renameSync", "rmSync", "unlinkSync"]);

/** Asked for all that is below a folder, these go through each link there. */
const LISTING = new Set(["opendirSync", "readdirSync"]);

const STARTING = ["exec", "execFile", "execFileSync", "execSync", "fork", "spawn", "spawnSync"];

const textsIn = (value: unknown): string[] =>
  typeof value === "string" ? [value] : Array.isArray(value) ? value.flatMap(textsIn) : [];

const optionsIn = (args: unknown[]): { cwd?: string; recursive?: boolean } =>
  args.findLast((each) => typeof each === "object") ?? {};

const isBehind = (link: string, path: string): boolean => path.startsWith(`${link}${sep}`);

const lookedAt = (link: string, name: string, args: unknown[]): string[] =>
  textsIn(args).filter(
    (path) =>
      isBehind(link, path) ||
      (path === link && !OF_THE_LINK.has(name)) ||
      (LISTING.has(name) && optionsIn(args).recursive === true && link.startsWith(join(path, sep))),
  );

function startedWith(link: string, _: string, args: unknown[]): string[] {
  const { cwd = "" } = optionsIn(args);
  const isThrough = (path: string): boolean => path === link || isBehind(link, path);
  if (isThrough(cwd)) return [cwd];
  return textsIn(args)
    .map((word) => (isAbsolute(word) ? word : join(cwd, word)))
    .filter(isThrough);
}

/**
 * What goes through a link while `run` does: by the functions of Node.js that look at files and wait for the answer, and
 * by the folder that a program is started in and each word that it is given. What that program looks at by itself, as what
 * its input names, is not seen.
 */
function watched<T>(context: TestContext, link: string, run: () => T): { gave: T; through: string[] } {
  const through: string[] = [];
  const watch = (owner: object, names: string[], pathsIn: typeof lookedAt) =>
    names.map((name) => {
      const all = owner as Record<string, Call>;
      const real = all[name] as Call;
      return context.mock.method(all, name, (...args: unknown[]) => {
        through.push(...pathsIn(link, name, args).map((path) => `${name} ${path}`));
        return real(...args);
      });
    });
  // Some of them are there on some systems alone.
  const waiting = Object.entries(fs).filter(([name, held]) => name.endsWith("Sync") && typeof held === "function");
  const mocks = [
    ...watch(fs.realpathSync, ["native"], lookedAt),
    ...watch(
      fs,
      waiting.map(([name]) => name),
      lookedAt,
    ),
    ...watch(childProcess, STARTING, startedWith),
  ];
  syncBuiltinESMExports();
  try {
    return { gave: run(), through };
  } finally {
    for (const { mock } of mocks.toReversed()) mock.restore();
    syncBuiltinESMExports();
  }
}

const honsha = honshaThat(`
  const [command] = process.argv.slice(2);
  const said = { root: process.cwd(), looked: null, project: [{ word: "ok", text: "fine" }], machine: [] };
  if (command === "doctor" || command === "upkeep") console.log(JSON.stringify(said));
  if (command === "outdated") console.log(JSON.stringify({ state: "nothing", commands: [] }));
`);

/**
 * In this process, to spare a start of Node.js for each. What the commands ask answers each time as if it were the first:
 * Honsha, GitHub, and the user's home directory, where they keep what they said.
 */
function said(context: TestContext, { hub, env }: Machine, typed: string[][]): [string, number, string[]][] {
  const home = temporaryFolder();
  writePlace(hub, home);
  Object.assign(process.env, { HOME: home, USERPROFILE: home, PATH: `${honsha}${delimiter}${env.PATH}` });
  const issues = [1, 2, 3].map((number) => anIssue(number, "Sell a book", ["project:shop"]));
  const labels = ["project:shop", "started", "priority:high", "priority:low"];
  const standIns = { tracker: ghThat({ issues, labels }).command, gitleaks: gitleaksThat().command };
  // `machine apply` looks at nothing inside a session of Claude Code.
  delete process.env.CLAUDECODE;
  const lines: string[] = [];
  const mocks = (["log", "error"] as const).map((name) =>
    // How long the list of what is due took is another each time, and so is the home directory that holds its page.
    context.mock.method(console, name, (text = "") =>
      lines.push(
        String(text)
          .replace(/(this one took) [^,]+/, "$1")
          .replace(slashes(home), "~"),
      ),
    ),
  );
  const all = typed.map((args): [string, number, string[]] => {
    const status = main(args, standIns);
    return [args.join(" "), status, lines.splice(0)];
  });
  for (const { mock } of mocks) mock.restore();
  return all;
}

const heldAt = (path: string): string[] =>
  statSync(path).isFile()
    ? [readFileSync(path, "utf8")]
    : readdirSync(path, { recursive: true, encoding: "utf8" }).toSorted();

const node = (args: string[], cwd?: string): unknown => spawnSync(process.execPath, ["--version", ...args], { cwd });

test("each way of looking through a link is seen here, and a look at the link itself is not", (context) => {
  const folder = temporaryFolder();
  const [link, further] = [join(folder, "a-link"), join(folder, "a-link", "a-file")];
  symlinkSync(temporaryFolder(), link, "junction");
  const seen = (run: () => unknown): string[] => watched(context, link, run).through;

  assert.deepEqual(
    watched(context, link, () => existsSync(link)),
    { gave: true, through: [`existsSync ${link}`] },
  );
  assert.deepEqual(
    seen(() => existsSync(further)),
    [`existsSync ${further}`],
  );
  assert.deepEqual(
    seen(() => fs.realpathSync.native(link)),
    [`native ${link}`],
  );
  assert.deepEqual(
    seen(() => readdirSync(folder, { recursive: true })),
    [`readdirSync ${folder}`],
  );
  assert.deepEqual(
    seen(() => node([], link)),
    [`spawnSync ${link}`],
  );
  assert.deepEqual(
    seen(() => node([further])),
    [`spawnSync ${further}`],
  );
  assert.deepEqual(
    seen(() => node([join("a-link", "a-file")], folder)),
    [`spawnSync ${further}`],
  );
  assert.deepEqual(
    seen(() => [lstatSync(link), readdirSync(folder), existsSync(`${link}-of-another-name`), node(["a-word"], folder)]),
    [],
  );
});

test(
  "no command looks through a link in the home, nor says whether it leads to what stood there or to nothing",
  // Windows lets only some users make a link to a file.
  { skip: process.platform === "win32" },
  (context) => {
    assert.ok(keptPaths.length > 10 && keptPaths.includes("machine"), keptPaths.join(" "));
    for (const path of keptPaths) {
      const own = machine();
      const shop = committed();
      published(shop);
      write(join(own.hub, "baselines", "a-kind", "rules.md"), "- A rule.\n");
      write(join(own.hub, "machine", "claude", "CLAUDE.md"), "- A rule.\n");
      write(join(own.hub, "machine", "needs.json"), '{ "programs": { "no-such-program": "for this test" } }\n');
      writeLists(own.hub, { projects: [{ name: "shop", path: slashes(shop), baselines: ["a-kind"] }], beside: [] });
      const typed = everyCommand(own.hub, shop);
      // What the home lacks is made first, so that the two runs below find the same.
      said(context, own, [["init", own.hub]]);
      const elsewhere = temporaryFolder();
      const [link, led, gone] = [join(own.hub, path), join(elsewhere, "led"), join(elsewhere, "gone")];
      assert.ok(
        existsSync(link),
        `the home here lacks ${path}: \`init\` does not make it, so it is to be written above`,
      );
      renameSync(link, led);
      symlinkSync(led, link);
      const held = heldAt(led);
      const toWhatStoodThere = watched(context, link, () => said(context, own, typed));
      assert.deepEqual(toWhatStoodThere.through, [], path);
      assert.deepEqual(heldAt(led), held, path);
      renameSync(led, gone);
      assert.deepEqual(
        watched(context, link, () => said(context, own, typed)),
        toWhatStoodThere,
        path,
      );
      assert.ok(!existsSync(led), path);
    }
  },
);
