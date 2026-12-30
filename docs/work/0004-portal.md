# 0004 Open a portal in the browser that shows the projects and how each stands

- Lane: planned
- Status: closed
- Branch: work/0004-portal
- Reference: entry 0006 of the hub
- Opened: 2026-12-30T12:15+01:00
- Closed: 2026-12-30T14:46+01:00
- Development: 2h 24m

## Intent

The first of six phases of the portal: a graphical, read-only home, from which a person has everything of their projects in one
view. Each phase is one published version that works by itself and is of use as it is: the menu names only what is there, and no
page says that something is to come.

After this one, a command of a new module `portal` opens a page in the browser with every project of the home, and the home
itself: how each stands, its last changes, and when that was read.

What holds for all six phases:

- It is for whoever uses the plugin, and not for one home: one project or twenty, modules off, another host than GitHub, no desktop
  app, Windows, macOS and Linux. A part with no source on that machine says so, and stops nothing.
- It only reads. The server answers GET alone, on 127.0.0.1 alone, refuses a request whose `Host` is not its own, and one without the
  key of that run, so that another user of the machine sees nothing. The pages load nothing from outside, and what comes from a
  repository or a host is escaped: it is data.
- Of a weak point only how many there are is shown, never its words. What could not be read is not known, with why, and never zero
  or well.
- A page never waits for a slow source: it shows the last answer with its age, and asks again behind it. `honsha doctor --read-only
  --json` takes 6 to 7 seconds for a project, git less than one.
- Its words are in one file for each language, English and Italian to begin with: the browser's language chooses, English where it is
  another.
- It works on a phone's width and on a computer's, light and dark, and by keyboard.
- It looks as the drawing that the person agreed on, `drawings/portal.html` in their home.

To settle in the plan: the commands of the plugin are found in a session of Claude Code alone, so how the person opens the portal
without one. Nothing starts by itself.

It is done when on Windows and on Linux the command opens the page with the real state of every project, tests hold the refusals of the
server, and the README and the reference say what the module does.

## Scope

In:

- The module `portal`: its command, its server, its one page and its words in two languages.
- A file that the person opens with a double click, for the portal without a session.
- What two modules now need and one had: the escape of a page, and a file for the user alone, go from `due` to the base.

Out:

- The things to do, a page for each project, the lessons, the machine and the overview of the day: the phases that follow.
- What the drawing says of a project in a sentence, and whether it is a plugin: nothing that the plugin reads holds either.
- The page of `due`, which stays as it is.
- The last line of `backlog start` for a project that publishes from its default branch: the work 0002 did it.

## Acceptance criteria

1. `honsha-hub portal` starts a server, opens its page in the browser and ends; the server ends by itself an hour after the last request.
   Where no browser can be opened, the command says which file to open by hand.
2. The page has a card for each project of the home and one for the home: its name; how it stands, as how many known vulnerabilities and
   open alerts, reviews due and things not in order there are, or that all is in order; its last three changes, each with its day, and the
   branch that they are of; and when each of the two was read.
3. What was not read is said as not known, with why, on that card alone: a folder that is not there or not said, a project that has not
   joined, a Honsha that is not found, too old or that failed, a host that did not answer. No such card counts zero or says that all is in order.
4. No text of a vulnerability, an alert or any other line that is not in order reaches the page: only how many there are.
5. The page is given at once, with the last answer and its age, or with the words that it is being read; it brings itself up to date while
   something is read, and stops then. A link reads all again.
6. The server listens on 127.0.0.1 alone, and refuses, with nothing of the home in the answer: a method that is not GET, a `Host` that is
   not its own, a request without the key of the run or with a wrong one, and a ticket used twice. A test holds each.
7. The key is in no address and in no command line: a ticket that counts once, in a file for the user alone, is changed for a cookie that no
   script reads, and the file goes once it was used.
8. The page runs no script, and its policy lets it load nothing. Every text of a repository or a program is escaped.
9. The words are in one file for each language, of one type, so that a missing one does not compile; the browser's language chooses, and English
   where it is another.
10. The portal writes nothing in a project and nothing in the home, and fetches nothing.
11. `honsha-hub portal --launcher <folder>` writes there the file to double click, for the system that it runs on, which opens the portal of the
    version that is installed at that moment. It takes the place of nothing but a launcher of its own.
12. The README, the reference and `docs/project/` say all this, and a home without the module works as before.

## Plan

1. **To the base.** `markup` and its escape, out of `modules/due/page.ts`, and `modules/due/own-file.ts`, each with a second user now.
2. **What is read** (`modules/portal/look.ts`), a program of its own for each project and each source, since the base's readers wait where they
   are called and would stop the server. One source is `honsha upkeep --json`
   with `honsha doctor --read-only --json`, side by side, by `base/report.ts`; the other is `git log`, by
   `runGit`, with nothing asked of the remote: of `origin`'s default branch as the clone knows it, or else of the branch that the folder is
   on. The program gives back numbers, times and titles alone, so no words of a weak point reach the server.
3. **The last answers** (`readings.ts`), in the memory of the server: six programs at once at most, and none for what was read less than a minute ago.
   Nothing is kept on the disk.
4. **The server** (`serve.ts`, and `answer.ts` for what it says to a request, which starts nothing and is tested alone): the port is one that is
   free, the key and the ticket are 32 random bytes each, compared in constant time.
5. **The page** (`page.ts`, `page.css`, `words-en.ts`, `words-it.ts`): the cards of the drawing's page of the projects, with its colours. With one page
   there is no menu yet. While something is read the page asks to be loaded again every 2 seconds, by a header, and an address of its own that
   begins no reading.
6. **The command** (`open.ts`, `module.ts`): a small program starts the server on its own, waits until it listens and ends, so that a session goes on.
   Then the browser is given the file with the ticket.
7. **Without a session** (`launcher.ts`): `.cmd` on Windows, `.command` on macOS, `.desktop` on Linux. It runs a small script in the user's home
   directory, `.honsha-hub-portal.mjs`, which finds the installed `honsha-hub` in Claude Code's `installed_plugins.json`: the folder of a plugin has
   another name at each version. The server finds `honsha` in the same way where it is not on the PATH.
8. **The documents**, `sensitivePaths` of `honsha.json`, and what the tests of the whole ask of a new command.

**Assumed, and tried on Windows before this plan**: a server started so goes on after the command and after the session's call that began it.

**Set aside**: the server in the foreground, which holds a session or a terminal; a script in the page, which a page of one view does not need;
the key in the address, which stays in the browser's history; a file of the last answers, which would spare 6 seconds at each opening and keep on the
disk how many weak points there are.

**What could go wrong**:

- `installed_plugins.json` is Claude Code's own and may change its form: the launcher then says so, and a session still opens the portal. `claude plugin
  list --json` gives the same and is documented, but asks for `claude` on the PATH of a double click.
- A cookie of 127.0.0.1 goes to every port there: its name holds the port, and its path is a random one of that run, which another server is not asked for.
- The first opening shows how each project stands only after some 6 seconds; the names and the changes come first.

**Trials**, by the session: on Windows, the command and the double click with the person's own home, in light and dark, on a phone's width and by keyboard;
on Linux, the command in the tests' container, with a program in the place of the browser. Nobody tries macOS, nor a browser on Linux.

Of `honsha topics`: the cards code and security.

Writes: modules/portal/, modules/due/, base/, dev/, README.md, docs/reference.md, docs/project/architecture.md, docs/project/vision.md, docs/project/data-model.md, honsha.json

Approved: 2026-12-30, the whole plan, with the file to double click, and with the work 0003 merged before this one; and on the same day, that
how a project stands is read from `honsha upkeep` too, beside the doctor.

## Outcome

### What changed

`honsha-hub portal` opens in the browser a page with a card for each project of the home and one for the home: how many known
vulnerabilities, alerts, reviews due and open points each has, or that it is in order, its last three changes, and when both were read. What was not
read is not known, with why. The page is in English or in Italian, runs no script, and fills by itself. `--launcher <folder>` writes a file that opens it with a
double click, with no session. The escape of a page and the writing of a file for the user alone are in the base, for `due` and the portal.

Tried by the session on 2026-12-30:

- On Windows, with the person's own home and three projects: the command and the double click each opened the page in their browser, and the file that opens it was
  gone about half a second later. In the session's browser the page was looked at in light and dark, at 375 points of width, where nothing runs over, and its
  link was followed by keyboard alone. With no `honsha` on the PATH the page held the real state all the same.
- On Linux, in the container of the tests, with a program in the place of the browser and one in the place of Honsha: the command opened the page, and the file to double
  click was written. No desktop started it.
- With each of the server's four refusals taken out in turn, a test of `modules/portal/answer.test.ts` failed.

Of the criteria that the review could not verify from the code:

- 1: the trials above opened a real browser on Windows alone. That the server ends by itself is held by a run with a time of a few seconds, and nobody waited the hour.
- 10: with the real Honsha, on this project, both sources were read, and no file of the folder, of git's references or of its record of the last fetch had
  another size or time afterwards. The home was not measured so. In a clone made without some of its objects, whose default branch had a file that the clone lacked, as many
  objects were missing after the reading as before it.
- 11: the double click was tried on Windows alone.

### Deviations

- How a project stands is read from `honsha upkeep` too, and not from `honsha doctor` alone, as the entry and the plan's second step had it: the doctor says nothing of
  vulnerabilities, of alerts or of what is left open. The two run side by side, in 4 to 10 seconds for a project.
- Three programs of each source run at once, and not six of both: one that reads how a project stands runs two commands of Honsha's.

- A page that stays open leads to one that shows nothing of the projects and says how to open the portal again, some minutes before the server ends. The plan did not
  name it.
- `--launcher` refuses a folder that is in a repository, as `init` does, which the plan did not name: a pull can change the files there.
- `modules/backlog/look.ts` is changed too, and the plan's `Writes` did not name it: the check that the work 0003 made, of whether git can be kept from the remote, went to
  the base, since both sources of the portal go by it too.
- `knip.json` is changed too, and the plan's `Writes` did not name it: it has to know the programs that are started and not imported.

### Left over

- Nobody tried a macOS, a browser on Linux, or the double click on a desktop of Linux.

### Review

- Round 1, on b02a794: reviewer fail (7 medium, 7 low); security-reviewer fail (1 medium, 1 low); the checks failed
- Round 2, on f7f451e: reviewer fail (2 medium, 2 low); security-reviewer pass (2 low)
- Round 3, on 36cd3fe: reviewer pass (3 low); security-reviewer pass (2 low)
- Round 4, on f2be61e: reviewer pass (1 low); security-reviewer pass (2 low)
- Round 5, on 8a94e87: reviewer pass; security-reviewer pass (1 low)
- Round 6, on f53e6b7: reviewer fail (1 medium, 3 low); security-reviewer pass (1 low)
- Round 7, on 0c5cb4d: reviewer fail (1 medium, 2 low); security-reviewer pass (1 low); the checks failed
- Round 8, on 10febbe: reviewer pass (3 low); security-reviewer pass (1 low)
- Round 9, on cf62149: reviewer pass (3 low), 3 criteria not verified; security-reviewer pass (1 low)

What the last round left open, in the reviewers' words:

**reviewer**, findings:

> 1. [low] modules/portal/cards.ts:12 — `samePath` and `isFolder` look at each listed folder inside the server, at every load. Where a project is on a network disk that does not answer, the whole server waits for the system. `docs/project/architecture.md:129` says that the server asks this itself, so no document is untrue. It is low because I could not try how long a system holds such a question.
> 2. [low] modules/backlog/look.ts:5 — The plan's `Writes` names neither `modules/backlog/`, whose `look.ts` and `look.test.ts` the change touches, nor `knip.json`, changed at lines 10, 11 and 14. The move of `refuseToFetch` to the base follows the project's own rule for what two modules use, and nothing goes wrong by either.
> 3. [low] modules/portal/look.ts:53 — `refuseToFetch` asks through `runGit`, which throws where the folder's own `.git` sets an alias, a credential helper or a proxy (`base/git.ts:114`). So how such a project stands is not known on the page, while `honsha-hub status` runs Honsha there (`base/report.ts:142`). The case is a listed project in which the person sets one after `projects add`, which would have refused it. The page says why and counts nothing, so no result is wrong, but the comment at `modules/portal/look.ts:47` and `docs/project/architecture.md:134` give a clone that lacks objects as the only reason.

**security-reviewer**: what it left open is not written here, since anyone can read this repository (`public` in `honsha.json`, or in the one merged before it). Its report is kept on the machine that ended the change, in the plugin's folder inside git's own: `review/0004-portal/security-reviewer-report.md`.

### Verification

- gitleaks: no secret in the change's commits
- `pnpm check`: passed
- `node dev/tests.ts`: passed
- `verify` took 1m 43s, on the machine that ran it
- coverage: the tests run 98% of the 1388 lines that the change adds and the coverage report counts, and the profile asks for 90%; not in the coverage report, which names other files of their kind: `base/markup.test.ts`, `modules/backlog/look.test.ts`, `modules/portal/answer.test.ts`, `modules/portal/changes.test.ts`, `modules/portal/honsha.test.ts`, `modules/portal/launcher.mjs`, `modules/portal/launcher.windows.test.ts`, `modules/portal/look.test.ts`, `modules/portal/open.windows.test.ts`, `modules/portal/page.test.ts`, `modules/portal/readings.test.ts`, `modules/portal/standing.test.ts`, `modules/portal/words.test.ts`
- changed since the plan was approved, in commit c07f56b: Plan
- criterion 1, not verified by the review: not verifiable from the code — By reading, a small program starts the server on its own and ends (`modules/portal/begin.ts:23`, `modules/portal/open.ts:27`), and the server ends 60 minutes after the last request that it let in (`modules/portal/serve.ts:92` and `:99`, `modules/portal/open.ts:15`). Both messages name the file to open by hand (`modules/portal/open.ts:38` and `:39`), and real runs with a stand-in for the browser hold all this (`modules/portal/open.windows.test.ts:111`, `:206` and `:215`). What I could not see is that `rundll32`, `xdg-open` and `open` do open a browser: the proof would be in the trials that the plan names.
- criterion 10, not verified by the review: not verifiable from the code — Before either source is read, each git that the program starts is told to ask no remote, and a clone that lacks objects is not read where git is too old to be told so (`modules/portal/look.ts:51` and `:53`, held by `modules/portal/look.test.ts:18` and `:23`). The portal's own code writes nothing in a project or in the home, and a run with a stand-in for Honsha leaves both folders clean (`modules/portal/open.windows.test.ts:165`). What I could not see is what `honsha upkeep --json` and `honsha doctor --read-only --json` write or fetch by themselves, and that they hand that variable on to their own git: the proof would be in Honsha's repository, or in a real run with the state of a project held before and after.
- criterion 11, not verified by the review: not verifiable from the code — The form for each system, the refusal of a file that is not its own, and the search for the installed version are there (`modules/portal/launcher.ts:64` and `:70`, `modules/portal/launcher.mjs:21`). The new escape of a desktop entry gives, sign by sign, the same text as the one before it, and `modules/portal/launcher.windows.test.ts:40` holds all five signs, the backquote now among them. A test runs the file of Windows and, on Linux, its script alone (`modules/portal/launcher.windows.test.ts:94`). That a double click opens it on a Linux desktop or on macOS I could not see: the proof would be a trial, and the plan says that nobody tries macOS.

Verified on commit cf62149 by `honsha work check`, and closed on 2026-12-30 by `honsha work close`.
