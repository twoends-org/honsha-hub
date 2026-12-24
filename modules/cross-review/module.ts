// The module of the review across the projects: what comes back from one to the other. The review of one project's upkeep
// is the plugin Honsha's, and is made in that project.

import type { Module } from "../../base/module.ts";
import { crossReview } from "./cross-review.ts";

const module: Module = {
  name: "cross-review",
  title: "the review across all the projects",
  competences: [
    "What `honsha upkeep` finds in each project, side by side",
    "The topics on which more projects than one learnt a lesson",
    "The one proposal of a review: what to correct, what to take away, what to turn from text into a script",
  ],
  without: "what comes back in several projects is seen by nobody",
  commands: [
    {
      name: "cross-review",
      usage: "cross-review [project]",
      summary:
        "Count what `honsha upkeep` finds in each project, and show the topics on which more projects than one hold " +
        "lessons; with a project's name, show every line of it that is not ok. It changes nothing.",
      run(args, { root, log }) {
        const [project, ...more] = args;
        if (more.length > 0) throw new Error(`\`cross-review\` takes one project at most: "${args.join(" ")}"`);
        crossReview(root, project, log);
      },
    },
  ],
};

export default module;
