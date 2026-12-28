// The dependencies of a project that can be updated, by the commands that its profile names and `honsha outdated` runs.
// Of pnpm's list each new version is dated and a young one left out; the list of another package manager is shown as it
// was printed.

import { readFileSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { isFolder, objectIn, objectOf } from "../../base/files.ts";
import { runTogether } from "../../base/plugin.ts";

/** How old a version has to be to be named: one that was tampered with is most often withdrawn sooner. */
export const DAYS = 7;
export const DAY_MS = 24 * 60 * 60 * 1000;

const PACKAGE_MS = 20_000;

/** `unknown` says why something is not known, each a line. */
export interface Found {
  lines: string[];
  unknown: string[];
}

export interface Updates extends Found {
  /** How many of the lines name a package, to update or that was given up. */
  count: number;
  /** Whether a list was shown as it was printed, in which nothing could be counted. */
  uncounted: boolean;
}

/** By version, when it came out. */
type Dates = Map<string, Date>;

/** For each package, in their order, its dates, or null where nobody said. */
export type AskDates = (names: string[], folder: string) => (Dates | null)[];

/**
 * The name goes in a line that a shell reads, and none of these signs says anything to one. None opens with a hyphen,
 * which pnpm would read as an option.
 */
const NAME = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/i;

/** Only of the versions that are still published: `time` may hold others. */
function datesIn(printed: string): Dates {
  const { time, versions } = objectIn(printed, "what pnpm printed");
  const published = new Set(Array.isArray(versions) ? versions : [versions]);
  return new Map(
    Object.entries(objectOf(time)).flatMap(([version, at]) => {
      const date = new Date(typeof at === "string" ? at : Number.NaN);
      return published.has(version) && !Number.isNaN(date.getTime()) ? [[version, date] as const] : [];
    }),
  );
}

/** pnpm is asked in the copy of the project: its configuration there says which registry a package comes from. */
export const datesByPnpm: AskDates = (names, folder) =>
  runTogether(
    names.map((name) => ({ words: `pnpm view ${name} time versions --json`, folder, limitMs: PACKAGE_MS })),
  ).map((ran) => {
    if (ran.status !== 0) return null;
    try {
      return datesIn(ran.stdout);
    } catch {
      return null;
    }
  });

/** Null where it is no semantic version; `trial` is empty where it is no trial one. */
function partsOf(version: string): { numbers: number[]; trial: string[] } | null {
  const [, major, minor, patch, trial] = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/.exec(version) ?? [];
  if (major === undefined) return null;
  return { numbers: [Number(major), Number(minor), Number(patch)], trial: trial?.split(".") ?? [] };
}

const isTrial = (version: string): boolean => (partsOf(version)?.trial.length ?? 0) > 0;

/** The order of semantic versions: a number comes before a word, and no part before any. */
function comparedParts(one: string | undefined, other: string | undefined): number {
  if (one === undefined || other === undefined) return Number(one !== undefined) - Number(other !== undefined);
  const [isNumber, isOther] = [/^\d+$/.test(one), /^\d+$/.test(other)];
  if (isNumber && isOther) return Number(one) - Number(other);
  if (isNumber !== isOther) return isNumber ? -1 : 1;
  return Number(one > other) - Number(one < other);
}

/** False where either is no semantic version. */
function isAfter(one: string, other: string): boolean {
  const [these, those] = [partsOf(one), partsOf(other)];
  if (these === null || those === null) return false;
  const numbers = these.numbers.map((number, at) => number - (those.numbers[at] ?? 0)).find((each) => each !== 0);
  if (numbers !== undefined) return numbers > 0;
  // A trial version comes before the one that it tries.
  if (these.trial.length === 0 || those.trial.length === 0) return these.trial.length < those.trial.length;
  const most = Math.max(these.trial.length, those.trial.length);
  const parts = Array.from({ length: most }, (_, at) => comparedParts(these.trial[at], those.trial[at]));
  return (parts.find((each) => each !== 0) ?? 0) > 0;
}

const lastOf = (versions: string[]): string | null =>
  versions.reduce<string | null>((last, each) => (last === null || isAfter(each, last) ? each : last), null);

/**
 * The last version, or where it is too young the last newer one that is not, and null where there is none: a package
 * that comes out every few days would never be named otherwise. A trial version is named only in the place of another
 * trial one, where no full one can be.
 */
function oldEnough(current: string, latest: string, dates: Dates, now: Date): string | null {
  const isOld = (version: string): boolean =>
    now.getTime() - (dates.get(version)?.getTime() ?? Infinity) > DAYS * DAY_MS;
  if (isOld(latest)) return latest;
  const between = [...dates.keys()].filter(
    (version) => isOld(version) && isAfter(version, current) && isAfter(latest, version),
  );
  return lastOf(between.filter((each) => !isTrial(each))) ?? (isTrial(current) ? lastOf(between) : null);
}

/** Of one line, since `stripVTControlCharacters` takes time by the square of its length. */
const ROW_LIMIT = 4000;

interface Ran {
  command: string;
  /** Null where it did not run to its end. */
  status: number | null;
  /** Why what it printed is no list, or null. */
  why: string | null;
  /** The first lines that it printed, how many more there were, and the file that holds all of them. */
  lines: string[];
  more: number;
  file: string;
}

function ranIn(given: unknown): Ran | null {
  const { command, status, why, lines, more, file } = objectOf(given);
  if (typeof command !== "string" || typeof more !== "number" || typeof file !== "string") return null;
  if (status !== null && typeof status !== "number") return null;
  if (why !== null && typeof why !== "string") return null;
  if (!Array.isArray(lines) || !lines.every((each) => typeof each === "string")) return null;
  return { command, status, why, lines, more, file };
}

/** A row of pnpm's table. `shown` is the package as pnpm names it there, as `knip (dev)`. */
interface Row {
  shown: string;
  /** Null where it is no name to ask a registry for, as that of an action of GitHub's. */
  name: string | null;
  current: string;
  latest: string;
}

const cellsOf = (row: string): string[] =>
  row
    .split("│")
    .slice(1, -1)
    .map((cell) => cell.trim());

/** Where nothing is installed, an older pnpm says the version that the lockfile holds in these words. */
const currentIn = (cell: string): string => /^missing \(wanted (.+)\)$/.exec(cell)?.[1] ?? cell;

function tableIn(rows: string[]): { table: Row[]; others: string[] } | null {
  const head = rows.findIndex((row) => ["Package", "Current", "Latest"].every((name) => cellsOf(row).includes(name)));
  if (head === -1) return null;
  const heads = cellsOf(rows[head] ?? "");
  const table: Row[] = [];
  const others = rows.slice(0, head);
  for (const row of rows.slice(head + 1)) {
    const cells = cellsOf(row);
    const cell = (name: string): string => cells[heads.indexOf(name)] ?? "";
    if (cells.length !== heads.length) {
      others.push(row);
      continue;
    }
    const shown = cell("Package");
    // The row before it goes on, in a column that holds more than fits: which projects of a workspace use the package.
    if (shown === "") continue;
    const name = shown.replace(/ \((?:dev|optional|peer)\)$/, "");
    const [current, latest] = [currentIn(cell("Current")), cell("Latest")];
    table.push({ shown, name: NAME.test(name) ? name : null, current, latest });
  }
  return { table, others };
}

/** Null where the command is not pnpm's, or where the folder that it reads is not there or is outside the project. */
function folderOf(command: string, folder: string): string | null {
  if (!/^pnpm\s/.test(command)) return null;
  const at = join(folder, /\s(?:--dir|-C)[ =](\S+)/.exec(command)?.[1] ?? ".");
  const from = relative(folder, at);
  return !from.startsWith("..") && !isAbsolute(from) && isFolder(at) ? at : null;
}

function dated(table: Row[], folder: string, now: Date, ask: AskDates): string[] {
  const names = table.flatMap(({ name }) => name ?? []);
  const dates = ask(names, folder);
  return table.flatMap(({ shown, name, current, latest }) => {
    // Where nothing is installed an older pnpm names every package, those at their last version or past it too.
    if (current === latest || isAfter(current, latest)) return [];
    // pnpm writes a word there of a package that was given up at the version in use.
    if (!/^v?\d/.test(latest)) return [`${shown} ${current}: in the place of a newer version pnpm says "${latest}"`];
    if (name === null) return [`${shown} ${current}, to ${latest}, whose age is not known: pnpm dates no such name`];
    const said = dates[names.indexOf(name)];
    const known = said?.has(latest) === true ? said : null;
    if (known === null) return [`${shown} ${current}, to ${latest}, whose age is not known: pnpm did not say it`];
    const version = oldEnough(current, latest, known, now);
    if (version === null && (partsOf(current) === null || partsOf(latest) === null))
      return [`${shown} ${current}, to ${latest}, which is too young: whether an older one can be taken is not known`];
    if (version === null) return [];
    return [`${shown} ${current}, to ${version} of ${known.get(version)?.toISOString().slice(0, 10)}`];
  });
}

/** `pnpm outdated` with nothing around it that could change how it ends: with 0 it says that nothing can be updated. */
const PNPM_OUTDATED = /^pnpm(?: (?:(?:--dir|-C)[ =][\w./@-]+|-r|--recursive))* outdated(?: [\w./=@:-]+)*$/;

/**
 * Each line as the plugin gives it, which leaves out one with no letter and no digit, as the frame of a table. Null
 * where the file cannot be read, or holds fewer than the plugin counted.
 */
function wholeLines({ lines, more, file }: Ran): string[] | null {
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    return null;
  }
  const all = text
    .split("\n")
    .map((row) => stripVTControlCharacters(row.slice(0, ROW_LIMIT)).trim())
    .filter((row) => /[\p{L}\p{N}]/u.test(row));
  return all.length < lines.length + more ? null : all;
}

const NOTHING: Updates = { lines: [], unknown: [], count: 0, uncounted: false };

function linesOf({ command, status, lines: rows }: Ran, folder: string, now: Date, ask: AskDates): Updates {
  if (rows.length === 0) {
    const silent = `\`${command}\` ended with status ${status} and printed nothing`;
    return { ...NOTHING, unknown: status === 0 ? [] : [silent] };
  }
  const at = folderOf(command, folder);
  const found = at === null ? null : tableIn(rows);
  if (at !== null && found !== null) {
    const updates = dated(found.table, at, now, ask);
    return { ...NOTHING, lines: [...updates, ...found.others], count: updates.length };
  }
  const isNone = status === 0 && PNPM_OUTDATED.test(command);
  const as = isNone
    ? `\`${command}\` found nothing to update, and printed this:`
    : `\`${command}\` ended with status ${status} and printed this, where nothing is installed, and whether it lists updates, and how old each is, is not known:`;
  return { ...NOTHING, lines: [as, ...rows.map((row) => `  ${row}`)], uncounted: !isNone };
}

/** Reads the object of `honsha outdated`: null where it is in no form that is known here. */
export function updatesIn(
  { state, commands }: Record<string, unknown>,
  folder: string,
  now: Date,
  ask: AskDates = datesByPnpm,
): Updates | null {
  if (state === "nothing") return NOTHING;
  if (state === "missing")
    return { ...NOTHING, unknown: ["`outdated` in its honsha.json names no command that lists them"] };
  const ran = Array.isArray(commands) ? commands.map(ranIn) : [];
  if (state !== "ran" || ran.length === 0 || !ran.every((each) => each !== null)) return null;
  const found = ran.map((each): Updates => {
    // What a command that was stopped had printed is the beginning of a list, and no list.
    if (each.why !== null) return { ...NOTHING, unknown: [`\`${each.command}\`: ${each.why}`] };
    const all = each.more === 0 ? each.lines : wholeLines(each);
    const updates = linesOf({ ...each, lines: all ?? each.lines }, folder, now, ask);
    if (all !== null) return updates;
    const cut = `\`${each.command}\`: ${each.more} more of its lines, which could not be read: \`honsha outdated\`, typed in the project, says the file that holds them`;
    return { ...updates, unknown: [...updates.unknown, cut] };
  });
  return {
    lines: found.flatMap((each) => each.lines),
    unknown: found.flatMap((each) => each.unknown),
    count: found.reduce((sum, { count }) => sum + count, 0),
    uncounted: found.some(({ uncounted }) => uncounted),
  };
}

/** `honsha outdated` stops each command of the profile after two minutes. */
export const OUTDATED_MS = 150_000;
