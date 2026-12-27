// What a machine needs beside Claude Code's files, by the home's list, `machine/needs.json`: programs on the PATH, whom
// git signs commits as and the accounts of gh. The list holds no command: the person puts right what is not as it says.

import { accessSync, constants, readFileSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { delimiter, join } from "node:path";
import { anythingAt, linkIn, objectIn, objectOf, onlyKeys, plainFileIn } from "../../base/files.ts";
import { onThePathAlone, runGit } from "../../base/git.ts";
import { line, printable, wordsOf } from "../../base/printing.ts";

export const NEEDS_FILE = "machine/needs.json";

interface Needs {
  /** A program, and why it is needed and where it comes from. */
  programs: [string, string][];
  /** `user.name` and `user.email` of git's configuration of the user, each with its value. */
  git: [string, string][];
  /** The first is the one that the sessions work as. */
  gh: string[];
}

function textsIn(held: unknown, part: string, name: RegExp): [string, string][] {
  const entries = Object.entries(objectOf(held));
  const isWrong = ([key, text]: [string, unknown]): boolean =>
    !name.test(key) || typeof text !== "string" || text.trim() === "";
  if ((held !== undefined && held !== objectOf(held)) || entries.some(isWrong)) {
    throw new Error(`${NEEDS_FILE}: \`${part}\` is no object that gives a text under each name that it can hold`);
  }
  return entries as [string, string][];
}

function needsIn(root: string): Needs {
  const file = join(root, NEEDS_FILE);
  // What the list holds is said, since the home holds no secret: what is behind a link is none of the home's.
  if (plainFileIn(root, NEEDS_FILE) === undefined) {
    if (linkIn(root, NEEDS_FILE) === undefined && !anythingAt(file)) return { programs: [], git: [], gh: [] };
    throw new Error(`${NEEDS_FILE} is no plain file, or stands behind a symbolic link, and is not read`);
  }
  const held = objectIn(readFileSync(file, "utf8"), NEEDS_FILE);
  onlyKeys(held, ["programs", "git", "gh"], NEEDS_FILE);
  const { gh = [] } = held;
  if (!Array.isArray(gh) || !gh.every((each) => typeof each === "string" && /^\w[\w-]*$/.test(each))) {
    throw new Error(`${NEEDS_FILE}: \`gh\` is no list of accounts`);
  }
  return {
    programs: textsIn(held.programs, "programs", /^[\w.+-]+$/),
    git: textsIn(held.git, "git", /^user\.(?:name|email)$/),
    gh: gh as string[],
  };
}

function isProgram(path: string): boolean {
  try {
    accessSync(path, constants.X_OK);
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

/** On Windows a program has one of the endings of PATHEXT, which elsewhere is not set. */
function isOnThePath(program: string): boolean {
  const { PATH = "", PATHEXT = "" } = process.env;
  const folders = PATH.split(delimiter).filter((each) => each !== "");
  return folders.some((folder) => PATHEXT.split(";").some((ending) => isProgram(join(folder, `${program}${ending}`))));
}

/**
 * The machine's own value is not said, and no line to type holds the list's: a shell would read signs of its own in it.
 */
function gitLine(root: string, key: string, value: string): string[] {
  const whether = `git: whether \`${key}\` is as the home has it`;
  let found: ReturnType<typeof runGit>;
  try {
    // Where one is there more than once git goes by the last, which `--get` gives.
    found = runGit(root, ["config", "--global", "--includes", "--get", key]);
  } catch (error) {
    // git is not run in the home's folder: the rest of the machine is still said.
    return [line("unknown", `${whether}: ${wordsOf(error)}`)];
  }
  if (found.ok && found.out === value) return [];
  // git ends with 1 where the key is not there, and otherwise where it cannot say.
  if (!found.ok && found.status !== 1) return [line("unknown", whether)];
  const wanted = `the home has it as ${JSON.stringify(value)}. The person writes it in what \`git config --global --edit\` opens`;
  return [
    found.ok
      ? line("wrong", `git: \`${key}\` holds another value here: ${wanted}`)
      : line("missing", `git: \`${key}\`: ${wanted}`),
  ];
}

/** How long gh may take: it asks GitHub whether each account is still signed in. */
const GH_MS = 30_000;

interface Account {
  login: string;
  active: boolean;
  /** `success` where GitHub confirmed its sign-in. Any other says that it did not, for whatever reason. */
  state: string;
}

/** What gh is asked here prints no token. */
export function accountsOf(command = ["gh"]): Account[] | { why: string } {
  onThePathAlone();
  const [program = "gh", ...before] = command;
  const ran = spawnSync(program, [...before, "auth", "status", "--hostname", "github.com", "--json", "hosts"], {
    encoding: "utf8",
    timeout: GH_MS,
    windowsHide: true,
    env: { ...process.env, GH_PROMPT_DISABLED: "1" },
  });
  if (ran.error !== undefined) return { why: ran.error.message };
  try {
    // With no account at all gh names no host.
    const there = objectOf(objectIn(ran.stdout, "gh").hosts)["github.com"] ?? [];
    if (!Array.isArray(there)) throw new Error("it gave no list");
    return there
      .map(objectOf)
      .map(({ login, active, state }) => ({ login: String(login), active: active === true, state: String(state) }));
  } catch {
    // Its own words are not said: they are of no form that is known here.
    return { why: `it ended with ${ran.status} and printed nothing that can be read` };
  }
}

function ghLines(wanted: string[], ask: typeof accountsOf): string[] {
  const [first] = wanted;
  if (first === undefined) return [];
  const there = ask();
  if (!Array.isArray(there)) return [line("unknown", `the accounts of gh: ${there.why}`)];
  const lines = wanted.flatMap((each) => {
    const account = there.find(({ login }) => login === each);
    if (account?.state === "success") return [];
    if (account === undefined)
      return [line("missing", `gh: it is not signed in as ${each} on github.com. \`gh auth login\``)];
    return [
      line(
        "unknown",
        `gh: whether its sign-in as ${each} on github.com holds: GitHub did not confirm it. \`gh auth status\``,
      ),
    ];
  });
  const isThere = there.some(({ login }) => login === first);
  // Which other account it works as is the machine's, and is not said.
  return isThere && !there.some(({ login, active }) => active && login === first)
    ? [...lines, line("wrong", `gh: it works as another account than ${first}. \`gh auth switch --user ${first}\``)]
    : lines;
}

export function needsLines(root: string, ask = accountsOf): string[] {
  let needs: Needs;
  try {
    needs = needsIn(root);
  } catch (error) {
    return [printable(line("wrong", wordsOf(error)))];
  }
  return [
    ...needs.programs
      .filter(([program]) => !isOnThePath(program))
      .map(([program, why]) => line("missing", `${program}, which is not on the PATH: ${why}`)),
    ...needs.git.flatMap(([key, value]) => gitLine(root, key, value)),
    ...ghLines(needs.gh, ask),
  ].map(printable);
}
