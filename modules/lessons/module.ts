// The module of the lessons that hold for more projects than one. The plugin Honsha writes them and finds them: the
// home gives them a folder of the person's, under git, and has every project of the machine read it.

import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { isFolder, isLink, refuseLink } from "../../base/files.ts";
import type { Module } from "../../base/module.ts";
import { judged, RUN_MS, runPlugin } from "../../base/plugin.ts";
import { line } from "../../base/printing.ts";

const FOLDER = "lessons";

const module: Module = {
  name: "lessons",
  title: "the lessons that hold for more projects than one",
  competences: [
    "The folder of the lessons that every project of the machine reads, with its history under git",
    "That the plugin Honsha knows the folder on this machine",
    "Whether the folder is a symbolic link, which would take the lessons elsewhere",
  ],
  without: "what one project learnt is found in that project alone",
  keeps: [`${FOLDER}/`],
  begins(root) {
    // Every project's session would write its shared lessons where the link leads.
    refuseLink(root, FOLDER);
    const folder = join(root, FOLDER);
    const made = !isFolder(folder);
    // git keeps no empty folder: on another machine it may lack until its first lesson.
    if (made) mkdirSync(folder, { recursive: true });
    const lines = [line(made ? "created" : "kept", `${FOLDER}/`)];
    const shared = judged("lesson share .", runPlugin("lesson share .", folder, RUN_MS));
    return [
      ...lines,
      "why" in shared
        ? line("wrong", `no project reads ${FOLDER}/ yet: ${shared.why}. Run \`honsha lesson share .\` in it`)
        : line(
            "ok",
            `every project of this machine reads ${FOLDER}/: \`honsha lesson add shared <topic>\` writes there`,
          ),
    ];
  },
  // Honsha was told of the folder once: a commit of the home may have put a link in its place since.
  home: (root) =>
    isLink(join(root, FOLDER))
      ? [
          line(
            "wrong",
            `${FOLDER}/ in the home is a symbolic link, and a shared lesson that a project writes goes where it leads: ` +
              "the person looks at where that is, and puts a folder in its place",
          ),
        ]
      : [],
};

export default module;
