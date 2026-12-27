// The module of what is due, in every project, in the home and on the machine, and of the updates that can wait: a list
// for a schedule of the person's to read out.

import type { Module } from "../../base/module.ts";
import { due, newVulnerabilities } from "./due.ts";

const module: Module = {
  name: "due",
  title: "what is out of date or due",
  competences: [
    "The whole list of what is due, in every project and on the machine, for a schedule of the person's",
    "The updates, for information, which wait for the next periodic review where nothing that is due asks for them",
    "The new and grave vulnerabilities, each named once",
    "How long the checks, the reviews and the publications of each project took, in the last week and before it",
  ],
  without: "what is out of date is seen one project at a time",
  runs: [
    { words: "/honsha-hub:due vulnerabilities", what: "what is new and grave, each day" },
    { words: "/honsha-hub:due", what: "all that is due, and the updates that can wait, each Monday" },
  ],
  commands: [
    {
      name: "due",
      usage: "due [--vulnerabilities]",
      summary:
        "List all that is due, in each project, in the home and on the machine: the known vulnerabilities, the " +
        "assessments and the reviews, what is left over and the set-up; and after it, for information, the dependencies " +
        "and the tools that can be updated, which wait for the next periodic review where nothing that is due asks for " +
        "them, and how long the checks, the reviews and the publications took. With --vulnerabilities, only the " +
        "malicious packages and the vulnerabilities of severity high, critical or not known that it did not name " +
        "before, and what could not be known of them: that the host's warnings are off, once. It " +
        "changes no file of a project, and gives no judgement.",
      takes: { says: "nothing after it but --vulnerabilities", words: [0, 0], flags: ["--vulnerabilities"] },
      run({ options }, { root, log }) {
        if (options.has("--vulnerabilities")) newVulnerabilities(root, log);
        else due(root, log);
      },
    },
  ],
};

export default module;
