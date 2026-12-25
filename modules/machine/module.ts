// The module of the machine: the files of Claude Code that every session of the machine works by.

import { homedir } from "node:os";
import type { Module } from "../../base/module.ts";
import { line } from "../../base/printing.ts";
import { BY_HAND, machineApply } from "./apply.ts";
import { claudeFolder, copiesIn, setUpLines, setUpStanding } from "./set-up.ts";

const module: Module = {
  name: "machine",
  title: "the set-up of a machine",
  competences: [
    "The copies of Claude Code's settings and instructions that a machine needs, the person's preferences among them",
    "What differs between a machine's files and the copies, with no secret of the machine's said",
    "How the copies reach a machine: by the person's hand alone, and only what is published",
  ],
  without: "a second machine is set up from memory, and nothing says where two differ",
  keeps: ["machine/claude/"],
  commands: [
    {
      name: "machine apply",
      usage: "machine apply",
      summary:
        "Write this machine's files of Claude Code as the hub keeps them in machine/claude/. The person runs it, in a " +
        "terminal of their own: it is refused inside a Claude Code session.",
      run(args, { root, log }) {
        if (args.length > 0) throw new Error(`\`machine apply\` takes nothing after it: "${args.join(" ")}"`);
        machineApply(root, claudeFolder(process.env, homedir()), process.env, log);
      },
    },
  ],
  machine(root) {
    const differs = setUpStanding(copiesIn(root), claudeFolder(process.env, homedir())).flatMap(setUpLines);
    if (differs.length === 0) return [];
    return [...differs, line("waiting", `the person brings them here, in a terminal of their own: ${BY_HAND}`)];
  },
};

export default module;
