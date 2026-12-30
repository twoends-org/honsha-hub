// Tests of who is let in by the portal's server, and of what it says to the others.

import assert from "node:assert/strict";
import { test } from "node:test";
import { type Answer, type Asked, Door, type Pages, type Which } from "./answer.ts";

const PORT = 4711;
const HOST = `127.0.0.1:${PORT}`;
const SECRET = "what the home holds";
const ENDS = "it ends";
const ENDS_AFTER = 3420;

const ENDED = 7;

const pages = (isReading = () => false, asked: Which[] = [], waited: number[] = []): Pages => ({
  shown(which) {
    asked.push(which);
    return { html: SECRET, isReading: isReading(), endedCount: ENDED };
  },
  outOfDate(endedCount) {
    waited.push(endedCount);
    return Promise.resolve();
  },
  ended: () => ENDS,
});

const newDoor = (): Door => new Door(PORT, pages(), ENDS_AFTER);

interface Opened {
  door: Door;
  asked: Which[];
  /** Of which page each request waited for the next. */
  waited: number[];
  respond(more?: Partial<Asked>, isGone?: boolean): Promise<Answer | null>;
  ask(more?: Partial<Asked>): Answer;
  /** The path of the page, and the cookie that the browser sends for it. */
  root: string;
  cookie: string;
}

const get = (url: string, more: Partial<Asked> = {}): Asked => ({
  method: "GET",
  host: HOST,
  url,
  cookie: undefined,
  language: undefined,
  ...more,
});

const pathOf = (address: string): string => address.replace(`http://${HOST}`, "");

function opened(isReading?: () => boolean): Opened {
  const asked: Which[] = [];
  const waited: number[] = [];
  const door = new Door(PORT, pages(isReading, asked, waited), ENDS_AFTER);
  const { headers } = door.answer(get(pathOf(door.address)));
  const root = headers.Location ?? "";
  const cookie = headers["Set-Cookie"]?.split(";")[0] ?? "";
  const request = (more?: Partial<Asked>): Asked => get(root, { cookie, ...more });
  const ask = (more?: Partial<Asked>): Answer => door.answer(request(more));
  const respond = (more?: Partial<Asked>, isGone = false): Promise<Answer | null> =>
    door.respond(request(more), () => isGone);
  return { door, asked, waited, root, cookie, ask, respond };
}

function refused({ status, headers, body, keeps }: Answer, expected = 403): void {
  assert.equal(status, expected);
  assert.equal(body, "Refused.\n");
  assert.equal(keeps, false);
  assert.equal(headers["Set-Cookie"], undefined);
}

test("the ticket lets one browser in, by a cookie that no script reads and that goes to the page's own path alone", () => {
  const door = newDoor();
  const ticket = pathOf(door.address);
  assert.equal(door.isOpened, false);
  const { status, headers, body } = door.answer(get(ticket));
  assert.equal(status, 303);
  assert.equal(body, "\n");
  assert.match(
    headers["Set-Cookie"] ?? "",
    /^honsha-portal-4711=[\w-]{43}; Path=\/[\w-]{43}\/; HttpOnly; SameSite=Lax$/,
  );
  assert.ok(headers["Set-Cookie"]?.includes(`Path=${headers.Location};`));
  assert.equal(door.isOpened, true);
  refused(door.answer(get(ticket)));
  assert.equal(door.address, `http://${HOST}/open/`);
  refused(door.answer(get("/open/")));
});

test("a wrong ticket is refused, and leaves the right one as it is", () => {
  const door = newDoor();
  for (const wrong of ["/open/", "/open/a", `${pathOf(door.address)}a`]) refused(door.answer(get(wrong)));
  assert.equal(door.answer(get(pathOf(door.address))).status, 303);
});

test("each run has a key, a ticket and a path of its own", () => {
  const [one, other] = [opened(), opened()];
  assert.notEqual(one.cookie, other.cookie);
  assert.notEqual(one.root, other.root);
  refused(one.door.answer(get(one.root, { cookie: other.cookie })));
});

test("the page is given to whoever holds the key, among other cookies too", () => {
  const { ask, asked, cookie } = opened();
  assert.equal(ask().body, SECRET);
  assert.equal(ask({ cookie: `a=b; ${cookie}; c=d` }).body, SECRET);
  assert.deepEqual(asked, ["old", "old"]);
});

test("a request without the key, or with a wrong one, is refused wherever it asks, and nothing is read for it", () => {
  const { ask, asked, cookie, root } = opened();
  for (const wrong of [undefined, "", "honsha-portal-4711=", `${cookie}a`, cookie.slice(0, -1), `x${cookie}`])
    for (const url of [root, `${root}again`, `${root}reading`, `${root}reading/7`, "/", "/favicon.ico"])
      refused(ask({ cookie: wrong, url }));
  assert.deepEqual(asked, []);
});

test("a `Host` that is not the server's own is refused, with the key or the ticket too", () => {
  const { ask, asked } = opened();
  for (const host of [undefined, "", "127.0.0.1", "localhost:4711", "a-page.example:4711", "127.0.0.1:4712"])
    refused(ask({ host }));
  assert.deepEqual(asked, []);
  const door = newDoor();
  refused(door.answer(get(pathOf(door.address), { host: "a-page.example:4711" })));
  assert.equal(door.isOpened, false);
});

test("a method that is not GET is refused, with the key too", () => {
  const { ask, asked } = opened();
  for (const method of [undefined, "HEAD", "POST", "PUT", "DELETE", "OPTIONS", "get"]) refused(ask({ method }), 405);
  assert.deepEqual(asked, []);
});

test("with the key too, there is nothing at another path", () => {
  const { ask, root } = opened();
  for (const url of [
    "/",
    `${root}reading/`,
    `${root}reading/a`,
    `${root}reading/-1`,
    `${root}?a=b`,
    `${root}../`,
    `${root}page.css`,
  ])
    assert.equal(ask({ url }).status, 404);
});

test("the page loads itself again while something is read, reads nothing old for that, and ends at its own address", () => {
  let isReading = true;
  const { ask, asked, root } = opened(() => isReading);
  const reload = `0; url=${root}reading/${ENDED}`;
  assert.equal(ask().headers.Refresh, reload);
  assert.equal(ask({ url: `${root}reading/3` }).headers.Refresh, reload);
  isReading = false;
  const { status, headers } = ask({ url: `${root}reading/${ENDED}` });
  assert.deepEqual([status, headers.Location], [303, root]);
  assert.equal(ask().body, SECRET);
  // However long the reading took, the page that it ends with begins none; a reload by the person does.
  assert.deepEqual(asked, ["old", "unread", "unread", "unread"]);
  ask();
  assert.equal(asked.at(-1), "old");
});

test("a page that stays open leads to the one that says the end, which does not keep the server going", () => {
  const { ask, asked, root } = opened();
  assert.equal(ask().headers.Refresh, `${ENDS_AFTER}; url=${root}ended`);
  assert.equal(ask().keeps, true);
  asked.length = 0;
  const { status, body, headers, keeps } = ask({ url: `${root}ended` });
  assert.deepEqual([status, body, headers.Refresh, keeps, asked], [200, ENDS, undefined, false, []]);
  refused(ask({ url: `${root}ended`, cookie: "" }));
});

test("one address has all read again, and leads back to the page", () => {
  const { ask, asked, root } = opened();
  const { status, headers } = ask({ url: `${root}again` });
  assert.deepEqual([status, headers.Location, asked], [303, `${root}reading`, ["all"]]);
});

test("every answer keeps the browser from running or loading anything, from keeping it, and from saying where it was", () => {
  const { ask } = opened();
  for (const { headers } of [ask(), ask({ cookie: "" }), ask({ method: "POST" }), ask({ url: "/" })]) {
    assert.match(headers["Content-Security-Policy"] ?? "", /^default-src 'none'; style-src 'unsafe-inline'; /);
    assert.match(headers["Content-Security-Policy"] ?? "", /frame-ancestors 'none'/);
    assert.equal(headers["Cache-Control"], "no-store");
    assert.equal(headers["Referrer-Policy"], "no-referrer");
    assert.equal(headers["X-Content-Type-Options"], "nosniff");
  }
});

test("only a page that asks for the next one waits, and nobody waits who is not let in", async () => {
  const { door, respond, waited, root, cookie } = opened();
  const url = `${root}reading/3`;
  const others = [root, `${root}reading`, `${root}again`, `${root}ended`, "/reading/3"].map((other) => ({
    url: other,
  }));
  await Promise.all(others.map((other) => respond(other)));
  const outsiders = [{ cookie: "" }, { cookie: `${cookie}a` }, { host: "a-page.example:4711" }];
  for (const answer of await Promise.all(outsiders.map((more) => respond({ url, ...more })))) {
    assert.ok(answer);
    refused(answer);
  }
  await respond({ url, method: "POST" });
  await door.respond(get(pathOf(door.address)), () => false);
  assert.deepEqual(waited, []);
  assert.equal((await respond({ url }))?.status, 303);
  assert.deepEqual(waited, [3]);
});

test("a held request that the browser left has no answer, and leaves the person's next reload as it would be", async () => {
  const { ask, asked, respond, root } = opened();
  assert.equal(await respond({ url: `${root}reading/3` }, true), null);
  assert.deepEqual(asked, []);
  ask();
  assert.deepEqual(asked, ["old"]);
});
