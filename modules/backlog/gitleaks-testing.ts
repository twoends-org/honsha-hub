// What the tests of the backlog share: the program that stands in for gitleaks.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { temporaryFolder } from "../../base/testing.ts";

/** What a stand-in for gitleaks does with the text on its input, in the place of reading it. */
const GITLEAKS_STAND_IN = `
import { appendFileSync, readdirSync, readFileSync } from "node:fs";
const [calls, secret, ends, ...args] = process.argv.slice(2);
if (ends === "never") setInterval(() => {}, 1000);
else {
  const input = readFileSync(0, "utf8");
  // Where it runs, what that folder holds and which variables of gitleaks's own reach it: each could change how the
  // real one reads.
  const folder = process.cwd();
  const variables = Object.keys(process.env).filter((name) => name.toUpperCase().startsWith("GITLEAKS_"));
  appendFileSync(calls, JSON.stringify({ args, input, folder, holds: readdirSync(folder), variables }) + "\\n");
  const found = secret !== "" && input.includes(secret);
  // As gitleaks does, it says what it found, with the secret where it was not told to hide it.
  if (found) console.error("leaks found: 1, " + secret);
  process.exitCode = ends === "" ? (found ? Number(args[args.indexOf("--exit-code") + 1]) : 0) : Number(ends);
}
`;

/** Where a stand-in for gitleaks ran: the folder, the names that it held, and the names of gitleaks's own variables. */
interface GitleaksRun {
  folder: string;
  holds: string[];
  variables: string[];
}

/**
 * A program that stands in for gitleaks, with no rule of its own, and keeps the words and the input of each call: what
 * a command is given in gitleaks's place. It finds a secret wherever its input holds the text `secret`, and ends then
 * with the status that its words tell it to end with; with `ends`, it ends with that status whatever it reads, or
 * never.
 */
export function gitleaksThat({ secret = "", ends = "" }: { secret?: string; ends?: number | "never" | "" } = {}): {
  command: string[];
  /** The words and the input of each call, in their order. */
  reads: () => { args: string[]; input: string }[];
  /** Where each call ran, in their order. */
  runs: () => GitleaksRun[];
} {
  const folder = temporaryFolder();
  const script = join(folder, "gitleaks.mjs");
  writeFileSync(script, GITLEAKS_STAND_IN);
  const calls = join(folder, "calls.txt");
  const kept = (): ({ args: string[]; input: string } & GitleaksRun)[] =>
    existsSync(calls)
      ? readFileSync(calls, "utf8")
          .trim()
          .split("\n")
          .map((call) => JSON.parse(call) as { args: string[]; input: string } & GitleaksRun)
      : [];
  return {
    command: [process.execPath, script, calls, secret, String(ends)],
    reads: () => kept().map(({ args, input }) => ({ args, input })),
    runs: () => kept().map(({ folder: where, holds, variables }) => ({ folder: where, holds, variables })),
  };
}
