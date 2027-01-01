// Tests of what the answers of the app's routes say to the browser beside their content, and of the choices that a page is written in.

import type { RequestEvent } from "@sveltejs/kit";
import type { ResolveOptions } from "@sveltejs/kit/hooks";
import { expect, test } from "vitest";
import { handle } from "./hooks.server.ts";

const eventWith = (held: Record<string, string>): RequestEvent =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `handle` reads its cookies alone
  ({ cookies: { get: (name: string) => held[name] } }) as RequestEvent;

const answered = async (answer: Response): Promise<Response> =>
  handle({ event: eventWith({}), resolve: () => Promise.resolve(answer) });

/** The page as `handle` has SvelteKit write it. */
async function written(held: Record<string, string>): Promise<string> {
  const html = '<html data-theme="%honsha.theme%" data-menu="%honsha.menu%">';
  const answer = await handle({
    event: eventWith(held),
    resolve: async (_event, options) => new Response(await options?.transformPageChunk?.({ html, done: true })),
  });
  return answer.text();
}

test("an answer with no policy of its own is given one that lets it run and load nothing", async () => {
  const { headers } = await answered(new Response("{}"));
  const policy = headers.get("content-security-policy");
  expect(policy).toMatch(/^default-src 'none'; /);
  expect(policy).toMatch(/frame-ancestors 'none'; sandbox$/);
  expect(headers.get("x-content-type-options")).toBe("nosniff");
});

test("a page keeps the policy that SvelteKit gave it, with its status and its text", async () => {
  const policy = "default-src 'none'; script-src 'self'";
  const page = new Response("a page", { status: 404, headers: { "content-security-policy": policy } });
  const answer = await answered(page);
  expect(answer.headers.get("content-security-policy")).toBe(policy);
  expect(answer.headers.get("x-content-type-options")).toBe("nosniff");
  expect([answer.status, await answer.text()]).toEqual([404, "a page"]);
});

test("an answer whose headers cannot be changed has them all the same", async () => {
  const { headers } = await answered(Response.redirect("http://127.0.0.1/"));
  expect(headers.get("x-content-type-options")).toBe("nosniff");
  expect(headers.get("location")).toBe("http://127.0.0.1/");
});

test("a page is written in the theme that was chosen and with its menu folded, and in none where a cookie holds anything else", async () => {
  const both = { "honsha-theme": "dark", "honsha-menu": "folded" };
  expect(await written(both)).toBe('<html data-theme="dark" data-menu="folded">');
  expect(await written({})).toBe('<html data-theme="" data-menu="">');
  const others = { "honsha-theme": '"><script>', "honsha-menu": '"><script>' };
  expect(await written(others)).toBe('<html data-theme="" data-menu="">');
});

test("a page asks at once for its scripts, its styles and the Latin letters of its font, and for no other font", async () => {
  const given: ResolveOptions["preload"][] = [];
  await handle({
    event: eventWith({}),
    resolve: (_event, options) => {
      given.push(options?.preload);
      return Promise.resolve(new Response());
    },
  });
  const [preload] = given;
  const fonts = "node_modules/@fontsource-variable/inter/files";
  const files = [
    { type: "js", path: "a.js" },
    { type: "css", path: "a.css" },
    { type: "font", path: "a.woff2", filename: `${fonts}/inter-latin-opsz-normal.woff2` },
    { type: "font", path: "b.woff2", filename: `${fonts}/inter-latin-ext-opsz-normal.woff2` },
  ] as const;
  expect(files.map((file) => preload?.(file))).toEqual([true, true, true, false]);
});
