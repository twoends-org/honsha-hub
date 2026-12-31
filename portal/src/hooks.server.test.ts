// Tests of what the answers of the app's routes say to the browser beside their content.

import type { RequestEvent } from "@sveltejs/kit";
import { expect, test } from "vitest";
import { handle } from "./hooks.server.ts";

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `handle` hands the event on and reads nothing of it
const EVENT = {} as RequestEvent;

const answered = async (answer: Response): Promise<Response> =>
  handle({ event: EVENT, resolve: () => Promise.resolve(answer) });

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
