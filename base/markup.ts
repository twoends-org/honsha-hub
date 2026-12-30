// How a page is made of pieces, in which every text that comes from elsewhere is escaped by one function.

import { printable } from "./printing.ts";

/**
 * A piece of a page. `markup` makes each, and escapes every text that it is given. A style sheet alone is made one by
 * hand, since it is a file of this plugin: whatever comes from elsewhere is given to `markup` as a text.
 */
export interface Markup {
  readonly markup: string;
}

const SIGNS: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

const escaped = (text: string): string => printable(text).replaceAll(/[&<>"']/g, (sign) => SIGNS[sign] ?? "");

export function markup(parts: TemplateStringsArray, ...given: (string | Markup | Markup[])[]): Markup {
  const texts = given.map((each) =>
    typeof each === "string"
      ? escaped(each)
      : [each]
          .flat()
          .map((piece) => piece.markup)
          .join("\n"),
  );
  return { markup: String.raw({ raw: parts }, ...texts) };
}
