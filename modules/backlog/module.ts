// The module of the backlog: the things to do on the projects, and the session that carries each one out.

import type { Context, Module } from "../../base/module.ts";
import { line, wordsOf } from "../../base/printing.ts";
import { backlogLook } from "./look.ts";
import { trackerModule, trackerOf } from "./tracker.ts";
import type { Takes } from "../../base/words.ts";
import {
  backlog,
  backlogAdd,
  backlogChange,
  backlogClose,
  backlogLanded,
  backlogPriority,
  backlogReopen,
  backlogShow,
  backlogStart,
  backlogStop,
} from "./commands.ts";
import { numberOf, numbersOf, ONE_NUMBER, wordsOfFile } from "./words.ts";

/** A function, so that a command looks for the tracker only once it has checked what it was given. */
const kept =
  ({ root, standIns }: Context) =>
  () =>
    trackerOf(root, standIns);

const PRIORITY: Takes = { says: "the number of one entry and a priority, which is high, normal or low", words: [2, 2] };

const module: Module = {
  name: "backlog",
  title: "the things to do on the projects, and the session that does each",
  competences: [
    "What an entry is: its project, its priority, what it waits for, its words",
    "Which entry comes next, and which are still to sort",
    "What is refused in an entry: a secret, a sign that hides or turns a line, a wait for one that waits for it",
    "How an entry is changed in place, only as it was read, and a closed one opened again",
    "The brief of the session that carries an entry out, and the mark that one is started",
    "How a folder stands before a session begins in it: its branch, and what is not committed or not published",
    "Whether the change of an entry is on the default branch, and the close of the entry once it is",
    "The sessions of a change that touches more than one repository, one for each and side by side",
  ],
  without: "nothing keeps what is to be done, and the person opens each project's session by hand",
  begins(root) {
    try {
      const { label } = trackerModule(root);
      // Asked for its place too: a tracker that the settings name may not find the home's own there.
      return [line("ok", `the things to do are kept on ${label}: ${trackerOf(root).place}`)];
    } catch (error) {
      return [line("waiting", wordsOf(error))];
    }
  },
  commands: [
    {
      name: "backlog",
      usage: "backlog [project] [--all]",
      summary:
        "Name the things to do that are open, of one project or of all, by priority, the next one to do, and the " +
        "open ones that are still to sort, since nothing names a project of the home for them; with --all, the " +
        "closed ones too.",
      takes: { says: "one project at most", words: [0, 1], flags: ["--all"] },
      run({ words: [project], options }, context) {
        backlog(context.root, { project, all: options.has("--all") }, context.log, kept(context));
      },
    },
    {
      name: "backlog show",
      usage: "backlog show <number>",
      summary:
        "Print a thing to do whole: its title, how it stands, who opened it, its marks and its text, and " +
        "the sign by which it is changed.",
      takes: ONE_NUMBER,
      run({ words: [word] }, context) {
        backlogShow(kept(context)(), numberOf("backlog show", word), context.log);
      },
    },
    {
      name: "backlog add",
      usage:
        'backlog add <project> "<title>" [--intent "<words>" | --intent - < <file>] [--priority <priority>] ' +
        "[--after <number>]...",
      summary:
        "Open a thing to do on a project, with how soon it is to be done and the entries that it waits for; its words " +
        "in a few plain ones, or from a file. gitleaks reads the title and the words first, and nothing is opened " +
        "where it finds a secret, or does not run, nor where anyone could read it. It says who can.",
      takes: {
        says: "one project and one title, in quotes",
        words: [2, 2],
        valued: ["--intent", "--priority"],
        repeated: ["--after"],
      },
      run({ words: [project = "", title = ""], options }, context) {
        const waits = options.get("--after");
        const after = waits === undefined ? undefined : numbersOf(waits, "--after");
        const intent = options.get("--intent");
        backlogAdd(
          context.root,
          {
            project,
            title,
            intent: intent === "-" ? wordsOfFile() : intent,
            priority: options.get("--priority"),
            after,
          },
          context.log,
          { tracker: kept(context), gitleaks: context.standIns.gitleaks },
        );
      },
    },
    {
      name: "backlog change",
      usage:
        'backlog change <number> --sign <sign> [--title "<title>"] [--intent "<words>" | --intent - < <file>] ' +
        "[--project <project>] [--after <number>|none]...",
      summary:
        "Change an open thing to do in place, and say what stood there and what stands now: its title, its words, its " +
        "project, and all that it waits for from then on, or none. What is not given stays. It takes the sign that " +
        "`backlog show` prints, and writes nothing where the thing is another by now, nor what `backlog add` refuses, " +
        "nor that it waits for itself or for one that waits for it.",
      takes: { ...ONE_NUMBER, valued: ["--sign", "--title", "--intent", "--project"], repeated: ["--after"] },
      run({ words: [word], options }, context) {
        const number = numberOf("backlog change", word);
        const waits = options.get("--after");
        const after = waits === "none" ? [] : waits === undefined ? undefined : numbersOf(waits, "--after");
        const intent = options.get("--intent");
        backlogChange(
          context.root,
          number,
          {
            sign: options.get("--sign"),
            title: options.get("--title"),
            intent: intent === "-" ? wordsOfFile() : intent,
            project: options.get("--project"),
            after,
          },
          context.log,
          { tracker: kept(context), gitleaks: context.standIns.gitleaks },
        );
      },
    },
    {
      name: "backlog start",
      usage: "backlog start <number>",
      summary:
        "Say that a session was started for an open thing to do, so that it is named as the next one no longer, and " +
        "print what that session is started with: its brief, its background and the levels of its project.",
      takes: ONE_NUMBER,
      run({ words: [word] }, context) {
        backlogStart(context.root, kept(context)(), numberOf("backlog start", word), context.log);
      },
    },
    {
      name: "backlog stop",
      usage: "backlog stop <number>",
      summary: "Say that the session started for a thing to do is gone, so that it may be named as the next one again.",
      takes: ONE_NUMBER,
      run({ words: [word] }, context) {
        backlogStop(kept(context)(), numberOf("backlog stop", word), context.log);
      },
    },
    {
      name: "backlog look",
      usage: "backlog look <folder>",
      summary:
        "Say how a folder stands before a session begins in it with no worktree: which branch it is on, which is the " +
        "default one and who made the commits between them, what is not committed and what is not published, and " +
        "whether the person is to be told first. It changes nothing, and asks no remote.",
      takes: { says: "one folder", words: [1, 1] },
      always: true,
      run({ words: [folder = ""] }, { log }) {
        backlogLook(process.cwd(), folder, log);
      },
    },
    {
      name: "backlog landed",
      usage: "backlog landed <number>",
      summary:
        "Fetch from the `origin` of a thing to do's project, and name the works on its default branch that name the " +
        "thing to do, or the last commits there where none does. It closes nothing.",
      takes: ONE_NUMBER,
      run({ words: [word] }, context) {
        backlogLanded(context.root, kept(context)(), numberOf("backlog landed", word), context.log);
      },
    },
    {
      name: "backlog close",
      usage: "backlog close <number> [--dropped]",
      summary:
        "Close a thing to do, as done, or with --dropped as one that will not be done, and name the next one to do.",
      takes: { ...ONE_NUMBER, flags: ["--dropped"] },
      run({ words: [word], options }, context) {
        const number = numberOf("backlog close", word);
        backlogClose(context.root, number, options.has("--dropped"), context.log, kept(context));
      },
    },
    {
      name: "backlog reopen",
      usage: "backlog reopen <number>",
      summary: "Open a closed thing to do again, with its number and with no session started for it.",
      takes: ONE_NUMBER,
      run({ words: [word] }, context) {
        backlogReopen(numberOf("backlog reopen", word), context.log, kept(context));
      },
    },
    {
      name: "backlog priority",
      usage: "backlog priority <number> <high|normal|low>",
      summary: "Give an open thing to do another priority: high, normal or low.",
      takes: PRIORITY,
      run({ words: [word, priority = ""] }, context) {
        backlogPriority(numberOf("backlog priority", word, PRIORITY), priority, context.log, kept(context));
      },
    },
  ],
  note:
    "The things to do are kept on the host of the home's own repository, the one of its remote `origin`, unless " +
    "`tracker` in honsha-hub.json names a module that keeps them elsewhere: every command reads " +
    "them there. The number of one is the host's, typed as 30 or as 0030.",
};

export default module;
