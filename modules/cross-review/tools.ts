// The tools of the machine that have a newer version: what each is here, against the tags of the repository that it is
// published from. A tag of a trial version counts for none.

import { homedir } from "node:os";
import { publishedTags, runGit } from "../../base/git.ts";
import { PLUGIN_ROOT } from "../../base/paths.ts";
import { failure, runShell } from "../../base/plugin.ts";
import { type Item } from "./printed.ts";
import type { Found } from "./updates.ts";

/** How long pnpm may take to say its version, in milliseconds. */
const VERSION_MS = 20_000;

/** What a tool is here: its version, or why it is not known. */
type Here = { version: string } | { unknown: string };

/** What is asked of the machine and of the hosts, which the tests answer in their place. */
export interface AskTools {
  git(): Here;
  pnpm(): Here;
  tags(address: string): string[] | null;
}

const askTools: AskTools = {
  git() {
    // Asked here and not read from the doctor, which leaves out the last number of git's version for Windows.
    const ran = runGit(PLUGIN_ROOT, ["--version"]);
    return ran.ok ? { version: ran.out } : { unknown: ran.said };
  },
  pnpm() {
    // In a folder that is of no project: pnpm runs as the version that a project names.
    const ran = runShell("pnpm --version", homedir(), VERSION_MS);
    return ran.status === 0 ? { version: ran.stdout } : { unknown: failure(ran.stderr) };
  },
  tags: (address) => publishedTags(address),
};

/** A version by its numbers, with a fourth where it is git's for Windows. */
interface Version {
  text: string;
  numbers: number[];
  windows: boolean;
}

/** The version in a text that is one, as a tag, or that holds one, as what a tool prints; null where it holds none. */
function versionIn(text: string, whole: boolean): Version | null {
  const form = String.raw`(\d+)\.(\d+)\.(\d+)(?:\.windows\.(\d+))?`;
  const found = new RegExp(whole ? `^v?${form}$` : form).exec(text);
  if (found === null) return null;
  const numbers = found.slice(1).flatMap((number) => (number === undefined ? [] : [Number(number)]));
  return { text: found[0].replace(/^v/, ""), numbers, windows: found[4] !== undefined };
}

/** Which of two versions comes first, as a sort asks. */
function compared({ numbers: one }: Version, { numbers: other }: Version): number {
  const at = one.findIndex((number, index) => number !== other[index]);
  return at === -1 ? 0 : (one[at] ?? 0) - (other[at] ?? 0);
}

/** The last version that comes after the one here, and before it the last with its first number, where that is another. */
function newerThan(here: Version, tags: string[]): string[] {
  const newer = tags
    .flatMap((tag) => versionIn(tag, true) ?? [])
    .filter((each) => each.windows === here.windows && compared(each, here) > 0)
    .toSorted(compared);
  const last = newer.at(-1);
  const same = newer.findLast(({ numbers }) => numbers[0] === here.numbers[0]);
  return [...new Set([same, last].flatMap((each) => (each === undefined ? [] : [each.text])))];
}

/**
 * The version of a tool as the doctor of Honsha says it, in a line as `ok       gh 2.106.0`, or as `old      gh 2.0.0: …` of one
 * that is too old for the plugin.
 */
function byDoctor(name: string, doctor: Item[]): Here | "missing" {
  const said = doctor.find(({ word, text }) => (word === "ok" || word === "old") && text.startsWith(`${name} `));
  if (said !== undefined) return { version: said.text };
  if (doctor.some(({ word, text }) => word === "missing" && text.startsWith(`${name}:`))) return "missing";
  return { unknown: "the doctor of Honsha did not say its version" };
}

/**
 * Whether a line of the doctor's on the machine is of the version of a tool, or of the plugin Honsha: any other is of
 * something else that is old or wrong there.
 */
export const isOfVersion = ({ text }: Item): boolean =>
  /^(?:git|gh|gitleaks|osv-scanner) \d|^the plugin: |^whether a newer version of the plugin /.test(text);

/** The tools with a newer version than the one here. `doctor` is what the doctor of Honsha said of the machine. */
export function toolsBehind(doctor: Item[], ask: AskTools = askTools): Found {
  const found: Found = { lines: [], unknown: [] };
  const git = ask.git();
  const forWindows = "version" in git && versionIn(git.version, false)?.windows === true;
  const tools: [name: string, here: Here | "missing", repository: string][] = [
    ["git", git, forWindows ? "git-for-windows/git" : "git/git"],
    ["Node.js", { version: process.versions.node }, "nodejs/node"],
    ["pnpm", ask.pnpm(), "pnpm/pnpm"],
    ["gh", byDoctor("gh", doctor), "cli/cli"],
    ["gitleaks", byDoctor("gitleaks", doctor), "gitleaks/gitleaks"],
    ["osv-scanner", byDoctor("osv-scanner", doctor), "google/osv-scanner"],
  ];
  for (const [name, here, repository] of tools) {
    if (here === "missing") {
      found.lines.push(`${name} is not on this machine: \`honsha doctor\` says how it is installed`);
      continue;
    }
    const version = "version" in here ? versionIn(here.version, false) : null;
    if (version === null) {
      found.unknown.push(`${name}: ${"unknown" in here ? here.unknown : "it printed no version"}`);
      continue;
    }
    const address = `https://github.com/${repository}`;
    const tags = ask.tags(address);
    if (tags === null || !tags.some((tag) => versionIn(tag, true) !== null)) {
      found.unknown.push(`${name} ${version.text}: ${address} did not say which versions are published`);
      continue;
    }
    const newer = newerThan(version, tags);
    if (newer.length === 0) continue;
    found.lines.push(
      `${name} ${version.text}, and ${newer.join(" and ")} ${newer.length > 1 ? "are" : "is"} published`,
    );
  }
  return found;
}
