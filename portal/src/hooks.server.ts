// What the answers of the app's routes say to the browser beside their content. SvelteKit gives the pages the policy of
// `sveltekit.base.ts`, and every other answer that a route gives has a closed one here. The files of the build, and what
// SvelteKit answers before it looks for a route, do not pass through here.

import type { Handle } from "@sveltejs/kit/hooks";

/** Styles pass for the page that SvelteKit shows where the root layout fails. */
const CLOSED = "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; sandbox";

export const handle: Handle = async ({ event, resolve }) => {
  const answer = await resolve(event);
  // A copy, since the headers of an answer that fetch() gave cannot be changed.
  const response = new Response(answer.body, answer);
  response.headers.set("x-content-type-options", "nosniff");
  if (!response.headers.has("content-security-policy")) response.headers.set("content-security-policy", CLOSED);
  return response;
};
