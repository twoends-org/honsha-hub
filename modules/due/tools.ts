// The tools of the machine that have a newer version, by the tags of the repository that each is published from, and
// since when. A trial version counts for none. Of a tool that is not there nothing is said: the doctor names the one that
// Honsha needs, and pnpm is of whoever uses it.
// One repository is asked by a run of this file: `node tools.ts <address>` for the names of its tags, and
// `node tools.ts <address> <folder> <tag> …` for when each of these was made, by way of a folder that it makes.

import { mkdirSync, mkdtempSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { askedRemote, runGit } from "../../base/git.ts";
import { isOnThePath, PLUGIN_ROOT } from "../../base/paths.ts";
import { failure, type Ran, runShell, runTogether, type Script } from "../../base/plugin.ts";
import { wordsOf } from "../../base/printing.ts";
import type { Item } from "../../base/report.ts";
import { takenAway } from "./copies.ts";
import { DAY_MS, type Found } from "./updates.ts";

/**
 * For how many days a newer version of a tool can wait. Nothing looks whether it closes a vulnerability, so past them
 * the tool is due.
 */
export const TOOL_DAYS = 30;

/** `lines` holds the tools that are due. */
export interface Behind extends Found {
  /** Those with a newer version that can wait. */
  waiting: string[];
  /** What went wrong with the folder that the days are read in. */
  wrong: string | null;
}

const PNPM_VERSION_MS = 20_000;

type Here = { version: string } | { unknown: string };

/** What is asked of the machine and of the hosts, which the tests answer in their place. */
export interface AskTools {
  git(): Here;
  pnpm(): Here | "missing";
  /** The names of the tags at each address, or null for a repository that does not answer in time. */
  tags(addresses: string[]): (string[] | null)[];
  /**
   * When each of these tags of each repository was made. `wrong` says that a folder that this took is still there.
   */
  days(asked: { address: string; tags: string[] }[]): { made: Days[]; wrong: string | null };
}

/** By the tag, without one whose day cannot be read. */
type Days = { days: Map<string, Date> } | { why: string };

const TAGS_MS = 30_000;

function publishedTags(address: string, limitMs = TAGS_MS): string[] | null {
  const said = askedRemote(["--tags", "--refs"], address, [], limitMs);
  return said === null ? null : [...said.matchAll(/^[0-9a-f]+\trefs\/tags\/(.+)$/gm)].map(([, name = ""]) => name);
}

/** What `runTogether` waits for the three commands of git, each of which has a limit of its own. */
const DAYS_MS = 180_000;

/**
 * Each tag with its seconds, as git keeps them and by what the tag says of itself. Only the commits and the tags are
 * brought, in a repository made for them: a list of a remote's tags holds no date.
 */
function secondsOf(address: string, folder: string, tags: string[]): [string, number][] {
  const bring = ["fetch", "--quiet", "--no-tags", "--no-auto-maintenance", "--depth=1", "--filter=tree:0"];
  const refs = tags.map((tag) => `refs/tags/${tag}`);
  mkdirSync(folder);
  const made = runGit(folder, ["init", "--quiet"]);
  if (!made.ok) throw new Error(`git could not make a repository for the tags: ${made.said}`);
  // From here on without git's words: the person's configuration may have it ask another address, with a token in it.
  if (!runGit(folder, [...bring, "--", address, ...refs.map((ref) => `${ref}:${ref}`)]).ok)
    throw new Error(`git could not bring the tags of ${address}, or not in the time that it has`);
  const held = runGit(folder, ["for-each-ref", "--format=%(refname:strip=2) %(creatordate:unix)", ...refs]);
  if (!held.ok) throw new Error(`git could not read the days of the tags of ${address}`);
  return [...held.out.matchAll(/^(\S+) (\d+)$/gm)].map(([, tag = "", at]) => [tag, Number(at)]);
}

const jobOf = (given: string[], limitMs: number): Script => ({ script: import.meta.filename, given, limitMs });

const tagsBy = ({ status, stdout }: Ran): string[] | null =>
  status === 0 ? (JSON.parse(stdout) as string[] | null) : null;

export const askTools: AskTools = {
  git() {
    // Asked here and not read from the doctor, which leaves out the last number of git's version for Windows.
    const ran = runGit(PLUGIN_ROOT, ["--version"]);
    return ran.ok ? { version: ran.out } : { unknown: ran.said };
  },
  pnpm() {
    // Looked for first: the shell of Windows tells one that is not there from one that fails by its words alone, which are
    // in the language of the system.
    if (!isOnThePath("pnpm")) return "missing";
    // In a folder that is of no project: pnpm runs as the version that a project names.
    const ran = runShell("pnpm --version", homedir(), PNPM_VERSION_MS);
    return ran.status === 0 ? { version: ran.stdout } : { unknown: failure(ran.stderr) };
  },
  tags: (addresses) => runTogether(addresses.map((address) => jobOf([address], TAGS_MS))).map(tagsBy),
  days(asked) {
    // It is made and taken away here: a run that is stopped at its limit takes nothing away.
    let parent: string;
    try {
      parent = mkdtempSync(join(tmpdir(), "honsha-hub-tags-"));
    } catch (error) {
      const why = `no folder could be made for the tags: ${wordsOf(error)}`;
      return { made: asked.map(() => ({ why })), wrong: null };
    }
    const jobs = asked.map(({ address, tags }, at) => jobOf([address, join(parent, String(at)), ...tags], DAYS_MS));
    const made = runTogether(jobs).map((ran): Days => {
      if (ran.status !== 0) return { why: failure(ran.stderr) };
      const seconds = JSON.parse(ran.stdout) as [string, number][];
      const days = seconds.map(([tag, at]): [string, Date] => [tag, new Date(at * 1000)]);
      // A tag may hold a day that is past the last one of `Date`.
      return { days: new Map(days.filter(([, day]) => !Number.isNaN(day.getTime()))) };
    });
    const still = takenAway(parent);
    return { made, wrong: still === null ? null : `the tags in ${still}` };
  },
};

/** A version by its numbers, with a fourth where it is git's for Windows. */
interface Version {
  text: string;
  numbers: number[];
  windows: boolean;
}

/** With `whole` the text has to be a version, as a tag is, and not only to hold one. */
function versionIn(text: string, whole: boolean): Version | null {
  const form = String.raw`(\d+)\.(\d+)\.(\d+)(?:\.windows\.(\d+))?`;
  const found = new RegExp(whole ? `^v?${form}$` : form).exec(text);
  if (found === null) return null;
  const numbers = found.slice(1).flatMap((number) => (number === undefined ? [] : [Number(number)]));
  return { text: found[0].replace(/^v/, ""), numbers, windows: found[4] !== undefined };
}

function compared({ numbers: one }: Version, { numbers: other }: Version): number {
  const at = one.findIndex((number, index) => number !== other[index]);
  return at === -1 ? 0 : (one[at] ?? 0) - (other[at] ?? 0);
}

interface Published extends Version {
  tag: string;
}

interface ToolBehind {
  nameAndVersion: string;
  address: string;
  newer: Published[];
  /** The last version, and before it the last with the same first number, where that is another. */
  named: Published[];
}

function newerThan(here: Version, all: string[]): Pick<ToolBehind, "newer" | "named"> {
  const newer = all
    .flatMap((tag) => {
      const version = versionIn(tag, true);
      return version === null ? [] : [{ ...version, tag }];
    })
    .filter((each) => each.windows === here.windows && compared(each, here) > 0)
    .toSorted(compared);
  const last = newer.at(-1);
  const same = newer.findLast(({ numbers }) => numbers[0] === here.numbers[0]);
  return { newer, named: [...new Set([same, last])].filter((each) => each !== undefined) };
}

const dayOf = (date: Date): string => date.toISOString().slice(0, 10);

/** `first` is when the first of the newer versions came out, and null where that is not known of each of them. */
function sinceWhen(
  { nameAndVersion, newer, named }: ToolBehind,
  days: Map<string, Date>,
): { said: string; first: Date | null } {
  const versions = named.map(({ text, tag }) => {
    const day = days.get(tag);
    return day === undefined ? text : `${text} of ${dayOf(day)}`;
  });
  const said = `${nameAndVersion}, and ${versions.join(" and ")} ${versions.length > 1 ? "are" : "is"} published`;
  const dated = newer.flatMap(({ text, tag }) => {
    const day = days.get(tag);
    return day === undefined ? [] : [{ text, tag, day }];
  });
  const [first] = dated.toSorted((one, other) => one.day.getTime() - other.day.getTime());
  if (first === undefined || dated.length < newer.length) return { said, first: null };
  return {
    said: versions.some((each) => each.endsWith(` of ${dayOf(first.day)}`))
      ? said
      : `${said}: the first newer one, ${first.text}, is of ${dayOf(first.day)}`,
    first: first.day,
  };
}

function byDoctor(name: string, doctor: Item[]): Here | "missing" {
  const said = doctor.find((each) => each.about === "tool" && each.name === name);
  if (said?.about !== "tool") return { unknown: "the doctor of Honsha did not say its version" };
  return said.version === null ? "missing" : { version: said.version };
}

/**
 * A tool is due by the first of the versions that are newer, and not by the last: one that comes out every few weeks
 * would never be due otherwise.
 */
export function toolsBehind(doctor: Item[], now: Date, ask: AskTools = askTools): Behind {
  const found: Behind = { lines: [], waiting: [], unknown: [], wrong: null };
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
  const behind = tools.flatMap(([name, here, repository]) => {
    if (here === "missing") return [];
    const version = "version" in here ? versionIn(here.version, false) : null;
    if (version !== null) return [{ name, version, address: `https://github.com/${repository}` }];
    found.unknown.push(`${name}: ${"unknown" in here ? here.unknown : "it printed no version"}`);
    return [];
  });
  const published = ask.tags(behind.map(({ address }) => address));
  const older = behind.flatMap(({ name, version, address }, at): ToolBehind[] => {
    const all = published[at] ?? null;
    if (all === null || !all.some((tag) => versionIn(tag, true) !== null)) {
      found.unknown.push(`${name} ${version.text}: ${address} did not say which versions are published`);
      return [];
    }
    const { newer, named } = newerThan(version, all);
    return newer.length === 0 ? [] : [{ nameAndVersion: `${name} ${version.text}`, address, newer, named }];
  });
  if (older.length === 0) return found;
  const { made, wrong } = ask.days(older.map(({ address, newer }) => ({ address, tags: newer.map(({ tag }) => tag) })));
  found.wrong = wrong;
  for (const [at, each] of older.entries()) {
    const read = made[at] ?? { why: "nothing said it" };
    const { said, first } = sinceWhen(each, "days" in read ? read.days : new Map());
    if (first === null) {
      const why = "why" in read ? read.why : `a tag of ${each.address} holds no day that can be read`;
      found.unknown.push(`${said}: it is not known when each newer version came out: ${why}`);
    } else (now.getTime() - first.getTime() > TOOL_DAYS * DAY_MS ? found.lines : found.waiting).push(said);
  }
  return found;
}

if (import.meta.main) {
  const [address = "", folder, ...tags] = process.argv.slice(2);
  try {
    process.stdout.write(
      JSON.stringify(folder === undefined ? publishedTags(address) : secondsOf(address, folder, tags)),
    );
  } catch (error) {
    process.stderr.write(`${wordsOf(error)}\n`);
    process.exitCode = 1;
  }
}
