// What the tests of the module share: the program that stands in for gh.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { temporaryFolder } from "../../base/testing.ts";

/**
 * A text is printed as it is, and a value as JSON. `{ fail, status }` is a failure: `fail` is said as gh says its own
 * words, and `status` is 1 where none is given.
 */
export type GhAnswer = string | object;

/** An issue as GitHub's API answers one, as far as a test gives it. */
export type HeldIssue = Record<string, unknown>;

export interface GhAnswers {
  /**
   * The stand-in answers from these, pull requests among them, and a call that opens, labels or closes one changes
   * them.
   */
  issues?: HeldIssue[];
  /** An issue is given no label that is not here: `gh label create` adds one. */
  labels?: string[];
  /**
   * Answers that count before the stand-in's own, by the kind of call: `issues` for the list, by its pages, `issue` for one,
   * `repository` for the repository, and gh's own two words for a call that writes, as `issue close`.
   */
  says?: Record<string, GhAnswer>;
}

/** An open issue of `an-owner/a-hub`, which is the home's repository in every test. */
export function anIssue(number: number, title: string, labels: string[] = [], more: HeldIssue = {}): HeldIssue {
  return {
    number,
    title,
    body: "Depends on: none\n",
    labels: labels.map((name) => ({ name })),
    state: "open",
    state_reason: null,
    closed_at: null,
    user: { login: "someone" },
    repository_url: "https://api.github.com/repos/an-owner/a-hub",
    ...more,
  };
}

const STAND_IN = fileURLToPath(new URL("./standin.ts", import.meta.url));

/** A call that the test gave no answer for fails, as gh does where it cannot answer. */
export function ghThat(answers: GhAnswers): {
  command: string[];
  calls: () => string[][];
  /** Only the variables that gh reads its host, its prompts and its sign-in from. */
  environments: () => Record<string, string>[];
  /** Only of the calls that were given one. */
  inputs: () => string[];
  issues: () => HeldIssue[];
  /** Changes the answers from now on, as where GitHub is no longer reached. */
  saying: (says: Record<string, GhAnswer>) => void;
} {
  const folder = temporaryFolder();
  const file = join(folder, "answers.json");
  writeFileSync(file, JSON.stringify(answers));
  const calls = join(folder, "calls.txt");
  interface Call {
    args: string[];
    input: string;
    environment: Record<string, string>;
  }
  const called = (): Call[] =>
    existsSync(calls)
      ? readFileSync(calls, "utf8")
          .trim()
          .split("\n")
          .map((call) => JSON.parse(call) as Call)
      : [];
  const held = (): GhAnswers => JSON.parse(readFileSync(file, "utf8")) as GhAnswers;
  return {
    command: [process.execPath, STAND_IN, folder],
    calls: () => called().map(({ args }) => args),
    environments: () => called().map(({ environment }) => environment),
    inputs: () => called().flatMap(({ input }) => (input === "" ? [] : [input])),
    issues: () => held().issues ?? [],
    saying(says) {
      const now = held();
      writeFileSync(file, JSON.stringify({ ...now, says: { ...now.says, ...says } }));
    },
  };
}
