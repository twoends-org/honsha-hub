// What the answers of the app's routes say to the browser beside their content, and the choices that a page is written in.
// SvelteKit gives the pages the policy of `sveltekit.base.ts`, and every other answer that a route gives has a closed one
// here. The files of the build, and what SvelteKit answers before it calls `handle`, do not pass through here.

import type { Handle, ResolveOptions } from "@sveltejs/kit/hooks";
import { foldIn, MENU_COOKIE } from "#lib/fold.ts";
import { THEME_COOKIE, themeIn } from "#lib/theme.ts";

/** Styles pass for the page that SvelteKit shows where the root layout fails. */
const CLOSED = "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; sandbox";

/** They stand in `app.html`. */
const THEME_PLACE = "%honsha.theme%";
const MENU_PLACE = "%honsha.menu%";

/** The page is written in Latin letters: the browser would ask for their font only once it read the styles. */
const preload: ResolveOptions["preload"] = (file) =>
  file.type === "font" ? file.filename.endsWith("/inter-latin-opsz-normal.woff2") : file.type !== "asset";

export const handle: Handle = async ({ event, resolve }) => {
  const theme = themeIn(event.cookies.get(THEME_COOKIE)) ?? "";
  const menu = foldIn(event.cookies.get(MENU_COOKIE));
  const answer = await resolve(event, {
    preload,
    transformPageChunk: ({ html }) => html.replace(THEME_PLACE, theme).replace(MENU_PLACE, menu),
  });
  // A copy, since the headers of an answer that fetch() gave cannot be changed.
  const response = new Response(answer.body, answer);
  response.headers.set("x-content-type-options", "nosniff");
  if (!response.headers.has("content-security-policy")) response.headers.set("content-security-policy", CLOSED);
  return response;
};
