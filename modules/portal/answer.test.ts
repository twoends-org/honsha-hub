// Tests of who is let in by the portal's server, and of what it says to the others.

import assert from "node:assert/strict";
import { test } from "node:test";
import { type Answer, type Asked, Door, type Which } from "./answer.ts";

const PORT = 4711;
const HOST = `127.0.0.1:${PORT}`;
const SECRET = "what the home holds";

interface Opened {
  door: Door;
  asked: Which[];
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

function opened(isReading = false): Opened {
  const asked: Which[] = [];
  const door = new Door(PORT, (which) => {
    asked.push(which);
    return { html: SECRET, isReading };
  });
  const { headers } = door.answer(get(pathOf(door.address)));
  const root = headers.Location ?? "";
  const cookie = headers["Set-Cookie"]?.split(";")[0] ?? "";
  return { door, asked, root, cookie, ask: (more) => door.answer(get(root, { cookie, ...more })) };
}

function refused({ status, headers, body }: Answer, expected = 403): void {
  assert.equal(status, expected);
  assert.equal(body, "Refused.\n");
  assert.equal(headers["Set-Cookie"], undefined);
}

test("the ticket lets one browser in, by a cookie that no script reads and that goes to the page's own path alone", () => {
  const door = new Door(PORT, () => ({ html: SECRET, isReading: false }));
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
  const door = new Door(PORT, () => ({ html: SECRET, isReading: false }));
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
    for (const url of [root, `${root}again`, `${root}reading`, "/", "/favicon.ico"])
      refused(ask({ cookie: wrong, url }));
  assert.deepEqual(asked, []);
});

test("a `Host` that is not the server's own is refused, with the key or the ticket too", () => {
  const { ask, asked } = opened();
  for (const host of [undefined, "", "127.0.0.1", "localhost:4711", "a-page.example:4711", "127.0.0.1:4712"])
    refused(ask({ host }));
  assert.deepEqual(asked, []);
  const door = new Door(PORT, () => ({ html: SECRET, isReading: false }));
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
  for (const url of ["/", `${root}?a=b`, `${root}../`, `${root}page.css`]) assert.equal(ask({ url }).status, 404);
});

test("the page asks to be loaded again while something is read, by an address that reads nothing old, and stops then", () => {
  const { ask, asked, root } = opened(true);
  assert.equal(ask().headers.Refresh, `2; url=${root}reading`);
  assert.equal(ask({ url: `${root}reading` }).headers.Refresh, `2; url=${root}reading`);
  assert.deepEqual(asked, ["old", "unread"]);
  assert.equal(opened(false).ask().headers.Refresh, undefined);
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
