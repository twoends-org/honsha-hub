// The module that keeps the things to do as issues on GitHub.

import type { Module } from "../../base/module.ts";
import { repositoryOf } from "./gh.ts";
import { githubIssues } from "./github-issues.ts";

const module: Module = {
  name: "github-issues",
  title: "the things to do as issues, for a home that is on GitHub",
  competences: [
    "How a thing to do is an issue: its labels, the reason of its close, the day of it",
    "What is asked of GitHub, through gh alone, and what of its answers is refused",
  ],
  without: "a home on GitHub has nowhere to write its things to do; one on another host needs none of it",
  tracker: {
    label: "GitHub",
    byHand: "the label `project:<name>`",
    holds: (address) => repositoryOf(address) !== null,
    at: githubIssues,
  },
};

export default module;
