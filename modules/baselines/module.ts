// The module of the baselines: the configurations that the projects of one technology share.

import type { Module } from "../../base/module.ts";
import { baseline, follow } from "./baseline.ts";

const module: Module = {
  name: "baselines",
  title: "the configurations that the projects of one technology share",
  competences: [
    "The baselines: the files that the projects of one technology and version have alike",
    "Which baseline a project follows, and which of its files the project lacks or holds with another text",
  ],
  without: "the configurations of like projects drift apart, and nothing says so",
  keeps: ["baselines/"],
  commands: [
    {
      name: "baseline",
      usage: "baseline",
      summary: "Say of each project which files of its baseline its folder lacks, or holds with another text.",
      takes: { says: "nothing after it but follow", words: [0, 0] },
      run(_, { root, log }) {
        baseline(root, log);
      },
    },
    {
      name: "baseline follow",
      usage: "baseline follow <name> [baseline]",
      summary: "Have a project follow a baseline of the home, a folder of baselines/, or none where none is given.",
      takes: { says: "one name, and one baseline at most", words: [1, 2] },
      run({ words: [name = "", followed] }, { root, log }) {
        follow(root, name, followed, log);
      },
    },
  ],
};

export default module;
