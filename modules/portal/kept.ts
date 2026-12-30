// The file of the last answers, by which a portal opens already filled: what the page shows of each project of the home, and
// when it was read. It holds no word of a weak point, and can be deleted: the next portal then begins empty.

import { randomUUID } from "node:crypto";
import { readFileSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { objectIn, objectOf } from "../../base/files.ts";
import { writeOwnFile } from "../../base/own-file.ts";
import type { Change, Changes } from "./changes.ts";
import type { Seen, Source } from "./look.ts";
import { type Cause, isWhy, PARTS, type Settings, type Standing, type Unknown, unknown } from "./standing.ts";

export interface Failure extends Cause {
  at: Date;
}

export interface KeptAnswer<What> {
  /** Null where the first reading has not ended. */
  last: { at: Date; what: What } | null;
  /** The reading that came after a last answer that knew all, and did not. */
  failed: Failure | null;
  /** When the reading began that has not ended yet, in whichever portal. */
  begun: Date | null;
}

type KeptSources = { [Of in Source]?: KeptAnswer<Seen[Of]> };

/** By the folder of each project. */
export type Kept = Map<string, KeptSources>;

export const keptFile = (home: string): string => join(home, ".honsha-hub-portal.json");

/** What is in another form is thrown, and caught for one source at a time. */
class OtherForm extends Error {}

function held<What>(is: (value: unknown) => value is What, value: unknown): What {
  if (!is(value)) throw new OtherForm();
  return value;
}

const isText = (value: unknown): value is string => typeof value === "string";
const isTextOrNull = (value: unknown): value is string | null => value === null || isText(value);
const isYesOrNo = (value: unknown): value is boolean => typeof value === "boolean";
const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;
const isList = (value: unknown): value is unknown[] => Array.isArray(value);
const isPart = (value: unknown): value is Unknown["of"] => value === null || PARTS.some((part) => part === value);

function dateIn(value: unknown): Date {
  const at = new Date(held(isText, value));
  if (Number.isNaN(at.getTime())) throw new OtherForm();
  return at;
}

function unknownIn(value: unknown): Unknown {
  const { of, why, said, passes } = objectOf(value);
  return unknown(held(isPart, of), held(isWhy, why), held(isTextOrNull, said), held(isYesOrNo, passes));
}

const unknownsIn = (value: unknown): Unknown[] => held(isList, value).map(unknownIn);

function standingIn(value: unknown): Standing {
  const { vulnerabilities, alerts, reviews, open, notes, unknown: all, isCodeUnread } = objectOf(value);
  return {
    vulnerabilities: held(isCount, vulnerabilities),
    alerts: held(isCount, alerts),
    reviews: held(isCount, reviews),
    open: held(isCount, open),
    // An answer with none is of an earlier version, whose open points held the notes too.
    notes: held(isCount, notes),
    unknown: unknownsIn(all),
    isCodeUnread: held(isYesOrNo, isCodeUnread),
  };
}

function settingsIn(value: unknown): Settings {
  const { open, unknown: all } = objectOf(value);
  return { open: held(isCount, open), unknown: unknownsIn(all) };
}

function changeIn(value: unknown): Change {
  const { at, title } = objectOf(value);
  return { at: held(isText, at), title: held(isText, title) };
}

function changesIn(value: unknown): Changes | { unknown: Unknown } {
  const { branch, last, unknown: why } = objectOf(value);
  if (why !== undefined) return { unknown: unknownIn(why) };
  return { branch: held(isTextOrNull, branch), last: held(isList, last).map(changeIn) };
}

function answerIn<What>(value: unknown, whatIn: (value: unknown) => What): KeptAnswer<What> | null {
  try {
    const { last, failed, begun } = objectOf(value);
    const { at, what } = objectOf(last);
    const { at: failedAt, why, stays } = objectOf(failed);
    return {
      last: last === null ? null : { at: dateIn(at), what: whatIn(what) },
      failed: failed === null ? null : { at: dateIn(failedAt), why: unknownIn(why), stays: unknownsIn(stays) },
      begun: begun === null ? null : dateIn(begun),
    };
  } catch (error) {
    if (error instanceof OtherForm) return null;
    throw error;
  }
}

function sourcesIn(value: unknown): KeptSources {
  const all = objectOf(value);
  const standing = answerIn(all.standing, standingIn);
  const settings = answerIn(all.settings, settingsIn);
  const changes = answerIn(all.changes, changesIn);
  return {
    ...(standing === null ? {} : { standing }),
    ...(settings === null ? {} : { settings }),
    ...(changes === null ? {} : { changes }),
  };
}

/** Windows lets nothing take the place of a file that another program has open, nor open one that is being replaced. */
const REFUSED_FOR_A_MOMENT = new Set(["EPERM", "EACCES", "EBUSY"]);
const PAUSE_MS = 10;

/** Nobody is answered during these pauses: whoever was refused after all of them asks for `ONCE` until it is let through. */
export const PATIENT = 20;
export const ONCE = 0;

function onceLetThrough<Given>(act: () => Given, triesLeft: number): Given {
  try {
    return act();
  } catch (error) {
    const { code = "" } = error as NodeJS.ErrnoException;
    if (triesLeft === 0 || !REFUSED_FOR_A_MOMENT.has(code)) throw error;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, PAUSE_MS);
    return onceLetThrough(act, triesLeft - 1);
  }
}

/** What is not there, or cannot be read, was never kept: it is read anew from the project. */
export function readKept(file: string, tries = PATIENT): Kept {
  let all: Record<string, unknown>;
  try {
    all = objectIn(
      onceLetThrough(() => readFileSync(file, "utf8"), tries),
      file,
    );
  } catch {
    return new Map();
  }
  return new Map(Object.entries(all).map(([folder, value]) => [folder, sourcesIn(value)]));
}

/** Another portal that reads it meanwhile finds the file before it or the new one, and never a part of either. */
export function writeKept(file: string, kept: Kept, tries = PATIENT): void {
  const whole = `${file}.${randomUUID()}.tmp`;
  try {
    writeOwnFile(whole, `${JSON.stringify(Object.fromEntries(kept), null, 2)}\n`);
    onceLetThrough(() => renameSync(whole, file), tries);
  } catch (error) {
    rmSync(whole, { force: true });
    throw error;
  }
}
