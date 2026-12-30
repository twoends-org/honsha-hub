// How a project stands, in numbers alone, by what `honsha upkeep` and `honsha doctor` say of it: no word of a weak point
// goes further than here. What could not be read is not known, with why.

import { OLDER } from "../../base/plugin.ts";
import { shown } from "../../base/printing.ts";
import type { Item, Said } from "../../base/report.ts";

/** What the page says in the reader's language. `failed` and `said` come with the words of the program, in English. */
const WHYS = ["untold", "gone", "unjoined", "absent", "older", "unsaid", "off", "failed", "said"] as const;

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
  /** Which thing of that part, as the scan or the host: null is the whole of it. */
  what: string | null;
}

export interface Standing {
  vulnerabilities: number;
  alerts: number;
  reviews: number;
  open: number;
  unknown: Unknown[];
  /** Whether nothing reads the project's code for alerts, which is no lack. */
  isCodeUnread: boolean;
}

const WORDS_LIMIT = 300;

const MAY_PASS = new Set<Why>(["absent", "failed", "said"]);

export const unknown = (
  of: Unknown["of"],
  why: Why,
  said: string | null = null,
  { passes = MAY_PASS.has(why), what = null }: Partial<Pick<Unknown, "passes" | "what">> = {},
): Unknown => ({ of, why, said: said === null ? null : shown(said, WORDS_LIMIT), passes, what });

/** What a line says is not known. Those of no kind are one thing: their words are another each time. */
const unknownLine = (of: Unknown["of"], item: Item): Unknown =>
  unknown(of, "said", item.text, { passes: !stands(item), what: whatOf(item) });

function whatOf(item: Item): string {
  if (item.about === "review") return item.name;
  return item.about === "standard" ? `standard ${item.title}` : (item.about ?? "other");
}

const partsOf = ({ of }: Unknown): readonly Unknown["of"][] => (of === null ? PARTS : [of]);

/**
 * What a new answer does not know, for a cause that may pass, where the last one had no such cause for the same thing: null
 * where nothing is lost by putting the new one in its place.
 */
export function lost(last: Unknown[], next: Unknown[]): Unknown | null {
  const before = last.filter(({ passes }) => passes);
  const wasUnknown = (part: Unknown["of"], what: string | null): boolean =>
    before.some((each) => partsOf(each).includes(part) && (each.what === null || each.what === what));
  return next.find((each) => each.passes && !partsOf(each).every((part) => wasUnknown(part, each.what))) ?? null;
}

/** The last answer, where the next one lost some of it: what that one found all the same is not passed over. */
export const withFound = (last: Standing, next: Standing): Standing => ({
  ...last,
  vulnerabilities: Math.max(last.vulnerabilities, next.vulnerabilities),
  alerts: Math.max(last.alerts, next.alerts),
  reviews: Math.max(last.reviews, next.reviews),
  open: Math.max(last.open, next.open),
});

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

/** `scan` where the scan read nothing, `host` and `code` where the host did not say: each says why, and names no weak point. */
const tellsNothing = (item: Item): boolean => OF_SECURITY.has(item.about) && !isDone(item);

/** Of a scan that read nothing Honsha does not say it. */
const stands = (item: Item): boolean => (item.about === "host" || item.about === "code") && item.stands;

const isVulnerability = ({ word, about }: Item): boolean =>
  about === "hole" || (word === "hole" && about !== "scan" && about !== "gone");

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

function byUpkeep(said: Said): Pick<Standing, "vulnerabilities" | "alerts" | "open" | "unknown" | "isCodeUnread"> {
  if ("why" in said) {
    return {
      vulnerabilities: 0,
      alerts: 0,
      open: 0,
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
    open: count(items, isOpen),
    unknown: [
      ...(isScanned && isCodeSaid ? [] : [unknown("security", isOff ? "off" : "unsaid")]),
      // An older Honsha says that no alert is open, and not whether anything looked.
      ...(items.some((item) => isCleanCode(item) && item.scanned === undefined) ? [unknown("security", "older")] : []),
      ...items.filter(tellsNothing).map((item) => unknownLine("security", item)),
      ...items
        .filter((item) => isUnknown(item) && !OF_SECURITY.has(item.about))
        .map((item) => unknownLine("open", item)),
    ],
    isCodeUnread: items.some((item) => isCleanCode(item) && item.scanned === false),
  };
}

/** Nothing asks a project for a point of the standard that it lacks. */
const isProposed = ({ word, about }: Item): boolean => about === "standard" && word === "missing";

function byDoctor(said: Said): Pick<Standing, "reviews" | "open" | "unknown"> {
  if ("why" in said) return { reviews: 0, open: 0, unknown: [whyOf("reviews", said), whyOf("open", said)] };
  const reviews = said.project.filter(({ about }) => about === "review");
  const others = said.project.filter((item) => item.about !== "review" && !isProposed(item));
  const isSaid = REVIEWS.every((name) => reviews.some((item) => item.about === "review" && item.name === name));
  return {
    reviews: count(reviews, (item) => !isDone(item) && !isUnknown(item)),
    open: count(others, (item) => !isDone(item) && !isUnknown(item)),
    unknown: [
      ...(isSaid ? [] : [unknown("reviews", "unsaid")]),
      ...reviews.filter(isUnknown).map((item) => unknownLine("reviews", item)),
      ...others.filter(isUnknown).map((item) => unknownLine("open", item)),
    ],
  };
}

const keyOf = ({ of, why, said, what }: Unknown): string => JSON.stringify([of, why, said, what]);

const isUnjoined = (said: Said): boolean => "why" in said && said.joined === false;

export function standingOf(upkeep: Said, doctor: Said): Standing {
  const [kept, looked] = [byUpkeep(upkeep), byDoctor(doctor)];
  // `upkeep` fails there, and the doctor alone says why.
  if (isUnjoined(upkeep) || isUnjoined(doctor)) return { ...kept, ...looked, unknown: [unknown(null, "unjoined")] };
  const all = [...new Map([...kept.unknown, ...looked.unknown].map((each) => [keyOf(each), each])).values()];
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
