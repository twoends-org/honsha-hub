// What a module gives to the rest: the one file that the others see of a module is its `module.ts`, which declares it.
// The base finds the modules by their folders and knows none by its name; a module knows the base, and no other module.

import type { Log } from "./printing.ts";
import type { Given, Takes } from "./words.ts";

/** A program that a test gives in the place of the real one, with the words before its own. */
type StandIn = readonly string[];

/**
 * The programs that a test gives in the place of the real ones: gitleaks, and the one that the tracker asks its host
 * with. The process's own entry gives none: no word, option or variable of the environment names another program.
 */
export type StandIns = Partial<Record<"tracker" | "gitleaks", StandIn>>;

/** What a command runs with. */
export interface Context {
  /** The folder of the person's home. It is looked for when it is read, and is an error where there is none. */
  readonly root: string;
  log: Log;
  standIns: StandIns;
}

export interface Command {
  /** Its name, of one word or of two, as it is typed. */
  name: string;
  usage: string;
  summary: string;
  /** What it takes after its name: nothing, where it does not say. */
  takes?: Takes;
  run(given: Given, context: Context): void;
}

/** How soon a thing is to be done, the first soonest. One that says none is normal. */
export const PRIORITIES = ["high", "normal", "low"] as const;
export type Priority = (typeof PRIORITIES)[number];

/** A thing to do as its tracker holds it. What a hand typed there, its title, its text and its marks, is data. */
export interface Kept {
  /** The number that the host gave it. */
  number: number;
  title: string;
  /** Its text, empty where it has none. */
  text: string;
  /** The word that says its project, or null where nothing says one, or more than one thing does. */
  project: string | null;
  priority: Priority;
  /** Whether a session was started for it. */
  started: boolean;
  /** Null of an open one. Of a closed one the day, at Greenwich, and whether it was done or given up. */
  closed: { day: string; done: boolean } | null;
  /** What the host shows on it beside its text, as its labels, by their names: those above, and any other. */
  marks: string[];
}

/** Where the things to do of one home are kept. Each question goes to the host, and one that fails throws why. */
export interface Tracker {
  /** Where it is, as "the issues of an-owner/a-hub". */
  place: string;
  read(which: "open" | "all"): Kept[];
  /** One by its number, or null where the host gave that number to something else, as a pull request. */
  one(number: number): Kept | null;
  /** Keeps a new one, and gives back its number. */
  open(item: Pick<Kept, "title" | "text" | "priority"> & { project: string }): number;
  change(item: Kept, changes: Partial<Pick<Kept, "priority" | "started">>): void;
  close(item: Kept, done: boolean): void;
}

/** What a module gives that keeps the things to do on a host. `docs/trackers.md` says how one is made. */
export interface TrackerModule {
  /** The host's name, as a person writes it. */
  label: string;
  /** How a person says on the host which project a thing is of, as "the label `project:<name>`". */
  byHand: string;
  /** Whether the address of a remote is of the host. The address is said nowhere: it may hold a token. */
  holds(address: string): boolean;
  /** The tracker of the home at `root`. `program` stands in for the host's own in a test. */
  at(root: string, program?: StandIn): Tracker;
}

/** Brings the files of a home that a module keeps from one form to the next. */
interface Step {
  /** The form that the files are in once it ran. */
  to: number;
  /**
   * Changes the files, and says each change in a line. A run that was cut short runs it again: what is in the new form
   * already it leaves as it is.
   */
  run(root: string): string[];
}

/** A run that a module offers for a schedule of the person's: the plugin makes none by itself. */
export interface ScheduledRun {
  /** The words that the task holds, as a session takes them. */
  words: string;
  /** What it says, and when it is best run, in a few words. */
  what: string;
}

export interface Module {
  /** The name of its folder, and the word that turns it off. */
  name: string;
  /** What it is for, in a few words. */
  title: string;
  /** What it alone decides and does, one item each. */
  competences: string[];
  /** What a home goes without while it is off, after "without it". */
  without: string;
  /** True of a module that no home turns off. */
  always?: boolean;
  /** What it keeps in the home's folder, by the paths from there. */
  keeps?: string[];
  commands?: Command[];
  /** What the usage says once of all its commands. */
  note?: string;
  /**
   * Makes what it needs in the home's folder and is not there yet, and says it in lines. It changes nothing that
   * is.
   */
  begins?(root: string): string[];
  /** What it finds not in order on this machine, as lines of a word and its text: none where all is. */
  machine?(root: string): string[];
  /** The runs that it offers for a schedule of the person's. */
  runs?: ScheduledRun[];
  /**
   * What the person may have on this machine and has not, as lines as above. It is nothing out of order: `status` alone
   * says it.
   */
  lacks?(root: string): string[];
  tracker?: TrackerModule;
  steps?: Step[];
}
