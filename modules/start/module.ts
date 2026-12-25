// The module of the home itself: how a folder becomes one, which modules are on in it, and how its files follow the
// plugin.

import type { Module } from "../../base/module.ts";
import { init, nameModules, upgrade } from "./init.ts";

const module: Module = {
  name: "start",
  title: "how a person's home is made, and follows the plugin",
  competences: [
    "The home's folder: its settings, its first files, and where each machine finds it",
    "The modules, which of them are on, and what a home goes without where one is off",
    "The form of the home's files, and the steps that bring them from one to the next",
  ],
  without: "there is no home",
  always: true,
  keeps: ["honsha-hub.json", ".gitattributes", "CLAUDE.md", "README.md", "honsha.json"],
  commands: [
    {
      name: "init",
      usage: "init <folder> [--without <module>,<module>]",
      summary:
        "Make a folder the person's home, a repository of its own, or have this machine know the one that is there. It " +
        "writes only what is missing, and is safe to run again. With --without, on the person's word: the modules that " +
        "a new home leaves out.",
      takes: { says: "one folder", words: [1, 1], repeated: ["--without"] },
      run({ words: [folder = ""], options }, { log }) {
        const without = (options.get("--without") ?? "").split(",").map((name) => name.trim());
        init(
          process.cwd(),
          folder,
          without.filter((name) => name !== ""),
          log,
        );
      },
    },
    {
      name: "modules",
      usage: "modules",
      summary: "Name the modules, what each is for, what a home goes without where one is off, and which are.",
      run(_, { log }) {
        nameModules(log);
      },
    },
    {
      name: "upgrade",
      usage: "upgrade",
      summary:
        "Bring the home's files to the form that this version of honsha-hub writes, after an update that changed it, " +
        "with the documents that the home lacks then, and make what a module needs and the home lacks. It leaves the commit to whoever runs it.",
      run(_, { log }) {
        upgrade(log);
      },
    },
  ],
};

export default module;
