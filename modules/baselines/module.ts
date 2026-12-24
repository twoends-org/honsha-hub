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
      run(args, { root, log }) {
        if (args.length > 0) throw new Error(`\`baseline\` takes nothing after it but follow: "${args.join(" ")}"`);
        baseline(root, log);
      },
    },
    {
      name: "baseline follow",
      usage: "baseline follow <name> [baseline]",
      summary: "Have a project follow a baseline of the hub, a folder of baselines/, or none where none is given.",
      run(args, { root, log }) {
        const [name, followed, ...more] = args;
        if (name === undefined || more.length > 0) {
          throw new Error("baseline follow takes one name, and one baseline at most");
        }
        follow(root, name, followed, log);
      },
    },
  ],
};

export default module;
