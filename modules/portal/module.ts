// The module of the portal: a page in the browser that shows the projects of the home, and changes nothing.

import type { Module } from "../../base/module.ts";
import { writeLauncher } from "./launcher.ts";
import { open } from "./open.ts";

const module: Module = {
  name: "portal",
  title: "the projects in the browser",
  competences: [
    "A page with every project of the home and the home itself: how each stands, its last changes, and when that was read",
    "A server for that page, on this computer and for one browser alone, which only reads and ends by itself",
    "A file that opens the portal with a double click, with no session of Claude Code",
  ],
  without: "how the projects stand is read in a session alone",
  commands: [
    {
      name: "portal",
      usage: "portal [--launcher <folder>]",
      summary:
        "Open in the browser a page with every project of the home, and the home itself: how many known vulnerabilities, " +
        "alerts on the code, reviews due and open points each has, its last changes, and when that was read. It changes " +
        "nothing, and ends by itself an hour after the page was last loaded. With --launcher, it opens nothing, and writes " +
        "in that folder, which is in no repository, a file that opens the portal with a double click, with no session.",
      takes: { says: "nothing after it but --launcher <folder>", words: [0, 0], valued: ["--launcher"] },
      run({ options }, { root, log }) {
        const folder = options.get("--launcher");
        if (folder === undefined) open(root, log);
        else writeLauncher(folder, log);
      },
    },
  ],
};

export default module;
