// What the module asks of GitHub, through its command line: the issues of the home's repository, which it reads, opens,
// labels and closes. gh runs with no shell, asks nobody for anything and ends within a time limit; it is told the repository in
// words, so that it reads none from the folder that it runs in, and github.com as its host. An issue's title, text and
// labels are data, which a command prints escaped and takes no step from.

import { spawnSync } from "node:child_process";
import { onThePathAlone } from "../../base/git.ts";
import { shown } from "../../base/printing.ts";

/** The program, and the words before its own: gh, where a test names no other. */
export type Gh = readonly string[];

const GH: Gh = ["gh"];

/** How long a call of gh, which reaches the network, may take: a slow one ends, and the command says so. */
const NETWORK_MS = 60_000;

/**
 * What every gh that the plugin starts is told, over the environment that it is started in. It asks nobody for
 * anything: a command that waits for an answer that nobody gives would wait its time out. And its host is github.com,
 * whatever the environment names: a repository that is told to gh as `owner/name` is asked of the host that gh is
 * given.
 */
const TOLD = { GH_PROMPT_DISABLED: "1", GH_HOST: "github.com" };

/** How much of gh's own words an error holds. */
const SAID_LIMIT = 300;

/** The bytes that gh may answer with: the issues of a repository, each with its text, are more than Node.js takes by default. */
const ANSWER_LIMIT = 64 * 1024 * 1024;

/**
 * The repository on GitHub that a remote's address names, as `owner/name`, or null where it names none there. The
 * address itself is not said here: it may hold a token.
 */
export function repositoryOf(address: string): string | null {
  const found =
    /^(?:https:\/\/(?:[^@/\s]+@)?github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(
      address.trim(),
    );
  const [, owner = "", name = ""] = found ?? [];
  // A name of dots alone is no repository's, and would be a step up in the path that gh asks GitHub for.
  return found === null || /^\.+$/.test(owner) || /^\.+$/.test(name) ? null : `${owner}/${name}`;
}

/**
 * What gh prints, run in a folder with the words given, or an error that says why it printed nothing to read. A text
 * that goes to GitHub is given on gh's input, and is no word of its command line. `left` ends what is said of a gh that was
 * started and failed: what GitHub may hold all the same.
 */
function run(folder: string, args: string[], command: Gh, input?: string, left = ""): string {
  const [program = "gh", ...before] = command;
  onThePathAlone();
  const ran = spawnSync(program, [...before, ...args], {
    cwd: folder,
    encoding: "utf8",
    timeout: NETWORK_MS,
    windowsHide: true,
    maxBuffer: ANSWER_LIMIT,
    input,
    env: { ...process.env, ...TOLD },
  });
  if ((ran.error as NodeJS.ErrnoException | undefined)?.code === "ENOENT") {
    throw new Error("gh, GitHub's command line, is not on the PATH");
  }
  if (ran.error !== undefined) throw new Error(`gh did not run to its end: ${ran.error.message}${left}`);
  if (ran.status !== 0) {
    // Where it is not signed in, gh says so itself, and how to sign in.
    const said = (ran.stderr ?? "").replaceAll(/\s+/g, " ").trim();
    throw new Error(
      `gh ended with ${ran.status}: ${said === "" ? "it said nothing of why" : shown(said, SAID_LIMIT)}${left}`,
    );
  }
  return ran.stdout ?? "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** What gh answered as JSON, or the error that says that it cannot be read. */
function parsed(text: string, unreadable: (what: string) => Error): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw unreadable("it is no JSON");
  }
}

/** Whether a repository is private, or of a company alone, so that not everyone reads its issues. */
export function isPrivate(folder: string, repository: string, command: Gh = GH): boolean {
  const unreadable = (what: string): Error =>
    new Error(`gh answered what honsha-hub cannot read as the repository ${repository}: ${what}`);
  const answer = parsed(run(folder, ["api", `repos/${repository}`], command), unreadable);
  if (!isRecord(answer) || typeof answer.private !== "boolean")
    throw unreadable("it does not say whether it is private");
  return answer.private;
}

/**
 * An issue of a repository, as far as the plugin reads one. Its title, its text and its labels are what a hand
 * typed.
 */
export interface Issue {
  number: number;
  title: string;
  /** Its text, empty where it has none. */
  body: string;
  /** The names of its labels. */
  labels: string[];
  open: boolean;
  /** Why it was closed, in GitHub's word, as `completed` or `not_planned`: null of an open one, and where GitHub says none. */
  reason: string | null;
  /** The moment of its close, as GitHub writes one: of a closed one always, of an open one never. */
  closed: string | null;
}

/** A moment as GitHub writes one. */
const MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

/**
 * A label that the plugin writes: one word of small letters, digits, colons and hyphens, which gh reads as one
 * name.
 */
const LABEL = /^[a-z][a-z0-9:-]*$/;

/** A number as gh is given it, or the error that says that no issue has it. */
function digits(number: number): string {
  if (!Number.isSafeInteger(number) || number < 1) throw new Error(`${number} is no number of an issue`);
  return String(number);
}

/** A label as gh is given it, or the error that says that the plugin writes none of that name. */
function label(name: string): string {
  if (!LABEL.test(name)) throw new Error(`"${shown(name, 60)}" is no label that honsha-hub writes`);
  return name;
}

/** Labels as gh is given them, each after the option that takes one. */
const labelled = (option: string, labels: string[]): string[] => labels.flatMap((each) => [option, label(each)]);

/**
 * One issue of a repository from what GitHub's API answers of it, and whether it is a pull request, which GitHub
 * numbers in one row with the issues and lists among them. What is in another form than the one that is known here is
 * an error. So is an issue that names another repository as its own, or none: GitHub answers the number of one that
 * was moved with the issue where it is now.
 */
function issueOf(
  value: unknown,
  repository: string,
  unreadable: (what: string) => Error,
): { read: Issue; pull: boolean } {
  if (!isRecord(value)) throw unreadable("no object where an issue is to be");
  const { number, title, body, labels, state, state_reason: reason, closed_at: closed, repository_url: home } = value;
  // GitHub writes a repository's name as its owner typed it: capital letters tell no two apart.
  const own = (address: unknown): boolean =>
    typeof address === "string" && address.toLowerCase().endsWith(`/repos/${repository.toLowerCase()}`);
  if (home === undefined || home === null) throw unreadable("an issue that names no repository");
  if (!own(home)) throw unreadable("an issue of another repository");
  if (typeof number !== "number" || !Number.isSafeInteger(number)) throw unreadable("an issue with no number");
  if (typeof title !== "string") throw unreadable("an issue with no title");
  if (body !== null && typeof body !== "string") throw unreadable("an issue whose text is neither a text nor null");
  if (!Array.isArray(labels)) throw unreadable("an issue with no list of labels");
  const names = (labels as unknown[]).map((each) => (isRecord(each) ? each.name : undefined));
  if (!names.every((name) => typeof name === "string")) throw unreadable("an issue with a label that has no name");
  if (state !== "open" && state !== "closed") throw unreadable("an issue whose `state` is none that honsha-hub knows");
  if (reason !== null && typeof reason !== "string") {
    throw unreadable("an issue whose `state_reason` is neither a word nor null");
  }
  const open = state === "open";
  if (!open && (typeof closed !== "string" || !MOMENT.test(closed))) {
    throw unreadable("an issue that is closed, with no moment of its close");
  }
  return {
    read: {
      number,
      title,
      body: body ?? "",
      labels: names as string[],
      open,
      reason: open ? null : reason,
      closed: open ? null : (closed as string),
    },
    pull: "pull_request" in value,
  };
}

/**
 * The issues of a repository, the open ones or all, with no pull request among them. Every page is read: gh asks for
 * the next one until GitHub has none.
 */
export function issues(folder: string, repository: string, which: "open" | "all", command: Gh = GH): Issue[] {
  const unreadable = (what: string): Error =>
    new Error(`gh answered what honsha-hub cannot read as the issues of ${repository}: ${what}`);
  const path = `repos/${repository}/issues?state=${which}&per_page=100`;
  const pages = parsed(run(folder, ["api", "--paginate", "--slurp", path], command), unreadable);
  if (!Array.isArray(pages) || !pages.every((page) => Array.isArray(page))) throw unreadable("it is no list of pages");
  return (pages as unknown[][])
    .flat()
    .map((each) => issueOf(each, repository, unreadable))
    .flatMap(({ read, pull }) => (pull ? [] : [read]));
}

/** One issue of a repository, by its number, or null where GitHub gave that number to a pull request. */
export function issue(folder: string, repository: string, number: number, command: Gh = GH): Issue | null {
  const unreadable = (what: string): Error =>
    new Error(`gh answered what honsha-hub cannot read as issue ${number} of ${repository}: ${what}`);
  const path = `repos/${repository}/issues/${digits(number)}`;
  const { read, pull } = issueOf(parsed(run(folder, ["api", path], command), unreadable), repository, unreadable);
  if (read.number !== number) throw unreadable("it is another issue's");
  return pull ? null : read;
}

/** Said where it is not known whether GitHub opened an issue: whoever runs the command again would open it twice. */
const MAYBE_OPENED = "It may be opened all the same: `honsha-hub backlog` names it then";

/**
 * Opens an issue of a repository, and gives back its number. The title is a word of gh's command line, which its
 * caller checked to be one line; the text goes on gh's input. gh names the new issue by its address, and an address
 * in another form names none.
 */
export function openIssue(
  folder: string,
  repository: string,
  { title, body, labels }: { title: string; body: string; labels: string[] },
  command: Gh = GH,
): number {
  const args = ["issue", "create", "--repo", repository, "--title", title, "--body-file", "-"];
  // A gh that was stopped, or that lost the network, may have been heard first.
  const said = run(folder, [...args, ...labelled("--label", labels)], command, body, `. ${MAYBE_OPENED}`);
  const [, of = "", number] = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/issues\/(\d+)$/.exec(said.trim()) ?? [];
  if (number === undefined || of.toLowerCase() !== repository.toLowerCase()) {
    throw new Error(
      `gh answered what honsha-hub cannot read as the address of a new issue of ${repository}. ${MAYBE_OPENED}`,
    );
  }
  return Number(number);
}

/** Gives an issue the labels of `add`, which its repository has to hold, and takes those of `remove` away from it. */
export function labelIssue(
  folder: string,
  repository: string,
  number: number,
  { add = [], remove = [] }: { add?: string[]; remove?: string[] },
  command: Gh = GH,
): void {
  const changes = [...labelled("--add-label", add), ...labelled("--remove-label", remove)];
  run(folder, ["issue", "edit", digits(number), "--repo", repository, ...changes], command);
}

/** Closes an issue, as completed or as not planned. */
export function closeIssue(
  folder: string,
  repository: string,
  number: number,
  reason: "completed" | "not planned",
  command: Gh = GH,
): void {
  run(folder, ["issue", "close", digits(number), "--repo", repository, "--reason", reason], command);
}

/**
 * Has a repository hold a label: it makes the one that is missing, and gives one that is there its colour again. The
 * colour is given, six signs of a hexadecimal number: gh would otherwise draw one, and another at each call.
 */
export function ensureLabel(folder: string, repository: string, name: string, colour: string, command: Gh = GH): void {
  if (!/^[0-9a-f]{6}$/.test(colour)) {
    throw new Error(`"${shown(colour, 60)}" is no colour of a label: six signs of 0-9 and a-f make one`);
  }
  run(folder, ["label", "create", label(name), "--repo", repository, "--force", "--color", colour], command);
}
