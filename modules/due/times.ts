// How long the checks, the reviews and the publications of a project took, in the last week and before it, from what
// `honsha times` keeps there; and how long the list of `due` took to make, which is kept here. Figures alone: it judges
// nothing.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { objectOf } from "../../base/files.ts";
import { wordsOf } from "../../base/printing.ts";
import type { Found } from "./updates.ts";

export const WEEK = 7;
const DAY_MS = 86_400_000;

/** With fewer runs behind it a time is not known: one of them alone would be it. */
const ENOUGH = 3;

/** By the `what` of the lines of `honsha times`. */
const KINDS = { checks: "the checks", review: "the reviewers of a round", publish: "a publication" };

const isKind = (what: string): what is keyof typeof KINDS => Object.hasOwn(KINDS, what);

interface Run {
  at: number;
  took: number;
  kind: keyof typeof KINDS;
  /** What it is, and on which system: its time is held against those of the same alone. */
  like: string;
  /** Whether it found nothing, where it looks for something. */
  clean?: boolean;
  /** Of a run of the checks alone: as `like`, it is held against the same alone. */
  commands?: string[];
}

interface Round extends Run {
  change: string;
  number: number;
}

const isCount = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;
const isText = (value: unknown): value is string => typeof value === "string";
const isTexts = (value: unknown): value is string[] => Array.isArray(value) && value.every(isText);

/** A number is how many lines cannot be read: 0 for a line that can, and of which nothing is said here. */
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

function inWords(took: number): string {
  const seconds = Math.round(took / 1000);
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

const counted = (count: number, one: string, many = `${one}s`): string => `${count} ${count === 1 ? one : many}`;

/** The lower one in the middle of an even count; null where they are too few. */
const middle = (numbers: number[]): number | null =>
  numbers.length < ENOUGH
    ? null
    : (numbers.toSorted((one, other) => one - other)[Math.floor((numbers.length - 1) / 2)] ?? null);

function usual(times: number[]): string {
  const time = middle(times);
  return `${time === null ? "not known" : inWords(time)} (${counted(times.length, "run")})`;
}

type LastAndBefore = <Each extends Run>(
  runs: Each[],
  last: (some: Each[]) => string,
  before?: (some: Each[]) => string,
) => string;

const lastAndBeforeFrom =
  (since: number): LastAndBefore =>
  (runs, last, before = last) =>
    `${last(runs.filter(({ at }) => at >= since))}, before ${before(runs.filter(({ at }) => at < since))}`;

function sayKindOfRun(alike: Run[], lastAndBefore: LastAndBefore): string {
  const [{ like, commands } = { like: "" }] = alike;
  const timed = (runs: Run[]): string =>
    `${like}: ${lastAndBefore(runs, (some) => usual(some.map(({ took }) => took)))}`;
  if (commands === undefined) return timed(alike);
  // Checks that fail end where they fail: how long those took is no time of all of them.
  const words = commands.map((each) => `\`${each}\``).join(", ");
  return `${timed(alike.filter(({ clean }) => clean))}; found nothing ${lastAndBefore(alike, foundNothing)}; they are ${words}`;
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

function sayRounds(rounds: Round[], lastAndBefore: LastAndBefore): string[] {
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
    `the rounds that each change took: ${lastAndBefore(lastRounds(rounds), each, together)}`,
    ...byNumber.map(
      ([number, same]) => `round ${number} of a change: found nothing ${lastAndBefore(same, foundNothing)}`,
    ),
  ];
}

const heldIn = (text: string): Record<string, unknown> => objectOf(JSON.parse(text));

/** Null where a line is not JSON, and so in no form that is known here. */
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
  const lastAndBefore = lastAndBeforeFrom(now.getTime() - WEEK * DAY_MS);
  const kinds = Map.groupBy(runs, ({ like, commands }) => JSON.stringify([like, commands]));
  return {
    lines: [
      ...[...kinds.values()].map((alike) => sayKindOfRun(alike, lastAndBefore)),
      ...sayRounds(
        runs.filter((run) => "change" in run),
        lastAndBefore,
      ),
    ],
    unknown,
  };
}

/** In the user's home directory and not in the person's home: a schedule is a machine's. */
const listsFile = (home: string): string => join(home, ".honsha-hub-times.json");

interface List {
  at: string;
  took: number;
  folders: number;
}

/** A year of Mondays. */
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

/** Also keeps the list for the next ones to be held against. Where it cannot, that is said and not thrown. */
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
