// Light or dark. With no choice of the person's the page follows the system. `kept.ts` says how the choice is kept.

export const THEME_COOKIE = "honsha-theme";

export type Theme = "light" | "dark";

export const themeIn = (held: string | undefined): Theme | null => (held === "light" || held === "dark" ? held : null);

/** The other one than what is shown. Null is the system's: a choice that says the same as the system is none. */
export function turned(chosen: Theme | null, system: Theme): Theme | null {
  const shown = chosen ?? system;
  const other = shown === "light" ? "dark" : "light";
  return other === system ? null : other;
}
