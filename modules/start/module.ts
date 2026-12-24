// The module of the hub itself: how a folder becomes one, which modules are on in it, and how its files follow the
// plugin.

import { parseArgs } from "node:util";
import type { Module } from "../../base/module.ts";
import { init, nameModules, upgrade } from "./init.ts";

const module: Module = {
  name: "start",
  title: "how a person's hub is made, and follows the plugin",
  competences: [
    "The hub's folder: its settings, its first files, and where each machine finds it",
    "The modules, which of them are on, and what a hub goes without where one is off",
    "The form of the hub's files, and the steps that bring them from one to the next",
  ],
  without: "there is no hub",
  always: true,
  keeps: ["honsha-hub.json", ".gitattributes", "CLAUDE.md", "README.md", "honsha.json"],
  commands: [
    {
      name: "init",
      usage: "init <folder> [--without <module>,<module>]",
      summary:
        "Make a folder the person's hub, a repository of its own, or have this machine know the one that is there. It " +
        "writes only what is missing, and is safe to run again. With --without, on the person's word: the modules that " +
        "a new hub leaves out.",
      run(args, { log }) {
        const { values, positionals } = parseArgs({
          args,
          options: { without: { type: "string" } },
          allowPositionals: true,
        });
        const [folder, ...more] = positionals;
        if (folder === undefined || more.length > 0) throw new Error("init takes one folder");
        const without = (values.without ?? "").split(",").map((name) => name.trim());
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
      summary: "Name the modules, what each is for, what a hub goes without where one is off, and which are.",
      run(args, { log }) {
        if (args.length > 0) throw new Error(`\`modules\` takes nothing after it: "${args.join(" ")}"`);
        nameModules(log);
      },
    },
    {
      name: "upgrade",
      usage: "upgrade",
      summary:
        "Bring the hub's files to the form that this version of honsha-hub writes, after an update that changed it, " +
        "with the documents that the hub lacks then, and make what a module needs and the hub lacks. It leaves the commit to whoever runs it.",
      run(args, { log }) {
        if (args.length > 0) throw new Error(`\`upgrade\` takes nothing after it: "${args.join(" ")}"`);
        upgrade(log);
      },
    },
  ],
};

export default module;
