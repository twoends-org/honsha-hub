// What the plugin Honsha says of a project and of the machine, as `honsha doctor` and `honsha upkeep` give it to a program:
// one object of lines, each a word, its text and, of some things, what a program is to know of it without reading the text.
// Every command of this plugin that reads one reads it here. docs/programs.md of Honsha holds the form.

import { objectOf } from "./files.ts";
import { objectFrom, pluginJob, type Ran, ranNowhere, RUN_MS, runTogether, unknownForm } from "./plugin.ts";
import { line } from "./printing.ts";
import { folderHere, type Listed, samePath } from "./projects.ts";

/** What the commands that speak of the machine say before what they say of it, as the plugin does. */
export const MACHINE = "On this machine:";

/** The commands that say lines. */
export type ReportCommand = "doctor" | "doctor --read-only" | "upkeep";

/** What a line holds beside its word and its text, by what it is about. */
interface Facts {
  /** The copy of the plugin that runs, and whether a newer one is published. */
  plugin: object;
  /** A program that the plugin uses: the version is null where it is missing. */
  tool: { name: string; version: string | null };
  /** A module that the project goes without. */
  module: { name: string };
  /** How the last review of a kind stands. */
  review: { name: string };
  /** A known vulnerability of a dependency. */
  hole: { package: string; vulnerability: string; severity: string };
  /** One that the person took and that is not found any more. */
  gone: object;
  /** The scan of the dependencies. */
  scan: object;
  /** Why it is not known what the project's host warns of; `stands` where it stays so until somebody changes something. */
  host: { stands: boolean };
  lesson: { topic: string; lesson: string };
  /** A point of the standard of a project, which nothing asks for. */
  standard: { title: string };
}

type About = keyof Facts;

/** A line of the plugin. */
export type Item = { word: string; text: string } & (
  { about: null } | { [Kind in About]: { about: Kind } & Facts[Kind] }[About]
);

const isText = (value: unknown): boolean => typeof value === "string";

const KEYS: { [Kind in About]: Record<keyof Facts[Kind], (value: unknown) => boolean> } = {
  plugin: {},
  tool: { name: isText, version: (value) => value === null || isText(value) },
  module: { name: isText },
  review: { name: isText },
  hole: { package: isText, vulnerability: isText, severity: isText },
  gone: {},
  scan: {},
  host: { stands: (value) => typeof value === "boolean" },
  lesson: { topic: isText, lesson: isText },
  standard: { title: isText },
};

function itemIn(held: unknown): Item {
  const { word, text, about, ...facts } = objectOf(held);
  if (typeof word !== "string" || typeof text !== "string") throw new Error("a line has no word, or no text");
  // What a later Honsha tells of a line, and is not known here, leaves it the word and the text that every line has.
  if (typeof about !== "string" || !Object.hasOwn(KEYS, about)) return { word, text, about: null };
  for (const [key, isRight] of Object.entries(KEYS[about as About]))
    if (!isRight(facts[key])) throw new Error(`a line about \`${about}\` holds no \`${key}\``);
  return { word, text, about, ...facts } as Item;
}

/** What the plugin said, by what it is of. */
interface Report {
  project: Item[];
  machine: Item[];
}

function itemsIn(held: unknown): Item[] {
  if (!Array.isArray(held)) throw new Error("a part holds no list of lines");
  return held.map(itemIn);
}

/** The folder under a key, or null where there is none. */
function folderIn(held: unknown): string | null {
  if (held === null || typeof held === "string") return held;
  throw new Error("a folder is no text");
}

/**
 * What a command said of the project in a folder, or why that is not known: `ran` says whether the plugin ran at all, and
 * `joined` that it did, and found no project there, and `elsewhere` that it read another folder from there. What it said of
 * the machine holds wherever it looked.
 */
export type Said = { machine: Item[] } & (
  { project: Item[] } | { ran: boolean; why: string; joined?: false; elsewhere?: true }
);

export function reportOf(command: ReportCommand, folder: string, ended: Ran): Said {
  const ran = objectFrom(command, ended);
  if ("why" in ran) return { ...ran, machine: [] };
  const { held } = ran;
  let root: string | null;
  let looked: string | null;
  let report: Report;
  try {
    [root, looked] = [folderIn(held.root), folderIn(held.looked)];
    report = { project: itemsIn(held.project), machine: itemsIn(held.machine) };
    if (root === null && looked === null) throw new Error("no folder is said");
  } catch {
    return { ran: true, why: unknownForm(command), machine: [] };
  }
  const at = root ?? looked ?? "";
  // The profile may be above the folder; and a shell that cannot run in a folder, as on a network share, runs somewhere
  // else without a word.
  if (!samePath(at, folder)) {
    const why = `\`honsha ${command}\` read another folder from there, ${at}`;
    return { ran: true, elsewhere: true, why, machine: report.machine };
  }
  if (root === null) return { ran: true, joined: false, why: "it has not joined the plugin", machine: report.machine };
  return report;
}

/** The items that name something: `ok` says that all is well, and `off` that the project asked not to have it. */
export const notOk = (items: Item[]): Item[] => items.filter(({ word }) => word !== "ok" && word !== "off");

/** An item as a line. */
export const lineOf = ({ word, text }: Item): string => line(word, text);

/** These items, each thing once: what a command says of the machine it says in every folder. */
export const onceEach = (items: Item[]): Item[] => [...new Map(items.map((item) => [lineOf(item), item])).values()];

/** What a command said of a folder of the lists, or why nothing was asked there. */
export type Looked = { name: string } & ({ none: string } | { folder: string; said: Said });

/** Runs a command of the plugin in each of these folders, and gives back how each ended, in their order. */
export type Ask = (folders: string[]) => Ran[];

/**
 * What a command says of each folder of the lists, which it is run in side by side. It is an error where the plugin ran in
 * none of those that are there: that is no project's trouble.
 */
export function lookAt(
  command: ReportCommand,
  listed: Listed[],
  ask: Ask = (folders) => runTogether(folders.map((folder) => pluginJob(command, folder, RUN_MS))),
): { looked: Looked[]; nowhere: string | null } {
  const places = listed.map((project) => ({ name: project.name, ...folderHere(project) }));
  const ended = ask(places.flatMap((each) => ("none" in each ? [] : [each.folder])));
  const looked = places.map((place): Looked => {
    if ("none" in place) return place;
    const ran = ended.shift();
    return ran === undefined
      ? { name: place.name, none: "nothing ran there" }
      : { ...place, said: reportOf(command, place.folder, ran) };
  });
  const said = looked.flatMap((each) => ("none" in each ? [] : [each.said]));
  const [first] = said;
  if (first === undefined || !("ran" in first) || !isNowhere(said)) return { looked, nowhere: null };
  return { looked, nowhere: `${ranNowhere(command)} It was said: ${first.why}` };
}

/** Whether a command that ran in these folders ran in none: the trouble is then no project's. */
export const isNowhere = (said: Said[]): boolean => said.length > 0 && said.every((each) => "ran" in each && !each.ran);
