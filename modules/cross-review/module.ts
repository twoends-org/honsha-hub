// The module of the review across the projects: what comes back from one to the other, and what is out of date or due in
// any. The review of one project's upkeep is the plugin Honsha's, and is made in that project.

import type { Module } from "../../base/module.ts";
import { crossReview } from "./cross-review.ts";
import { due, newVulnerabilities } from "./due.ts";

const module: Module = {
  name: "cross-review",
  title: "the review across all the projects",
  competences: [
    "What `honsha upkeep` finds in each project, side by side",
    "The topics on which more projects than one learnt a lesson",
    "The one proposal of a review: what to correct, what to take away, what to turn from text into a script",
    "The whole list of what is out of date or due, in every project and on the machine, for a schedule of the person's",
    "How long the checks, the reviews and the publications of each project took, in the last week and before it",
  ],
  without:
    "what comes back in several projects is seen by nobody, and what is out of date is seen one project at a time",
  runs: [
    { words: "/honsha-hub:due vulnerabilities", what: "what is new and grave, each day" },
    { words: "/honsha-hub:due", what: "all that is out of date or due, each Monday" },
  ],
  commands: [
    {
      name: "cross-review",
      usage: "cross-review [project]",
      summary:
        "Count what `honsha upkeep` finds in each project, and show the topics on which more projects than one hold " +
        "lessons; with a project's name, show every line of it that is not ok. It changes nothing.",
      takes: { says: "one project at most", words: [0, 1] },
      run({ words: [project] }, { root, log }) {
        crossReview(root, project, log);
      },
    },
    {
      name: "due",
      usage: "due [--vulnerabilities]",
      summary:
        "List all that is out of date or due, in each project, in the home and on the machine: the dependencies that can " +
        "be updated, the known vulnerabilities, the assessments and the reviews, what is left over, the tools and the " +
        "set-up; and how long the checks, the reviews and the publications took. With --vulnerabilities, only the " +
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
