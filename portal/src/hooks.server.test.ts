// Tests of what the answers of the app's routes say to the browser beside their content, and of the theme of a page.

import type { RequestEvent } from "@sveltejs/kit";
import { expect, test } from "vitest";
import { handle } from "./hooks.server.ts";

const eventWith = (theme?: string): RequestEvent =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `handle` reads the cookie of the theme alone
  ({ cookies: { get: (name: string) => (name === "honsha-theme" ? theme : undefined) } }) as RequestEvent;

const answered = async (answer: Response): Promise<Response> =>
  handle({ event: eventWith(), resolve: () => Promise.resolve(answer) });

/** The page as `handle` has SvelteKit write it. */
async function written(theme: string | undefined): Promise<string> {
  const html = '<html data-theme="%honsha.theme%">';
  const answer = await handle({
    event: eventWith(theme),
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

test("a page is written in the theme that was chosen, and in none where the cookie holds anything else", async () => {
  expect(await written("dark")).toBe('<html data-theme="dark">');
  expect(await written(undefined)).toBe('<html data-theme="">');
  expect(await written('"><script>')).toBe('<html data-theme="">');
});
