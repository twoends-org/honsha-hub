// What the answers of the app's routes say to the browser beside their content, and the theme that a page is written in.
// SvelteKit gives the pages the policy of `sveltekit.base.ts`, and every other answer that a route gives has a closed one
// here. The files of the build, and what SvelteKit answers before it calls `handle`, do not pass through here.

import type { Handle } from "@sveltejs/kit/hooks";
import { THEME_COOKIE, themeIn } from "#lib/theme.ts";

/** Styles pass for the page that SvelteKit shows where the root layout fails. */
const CLOSED = "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; sandbox";

/** It stands in `app.html`. */
const THEME_PLACE = "%honsha.theme%";

export const handle: Handle = async ({ event, resolve }) => {
  const theme = themeIn(event.cookies.get(THEME_COOKIE)) ?? "";
  const answer = await resolve(event, { transformPageChunk: ({ html }) => html.replace(THEME_PLACE, theme) });
  // A copy, since the headers of an answer that fetch() gave cannot be changed.
  const response = new Response(answer.body, answer);
  response.headers.set("x-content-type-options", "nosniff");
  if (!response.headers.has("content-security-policy")) response.headers.set("content-security-policy", CLOSED);
  return response;
};
