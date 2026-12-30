// The known vulnerabilities of the dependencies, as `honsha upkeep` says them from the scan and from the host's
// warnings, and the open alerts of the host's scan of the code; and which of them are urgent and were not named before,
// by a file in the user's home directory.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { objectIn } from "../../base/files.ts";
import { writeOwnFile } from "../../base/own-file.ts";
import { line } from "../../base/printing.ts";
import type { Item } from "../../base/report.ts";
import type { Found } from "./updates.ts";

interface Hole {
  /**
   * Of a dependency the package and the vulnerability's name, without the version: the same one in another version is
   * nothing new. Of the code the alert's number.
   */
  id: string;
  /** What opens its line where it is told at once, which may be ""; null where it can wait for the whole list. */
  urgent: string | null;
  text: string;
}

/**
 * The scan and the host may write one package with other capitals, or with another sign between its words. Two packages
 * that differ in that alone count as one, since no registry is said: where one vulnerability is of both, the one found
 * later waits for the whole list.
 */
const idOf = (name: string, id: string): string => `${name.toLowerCase().replace(/[-_.]+/g, "-")} ${id}`;

/** The name that the database of vulnerabilities gives to a package that was published to do harm. */
const MALICIOUS = /^MAL-/i;

const UNRATED = "of a severity that is not known: ";

/**
 * A malicious package is looked for first, since its entry most often has no severity. A severity that is not known
 * cannot wait: it may be the gravest.
 */
const urgencyOf = (name: string, gravity: string): string | null =>
  MALICIOUS.test(name) ? "a malicious package: " : urgencyBy(gravity);

function urgencyBy(gravity: string): string | null {
  if (gravity === "critical" || gravity === "high") return "";
  return gravity === "medium" || gravity === "low" ? null : UNRATED;
}

const OF_HOLES = new Set(["scan", "host", "alert", "code"]);

/** What the lists of the vulnerabilities and of the alerts say, and no other repeats. */
export const isOfHoles = ({ about }: Item): boolean => about !== null && OF_HOLES.has(about);

const unsaid = (of: string, why: string): string => `\`honsha upkeep\` says nothing of ${of} there, as where ${why}`;
const TURNED_OFF = "the project turned the plugin's `security` off";
const NO_SCAN = unsaid("the vulnerabilities in the dependencies", TURNED_OFF);
const NO_CODE = unsaid("the host's scan of the code", `${TURNED_OFF}, or the plugin is an older one`);

/** Opens the id of what stands of the host, to tell it from a vulnerability in the file of those that were named. */
const OF_HOST = "the host's warnings: ";

interface Read {
  holes: Hole[];
  /** Why something is not known, today. */
  unknown: string[];
  /**
   * Why what the host warns of, or found in the code, is not known, where that stays so until somebody changes something:
   * it is said once, by its `id`.
   */
  standing: { id: string; text: string }[];
  /** Whether the host did not answer today, or was not asked. */
  hostUnheard: boolean;
  /** Whether one that is not there today may stand all the same, so that what was named of it is kept. */
  isPartial: boolean;
}

const nothingRead = (): Read => ({
  holes: [],
  unknown: [],
  standing: [],
  hostUnheard: false,
  isPartial: false,
});

function addUnknown(said: Read, text: string, stands: boolean): void {
  if (stands) said.standing.push({ id: OF_HOST + text, text });
  else {
    said.unknown.push(text);
    said.hostUnheard = true;
  }
}

function readDependencies(items: Item[]): Read {
  const said = nothingRead();
  for (const item of items) {
    const { text } = item;
    if (item.about === "hole")
      said.holes.push({
        id: idOf(item.package, item.vulnerability),
        urgent: urgencyOf(item.vulnerability, item.severity),
        text,
      });
    else if (item.about === "scan" && item.word !== "ok") said.unknown.push(text);
    else if (item.about === "host") addUnknown(said, text, item.stands);
    // A kind of vulnerability that a newer plugin names, and that is not known here, is said as such and never passed over.
    else if (item.about === null && item.word === "hole") said.unknown.push(text);
  }
  // The plugin says one of the three wherever it looks: with none, no scan ran, and nothing is known.
  if (!items.some(({ about }) => about === "hole" || about === "gone" || about === "scan")) {
    said.hostUnheard ||= said.standing.length === 0;
    said.unknown.push(NO_SCAN);
  }
  said.isPartial = said.unknown.length > 0;
  return said;
}

/**
 * An alert whose severity is `none` is not of security, and waits for the whole list. The host alone says what is in the
 * code: where it does not, for whatever reason, nothing of it is known. That a private repository goes without that scan
 * Honsha says as `ok`, and it is nothing to tell each day.
 */
function readCode(items: Item[]): Read {
  const said = nothingRead();
  for (const item of items) {
    if (item.about === "alert") {
      const urgent = item.severity === "none" ? null : urgencyBy(item.severity);
      said.holes.push({ id: `alert ${item.number}`, urgent, text: item.text });
    } else if (item.about === "code" && item.word !== "ok") addUnknown(said, item.text, item.stands);
  }
  if (!items.some(({ about }) => about === "alert" || about === "code")) addUnknown(said, NO_CODE, false);
  said.isPartial = said.unknown.length + said.standing.length > 0;
  return said;
}

const foundIn = ({ holes, unknown, standing }: Read): Found => ({
  lines: holes.map(({ text }) => text),
  unknown: [...unknown, ...standing.map(({ text }) => text)],
});

export const holesIn = (items: Item[]): Found => foundIn(readDependencies(items));

/**
 * Those that the person took and that are not found any more: no vulnerability, but an entry that can leave the profile.
 * Where the scan did not run none is known: `holesIn` says so, and here it would be said twice.
 */
export const goneIn = (items: Item[]): string[] =>
  items.flatMap(({ about, text }) => (about === "gone" ? [line("left", text)] : []));

const UNSAID_SCAN =
  "whether a scan read the code there: this `honsha` does not say it, and a newer one does, which `claude plugin update honsha@honsha` brings";

/**
 * That there is no alert says nothing of the code where no scan read it, as in a private repository without one:
 * `unlooked` is then why, since that is no lack.
 */
export function alertsIn(items: Item[]): Found & { unlooked: string | null } {
  const found = foundIn(readCode(items));
  const clean = items.find((item) => item.about === "code" && item.word === "ok");
  if (clean?.about !== "code" || clean.scanned === true) return { ...found, unlooked: null };
  if (clean.scanned === false) return { ...found, unlooked: clean.text };
  return { ...found, unknown: [...found.unknown, UNSAID_SCAN], unlooked: null };
}

/** By project, the ids that were already named. */
type Named = Record<string, string[]>;

/** In the user's home directory and not in the person's home: a schedule is a machine's. */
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
  writeOwnFile(namedFile(home), `${JSON.stringify(named, null, 2)}\n`);

/** What closes the name of one that was told while its severity was not known: it is told again once that is grave. */
const WAS_UNRATED = " ?";

type Told = Found & { named: string[] };

/** Opens what is of the code in the file of those that were named. */
const OF_CODE = "the code: ";

const isOfCode = (id: string): boolean => id.startsWith(OF_CODE);

/**
 * `named` is all that counts as named from now on: what the project still has, whatever its severity is now, so that
 * one which goes and comes back is named again. Where something is not known today, what was named stays so.
 */
export function newHoles(items: Item[], before: string[]): Told {
  const dependencies = newOf(
    readDependencies(items),
    before.filter((id) => !isOfCode(id)),
  );
  const code = newOf(
    readCode(items),
    before.filter(isOfCode).map((id) => id.slice(OF_CODE.length)),
  );
  return {
    lines: [...dependencies.lines, ...code.lines],
    unknown: [...dependencies.unknown, ...code.unknown],
    named: [...dependencies.named, ...code.named.map((id) => OF_CODE + id)],
  };
}

function newOf({ holes, unknown, standing, hostUnheard, isPartial }: Read, before: string[]): Told {
  const told = holes.filter(
    ({ id, urgent }) =>
      urgent !== null && !before.includes(id) && !(urgent === UNRATED && before.includes(id + WAS_UNRATED)),
  );
  const has = new Set([...holes.flatMap(({ id }) => [id, id + WAS_UNRATED]), ...standing.map(({ id }) => id)]);
  const kept = before.filter((each) => has.has(each) || (each.startsWith(OF_HOST) ? hostUnheard : isPartial));
  const now = told.map(({ id, urgent }) => (urgent === UNRATED ? id + WAS_UNRATED : id));
  return {
    lines: told.map(({ urgent, text }) => `${urgent}${text}`),
    unknown: [...unknown, ...standing.filter(({ id }) => !before.includes(id)).map(({ text }) => text)],
    named: [...new Set([...kept, ...now, ...standing.map(({ id }) => id)])],
  };
}
