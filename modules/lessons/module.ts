// The module of the lessons that hold for more projects than one. The plugin Honsha writes them and finds them: the
// home gives them a folder of the person's, under git, and has every project of the machine read it.

import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { isFolder } from "../../base/files.ts";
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
  ],
  without: "what one project learnt is found in that project alone",
  keeps: [`${FOLDER}/`],
  begins(root) {
    const folder = join(root, FOLDER);
    const made = !isFolder(folder);
    // git keeps no empty folder: on another machine it may lack until its first lesson.
    if (made) mkdirSync(folder, { recursive: true });
    const lines = [line(made ? "created" : "kept", `${FOLDER}/`)];
    const shared = judged("lesson share .", runPlugin("lesson share .", folder, RUN_MS));
    return [
      ...lines,
      "says" in shared
        ? line("wrong", `no project reads ${FOLDER}/ yet: ${shared.says}. Run \`honsha lesson share .\` in it`)
        : line(
            "ok",
            `every project of this machine reads ${FOLDER}/: \`honsha lesson add shared <topic>\` writes there`,
          ),
    ];
  },
};

export default module;
