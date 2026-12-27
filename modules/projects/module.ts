// The module of the projects: which ones the home manages, and how each stands.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { refuseLink } from "../../base/files.ts";
import type { Module } from "../../base/module.ts";
import { line } from "../../base/printing.ts";
import { FOLDERS_FILE, PROJECTS_FILE, writeLists } from "../../base/projects.ts";
import { projects, projectsAdd, projectsRemove } from "./list.ts";
import { status } from "./status.ts";

/** The folders of the projects are this machine's alone: git leaves them out. */
function ignoreFolders(root: string): string {
  // Refused also where the line is behind it: git reads no `.gitignore` through a link.
  refuseLink(root, ".gitignore");
  const file = join(root, ".gitignore");
  const text = existsSync(file) ? readFileSync(file, "utf8") : "";
  const wanted = `/${FOLDERS_FILE}`;
  if (text.split(/\r?\n/).includes(wanted)) return line("kept", ".gitignore");
  writeFileSync(file, `${text}${text === "" || text.endsWith("\n") ? "" : "\n"}${wanted}\n`);
  return line(text === "" ? "created" : "changed", `.gitignore, which leaves out ${FOLDERS_FILE}`);
}

const module: Module = {
  name: "projects",
  title: "which projects the home manages, and how each stands",
  competences: [
    "The list of the projects, alike on every machine, and the folder of each on this one",
    "The folders beside the projects, which are looked at with them and take nothing to do",
    "What `honsha doctor` and the home's modules find in each, in the home and on the machine",
    "Which of a project's lines is worst, and what is shown of it",
  ],
  without: "the home knows no project",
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
      summary: "Name the projects that the home manages and what stands beside them, each with its folder.",
      takes: { says: "nothing after it but add or remove", words: [0, 0] },
      run(_, { root, log }) {
        projects(root, log);
      },
    },
    {
      name: "projects add",
      usage: "projects add <folder> [name] [--beside]",
      summary:
        "Have the home manage the project of a folder, under the folder's name or the one given; with --beside, look at " +
        "a folder that is no project, as one that holds a tool of the projects: it takes nothing to do. Of a project " +
        "that the home knows, and whose folder this machine was not told or lacks: say where it is here.",
      takes: { says: "one folder, one name at most, and --beside", words: [1, 2], flags: ["--beside"] },
      run({ words: [folder = "", name], options }, { root, log }) {
        projectsAdd(root, process.cwd(), { folder, name, beside: options.has("--beside") }, log);
      },
    },
    {
      name: "projects remove",
      usage: "projects remove <name>",
      summary: "Have the home look at a project no longer. The project's folder is left as it is.",
      takes: { says: "one name", words: [1, 1] },
      run({ words: [name = ""] }, { root, log }) {
        projectsRemove(root, name, log);
      },
    },
    {
      name: "status",
      usage: "status",
      summary:
        "Say what the plugin's `honsha doctor` and the home's modules find in each project, in the home and on the " +
        "machine, and show what is not ok.",
      run(_, { root, log }) {
        status(root, log);
      },
    },
  ],
};

export default module;
