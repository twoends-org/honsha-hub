// The known vulnerabilities of the dependencies, as `honsha upkeep` says them from the scan and from the host's
// warnings; and which of them are urgent and were not named before, by a file in the user's home directory.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { objectIn } from "../../base/files.ts";
import type { Item } from "../../base/report.ts";
import type { Found } from "./updates.ts";

interface Hole {
  /** The package and the vulnerability's name, without the version: the same one in another version is nothing new. */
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
function urgencyOf(name: string, gravity: string): string | null {
  if (MALICIOUS.test(name)) return "a malicious package: ";
  if (gravity === "critical" || gravity === "high") return "";
  return gravity === "medium" || gravity === "low" ? null : UNRATED;
}

export const isOfHoles = ({ about }: Item): boolean => about === "scan" || about === "host";

/** Opens the id of what stands of the host, to tell it from a vulnerability in the file of those that were named. */
const OF_HOST = "the host's warnings: ";

interface Read {
  holes: Hole[];
  /** Those that the person took and that are not found any more: their entry can leave the profile. */
  gone: string[];
  /** Why something is not known, today. */
  unknown: string[];
  /**
   * Why the host's warnings are not known, where that stays so until somebody changes something: it is said once, by
   * its `id`.
   */
  standing: { id: string; text: string }[];
  /** Whether the host did not answer today, or was not asked. */
  hostUnheard: boolean;
}

function read(items: Item[]): Read {
  const said: Read = { holes: [], gone: [], unknown: [], standing: [], hostUnheard: false };
  for (const item of items) {
    const { text } = item;
    if (item.about === "hole")
      said.holes.push({
        id: idOf(item.package, item.vulnerability),
        urgent: urgencyOf(item.vulnerability, item.severity),
        text,
      });
    else if (item.about === "gone") said.gone.push(text);
    else if (item.about === "scan" && item.word !== "ok") said.unknown.push(text);
    else if (item.about === "host" && item.stands) said.standing.push({ id: OF_HOST + text, text });
    else if (item.about === "host") {
      said.unknown.push(text);
      said.hostUnheard = true;
    }
    // A kind of vulnerability that a newer plugin names, and that is not known here, is said as such and never passed over.
    else if (item.about === null && item.word === "hole") said.unknown.push(text);
  }
  // The plugin says one of the three wherever it looks: with none, no scan ran, and nothing is known.
  if (!items.some(({ about }) => about === "hole" || about === "gone" || about === "scan")) {
    said.hostUnheard ||= said.standing.length === 0;
    said.unknown.push(
      "`honsha upkeep` says nothing of them there, as where the project turned the plugin's `security` off",
    );
  }
  return said;
}

export function holesIn(items: Item[]): Found {
  const { holes, gone, unknown, standing } = read(items);
  return {
    lines: [...holes.map(({ text }) => text), ...gone],
    unknown: [...unknown, ...standing.map(({ text }) => text)],
  };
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
  writeFileSync(namedFile(home), `${JSON.stringify(named, null, 2)}\n`);

/** What closes the name of one that was told while its severity was not known: it is told again once that is grave. */
const WAS_UNRATED = " ?";

/**
 * `named` is all that counts as named from now on: what the project still has, whatever its severity is now, so that
 * one which goes and comes back is named again. Where something is not known today, what was named stays so.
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
