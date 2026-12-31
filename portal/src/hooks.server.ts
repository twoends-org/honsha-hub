// What each answer of the app says to the browser beside its content. SvelteKit gives the pages the policy of
// `sveltekit.base.ts`; every other answer has a closed one here.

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
