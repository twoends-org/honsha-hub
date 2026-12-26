// The module of the scheduled runs: which of those that the other modules offer no scheduled task of this machine names.
// It makes no task: a session does, with the app's own tool, once the person said yes.

import { homedir } from "node:os";
import { readSettings } from "../../base/hub.ts";
import type { Module } from "../../base/module.ts";
import { claudeFolder } from "../../base/paths.ts";
import { runsOffered } from "../../base/registry.ts";
import { missingRuns, tasksIn } from "./runs.ts";

const module: Module = {
  name: "schedule",
  title: "the scheduled runs that a person may want",
  competences: ["Which of the runs that the modules offer no scheduled task of a machine names, and how one is had"],
  without: "nothing says that a machine lacks the scheduled runs, and those that are there go on",
  lacks: (root) => missingRuns(runsOffered(readSettings(root)), () => tasksIn(claudeFolder(process.env, homedir()))),
};

export default module;
