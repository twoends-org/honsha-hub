// The module that keeps the things to do as issues on GitHub.

import type { Module } from "../../base/module.ts";
import { repositoryOf } from "./gh.ts";
import { githubIssues } from "./github-issues.ts";

const module: Module = {
  name: "github-issues",
  title: "the things to do as issues on GitHub",
  competences: [
    "How a thing to do is an issue: its labels, the reason of its close, the day of it",
    "What is asked of GitHub, through gh alone, and what of its answers is refused",
  ],
  without: "the things to do need another module that keeps them, where the home's repository is on GitHub",
  tracker: {
    label: "GitHub",
    byHand: "the label `project:<name>`",
    holds: (address) => repositoryOf(address) !== null,
    at: githubIssues,
  },
};

export default module;
