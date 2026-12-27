// What the tests put in the place of the plugin Honsha: the object that its commands print by `--json`. A test writes each
// line as a person reads it, a word and its text, and what the plugin tells other programs beside it is found here in the
// sentence, as the plugin writes it. `dev/plugin-output.windows.test.ts` holds the real plugin to the same form.

import type { Ran } from "./plugin.ts";
import { slashes } from "./printing.ts";

/** What opens a line, or stands in it, by which it is known what it is about, with its keys. */
const KNOWN: [is: RegExp, facts: (found: string[]) => object][] = [
  [/^\w+ +the (security|quality) assessment\b/, ([, name]) => ({ about: "review", name })],
  [/^\w+ +the review of the upkeep\b/, () => ({ about: "review", name: "upkeep" })],
  [/^\w+ +the module `([^`]+)`/, ([, name]) => ({ about: "module", name })],
  [
    /^hole +(\S+) \S+, (\S+) \(([^()]+)\): /,
    ([, name, vulnerability, severity]) => ({ about: "hole", package: name, vulnerability, severity }),
  ],
  [/^hole +(\S+) in (\S+): /, ([, vulnerability, name]) => ({ about: "gone", package: name, vulnerability })],
  [/^\w+ +(?:no dependency|dependencies)\b/, () => ({ about: "scan" })],
  [
    /^unknown +what .+ warns of in the dependencies: .*(?:they are off there|does not know it)/,
    () => ({ about: "host", stands: true }),
  ],
  [/^unknown +what .+ warns of in the dependencies: /, () => ({ about: "host", stands: false })],
  [/^lesson +([a-z0-9-]+), (.+)$/, ([, topic, lesson]) => ({ about: "lesson", topic, lesson })],
  [/^missing +(git|gh|gitleaks|osv-scanner):/, ([, name]) => ({ about: "tool", name, version: null })],
  [
    /^\w+ +(git|gh|gitleaks|osv-scanner) (\d[\d.]*\d)(?::|$)/,
    ([, name, version]) => ({ about: "tool", name, version }),
  ],
  [/^\w+ +whether a newer version of the plugin\b/, () => ({ about: "plugin" })],
];

/** A line of the plugin, whose text begins at the tenth sign, as the object holds it. */
export function itemOf(line: string): object {
  const held = { word: line.slice(0, 9).trimEnd(), text: line.slice(9) };
  for (const [is, facts] of KNOWN) {
    const found = is.exec(line);
    if (found !== null) return { ...held, ...facts([...found]) };
  }
  return held;
}

/** A command that ended well and printed this object. */
export const printing = (held: unknown): Ran => ({ status: 0, stdout: `${JSON.stringify(held)}\n`, stderr: "" });

/** What a command says in the folder of a project, with these lines of it and of the machine. */
export const saying = (root: string, project: string[], machine: string[] = []): Ran =>
  printing({ root: slashes(root), looked: null, project: project.map(itemOf), machine: machine.map(itemOf) });

/** What the doctor says where no project has joined at a folder. */
export const joinedNowhere = (looked: string, machine: string[] = []): Ran =>
  printing({ root: null, looked: slashes(looked), project: [], machine: machine.map(itemOf) });
