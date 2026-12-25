// What the tests of the module share: the program that stands in for gh.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { temporaryFolder } from "../../base/testing.ts";

/**
 * What a stand-in for gh prints for a call: a text as it is, or a value as JSON. A value `{ fail, status }` is a
 * failure instead: the stand-in says `fail` as gh says its own words, and ends with `status`, or with 1.
 */
export type GhAnswer = string | object;

/** An issue as the stand-in for gh holds it: what GitHub's API answers of one, as far as a test gives it. */
export type HeldIssue = Record<string, unknown>;

/** What a stand-in for gh answers. */
export interface GhAnswers {
  /**
   * The issues that the repository holds, a pull request among them where a test gives one: the stand-in answers from
   * them, and a call that opens, labels or closes one changes them.
   */
  issues?: HeldIssue[];
  /** The labels that the repository holds: an issue is given no other. `gh label create` adds one. */
  labels?: string[];
  /**
   * What the stand-in answers to a call of one kind, in the place of what it would: `issues` for the list, `issue`
   * for one, `repository` for the repository itself, which is private where nothing else is said, and gh's own two words for a call that writes, as `issue close`.
   */
  says?: Record<string, GhAnswer>;
}

/**
 * An open issue as GitHub's API answers one, with the labels named, and what `more` holds in the place of its own. It
 * is of the repository `an-owner/a-hub`, which is the home's in every test.
 */
export function anIssue(number: number, title: string, labels: string[] = [], more: HeldIssue = {}): HeldIssue {
  return {
    number,
    title,
    body: "Depends on: none\n",
    labels: labels.map((name) => ({ name })),
    state: "open",
    state_reason: null,
    closed_at: null,
    repository_url: "https://api.github.com/repos/an-owner/a-hub",
    ...more,
  };
}

/** The program that stands in for gh. */
const STAND_IN = fileURLToPath(new URL("./standin.ts", import.meta.url));

/**
 * A program that answers as gh would, with no GitHub behind it, and keeps the words and the input of each call: what
 * a command is given in gh's place. A call that the test gave no answer for fails, as gh does where it cannot answer.
 */
export function ghThat(answers: GhAnswers): {
  command: string[];
  /** The words of each call, in their order. */
  calls: () => string[][];
  /** What each call was given, of its environment, of the variables that gh reads its host, its prompts and its sign-in from. */
  environments: () => Record<string, string>[];
  /** What the calls were given on their input, of those that were given anything. */
  inputs: () => string[];
  /** The issues as the stand-in holds them now. */
  issues: () => HeldIssue[];
  /** Has the stand-in answer the kinds of call named as given from now on, as where GitHub is reached no longer. */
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
