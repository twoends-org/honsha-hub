# Reference

The commands, the skills and the files of a home: the folder of yours that holds what your projects have in common. The
[README](../README.md) says what the plugin is for and how to begin.

## Commands

`honsha-hub` is a command of the session's shell, Bash or PowerShell and not cmd, and acts on your home from whatever
folder it runs in.
`honsha-hub help` prints them all. Outside a session, where the command is not on the PATH, it is started as
`"<Node.js, by its whole path>" "<the plugin's folder>/base/start.mjs" <command>`, with `& ` before it in PowerShell:
`honsha-hub status` prints that line where you need it. `status`, `cross-review` and `due` look at six projects at once: each has
up to 75 seconds, and the list of a project's updates up to 165.

| Command                                                    | Module         | What it does                                                                     |
| ---------------------------------------------------------- | -------------- | -------------------------------------------------------------------------------- |
| `honsha-hub init <folder>`                                 | `start`        | Makes a folder your home, or has the machine know the one there. Also `--without` |
| `honsha-hub modules`                                       | `start`        | Names the modules, and which are off                                             |
| `honsha-hub projects`                                      | `projects`     | Names the projects, each with its folder                                         |
| `honsha-hub projects add <folder> [name]`                  | `projects`     | Takes a project in, or says where one is on this machine                         |
| `honsha-hub projects remove <name>`                        | `projects`     | Leaves a project out, and its folder as it is                                    |
| `honsha-hub status`                                        | `projects`     | Says what is not as it should be in each project, the files that differ from its baselines among it, in the home and on the machine, whether a newer version is published, which scheduled run no task there names, and in a line what a project could have by [the standard of Honsha](https://github.com/twoends-org/honsha/blob/main/docs/standard.md) |
| `honsha-hub backlog [project] [--all]`                     | `backlog`      | Names the open entries by priority, and the next one to do                       |
| `honsha-hub backlog show <number>`                         | `backlog`      | Prints an entry whole, who opened it, and the sign by which it is changed        |
| `honsha-hub backlog add <project> "<title>"`               | `backlog`      | Opens an entry, where not everybody can read the home's repository, and says who can; `--intent`, `--priority` and `--after` say more |
| `honsha-hub backlog change <number> --sign <sign>`         | `backlog`      | Changes an open entry in place, by `--title`, `--intent`, `--project` and `--after`, and says what stood there and what stands now; nothing where it is another by now than `backlog show` printed it |
| `honsha-hub backlog start <number>`                        | `backlog`      | Marks an entry that waits for no open one as started, and prints what its session starts with |
| `honsha-hub backlog stop <number>`                         | `backlog`      | Takes the mark away, where the session is gone                                   |
| `honsha-hub backlog look <folder>`                         | `backlog`      | Says how a folder stands before a session begins in it: its branch, what is not committed or not published, and whether you are to be told first |
| `honsha-hub backlog landed <number>`                       | `backlog`      | Says whether an entry's change is on its project's default branch                |
| `honsha-hub backlog close <number> [--dropped]`            | `backlog`      | Closes an entry as done, or as one that will not be                              |
| `honsha-hub backlog reopen <number>`                       | `backlog`      | Opens a closed entry again                                                       |
| `honsha-hub backlog priority <number> <high\|normal\|low>` | `backlog`      | Gives an entry another priority                                                  |
| `honsha-hub baseline`                                      | `baselines`    | Says which baselines each project follows, and which of their files it lacks or holds otherwise |
| `honsha-hub baseline follow <name> [baseline]…`            | `baselines`    | Has a project follow the baselines that are given, in the place of those before, or none |
| `honsha-hub machine apply [sign]`                          | `machine`      | Says all that would change to have the machine's files of Claude Code as your home keeps them, and gives the line that writes it, with the sign of what it said: both are yours to run |
| `honsha-hub cross-review [project]`                        | `cross-review` | Counts what `honsha upkeep` finds in each, or shows every line of one            |
| `honsha-hub due [--vulnerabilities]`                       | `due` | Lists all that is due, in each project, in your home and on the machine, the open alerts of the host's scan of the code and the tools whose newer version has been out for more than 30 days among it, and after it, for information, what else can be updated and how long the checks and the reviews took there; ends with how many there are of each, and where; and writes all of it on the page `.honsha-hub-due.html` of your user folder, with a row for each project, or says why it could not. Or names only the malicious packages, and the vulnerabilities and the alerts on the code that are grave, or of a severity not known, that it did not name before, and what could not be known of them: each time, but once, until that changes, where the host answers that somebody has to change something first, as to turn its warnings or its scan of the code on, or where `honsha` does not know that host. That the scan of the code is not on in a private repository neither says: the whole list has `none` under its alerts, and the page says that nothing looks at the code |
| `honsha-hub portal [--launcher <folder>]`                  | `portal`       | Opens in the browser a page with every project and your home: how many known vulnerabilities, alerts on the code, reviews due and open points each has, how many notes wait for the next review of its upkeep, its last changes, and when that was read. It ends by itself an hour after the page was last loaded. With `--launcher`, writes in that folder, which is in no repository, a file that opens the portal with a double click, with no session |

A home goes without any module but `start` and `projects`: `honsha-hub init --without` leaves some out when it is made,
and `modulesOff` in its `honsha-hub.json` later. What is off offers no command but `backlog look`, which answers in any folder.

## The skills

A session follows a skill, and stops where the skill waits for you.

| Skill                     | When it acts                                         | What it may do                                                                                      |
| ------------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `honsha-hub:start`        | When you ask to begin, to have a machine know it, for the scheduled runs, or for who watches your repositories. | Make your home and take projects in, once you said how; and make the scheduled runs, each on your yes. Give you the line that turns on what the host of a repository can watch. |
| `honsha-hub:dispatch`     | When you ask to work on the backlog, or, in any folder, for a change that touches more than one repository. | Start one session in a project for the entry that you chose, and close the entry once it is merged. Start one session for each repository that your change touches, side by side, without asking again, but where `honsha-hub backlog look` says that you are to be told first. |
| `honsha-hub:cross-review` | When you ask for a review of everything together.    | Read and propose: it changes nothing before your yes. After it, correct your home, open one entry for each project, and write in the `accepted.md` of your home the weak points that you leave as they are. |
| `honsha-hub:due`          | When you ask what is out of date, or a scheduled task of yours names it. | Tell you in two or three lines what waits for you in the list of `honsha-hub due`, and where its page is, and read you the whole list where you ask in the chat, or where no page was written; with the word `vulnerabilities`, read you that of `honsha-hub due --vulnerabilities`. It changes nothing: while it answers, the session goes without the tools that write files, start something, send a file, or reach a page or a connector, and keeps the shell. |

The plugin has no agents: the ones that review a change are `honsha`'s.

## The files of a home

| In it             | Module      | What it is                                                                       |
| ----------------- | ----------- | -------------------------------------------------------------------------------- |
| `honsha-hub.json` | `start`     | The form of the home's files, the modules that are off                           |
| `honsha.json`     | `start`     | That your home uses `honsha` too, for its lessons and the review of its changes  |
| `projects.json`   | `projects`  | The projects, by name, each with the baselines that it follows |
| `folders.json`    | `projects`  | Where each is on this machine: it is in no commit, and is not read where a commit holds it |
| `baselines/`      | `baselines` | A folder for each kind of project, as a technology and its version, with the files that these share |
| `lessons/`        | `lessons`   | What `honsha lesson add shared <topic>` writes                                   |
| `machine/claude/` | `machine`   | Whole copies of `settings.json` and `CLAUDE.md` of Claude Code's user folder     |
| `machine/needs.json` | `machine` | What else a machine needs, which `honsha-hub status` looks at: `programs`, each with why and where from; `git`, the `user.name` and `user.email` that it signs commits with; `gh`, its accounts, the one that the sessions work as first: gh 2.81 or later is needed to look at them. Yours to write |
| `accepted.md` | `start` | The weak points of the security that you left as they are: where, why it was not corrected, the day, and what opens it again. What comes in, the plugin says to each session in your home at its start. `honsha-hub init <folder>` makes it, with that at its head, in a home that lacks it. One that is there stays as it was: where its head says otherwise, ask a session to put the rule there, and to go through the lines that it lets in no longer |
| `CLAUDE.md`, `README.md` | `start` | What a session in your home reads first, and what the folder is: yours to change, and never written again by the plugin. How "What is open?" is answered, and what becomes of a point of `accepted.md`, is in neither: the plugin says it to each session in your home at its start, once `honsha-hub init <folder>` had the machine know it. Where your `CLAUDE.md` says it too, ask a session to take it out, since that copy stays as it was |
| `.gitattributes`, `.gitignore` | `start`, `projects` | How git writes the files, and that `folders.json` is in no commit |

- **It is private**, and holds no secret: gitleaks reads an entry before it goes to the host, a new one or one that is
  changed, where it is installed the way `honsha doctor` says. Without gitleaks no entry is opened or changed. It reads the copies in `machine/claude/` too, whenever
  `honsha-hub status` or `honsha-hub due` holds the machine against them: of one with a secret, these say so and nothing that it
  holds, and without gitleaks that they do not know.
- **It follows the plugin.** `claude plugin update honsha-hub@honsha`, in a terminal, on Windows with PowerShell, takes a
  newer version.
- **An entry** is one thing to do on a project. One that you type on the host is `to sort` until it says its project, and `wrong` where its
  line `Depends on:` cannot be read; neither is ever the next one, and `honsha-hub backlog change` puts both right. An entry
  keeps its number whatever changes in it.
- **The machine's files** are changed in your home, and reach a machine by `machine apply`, which only you run, in a
  terminal of your own, in two steps. The first asks the remote, says which one and all that would change, with every line that
  would come into a `CLAUDE.md`, then says how many of those lines are of `settings.json`, of `CLAUDE.md` and of the other files, and ends with the line of the second, which holds the sign of what was said. That one asks and
  compares again, and writes only where the sign is still the same. Both take only what your home's default branch holds there
  now: where your folder is behind, or holds something else, nothing is written and the files are named. What it replaces is kept beside it,
  as `<name>.hub.bak`, with a number after it where one is there already: it may hold a key, and is yours to delete.
