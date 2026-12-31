// A stand-in for gh, GitHub's command line, in the tests. It answers from `answers.json` in the folder that it is
// started with, changes the issues there as gh's commands would, and keeps each call beside it.

import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { GhAnswer, GhAnswers } from "./gh-testing.ts";

const [folder = "", ...args] = process.argv.slice(2);
const file = join(folder, "answers.json");
const answers = JSON.parse(readFileSync(file, "utf8")) as GhAnswers;
const issues = answers.issues ?? [];
const labels = answers.labels ?? [];

/** GitHub holds one label for names that differ in capitals alone, by the name that it was made with. */
const known = (name: string): string | undefined =>
  [...labels, ...issues.flatMap((each) => (each.labels as { name: string }[]).map((label) => label.name))].find(
    (each) => each.toLowerCase() === name.toLowerCase(),
  );

const given = (option: string): string[] => args.flatMap((arg, at) => (arg === option ? [args[at + 1] ?? ""] : []));

const path = args.find((arg) => arg.startsWith("repos/")) ?? "";

function kindOf(): string {
  if (args[0] !== "api") return args.slice(0, 2).join(" ");
  if (!path.includes("/issues")) return "repository";
  return path.includes("/issues?") ? "issues" : "issue";
}

/** gh takes the quotes off a name in a list, and one of the two that stand for a quote in it. */
const unquoted = (name: string): string => /^"(.*)"$/s.exec(name)?.[1]?.replaceAll('""', '"') ?? name;

const refused = (said: string): GhAnswer => ({ fail: `${said}\n` });

function ofIssues(kind: string, input: string): GhAnswer | undefined {
  if (kind === "repository") return { visibility: "private", owner: { type: "User" } };
  if (kind === "issues") {
    const state = /state=(\w+)/.exec(path)?.[1];
    return [issues.filter((each) => state === "all" || each.state === state)];
  }
  if (kind === "label create") {
    const name = args[2] ?? "";
    if (!labels.includes(name)) labels.push(known(name) ?? name);
    return "";
  }
  // GitHub gives an issue no label that its repository does not hold.
  const unknown = [...given("--label"), ...given("--add-label")].find(
    (label) => !labels.some((each) => each === known(label)),
  );
  if (unknown !== undefined) return refused(`could not add label: '${unknown}' not found`);
  if (kind === "issue create") {
    const number = Math.max(0, ...issues.map((each) => Number(each.number))) + 1;
    const named = given("--label").map((name) => ({ name }));
    issues.push({
      number,
      title: given("--title")[0],
      body: input,
      labels: named,
      state: "open",
      state_reason: null,
      closed_at: null,
      user: { login: "someone" },
      repository_url: `https://api.github.com/repos/${given("--repo")[0]}`,
    });
    return `https://github.com/${given("--repo")[0]}/issues/${number}\n`;
  }
  const number = Number(kind === "issue" ? path.split("/").at(-1) : args[2]);
  const found = issues.find((each) => each.number === number);
  if (found === undefined) return refused("gh: Not Found (HTTP 404)");
  if (kind === "issue") return found;
  if (kind === "issue edit") {
    const add = given("--add-label").map((name) => known(name) ?? name);
    const changed = new Set([...add, ...given("--remove-label").map(unquoted)]);
    const kept = (found.labels as { name: string }[]).filter(({ name }) => !changed.has(name));
    found.labels = [...kept, ...add.map((name) => ({ name }))];
    const [title = found.title] = given("--title");
    Object.assign(found, { title, body: args.includes("--body-file") ? input : found.body });
  } else if (kind === "issue close") {
    const reason = given("--reason")[0]?.replace(" ", "_");
    Object.assign(found, { state: "closed", state_reason: reason, closed_at: "2026-12-11T11:00:00Z" });
  } else if (kind === "issue reopen") {
    Object.assign(found, { state: "open", state_reason: "reopened", closed_at: null });
  } else {
    return undefined;
  }
  return "";
}

const kind = kindOf();
// gh reads its input for the text of an issue alone.
const input = args.includes("--body-file") ? readFileSync(0, "utf8") : "";
const { GH_HOST, GH_PROMPT_DISABLED, GH_CONFIG_DIR } = process.env;
const environment = { GH_HOST, GH_PROMPT_DISABLED, GH_CONFIG_DIR };
appendFileSync(join(folder, "calls.txt"), `${JSON.stringify({ args, input, environment })}\n`);

let answer = answers.says?.[kind];
if (answer === undefined && answers.issues !== undefined) {
  answer = ofIssues(kind, input);
  writeFileSync(file, JSON.stringify({ ...answers, issues, labels }));
}
if (answer === undefined) {
  process.stderr.write("the test gave gh no answer for this call\n");
  process.exit(9);
}
if (typeof answer === "object" && "fail" in answer) {
  process.stderr.write(String(answer.fail));
  process.exit("status" in answer ? Number(answer.status) : 1);
}
if (kind === "issues" && Array.isArray(answer)) {
  for (const page of answer) process.stdout.write(`${JSON.stringify(page)}\n`);
} else {
  process.stdout.write(typeof answer === "string" ? answer : JSON.stringify(answer));
}
