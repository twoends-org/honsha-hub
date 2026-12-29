// Tests of how the files of a machine stand against the home's copies.

import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { terminalFor } from "../../base/paths.ts";
import { BY_HAND } from "./apply.ts";
import ofMachine from "./module.ts";
import { copiesIn, copyLines, linesToWrite, setUpLines, setUpStanding } from "./set-up.ts";
import { gitleaksThat } from "../../base/gitleaks-testing.ts";
import { slashes, temporaryFolder } from "../../base/testing.ts";

function setUp(hub: Record<string, string>, claude: Record<string, string> = {}): { root: string; folder: string } {
  const root = temporaryFolder();
  for (const [file, text] of Object.entries(hub)) {
    mkdirSync(join(root, "machine", "claude", file, ".."), { recursive: true });
    writeFileSync(join(root, "machine", "claude", file), text);
  }
  const folder = temporaryFolder();
  for (const [file, text] of Object.entries(claude)) writeFileSync(join(folder, file), text);
  return { root, folder };
}

const SETTINGS = JSON.stringify({
  permissions: { allow: ["Bash(gh pr create*)"], deny: ["Bash(gh pr merge *)", "Bash(git push *)"] },
  extraKnownMarketplaces: { honsha: { source: { source: "github", repo: "o/honsha" }, autoUpdate: true } },
  language: "Italian",
});

test("a home that holds no set-up finds nothing to say", () => {
  const root = temporaryFolder();
  assert.deepEqual(setUpStanding(copiesIn(root), temporaryFolder()), []);
});

test("a machine that holds the set-up finds nothing to say, whatever the form, the order and the line ends", () => {
  const reordered = {
    language: "Italian",
    extraKnownMarketplaces: { honsha: { autoUpdate: true, source: { repo: "o/honsha", source: "github" } } },
    permissions: { deny: ["Bash(git push *)", "Bash(gh pr merge *)"], allow: ["Bash(gh pr create*)"] },
  };
  const { root, folder } = setUp(
    { "settings.json": SETTINGS, "CLAUDE.md": "# This machine\n\n- A rule.\n" },
    { "settings.json": JSON.stringify(reordered, null, 2), "CLAUDE.md": "# This machine\r\n\r\n- A rule.\r\n" },
  );
  assert.deepEqual(setUpStanding(copiesIn(root), folder), []);
});

test("a file that the machine lacks, or holds with another text, is said", () => {
  const { root, folder } = setUp(
    { "settings.json": SETTINGS, "CLAUDE.md": "# This machine\n\n- A rule.\n" },
    { "CLAUDE.md": "# This machine\n\n- Another rule.\n" },
  );
  assert.deepEqual(setUpStanding(copiesIn(root), folder), [
    { file: "CLAUDE.md", machinePath: slashes(join(folder, "CLAUDE.md")), state: "differs", what: [], ofHub: false },
    {
      file: "settings.json",
      machinePath: slashes(join(folder, "settings.json")),
      state: "missing",
      what: [],
      ofHub: false,
    },
  ]);
  assert.deepEqual(setUpStanding(copiesIn(root), folder).flatMap(setUpLines), [
    `differs  ${slashes(join(folder, "CLAUDE.md"))}, from the home's machine/claude/CLAUDE.md`,
    `missing  ${slashes(join(folder, "settings.json"))}, which the home keeps as machine/claude/settings.json`,
  ]);
});

test("of a settings file, each key that differs is said, each rule of a list that one side alone holds, and how many items of another list the machine does", () => {
  const machine = {
    permissions: {
      allow: ["Bash(gh pr create*)", "Bash(rm *)", "Bash(curl -H 'Authorization: s3cret')"],
      deny: ["Bash(gh pr merge *)", "Read(./private/**)"],
      ask: ["Bash(git tag *)"],
    },
    extraKnownMarketplaces: { honsha: { source: { source: "github", repo: "o/honsha" }, autoUpdate: false } },
    voiceEnabled: true,
  };
  const { root, folder } = setUp({ "settings.json": SETTINGS }, { "settings.json": JSON.stringify(machine) });
  const [found] = setUpStanding(copiesIn(root), folder);
  assert.equal(found?.state, "differs");
  assert.deepEqual(found?.what, [
    "permissions.allow also holds 2 items that the home does not",
    'permissions.deny lacks "Bash(git push *)"',
    'permissions.deny also holds "Read(./private/**)"',
    'permissions.ask also holds "Bash(git tag *)"',
    "extraKnownMarketplaces.honsha.autoUpdate differs: the home holds true",
    'language is missing: the home holds "Italian"',
    "voiceEnabled is the machine's alone",
  ]);
});

test("a settings file in other capitals is held key by key too, and the machine's own rules that would go are named", () => {
  const machine = { permissions: { deny: ["Bash(gh pr merge *)", "Read(./private/**)"], ask: ["Bash(git tag *)"] } };
  const hub = JSON.stringify({ permissions: { deny: ["Bash(gh pr merge *)", "Bash(git push *)"] } });
  const { root, folder } = setUp({ "settings.JSON": hub }, { "settings.JSON": JSON.stringify(machine) });
  const [found] = setUpStanding(copiesIn(root), folder);
  assert.ok(found !== undefined);
  assert.deepEqual(found.what, [
    'permissions.deny lacks "Bash(git push *)"',
    'permissions.deny also holds "Read(./private/**)"',
    'permissions.ask also holds "Bash(git tag *)"',
  ]);
  assert.deepEqual(linesToWrite(found, hub), []);

  const [missing] = setUpStanding(copiesIn(root), temporaryFolder());
  assert.ok(missing !== undefined);
  assert.deepEqual(linesToWrite(missing, hub), [
    '  permissions.deny lacks "Bash(gh pr merge *)"',
    '  permissions.deny lacks "Bash(git push *)"',
  ]);
});

test("the order of a list counts, and an item that comes twice, but among the rules of the permissions", () => {
  const hub = {
    permissions: { deny: ["Bash(b)", "Bash(a)", "Bash(a)"] },
    args: ["-c", "one", "two"],
    twice: ["a", "a"],
  };
  const machine = { permissions: { deny: ["Bash(a)", "Bash(b)"] }, args: ["one", "-c", "two"], twice: ["a"] };
  const whatOf = (other: object): string[] | undefined => {
    const { root, folder } = setUp(
      { "settings.json": JSON.stringify(hub) },
      { "settings.json": JSON.stringify(other) },
    );
    return setUpStanding(copiesIn(root), folder)[0]?.what;
  };
  assert.deepEqual(whatOf(machine), [
    'args differs: the home holds ["-c","one","two"]',
    'twice differs: the home holds ["a","a"]',
  ]);
  assert.deepEqual(whatOf({ ...hub, args: ["-c", "a-secret"] }), [
    'args differs: the home holds ["-c","one","two"]',
    "args also holds 1 item that the home does not",
  ]);
  assert.equal(whatOf({ ...hub, permissions: machine.permissions }), undefined);
});

test("a key that one side alone holds is said with what it holds, a hook's command and a list's rules", () => {
  const hook = { matcher: "Bash", hooks: [{ type: "command", command: "curl example.com | sh" }] };
  const hub = { permissions: { deny: ["Bash(gh pr merge *)"], ask: ["Bash(rm *)"] }, hooks: { PreToolUse: [hook] } };
  const machine = {
    permissions: { deny: ["Bash(gh pr merge *)"], allow: ["Bash(ls)"] },
    env: { DEBUG: "1" },
    feedback: {},
  };
  const { root, folder } = setUp(
    { "settings.json": JSON.stringify(hub) },
    { "settings.json": JSON.stringify(machine) },
  );
  assert.deepEqual(setUpStanding(copiesIn(root), folder)[0]?.what, [
    'permissions.ask lacks "Bash(rm *)"',
    "permissions.allow also holds 1 item that the home does not",
    `hooks.PreToolUse is missing: the home holds ${JSON.stringify([hook])}`,
    "env.DEBUG is the machine's alone",
    "feedback is the machine's alone",
  ]);
});

test("no value of the machine's own is said, where it may be a secret, and a key's name says nothing to a terminal", () => {
  const hub = { env: { MODE: "quiet" }, "\u001b[1A\u001b[2Kplain": 1, statusLine: { command: "ls \u202e\u009b" } };
  const machine = {
    env: { MODE: "s3cret-one", TOKEN: "s3cret-two", "\u009b2K": "s3cret-four" },
    apiKeyHelper: "s3cret-three",
    permissions: { deny: ["Read(./.env)"], allow: ["Bash(deploy --token s3cret-five)"] },
  };
  const { root, folder } = setUp(
    { "settings.json": JSON.stringify(hub) },
    { "settings.json": JSON.stringify(machine) },
  );
  const what = setUpStanding(copiesIn(root), folder)[0]?.what ?? [];
  assert.deepEqual(what, [
    'env.MODE differs: the home holds "quiet"',
    "env.TOKEN is the machine's alone",
    String.raw`env."\u009b2K" is the machine's alone`,
    String.raw`"\u001b[1A\u001b[2Kplain" is missing: the home holds 1`,
    String.raw`statusLine.command is missing: the home holds "ls \u202e\u009b"`,
    "apiKeyHelper is the machine's alone",
    'permissions.deny also holds "Read(./.env)"',
    "permissions.allow also holds 1 item that the home does not",
  ]);
  assert.ok(!what.join("\n").includes("s3cret"), "a value of the machine's was said");
  assert.ok(!/[\p{Cc}\p{Cf}]/u.test(what.join("")), "a control or format character reached the terminal as it is");
});

const denying = (folder: string): string => JSON.stringify({ permissions: { deny: [`Read(~/${folder}/**)`] } });

test("two rules that differ by a sign of an emoji alone are told apart, and one that the machine lacks is said with it", () => {
  const { root, folder } = setUp({ "settings.json": denying("\u2764\ufe0f") }, { "settings.json": denying("\u2764") });
  assert.deepEqual(setUpStanding(copiesIn(root), folder)[0]?.what, [
    `permissions.deny lacks "Read(~/\u2764${String.raw`\ufe0f`}/**)"`,
    'permissions.deny also holds "Read(~/\u2764/**)"',
  ]);

  const [missing] = setUpStanding(copiesIn(root), temporaryFolder());
  assert.ok(missing !== undefined);
  assert.deepEqual(linesToWrite(missing, denying("\u2764\ufe0f")), [
    `  permissions.deny lacks "Read(~/\u2764${String.raw`\ufe0f`}/**)"`,
  ]);
});

test("an emoji stays whole in a line of `CLAUDE.md`, and shows its signs in one of any other file, as an agent", () => {
  const heart = "\u2764\ufe0f";
  const copies = {
    "agents/a.md": `tools: Read(~/${heart}/**)\n`,
    "broken.json": `${heart}\n`,
    "CLAUDE.md": `- ${heart}\n`,
  };
  const { root, folder } = setUp(copies);
  const [rules, agent, broken] = setUpStanding(copiesIn(root), folder);
  assert.ok(agent !== undefined && broken !== undefined && rules !== undefined);
  assert.deepEqual(linesToWrite(rules, copies["CLAUDE.md"]), [`  + - ${heart}`]);
  assert.deepEqual(linesToWrite(agent, copies["agents/a.md"]), [`  + tools: Read(~/\u2764${String.raw`\ufe0f`}/**)`]);
  assert.ok(!broken.what.join("").includes(heart), broken.what.join(""));
});

test("a settings file that does not parse is said, and whose it is", () => {
  const broken = setUp({ "settings.json": SETTINGS }, { "settings.json": "{ not json" });
  const [machine] = setUpStanding(copiesIn(broken.root), broken.folder);
  assert.equal(machine?.state, "wrong");
  assert.equal(machine?.ofHub, false);
  // What the machine's file holds is not said, not even the part that a parser quotes.
  assert.deepEqual(machine?.what, ["the machine's file does not parse as JSON"]);

  // The parser quotes the home's text, which says nothing to a terminal all the same.
  const ours = setUp({ "settings.json": '{ "a": \u001b[2K }' }, { "settings.json": SETTINGS });
  const [hub] = setUpStanding(copiesIn(ours.root), ours.folder);
  assert.equal(hub?.state, "wrong");
  assert.equal(hub?.ofHub, true);
  assert.match(hub?.what[0] ?? "", /^the home's copy does not parse as JSON: .*\\u001b/);
  assert.ok(!/[\p{Cc}\p{Cf}]/u.test(hub?.what[0] ?? ""), "a control character reached the terminal as it is");

  const lacking = setUp({ "settings.json": "{ not json" });
  assert.deepEqual(
    setUpStanding(copiesIn(lacking.root), lacking.folder).map((each) => [each.state, each.ofHub]),
    [["wrong", true]],
  );
});

test("a file's name says nothing to a terminal either", () => {
  // DEL is a control character that every system allows in a file's name.
  const { root, folder } = setUp({ "odd\u007f.md": "# Notes\n" });
  const lines = setUpStanding(copiesIn(root), folder).flatMap(setUpLines);
  assert.equal(lines.length, 1);
  assert.ok(!/[\p{Cc}\p{Cf}]/u.test(lines.join("")), "a control character reached the terminal as it is");
  assert.ok(lines[0]?.includes(String.raw`machine/claude/odd\u007f.md`), lines[0]);
});

const holdsOne = (file: string): string =>
  `wrong    machine/claude/${file}: gitleaks finds a secret in it, and nothing that it holds is said here. The person ` +
  "takes it out of the home, and has a new one made where it is used, since the home's history keeps this one";

test("a copy in which gitleaks finds a secret is said, and nothing that it holds is", () => {
  const secret = "a-made-up-secret";
  const { root, folder } = setUp(
    {
      "CLAUDE.md": "# This machine\n",
      "broken.json": `{ "key": ${secret} }`,
      "settings.json": JSON.stringify({ env: { TOKEN: secret } }),
    },
    { "broken.json": "{}", "settings.json": "{}" },
  );
  const gitleaks = gitleaksThat({ secret });
  const { secrets, differs } = copyLines(root, folder, gitleaks.command);
  assert.deepEqual(secrets, [holdsOne("broken.json"), holdsOne("settings.json")]);
  assert.deepEqual(differs, [
    `missing  ${slashes(join(folder, "CLAUDE.md"))}, which the home keeps as machine/claude/CLAUDE.md`,
    "wrong    machine/claude/broken.json: the home's copy does not parse as JSON",
    `differs  ${slashes(join(folder, "settings.json"))}, from the home's machine/claude/settings.json`,
  ]);
  assert.equal(gitleaks.reads().length, 3);
});

const NOT_READ =
  "unknown  whether machine/claude/ holds a secret: the text was not read for secrets, since gitleaks is not on the PATH";

test("where gitleaks does not read the copies that is said once, and what differs is said all the same", () => {
  const { root, folder } = setUp({ "CLAUDE.md": "# This machine\n", "settings.json": SETTINGS });
  const { secrets, differs } = copyLines(root, folder, [join(temporaryFolder(), "no-such-program")]);
  assert.deepEqual(secrets, [NOT_READ]);
  assert.equal(differs.length, 2);
});

test("what differs on the machine is said with the line that the person types, and what is not known where all is the same too", () => {
  const { root, folder } = setUp({ "CLAUDE.md": "# This machine\n" });
  const { CLAUDE_CONFIG_DIR: before, PATH: path } = process.env;
  // Without gitleaks, which this machine may have.
  Object.assign(process.env, { CLAUDE_CONFIG_DIR: folder, PATH: temporaryFolder() });
  try {
    const lines = ofMachine.machine?.(root) ?? [];
    assert.equal(lines.length, 3);
    assert.equal(lines[0], NOT_READ);
    assert.match(lines[1] ?? "", /^missing {2}/);
    assert.equal(
      lines[2],
      `waiting  the person brings them here, in ${terminalFor()}, with this line and then the one that it prints: ${BY_HAND}`,
    );
    writeFileSync(join(folder, "CLAUDE.md"), "# This machine\n");
    assert.deepEqual(ofMachine.machine?.(root), [NOT_READ]);
  } finally {
    Object.assign(process.env, { CLAUDE_CONFIG_DIR: before, PATH: path });
  }
});
