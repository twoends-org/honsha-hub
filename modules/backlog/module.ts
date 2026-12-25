// The module of the backlog: the things to do on the projects, and the session that carries each one out.

import type { Context, Module } from "../../base/module.ts";
import { line } from "../../base/printing.ts";
import { trackerModule, trackerOf } from "../../base/tracker.ts";
import {
  backlog,
  backlogAdd,
  backlogClose,
  backlogLanded,
  backlogPriority,
  backlogShow,
  backlogStart,
  backlogStop,
} from "./commands.ts";
import { given, numbersOf, oneNumber, wordsOfFile } from "./words.ts";

/** The tracker of the hub, asked for when a command has checked what it was given. */
const kept =
  ({ root, standIns }: Context) =>
  () =>
    trackerOf(root, standIns);

const module: Module = {
  name: "backlog",
  title: "the things to do on the projects, and the session that does each",
  competences: [
    "What an entry is: its project, its priority, what it waits for, its words",
    "Which entry comes next, and which are still to sort",
    "What is refused in an entry: a secret, a sign that hides or turns a line",
    "The brief of the session that carries an entry out, and the mark that one is started",
    "Whether the change of an entry is on the default branch, and the close of the entry once it is",
  ],
  without: "nothing keeps what is to be done, and the person opens each session by hand",
  begins(root) {
    try {
      const { label } = trackerModule(root);
      // Asked for its place too: a tracker that the settings name may not find the hub's own there.
      return [line("ok", `the things to do are kept on ${label}: ${trackerOf(root).place}`)];
    } catch (error) {
      return [line("waiting", (error as Error).message)];
    }
  },
  commands: [
    {
      name: "backlog",
      usage: "backlog [project] [--all]",
      summary:
        "Name the things to do that are open, of one project or of all, by priority, the next one to do, and the " +
        "open ones that are still to sort, since nothing names a project of the hub for them; with --all, the " +
        "closed ones too.",
      run(args, context) {
        const { words, options } = given("backlog", args, [], ["--all"]);
        const [project, ...more] = words;
        if (more.length > 0) throw new Error(`\`backlog\` takes one project at most: "${words.join(" ")}"`);
        const { root, log, standIns } = context;
        backlog(root, { project, all: options.has("--all") }, log, () => {
          const { at, byHand } = trackerModule(root);
          return { tracker: at(root, standIns.tracker), byHand };
        });
      },
    },
    {
      name: "backlog show",
      usage: "backlog show <number>",
      summary: "Print a thing to do whole: its title, how it stands, its marks and its text.",
      run(args, context) {
        backlogShow(kept(context)(), oneNumber("backlog show", args), context.log);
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
        "where it finds a secret, or does not run.",
      run(args, context) {
        const { words, options } = given("backlog add", args, ["--intent", "--priority", "--after"], [], ["--after"]);
        const [project, title, ...more] = words;
        if (project === undefined || title === undefined || more.length > 0) {
          throw new Error("backlog add takes one project and one title, in quotes");
        }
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
      name: "backlog start",
      usage: "backlog start <number>",
      summary:
        "Say that a session was started for an open thing to do, so that it is named as the next one no longer, and " +
        "print what that session is started with: its brief, its background and the levels of its project.",
      run(args, context) {
        backlogStart(context.root, kept(context)(), oneNumber("backlog start", args), context.log);
      },
    },
    {
      name: "backlog stop",
      usage: "backlog stop <number>",
      summary: "Say that the session started for a thing to do is gone, so that it may be named as the next one again.",
      run(args, context) {
        backlogStop(kept(context)(), oneNumber("backlog stop", args), context.log);
      },
    },
    {
      name: "backlog landed",
      usage: "backlog landed <number>",
      summary:
        "Fetch from the `origin` of a thing to do's project, and name the works on its default branch that name the " +
        "thing to do, or the last commits there where none does. It closes nothing.",
      run(args, context) {
        backlogLanded(context.root, kept(context)(), oneNumber("backlog landed", args), context.log);
      },
    },
    {
      name: "backlog close",
      usage: "backlog close <number> [--dropped]",
      summary:
        "Close a thing to do, as done, or with --dropped as one that will not be done, and name the next one to do.",
      run(args, context) {
        const { words, options } = given("backlog close", args, [], ["--dropped"]);
        const number = oneNumber("backlog close", words);
        backlogClose(context.root, number, options.has("--dropped"), context.log, kept(context));
      },
    },
    {
      name: "backlog priority",
      usage: "backlog priority <number> <high|normal|low>",
      summary: "Give an open thing to do another priority: high, normal or low.",
      run(args, context) {
        const [number, priority, ...more] = args;
        if (number === undefined || priority === undefined || more.length > 0 || !/^\d+$/.test(number)) {
          throw new Error("backlog priority takes the number of one entry and a priority: high, normal or low");
        }
        backlogPriority(Number(number), priority, context.log, kept(context));
      },
    },
  ],
  note:
    "The things to do are kept on the host of the hub's own repository, the one of its remote `origin`, unless " +
    "`tracker` in honsha-hub.json names a module that keeps them elsewhere: every command reads " +
    "them there. The number of one is the host's, typed as 30 or as 0030.",
};

export default module;
