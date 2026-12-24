import assert from "node:assert/strict";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { setUpStanding } from "./set-up.ts";
import { asMerged, committed, git, said, slashes, temporaryFolder } from "../../base/testing.ts";
import { machineApply } from "./apply.ts";

const SETTINGS = `${JSON.stringify({ permissions: { deny: ["Bash(gh pr merge *)", "Bash(git push *)"] } }, null, 2)}\n`;
const RULES = "# This machine\n\n- A rule.\n";

/**
 * A hub whose set-up holds these files, in a commit that the default branch holds, and a folder of Claude Code, which
 * may not be there, that holds these.
 */
function setUp(
  copies: Record<string, string>,
  held: Record<string, string> | null = {},
): { hub: string; claude: string; at: (file: string) => string } {
  const hub = committed((made) => {
    mkdirSync(join(made, "machine", "claude"), { recursive: true });
    for (const [file, text] of Object.entries(copies)) writeFileSync(join(made, "machine", "claude", file), text);
  });
  asMerged(hub);
  const claude = join(temporaryFolder(), ".claude");
  if (held !== null) {
    mkdirSync(claude);
    for (const [file, text] of Object.entries(held)) writeFileSync(join(claude, file), text);
  }
  return { hub, claude, at: (file) => slashes(join(claude, file)) };
}

const OUTSIDE = {};

test("inside a Claude Code session it writes nothing, and says that the person runs it", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS, "CLAUDE.md": RULES });
  assert.throws(
    () => machineApply(hub, claude, { CLAUDECODE: "1" }, () => {}),
    /^Error: `machine apply` writes Claude Code's own settings, .+ outside Claude Code: node ".+\/base\/start\.mjs" machine apply$/,
  );
  assert.deepEqual(readdirSync(claude), []);
});

/** Whether an apply wrote nothing in Claude Code's folder, which was empty before it. */
const wroteNothing = (claude: string): boolean => readdirSync(claude).length === 0;

/** What an apply from a hub's folder is refused with, having written nothing in Claude Code's folder. */
function refusal(hub: string, claude: string): string {
  let message = "";
  assert.throws(
    () => machineApply(hub, claude, OUTSIDE, () => {}),
    (error: Error) => {
      ({ message } = error);
      return true;
    },
  );
  assert.ok(wroteNothing(claude), "an apply that was refused wrote a file");
  return message;
}

/** What an apply says from a folder that stands on a commit which the default branch does not hold. */
const unpublished = (at: string): string =>
  `nothing was written: this folder stands on the commit ${at}, which origin/main, the default branch as git holds ` +
  "it here, does not hold: `machine apply` is run in the hub's main folder, on the default branch, once the " +
  "change is published";

test("where git holds a file of the set-up as changed or as untracked, it writes nothing and names the files", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS, "CLAUDE.md": RULES, "keybindings.json": "[]\n" });
  const copy = (file: string): string => join(hub, "machine", "claude", file);
  const refused = (): string => refusal(hub, claude);
  const rest =
    ": an apply writes the files of a commit that origin holds. Publish them with a change of the hub, or put them aside, " +
    "as `git stash --include-untracked` does of those that git does not ignore";

  // A copy that a session changed with no commit, in git's index or not, and one that it took away.
  writeFileSync(copy("settings.json"), "{}\n");
  writeFileSync(copy("CLAUDE.md"), "# Another machine\n");
  git(hub, "add", "machine/claude/CLAUDE.md");
  git(hub, "rm", "--quiet", "machine/claude/keybindings.json");
  assert.equal(
    refused(),
    "nothing was written: under machine/claude/ git holds as changed CLAUDE.md, keybindings.json, settings.json" + rest,
  );
  git(hub, "reset", "--quiet", "--hard");

  // A file that no commit holds, in a folder too, and one that git is told to ignore: an apply would write each.
  mkdirSync(copy("hooks"));
  writeFileSync(copy("hooks/odd\u007f.mjs"), "process.exit(0);\n");
  writeFileSync(copy("notes.log"), "\n");
  writeFileSync(join(hub, ".git", "info", "exclude"), "*.log\n");
  assert.equal(
    refused(),
    String.raw`nothing was written: under machine/claude/ git holds as untracked hooks/odd\u007f.mjs, notes.log` + rest,
  );
  writeFileSync(copy("settings.json"), "{}\n");
  assert.equal(
    refused(),
    "nothing was written: under machine/claude/ git holds as changed settings.json, and as untracked " +
      String.raw`hooks/odd\u007f.mjs, notes.log` +
      rest,
  );
  // One that git was told to take as unchanged is not passed over.
  git(hub, "reset", "--quiet", "--hard");
  git(hub, "clean", "--quiet", "-fdx", "machine");
  for (const [told, undone] of [
    ["--assume-unchanged", "--no-assume-unchanged"],
    ["--skip-worktree", "--no-skip-worktree"],
  ]) {
    git(hub, "update-index", told ?? "", "machine/claude/settings.json");
    writeFileSync(copy("settings.json"), "{}\n");
    assert.equal(
      refused(),
      `nothing was written: under machine/claude/ git holds as not to be looked at settings.json${rest}`,
    );
    git(hub, "update-index", undone ?? "", "machine/claude/settings.json");
  }
  // What changed elsewhere in the hub's folder is no part of an apply.
  git(hub, "reset", "--quiet", "--hard");
  git(hub, "clean", "--quiet", "-fdx", "machine");
  writeFileSync(join(hub, "README.md"), "# A hub\n");
  machineApply(hub, claude, OUTSIDE, () => {});
  assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), SETTINGS);
});

test("where the default branch does not hold the commit that the folder stands on, or git names no default branch, it writes nothing", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS });
  // A worktree with a commit of its own: its copy is committed, and nothing brought it to the branch.
  const tree = join(temporaryFolder(), "tree");
  git(hub, "worktree", "add", "--quiet", "-b", "work/0001-a-work", tree);
  writeFileSync(join(tree, "machine", "claude", "settings.json"), "{}\n");
  git(tree, "commit", "--quiet", "--all", "--message", "feat: no rule");
  const commit = git(tree, "rev-parse", "HEAD").slice(0, 12);
  assert.equal(refusal(tree, claude), unpublished(commit));
  // A commit made on the local `main` alone is held by no default branch of `origin` either.
  git(hub, "merge", "--quiet", "--ff-only", "work/0001-a-work");
  assert.equal(refusal(hub, claude), unpublished(commit));
  // Once the default branch holds it, as after the merge and a fetch, it is applied, from an older commit too.
  asMerged(hub);
  git(hub, "checkout", "--quiet", "--detach", "HEAD~1");
  machineApply(hub, claude, OUTSIDE, () => {});
  assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), SETTINGS);

  // A repository whose `origin` names no default branch: whether a commit is published cannot be told.
  const alone = committed((made) => {
    mkdirSync(join(made, "machine", "claude"), { recursive: true });
    writeFileSync(join(made, "machine", "claude", "settings.json"), SETTINGS);
  });
  const other = join(temporaryFolder(), ".claude");
  mkdirSync(other);
  assert.throws(() => machineApply(alone, other, OUTSIDE, () => {}), {
    message:
      "nothing was written: git names no default branch of `origin` here, so whether a default branch holds the " +
      "commit that this folder stands on cannot be told: `git remote set-head origin --auto` asks the host for it",
  });
  assert.ok(wroteNothing(other));
  // A default branch that `origin` names and of which git holds no commit here, as before the first fetch of it: git
  // cannot tell whether it holds the folder's commit, which is no answer that it does not, and the apply says so.
  const unfetched = setUp({ "settings.json": SETTINGS });
  git(unfetched.hub, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/gone");
  const untold = refusal(unfetched.hub, unfetched.claude);
  assert.match(
    untold,
    /^nothing was written: git did not say whether origin\/gone holds the commit that this folder stands on: \S/,
  );
  assert.ok(!untold.includes("which origin/gone, the default branch"), untold);
  // And a folder that is no repository at all.
  const none = temporaryFolder();
  mkdirSync(join(none, "machine", "claude"), { recursive: true });
  writeFileSync(join(none, "machine", "claude", "settings.json"), SETTINGS);
  assert.throws(
    () => machineApply(none, other, OUTSIDE, () => {}),
    /^Error: nothing was written: git did not say how machine\/claude\/ stands: \S/,
  );
  assert.ok(wroteNothing(other));
});

test("it writes each file that the machine lacks or holds otherwise, keeps the one that it replaces, and says so", () => {
  const before = `${JSON.stringify({ permissions: { deny: ["Bash(gh pr merge *)"] }, voiceEnabled: true })}\n`;
  const { hub, claude, at } = setUp(
    { "settings.json": SETTINGS, "CLAUDE.md": RULES, "keybindings.json": "[]\n" },
    { "settings.json": before, "keybindings.json": "[]", "history.jsonl": "{}\n" },
  );
  const out = said((log) => machineApply(hub, claude, OUTSIDE, log));
  assert.equal(
    out,
    [
      `written  ${at("CLAUDE.md")}, from the hub's machine/claude/CLAUDE.md, which the machine lacked`,
      `written  ${at("settings.json")}, from the hub's machine/claude/settings.json, the one before kept as ${at("settings.json")}.hub.bak:`,
      '  permissions.deny lacks "Bash(git push *)"',
      "  voiceEnabled is the machine's alone",
      "The sessions that start from now on take them; one that is open may take the rules of `settings.json` at once, and keeps the `CLAUDE.md` that it read at its start.",
    ].join("\n"),
  );
  assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), SETTINGS);
  assert.equal(readFileSync(join(claude, "CLAUDE.md"), "utf8"), RULES);
  assert.equal(readFileSync(join(claude, "settings.json.hub.bak"), "utf8"), before);
  assert.equal(readFileSync(join(claude, "keybindings.json"), "utf8"), "[]", "a file that held the same was written");
  assert.deepEqual(readdirSync(claude).toSorted(), [
    "CLAUDE.md",
    "history.jsonl",
    "keybindings.json",
    "settings.json",
    "settings.json.hub.bak",
  ]);
  assert.deepEqual(setUpStanding(hub, claude), []);
});

test("a file of the machine that does not parse is written over, and why is said", () => {
  const { hub, claude, at } = setUp({ "settings.json": SETTINGS }, { "settings.json": "{ broken" });
  const out = said((log) => machineApply(hub, claude, OUTSIDE, log)).split("\n");
  assert.equal(
    out[0],
    `written  ${at("settings.json")}, from the hub's machine/claude/settings.json, the one before kept as ${at("settings.json")}.hub.bak:`,
  );
  assert.equal(out[1], "  the machine's file does not parse as JSON");
  assert.equal(readFileSync(join(claude, "settings.json.hub.bak"), "utf8"), "{ broken");
  assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), SETTINGS);
});

test("on a machine where Claude Code's folder is not there yet, it makes it", () => {
  const { hub, claude, at } = setUp({ "settings.json": SETTINGS }, null);
  const out = said((log) => machineApply(hub, claude, OUTSIDE, log));
  assert.match(out, new RegExp(`^written  ${RegExp.escape(at("settings.json"))}, `));
  assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), SETTINGS);
});

test("where a copy of the hub does not parse it writes nothing, not even the others", () => {
  const { hub, claude } = setUp({ "settings.json": "{ not json", "CLAUDE.md": RULES });
  assert.throws(
    () => machineApply(hub, claude, OUTSIDE, () => {}),
    /^Error: nothing was written: machine\/claude\/settings\.json: the hub's copy does not parse as JSON: /,
  );
  assert.ok(!existsSync(join(claude, "CLAUDE.md")));
});

test("where the machine holds the set-up it writes nothing and says so", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS }, { "settings.json": SETTINGS });
  const out = said((log) => machineApply(hub, claude, OUTSIDE, log));
  assert.equal(
    out,
    `ok       Claude Code's files in ${slashes(claude)} are as the hub holds them: nothing was written`,
  );
  assert.deepEqual(readdirSync(claude), ["settings.json"]);
});

test("a hub that holds no set-up has nothing to write, and says so", () => {
  const hub = temporaryFolder();
  assert.throws(
    () => machineApply(hub, temporaryFolder(), OUTSIDE, () => {}),
    /^Error: the hub holds no set-up of the machine: machine\/claude\/ is not there$/,
  );
});

test("an apply after another keeps each file that it replaced, the first included", () => {
  const first = `${JSON.stringify({ language: "English" })}\n`;
  const { hub, claude, at } = setUp({ "settings.json": SETTINGS }, { "settings.json": first });
  machineApply(hub, claude, OUTSIDE, () => {});
  // The hub's copy changes, is published, and is applied again.
  const next = `${JSON.stringify({ language: "Italian" })}\n`;
  writeFileSync(join(hub, "machine", "claude", "settings.json"), next);
  git(hub, "commit", "--quiet", "--all", "--message", "chore: another language");
  asMerged(hub);
  const out = said((log) => machineApply(hub, claude, OUTSIDE, log));
  assert.match(out, new RegExp(`the one before kept as ${RegExp.escape(at("settings.json"))}\\.hub\\.2\\.bak:`));
  assert.equal(readFileSync(join(claude, "settings.json.hub.bak"), "utf8"), first);
  assert.equal(readFileSync(join(claude, "settings.json.hub.2.bak"), "utf8"), SETTINGS);
  assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), next);
});

test("what it says of a file's name says nothing to a terminal", () => {
  const { hub, claude } = setUp({ "odd\u007f.md": RULES });
  const out = said((log) => machineApply(hub, claude, OUTSIDE, log));
  assert.ok(!/[\p{Cc}\p{Cf}]/u.test(out.replaceAll("\n", "")), "a control character reached the terminal as it is");
  assert.ok(out.includes(String.raw`odd\u007f.md`), out);
  assert.equal(readFileSync(join(claude, "odd\u007f.md"), "utf8"), RULES);
});

test("where a name holds a control character, its refusal and its folder say nothing to a terminal", () => {
  const broken = setUp({ "odd\u007f.json": '{ "a": \u001b[2K }' });
  assert.throws(
    () => machineApply(broken.hub, broken.claude, OUTSIDE, () => {}),
    (error: unknown) =>
      error instanceof Error &&
      error.message.startsWith(String.raw`nothing was written: machine/claude/odd\u007f.json: `) &&
      !/[\p{Cc}\p{Cf}]/u.test(error.message),
  );

  const { hub } = setUp({ "settings.json": SETTINGS });
  const claude = join(temporaryFolder(), ".claude\u007f");
  mkdirSync(claude);
  writeFileSync(join(claude, "settings.json"), SETTINGS);
  const out = said((log) => machineApply(hub, claude, OUTSIDE, log));
  assert.ok(out.startsWith("ok       ") && out.includes(String.raw`.claude\u007f`), out);
  assert.ok(!/[\p{Cc}\p{Cf}]/u.test(out), "a control character reached the terminal as it is");
});
