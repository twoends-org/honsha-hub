// The module of the projects: which ones the hub manages, and how each stands.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Module } from "../../base/module.ts";
import { line } from "../../base/printing.ts";
import { FOLDERS_FILE, PROJECTS_FILE, writeLists } from "../../base/projects.ts";
import { projects, projectsAdd, projectsRemove } from "./list.ts";
import { status } from "./status.ts";

/** Has git ignore what is this machine's alone, by a line of the hub's `.gitignore`. */
function ignoreFolders(root: string): string {
  const file = join(root, ".gitignore");
  const text = existsSync(file) ? readFileSync(file, "utf8") : "";
  const wanted = `/${FOLDERS_FILE}`;
  if (text.split(/\r?\n/).includes(wanted)) return line("kept", ".gitignore");
  writeFileSync(file, `${text}${text === "" || text.endsWith("\n") ? "" : "\n"}${wanted}\n`);
  return line(text === "" ? "created" : "changed", `.gitignore, which leaves out ${FOLDERS_FILE}`);
}

const module: Module = {
  name: "projects",
  title: "which projects the hub manages, and how each stands",
  competences: [
    "The list of the projects, alike on every machine, and the folder of each on this one",
    "The folders beside the projects, which are looked at with them and take nothing to do",
    "What `honsha doctor` finds in each, and what it and the hub's modules find on the machine",
    "Which of a project's lines is worst, and what is shown of it",
  ],
  without: "the hub knows no project",
  always: true,
  keeps: [PROJECTS_FILE, FOLDERS_FILE, ".gitignore"],
  begins(root) {
    const ignored = ignoreFolders(root);
    if (existsSync(join(root, PROJECTS_FILE))) return [ignored, line("kept", PROJECTS_FILE)];
    writeLists(root, { projects: [], beside: [] });
    return [ignored, line("created", PROJECTS_FILE)];
  },
  commands: [
    {
      name: "projects",
      usage: "projects",
      summary: "Name the projects that the hub manages and what stands beside them, each with its folder.",
      run(args, { root, log }) {
        if (args.length > 0)
          throw new Error(`\`projects\` takes nothing after it but add or remove: "${args.join(" ")}"`);
        projects(root, log);
      },
    },
    {
      name: "projects add",
      usage: "projects add <folder> [name] [--beside]",
      summary:
        "Have the hub manage the project of a folder, under the folder's name or the one given; with --beside, look at " +
        "a folder that is no project, as one that holds a tool of the projects: it takes nothing to do. Of a project " +
        "that the hub knows, and whose folder this machine was not told or lacks: say where it is here.",
      run(args, { root, log }) {
        const beside = args.includes("--beside");
        const [folder, name, ...more] = args.filter((each) => each !== "--beside");
        if (folder === undefined || more.length > 0 || [folder, name].some((each) => each?.startsWith("--") === true)) {
          throw new Error("projects add takes one folder, one name at most, and --beside");
        }
        projectsAdd(root, process.cwd(), { folder, name, beside }, log);
      },
    },
    {
      name: "projects remove",
      usage: "projects remove <name>",
      summary: "Have the hub look at a project no longer. The project's folder is left as it is.",
      run(args, { root, log }) {
        const [name, ...more] = args;
        if (name === undefined || more.length > 0) throw new Error("projects remove takes one name");
        projectsRemove(root, name, log);
      },
    },
    {
      name: "status",
      usage: "status",
      summary: "Say what the plugin's `honsha doctor` finds in each project, and show what is not ok.",
      run(args, { root, log }) {
        if (args.length > 0) throw new Error(`\`status\` takes nothing after it: "${args.join(" ")}"`);
        status(root, log);
      },
    },
  ],
};

export default module;
