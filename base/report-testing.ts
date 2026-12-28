// What the tests put in the place of the plugin Honsha: the object that its commands print by `--json`, made of lines
// as a person reads them. `dev/plugin-output.windows.test.ts` holds the real plugin to the same form.

import type { Ran } from "./plugin.ts";
import { slashes } from "./printing.ts";

/** What the plugin tells programs beside a line, found here in the line's own words. */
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
  [
    /^finding +\S+ \(\S+\), alert (\d+) \(([^()]+)\): /,
    ([, number, severity]) => ({
      about: "alert",
      number,
      severity: severity === "not of security" ? "none" : severity,
    }),
  ],
  [/^unknown +what .+ finds in the code: .*must be enabled/, () => ({ about: "code", stands: true, scanned: false })],
  [
    /^(?:unknown +what .+ finds in the code: |ok +.+ is not on in this repository, which is private: )/,
    () => ({ about: "code", stands: false, scanned: false }),
  ],
  [/^ok +.+ on the code of the default branch$/, () => ({ about: "code", stands: false, scanned: true })],
  [/^lesson +([a-z0-9-]+), (.+)$/, ([, topic, lesson]) => ({ about: "lesson", topic, lesson })],
  [/^missing +(git|gh|gitleaks|osv-scanner):/, ([, name]) => ({ about: "tool", name, version: null })],
  [
    /^\w+ +(git|gh|gitleaks|osv-scanner) (\d[\d.]*\d)(?::|$)/,
    ([, name, version]) => ({ about: "tool", name, version }),
  ],
  [
    /^\w+ +(?:whether a newer version of the plugin\b|which commit of the plugin\b|the plugin: )/,
    () => ({ about: "plugin" }),
  ],
];

export function itemOf(line: string): object {
  const held = { word: line.slice(0, 9).trimEnd(), text: line.slice(9) };
  for (const [is, facts] of KNOWN) {
    const found = is.exec(line);
    if (found !== null) return { ...held, ...facts([...found]) };
  }
  return held;
}

export const printing = (held: unknown): Ran => ({ status: 0, stdout: `${JSON.stringify(held)}\n`, stderr: "" });

export const saying = (root: string, project: string[], machine: string[] = []): Ran =>
  printing({ root: slashes(root), looked: null, project: project.map(itemOf), machine: machine.map(itemOf) });

export const joinedNowhere = (looked: string, machine: string[] = []): Ran =>
  printing({ root: null, looked: slashes(looked), project: [], machine: machine.map(itemOf) });
