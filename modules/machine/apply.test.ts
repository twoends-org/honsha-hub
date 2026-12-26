// Tests of `machine apply`: what it writes on a machine, and when it writes nothing.

import assert from "node:assert/strict";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import ofMachine from "./module.ts";
import { copiesIn, setUpStanding } from "./set-up.ts";
import {
  asMerged,
  committed,
  git,
  published,
  refusal as refusalOf,
  said,
  slashes,
  temporaryFolder,
} from "../../base/testing.ts";
import { terminalFor, typedAs } from "../../base/paths.ts";
import { machineApply } from "./apply.ts";

const SETTINGS = `${JSON.stringify({ permissions: { deny: ["Bash(gh pr merge *)", "Bash(git push *)"] } }, null, 2)}\n`;
const RULES = "# This machine\n\n- A rule.\n";

/**
 * A home whose set-up holds these files, in a commit that the default branch of its `origin` holds, and a folder of
 * Claude Code, which may not be there, that holds these.
 */
function setUp(
  copies: Record<string, string>,
  held: Record<string, string> | null = {},
): { hub: string; claude: string; at: (file: string) => string } {
  const hub = committed((made) => {
    mkdirSync(join(made, "machine", "claude"), { recursive: true });
    for (const [file, text] of Object.entries(copies)) writeFileSync(join(made, "machine", "claude", file), text);
  });
  published(hub);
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
  const refused = refusalOf(() => machineApply(hub, claude, { CLAUDECODE: "1" }, () => {}));
  assert.ok(refused.startsWith("`machine apply` writes Claude Code's own settings, "), refused);
  const line = typedAs("machine apply");
  assert.ok(refused.endsWith(` The person runs it in ${terminalFor()}, outside Claude Code: ${line}`), refused);
  assert.deepEqual(readdirSync(claude), []);
});

/** Whether an apply wrote nothing in Claude Code's folder, which was empty before it. */
const wroteNothing = (claude: string): boolean => readdirSync(claude).length === 0;

/** What an apply from a home's folder is refused with, having written nothing in Claude Code's folder. */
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

/** The refusal of an apply from a folder whose set-up is not the published one, with how it differs. */
const notPublished = (how: string, branch = "main"): string =>
  `nothing was written: machine/claude/ in this folder is not what origin/${branch} holds now (${how}). An apply writes what ` +
  "is published: publish the change of the home, or bring the folder level with `git pull --ff-only`";

test("where a file of the set-up is not the one that is published it writes nothing, and names the files", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS, "CLAUDE.md": RULES, "keybindings.json": "[]\n" });
  const copy = (file: string): string => join(hub, "machine", "claude", file);
  const again = (): void => {
    git(hub, "reset", "--quiet", "--hard");
    git(hub, "clean", "--quiet", "-fdx", "machine");
  };

  // A copy that something changed with no commit, in git's index or not, and one that it took away.
  writeFileSync(copy("settings.json"), "{}\n");
  writeFileSync(copy("CLAUDE.md"), "# Another machine\n");
  git(hub, "add", "machine/claude/CLAUDE.md");
  rmSync(copy("keybindings.json"));
  assert.equal(refusal(hub, claude), notPublished("changed: CLAUDE.md, settings.json; there alone: keybindings.json"));

  // A file that no commit holds, in a folder too, and one that git is told to ignore: an apply would write each.
  again();
  mkdirSync(copy("hooks"));
  writeFileSync(copy("hooks/odd\u007f.mjs"), "process.exit(0);\n");
  writeFileSync(copy("notes.log"), "\n");
  writeFileSync(join(hub, ".git", "info", "exclude"), "*.log\n");
  assert.equal(refusal(hub, claude), notPublished(String.raw`not there: hooks/odd\u007f.mjs, notes.log`));

  // One that git was told to take as unchanged, or that a filter of its configuration writes back, is not passed over.
  again();
  git(hub, "update-index", "--assume-unchanged", "machine/claude/settings.json");
  writeFileSync(copy("settings.json"), "{}\n");
  assert.equal(refusal(hub, claude), notPublished("changed: settings.json"));
  git(hub, "update-index", "--no-assume-unchanged", "machine/claude/settings.json");
  git(hub, "config", "filter.back.clean", "git cat-file blob HEAD:machine/claude/settings.json; :");
  writeFileSync(join(hub, ".git", "info", "attributes"), "settings.json filter=back\n");
  assert.equal(git(hub, "diff", "--name-only", "HEAD"), "");
  assert.equal(refusal(hub, claude), notPublished("changed: settings.json"));

  // What changed elsewhere in the home's folder is no part of an apply, and neither are the line ends of a system.
  rmSync(join(hub, ".git", "info", "attributes"));
  again();
  writeFileSync(join(hub, "README.md"), "# A home\n");
  writeFileSync(copy("CLAUDE.md"), RULES.replaceAll("\n", "\r\n"));
  machineApply(hub, claude, OUTSIDE, () => {});
  assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), SETTINGS);
  // What is written is the published text, with its own line ends.
  assert.equal(readFileSync(join(claude, "CLAUDE.md"), "utf8"), RULES);
});

test("`origin` says what is published, and neither the folder's commits nor what the clone remembers of it", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS });
  const settings = join(hub, "machine", "claude", "settings.json");
  writeFileSync(settings, "{}\n");
  git(hub, "commit", "--quiet", "--all", "--message", "feat: no rule");
  assert.equal(refusal(hub, claude), notPublished("changed: settings.json"));
  // The clone is told that this commit is the one of the default branch.
  asMerged(hub);
  assert.equal(refusal(hub, claude), notPublished("changed: settings.json"));
  // Once it is published it is applied, and a folder that is behind, which lacks a rule added since, is refused.
  published(hub);
  git(hub, "checkout", "--quiet", "--detach", "HEAD~1");
  assert.equal(refusal(hub, claude), notPublished("changed: settings.json"));
  git(hub, "checkout", "--quiet", "--detach", "main");
  machineApply(hub, claude, OUTSIDE, () => {});
  assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), "{}\n");
});

test("a commit that the clone gives in the place of the one of `origin` publishes nothing", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS });
  const tip = git(hub, "rev-parse", "HEAD");
  writeFileSync(join(hub, "machine", "claude", "settings.json"), "{}\n");
  git(hub, "commit", "--quiet", "--all", "--message", "feat: no rule");
  git(hub, "replace", tip, "HEAD");
  git(hub, "update-ref", "HEAD", tip);
  // A git that is told nothing says that the folder holds what was published.
  assert.equal(git(hub, "diff", "--name-only", tip), "");
  assert.equal(refusal(hub, claude), notPublished("changed: settings.json"));
});

test("a symbolic link that is published is left out and said, whatever the folder holds in its place", () => {
  const { hub, claude } = setUp({ "CLAUDE.md": RULES });
  const leads = git(hub, "rev-parse", "HEAD:machine/claude/CLAUDE.md");
  git(hub, "update-index", "--add", "--cacheinfo", `120000,${leads},machine/claude/a-link`);
  git(hub, "commit", "--quiet", "--message", "feat: a link");
  published(hub);
  const left = "left     a-link: no plain file on origin/main, and an apply writes files alone";
  assert.equal(said((log) => machineApply(hub, claude, OUTSIDE, log)).split("\n")[0], left);
  assert.deepEqual(readdirSync(claude), ["CLAUDE.md"]);
  const link = join(hub, "machine", "claude", "a-link");
  // A link that leads to a folder, which every user of Windows can make: what the folder holds is no part of the set-up.
  const elsewhere = temporaryFolder();
  writeFileSync(join(elsewhere, "notes.md"), "# Notes\n");
  symlinkSync(elsewhere, link, "junction");
  assert.equal(said((log) => machineApply(hub, claude, OUTSIDE, log)).split("\n")[0], left);
  rmSync(link);
  // A git that makes no links, as is usual on Windows, writes a file that says where the link leads.
  writeFileSync(link, "CLAUDE.md");
  assert.equal(said((log) => machineApply(hub, claude, OUTSIDE, log)).split("\n")[0], left);
  assert.deepEqual(readdirSync(claude), ["CLAUDE.md"]);
  // `status` then asks for no apply, which would bring nothing.
  const before = process.env.CLAUDE_CONFIG_DIR;
  process.env.CLAUDE_CONFIG_DIR = claude;
  try {
    assert.deepEqual(ofMachine.machine?.(hub), []);
  } finally {
    process.env.CLAUDE_CONFIG_DIR = before;
  }
});

test("a link that the folder alone holds is not published, and stops an apply, whatever it leads to", () => {
  const { hub, claude } = setUp({ "CLAUDE.md": RULES });
  const elsewhere = temporaryFolder();
  writeFileSync(join(elsewhere, "notes.md"), "# Notes\n");
  symlinkSync(elsewhere, join(hub, "machine", "claude", "skills"), "junction");
  assert.equal(refusal(hub, claude), notPublished("not there: skills"));
});

test("a list of the published files that git cannot read is an error that repeats none of its words", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS });
  const from = git(hub, "remote", "get-url", "origin");
  git(from, "config", "uploadpack.allowFilter", "true");
  const clone = join(temporaryFolder(), "hub");
  git(hub, "clone", "--quiet", "--no-checkout", "--filter=tree:0", pathToFileURL(from).href, clone);
  mkdirSync(join(clone, "machine", "claude"), { recursive: true });
  // It lacks the list, and `origin` names its branches and gives nothing more.
  const names = join(temporaryFolder(), "names.sh");
  writeFileSync(names, '[ -e "$0.asked" ] && exit 1\n: > "$0.asked"\nexec git-upload-pack "$@"\n');
  git(clone, "config", "remote.origin.uploadpack", `sh '${slashes(names)}'`);
  assert.equal(refusal(clone, claude), "nothing was written: git could not list machine/claude/ on origin/main");
});

test("a set-up that another machine published is brought and held against the folder, and one that is taken away too", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS });
  const other = join(temporaryFolder(), "hub");
  git(hub, "clone", "--quiet", git(hub, "remote", "get-url", "origin"), other);
  writeFileSync(join(other, "machine", "claude", "CLAUDE.md"), RULES);
  git(other, "add", "--all");
  git(other, "commit", "--quiet", "--message", "feat: the rules");
  published(other);
  assert.equal(refusal(hub, claude), notPublished("there alone: CLAUDE.md"));
  git(other, "rm", "--quiet", "-r", "machine");
  git(other, "commit", "--quiet", "--message", "feat: no set-up");
  published(other);
  assert.equal(refusal(hub, claude), notPublished("not there: settings.json"));
});

test("where `origin` cannot be asked, or is not there, it writes nothing and says why", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS });
  git(hub, "remote", "set-url", "origin", join(hub, "a-made-up-token"));
  assert.equal(
    refusal(hub, claude),
    `nothing was written: git got no answer from \`origin\` in ${slashes(hub)}, or not in the time that it has: the remote and the sign-in there are the person's to see to`,
  );
  git(hub, "remote", "remove", "origin");
  assert.equal(refusal(hub, claude), `nothing was written: ${slashes(hub)} has no remote \`origin\``);
  // And a folder that is no repository at all.
  rmSync(join(hub, ".git"), { recursive: true, force: true });
  assert.ok(refusal(hub, claude).startsWith(`nothing was written: git cannot work in ${slashes(hub)}: `));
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
      `written  ${at("CLAUDE.md")}, from the home's machine/claude/CLAUDE.md, which the machine lacked`,
      `written  ${at("settings.json")}, from the home's machine/claude/settings.json, the one before kept as ${at("settings.json")}.hub.bak:`,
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
  assert.deepEqual(setUpStanding(copiesIn(hub), claude), []);
});

test("a file of the machine that does not parse is written over, and why is said", () => {
  const { hub, claude, at } = setUp({ "settings.json": SETTINGS }, { "settings.json": "{ broken" });
  const out = said((log) => machineApply(hub, claude, OUTSIDE, log)).split("\n");
  assert.equal(
    out[0],
    `written  ${at("settings.json")}, from the home's machine/claude/settings.json, the one before kept as ${at("settings.json")}.hub.bak:`,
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

test("where a copy of the home does not parse it writes nothing, not even the others", () => {
  const { hub, claude } = setUp({ "settings.json": "{ not json", "CLAUDE.md": RULES });
  assert.throws(
    () => machineApply(hub, claude, OUTSIDE, () => {}),
    /^Error: nothing was written: machine\/claude\/settings\.json: the home's copy does not parse as JSON: /,
  );
  assert.ok(!existsSync(join(claude, "CLAUDE.md")));
});

test("where the machine holds the set-up it writes nothing and says so", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS }, { "settings.json": SETTINGS });
  const out = said((log) => machineApply(hub, claude, OUTSIDE, log));
  assert.equal(
    out,
    `ok       Claude Code's files in ${slashes(claude)} are as the home holds them: nothing was written`,
  );
  assert.deepEqual(readdirSync(claude), ["settings.json"]);
});

test("a home that holds no set-up has nothing to write, and says so", () => {
  const hub = temporaryFolder();
  assert.throws(
    () => machineApply(hub, temporaryFolder(), OUTSIDE, () => {}),
    /^Error: the home holds no set-up of the machine: machine\/claude\/ is not there$/,
  );
});

test("an apply after another keeps each file that it replaced, the first included", () => {
  const first = `${JSON.stringify({ language: "English" })}\n`;
  const { hub, claude, at } = setUp({ "settings.json": SETTINGS }, { "settings.json": first });
  machineApply(hub, claude, OUTSIDE, () => {});
  // The home's copy changes, is published, and is applied again.
  const next = `${JSON.stringify({ language: "Italian" })}\n`;
  writeFileSync(join(hub, "machine", "claude", "settings.json"), next);
  git(hub, "commit", "--quiet", "--all", "--message", "chore: another language");
  published(hub);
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
