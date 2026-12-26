// The known vulnerabilities of the dependencies, by the lines that `honsha upkeep` opens with `hole`; and which of them
// are grave and were not named before, by a file in the user's home directory that holds what was.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { objectIn } from "../../base/files.ts";
import type { Item } from "./printed.ts";
import type { Found } from "./updates.ts";

/** A vulnerability of a dependency that the plugin names, as `ip 1.0.0, GHSA-1 (high): no version corrects it`. */
interface Hole {
  /** What it is told from another by: the package and the name of the vulnerability, at whatever version. */
  id: string;
  gravity: string;
  text: string;
}

const HOLE = /^(\S+) \S+, (\S+) \((critical|high|medium|low|unrated)\): /;
/** What opens the line of a scan that did not read the dependencies, or found what it does not name. */
const SCAN = /^dependencies[,:] /;
/** A vulnerability that the person took and that is gone: there is none, and an entry of the profile to take away. */
const GONE = /^\S+ in \S+: the scan does not find it any more, /;

/** The line that says that the scan read the dependencies and found none. */
const NONE = /^no dependency has a known vulnerability\b/;

/** What the lines of a project say: its vulnerabilities, what else they hold, and why something is not known. */
function read(items: Item[]): { holes: Hole[]; gone: string[]; unknown: string[] } {
  const said = { holes: [] as Hole[], gone: [] as string[], unknown: [] as string[] };
  for (const { word, text } of items) {
    if (word !== "hole") continue;
    const [, name, id, gravity] = HOLE.exec(text) ?? [];
    if (name !== undefined && id !== undefined && gravity !== undefined)
      said.holes.push({ id: `${name} ${id}`, gravity, text });
    else if (GONE.test(text)) said.gone.push(text);
    else if (SCAN.test(text)) said.unknown.push(text);
    // A form of another time.
    else said.unknown.push(`a line of \`honsha upkeep\` is in no form that is known here: ${text}`);
  }
  // The plugin says one or the other wherever it looks: with neither, no scan ran, and nothing is known.
  if (!items.some(({ word, text }) => word === "hole" || (word === "ok" && NONE.test(text))))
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

/**
 * The grave vulnerabilities of a project that were not named before, and all that count as named from now on: those that
 * the project still has, so that one which goes and comes back is named again. Where something is not known, what was
 * named stays so.
 */
export function newHoles(items: Item[], before: string[]): Found & { named: string[] } {
  const { holes, unknown } = read(items);
  const grave = holes.filter(({ gravity }) => gravity === "critical" || gravity === "high");
  const now = grave.map(({ id }) => id);
  return {
    lines: grave.filter(({ id }) => !before.includes(id)).map(({ text }) => text),
    unknown,
    named: [...new Set([...(unknown.length > 0 ? before : []), ...now])],
  };
}
