// How long the checks, the reviews and the publications of a project took, in the last week and before it, from what
// `honsha times` keeps there; and how long the list of `due` took to make, which is kept here. Figures alone: what they
// come to is the person's to say.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { objectOf } from "../../base/files.ts";
import { wordsOf } from "../../base/printing.ts";
import type { Found } from "./updates.ts";

/** How many days the last week has. */
export const WEEK = 7;
const DAY_MS = 86_400_000;

/** With fewer runs behind it a time is not known: one of them alone would be it. */
const ENOUGH = 3;

/** The kinds of run that a project keeps the times of, by the `what` of their lines. */
const KINDS = { checks: "the checks", review: "the reviewers of a round", publish: "a publication" };

const isKind = (what: string): what is keyof typeof KINDS => Object.hasOwn(KINDS, what);

/** A run that `honsha times` tells of. */
interface Run {
  at: number;
  took: number;
  kind: keyof typeof KINDS;
  /** What it is, and on which system: its time is held against those of the same alone. */
  like: string;
  /** Whether it found nothing, where it looks for something. */
  clean?: boolean;
  /** What the checks are, where it is a run of them: as `like`, it is held against the same alone. */
  commands?: string[];
}

/** The reviewers of a round, of which change and which one of it. */
interface Round extends Run {
  change: string;
  number: number;
}

const isCount = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;
const isText = (value: unknown): value is string => typeof value === "string";
const isTexts = (value: unknown): value is string[] => Array.isArray(value) && value.every(isText);

/** What a line tells of; or how many lines it stands for that cannot be read, none where nothing is said of it here. */
function runIn(held: Record<string, unknown>): Run | Round | number {
  const { what, at, took, platform, key, commands, passed, reused, change, round, findings, lines } = held;
  if (what === "unread" && isCount(lines)) return lines;
  if (!isText(what)) return 1;
  // The plugin may come to keep times of other things.
  if (!isKind(what)) return 0;
  const run = { kind: what, at: isText(at) ? Date.parse(at) : Number.NaN, took };
  if (Number.isNaN(run.at) || !hasTook(run) || !isText(platform)) return 1;
  if (what === "publish") return { ...run, like: `${KINDS[what]}, on ${platform}` };
  if (what === "checks") {
    if (!isText(key) || !isTexts(commands) || typeof passed !== "boolean" || typeof reused !== "boolean") return 1;
    // What an earlier run passed was taken in place of this one, which took no time of its own.
    return reused ? 0 : { ...run, like: `${KINDS[what]} \`${key}\`, on ${platform}`, clean: passed, commands };
  }
  const found = Object.values(objectOf(findings));
  if (!isText(change) || !isCount(round) || typeof passed !== "boolean") return 1;
  if (found.length === 0 || !found.every(isCount)) return 1;
  // A round may send the change back for what it does not do, with no finding beside it.
  const clean = passed && found.every((each) => each === 0);
  return { ...run, like: `${KINDS[what]}, on ${platform}`, clean, change, number: round };
}

const hasTook = <Held extends { took: unknown }>(held: Held): held is Held & { took: number } => isCount(held.took);

/** A time in minutes and seconds. */
function inWords(took: number): string {
  const seconds = Math.round(took / 1000);
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

const counted = (count: number, one: string, many = `${one}s`): string => `${count} ${count === 1 ? one : many}`;

/** The one in the middle, of which half are no more: null with too few to say it. */
const middle = (numbers: number[]): number | null =>
  numbers.length < ENOUGH
    ? null
    : (numbers.toSorted((one, other) => one - other)[Math.floor((numbers.length - 1) / 2)] ?? null);

/** The time in the middle of some, and how many it stands on. */
function usual(times: number[]): string {
  const time = middle(times);
  return `${time === null ? "not known" : inWords(time)} (${counted(times.length, "run")})`;
}

/** What is said of the last week, beside what is said of the weeks before it. */
type Both = <Each extends Run>(
  runs: Each[],
  last: (some: Each[]) => string,
  before?: (some: Each[]) => string,
) => string;

const bothFrom =
  (since: number): Both =>
  (runs, last, before = last) =>
    `${last(runs.filter(({ at }) => at >= since))}, before ${before(runs.filter(({ at }) => at < since))}`;

/** How long runs of one kind took, and for the checks how many found nothing, and which they are. */
function sayKindOfRun(alike: Run[], both: Both): string {
  const [{ like, commands } = { like: "" }] = alike;
  const timed = (runs: Run[]): string => `${like}: ${both(runs, (some) => usual(some.map(({ took }) => took)))}`;
  if (commands === undefined) return timed(alike);
  // Checks that fail end where they fail: how long those took is no time of all of them.
  const words = commands.map((each) => `\`${each}\``).join(", ");
  return `${timed(alike.filter(({ clean }) => clean))}; found nothing ${both(alike, foundNothing)}; they are ${words}`;
}

const foundNothing = (runs: Run[]): string => `${runs.filter(({ clean }) => clean).length} of ${runs.length}`;

/** The last round of each change, in the order in which the changes came to it. */
function lastRounds(rounds: Round[]): Round[] {
  const last = new Map<string, Round>();
  for (const round of rounds) {
    // One that is recorded late is no later round.
    if (round.number < (last.get(round.change)?.number ?? 0)) continue;
    last.delete(round.change);
    last.set(round.change, round);
  }
  return [...last.values()];
}

/** How many rounds the changes took, and which of the rounds found nothing. */
function sayRounds(rounds: Round[], both: Both): string[] {
  if (rounds.length === 0) return [];
  const numbers = (changes: Round[]): number[] => changes.map(({ number }) => number);
  const each = (changes: Round[]): string =>
    `${changes.length === 0 ? "none" : numbers(changes).join(", ")} (${counted(changes.length, "change")})`;
  const together = (changes: Round[]): string => {
    const usually = middle(numbers(changes));
    return `${usually === null ? "not known" : `${usually} in the middle`} (${counted(changes.length, "change")})`;
  };
  const byNumber = [...Map.groupBy(rounds, ({ number }) => number)].toSorted(([one], [other]) => one - other);
  return [
    `the rounds that each change took: ${both(lastRounds(rounds), each, together)}`,
    ...byNumber.map(([number, same]) => `round ${number} of a change: found nothing ${both(same, foundNothing)}`),
  ];
}

/** What a line of `honsha times` holds: nothing that is known here where it is no object. */
const heldIn = (text: string): Record<string, unknown> => objectOf(JSON.parse(text));

/**
 * What the lines of `honsha times` come to: for each kind of run how long it took, how many found nothing, and how many
 * rounds the changes took, in the last week and before it; and of which kinds no run that can be read is kept. Null where
 * a line is in no form that is known here.
 */
export function timesIn(printed: string[], now: Date): Found | null {
  let held: Record<string, unknown>[];
  try {
    held = printed.filter((text) => text.trim() !== "").map(heldIn);
  } catch {
    return null;
  }
  const read = held.map(runIn);
  const runs = read.filter((run) => typeof run === "object");
  const unread = read.reduce<number>((sum, each) => sum + (typeof each === "number" ? each : 0), 0);
  const kept = new Set(runs.map(({ kind }) => kind));
  const none = Object.entries(KINDS).flatMap(([kind, name]) => (isKind(kind) && !kept.has(kind) ? [name] : []));
  const unknown = [
    ...(unread === 0 ? [] : [`${counted(unread, "line")} of what is kept there cannot be read`]),
    ...none.map((name) => `${name}: no run that can be read is kept there`),
  ];
  const both = bothFrom(now.getTime() - WEEK * DAY_MS);
  const kinds = Map.groupBy(runs, ({ like, commands }) => JSON.stringify([like, commands]));
  return {
    lines: [
      ...[...kinds.values()].map((alike) => sayKindOfRun(alike, both)),
      ...sayRounds(
        runs.filter((run) => "change" in run),
        both,
      ),
    ],
    unknown,
  };
}

/** Where it is kept how long the last lists took, in the user's home directory: a schedule is a machine's. */
const listsFile = (home: string): string => join(home, ".honsha-hub-times.json");

/** A list that was made: when it was, how long it took, and how many folders it looked at. */
interface List {
  at: string;
  took: number;
  folders: number;
}

/** How many lists are kept: a year of Mondays. */
const MOST_LISTS = 52;

function listsBefore(home: string): List[] {
  try {
    const held: unknown = JSON.parse(readFileSync(listsFile(home), "utf8"));
    return Array.isArray(held)
      ? held.filter((each): each is List => {
          const { at, took, folders } = objectOf(each);
          return isText(at) && isCount(took) && isCount(folders);
        })
      : [];
  } catch {
    // Where it is not there, or cannot be read, no list came before: it is written anew.
    return [];
  }
}

/**
 * Keeps how long this list took, and says it beside those before it that looked at as many folders. Where it cannot be
 * kept, that is said too: the next lists are then held against fewer.
 */
export function listTook(home: string, list: List): Found {
  const before = listsBefore(home);
  const unknown: string[] = [];
  try {
    writeFileSync(listsFile(home), `${JSON.stringify([...before, list].slice(-MOST_LISTS), null, 2)}\n`);
  } catch (error) {
    unknown.push(`how long the next ones take beside it, since it could not be kept: ${wordsOf(error)}`);
  }
  const alike = before.filter(({ folders }) => folders === list.folders).map(({ took }) => took);
  const many = counted(list.folders, "folder");
  return {
    lines: [`this one took ${inWords(list.took)}, and those before it that looked at ${many} too ${usual(alike)}`],
    unknown,
  };
}
