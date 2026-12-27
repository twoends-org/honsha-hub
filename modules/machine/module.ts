// The module of the machine: the files of Claude Code that every session of the machine works by, and what else it needs.

import { homedir } from "node:os";
import type { Module } from "../../base/module.ts";
import { line } from "../../base/printing.ts";
import { claudeFolder, terminalFor } from "../../base/paths.ts";
import { BY_HAND, machineApply } from "./apply.ts";
import { NEEDS_FILE, needsLines } from "./needs.ts";
import { copiesIn, setUpLines, setUpStanding, unreadCopies } from "./set-up.ts";

const module: Module = {
  name: "machine",
  title: "the set-up of a machine",
  competences: [
    "The copies of Claude Code's settings and instructions that a machine needs, the person's preferences among them",
    "What differs between a machine's files and the copies, with no secret of the machine's said",
    "How the copies reach a machine: by the person's hand alone, and only what is published",
    "The programs, whom git signs commits as and the accounts of gh that a machine needs, by the home's list",
  ],
  without: "a second machine is set up from memory, and nothing says where two differ",
  keeps: ["machine/claude/", NEEDS_FILE],
  commands: [
    {
      name: "machine apply",
      usage: "machine apply",
      summary:
        "Write this machine's files of Claude Code as the home keeps them in machine/claude/. The person runs it, in a " +
        "terminal of their own: it is refused inside a Claude Code session.",
      run(_, { root, log }) {
        machineApply(root, claudeFolder(process.env, homedir()), process.env, log);
      },
    },
  ],
  machine(root) {
    const needs = needsLines(root);
    const unread = unreadCopies(root);
    if (unread !== null) return [...needs, line("wrong", unread)];
    const differs = setUpStanding(copiesIn(root), claudeFolder(process.env, homedir())).flatMap(setUpLines);
    if (differs.length === 0) return needs;
    return [...needs, ...differs, line("waiting", `the person brings them here, in ${terminalFor()}: ${BY_HAND}`)];
  },
};

export default module;
