// A real run of the portal: the command starts the server, a browser is let in once, the page fills with what Honsha and git
// say, everybody else is refused, and the server ends by itself.

import assert from "node:assert/strict";
import { appendFileSync, existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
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

const asked = join(temporaryFolder(), "asked");
const honsha = honshaThat(`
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
`);
process.env.PATH = `${honsha}${delimiter}${process.env.PATH}`;

/** In the place of a browser: it keeps what it was given to open. */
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
  assert.match(told, /^ok {7}the portal is open in the browser\n/);
  const opening = readFileSync(OPENING, "utf8");
  assert.equal(readFileSync(taken, "utf8"), opening);
  if (process.platform !== "win32") assert.equal(statSync(OPENING).mode & 0o777, 0o600);
  const [ticket = ""] = /http:\/\/127\.0\.0\.1:\d+\/open\/[\w-]+/.exec(opening) ?? [];
  assert.doesNotMatch(told, /http/);

  const { status, headers } = await ask(ticket);
  assert.equal(status, 303);
  assert.ok(!existsSync(OPENING), "the file is gone once it was used");
  assert.equal((await ask(ticket)).status, 403);

  const page = new URL(headers.location as string, ticket).href;
  const cookie = headers["set-cookie"]?.[0]?.split(";")[0] ?? "";
  const first = await ask(page, { cookie });
  assert.match(textIn(first.body), /Project shop being read…/);
  assert.ok(first.headers.refresh);
  const whole = await until(async () => {
    const now = await ask(`${page}reading`, { cookie, "accept-language": "it" });
    return now.headers.refresh === undefined ? now : null;
  });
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
    new Set(["upkeep --json", "doctor --read-only --json"]),
  );
  assert.equal(git(shop, "status", "--porcelain"), "");
  assert.equal(git(hub, "status", "--porcelain"), before);

  // A home that a hand breaks while the portal is open is said on the page, and stops nothing.
  appendFileSync(join(hub, "projects.json"), "broken");
  assert.match(textIn((await ask(page, { cookie })).body), /The home cannot be read .* projects\.json is not JSON/);

  // Nobody who is refused keeps the server going.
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
