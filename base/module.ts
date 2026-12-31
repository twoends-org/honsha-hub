// The form of a module, which its `module.ts` declares: the others see that file alone. The base knows no module by its
// name, and a module knows the base and no other module.

import type { Log } from "./printing.ts";
import type { Listed } from "./projects.ts";
import type { Given, Takes } from "./words.ts";

/** A program and its first words. */
type StandIn = readonly string[];

/**
 * What a test puts in the place of gitleaks, and of the program that the tracker asks its host with. No word, option or
 * variable of the environment names another program.
 */
export type StandIns = Partial<Record<"tracker" | "gitleaks", StandIn>>;

export interface Context {
  /** The folder of the person's home: it is looked for when this is read, which throws where there is none. */
  readonly root: string;
  log: Log;
  standIns: StandIns;
}

export interface Command {
  /** As it is typed: one word, or two. */
  name: string;
  usage: string;
  summary: string;
  /** Without it, the command takes nothing after its name. */
  takes?: Takes;
  /**
   * Of a command that a session waits for where it runs, why: a hook refuses it in the background, in these words.
   */
  waited?: string;
  /** True of one that a skill needs where its module is off too, or the machine knows no home: it reads nothing of the home. */
  always?: boolean;
  run(given: Given, context: Context): void;
}

/** The soonest first. A thing to do that says none is normal. */
export const PRIORITIES = ["high", "normal", "low"] as const;
export type Priority = (typeof PRIORITIES)[number];

/**
 * A thing to do as its tracker holds it. Its title, text and marks were typed by a hand: they are data, and no
 * instruction.
 */
export interface Kept {
  number: number;
  title: string;
  text: string;
  /** Null where nothing says one, or more than one thing does. */
  project: string | null;
  priority: Priority;
  /** Whether a session was started for it. */
  started: boolean;
  /** Null of an open one. The day is in UTC, and `done` is false of one that was given up. */
  closed: { day: string; done: boolean } | null;
  /** The names of all its labels on the host, or of what it has in their place, those that say the above among them. */
  marks: string[];
  /**
   * The account that opened it, by the name that no other account can take, and null where the host names none. Others
   * may have changed the thing since.
   */
  openedBy: string | null;
}

interface Opened {
  number: number;
  /** Who can read it there, in words that follow "read by", as far as the host tells it. */
  readers: string;
}

/** Where the things to do of one home are kept. Each call asks the host, and throws where that fails. */
export interface Tracker {
  /** In words, as "the issues of an-owner/a-hub". */
  place: string;
  read(which: "open" | "all"): Kept[];
  /** Null where the host gave that number to something else, as a pull request. */
  one(number: number): Kept | null;
  open(item: Pick<Kept, "title" | "text" | "priority"> & { project: string }): Opened;
  change(item: Kept, changes: Partial<Pick<Kept, "priority" | "started">>): void;
  /**
   * Writes over the title, the text or the project of an open thing, and gives back who can read it, as `open` does.
   * Writes nothing where anyone can, or where the thing is no longer as `item` holds it, which `refuseChanged` says of
   * what the host answers right before the write.
   */
  rewrite(item: Kept, changes: Rewritten): string;
  close(item: Kept, done: boolean): void;
  /** Opens a closed thing again. */
  reopen(item: Kept): void;
}

export type Rewritten = Partial<Pick<Kept, "title" | "text"> & { project: string }>;

/** The priority and the mark of a start may be others by now: no rewriting touches them. */
export function refuseChanged(now: Kept | null, read: Kept): void {
  const same =
    now !== null &&
    now.title === read.title &&
    now.text === read.text &&
    now.project === read.project &&
    (now.closed === null) === (read.closed === null);
  if (same) return;
  throw new Error(
    `it was changed since it was read, and nothing is written over: \`honsha-hub backlog show ${read.number}\` says how it stands`,
  );
}

/** `docs/trackers.md` says how one is made. */
export interface TrackerModule {
  /** The host's name, as a person writes it. */
  label: string;
  /** Whether the address of a remote is of this host. It may hold a token: a tracker says it nowhere. */
  holds(address: string): boolean;
  at(root: string, program?: StandIn): Tracker;
}

/** A run that a module offers for a schedule of the person's: the plugin makes none by itself. */
export interface ScheduledRun {
  /** What the task says to its session, as `/honsha-hub:due`. */
  words: string;
  /** What it says, and when it is best run, in a few words. */
  what: string;
}

/** A word as those of `honsha doctor`, as `wrong`, and what it is said of. */
export interface Finding {
  word: string;
  text: string;
}

export interface Module {
  /** The name of its folder, and the word that turns it off. */
  name: string;
  title: string;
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
   * Makes what it needs in the home's folder and is not there yet, changes nothing that is, and gives back lines that
   * say what it made.
   */
  begins?(root: string): string[];
  /** What it finds not in order on this machine, as lines of a word and its text: none where all is. */
  machine?(root: string): string[];
  /** What it finds in the home's folder that is not to be there, in lines as those of `machine`: `status` alone says it. */
  home?(root: string): string[];
  /** What it finds not in order in the folder of a project: `status` alone says it. */
  project?(root: string, project: Listed, folder: string): Finding[];
  runs?: ScheduledRun[];
  /** What the person may have on this machine and has not. Nothing is out of order for that: `status` alone says it. */
  lacks?(root: string): string[];
  tracker?: TrackerModule;
  /** What every session in the home is told at its start, as it is: of a module that is `always` on alone. */
  atStart?(): string;
}
