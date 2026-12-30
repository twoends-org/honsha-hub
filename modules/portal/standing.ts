// How a project stands, in numbers alone, by what `honsha upkeep` and `honsha doctor` say of it: no word of a weak point
// goes further than here. What could not be read is not known, with why.

import { OLDER } from "../../base/plugin.ts";
import { shown } from "../../base/printing.ts";
import { type Item, lineOf, type Said } from "../../base/report.ts";

/**
 * What the page says in the reader's language. `failed` and `said` come with the words of the program, in English, and
 * `unshown` is where the program says why and the page does not.
 */
const WHYS = ["untold", "gone", "unjoined", "absent", "older", "unsaid", "off", "failed", "said", "unshown"] as const;

export type Why = (typeof WHYS)[number];

export const isWhy = (value: unknown): value is Why => WHYS.some((why) => why === value);

export const PARTS = ["security", "reviews", "open"] as const;

export interface Unknown {
  /** What is not known for it: null is all that was asked. */
  of: (typeof PARTS)[number] | null;
  why: Why;
  said: string | null;
  /** Whether another reading may know it with nobody changing anything, as where a host did not answer. */
  passes: boolean;
}

export interface Standing {
  vulnerabilities: number;
  alerts: number;
  reviews: number;
  /** What asks something of the person now, and is none of the above. */
  open: number;
  /** What waits for the next review of the upkeep, and asks nothing until then. */
  notes: number;
  unknown: Unknown[];
  /** Whether nothing reads the project's code for alerts, which is no lack. */
  isCodeUnread: boolean;
}

/** What the project's host alone knows of how it is set, which is read less often. */
export interface Settings {
  open: number;
  unknown: Unknown[];
}

const WORDS_LIMIT = 300;

const MAY_PASS = new Set<Why>(["absent", "failed", "said"]);

/** Each is made here, one that was kept too: what Honsha says of the vulnerabilities and of the alerts goes no further. */
export function unknown(of: Unknown["of"], why: Why, said: string | null = null, passes = MAY_PASS.has(why)): Unknown {
  if (of === "security" && why === "said") return { of, why: "unshown", said: null, passes };
  return { of, why, said: said === null ? null : shown(said, WORDS_LIMIT), passes };
}

export interface Cause {
  /** The first that may pass. */
  why: Unknown;
  /** What is not known until somebody acts, which the last answer does not say. */
  stays: Unknown[];
}

/** Why a new answer takes no place of the last one, which knew all: null where it takes it. */
export function failureOf(last: Unknown[], next: Unknown[]): Cause | null {
  const why = next.find(({ passes }) => passes);
  return last.length > 0 || why === undefined ? null : { why, stays: next.filter(({ passes }) => !passes) };
}

/** The last answer, where the next one failed: what that one found all the same is not passed over. */
export function withFound<What extends Standing | Settings>(last: What, next: What): What {
  const found = Object.entries(next).filter(([, value]) => typeof value === "number");
  const most = found.map(([key, count]) => [key, Math.max(last[key as "open"], count)]);
  return { ...last, ...Object.fromEntries(most) };
}

function whyOf(of: Unknown["of"], said: Extract<Said, { why: string }>): Unknown {
  if (said.joined === false) return unknown(of, "unjoined");
  if (!said.ran) return unknown(of, "absent");
  return said.why === OLDER ? unknown(of, "older") : unknown(of, "failed", said.why);
}

const REVIEWS = ["security", "quality", "upkeep"];

const count = (items: Item[], is: (item: Item) => boolean): number => items.filter(is).length;

const isDone = ({ word }: Item): boolean => word === "ok" || word === "off";

const isUnknown = ({ word }: Item): boolean => word === "unknown";

/** Those that tell of the vulnerabilities and of the alerts, but for the ones that are each a vulnerability or an alert. */
const OF_SECURITY = new Set<Item["about"]>(["scan", "host", "code"]);

/** `scan` where the scan read nothing, `host` and `code` where the host did not say. */
const tellsNothing = (item: Item): boolean => OF_SECURITY.has(item.about) && !isDone(item);

/** Of a scan that read nothing Honsha does not say it. */
const stands = (item: Item): boolean => (item.about === "host" || item.about === "code") && item.stands;

const isVulnerability = ({ word, about }: Item): boolean =>
  about === "hole" || (word === "hole" && about !== "scan" && about !== "gone");

/**
 * The words of `upkeep` that the next review of the upkeep judges, with nothing broken meanwhile. `open`, an assessment that
 * no review has read, is not among them, since its findings may be serious; nor is `wrong`, a lesson that sessions miss.
 */
const FOR_THE_REVIEW = new Set(["left", "finding", "held", "old", "double"]);

/** Of `upkeep` alone: the doctor says with the same words what asks for something now. */
const isNote = (item: Item): boolean =>
  item.about === null && item.isOfNewKind !== true && FOR_THE_REVIEW.has(item.word);

/** One that the person took and that is not found any more is to be taken off their list, whatever its word is. */
const isOpen = (item: Item): boolean =>
  item.about === "gone" ||
  (!isDone(item) &&
    !isUnknown(item) &&
    item.word !== "lesson" &&
    item.about !== "alert" &&
    !OF_SECURITY.has(item.about) &&
    !isVulnerability(item));

type Code = Extract<Item, { about: "code" }>;

const isCleanCode = (item: Item): item is Code => item.about === "code" && item.word === "ok";

function byUpkeep(said: Said): Omit<Standing, "reviews"> {
  if ("why" in said) {
    return {
      vulnerabilities: 0,
      alerts: 0,
      open: 0,
      notes: 0,
      unknown: [whyOf("security", said), whyOf("open", said)],
      isCodeUnread: false,
    };
  }
  const items = said.project;
  // Honsha says one of these wherever it looks: with none, nothing looked.
  const isScanned = items.some((item) => item.about === "scan" || item.about === "gone" || isVulnerability(item));
  const isCodeSaid = items.some(({ about }) => about === "alert" || about === "code");
  const isOff = items.some((item) => item.about === "module" && item.name === "security");
  return {
    vulnerabilities: count(items, isVulnerability),
    alerts: count(items, ({ about }) => about === "alert"),
    open: count(items, (item) => isOpen(item) && !isNote(item)),
    notes: count(items, isNote),
    unknown: [
      ...(isScanned && isCodeSaid ? [] : [unknown("security", isOff ? "off" : "unsaid")]),
      // An older Honsha says that no alert is open, and not whether anything looked.
      ...(items.some((item) => isCleanCode(item) && item.scanned === undefined) ? [unknown("security", "older")] : []),
      ...items.filter(tellsNothing).map((item) => unknown("security", "said", item.text, !stands(item))),
      ...items
        .filter((item) => isUnknown(item) && !OF_SECURITY.has(item.about))
        .map((item) => unknown("open", "said", item.text, !stands(item))),
    ],
    isCodeUnread: items.some((item) => isCleanCode(item) && item.scanned === false),
  };
}

/** Nothing asks a project for a point of the standard that it lacks. */
const isProposed = ({ word, about }: Item): boolean => about === "standard" && word === "missing";

/** Of the lines of a doctor, but for the reviews. */
function pointsIn(items: Item[]): Settings {
  const asked = items.filter((item) => !isProposed(item));
  return {
    open: count(asked, (item) => !isDone(item) && !isUnknown(item)),
    unknown: asked.filter(isUnknown).map((item) => unknown("open", "said", item.text, !stands(item))),
  };
}

/** The doctor is the one that asked the host nothing: what it did not ask is of the settings. */
function byDoctor(said: Said): Pick<Standing, "reviews" | "open" | "unknown"> {
  if ("why" in said) return { reviews: 0, open: 0, unknown: [whyOf("reviews", said), whyOf("open", said)] };
  const reviews = said.project.filter(({ about }) => about === "review");
  const others = pointsIn(said.project.filter((item) => item.about !== "review" && item.asked !== false));
  const isSaid = REVIEWS.every((name) => reviews.some((item) => item.about === "review" && item.name === name));
  return {
    reviews: count(reviews, (item) => !isDone(item) && !isUnknown(item)),
    open: others.open,
    unknown: [
      ...(isSaid ? [] : [unknown("reviews", "unsaid")]),
      ...reviews.filter(isUnknown).map((item) => unknown("reviews", "said", item.text, !stands(item))),
      ...others.unknown,
    ],
  };
}

const keyOf = ({ of, why, said, passes }: Unknown): string => JSON.stringify([of, why, said, passes]);

/** Each command that failed says why in words of its own, for what the reader wants to know once. */
const readKeyOf = ({ of, why, said }: Unknown): string => JSON.stringify([of, why, why === "failed" ? null : said]);

export const readsAs = (one: Unknown, other: Unknown): boolean => readKeyOf(one) === readKeyOf(other);

function onceEach(all: Unknown[], key: (each: Unknown) => string): Unknown[] {
  const keys = all.map(key);
  return all.filter((_, at) => keys.indexOf(keys[at] ?? "") === at);
}

const isUnjoined = (said: Said): boolean => "why" in said && said.joined === false;

export function standingOf(upkeep: Said, doctor: Said): Standing {
  const [kept, looked] = [byUpkeep(upkeep), byDoctor(doctor)];
  // `upkeep` fails there, and the doctor alone says why.
  if (isUnjoined(upkeep) || isUnjoined(doctor)) return { ...kept, ...looked, unknown: [unknown(null, "unjoined")] };
  const all = onceEach([...kept.unknown, ...looked.unknown], keyOf);
  const [first] = all;
  // Both commands ended in one way, as where the plugin is not there: it is said once, and of all.
  const isAll =
    "why" in upkeep && "why" in doctor && all.every((each) => each.why === first?.why && each.why !== "failed");
  return {
    ...kept,
    reviews: looked.reviews,
    open: kept.open + looked.open,
    unknown: isAll && first !== undefined ? [{ ...first, of: null }] : all,
  };
}

/**
 * By the doctor that asks the host, and by the one that does not: the settings are what the first says and the second does
 * not. Of each that it left unasked the second says so, in other words.
 */
export function settingsOf(whole: Said, without: Said): Settings {
  const failures = [whole, without].flatMap((said) => ("why" in said ? [whyOf("open", said)] : []));
  if ("why" in whole || "why" in without) return { open: 0, unknown: onceEach(failures, keyOf) };
  const alike = new Set(without.project.map(lineOf));
  const found = whole.project.filter((item) => item.about !== "review" && !alike.has(lineOf(item)));
  const { open, unknown: all } = pointsIn(found);
  const unasked = without.project.filter((item) => item.asked === false && !isDone(item));
  const titles = new Set(found.flatMap((item) => (item.about === "standard" ? [item.title] : [])));
  // A line of another kind has nothing by which to find it again, and is counted.
  const isWhole =
    found.length >= unasked.length && unasked.every((item) => item.about !== "standard" || titles.has(item.title));
  return { open, unknown: isWhole ? all : [...all, unknown("open", "unsaid")] };
}

export const wholeOf = (standing: Standing, settings: Settings): Standing => ({
  ...standing,
  open: standing.open + settings.open,
  unknown: standing.unknown.some(({ of }) => of === null)
    ? standing.unknown
    : onceEach([...standing.unknown, ...settings.unknown], readKeyOf),
});
