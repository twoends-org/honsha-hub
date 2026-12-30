// What `honsha doctor` and `honsha upkeep` say of a project and of the machine, read from the object of lines that they
// print for programs: docs/programs.md of Honsha holds its form.

import { objectOf } from "./files.ts";
import {
  type DoctorCommand,
  objectFrom,
  pluginJob,
  type Ran,
  ranNowhere,
  RUN_MS,
  runTogether,
  unknownForm,
} from "./plugin.ts";
import { line } from "./printing.ts";
import { folderHere, type Listed, samePath } from "./projects.ts";

export const MACHINE = "On this machine:";

export type ReportCommand = DoctorCommand | "upkeep";

/** What a line holds beside its word and its text, by what it is about. */
interface Facts {
  plugin: object;
  /** The version is null where the program is missing. */
  tool: { name: string; version: string | null };
  /** One that the project goes without. */
  module: { name: string };
  review: { name: string };
  hole: { package: string; vulnerability: string; severity: string };
  /** A vulnerability that the person took, and that is not found any more. */
  gone: object;
  scan: object;
  /** Why it is not known what the project's host warns of; `stands` where it stays so until somebody changes something. */
  host: { stands: boolean };
  /** One that the host's own scan of the code found, and nobody closed. */
  alert: { number: string; severity: string };
  /**
   * What that scan found, where it is no alert: that there is none, which is `ok` too where nothing looks and that is no
   * lack, or why it is not known, which `stands` as of `host`. `scanned` is whether a scan read the code, and an older
   * Honsha does not say it.
   */
  code: { stands: boolean; scanned?: boolean };
  lesson: { topic: string; lesson: string };
  /** A point of the standard of a project, which nothing asks for. */
  standard: { title: string };
}

type About = keyof Facts;

interface Line {
  word: string;
  text: string;
  /** False where the line needs the answer of the project's host, and the doctor was run without it: it is there alone. */
  asked?: boolean;
}

/** `isOfNewKind` where the line is about something that is not known here, as of a later Honsha. */
export type Item = Line &
  ({ about: null; isOfNewKind?: true } | { [Kind in About]: { about: Kind } & Facts[Kind] }[About]);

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
  alert: { number: isText, severity: isText },
  code: {
    stands: (value) => typeof value === "boolean",
    scanned: (value) => value === undefined || typeof value === "boolean",
  },
  lesson: { topic: isText, lesson: isText },
  standard: { title: isText },
};

function itemIn(held: unknown): Item {
  const { word, text, about, asked, ...facts } = objectOf(held);
  if (typeof word !== "string" || typeof text !== "string") throw new Error("a line has no word, or no text");
  if (asked !== undefined && typeof asked !== "boolean") throw new Error("a line holds no `asked` that can be read");
  const said: Line = { word, text, ...(asked === undefined ? {} : { asked }) };
  if (typeof about !== "string") return { ...said, about: null };
  // A later Honsha may tell of what is not known here: the line keeps its word and its text.
  if (!Object.hasOwn(KEYS, about)) return { ...said, about: null, isOfNewKind: true };
  for (const [key, isRight] of Object.entries(KEYS[about as About]))
    if (!isRight(facts[key])) throw new Error(`a line about \`${about}\` holds no \`${key}\``);
  return { ...said, about, ...facts } as Item;
}

interface Report {
  project: Item[];
  machine: Item[];
}

function itemsIn(held: unknown): Item[] {
  if (!Array.isArray(held)) throw new Error("a part holds no list of lines");
  return held.map(itemIn);
}

function folderIn(held: unknown): string | null {
  if (held === null || typeof held === "string") return held;
  throw new Error("a folder is no text");
}

/**
 * `ran` is whether the plugin ran at all, `joined` is false where it found no project there, and `elsewhere` is true
 * where it read another folder. What it said of the machine holds wherever it looked.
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

/** `off` is what the project asked not to have. */
export const notOk = (items: Item[]): Item[] => items.filter(({ word }) => word !== "ok" && word !== "off");

export const lineOf = ({ word, text }: Item): string => line(word, text);

/** A command says the same of the machine in every folder. */
export const onceEach = (items: Item[]): Item[] => [...new Map(items.map((item) => [lineOf(item), item])).values()];

/** `none` is why nothing was asked there. */
export type Looked = Listed & ({ none: string } | { folder: string; said: Said });

/** Runs a command in each of these folders, and gives back how each ended, in their order. */
export type Ask = (folders: string[]) => Ran[];

/** `nowhere` is the error where the plugin ran in none of the folders that are there, which is no project's trouble. */
export function lookAt(
  command: ReportCommand,
  listed: Listed[],
  ask: Ask = (folders) => runTogether(folders.map((folder) => pluginJob(command, folder, RUN_MS))),
): { looked: Looked[]; nowhere: string | null } {
  const places = listed.map((project) => ({ project, place: folderHere(project) }));
  const ended = ask(places.flatMap(({ place }) => ("none" in place ? [] : [place.folder])));
  const looked = places.map(({ project, place }): Looked => {
    if ("none" in place) return { ...project, ...place };
    const ran = ended.shift();
    return ran === undefined
      ? { ...project, none: "nothing ran there" }
      : { ...project, ...place, said: reportOf(command, place.folder, ran) };
  });
  const said = looked.flatMap((each) => ("none" in each ? [] : [each.said]));
  const [first] = said;
  if (first === undefined || !("ran" in first) || !isNowhere(said)) return { looked, nowhere: null };
  return { looked, nowhere: `${ranNowhere(command)} It was said: ${first.why}` };
}

export const isNowhere = (said: Said[]): boolean => said.length > 0 && said.every((each) => "ran" in each && !each.ran);
