// The known vulnerabilities of the dependencies, by the lines that `honsha upkeep` opens with `hole`, or with
// `unknown` where it speaks of the scan; and which of them are not to wait for the whole list and were not named before,
// by a file in the user's home directory that holds what was.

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
/** Whether the plugin says so that the scan did not read the dependencies: it is said among the vulnerabilities. */
export const isOfScan = ({ text }: Item): boolean => SCAN.test(text);
/** A vulnerability that the person took and that is gone: there is none, and an entry of the profile to take away. */
const GONE = /^\S+ in \S+: the scan does not find it any more, /;

/** The line that says that the scan read the dependencies and found none. */
const NONE = /^no dependency has a known vulnerability\b/;

/** What the lines of a project say: its vulnerabilities, what else they hold, and why something is not known. */
function read(items: Item[]): { holes: Hole[]; gone: string[]; unknown: string[] } {
  const said = { holes: [] as Hole[], gone: [] as string[], unknown: [] as string[] };
  for (const { word, text } of items) {
    if (word === "unknown" && SCAN.test(text)) said.unknown.push(text);
    if (word !== "hole") continue;
    const [, name, id, gravity] = HOLE.exec(text) ?? [];
    if (name !== undefined && id !== undefined && gravity !== undefined)
      said.holes.push({ id: `${name} ${id}`, urgent: urgencyOf(id, gravity), text });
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
  )
    said.unknown.push(
      "`honsha upkeep` says nothing of them there, as where the project turned the plugin's `security` off",
    );
  return said;
}

/** Every vulnerability that the lines of a project name. */
export function holesIn(items: Item[]): Found {
  const { holes, gone, unknown } = read(items);
  return { lines: [...holes.map(({ text }) => text), ...gone], unknown };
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
      Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [],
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
 * Where something is not known, what was named stays so.
 */
export function newHoles(items: Item[], before: string[]): Found & { named: string[] } {
  const { holes, unknown } = read(items);
  const told = holes.filter(
    ({ id, urgent }) =>
      urgent !== null && !before.includes(id) && !(urgent === UNRATED && before.includes(id + WAS_UNRATED)),
  );
  const has = new Set(holes.flatMap(({ id }) => [id, id + WAS_UNRATED]));
  const kept = unknown.length > 0 ? before : before.filter((each) => has.has(each));
  const now = told.map(({ id, urgent }) => (urgent === UNRATED ? id + WAS_UNRATED : id));
  return {
    lines: told.map(({ urgent, text }) => `${urgent}${text}`),
    unknown,
    named: [...new Set([...kept, ...now])],
  };
}
