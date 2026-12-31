// Light or dark. With no choice of the person's the page follows the system. The choice is in a cookie, since the portal
// has another port at each start, and what a browser keeps otherwise it keeps by port. Every server on this address is
// sent it: it holds one of two words.

export const THEME_COOKIE = "honsha-theme";

export type Theme = "light" | "dark";

/** What the cookie holds is written by anyone on this address: any other value is no choice. */
export const themeIn = (held: string | undefined): Theme | null => (held === "light" || held === "dark" ? held : null);

/** The other one than what is shown. Null is the system's: a choice that says the same as the system is none. */
export function turned(chosen: Theme | null, system: Theme): Theme | null {
  const shown = chosen ?? system;
  const other = shown === "light" ? "dark" : "light";
  return other === system ? null : other;
}

/** `Lax`, since the portal is opened from a file, for which a `Strict` one is not sent. */
export function cookieOf(chosen: Theme | null): string {
  const kept = chosen === null ? "; Max-Age=0" : `${chosen}; Max-Age=${365 * 24 * 60 * 60}`;
  return `${THEME_COOKIE}=${kept}; Path=/; SameSite=Lax`;
}
