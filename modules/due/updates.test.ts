// Tests of what is read of `honsha outdated`, and of which versions are named.

import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { programThat, temporaryFolder } from "../../base/testing.ts";
import { type AskDates, datesByPnpm, type Found, updatesIn } from "./updates.ts";

const NOW = new Date("2026-12-26T12:00:00Z");
const ranAs = (lines: string[], command = "pnpm outdated", status: number | null = 1, more: object = {}): object => ({
  command,
  status,
  why: null,
  lines,
  more: 0,
  file: "C:/shop/.git/honsha/scans/outdated-1.log",
  ...more,
});

const printed = (...given: Parameters<typeof ranAs>): Record<string, unknown> => ({
  state: "ran",
  commands: [ranAs(...given)],
});

const HEAD = "│ Package │ Current │ Latest │";

const datesOf =
  (days: Record<string, Record<string, string>>): AskDates =>
  (names) =>
    names.map((name) =>
      days[name] === undefined
        ? null
        : new Map(Object.entries(days[name]).map(([version, day]) => [version, new Date(`${day}T12:00:00Z`)])),
    );

const unasked: AskDates = () => assert.fail("a date was asked for");

/** Without how many updates it counts, which has a test of its own. */
function saidOf(...given: Parameters<typeof updatesIn>): Found | null {
  const updates = updatesIn(...given);
  return updates === null ? null : { lines: updates.lines, unknown: updates.unknown };
}

test("the updates are counted in pnpm's table alone, and a list as another program printed it is said not to be", () => {
  const table = [HEAD, "│ knip │ 1.0.0 │ 2.0.0 │", "│ tsx │ 1.0.0 │ 2.0.0 │", "WARN something else"];
  const ask = datesOf({});
  const count = (...ran: object[]): (number | boolean | undefined)[] => {
    const updates = updatesIn({ state: "ran", commands: ran }, temporaryFolder(), NOW, ask);
    return [updates?.count, updates?.uncounted];
  };
  assert.deepEqual(count(ranAs(table)), [2, false]);
  assert.deepEqual(count(ranAs(["left-pad  1.0.0  2.0.0"], "npm outdated")), [0, true]);
  assert.deepEqual(count(ranAs(table), ranAs(["left-pad  1.0.0  2.0.0"], "npm outdated")), [2, true]);
  assert.deepEqual(count(ranAs(["WARN something else"], "pnpm outdated", 0)), [0, false]);
  assert.deepEqual(count(ranAs([], "pnpm outdated", 0)), [0, false]);
});

test("each package of pnpm's list is named with its two versions and the day of the new one", () => {
  const rows = [HEAD, "│ knip (dev) │ 6.56.2 │ 6.57.0 │", "│ @hono/node-server │ 2.1.13 │ 3.0.0 │"];
  const ask = datesOf({ knip: { "6.57.0": "2026-12-10" }, "@hono/node-server": { "3.0.0": "2026-11-02" } });
  assert.deepEqual(saidOf(printed(rows), temporaryFolder(), NOW, ask), {
    lines: ["knip (dev) 6.56.2, to 6.57.0 of 2026-12-10", "@hono/node-server 2.1.13, to 3.0.0 of 2026-11-02"],
    unknown: [],
  });
});

test("a version of seven days or fewer is not named, and the last before it that is older is", () => {
  const rows = [HEAD, "│ young │ 1.0.0 │ 1.1.0 │", "│ busy │ 1.0.0 │ 1.10.0 │", "│ edge │ 1.0.0 │ 1.0.1 │"];
  const ask = datesOf({
    young: { "1.0.0": "2026-01-01", "1.1.0": "2026-12-20", "1.1.0-rc.1": "2026-11-01" },
    busy: {
      "1.0.0": "2026-01-01",
      "1.2.0": "2026-10-01",
      "1.9.0": "2026-11-01",
      "1.10.0": "2026-12-25",
      // Another line that is past the one that the package manager gives as the last.
      "2.0.0": "2026-11-01",
    },
    // Seven days to the minute are not more than seven.
    edge: { "1.0.1": "2026-12-19" },
  });
  assert.deepEqual(saidOf(printed(rows), temporaryFolder(), NOW, ask), {
    lines: ["busy 1.0.0, to 1.9.0 of 2026-11-01"],
    unknown: [],
  });
});

test("a version that nobody dated is named, and its age is said not to be known", () => {
  const rows = [HEAD, "│ ours │ 1.0.0 │ 2.0.0 │", "│ other │ 1.0.0 │ 2.0.0 │"];
  assert.deepEqual(saidOf(printed(rows), temporaryFolder(), NOW, datesOf({ other: { "1.0.0": "2026-01-01" } })), {
    lines: [
      "ours 1.0.0, to 2.0.0, whose age is not known: pnpm did not say it",
      "other 1.0.0, to 2.0.0, whose age is not known: pnpm did not say it",
    ],
    unknown: [],
  });
});

test("a name that is no package's of a registry is asked of nobody, and its age is said not to be known", () => {
  const rows = [
    HEAD,
    "│ a & calc │ 1.0.0 │ 2.0.0 │",
    "│ actions/checkout │ v5.0.0 │ v6.1.0 │",
    "│ actions/cache │ v5.0.0 │ v5.0.0 │",
    "│ knip │ 1.0.0 │ 2.0.0 │",
    "WARN something else",
  ];
  let asked: string[] | undefined;
  const ask: AskDates = (names) => {
    asked = names;
    return [new Map([["2.0.0", new Date("2026-10-01T00:00:00Z")]])];
  };
  assert.deepEqual(updatesIn(printed(rows), temporaryFolder(), NOW, ask)?.lines, [
    "a & calc 1.0.0, to 2.0.0, whose age is not known: pnpm dates no such name",
    "actions/checkout v5.0.0, to v6.1.0, whose age is not known: pnpm dates no such name",
    "knip 1.0.0, to 2.0.0 of 2026-10-01",
    "WARN something else",
  ]);
  assert.deepEqual(asked, ["knip"]);
});

test("a row of pnpm's table that goes on over more lines is one package", () => {
  const rows = [
    "│ Package │ Current │ Latest │ Dependents │",
    "│ young │ 1.0.0 │ 1.1.0 │ shop-api, │",
    "│ │ │ │ shop-web │",
    "│ old │ 1.0.0 │ 2.0.0 │ shop-api, │",
    "│ │ │ │ shop-web │",
  ];
  const ask = datesOf({ young: { "1.1.0": "2026-12-24" }, old: { "2.0.0": "2026-10-01" } });
  assert.deepEqual(saidOf(printed(rows, "pnpm outdated -r"), temporaryFolder(), NOW, ask), {
    lines: ["old 1.0.0, to 2.0.0 of 2026-10-01"],
    unknown: [],
  });
});

test("pnpm is asked in the folder of its command, and in none outside the project", () => {
  const folder = temporaryFolder();
  mkdirSync(join(folder, "app"));
  const rows = [HEAD, "│ knip │ 1.0.0 │ 2.0.0 │"];
  let at = "";
  const ask: AskDates = (names, where) => {
    at = where;
    return names.map(() => null);
  };
  updatesIn(printed(rows, "pnpm --dir app outdated"), folder, NOW, ask);
  assert.equal(at, join(folder, "app"));
  const outside = updatesIn(printed(rows, "pnpm --dir .. outdated"), folder, NOW, unasked);
  assert.match(outside?.lines[0] ?? "", /whether it lists updates, and how old each is, is not known:$/);
});

test("the list of another package manager is shown as it was printed, with what is not known of it", () => {
  const rows = ["Package  Current  Wanted  Latest", "left-pad  1.0.0  1.0.0  2.0.0"];
  assert.deepEqual(saidOf(printed(rows, "npm outdated"), temporaryFolder(), NOW, unasked), {
    lines: [
      "`npm outdated` ended with status 1 and printed this, where nothing is installed, and whether it lists updates, and how old each is, is not known:",
      `  ${rows[0]}`,
      `  ${rows[1]}`,
    ],
    unknown: [],
  });
});

test("a command that found nothing says nothing, and one that failed without a word is not known", () => {
  const folder = temporaryFolder();
  assert.deepEqual(saidOf(printed([], "pnpm outdated", 0), folder, NOW, unasked), { lines: [], unknown: [] });
  assert.deepEqual(saidOf(printed([], "pnpm outdated", 1), folder, NOW, unasked), {
    lines: [],
    unknown: ["`pnpm outdated` ended with status 1 and printed nothing"],
  });
});

const STOPPED = "it had not ended after 120 s, and `sh` was stopped";

test("a list that the plugin cut is read whole from the file that it names, or how much is missing is said", () => {
  const folder = temporaryFolder();
  const file = join(folder, "outdated-2.log");
  const given = {
    state: "ran",
    commands: [
      ranAs([], "pip list", null, { why: STOPPED }),
      ranAs([HEAD, "│ knip │ 1.0.0 │ 2.0.0 │"], "pnpm outdated", 1, { more: 2, file }),
    ],
  };
  const day = { "2.0.0": "2026-01-01" };
  const ask = datesOf({ knip: day, tsx: day });
  const unread = {
    lines: ["knip 1.0.0, to 2.0.0 of 2026-01-01"],
    unknown: [
      `\`pip list\`: ${STOPPED}`,
      "`pnpm outdated`: 2 more of its lines, which could not be read: `honsha outdated`, typed in the project, says the file that holds them",
    ],
  };
  assert.deepEqual(saidOf(given, folder, NOW, ask), unread);
  writeFileSync(file, `${HEAD}\n│ knip │ 1.0.0 │ 2.0.0 │\n`);
  assert.deepEqual(saidOf(given, folder, NOW, ask), unread, "the file was written again, or cut");
  const table = [
    "┌─────────┐",
    HEAD,
    "├─────────┤",
    "│ knip │ 1.0.0 │ 2.0.0 │",
    "│ \u001b[1mtsx\u001b[22m │ 1.0.0 │ 2.0.0 │",
    "WARN  more",
  ];
  writeFileSync(file, `${table.join("\n")}\n└─────────┘\n`);
  assert.deepEqual(saidOf(given, folder, NOW, ask), {
    lines: ["knip 1.0.0, to 2.0.0 of 2026-01-01", "tsx 1.0.0, to 2.0.0 of 2026-01-01", "WARN  more"],
    unknown: unread.unknown.slice(0, 1),
  });
});

test("a project that holds no file of dependencies has nothing to update, and that is known", () => {
  const given = { state: "nothing", commands: [] };
  assert.deepEqual(saidOf(given, temporaryFolder(), NOW, unasked), { lines: [], unknown: [] });
});

test("a command that was stopped, or that no profile names, is not known, and stops no other", () => {
  const commands = [ranAs(["a beginning"], "pip list", null, { why: STOPPED }), ranAs([], "pnpm outdated", 0)];
  assert.deepEqual(saidOf({ state: "ran", commands }, temporaryFolder(), NOW, unasked), {
    lines: [],
    unknown: [`\`pip list\`: ${STOPPED}`],
  });
  assert.deepEqual(saidOf({ state: "missing", commands: [] }, "a", NOW, unasked), {
    lines: [],
    unknown: ["`outdated` in its honsha.json names no command that lists them"],
  });
});

test("what is in no form that is known here is not read", () => {
  for (const given of [
    {},
    { state: "asked", commands: [ranAs([])] },
    { state: "ran" },
    { state: "ran", commands: [] },
    ...[
      { command: 3 },
      { status: "1" },
      { why: 3 },
      { lines: "a" },
      { lines: [3] },
      { more: null },
      { file: null },
    ].map((wrong) => printed([], "pnpm outdated", 0, wrong)),
  ])
    assert.equal(updatesIn(given, "a", NOW, unasked), null, JSON.stringify(given));
});

test("pnpm dates the versions that are still published, and one that fails or says no JSON dates nothing", () => {
  const script = `
    const [view, name, ...rest] = process.argv.slice(2);
    if (view !== "view" || rest.join(" ") !== "time versions --json") process.exit(2);
    if (name === "gone") process.exit(1);
    if (name === "odd") console.log("not found");
    const time = { created: "2026-01-01T00:00:00Z", "1.0.0": "2026-01-02T00:00:00Z", "1.0.1": "2026-01-03T00:00:00Z", "1.0.2": "?" };
    if (name === "@a/one") console.log(JSON.stringify({ time, versions: ["1.0.0", "1.0.2"] }));
    if (name === "single") console.log(JSON.stringify({ time, versions: "1.0.0" }));
  `;
  const path = process.env.PATH;
  process.env.PATH = `${programThat("pnpm", script)}${delimiter}${path}`;
  try {
    const dates = new Map([["1.0.0", new Date("2026-01-02T00:00:00Z")]]);
    assert.deepEqual(datesByPnpm(["@a/one", "gone", "odd", "single"], temporaryFolder()), [dates, null, null, dates]);
  } finally {
    process.env.PATH = path;
  }
});

test("a trial version in use is held against the versions that came after it, and one in no known form is said", () => {
  const rows = [HEAD, "│ trial │ 2.0.0-rc.1 │ 2.1.0 │", "│ odd │ link:../odd │ 2.1.0 │"];
  const versions = { "1.9.0": "2026-10-01", "2.0.0": "2026-10-20", "2.1.0": "2026-12-24", "2.1.0-rc.1": "2026-11-20" };
  assert.deepEqual(saidOf(printed(rows), temporaryFolder(), NOW, datesOf({ trial: versions, odd: versions })), {
    lines: [
      "trial 2.0.0-rc.1, to 2.0.0 of 2026-10-20",
      "odd link:../odd, to 2.1.0, which is too young: whether an older one can be taken is not known",
    ],
    unknown: [],
  });
});

test("what pnpm prints in another form than its table is shown whole, and said not to be known", () => {
  const folder = temporaryFolder();
  const failed = ["ERR_PNPM_OUTDATED_NO_LOCKFILE  No lockfile in directory", "Run pnpm install"];
  const json = ["{", '  "knip": { "current": "6.56.2", "latest": "6.57.0" }', "}"];
  for (const [rows, command, status] of [
    [failed, "pnpm outdated", 1],
    [json, "pnpm outdated --json", 1],
    // The status is of what is around pnpm, and says nothing of what pnpm found.
    [failed, "pnpm outdated || true", 0],
    [json, "pnpm dlx another-lister", 0],
  ] as const)
    assert.deepEqual(saidOf(printed([...rows], command, status), folder, NOW, unasked), {
      lines: [
        `\`${command}\` ended with status ${status} and printed this, where nothing is installed, and whether it lists updates, and how old each is, is not known:`,
        ...rows.map((row) => `  ${row}`),
      ],
      unknown: [],
    });
});

test("where pnpm finds nothing to update and warns of something, both are said", () => {
  const warned = ["WARN  the setting x is not known"];
  for (const command of ["pnpm outdated", "pnpm --dir app -r outdated --long"])
    assert.deepEqual(saidOf(printed(warned, command, 0), temporaryFolder(), NOW, unasked), {
      lines: [`\`${command}\` found nothing to update, and printed this:`, `  ${warned[0]}`],
      unknown: [],
    });
});

/** The last version is two days old, and so too young to be named. */
const lineOf = (current: string, latest: string, versions: Record<string, string>): string[] | undefined =>
  updatesIn(
    printed([HEAD, `│ trial │ ${current} │ ${latest} │`]),
    temporaryFolder(),
    NOW,
    datesOf({ trial: { [latest]: "2026-12-24", ...versions } }),
  )?.lines;

test("a newer trial version of a trial one is named, by the order of semantic versions", () => {
  assert.deepEqual(lineOf("3.0.0-rc.0", "3.0.0-rc.2", { "3.0.0-rc.0": "2026-10-01", "3.0.0-rc.1": "2026-11-26" }), [
    "trial 3.0.0-rc.0, to 3.0.0-rc.1 of 2026-11-26",
  ]);
  // A number is no text, a number comes before a word, and a longer name after the one that it opens with.
  for (const [older, newer] of [
    ["rc.9", "rc.10"],
    ["beta.2", "rc.1"],
    ["rc.1", "rc.next"],
    ["rc", "rc.1"],
  ] as const) {
    const day = { [`3.0.0-${newer}`]: "2026-11-26" };
    assert.deepEqual(lineOf(`3.0.0-${older}`, "3.0.0", day), [`trial 3.0.0-${older}, to 3.0.0-${newer} of 2026-11-26`]);
    assert.deepEqual(lineOf(`3.0.0-${newer}`, "3.0.0", { [`3.0.0-${older}`]: "2026-11-26" }), []);
  }
});

test("a word where a newer version would stand is said as it is, and is no version", () => {
  const rows = [HEAD, "│ given-up │ 1.0.0 │ Deprecated │"];
  assert.deepEqual(saidOf(printed(rows), temporaryFolder(), NOW, datesOf({ "given-up": { "1.0.0": "2026-01-01" } })), {
    lines: ['given-up 1.0.0: in the place of a newer version pnpm says "Deprecated"'],
    unknown: [],
  });
});

test("where pnpm names what is not installed, the version in use is the lockfile's, and one at its last or past it is not named", () => {
  const rows = [
    HEAD,
    "│ last │ missing (wanted 3.1.0) │ 3.1.0 │",
    "│ ahead │ missing (wanted 5.0.0-rc.1) │ 4.9.0 │",
    "│ young │ missing (wanted 1.0.0) │ 1.1.0 │",
    "│ old │ missing (wanted 1.0.0) │ 2.0.0 │",
  ];
  const ask = datesOf({
    last: { "3.1.0": "2026-10-01" },
    ahead: { "4.9.0": "2026-10-01" },
    young: { "1.1.0": "2026-12-24" },
    old: { "2.0.0": "2026-10-01" },
  });
  assert.deepEqual(saidOf(printed(rows), temporaryFolder(), NOW, ask), {
    lines: ["old 1.0.0, to 2.0.0 of 2026-10-01"],
    unknown: [],
  });
});
