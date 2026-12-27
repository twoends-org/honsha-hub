// Whoever writes in the home's repository may put a link at any name there, and it may lead anywhere, to another computer
// too. So no command asks where one leads: what each says is the same, whether the link leads to what stood there or to
// nothing. What a link of Windows is, the `*.windows.test.ts` of the modules hold.

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, renameSync, statSync, symlinkSync } from "node:fs";
import { delimiter, join } from "node:path";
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
      const most = Math.min(words[1], words[0] + 1);
      const lacking = [
        ...[words[0], most].filter((count) => !counts.some((each) => each === count)).map((count) => `${count} words`),
        ...[...flags, ...valued, ...repeated].filter((option) => !typed.flat().includes(option)),
      ];
      assert.deepEqual(lacking, [], `what is typed here after \`${name}\` lacks some of what it takes`);
      return typed.map((args) => [...name.split(" "), ...args]);
    });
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
    // How long the list of what is due took is another each time.
    context.mock.method(console, name, (text = "") => lines.push(String(text).replace(/(this one took) [^,]+/, "$1"))),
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

test(
  "what the commands say of a link in the home is the same, whether it leads to what stood there or to nothing",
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
      const [led, gone] = [join(elsewhere, "led"), join(elsewhere, "gone")];
      assert.ok(existsSync(join(own.hub, path)), `${path} is written above, since \`init\` does not make it`);
      renameSync(join(own.hub, path), led);
      symlinkSync(led, join(own.hub, path));
      const held = heldAt(led);
      const toWhatStoodThere = said(context, own, typed);
      assert.deepEqual(heldAt(led), held, path);
      renameSync(led, gone);
      assert.deepEqual(said(context, own, typed), toWhatStoodThere, path);
      assert.ok(!existsSync(led), path);
    }
  },
);
