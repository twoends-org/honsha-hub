// A real run of the portal: the command starts the server, a browser is let in once, the page fills with what Honsha and git
// say, everybody else is refused, and the server ends by itself.

import assert from "node:assert/strict";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { setTimeout as pause } from "node:timers/promises";
import {
  asMerged,
  committed,
  git,
  honshaThat,
  hubOf,
  refusal,
  said,
  slashes,
  temporaryFolder,
} from "../../base/testing.ts";
import { writeProjects } from "../../base/projects.ts";
import { open, opener } from "./open.ts";
import { textIn } from "./testing.ts";

const OPENING = join(homedir(), "honsha-portal.html");

const KEPT = join(homedir(), ".honsha-hub-portal.json");

const asked = join(temporaryFolder(), "asked");
const plugin = temporaryFolder();
const honsha = honshaThat(
  `
  import { appendFileSync } from "node:fs";
  const words = process.argv.slice(2);
  appendFileSync(${JSON.stringify(asked)}, words.join(" ") + "\\n");
  const root = process.cwd().replaceAll("\\\\", "/");
  const project =
    words[0] === "upkeep"
      ? [
          { word: "hole", text: "SECRET", about: "hole", package: "SECRET", vulnerability: "SECRET", severity: "high" },
          { word: "ok", text: "none", about: "code", stands: false, scanned: true },
        ]
      : ["security", "quality", "upkeep"].map((name) => ({ word: "ok", text: "done", about: "review", name }));
  console.log(JSON.stringify({ root, looked: null, project, machine: [] }));
`,
  join(plugin, "bin"),
);
process.env.PATH = `${honsha}${delimiter}${process.env.PATH}`;

const taken = join(temporaryFolder(), "taken.html");
const browser = join(temporaryFolder(), "browser.mjs");
writeFileSync(
  browser,
  `import { copyFileSync } from "node:fs"; copyFileSync(process.argv[2], ${JSON.stringify(taken)});\n`,
);

interface Got {
  status: number | undefined;
  headers: NodeJS.Dict<string | string[]>;
  body: string;
}

const ask = (address: string, headers: Record<string, string> = {}, method = "GET"): Promise<Got> =>
  new Promise((resolve, reject) => {
    const sent = request(address, { method, headers, agent: false }, (response) => {
      let body = "";
      response.setEncoding("utf8").on("data", (text: string) => {
        body += text;
      });
      response.on("end", () => resolve({ status: response.statusCode, headers: response.headers, body }));
    });
    sent.on("error", reject);
    sent.end();
  });

/** Fails where it does not come true in time. */
async function until<What>(look: () => Promise<What | null>, left = 100): Promise<What> {
  const found = await look();
  if (found !== null) return found;
  assert.ok(left > 0, "it did not come true in 20 seconds");
  await pause(200);
  return until(look, left - 1);
}

const isGone = (address: string): Promise<true | null> =>
  ask(address).then(
    () => null,
    () => true,
  );

/** Goes in by the file that the command had the browser open. */
async function letIn(): Promise<{ ticket: string; page: string; cookie: string }> {
  const [ticket = ""] = /http:\/\/127\.0\.0\.1:\d+\/open\/[\w-]+/.exec(readFileSync(taken, "utf8")) ?? [];
  const { status, headers } = await ask(ticket);
  assert.equal(status, 303);
  const cookie = headers["set-cookie"]?.[0]?.split(";")[0] ?? "";
  return { ticket, page: new URL(headers.location as string, ticket).href, cookie };
}

test("the command opens a page that one browser alone can see, which fills with the real state and writes nothing", async () => {
  const shop = committed((folder) => writeFileSync(join(folder, "a-file"), "a\n"));
  git(shop, "commit", "--quiet", "--allow-empty", "--message", "Sell <b>books</b>");
  asMerged(shop);
  const hub = hubOf([]);
  writeProjects(hub, [
    { name: "shop", path: slashes(shop), baselines: [] },
    { name: "gone", path: slashes(join(shop, "gone")), baselines: [] },
    { name: "untold", path: null, baselines: [] },
  ]);
  const before = git(hub, "status", "--porcelain");

  const told = said((log) => open(hub, log, 5000, [process.execPath, browser]));
  assert.ok(
    told.startsWith(
      `ok       the portal is open in the browser. Where no page came, the person opens ${slashes(OPENING)}`,
    ),
  );
  const opening = readFileSync(OPENING, "utf8");
  assert.equal(readFileSync(taken, "utf8"), opening);
  if (process.platform !== "win32") assert.equal(statSync(OPENING).mode & 0o777, 0o600);
  assert.doesNotMatch(told, /http/);

  const { ticket, page, cookie } = await letIn();
  assert.ok(!existsSync(OPENING), "the file is gone once it was used");
  assert.equal((await ask(ticket)).status, 403);

  const first = await ask(page, { cookie });
  assert.match(textIn(first.body), /Project shop being read…/);
  assert.match(String(first.headers.refresh), /^0; url=\/[\w-]+\/reading\/\d+$/);
  // The page that loads itself again goes by the list as it was, and does not wait for git each time.
  const projects = join(hub, "projects.json");
  const listed = readFileSync(projects, "utf8");
  appendFileSync(projects, "broken");
  const { status, body } = await ask(`${page}reading`, { cookie });
  writeFileSync(projects, listed);
  assert.equal(status, 200);
  assert.match(textIn(body), /Project shop/);
  await until(async () => ((await ask(`${page}reading`, { cookie })).status === 303 ? true : null));
  const whole = await ask(page, { cookie, "accept-language": "it" });
  // Of the five seconds after which the server ends.
  assert.equal(whole.headers.refresh, `4; url=${new URL(page).pathname}ended`);
  const text = textIn(whole.body);
  assert.match(text, /3 progetti e la home/);
  assert.match(
    text,
    /shop 1 vulnerabilità nota Ultime modifiche di origin\/main .* Sell <b>books<\/b> .* chore: a home/,
  );
  assert.match(text, /gone non noto: la sua cartella non c'è/);
  assert.match(text, /untold non noto: non è detto dove sia la sua cartella/);
  assert.match(text, /Home La home 1 vulnerabilità nota Ultime modifiche ancora nessuna/);
  assert.doesNotMatch(whole.body, /SECRET|<b>/);

  for (const [refused, expected] of [
    [await ask(page), 403],
    [await ask(page, { cookie: `${cookie}a` }), 403],
    [await ask(page, { cookie, host: "a-page.example" }), 403],
    [await ask(page, { cookie }, "POST"), 405],
  ] as const) {
    assert.equal(refused.status, expected);
    assert.doesNotMatch(refused.body, /shop/);
  }
  assert.deepEqual(
    new Set(readFileSync(asked, "utf8").trim().split("\n")),
    new Set([
      "upkeep --json",
      "doctor --read-only --project --json",
      "doctor --read-only --project --without-host --json",
    ]),
  );
  assert.equal(git(shop, "status", "--porcelain"), "");
  assert.equal(git(hub, "status", "--porcelain"), before);

  // A home that a hand breaks while the portal is open is said on the page, and stops nothing.
  appendFileSync(projects, "broken");
  assert.match(textIn((await ask(page, { cookie })).body), /The home cannot be read .* projects\.json is not JSON/);

  assert.match(
    textIn((await ask(`${page}ended`, { cookie })).body),
    /The portal ends an hour after its page was last loaded/,
  );
});

test("a page that is being read asks for the next one, which comes as a reading ends, and a new portal opens filled", async () => {
  const shop = committed();
  const hub = hubOf([]);
  writeProjects(hub, [{ name: "shop", path: slashes(shop), baselines: [] }]);
  const go = (): void => open(hub, () => {}, 5000, [process.execPath, browser]);
  go();
  const { page, cookie } = await letIn();
  const follow = async (from: Got, loads = 0): Promise<{ last: Got; loads: number }> => {
    const [seconds, next] = String(from.headers.refresh ?? `0; url=${from.headers.location}`).split("; url=");
    if (seconds !== "0") return { last: from, loads };
    return follow(await ask(new URL(next ?? "", page).href, { cookie }), loads + 1);
  };
  const { last, loads } = await follow(await ask(page, { cookie }));
  assert.match(textIn(last.body), /shop 1 known vulnerability Last changes .* chore: a home/);
  // Six readings, which end one by one at the most, and the way back to the page's own address.
  assert.ok(loads <= 8, `it was loaded ${loads} times`);

  const kept = readFileSync(KEPT, "utf8");
  assert.match(kept, /"vulnerabilities": 1/);
  assert.doesNotMatch(kept, /SECRET/);
  const before = readFileSync(asked, "utf8");
  go();
  const next = await letIn();
  const { body, headers } = await ask(next.page, { cookie: next.cookie });
  assert.match(textIn(body), /shop 1 known vulnerability Last changes .* chore: a home/);
  assert.match(String(headers.refresh), /ended$/);
  assert.equal(readFileSync(asked, "utf8"), before);
});

test("with no `honsha` on the PATH, as by a double click, the server finds the one that Claude Code installed", async (context) => {
  const { PATH = "", CLAUDE_CONFIG_DIR } = process.env;
  context.after(() => {
    process.env.PATH = PATH;
    if (CLAUDE_CONFIG_DIR === undefined) delete process.env.CLAUDE_CONFIG_DIR;
    else process.env.CLAUDE_CONFIG_DIR = CLAUDE_CONFIG_DIR;
  });
  const without = PATH.split(delimiter).filter((folder) => !existsSync(join(folder, "honsha")));
  process.env.PATH = without.join(delimiter);
  const claude = temporaryFolder();
  mkdirSync(join(claude, "plugins"));
  const plugins = { "honsha@honsha": [{ scope: "user", installPath: plugin }] };
  writeFileSync(join(claude, "plugins", "installed_plugins.json"), JSON.stringify({ plugins }));
  process.env.CLAUDE_CONFIG_DIR = claude;
  open(hubOf([]), () => {}, 5000, [process.execPath, browser]);
  const { page, cookie } = await letIn();
  await ask(page, { cookie });
  await until(async () => ((await ask(`${page}reading`, { cookie })).status === 303 ? true : null));
  assert.match(textIn((await ask(page, { cookie })).body), /The home 1 known vulnerability/);
});

test("where the last answers cannot be written the page is filled all the same, and says so", async (context) => {
  rmSync(KEPT, { force: true });
  mkdirSync(join(KEPT, "a-folder"), { recursive: true });
  context.after(() => rmSync(KEPT, { recursive: true }));
  open(hubOf([]), () => {}, 5000, [process.execPath, browser]);
  const { page, cookie } = await letIn();
  await ask(page, { cookie });
  await until(async () => ((await ask(`${page}reading`, { cookie })).status === 303 ? true : null));
  const text = textIn((await ask(page, { cookie })).body);
  assert.match(text, /The home 1 known vulnerability .* What was read could not be kept for the next opening: E[A-Z]+/);
});

async function loaded(page: string, cookie: string, times: number): Promise<void> {
  if (times === 0) return;
  await pause(400);
  assert.equal((await ask(page, { cookie })).status, 200);
  await loaded(page, cookie, times - 1);
}

test("the server goes on while its page is loaded, and for nobody else, and answers at one address alone", async () => {
  open(hubOf([]), () => {}, 2500, [process.execPath, browser]);
  const { page, cookie } = await letIn();
  // Another address of this same computer.
  assert.ok(await isGone(page.replace("127.0.0.1", "127.0.0.2")));
  await loaded(page, cookie, 10);
  await until(() => isGone(page));
});

test("where no browser takes it, the command says which file to open, and the file goes with the server", async () => {
  const told = said((log) => open(hubOf([]), log, 1500, [join(temporaryFolder(), "no-such-browser")]));
  assert.ok(
    told.startsWith(`missing  no browser took the portal: the person opens ${slashes(OPENING)} in theirs`),
    told,
  );
  assert.ok(existsSync(OPENING));
  await until(() => Promise.resolve(existsSync(OPENING) ? null : true));
});

test("a server that cannot start is an error, with why", () => {
  const names = ["HOME", "USERPROFILE"] as const;
  const before = names.map((name) => process.env[name]);
  for (const name of names) process.env[name] = join(temporaryFolder(), "gone");
  const why = refusal(() => open(hubOf([]), () => {}, 1500, [process.execPath, browser]));
  for (const [at, name] of names.entries()) process.env[name] = before[at];
  assert.match(why, /^the portal did not start: .*ENOENT/);
});

test("each system opens the file by its own program, which is given no address", () => {
  assert.deepEqual([opener("darwin"), opener("linux")], [["open"], ["xdg-open"]]);
  assert.match(opener("win32").join(" "), /System32.rundll32\.exe url\.dll,FileProtocolHandler$/);
});
