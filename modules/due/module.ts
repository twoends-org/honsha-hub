// The module of what is due, in every project, in the home and on the machine, and of the updates that can wait: a list
// for a schedule of the person's, and a page that holds it.

import type { Module } from "../../base/module.ts";
import { due, newVulnerabilities } from "./due.ts";

const module: Module = {
  name: "due",
  title: "what is out of date or due",
  competences: [
    "The whole list of what is due, in every project and on the machine, for a schedule of the person's",
    "A page of that list, on the machine alone: a row for each project, which opens on all that was found there",
    "The updates, for information, which wait for the next periodic review where nothing that is due asks for them",
    "The tools of the machine whose newer version has been out for more than 30 days, which are due",
    "The new and grave vulnerabilities, and the grave alerts of the host's scan of the code, each named once",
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
        "List all that is due, in each project, in the home and on the machine: the known vulnerabilities, the open " +
        "alerts of the host's scan of the code, the assessments and the reviews, what is left over, the set-up, and the " +
        "tools whose newer version has been out for more than 30 days; and after it, for information, the dependencies " +
        "and the other tools that can be updated, which wait for the next periodic review where nothing that is due " +
        "asks for them, and how long the checks, the reviews and the publications took. It ends with how many there are " +
        "of each and where, and writes the whole list on a page of the user's home directory, which it names, and which " +
        "takes the place of the last one. With --vulnerabilities, it writes no page, and names only " +
        "the malicious packages, and the vulnerabilities and the alerts on the code of severity high, critical or not " +
        "known, that it did not name before, and what could not be known of them: each time, but once, until that " +
        "changes, where the host answers that somebody has to change something first, as to turn its warnings or its " +
        "scan of the code on, or where `honsha` does not know that host. That the scan of the code is not on in a " +
        "private repository neither says: the whole list has `none` under its alerts, and its page says that nothing " +
        "looks at the code. It changes no file of a project, and gives no judgement.",
      takes: { says: "nothing after it but --vulnerabilities", words: [0, 0], flags: ["--vulnerabilities"] },
      waited:
        "the end of a command in the background begins another turn, and the skill `due` takes away the tools that write, " +
        "start or send something for the turn that it is called in alone. The wait to give it is ten minutes",
      run({ options }, { root, log }) {
        if (options.has("--vulnerabilities")) newVulnerabilities(root, log);
        else due(root, log);
      },
    },
  ],
};

export default module;
