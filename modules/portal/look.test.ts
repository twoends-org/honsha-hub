// Tests of the program that reads one source of a project: which commands it runs, what an older Honsha gives, and that
// nothing which it starts could ask the remote.

import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { gitBefore245 } from "../../base/git-testing.ts";
import { committed, git, honshaThat, temporaryFolder } from "../../base/testing.ts";
import { failed, seenIn } from "./look.ts";

const ran = join(temporaryFolder(), "ran");
const asked = join(temporaryFolder(), "asked");
/** The doctor of this one has a setting that is wrong, and knows it only where it asks the host. */
const honsha = honshaThat(`
  import { appendFileSync, writeFileSync } from "node:fs";
  writeFileSync(${JSON.stringify(ran)}, String(process.env.GIT_NO_LAZY_FETCH));
  const words = process.argv.slice(2);
  appendFileSync(${JSON.stringify(asked)}, words.join(" ") + "\\n");
  if (process.env.IS_OLDER === "yes" && words.includes("--project")) {
    console.error("honsha: Unknown option '--project'");
    process.exit(1);
  }
  const setting = words.includes("--without-host")
    ? { word: "unknown", text: "it was not asked", about: "readers", asked: false }
    : { word: "wrong", text: "anyone can read it", about: "readers" };
  const project = [setting, { word: "wrong", text: "a thing of the project", about: null }];
  const reviews = ["security", "quality", "upkeep"].map((name) => ({ word: "ok", text: "done", about: "review", name }));
  const upkeep = [
    { word: "ok", text: "none", about: "scan" },
    { word: "ok", text: "none", about: "code", stands: false, scanned: true },
  ];
  console.log(
    JSON.stringify({
      root: process.cwd().replaceAll("\\\\", "/"),
      looked: null,
      project: words[0] === "upkeep" ? upkeep : [...project, ...reviews],
      machine: [],
    }),
  );
`);
process.env.PATH = `${honsha}${delimiter}${process.env.PATH}`;

const askedBy = (read: () => unknown): string[] => {
  writeFileSync(asked, "");
  read();
  return readFileSync(asked, "utf8").trim().split("\n").toSorted();
};

test("how a project stands is read with nothing of the machine and no question to the host, and the settings apart", () => {
  const folder = committed();
  const alone = "doctor --read-only --project --json";
  const unasked = "doctor --read-only --project --without-host --json";
  assert.deepEqual(
    askedBy(() => {
      const seen = seenIn("standing", folder);
      assert.ok("open" in seen);
      assert.deepEqual([seen.open, seen.unknown], [1, []]);
    }),
    [unasked, "upkeep --json"],
  );
  assert.deepEqual(
    askedBy(() => assert.deepEqual(seenIn("settings", folder), { open: 1, unknown: [] })),
    [alone, unasked],
  );
});

const older = (of: string): object => ({ of, why: "older", said: null, passes: false });

test("a Honsha that lacks the options is too old, and what it says all the same is shown", (context) => {
  process.env.IS_OLDER = "yes";
  context.after(() => delete process.env.IS_OLDER);
  const folder = committed();
  const read = askedBy(() => {
    const seen = seenIn("standing", folder);
    assert.deepEqual("alerts" in seen && [seen.alerts, seen.unknown], [0, [older("reviews"), older("open")]]);
    assert.deepEqual(seenIn("settings", folder), { open: 0, unknown: [older("open")] });
  });
  assert.ok(!read.includes("doctor --read-only --json"), read.join("\n"));
});

test("a program that failed says of the settings alone that they are not known", () => {
  assert.deepEqual(
    failed("settings", "it broke").unknown.map(({ of, why }) => [of, why]),
    [["open", "failed"]],
  );
});

test("the git that Honsha's commands start is told to ask no remote", () => {
  seenIn("standing", committed());
  assert.equal(readFileSync(ran, "utf8"), "1");
});

test(
  "no source of a clone that lacks some objects is read by a git that cannot be told to ask no remote",
  { skip: process.platform === "win32" },
  (context) => {
    gitBefore245(context);
    rmSync(ran, { force: true });
    const folder = committed();
    // The control: in a clone that is whole they are read.
    assert.match(JSON.stringify(seenIn("changes", folder)), /chore: a home/);
    seenIn("standing", folder);
    assert.ok(existsSync(ran));
    rmSync(ran);
    git(folder, "config", "remote.origin.promisor", "true");
    for (const source of ["changes", "standing", "settings"] as const)
      assert.match(
        JSON.stringify(seenIn(source, folder)),
        /"why":"failed","said":"[^"]* is not looked at: .*older than 2\.45/,
      );
    assert.ok(!existsSync(ran));
  },
);
