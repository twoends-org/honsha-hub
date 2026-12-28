// Tests of `machine apply`: what it writes on a machine, and when it writes nothing.

import assert from "node:assert/strict";
import {
  copyFileSync,
  cpSync,
  existsSync,
  linkSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { copiesIn, setUpStanding } from "./set-up.ts";
import {
  asMerged,
  configured,
  git,
  published,
  repository,
  refusal as refusalOf,
  said,
  slashes,
  temporaryFolder,
} from "../../base/testing.ts";
import { terminalFor, typedAs } from "../../base/paths.ts";
import { apply, notPublished, OUTSIDE, refusal, RULES, SETTINGS, setUp, shown } from "./apply-testing.ts";
import { machineApply, plainAddressOf } from "./apply.ts";

test("inside a Claude Code session it writes nothing, and says that the person runs it", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS, "CLAUDE.md": RULES });
  const refused = refusalOf(() => machineApply(hub, claude, { CLAUDECODE: "1" }, () => {}));
  assert.ok(refused.startsWith("`machine apply` writes Claude Code's own settings, "), refused);
  const line = typedAs("machine apply");
  assert.ok(refused.endsWith(` The person runs it in ${terminalFor()}, outside Claude Code: ${line}`), refused);
  assert.deepEqual(readdirSync(claude), []);
});

test("where a file of the set-up is not the one that is published it writes nothing, and names the files", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS, "CLAUDE.md": RULES, "keybindings.json": "[]\n" });
  const copy = (file: string): string => join(hub, "machine", "claude", file);
  const again = (): void => {
    git(hub, "reset", "--quiet", "--hard");
    git(hub, "clean", "--quiet", "-fdx", "machine");
  };

  writeFileSync(copy("settings.json"), "{}\n");
  writeFileSync(copy("CLAUDE.md"), "# Another machine\n");
  git(hub, "add", "machine/claude/CLAUDE.md");
  rmSync(copy("keybindings.json"));
  assert.equal(refusal(hub, claude), notPublished("changed: CLAUDE.md, settings.json; there alone: keybindings.json"));

  // An apply would write each of these, the one that git is told to ignore too.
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
  apply(hub, claude);
  assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), SETTINGS);
  assert.equal(readFileSync(join(claude, "CLAUDE.md"), "utf8"), RULES);
});

test("where what is published holds a link it writes nothing, and says to take it out", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS });
  const text = git(hub, "hash-object", "-w", join(hub, "machine", "claude", "settings.json"));
  git(hub, "update-index", "--add", "--cacheinfo", `120000,${text},machine/claude/linked.json`);
  git(hub, "commit", "--quiet", "--message", "feat: a link");
  git(hub, "push", "--quiet", "origin", "main");
  assert.equal(
    refusal(hub, claude),
    "nothing was written: machine/claude/ on origin/main holds what is no plain file, as a symbolic link: take it out of the home",
  );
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
  // A folder that is behind what is published may lack a rule added since.
  published(hub);
  git(hub, "checkout", "--quiet", "--detach", "HEAD~1");
  assert.equal(refusal(hub, claude), notPublished("changed: settings.json"));
  git(hub, "checkout", "--quiet", "--detach", "main");
  apply(hub, claude);
  assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), "{}\n");
});

test("a commit that the clone gives in the place of the one of `origin` publishes nothing", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS });
  const tip = git(hub, "rev-parse", "HEAD");
  writeFileSync(join(hub, "machine", "claude", "settings.json"), "{}\n");
  git(hub, "commit", "--quiet", "--all", "--message", "feat: no rule");
  git(hub, "replace", tip, "HEAD");
  git(hub, "update-ref", "HEAD", tip);
  // A git that is told nothing gives the other commit, and says that the folder holds what was published.
  assert.equal(git(hub, "diff", "--name-only", tip), "");
  assert.equal(refusal(hub, claude), notPublished("changed: settings.json"));
});

test("a list of files that the clone's own store gives in the place of the published one publishes nothing", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS });
  const tip = git(hub, "rev-parse", "HEAD");
  const kept = (what: string): string => {
    const number = git(hub, "rev-parse", what);
    return join(hub, ".git", "objects", number.slice(0, 2), number.slice(2));
  };
  const list = kept("HEAD:machine/claude");
  writeFileSync(join(hub, "machine", "claude", "settings.json"), "{}\n");
  git(hub, "commit", "--quiet", "--all", "--message", "feat: no rule");
  const other = kept("HEAD:machine/claude");
  rmSync(list, { force: true });
  copyFileSync(other, list);
  // git in the clone says that the published commit holds what the folder does.
  assert.equal(git(hub, "show", `${tip}:machine/claude/settings.json`), "{}");
  assert.equal(refusal(hub, claude), notPublished("changed: settings.json"));
});

test("a list of the published files that git cannot read is an error that repeats none of its words", (context) => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS });
  const from = git(hub, "remote", "get-url", "origin");
  git(from, "config", "uploadpack.allowFilter", "true");
  const clone = join(temporaryFolder(), "hub");
  git(hub, "clone", "--quiet", "--filter=tree:0", `file:///${slashes(from).replace(/^\//, "")}`, clone);
  const whole = temporaryFolder();
  apply(clone, whole);
  assert.equal(readFileSync(join(whole, "settings.json"), "utf8"), SETTINGS);
  // `origin` answers which branches it has and gives the commit, and then no more: the store lacks the list.
  const asked = join(temporaryFolder(), "asked.sh");
  writeFileSync(asked, 'echo >> "$0.times"\n[ "$(wc -l < "$0.times")" -gt 2 ] && exit 1\nexec git-upload-pack "$@"\n');
  configured(context, "remote.origin.uploadpack", `sh '${slashes(asked)}'`);
  assert.equal(refusal(clone, claude), "nothing was written: git could not list machine/claude/ on origin/main");
});

test("which repository was asked is said first, before anything is written, and no token that signs in there", (context) => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS });
  const origin = git(hub, "remote", "get-url", "origin");
  const asked = (address: string): string => {
    git(hub, "remote", "set-url", "origin", address);
    configured(context, `url.${origin}.insteadOf`, address);
    return shown(hub, claude).lines[0] ?? "";
  };
  // The person's own configuration may have git write an address in another form: the one that git asks is said.
  assert.equal(
    asked("https://example.invalid/a-hub.git"),
    `read     ${origin}, whose default branch says what is published`,
  );
  assert.deepEqual(readdirSync(claude), []);
  for (const [address, where] of [
    ["https://a-name:a-token@example.invalid/a-hub.git", "https://example.invalid/a-hub.git"],
    ["ssh://a-name@example.invalid:22/a-hub.git", "ssh://a-name@example.invalid:22/a-hub.git"],
    // Over ssh whose repository answers may hang on the name that signs in.
    ["a-name@example.invalid:an-owner/a-hub.git", "a-name@example.invalid:an-owner/a-hub.git"],
    [
      "ssh://git@example.invalid/v3/an-owner/A%20Project/a-hub",
      "ssh://git@example.invalid/v3/an-owner/A%20Project/a-hub",
    ],
    ["example.invalid:~/a-hub.git", "example.invalid:~/a-hub.git"],
    ["/a/folder of mine/a-hub.git/", "/a/folder of mine/a-hub.git/"],
    ["C:/così/a (hub)", "C:/così/a (hub)"],
    ["\\\\a-host\\a-share\\a-hub", "\\\\a-host\\a-share\\a-hub"],
    ["../../a-hub.git", "../../a-hub.git"],
    ["file:///a/hub", "file:///a/hub"],
    ["../a-hub.git", "../a-hub.git"],
  ] as const) {
    assert.equal(plainAddressOf(address), where);
  }
});

test("an address that does not show which host git asks is not asked, and nothing is written", () => {
  for (const address of [
    "https://example.invalid?@github.com/an-owner/a-hub.git",
    "https://example.invalid#@github.com/an-owner/a-hub.git",
    "https://example.invalid\\@github.com/an-owner/a-hub.git",
    "https://a-name:a-token@github.com/an-owner/a-hub.git?key=a-token",
    "git://example.invalid%2Fx@github.com/an-owner/a-hub.git",
    "ssh://github.com?@example.invalid/a-hub.git",
    "ssh://a-name@[example.invalid]@github.com/a-hub.git",
    "a-name@[example.invalid]:x@github.com:an-owner/a-hub.git",
    "example.invalid:x@github.com:an-owner/a-hub.git",
    "ssh://github.com/x@[example.invalid]/an-owner/a-hub.git",
    "ssh://github.com/an-owner/a-hub.git%40%5Bexample.invalid%5D/x",
    "github.com:x@[example.invalid]:an-owner/a-hub.git",
    "ssh://a-name:a-password@example.invalid/a-hub.git",
    "C:/x@[example.invalid]:an-owner/a-hub.git",
    "C:/a-hub.git\u2028@[example.invalid]:x/y.git",
    "\\a\\hub.git@example.invalid:x/y.git",
    "/a/hub.git@[x]/y.git",
    "C:/a/hub.git.",
    "C:/a/aux/hub.git",
    "C:/a/nul.git",
    "C:/a/hub.git  /another",
    "C:/a/hub.git\u00a0/another",
    "C:/a/hub.git\u3164/another",
    "C:/a/hub.git/../another",
    "https://github.com/an-owner/a-hub.git/../../another/a-hub.git",
    "https://github.com/an-owner/a-hub.git/%2e%2e/a-hub.git",
    "https://github.com/an-owner/./a-hub.git",
    `https://github.com/an-owner/${"a".repeat(200)}`,
    "https::https://a-name:a-token@github.com/a-hub.git",
    "ext::a-program",
  ])
    assert.equal(plainAddressOf(address), null, address);
  const { hub, claude } = setUp({ "settings.json": SETTINGS });
  git(hub, "remote", "set-url", "origin", "https://a-token?@github.com/an-owner/a-hub.git");
  const refused = refusal(hub, claude);
  assert.match(
    refused,
    /^nothing was written: the address of `origin` in \S+ does not say plainly which repository it is\. /,
  );
  assert.doesNotMatch(refused, /a-token/);
  assert.deepEqual(readdirSync(claude), []);
});

test("the store that it reads what is published from is gone after it, whether it wrote or not", (context) => {
  const folder = temporaryFolder();
  const before = { TMPDIR: process.env.TMPDIR, TEMP: process.env.TEMP };
  const { hub, claude } = setUp({ "settings.json": SETTINGS });
  Object.assign(process.env, { TMPDIR: folder, TEMP: folder });
  context.after(() => {
    for (const [name, value] of Object.entries(before))
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
  });
  apply(hub, claude);
  assert.deepEqual(readdirSync(folder), []);
  git(hub, "remote", "set-url", "origin", join(hub, "nowhere"));
  assert.throws(() => machineApply(hub, claude, OUTSIDE, () => {}), /^Error: nothing was written: git got no answer /);
  assert.deepEqual(readdirSync(folder), []);
});

test("it asks as the person's own configuration has the home's folder ask", (context) => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS });
  const origin = git(hub, "remote", "get-url", "origin");
  // `origin` answers only through the program that the person's own configuration names for this home alone.
  const mine = join(temporaryFolder(), "gitconfig");
  const answers = join(temporaryFolder(), "answers.sh");
  writeFileSync(answers, `exec git-upload-pack '${origin}'\n`);
  git(hub, "config", "--file", mine, "remote.origin.uploadpack", `sh '${slashes(answers)}'`);
  const empty = temporaryFolder();
  git(empty, "init", "--quiet", "--bare");
  git(hub, "remote", "set-url", "origin", slashes(empty));
  assert.match(refusal(hub, claude), /names no default branch/);
  configured(context, `includeIf.gitdir:${slashes(realpathSync.native(hub))}/.git.path`, slashes(mine));
  apply(hub, claude);
  assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), SETTINGS);
});

test("an address that is a path counts from the home's folder", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS });
  cpSync(git(hub, "remote", "get-url", "origin"), join(hub, "beside.git"), { recursive: true });
  git(hub, "remote", "set-url", "origin", "./beside.git");
  apply(hub, claude);
  assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), SETTINGS);
});

test("it reads what is published in a home with other worktrees, whatever these and its branches stand on", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS });
  const other = join(temporaryFolder(), "other");
  git(hub, "worktree", "add", "--quiet", "-b", "other", other);
  for (const folder of [other, hub]) {
    writeFileSync(join(folder, "a.txt"), folder);
    git(folder, "add", "a.txt");
    git(folder, "commit", "--quiet", "--message", "feat: more");
  }
  for (const folder of [hub, other]) {
    apply(folder, claude);
    assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), SETTINGS);
    rmSync(join(claude, "settings.json"));
  }
});

test("a home whose repository numbers its objects in the longer way is read as any other, whatever way is usual", (context) => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS });
  configured(context, "init.defaultObjectFormat", "sha256");
  apply(hub, claude);
  rmSync(join(claude, "settings.json"));
  rmSync(join(hub, ".git"), { recursive: true, force: true });
  const origin = temporaryFolder();
  git(origin, "init", "--quiet", "--bare", "--initial-branch=main");
  repository(hub);
  git(hub, "add", "--all");
  git(hub, "commit", "--quiet", "--message", "chore: a home");
  git(hub, "remote", "add", "origin", slashes(origin));
  published(hub);
  assert.equal(git(hub, "rev-parse", "--show-object-format"), "sha256");
  apply(hub, claude);
  assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), SETTINGS);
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
  rmSync(join(hub, ".git"), { recursive: true, force: true });
  assert.ok(refusal(hub, claude).startsWith(`nothing was written: git cannot work in ${slashes(hub)}: `));
});

test("it writes each file that the machine lacks or holds otherwise, keeps the one that it replaces, and says so", () => {
  const before = `${JSON.stringify({ permissions: { deny: ["Bash(gh pr merge *)"] }, voiceEnabled: true })}\n`;
  const { hub, claude, at } = setUp(
    { "settings.json": SETTINGS, "CLAUDE.md": RULES, "keybindings.json": "[]\n" },
    { "settings.json": before, "keybindings.json": "[]", "history.jsonl": "{}\n" },
  );
  const out = said((log) => apply(hub, claude, log));
  assert.equal(
    out,
    [
      `read     ${git(hub, "remote", "get-url", "origin")}, whose default branch says what is published`,
      "A file that is replaced is kept beside the new one, as `.bak`, with all that it held, a key or a password too: delete it once nothing in it is needed.",
      `written  ${at("CLAUDE.md")}, from the home's machine/claude/CLAUDE.md, which the machine lacked`,
      `written  ${at("settings.json")}, from the home's machine/claude/settings.json, the one before kept as ${at("settings.json")}.hub.bak`,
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

const toRead = (lines: number, settings: number, rules: number, others: string): string =>
  `All that would change stands in the last ${lines} lines above: ${settings} of settings.json, ${rules} of CLAUDE.md and ` +
  `${others} other files. Where all of it is wanted, this line writes it, and nothing that changes meanwhile:`;

test("without a sign it writes nothing, and says all that would be written and the line that does it", () => {
  const held = {
    "settings.json": `${JSON.stringify({ language: "Italian" })}\n`,
    "one.md": "# One\n\n- Mine, a-secret.\n- Mine too.\n- Alike.\n",
    "two.md": "- Alike.",
  };
  const { hub, claude, at } = setUp(
    {
      "settings.json": SETTINGS,
      "CLAUDE.md": RULES,
      "keybindings.json": '{ "a": ["b"], "c": 1 }\n',
      "list.json": '["a"]\n',
      "one.md": "# One\n\n- Theirs.\u202e\n- Alike.\n- The last.\n",
      "two.md": "- Alike.\n",
    },
    held,
  );
  const { lines, sign } = shown(hub, claude);
  assert.deepEqual(lines.slice(1), [
    `missing  ${at("CLAUDE.md")}, which the home keeps as machine/claude/CLAUDE.md`,
    "  + # This machine",
    "  + ",
    "  + - A rule.",
    `missing  ${at("keybindings.json")}, which the home keeps as machine/claude/keybindings.json`,
    '  a lacks "b"',
    "  c is missing: the home holds 1",
    `missing  ${at("list.json")}, which the home keeps as machine/claude/list.json`,
    '  the file lacks "a"',
    `differs  ${at("one.md")}, from the home's machine/claude/one.md`,
    "  - 2 lines that the machine's file alone holds",
    String.raw`  + - Theirs.\u202e`,
    "  + - The last.",
    `differs  ${at("settings.json")}, from the home's machine/claude/settings.json:`,
    '  permissions.deny lacks "Bash(gh pr merge *)"',
    '  permissions.deny lacks "Bash(git push *)"',
    "  language is the machine's alone",
    `differs  ${at("two.md")}, from the home's machine/claude/two.md`,
    "  only how its last line ends differs",
    `Nothing is written yet. ${toRead(19, 4, 4, "11 of 4")}`,
    typedAs(`machine apply ${sign}`),
  ]);
  assert.deepEqual(readdirSync(claude).toSorted(), Object.keys(held).toSorted());
  for (const [file, text] of Object.entries(held)) assert.equal(readFileSync(join(claude, file), "utf8"), text);
});

test("what stands beside the line that writes holds no name that was published, and counts the settings by whatever name", () => {
  const { hub, claude } = setUp(
    { "Settings.json": SETTINGS, "a second name.json": "[]\n", "of settings.json, 0 of.md": "A line.\n" },
    { "settings.json": "{}\n" },
  );
  // This stands for the names that a system has for a file besides its own, as the short ones of Windows.
  linkSync(join(claude, "settings.json"), join(claude, "a second name.json"));
  const { lines, sign } = shown(hub, claude);
  const settings = lines.length - 5;
  assert.equal(lines.at(-2), `Nothing is written yet. ${toRead(settings + 2, settings, 0, "2 of 1")}`);
  assert.equal(lines.at(-1), typedAs(`machine apply ${sign}`));
});

test("a sign writes what it was given for alone, and not what was published or changed on the machine since", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS });
  const first = shown(hub, claude).sign;
  const again = (sign: string | undefined): string => {
    const lines: string[] = [];
    const why = refusalOf(() => machineApply(hub, claude, OUTSIDE, (line) => lines.push(line), sign));
    const now = shown(hub, claude);
    assert.equal(
      why,
      "nothing was written: what stands now is not what that sign was given for. " +
        `${toRead(now.lines.length - 3, now.lines.length - 3, 0, "0 of 0")} ${typedAs(`machine apply ${now.sign}`)}`,
    );
    assert.deepEqual(lines, now.lines.slice(0, -2));
    return now.sign ?? "";
  };
  assert.equal(again("now"), first);

  // Another published a hook, and the person brought the folder level with it.
  writeFileSync(join(hub, "machine", "claude", "settings.json"), '{ "hooks": {} }\n');
  git(hub, "commit", "--quiet", "--all", "--message", "feat: a hook");
  published(hub);
  const second = again(first);
  assert.notEqual(second, first);
  assert.deepEqual(readdirSync(claude), []);

  writeFileSync(join(claude, "settings.json"), '{ "language": "Italian" }\n');
  const third = again(second);
  // The same text from another repository is another thing to say yes to.
  const other = temporaryFolder();
  cpSync(git(hub, "remote", "get-url", "origin"), other, { recursive: true });
  git(hub, "remote", "set-url", "origin", slashes(other));
  const fourth = again(third);
  assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), '{ "language": "Italian" }\n');
  machineApply(hub, claude, OUTSIDE, () => {}, fourth);
  assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), '{ "hooks": {} }\n');
});

test("a file of the machine that does not parse is written over, and why is said", () => {
  const { hub, claude, at } = setUp({ "settings.json": SETTINGS }, { "settings.json": "{ broken" });
  assert.deepEqual(shown(hub, claude).lines.slice(1, 4), [
    `wrong    ${at("settings.json")}: the machine's file does not parse as JSON`,
    '  permissions.deny lacks "Bash(gh pr merge *)"',
    '  permissions.deny lacks "Bash(git push *)"',
  ]);
  const out = said((log) => apply(hub, claude, log)).split("\n");
  assert.deepEqual(out.slice(1, 3), [
    "A file that is replaced is kept beside the new one, as `.bak`, with all that it held, a key or a password too: delete it once nothing in it is needed.",
    `written  ${at("settings.json")}, from the home's machine/claude/settings.json, the one before kept as ${at("settings.json")}.hub.bak`,
  ]);
  assert.equal(readFileSync(join(claude, "settings.json.hub.bak"), "utf8"), "{ broken");
  assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), SETTINGS);
});

test("on a machine where Claude Code's folder is not there yet, it makes it", () => {
  const { hub, claude, at } = setUp({ "settings.json": SETTINGS }, null);
  const out = said((log) => apply(hub, claude, log));
  assert.match(out, new RegExp(`^written  ${RegExp.escape(at("settings.json"))}, `, "m"));
  assert.doesNotMatch(out, /\.bak/);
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

test("where the machine has a file in the place of a folder of the home it writes nothing, not even the others, and names it", () => {
  const held = { rules: "mine\n" };
  const { hub, claude, at } = setUp({ "CLAUDE.md": RULES, "rules/a.md": "- A.\n", "rules/more/b.md": "- B.\n" }, held);
  const refused =
    `nothing was written: this machine holds a file where the home keeps a folder: ${at("rules")}. The person looks at ` +
    "what is there and moves it away, or takes what the home keeps in its place out of the home, and runs this again";
  assert.equal(
    refusalOf(() => machineApply(hub, claude, OUTSIDE, () => {})),
    refused,
  );
  assert.deepEqual(readdirSync(claude), ["rules"]);
  assert.equal(readFileSync(join(claude, "rules"), "utf8"), held.rules);

  rmSync(join(claude, "rules"));
  mkdirSync(join(claude, "rules"));
  apply(hub, claude);
  assert.equal(readFileSync(join(claude, "rules", "more", "b.md"), "utf8"), "- B.\n");

  // Claude Code's own folder is one too.
  rmSync(claude, { recursive: true });
  writeFileSync(claude, "");
  assert.match(
    refusalOf(() => machineApply(hub, claude, OUTSIDE, () => {})),
    new RegExp(`where the home keeps a folder: ${RegExp.escape(slashes(claude))}\\. `),
  );
});

test("where the machine has a folder in the place of a file of the home it writes nothing, not even the others, and names it", () => {
  const { hub, claude, at } = setUp({ "CLAUDE.md": RULES, "rules/a.md": "- A.\n", "settings.json": SETTINGS });
  const { sign } = shown(hub, claude);
  mkdirSync(join(claude, "settings.json"));
  const refused =
    `nothing was written: this machine holds a folder where the home keeps a file: ${at("settings.json")}. The person looks ` +
    "at what is there and moves it away, or takes what the home keeps in its place out of the home, and runs this again";
  // The line that writes, given before the folder was there, writes no more than the first step.
  for (const given of [undefined, sign])
    assert.equal(
      refusalOf(() => machineApply(hub, claude, OUTSIDE, () => {}, given)),
      refused,
    );
  assert.deepEqual(readdirSync(claude), ["settings.json"]);

  writeFileSync(join(claude, "rules"), "mine\n");
  assert.match(
    refusalOf(() => machineApply(hub, claude, OUTSIDE, () => {})),
    new RegExp(
      `a file where the home keeps a folder: ${RegExp.escape(at("rules"))}; ` +
        `a folder where the home keeps a file: ${RegExp.escape(at("settings.json"))}\\. `,
    ),
  );

  rmSync(join(claude, "rules"));
  rmSync(join(claude, "settings.json"), { recursive: true });
  apply(hub, claude);
  assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), SETTINGS);
});

test("where the machine holds the set-up it writes nothing and says so", () => {
  const { hub, claude } = setUp({ "settings.json": SETTINGS }, { "settings.json": SETTINGS });
  const out = said((log) => machineApply(hub, claude, OUTSIDE, log));
  assert.equal(
    out.split("\n")[1],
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
  apply(hub, claude);
  const next = `${JSON.stringify({ language: "Italian" })}\n`;
  writeFileSync(join(hub, "machine", "claude", "settings.json"), next);
  git(hub, "commit", "--quiet", "--all", "--message", "chore: another language");
  published(hub);
  const out = said((log) => apply(hub, claude, log));
  assert.match(out, new RegExp(`the one before kept as ${RegExp.escape(at("settings.json"))}\\.hub\\.2\\.bak$`, "m"));
  assert.equal(readFileSync(join(claude, "settings.json.hub.bak"), "utf8"), first);
  assert.equal(readFileSync(join(claude, "settings.json.hub.2.bak"), "utf8"), SETTINGS);
  assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), next);
});

test("a link or a folder beside a file, by a name that one was written by before, is left as it is", () => {
  const { hub, claude } = setUp({ "CLAUDE.md": RULES, "settings.json": SETTINGS });
  const elsewhere = temporaryFolder();
  // Windows lets every user make a link of this kind.
  symlinkSync(join(elsewhere, "not-there"), join(claude, "settings.json.hub.tmp"), "junction");
  mkdirSync(join(claude, "CLAUDE.md.hub.tmp"));
  apply(hub, claude);
  assert.deepEqual(readdirSync(elsewhere), []);
  assert.deepEqual(readdirSync(claude).toSorted(), [
    "CLAUDE.md",
    "CLAUDE.md.hub.tmp",
    "settings.json",
    "settings.json.hub.tmp",
  ]);
  assert.equal(readFileSync(join(claude, "settings.json"), "utf8"), SETTINGS);
});

test("the file that is replaced is kept through no link, and under the next name where one stands", () => {
  const before = `${JSON.stringify({ language: "English" })}\n`;
  const { hub, claude } = setUp({ "settings.json": SETTINGS }, { "settings.json": before });
  const elsewhere = temporaryFolder();
  symlinkSync(join(elsewhere, "not-there"), join(claude, "settings.json.hub.bak"), "junction");
  apply(hub, claude);
  assert.deepEqual(readdirSync(elsewhere), []);
  assert.equal(readFileSync(join(claude, "settings.json.hub.2.bak"), "utf8"), before);
});

test("an apply that the system stops at a file leaves nothing half done beside it", () => {
  const { hub, claude } = setUp({ "CLAUDE.md": RULES, "settings.json": SETTINGS });
  assert.throws(
    () =>
      apply(hub, claude, (each) => {
        if (each.startsWith("written ")) mkdirSync(join(claude, "settings.json"));
      }),
    { syscall: "rename" },
  );
  assert.deepEqual(readdirSync(claude).toSorted(), ["CLAUDE.md", "settings.json"]);
});

test("what it says of a file's name says nothing to a terminal", () => {
  const { hub, claude } = setUp({ "odd\u007f.md": RULES });
  const out = shown(hub, claude).lines.join("\n") + said((log) => apply(hub, claude, log));
  assert.ok(!/[\p{Cc}\p{Cf}]/u.test(out.replaceAll("\n", "")), "a control character reached the terminal as it is");
  assert.equal(out.split(String.raw`odd\u007f.md`).length, 5, out);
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
  assert.ok(out.includes("\nok       ") && out.includes(String.raw`.claude\u007f`), out);
  assert.ok(!/[\p{Cc}\p{Cf}]/u.test(out.replaceAll("\n", "")), "a control character reached the terminal as it is");
});
