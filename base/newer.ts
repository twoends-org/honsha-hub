// Whether a newer version of the plugin is published than the copy that Claude Code installed: every commit of the
// default branch is a version. The start of a session in the home asks once a day at most, and `honsha-hub status`
// whenever it runs. It only says so: the update is the person's to run.

import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import { objectIn } from "./files.ts";
import { publishedHead } from "./git.ts";
import { PLUGIN_ROOT, terminalFor } from "./paths.ts";
import { line } from "./printing.ts";

/** Asks for the last commit of the default branch at an address; null where nothing answered in time. */
type Ask = (address: string) => string | null;

/** The copy that Claude Code installed: its commit, and the name that `claude plugin update` takes. */
interface Installed {
  commit: string;
  name: string;
}

/** The copy that a folder is by the place that Claude Code gives it, `<marketplace>/<plugin>/<commit>`; null for a clone. */
function installed(plugin: string): Installed | null {
  const commit = basename(plugin);
  if (!/^[0-9a-f]{7,40}$/.test(commit)) return null;
  const named = dirname(plugin);
  return { commit, name: `${basename(named)}@${basename(dirname(named))}` };
}

/**
 * The answer of the day, in the user's home directory: it holds for the copy that asked, since a later one may be past
 * it.
 */
const keptFile = (home: string): string => join(home, ".honsha-hub-published.json");

function objectAt(file: string): Record<string, unknown> {
  try {
    return objectIn(readFileSync(file, "utf8"), file);
  } catch {
    return {};
  }
}

/** The commit that is published and is not the copy's, null where the copy is the last, undefined where nobody said. */
type Newer = string | null | undefined;

function newerThan({ commit }: Installed, published: unknown): Newer {
  if (typeof published !== "string" || !/^[0-9a-f]{40,64}$/.test(published)) return undefined;
  return published.startsWith(commit) ? null : published;
}

/** Whether what is kept is an answer of this day to this copy. */
const holds = (kept: Record<string, unknown>, today: string, copy: Installed): boolean =>
  kept.day === today && kept.asked === copy.commit;

/** Asks what is published, and keeps the answer for the day: where nobody answered, one that was given that day stays. */
function asked(copy: Installed, today: string, plugin: string, home: string, ask: Ask): Newer {
  const { repository } = objectAt(join(plugin, ".claude-plugin", "plugin.json"));
  if (typeof repository !== "string") return null;
  const published = ask(repository);
  const kept = objectAt(keptFile(home));
  if (published === null && holds(kept, today, copy) && newerThan(copy, kept.published) !== undefined) return undefined;
  try {
    writeFileSync(keptFile(home), `${JSON.stringify({ day: today, asked: copy.commit, published })}\n`);
  } catch {
    // An answer that cannot be kept is asked for again.
  }
  return newerThan(copy, published);
}

const updateWith = ({ name }: Installed): string =>
  `\`claude plugin update ${name}\` in ${terminalFor()}, for the sessions that start after it`;

/** The day as `2026-12-06`, in the time of the world: it only parts one day's question from the next. */
const dayOf = (now: Date): string => now.toISOString().slice(0, 10);

/**
 * The line of a session's start, or nothing. It is asked for once a day, answered or not, so that a machine with no
 * network waits once; and not at all where the person has Claude Code send nothing that it can do without.
 */
export function newerAtStart(
  today = dayOf(new Date()),
  plugin = PLUGIN_ROOT,
  home = homedir(),
  ask: Ask = publishedHead,
): string {
  const copy = installed(plugin);
  if (copy === null) return "";
  const kept = objectAt(keptFile(home));
  const known = holds(kept, today, copy);
  if (!known && (process.env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC ?? "") !== "") return "";
  const newer = known ? newerThan(copy, kept.published) : asked(copy, today, plugin, home, ask);
  if (typeof newer !== "string") return "";
  return `A newer version of the plugin honsha-hub is published. Tell the person, with your first answer: ${updateWith(copy)}.\n`;
}

/** What `status` says of the plugin's own version: nothing where it is the last one, or where a clone runs. */
export function newerLines(
  today = dayOf(new Date()),
  plugin = PLUGIN_ROOT,
  home = homedir(),
  ask: Ask = publishedHead,
): string[] {
  const copy = installed(plugin);
  if (copy === null) return [];
  const newer = asked(copy, today, plugin, home, ask);
  if (newer === null) return [];
  if (newer === undefined)
    return [
      line("unknown", "whether a newer version of the plugin honsha-hub is published: its repository did not answer"),
    ];
  const at = `at commit ${newer.slice(0, 12)}`;
  return [line("old", `the plugin honsha-hub: a newer version is published, ${at}. Update: ${updateWith(copy)}`)];
}
