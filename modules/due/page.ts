// The page of `due`: one row for each folder and for the machine, which opens on all that was found there. It quotes what
// others wrote and names weak points: so it runs no script, loads nothing, and stays on the machine.

import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { printable, shown, slashes } from "../../base/printing.ts";
import {
  type Cell,
  cellOf,
  type Column,
  COLUMN_NAMES,
  COLUMNS,
  type Kind,
  LINE_LIMIT,
  linesOf,
  noneOf,
  offIn,
  type Section,
  totalOf,
} from "./sections.ts";

/**
 * A piece of the page. `markup` makes each, and escapes every text that it is given. The style sheet alone is made one by
 * hand, since it is a file of this plugin: whatever comes from elsewhere is given to `markup` as a text.
 */
interface Markup {
  readonly markup: string;
}

const SIGNS: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

const escaped = (text: string): string => printable(text).replaceAll(/[&<>"']/g, (sign) => SIGNS[sign] ?? "");

function markup(parts: TemplateStringsArray, ...given: (string | Markup | Markup[])[]): Markup {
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

const HEADS: Record<Column, string> = {
  security: "Security",
  reviews: "Reviews",
  open: "Left open",
  updates: "Updates",
};

const LEGEND = [
  "“None” is said only of what was read. “None in the dependencies” says nothing of the code: no scan of the host's " +
    "looks at it there, as in a private repository where that scan is not on, or what it finds is not known.",
  "Nothing looks for the vulnerabilities of the machine's tools: one with a newer version that has been out for long is " +
    "counted among what is left open.",
  "An update waits for the next periodic review, unless something that is due asks for it.",
];

/** Colour is never alone in telling the states apart: each has its own words. */
type State = "some" | "none" | "unknown" | "away";

function wordsOfCell(
  column: Column,
  { count, clean, unlooked, unknown, partly, off, isLooked }: Cell,
): [State, string, string] {
  // A machine is assessed by nobody, and its tools are held against no list of vulnerabilities.
  if (!isLooked) return ["away", column === "reviews" ? "none is asked for" : "not looked at", ""];
  const isKnown = count > 0 || clean.length > 0;
  const notes = [
    ...(unlooked.length === 0 ? [] : [`not looked at: ${unlooked.join(", ")}`]),
    ...(unknown.length === 0 || !isKnown ? [] : [`not known: ${unknown.join(", ")}`]),
    ...(partly.length === 0 ? [] : [`not all is known of ${partly.join(", ")}`]),
    ...(off.length === 0 ? [] : [offIn(off)]),
  ];
  const note = notes.join("; ");
  if (!isKnown) return ["unknown", "not known", note];
  if (count > 0) return ["some", String(count), note];
  const isAll = unknown.length + unlooked.length === 0;
  return [unknown.length === 0 ? "none" : "unknown", isAll ? "none" : `none in ${clean.join(" and ")}`, note];
}

function cell(section: Section, column: Column): Markup {
  const [state, value, note] = wordsOfCell(column, cellOf(section, column));
  return markup`<span class="cell ${column} ${state}"><span class="head">${HEADS[column]}: </span><span class="value">${value}</span> <span class="note">${note}</span></span>`;
}

function tile(sections: Section[], column: Column): Markup {
  const { count, unknown, off } = totalOf(sections, column);
  const unlooked = sections.map((section) => cellOf(section, column).unlooked).filter((each) => each.length > 0);
  const rows = (some: unknown[]): string => `in ${some.length} of ${sections.length} rows`;
  const note = [
    ...(unknown.length === 0 ? [] : [`not all is known ${rows(unknown)}`]),
    ...(unlooked.length === 0
      ? []
      : [`nothing looks at ${[...new Set(unlooked.flat())].join(" and ")} ${rows(unlooked)}`]),
    ...(off.length === 0 ? [] : [`a module that would say more is off ${rows(off)}`]),
  ].join("; ");
  return markup`<div class="tile ${column} ${count > 0 ? "some" : unknown.length > 0 ? "unknown" : "none"}">
<dt>${COLUMNS[column]}</dt>
<dd class="value">${String(count)}</dd>
<dd class="note">${note}</dd>
</div>`;
}

function kindIn(kind: Kind): Markup {
  const none = noneOf(kind);
  if (none !== null) {
    const why = kind.unlooked === null ? "" : shown(`, but nothing looks there: ${kind.unlooked}`, LINE_LIMIT);
    return markup`<section class="empty"><h3>${kind.title}</h3><p>${none}${why}</p></section>`;
  }
  const items = (lines: string[], state: State): Markup[] =>
    lines.map((each) => markup`<li class="${state}">${each}</li>`);
  return markup`<section><h3>${kind.title}</h3>
<ul>
${items(linesOf({ lines: kind.lines }), "some")}
${items(linesOf({ unknown: kind.unknown, off: kind.off }), "unknown")}
</ul></section>`;
}

function inside(section: Section): Markup {
  if ("why" in section) return markup`<p>Not known: ${linesOf({ lines: [section.why] }).join("")}</p>`;
  return markup`<p class="folder">${section.folder ?? "What Claude Code and the plugins need on this computer"}</p>
${section.due.map(kindIn)}
<p class="opens">${section.opens}.</p>
${section.information.map(kindIn)}
${wrongIn(section.wrong)}`;
}

const wrongIn = (wrong: string[]): Markup[] =>
  linesOf({ lines: wrong }).map((each) => markup`<p class="wrong">Not in order: ${each}</p>`);

const row = (section: Section): Markup => markup`<details>
<summary><h2>${section.name}</h2>${COLUMN_NAMES.map((column) => cell(section, column))}</summary>
<div class="inside">
${inside(section)}
</div>
</details>`;

/**
 * It holds where the escape would fail: whatever got in could run nothing, and load nothing. It stops no link, and no
 * element that leads the page to another address: so no address that others wrote is ever made one.
 */
const POLICY = "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";

/**
 * `wrong` is what went wrong with the list as a whole. The page asks for no translation: a browser that offers one would
 * send the text to whoever makes it.
 */
export function pageOf(sections: Section[], took: Kind, at: Date, wrong: string | null): string {
  const style: Markup = { markup: readFileSync(join(import.meta.dirname, "page.css"), "utf8") };
  const when = `${at.toISOString().slice(0, 16).replace("T", " at ")} UTC`;
  return `${
    markup`<!doctype html>
<html lang="en" translate="no">
<head>
<meta charset="utf-8">
<meta name="google" content="notranslate">
<meta http-equiv="Content-Security-Policy" content="${POLICY}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>What is due, ${when}</title>
<style>
${style}
</style>
</head>
<body>
<main>
<header>
<h1>What is due</h1>
<p>As it was on ${when}. The next list writes this page anew. It names weak points of your projects: keep it on this computer.</p>
</header>
<dl>
${COLUMN_NAMES.map((column) => tile(sections, column))}
</dl>
<div class="rows">
<div class="heads" aria-hidden="true"><span>Where</span>${COLUMN_NAMES.map((column) => markup`<span>${HEADS[column]}</span>`)}</div>
${sections.map(row)}
</div>
${wrongIn(wrong === null ? [] : [wrong])}
<footer>
${LEGEND.map((each) => markup`<p>${each}</p>`)}
<p>${took.title}: ${linesOf(took).join("; ")}.</p>
</footer>
</main>
</body>
</html>`.markup
  }\n`;
}

/** In the user's home directory and not in the person's home, whose repository others may read. */
const pageFile = (home: string): string => join(home, ".honsha-hub-due.html");

/**
 * Gives back where it is. Where others use the machine too, none of them reads it: a file that is there would keep the
 * rights that it has, so it goes first.
 */
export function writePage(home: string, page: string): string {
  const file = pageFile(home);
  rmSync(file, { force: true });
  writeFileSync(file, page, { mode: 0o600, flag: "wx" });
  return slashes(file);
}
