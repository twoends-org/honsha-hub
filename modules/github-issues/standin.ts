// A stand-in for GitHub's command line, which the tests give the commands in gh's place: it answers as gh would, with
// no GitHub behind it, from the file `answers.json` of the folder that it is started with, and keeps there the words
// and the input of each call. The issues that the file lists it changes as gh's commands would.

import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { GhAnswer, GhAnswers } from "./gh-testing.ts";

const [folder = "", ...args] = process.argv.slice(2);
const file = join(folder, "answers.json");
const answers = JSON.parse(readFileSync(file, "utf8")) as GhAnswers;
const issues = answers.issues ?? [];
const labels = answers.labels ?? [];

/** The values that the call gives an option, one for each time that it names it. */
const given = (option: string): string[] => args.flatMap((arg, at) => (arg === option ? [args[at + 1] ?? ""] : []));

/** The path that the call asks GitHub's API for. */
const path = args.find((arg) => arg.startsWith("repos/")) ?? "";

/** What the call asks for, by the word that a test names its answer with. */
function kindOf(): string {
  if (args[0] !== "api") return args.slice(0, 2).join(" ");
  if (!path.includes("/issues")) return "repository";
  return path.includes("/issues?") ? "issues" : "issue";
}

const refused = (said: string): GhAnswer => ({ fail: `${said}\n` });

/** What gh answers of the issues that the test gave, which a call that writes changes as GitHub would. */
function ofIssues(kind: string, input: string): GhAnswer | undefined {
  if (kind === "repository") return { private: true };
  if (kind === "issues") {
    const state = /state=(\w+)/.exec(path)?.[1];
    return [issues.filter((each) => state === "all" || each.state === state)];
  }
  if (kind === "label create") {
    if (!labels.includes(args[2] ?? "")) labels.push(args[2] ?? "");
    return "";
  }
  // GitHub gives an issue no label that its repository does not hold.
  const unknown = [...given("--label"), ...given("--add-label")].find((label) => !labels.includes(label));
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
      repository_url: `https://api.github.com/repos/${given("--repo")[0]}`,
    });
    return `https://github.com/${given("--repo")[0]}/issues/${number}\n`;
  }
  const number = Number(kind === "issue" ? path.split("/").at(-1) : args[2]);
  const found = issues.find((each) => each.number === number);
  if (found === undefined) return refused("gh: Not Found (HTTP 404)");
  if (kind === "issue") return found;
  if (kind === "issue edit") {
    const changed = new Set([...given("--add-label"), ...given("--remove-label")]);
    const kept = (found.labels as { name: string }[]).filter(({ name }) => !changed.has(name));
    found.labels = [...kept, ...given("--add-label").map((name) => ({ name }))];
  } else if (kind === "issue close") {
    const reason = given("--reason")[0]?.replace(" ", "_");
    Object.assign(found, { state: "closed", state_reason: reason, closed_at: "2026-12-11T11:00:00Z" });
  } else {
    return undefined;
  }
  return "";
}

const kind = kindOf();
// gh reads its input for the text of a new issue alone.
const input = kind === "issue create" ? readFileSync(0, "utf8") : "";
// Of its environment it keeps what tells gh which GitHub to ask, whether to ask a person, and where its sign-in is.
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
process.stdout.write(typeof answer === "string" ? answer : JSON.stringify(answer));
