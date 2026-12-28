// `init`: how a folder becomes a person's home. It writes only what is missing, so it is run again to have another
// machine know where the home is, and to give a home what a new module needs.

import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { anythingAt, isFolder, isLink } from "../../base/files.ts";
import { holderOfGit, runGit } from "../../base/git.ts";
import {
  FORMAT,
  HUB_FILE,
  placeFile,
  placeOfHub,
  readSettings,
  type Settings,
  writePlace,
  writeSettings,
} from "../../base/hub.ts";
import type { Module } from "../../base/module.ts";
import { PLUGIN_ROOT } from "../../base/paths.ts";
import { line, type Log, shown, slashes } from "../../base/printing.ts";
import { samePath } from "../../base/projects.ts";
import { allModules, modulesOn, refuseNames } from "../../base/registry.ts";

/** The documents that a home opens with, which are the person's from then on. */
const DOCUMENTS = join(import.meta.dirname, "documents");

function begin(root: string, settings: Settings, modules: Module[], log: Log): void {
  for (const { begins } of modulesOn(settings, modules)) begins?.(root).forEach((each) => log(each));
}

function placeDocuments(root: string, log: Log): void {
  for (const name of readdirSync(DOCUMENTS).toSorted()) {
    const file = join(root, name);
    const there = anythingAt(file);
    if (!there) writeFileSync(file, readFileSync(join(DOCUMENTS, name), "utf8"));
    const link = isLink(file) ? ", a symbolic link: whether it leads to anything was not looked at" : "";
    log(line(there ? "kept" : "created", `${name}${link}`));
  }
}

/** `init` made them as files: a commit of the home may have put a link in the place of one since. */
export function linkedDocuments(root: string): string[] {
  return readdirSync(DOCUMENTS)
    .toSorted()
    .filter((name) => isLink(join(root, name)))
    .map((name) =>
      line(
        "wrong",
        `${name} in the home is a symbolic link, and a session that reads it reads what stands where it leads: the person ` +
          "looks at where that is, and puts a file in its place",
      ),
    );
}

function holds(folder: string, inner: string): boolean {
  const above = dirname(inner);
  return samePath(folder, inner) || (above !== inner && holds(folder, above));
}

/** Refuses a folder that cannot be a home, and makes it a repository of its own where it is none. */
function ownRepository(root: string, log: Log): void {
  const inside = relative(PLUGIN_ROOT, root);
  if (inside === "" || !(inside.startsWith("..") || resolve(inside) === inside)) {
    throw new Error("that folder is the plugin's own: a home is a folder of the person's, beside it");
  }
  // A repository there would have the person's keys and credentials among the files that a commit takes. The user's
  // home directory may be a link itself: the folders above the link hold it as much as those above where it leads.
  const user = homedir();
  if (holds(root, user) || (existsSync(user) && holds(root, realpathSync(user)))) {
    throw new Error(
      `${slashes(root)} is the user's home directory, or holds it, with all that the user keeps there: a home is a ` +
        "folder of its own, beside the projects",
    );
  }
  mkdirSync(root, { recursive: true });
  const top = runGit(root, ["rev-parse", "--show-toplevel"]);
  if (top.ok) {
    if (samePath(top.out, root)) return;
    throw new Error(`${slashes(root)} is inside the repository ${top.out}: a home is a repository of its own`);
  }
  if (top.status === null) throw new Error(`git did not say whether ${slashes(root)} is in a repository: ${top.said}`);
  // git found no repository, or could not use the one that is there, or could not work at all. Where a `.git` is there,
  // `git init` would complete it, and take its configuration, with the programs that it names, for the home's.
  const holder = holderOfGit(realpathSync(root));
  if (holder !== null) {
    throw new Error(
      `${slashes(holder)} holds a \`.git\`, and git cannot work there as things are: no home is made there or below until ` +
        `it can. git says: ${top.said}`,
    );
  }
  const made = runGit(root, ["init", "--quiet", "--initial-branch=main"]);
  if (!made.ok) throw new Error(`git made no repository of ${slashes(root)}: ${made.said}`);
  log(line("created", "a repository of git, on the branch main"));
}

export function init(from: string, folder: string, without: string[], log: Log): void {
  if (folder.trim() === "") throw new Error("init takes a folder, and what it was given is empty");
  const root = resolve(from, folder);
  const modules = allModules();
  refuseNames(without, modules, "--without");
  const known = placeOfHub();
  if (known !== null && !samePath(known, root) && anythingAt(join(known, HUB_FILE))) {
    throw new Error(
      `the home of this machine is ${slashes(known)}, and a machine has one. Where the person wants another in its ` +
        `place, they delete ${slashes(placeFile())}, and run this again: the folder of the first stays as it is`,
    );
  }
  const isHub = anythingAt(join(root, HUB_FILE));
  if (isHub && without.length > 0) {
    throw new Error(
      `--without is of a new home, and this one is there: its \`modulesOff\` in ${HUB_FILE} is changed there`,
    );
  }
  // Read before anything is written: a home in a form that this version does not know is left as it is.
  if (isHub) readSettings(root);
  ownRepository(root, log);
  if (isHub) log(line("kept", HUB_FILE));
  else {
    writeSettings(root, { format: FORMAT, modulesOff: without });
    log(line("created", HUB_FILE));
  }
  placeDocuments(root, log);
  writePlace(root);
  log(line("ok", `this machine's home is ${slashes(root)}`));
  begin(root, readSettings(root), modules, log);
  log("");
  log(
    "What was created in the home's folder is to be committed there. Its remote is a private repository: it names the",
  );
  log("person's projects. `honsha-hub projects add <folder>` takes in the first one.");
}

export function nameModules(log: Log): void {
  const all = allModules();
  const place = placeOfHub();
  const isThere = place !== null && isFolder(place);
  const on = isThere ? modulesOn(readSettings(place), all) : all;
  for (const module of all) {
    const { name, title, without, always, tracker } = module;
    log(line(on.includes(module) ? "on" : "off", `${name}: ${title}`));
    if (always === true) log(line("", "it is on in every home"));
    else log(line("", `without it ${without}`));
    if (tracker !== undefined) log(line("", `it keeps the things to do on ${tracker.label}`));
  }
  if (isThere) {
    const can = new Set(all.filter(({ always }) => always !== true).map(({ name }) => name));
    for (const name of readSettings(place).modulesOff.filter((each) => !can.has(each)))
      log(
        shown(
          line("wrong", `${HUB_FILE}: \`modulesOff\` names "${name}", which is no module that a home can turn off`),
          300,
        ),
      );
  }
  log("");
  log(
    isThere
      ? `\`modulesOff\` in ${HUB_FILE} names those that the home goes without, on the person's word.`
      : "No home is set up on this machine yet: `honsha-hub init <folder> --without <module>,<module>` leaves some out.",
  );
}
