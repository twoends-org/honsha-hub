// How a page is made of pieces, in which every text that comes from elsewhere is escaped by one function.

import { readFileSync } from "node:fs";
import { printable } from "./printing.ts";

let made: (text: string) => Markup;

/**
 * A piece of a page. `markup` and `styleOf` make each, and nobody else can: what comes from elsewhere, as an object that
 * JSON gives, is none, whatever keys it has.
 */
export class Markup {
  readonly #text: string;

  private constructor(text: string) {
    this.#text = text;
  }

  get markup(): string {
    return this.#text;
  }

  static {
    made = (text) => new Markup(text);
  }
}

const SIGNS: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

const escaped = (text: string): string => printable(text).replaceAll(/[&<>"']/g, (sign) => SIGNS[sign] ?? "");

export function markup(parts: TemplateStringsArray, ...given: (string | Markup | Markup[])[]): Markup {
  const texts = given.map((each) =>
    [each]
      .flat()
      .map((piece) => (piece instanceof Markup ? piece.markup : escaped(String(piece))))
      .join("\n"),
  );
  return made(String.raw({ raw: parts }, ...texts));
}

/** A style sheet goes in as it is: it is given by its path, which is of a file of this plugin. */
export const styleOf = (file: string): Markup => made(readFileSync(file, "utf8"));
