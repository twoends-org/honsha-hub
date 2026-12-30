// The page of the projects: a card for each project of the home and one for the home itself. It quotes what others wrote, all
// of it escaped by `markup`, and runs no script.

import { join } from "node:path";
import { type Markup, markup, styleOf } from "../../base/markup.ts";
import type { Change, Changes } from "./changes.ts";
import type { Seen, Source } from "./look.ts";
import type { Reading } from "./readings.ts";
import { readsAs, type Standing, type Unknown, wholeOf } from "./standing.ts";
import type { Words } from "./words.ts";

export interface Card {
  /** Null of the home, where the person did not list it as a project. */
  name: string | null;
  isHome: boolean;
  /** `unknown` where nothing can be read there, as where the folder is not there. */
  read: { unknown: Unknown } | { [Of in Source]: Reading<Seen[Of]> };
}

/** Beside words that say the same: colour is never alone. */
type Mark = "good" | "warn" | "crit" | "off";

const NONE: Markup[] = [];

const line = (mark: Mark, text: string): Markup =>
  markup`<li class="state"><i class="mark ${mark}" aria-hidden="true"></i><span>${text}</span></li>`;

/** What asks for nothing, and so has no mark. */
const quietLine = (text: string): Markup => markup`<li class="quiet">${text}</li>`;

/** `said` is of a program, whose words are in English, whatever the page is in. */
function notKnown(text: string, said: string | null): Markup {
  const quoted = said === null ? NONE : markup`: <span class="said" lang="en">${said}</span>`;
  return markup`<li class="state"><i class="mark off" aria-hidden="true"></i><span>${text}${quoted}</span></li>`;
}

function unknownLine({ of, why, said }: Unknown, words: Words, opens = words.notKnown): Markup {
  const what = of === null ? opens : words.notKnownOf[of];
  return notKnown(`${what}: ${words.why[why]}`, said);
}

/** Where a reading after this answer failed, all may be well no longer: it is said, and not marked as good. */
function standingLines(standing: Standing, hasFailed: boolean, words: Words): Markup[] {
  const { vulnerabilities, alerts, reviews, open, notes, unknown, isCodeUnread } = standing;
  const found: [Mark, number, (count: number) => string][] = [
    ["crit", vulnerabilities, words.vulnerabilities],
    ["crit", alerts, words.alerts],
    ["warn", reviews, words.reviews],
    ["warn", open, words.open],
  ];
  const lines = found.flatMap(([mark, count, say]) => (count === 0 ? [] : [line(mark, say(count))]));
  const isWell = lines.length + unknown.length === 0;
  return [
    ...(isWell ? [line(hasFailed ? "off" : "good", words.allWell)] : lines),
    ...unknown.map((each) => unknownLine(each, words)),
    ...(notes === 0 ? [] : [quietLine(words.notesForReview(notes))]),
    ...(isCodeUnread ? [quietLine(words.codeUnread)] : []),
  ];
}

function changeLine({ at, title }: Change, words: Words, now: Date): Markup {
  const day = new Date(at);
  const isOfThisYear = day.getFullYear() === now.getFullYear();
  const shape: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  if (!isOfThisYear) shape.year = "numeric";
  return markup`<li><time datetime="${at}">${day.toLocaleDateString(words.language, shape)}</time><span class="title">${title}</span></li>`;
}

function changesIn(changes: Changes | { unknown: Unknown }, words: Words, now: Date): Markup {
  if ("unknown" in changes)
    return markup`<ul class="states">${unknownLine(changes.unknown, words, words.changesNotKnown)}</ul>`;
  if (changes.last.length === 0) return markup`<p class="quiet">${words.noChanges}</p>`;
  return markup`<ul class="changes">${changes.last.map((each) => changeLine(each, words, now))}</ul>`;
}

const AGES: [Intl.RelativeTimeFormatUnit, number][] = [
  ["day", 86_400],
  ["hour", 3600],
  ["minute", 60],
];

function ageOf(at: Date, words: Words, now: Date): string {
  const seconds = Math.max(0, (now.getTime() - at.getTime()) / 1000);
  const format = new Intl.RelativeTimeFormat(words.language, { numeric: "auto" });
  const [unit, size] = AGES.find(([, each]) => seconds >= each) ?? ["second", Infinity];
  return format.format(-Math.floor(seconds / size), unit);
}

const hourOf = (at: Date, words: Words): string =>
  at.toLocaleTimeString(words.language, { hour: "2-digit", minute: "2-digit" });

function when({ last, isReading }: Reading<unknown>, read: Words["standingRead"], words: Words, now: Date): string {
  if (last === null) return "";
  return `${read(ageOf(last.at, words, now), hourOf(last.at, words))}${isReading ? `, ${words.readAgain}` : "."}`;
}

function failureLines({ failed }: Reading<unknown>, say: Words["standingFailed"], words: Words, now: Date): Markup[] {
  if (failed === null) return NONE;
  const { at, why, stays } = failed;
  const what = say(ageOf(at, words, now), hourOf(at, words));
  // Why a program failed is in its own words, and more than one part may be unread by it.
  const reason = why.why === "failed" ? [] : [words.why[why.why]];
  const unread = why.of === null || why.why === "failed" ? [] : [words.notKnownOf[why.of]];
  return [
    notKnown([what, ...unread, ...reason].join(": "), why.said),
    ...stays.filter((each) => !readsAs(each, why)).map((each) => unknownLine(each, words)),
  ];
}

const waiting = (isReading: boolean, words: Words): string => (isReading ? words.reading : words.neverRead);

function insideOf({ read }: Card, words: Words, now: Date): Markup {
  if ("unknown" in read) return markup`<ul class="states">${unknownLine(read.unknown, words)}</ul>`;
  const { standing, settings, changes } = read;
  const branch = changes.last !== null && "branch" in changes.last.what ? changes.last.what.branch : null;
  const failures = [
    ...failureLines(standing, words.standingFailed, words, now),
    ...failureLines(settings, words.settingsFailed, words, now),
    ...failureLines(changes, words.changesFailed, words, now),
  ];
  // One of the two alone would say less than there is.
  const whole =
    standing.last === null || settings.last === null ? null : wholeOf(standing.last.what, settings.last.what);
  const isReading = standing.isReading || settings.isReading;
  const lines = [...(whole === null ? NONE : standingLines(whole, failures.length > 0, words)), ...failures];
  const ages = [when(standing, words.standingRead, words, now), when(settings, words.settingsRead, words, now)];
  return markup`${whole === null ? markup`<p class="quiet">${waiting(isReading, words)}</p>` : NONE}
${lines.length === 0 ? NONE : markup`<ul class="states">${lines}</ul>`}
<h3>${words.lastChanges} <span class="quiet">${branch === null ? "" : words.ofBranch(branch)}</span></h3>
${changes.last === null ? markup`<p class="quiet">${waiting(changes.isReading, words)}</p>` : changesIn(changes.last.what, words, now)}
<p class="when">${whole === null ? "" : ages.join(" ")} ${when(changes, words.changesRead, words, now)}</p>`;
}

const cardOf = (card: Card, words: Words, now: Date): Markup => markup`<li class="card">
<p class="kind">${card.isHome ? words.kinds.home : words.kinds.project}</p>
<h2>${card.name ?? words.home}</h2>
${insideOf(card, words, now)}
</li>`;

/** Read once: the server goes on where the folder of its version goes, as after an update. */
const STYLE = styleOf(join(import.meta.dirname, "page.css"));

/** `again` is the address that has all read anew, where there is one. The page asks for no translation, which would send its text elsewhere. */
function documentOf(
  words: Words,
  again: string | null,
  lead: string,
  inside: Markup,
  notKept: string | null = null,
): string {
  return `${
    markup`<!doctype html>
<html lang="${words.language}" translate="no">
<head>
<meta charset="utf-8">
<meta name="google" content="notranslate">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${words.title} · Honsha</title>
<style>
${STYLE}
</style>
</head>
<body>
<main>
<header>
<div><h1>${words.title}</h1><p class="quiet">${lead}</p></div>
${again === null ? NONE : markup`<a href="${again}">${words.refresh}</a>`}
</header>
${inside}
<footer>
${words.notes.map((each) => markup`<p>${each}</p>`)}
${notKept === null ? NONE : markup`<p>${words.notKept}: <span lang="en">${notKept}</span></p>`}
</footer>
</main>
</body>
</html>`.markup
  }\n`;
}

export function pageOf(cards: Card[], words: Words, again: string, now: Date, notKept: string | null = null): string {
  const projects = cards.filter(({ isHome }) => !isHome).length;
  const list = markup`<ul class="cards">
${cards.map((each) => cardOf(each, words, now))}
</ul>`;
  return documentOf(words, again, words.whole(projects), list, notKept);
}

/** What the page leads to as the server ends: it shows nothing of the projects, and leads nowhere. */
export const endedPage = (words: Words): string => documentOf(words, null, words.ended, markup``);

/** Where the home itself cannot be read, as after a hand broke one of its files. `why` is in English. */
export const brokenPage = (why: string, words: Words, again: string): string =>
  documentOf(words, again, words.broken, markup`<p class="broken" lang="en">${why}</p>`);
