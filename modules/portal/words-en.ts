// The words of the portal in English, which is also what a browser of a language with no file of its own gets.

import type { Words } from "./words.ts";

const things = (count: number, one: string, more: string): string => `${count} ${count === 1 ? one : more}`;

export const en: Words = {
  language: "en",
  title: "Projects",
  whole: (projects) => `${things(projects, "project", "projects")} and the home`,
  home: "The home",
  kinds: { project: "Project", home: "Home" },
  vulnerabilities: (count) => things(count, "known vulnerability", "known vulnerabilities"),
  alerts: (count) => things(count, "open alert on the code", "open alerts on the code"),
  reviews: (count) => things(count, "review due", "reviews due"),
  open: (count) => things(count, "open point", "open points"),
  notesForReview: (count) => things(count, "note for the next review", "notes for the next review"),
  allWell: "in order",
  codeUnread: "Nothing looks for weak points in its code.",
  notKnown: "not known",
  notKnownOf: {
    security: "Vulnerabilities not known",
    reviews: "Reviews not known",
    open: "Open points not known",
  },
  why: {
    untold: "where its folder is on this computer is not said: ask a session in your home to say it",
    gone: "its folder is not there",
    unjoined: "it has not joined Honsha",
    absent: "the plugin Honsha was not found or did not start",
    older: "the plugin Honsha is too old: update it",
    unsaid: "Honsha says nothing of it there",
    off: "the module that looks for it is off there",
    failed: "the reading failed",
    said: "Honsha says why",
    unshown: "a session in that project can say why",
  },
  lastChanges: "Last changes",
  ofBranch: (branch) => `of ${branch}`,
  noChanges: "none yet",
  changesNotKnown: "Not known",
  reading: "being read…",
  readAgain: "being read again…",
  neverRead: "not read yet",
  standingRead: (age, hour) => `State read ${age} (${hour})`,
  settingsRead: (age, hour) => `Settings read ${age} (${hour})`,
  changesRead: (age, hour) => `Changes read ${age} (${hour})`,
  standingFailed: (age, hour) => `The new reading of the state failed ${age} (${hour})`,
  settingsFailed: (age, hour) => `The new reading of the settings failed ${age} (${hour})`,
  changesFailed: (age, hour) => `The new reading of the changes failed ${age} (${hour})`,
  notKept: "What was read could not be kept for the next opening",
  refresh: "Read again",
  notes: [
    "The changes of a branch of origin are those of the last time that your copy asked for them: the portal asks nobody.",
    "The portal only reads. It ends by itself an hour after the page was last loaded.",
  ],
  broken: "The home cannot be read",
  ended:
    "The portal ends an hour after its page was last loaded, so nothing is shown here any more. Open it again as you did before.",
};
