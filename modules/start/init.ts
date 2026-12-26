// `init` and `upgrade`: how a folder becomes a person's home, and how its files follow the plugin when it changes the
// form that it writes them in. `init` writes only what is missing, so it is safe to run again: that is also how a
// machine learns where the home is that another one made.

import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { anythingAt, isFolder } from "../../base/files.ts";
import { runGit } from "../../base/git.ts";
import {
  anySettings,
  FORMAT,
  HUB_FILE,
  hubFolder,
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

/** What each module that is on makes in the home's folder, where it is missing. */
function begin(root: string, settings: Settings, modules: Module[], log: Log): void {
  for (const { begins } of modulesOn(settings, modules)) begins?.(root).forEach((each) => log(each));
}

/** Writes the documents that the home lacks, and leaves the others as they are. */
function placeDocuments(root: string, log: Log): void {
  for (const name of readdirSync(DOCUMENTS).toSorted()) {
    const file = join(root, name);
    const there = existsSync(file);
    if (!there) writeFileSync(file, readFileSync(join(DOCUMENTS, name), "utf8"));
    log(line(there ? "kept" : "created", name));
  }
}

/** The nearest folder that holds a `.git`, from this one up, or null where none does. git goes up from where a link leads. */
function holderOfGit(folder: string): string | null {
  if (anythingAt(join(folder, ".git"))) return folder;
  const above = dirname(folder);
  return above === folder ? null : holderOfGit(above);
}

/** Whether a folder is the one given, or one above it, however each is written. */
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
  // A repository there would have the person's keys and credentials among the files that a commit takes.
  // Where it is a link itself, the folders above the link hold it as much as those above where it leads.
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
  // git found no repository, or could not use one, as one of another user or one that lacks a part, or could not work at
  // all, as where the person's own configuration is broken. Where a `.git` is there it would complete it, and take its
  // configuration, with the programs that it names, for the home's.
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

/**
 * Makes a folder the person's home, without the modules of `without`, or names the home that the folder is already; and
 * has this machine know where it is.
 */
export function init(from: string, folder: string, without: string[], log: Log, form = FORMAT): void {
  if (folder.trim() === "") throw new Error("init takes a folder, and what it was given is empty");
  const root = resolve(from, folder);
  const modules = allModules();
  refuseNames(without, modules, "--without");
  const known = placeOfHub();
  if (known !== null && !samePath(known, root) && existsSync(join(known, HUB_FILE))) {
    throw new Error(
      `the home of this machine is ${slashes(known)}, and a machine has one. Where the person wants another in its ` +
        `place, they delete ${slashes(placeFile())}, and run this again: the folder of the first stays as it is`,
    );
  }
  const isHub = existsSync(join(root, HUB_FILE));
  if (isHub && without.length > 0) {
    throw new Error(
      `--without is of a new home, and this one is there: its \`modulesOff\` in ${HUB_FILE} is changed there`,
    );
  }
  // Read before anything is written: a home in a form that this version does not know is left as it is.
  const isOlder = isHub && anySettings(root, form).format < form;
  ownRepository(root, log);
  if (isOlder) {
    // The machine learns where the home is all the same: `upgrade` looks for it there.
    writePlace(root);
    log(line("ok", `this machine's home is ${slashes(root)}`));
    log(
      line(
        "old",
        "its files are of an older form: `honsha-hub upgrade` brings them to this version's, and makes the rest",
      ),
    );
    return;
  }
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

/**
 * Brings the files of the home to the form that this version writes, one form after the other, each by the steps of the
 * modules that keep them, whether they are on or off. The form is written down after each, so that a run that was cut
 * short goes on from there, once what it changed is committed or put back. Then what each module needs is
 * made where the home lacks it, and the documents too where the form was another: in one of this form a document that
 * is not there was taken away.
 */
export function upgrade(log: Log, modules = allModules(), form = FORMAT, root = hubFolder()): void {
  const settings = anySettings(root, form);
  if (settings.format < form) {
    const waiting = runGit(root, ["status", "--porcelain"]);
    if (!waiting.ok || waiting.out !== "") {
      throw new Error(
        `nothing was changed: ${slashes(root)} holds changes that are not committed, or git does not say. Commit them ` +
          "first, so that what the upgrade changes is read by itself; where they are what an upgrade that stopped half-way " +
          "left, commit them too, and it goes on from there",
      );
    }
  }
  for (let to = settings.format + 1; to <= form; to += 1) {
    for (const { steps = [] } of modules)
      for (const step of steps) if (step.to === to) step.run(root).forEach((each) => log(line("changed", each)));
    // The settings are read again: a step may have changed them.
    writeSettings(root, { ...anySettings(root, form), format: to });
    log(line("ok", `the home's files are of the form ${to}`));
  }
  if (settings.format >= form) log(line("ok", `the home's files are of the form ${form} already`));
  else placeDocuments(root, log);
  begin(root, anySettings(root, form), modules, log);
  if (settings.format < form)
    log("Read what changed with `git status` and `git diff` in the home's folder, and commit it there.");
}

/** Names the modules, what each is for, and which are off in the home, where there is one. */
export function nameModules(log: Log): void {
  const all = allModules();
  const place = placeOfHub();
  const isThere = place !== null && isFolder(place);
  const on = isThere ? modulesOn(anySettings(place), all) : all;
  for (const module of all) {
    const { name, title, without, always, tracker } = module;
    log(line(on.includes(module) ? "on" : "off", `${name}: ${title}`));
    if (always === true) log(line("", "it is on in every home"));
    else log(line("", `without it ${without}`));
    if (tracker !== undefined) log(line("", `it keeps the things to do on ${tracker.label}`));
  }
  if (isThere) {
    const can = new Set(all.filter(({ always }) => always !== true).map(({ name }) => name));
    for (const name of anySettings(place).modulesOff.filter((each) => !can.has(each)))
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
