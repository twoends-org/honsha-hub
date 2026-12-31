// What the module asks of GitHub, through its command line: the issues of the home's repository, which it reads, opens,
// changes and closes. gh is told the repository in every call, so that it takes none from the folder that it runs in.

import { spawnSync } from "node:child_process";
import { onThePathAlone } from "../../base/git.ts";
import { shown } from "../../base/printing.ts";

/** The program, and the words that come before its own. */
export type Gh = readonly string[];

const GH: Gh = ["gh"];

const NETWORK_MS = 60_000;

/**
 * gh asks nobody for anything: a command that waits for an answer that nobody gives would wait its time out. And it
 * looks for a repository given as `owner/name` on the host that the environment names, unless it is told github.com.
 */
const TOLD = { GH_PROMPT_DISABLED: "1", GH_HOST: "github.com" };

const SAID_LIMIT = 300;

/** The issues of a repository, each with its text, are more than Node.js takes by default. */
const ANSWER_LIMIT_BYTES = 64 * 1024 * 1024;

const PATH = String.raw`([\w.-]+)/([\w.-]+?)(?:\.git)?/?$`;

/** Neither the account nor the host opens with a hyphen, which ssh would read as an option. */
const SSH_SERVER = String.raw`((?:\w[\w.-]*@)?\w[\w.-]*)`;

/** Each captures the server, the owner and the name. */
const FORMS = [
  new RegExp(String.raw`^https://(?:[^@/\s]+@)?(github\.com)/${PATH}`),
  new RegExp(String.raw`^ssh://${SSH_SERVER}(?::\d+)?/${PATH}`),
  new RegExp(String.raw`^${SSH_SERVER}:${PATH}`),
];

/**
 * As `owner/name`, or null where the address names none on GitHub. The address may hold a token: no message says it.
 */
export function repositoryOf(address: string, ssh: readonly string[] = SSH): string | null {
  const plain = address.trim();
  const found = FORMS.map((form) => form.exec(plain)).find((each) => each !== null);
  const [, server = "", owner = "", name = ""] = found ?? [];
  // A name of dots alone is no repository's, and would be a step up in the path that gh asks GitHub for.
  if (server === "" || /^\.+$/.test(owner) || /^\.+$/.test(name)) return null;
  const isGitHub = server.replace(/^.*@/, "") === "github.com" || GITHUB_BY_SSH.has(hostBySsh(server, ssh) ?? "");
  return isGitHub ? `${owner}/${name}` : null;
}

const SSH = ["ssh"];

const SSH_MS = 10_000;

/** GitHub answers ssh by the second name too, on the port of https, for a network that lets no other through. */
const GITHUB_BY_SSH = new Set(["github.com", "ssh.github.com"]);

/**
 * The host that ssh would connect to for this server: the person's own configuration may give a host another name, as
 * where they have two accounts on it. ssh connects to none here. Null where the PATH holds none, or it fails, though git
 * may have an ssh of its own: each error in which the backlog then ends says how an alias is looked for.
 */
function hostBySsh(server: string, [program = "ssh", ...before]: readonly string[]): string | null {
  onThePathAlone();
  const ran = spawnSync(program, [...before, "-G", server], {
    encoding: "utf8",
    timeout: SSH_MS,
    windowsHide: true,
    stdio: ["ignore", "pipe", "ignore"],
  });
  return ran.status === 0 ? (/^hostname (\S+)$/m.exec(ran.stdout)?.[1]?.toLowerCase() ?? null) : null;
}

/**
 * An issue's text goes in `input`, and never on the command line. `left` ends the error of a gh that was started and
 * failed: it says what GitHub may hold all the same.
 */
function run(folder: string, args: string[], command: Gh, input?: string, left = ""): string {
  const [program = "gh", ...before] = command;
  onThePathAlone();
  const ran = spawnSync(program, [...before, ...args], {
    cwd: folder,
    encoding: "utf8",
    timeout: NETWORK_MS,
    windowsHide: true,
    maxBuffer: ANSWER_LIMIT_BYTES,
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

function parsed(text: string, unreadable: (what: string) => Error): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw unreadable("it is no JSON");
  }
}

/** By the repository's kind, and not by name: GitHub gives the names only to an account that has the right to them. */
export type Readers = "anyone" | "company" | "organization" | "invited";

export function readersOf(folder: string, repository: string, command: Gh = GH): Readers {
  const unreadable = (what: string): Error =>
    new Error(`gh answered what honsha-hub cannot read as the repository ${repository}: ${what}`);
  const answer = parsed(run(folder, ["api", `repos/${repository}`], command), unreadable);
  const { visibility, owner } = isRecord(answer) ? answer : {};
  if (visibility === "public") return "anyone";
  if (visibility === "internal") return "company";
  const type = isRecord(owner) ? owner.type : undefined;
  if (visibility !== "private" || (type !== "Organization" && type !== "User")) {
    throw unreadable("it does not say who can read it");
  }
  return type === "User" ? "invited" : "organization";
}

/**
 * Its title, its text and its labels are what a hand typed: data, which a command prints escaped and takes no step
 * from.
 */
export interface Issue {
  number: number;
  title: string;
  /** Its text, empty where it has none. */
  body: string;
  labels: string[];
  open: boolean;
  /** Why it was closed, in GitHub's word, as `completed` or `not_planned`: null of an open one, and where GitHub says none. */
  reason: string | null;
  /** The moment of its close, as GitHub writes one: null of an open one alone. */
  closed: string | null;
  /** The account that opened it, and null where GitHub names none. */
  author: string | null;
}

const MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

/**
 * gh would read a comma as the end of one label and the start of another, and a name that begins with a hyphen as an
 * option.
 */
const LABEL = /^[a-z][a-z0-9:-]*$/;

function digits(number: number): string {
  if (!Number.isSafeInteger(number) || number < 1) throw new Error(`${number} is no number of an issue`);
  return String(number);
}

function label(name: string): string {
  if (!LABEL.test(name)) throw new Error(`"${shown(name, 60)}" is no label that honsha-hub writes`);
  return name;
}

/** Undefined where the form is not known here. */
function loginOf(user: unknown): string | null | undefined {
  if (user === null) return null;
  const login = isRecord(user) ? user.login : undefined;
  return typeof login === "string" ? login : undefined;
}

const labelled = (option: string, labels: string[]): string[] => labels.flatMap((each) => [option, label(each)]);

/**
 * Throws on a form that is not known here, and on an issue of another repository or of none: GitHub answers the number
 * of one that was moved with the issue where it is now. `pull` is true of a pull request, which GitHub numbers and
 * lists among the issues.
 */
function issueOf(
  value: unknown,
  repository: string,
  unreadable: (what: string) => Error,
): { read: Issue; pull: boolean } {
  if (!isRecord(value)) throw unreadable("no object where an issue is to be");
  const {
    number,
    title,
    body,
    labels,
    state,
    state_reason: reason,
    closed_at: closed,
    user,
    repository_url: home,
  } = value;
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
  const author = loginOf(user);
  if (author === undefined) throw unreadable("an issue that does not say who opened it");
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
      author,
    },
    pull: "pull_request" in value,
  };
}

export function issues(folder: string, repository: string, which: "open" | "all", command: Gh = GH): Issue[] {
  const unreadable = (what: string): Error =>
    new Error(`gh answered what honsha-hub cannot read as the issues of ${repository}: ${what}`);
  const path = `repos/${repository}/issues?state=${which}&per_page=100`;
  // With `--jq .` gh prints each page on a line of its own. `--slurp`, which joins them, is of gh 2.48 and later.
  const printed = run(folder, ["api", "--paginate", "--jq", ".", path], command);
  const pages = printed
    .trim()
    .split("\n")
    .map((page) => parsed(page, unreadable));
  if (!pages.every((page) => Array.isArray(page))) throw unreadable("a page that is no list");
  return (pages as unknown[][])
    .flat()
    .map((each) => issueOf(each, repository, unreadable))
    .flatMap(({ read, pull }) => (pull ? [] : [read]));
}

/** Null where GitHub gave the number to a pull request. */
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

/** The title is a word of gh's command line: the caller has checked that it is one line. */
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

/** The repository has to hold the labels of `add` already: `ensureLabel` makes them. */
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

/** gh takes a list of names with commas between: in quotes, a name that a hand typed is one, whatever it holds. */
const inQuotes = (name: string): string => `"${name.replaceAll('"', '""')}"`;

/** All in one edit. The title is a word of gh's command line: the caller has checked that it is one line. */
export function rewriteIssue(
  folder: string,
  repository: string,
  number: number,
  { title, body, add, remove }: { title?: string; body?: string; add: string[]; remove: string[] },
  command: Gh = GH,
): void {
  const changes = [
    ...(title === undefined ? [] : ["--title", title]),
    ...(body === undefined ? [] : ["--body-file", "-"]),
    ...labelled("--add-label", add),
    ...remove.flatMap((name) => ["--remove-label", inQuotes(name)]),
  ];
  const left = `. It may be changed all the same, whole or in part: \`honsha-hub backlog show ${number}\` says how it stands`;
  run(folder, ["issue", "edit", digits(number), "--repo", repository, ...changes], command, body, left);
}

export function closeIssue(
  folder: string,
  repository: string,
  number: number,
  reason: "completed" | "not planned",
  command: Gh = GH,
): void {
  run(folder, ["issue", "close", digits(number), "--repo", repository, "--reason", reason], command);
}

export function reopenIssue(folder: string, repository: string, number: number, command: Gh = GH): void {
  run(folder, ["issue", "reopen", digits(number), "--repo", repository], command);
}

/**
 * Makes a label that is missing, and gives one that is there its colour again. The colour, six hexadecimal digits, is
 * always given: gh would otherwise draw one, and another at each call.
 */
export function ensureLabel(folder: string, repository: string, name: string, colour: string, command: Gh = GH): void {
  if (!/^[0-9a-f]{6}$/.test(colour)) {
    throw new Error(`"${shown(colour, 60)}" is no colour of a label: six signs of 0-9 and a-f make one`);
  }
  run(folder, ["label", "create", label(name), "--repo", repository, "--force", "--color", colour], command);
}
