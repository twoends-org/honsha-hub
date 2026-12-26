// The known vulnerabilities of the dependencies, by the lines that `honsha upkeep` opens with `hole`, or with
// `unknown` where it speaks of the scan, or of what the host warns of; and which of them are not to wait for the whole
// list and were not named before, by a file in the user's home directory that holds what was.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { objectIn } from "../../base/files.ts";
import type { Item } from "./printed.ts";
import type { Found } from "./updates.ts";

/** A vulnerability of a dependency that the plugin names, as `ip 1.0.0, GHSA-1 (high): no version corrects it`. */
interface Hole {
  /** What it is told from another by: the package and the name of the vulnerability, at whatever version. */
  id: string;
  /** Why it is told at once, where it is: null where it can wait for the whole list. */
  urgent: string | null;
  text: string;
}

/**
 * A vulnerability by the package and its name there. The scan and the host may write one package with other capitals, or
 * with another sign between its words. Two packages that differ in that alone count as one, since the line does not say of
 * which registry they are: where one vulnerability is of both, the one found on a later day waits for the whole list.
 */
const idOf = (name: string, id: string): string => `${name.toLowerCase().replace(/[-_.]+/g, "-")} ${id}`;

const HOLE = /^(\S+) \S+, (\S+) \(([^()]+)\): /;

/** The name that the database of vulnerabilities gives to a package that was published to do harm. */
const MALICIOUS = /^MAL-/i;

/** What a vulnerability is told with where its severity is `unrated`, or a word that is not known here. */
const UNRATED = "of a severity that is not known: ";

/**
 * What a vulnerability is told with, or null where it can wait. A malicious package never can, and its entry most often
 * has no severity. Nor can one whose severity is not known: it may be the gravest.
 */
function urgencyOf(name: string, gravity: string): string | null {
  if (MALICIOUS.test(name)) return "a malicious package: ";
  if (gravity === "critical" || gravity === "high") return "";
  return gravity === "medium" || gravity === "low" ? null : UNRATED;
}
/** What opens the line of a scan that did not read the dependencies, or found what it does not name. */
const SCAN = /^dependencies[,:] /;
/** What opens the line that says why it is not known what the repository's host warns of, whichever the host. */
const HOST = /^what .+? warns of in the dependencies: /;
/** Of those lines, the ones that stay as they are until somebody changes something: by the day each is said once. */
const STANDING = /^what .+? warns of in the dependencies: (they are off there|the plugin does not know it)/;
/** Whether the plugin says so that one of the two did not say the vulnerabilities: it is said among them. */
export const isOfHoles = ({ text }: Item): boolean => SCAN.test(text) || HOST.test(text);
/** A vulnerability that the person took and that is gone: there is none, and an entry of the profile to take away. */
const GONE = /^\S+ in \S+: the scan does not find it any more, /;

/** The line that says that the scan read the dependencies and found none. */
const NONE = /^no dependency has a known vulnerability\b/;

/** What opens the name by which one of those lines counts as said. */
const OF_HOST = "the host's warnings: ";

/** What the lines of a project say of its vulnerabilities. */
interface Read {
  holes: Hole[];
  /** What else they hold. */
  gone: string[];
  /** Why something is not known, today. */
  unknown: string[];
  /** Why what the host warns of is not known from one day to the other, with what it is told from another why by. */
  standing: { id: string; text: string }[];
  /** Whether it is not known today if the host warns there: it did not answer, or nobody asked it. */
  hostUnheard: boolean;
}

function read(items: Item[]): Read {
  const said: Read = { holes: [], gone: [], unknown: [], standing: [], hostUnheard: false };
  for (const { word, text } of items) {
    if (word === "unknown") {
      const [, why] = STANDING.exec(text) ?? [];
      if (why !== undefined) said.standing.push({ id: OF_HOST + why, text });
      else if (isOfHoles({ word, text })) said.unknown.push(text);
      said.hostUnheard ||= why === undefined && HOST.test(text);
    }
    if (word !== "hole") continue;
    const [, name, id, gravity] = HOLE.exec(text) ?? [];
    if (name !== undefined && id !== undefined && gravity !== undefined)
      said.holes.push({ id: idOf(name, id), urgent: urgencyOf(id, gravity), text });
    else if (GONE.test(text)) said.gone.push(text);
    else if (SCAN.test(text)) said.unknown.push(text);
    // A form of another time.
    else said.unknown.push(`a line of \`honsha upkeep\` is in no form that is known here: ${text}`);
  }
  // The plugin says one of the three wherever it looks: with none, no scan ran, and nothing is known.
  if (
    !items.some(
      ({ word, text }) =>
        word === "hole" || (word === "ok" && NONE.test(text)) || (word === "unknown" && SCAN.test(text)),
    )
  ) {
    said.hostUnheard ||= said.standing.length === 0;
    said.unknown.push(
      "`honsha upkeep` says nothing of them there, as where the project turned the plugin's `security` off",
    );
  }
  return said;
}

/** Every vulnerability that the lines of a project name. */
export function holesIn(items: Item[]): Found {
  const { holes, gone, unknown, standing } = read(items);
  return {
    lines: [...holes.map(({ text }) => text), ...gone],
    unknown: [...unknown, ...standing.map(({ text }) => text)],
  };
}

/** An entry of the file as it is written now: an earlier version kept the package as it was printed. */
function asKept(entry: string): string {
  const [, name, id] = /^(\S+) (.+)$/.exec(entry) ?? [];
  return entry.startsWith(OF_HOST) || name === undefined || id === undefined ? entry : idOf(name, id);
}

/** The vulnerabilities that were named, by the project: each stays as long as the project has it. */
type Named = Record<string, string[]>;

/** Where they are kept, in the user's home directory: a schedule is a machine's. */
const namedFile = (home: string): string => join(home, ".honsha-hub-named.json");

export function readNamed(home: string): Named {
  let held: Record<string, unknown>;
  try {
    held = objectIn(readFileSync(namedFile(home), "utf8"), namedFile(home));
  } catch {
    // Where it is not there, or cannot be read, nothing counts as named: a vulnerability is named twice, and never missed.
    return {};
  }
  return Object.fromEntries(
    Object.entries(held).map(([name, ids]) => [
      name,
      Array.isArray(ids) ? ids.filter((id) => typeof id === "string").map(asKept) : [],
    ]),
  );
}

export const writeNamed = (home: string, named: Named): void =>
  writeFileSync(namedFile(home), `${JSON.stringify(named, null, 2)}\n`);

/** What closes the name of one that was told while its severity was not known: it is told again once that is grave. */
const WAS_UNRATED = " ?";

/**
 * The vulnerabilities of a project that cannot wait and were not named before, and all that count as named from now on:
 * those that the project still has, whatever their severity is now, so that one which goes and comes back is named again.
 * Where something is not known that day, as where the scan read nothing, what was named stays so. That the host does not
 * warn there is said once too, for as long as it stands, and what is named goes then by the scan alone.
 */
export function newHoles(items: Item[], before: string[]): Found & { named: string[] } {
  const { holes, unknown, standing, hostUnheard } = read(items);
  const told = holes.filter(
    ({ id, urgent }) =>
      urgent !== null && !before.includes(id) && !(urgent === UNRATED && before.includes(id + WAS_UNRATED)),
  );
  const has = new Set([...holes.flatMap(({ id }) => [id, id + WAS_UNRATED]), ...standing.map(({ id }) => id)]);
  const kept = before.filter((each) => has.has(each) || (each.startsWith(OF_HOST) ? hostUnheard : unknown.length > 0));
  const now = told.map(({ id, urgent }) => (urgent === UNRATED ? id + WAS_UNRATED : id));
  return {
    lines: told.map(({ urgent, text }) => `${urgent}${text}`),
    unknown: [...unknown, ...standing.filter(({ id }) => !before.includes(id)).map(({ text }) => text)],
    named: [...new Set([...kept, ...now, ...standing.map(({ id }) => id)])],
  };
}
