// What the tests that every tracker passes try this one with.

import type { Given, TrackerExamples } from "../../base/tracker-testing.ts";
import { anIssue, ghThat, type HeldIssue } from "./gh-testing.ts";

/** Things to do as the issues that GitHub's API answers of them. */
const held = (given: Given[]): HeldIssue[] =>
  given.map(({ number, title, text = "", project, priority = "normal", started, closed }) =>
    anIssue(
      number,
      title,
      [
        ...(project === undefined || project === null ? [] : [`project:${project}`]),
        ...(priority === "normal" ? [] : [`priority:${priority}`]),
        ...(started === true ? ["started"] : []),
      ],
      {
        body: text,
        ...(closed === undefined || closed === null
          ? {}
          : {
              state: "closed",
              state_reason: closed.done ? "completed" : "not_planned",
              closed_at: `${closed.day}T23:30:00Z`,
            }),
      },
    ),
  );

export const EXAMPLES: TrackerExamples = {
  addresses: [
    "https://github.com/an-owner/a-hub.git",
    "https://someone@github.com/an-owner/a-hub",
    "git@github.com:an-owner/a-hub.git",
    "ssh://git@github.com/an-owner/a-hub.git",
  ],
  others: [
    "https://github.com.example.invalid/an-owner/a-hub.git",
    "https://example.invalid/github.com/a-hub.git",
    "https://github.com/an-owner",
    "/srv/git/a-hub.git",
  ],
  standIn: (given, taken) =>
    ghThat({ issues: [...held(given), anIssue(taken, "feat: a change", [], { pull_request: {} })] }).command,
  inPublic: (given) => ghThat({ issues: held(given), says: { repository: { private: false } } }).command,
};
