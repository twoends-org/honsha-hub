// The list of `due` as data: a section for each folder and one for the machine, each with its kinds of things. The lines
// that the command prints, the numbers that close them and the page are all made of it, so that they name and count the
// same. Of what nothing looks at, where that is no lack, the page alone speaks.

import { type Log, shown } from "../../base/printing.ts";
import { MACHINE } from "../../base/report.ts";
import type { Found } from "./updates.ts";

/** The plugin cuts what it quotes: this stops a flood alone. */
export const LINE_LIMIT = 2000;

/** What the numbers count, in the order of the page: what is due first, and last what can wait. */
export const COLUMNS = {
  security: "known vulnerabilities, and open alerts on the code",
  reviews: "assessments and reviews that are due",
  open: "things missing, old, wrong or left open",
  updates: "updates that can wait",
};

export type Column = keyof typeof COLUMNS;

export const COLUMN_NAMES = Object.keys(COLUMNS) as Column[];

export interface Kind extends Found {
  title: string;
  /** What it looks at, in words that follow "none in", as "the code". */
  of: string;
  /** Null of figures, which are nothing to do. */
  column: Column | null;
  /** How many of its lines its column counts. */
  count: number;
  /** Whether a list was shown as a program printed it, in which nothing could be counted. */
  uncounted: boolean;
  /** The modules turned off there, which would have said more. */
  off: string[];
  /** Why nothing looks at it there, where that is no lack. */
  unlooked: string | null;
}

/** Each line counts one, unless what was found says otherwise. */
export const kindOf = (
  title: string,
  column: Column | null,
  of: string,
  found: Found & Partial<Pick<Kind, "count" | "uncounted" | "off" | "unlooked">>,
): Kind => ({
  title,
  column,
  of,
  count: found.lines.length,
  uncounted: false,
  off: [],
  unlooked: null,
  ...found,
});

interface Looked {
  name: string;
  /** Null of the machine. */
  folder: string | null;
  due: Kind[];
  /** Opens what is there for information alone. */
  opens: string;
  information: Kind[];
  /** What went wrong while it was looked at. */
  wrong: string[];
}

/** `why` is said of a folder where nothing was looked at. */
export type Section = Looked | { name: string; why: string };

const kindsOf = (section: Section): Kind[] => ("why" in section ? [] : [...section.due, ...section.information]);

export const offIn = (off: string[]): string => `off there: ${off.map((each) => `\`${each}\``).join(", ")}`;

/** Each opens no line of its own, whoever wrote it. */
export const linesOf = ({ lines = [], unknown = [], off = [] }: Partial<Kind>): string[] =>
  [...lines, ...unknown.map((why) => `not known: ${why}`), ...(off.length === 0 ? [] : [offIn(off)])].map((each) =>
    shown(each, LINE_LIMIT),
  );

/** What is said of a kind in which nothing was found and nothing is unknown: null of any other. */
export function noneOf({ lines, unknown, off }: Kind): string | null {
  if (lines.length + unknown.length > 0) return null;
  return `none${off.length === 0 ? "" : `, but for what is ${offIn(off)}`}`;
}

/** What nothing looks at is no lack, and nothing to do: the page alone says it, beside its numbers. */
export function sayKind(kind: Kind, log: Log): void {
  const none = noneOf(kind);
  log(`  ${kind.title}:${none === null ? "" : ` ${none}`}`);
  if (none === null) for (const each of linesOf(kind)) log(`    ${each}`);
}

export function saySection(section: Section, log: Log): void {
  if ("why" in section) {
    log(`${section.name}: not known: ${section.why}`);
    return;
  }
  log(section.folder === null ? MACHINE : `${section.name}, ${section.folder}:`);
  for (const kind of section.due) sayKind(kind, log);
  log(`  ${section.opens}:`);
  for (const kind of section.information) sayKind(kind, log);
  for (const each of section.wrong) log(`  Not in order: ${each}`);
}

/** What a section says for one column. */
export interface Cell {
  count: number;
  /** What is known, and holds nothing. */
  clean: string[];
  /** What nothing looks at there, where that is no lack. */
  unlooked: string[];
  /** What is not known, or not whole, and nothing was found in. */
  unknown: string[];
  /** What something was found in, and more may be there. */
  partly: string[];
  /** The modules turned off there, which would have said more. */
  off: string[];
  isLooked: boolean;
}

const isWhole = ({ unknown, uncounted }: Kind): boolean => unknown.length === 0 && !uncounted;

export function cellOf(section: Section, column: Column): Cell {
  const own = kindsOf(section).filter((kind) => kind.column === column);
  const named = (is: (kind: Kind) => boolean): string[] => own.filter(is).map(({ of }) => of);
  return {
    count: own.reduce((sum, { count }) => sum + count, 0),
    clean: named((kind) => isWhole(kind) && kind.count === 0 && kind.unlooked === null),
    unlooked: named((kind) => kind.unlooked !== null),
    unknown: named((kind) => !isWhole(kind) && kind.count === 0),
    partly: named((kind) => !isWhole(kind) && kind.count > 0),
    off: own.flatMap(({ off }) => off),
    isLooked: "why" in section || own.length > 0,
  };
}

interface Total {
  count: number;
  where: { name: string; count: number }[];
  /** The sections of which not all is known. */
  unknown: string[];
  /** The sections where a module is off that would have said more. */
  off: string[];
}

export function totalOf(sections: Section[], column: Column): Total {
  const cells = sections.map((section) => ({
    name: section.name,
    isRead: !("why" in section),
    ...cellOf(section, column),
  }));
  return {
    count: cells.reduce((sum, { count }) => sum + count, 0),
    where: cells.filter(({ count }) => count > 0).map(({ name, count }) => ({ name, count })),
    unknown: cells
      .filter(({ isRead, unknown, partly }) => !isRead || unknown.length + partly.length > 0)
      .map(({ name }) => name),
    off: cells.filter(({ off }) => off.length > 0).map(({ name }) => name),
  };
}

const capital = (text: string): string => `${text.slice(0, 1).toUpperCase()}${text.slice(1)}`;

export function sayTotals(sections: Section[], log: Log): void {
  for (const column of COLUMN_NAMES) {
    const { count, where, unknown, off } = totalOf(sections, column);
    const each = where.map((one) => `${one.name} ${one.count}`).join(", ");
    log(
      `  ${capital(COLUMNS[column])}: ${count}${each === "" ? "" : ` (${each})`}` +
        (unknown.length === 0 ? "" : `; not all is known of ${unknown.join(", ")}`) +
        (off.length === 0 ? "" : `; a module that would say more is off in ${off.join(", ")}`),
    );
  }
}
