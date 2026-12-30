// What each language of the portal has to say, and which one a browser gets. A language is a file of its own, and one that
// lacks a word does not compile.

import type { Unknown, Why } from "./standing.ts";
import { en } from "./words-en.ts";
import { it } from "./words-it.ts";

export interface Words {
  /** As a browser names it. */
  language: string;
  title: string;
  whole(projects: number): string;
  home: string;
  kinds: { project: string; home: string };
  vulnerabilities(count: number): string;
  alerts(count: number): string;
  reviews(count: number): string;
  open(count: number): string;
  notesForReview(count: number): string;
  allWell: string;
  codeUnread: string;
  notKnown: string;
  notKnownOf: Record<NonNullable<Unknown["of"]>, string>;
  why: Record<Why, string>;
  lastChanges: string;
  ofBranch(branch: string): string;
  noChanges: string;
  changesNotKnown: string;
  reading: string;
  readAgain: string;
  neverRead: string;
  standingRead(age: string, hour: string): string;
  settingsRead(age: string, hour: string): string;
  changesRead(age: string, hour: string): string;
  standingFailed(age: string, hour: string): string;
  settingsFailed(age: string, hour: string): string;
  changesFailed(age: string, hour: string): string;
  notKept: string;
  refresh: string;
  notes: string[];
  broken: string;
  ended: string;
}

const LANGUAGES = [en, it];

/** By the browser's `Accept-Language`, as `it-IT,it;q=0.9,en;q=0.8`: the one that it wants most of those that are here. */
export function wordsFor(accepted = ""): Words {
  const wanted = accepted
    .split(",")
    .map((each) => {
      const [tag = "", ...rest] = each.split(";").map((part) => part.trim());
      const quality = rest.find((part) => part.startsWith("q="))?.slice(2) ?? "1";
      return { language: tag.split("-")[0]?.toLowerCase(), quality: Number(quality) };
    })
    .filter(({ quality }) => quality > 0)
    .toSorted((one, other) => other.quality - one.quality);
  for (const { language } of wanted) {
    const found = LANGUAGES.find((each) => each.language === language);
    if (found !== undefined) return found;
  }
  return en;
}
