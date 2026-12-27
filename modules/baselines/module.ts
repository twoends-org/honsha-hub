// The module of the baselines: the files that projects of one kind share.

import type { Module } from "../../base/module.ts";
import { apart, baseline, follow } from "./baseline.ts";

const module: Module = {
  name: "baselines",
  title: "the files that projects of one kind share",
  competences: [
    "The baselines: the files that the projects of one kind have alike, as those of a technology and its version",
    "Which baselines a project follows, and which of their files it lacks or holds with another text",
  ],
  without: "what like projects share drifts apart, and nothing says so",
  keeps: ["baselines/"],
  project: apart,
  commands: [
    {
      name: "baseline",
      usage: "baseline",
      summary: "Say of each project which files of its baselines its folder lacks, or holds with another text.",
      takes: { says: "nothing after it but follow", words: [0, 0] },
      run(_, { root, log }) {
        baseline(root, log);
      },
    },
    {
      name: "baseline follow",
      usage: "baseline follow <name> [baseline]…",
      summary:
        "Have a project follow the baselines of the home that are given, each a folder of baselines/, in the place of " +
        "those that it followed: name all that it is to follow, and none where it is to follow none.",
      takes: { says: "one name, and the baselines", words: [1, Infinity] },
      run({ words: [name = "", ...baselines] }, { root, log }) {
        follow(root, name, baselines, log);
      },
    },
  ],
};

export default module;
