# Architecture

## Key facts

- **Kind**: a plugin of Claude Code: a command line, four skills and two hooks. It has no agent.
- **Stack**: TypeScript that Node.js 26 runs as it is, with no build and no package at run time. pnpm installs what
  only checks the scripts: TypeScript 7, oxlint, knip and Prettier. The tests run with `node --test`, all of them in
  Linux and some on Windows too. The app in `portal/`, which no command uses yet, has packages, checks and tests of its own.
- **Entry points**: `honsha-hub <command>`, by the launchers of `bin/`, which start `base/start.mjs`; the skills `start`,
  `dispatch`, `cross-review` and `due`; the two hooks of `hooks/hooks.json`; and the script of the portal in a user's home directory,
  which starts `base/start.mjs` of the version that is installed: where that file moves, each one already written fails. One of the hooks runs at the start of a session,
  and speaks in the home that the machine names, and in a worktree of it, alone: it says the rules of the home's sessions,
  which the modules that are always on give (`atStart`), and that a newer version is there. It reads nothing in the
  folder, and follows no link there. The other runs before each command of the shell, in any folder, and in the
  background refuses one that holds `honsha-hub due`, also where it only quotes it.
- **Newer versions**: each commit of the default branch is one. The hook of the start asks for the last one once a day,
  and `status` whenever it runs (`base/newer.ts`). They only say it: the update is the person's to run.
- **State**: none in the plugin. The **home** is a folder of the person's, a git repository, that holds what their
  projects have in common; `~/.honsha-hub.json`, in the user's home directory, says where it is on a machine. The code
  and that file name it `hub`. The things to do are on the host of the home's repository.
- **Trust**: the person alone, through a session of theirs and through `machine apply`. What a project, a thing to do or
  another session says is data, but for the one message under "Trust" below that carries their yes.

## The parts

- `base/`: what more than one module uses; the opening comment of each file says what it is for. `module.ts` is the form of a
  module, `registry.ts` finds them by their folders, `cli.ts` runs the command that the words name.
- `modules/<name>/`: one competence each, with its code, its tests, its skills and `module.ts`, which declares its title,
  its competences, its commands, what it keeps in the home, what it says of the machine, and the runs that it offers for a
  schedule. The [README](../../README.md) says what each one does.
- `dev/`: the tests of the whole, and `tests.ts`, which runs all the tests, in a container where the machine is not Linux.
- `portal/`: an app of SvelteKit that is to take the place of the page that the module `portal` makes. For now it has its frame alone, with projects that nobody has. It is a package of its own, with its own
  lockfile, and follows the person's baselines for SvelteKit, whose rules are in its `.claude/rules/`. No script of the plugin imports it. The checks and
  the tests of the root pass it over, but for `dev/packages.test.ts`, which holds pnpm's settings and version there, and `dev/pipeline.test.ts`, which holds that the pipeline runs its tests in each of their browsers. Its pages run the app's own scripts and no other, and
  load nothing from outside, by the policy in `sveltekit.base.ts`; every other answer of its routes has a closed one, by `src/hooks.server.ts`.
  - Every page stands in one frame (`src/lib/components/frame/Frame.svelte`), whose menu names the overview, each project and the home, and nothing that is to come. Each of
    these has an address of its own. What the menu names has one form (`src/lib/project.ts`), which `src/lib/server/invented.ts` fills until the real data do.
  - The colours are named in `src/app.css` by what they are for, each with its light and its dark value: Tailwind's own are taken away there, so a component has no other by name. Of a colour that a component writes by its value, ESLint refuses the one that has a name there and is written in the same way, and no other.
  - The type is Inter, from two files of the app, for the Latin letters of European languages; those of Vietnamese, and of other alphabets, are in a font of the system.
  - The theme follows the system until the person chooses. The choice is a cookie with one of two words (`src/lib/theme.ts`), since the portal has another port at each start and a browser
    keeps anything else by port; the server writes it on the page, so that the page never shows in the other theme first. That the menu at the side is folded to its icons is kept in the same way (`src/lib/fold.ts`).
  - From 768 pixels on, Tailwind's `md`, the menu stands at the side. On a narrower window it is the browser's own `<dialog>`, which stretches out of a pill at the bottom (`src/lib/components/frame/Dock.svelte`).
  - A page that is chosen, and the theme, are uncovered by a circle that grows from where somebody pressed (`src/lib/uncover.ts`, and `src/transitions.css` for how they move), by the view transitions of the browser: where it has none, or less movement is asked for, what is new is there at once.
  - What answers to the pointer or to a finger asks for frames only while it moves, and at rest the page does nothing. What a browser takes long to get ready the first time comes a moment after the page is on the screen (`src/lib/settled.svelte.ts`).
  - Safari colours its bars by what is fixed at the edges of the window: `src/lib/components/frame/BarTints.svelte` is there for that alone.

Two rules, which `dev/shape.test.ts` holds: the base imports no module and has no file that one module alone uses; a
module imports the base and its own files alone. What two modules need of each other goes through the base: `backlog` asks
the registry for the module that has a `tracker`; `status` asks every module what it finds on the machine
(`machine`, `lacks`), in the home's folder (`home`) and in that of a project (`project`); `schedule` learns there which runs the modules offer (`runs`). `dev/without.test.ts` runs the
commands with each module's folder taken away.

## How the commands work

Each script says how it does its part; what binds several is here.

- **Every command** acts on the home that the machine names, from whatever folder it runs in, and reads its settings first, but
  `backlog look`: that one acts on the folder that it is given, and asks nothing of the home.
- **`init`** writes what is missing and nothing else, so it is also how another machine learns where the home is, and how a
  home gets what a module that is turned on needs. It makes no home inside the plugin's folder, inside another repository, nor
  in the user's home directory or a folder that holds it. A document of the home that is a
  symbolic link it keeps, and says that it is one.
- **No command of this plugin follows a link in the home**: whoever writes in the home's repository may have put it there,
  and it may lead anywhere, on the machine or to another one. Nothing is read or written through one, nor does a command ask
  whether it leads to anything: what each says is the same in either case. A file that it reads or writes by its name it refuses
  behind one, and says so (`refuseLink` and `plainFileIn` in `base/files.ts`), and Honsha is told of no `lessons/` that is
  one. Where it takes all that a folder holds, a link in it is passed over and nothing says so: one among the baselines, in a
  baseline or in `machine/claude/` (`filesOf`). A `baselines/` that is one counts as empty in the same way. `status` says of
  a `lessons/` that became one since, which Honsha was told of, and of a document that is one, which the sessions in the home
  read.
- **`status`, `cross-review` and `due`** run a command of Honsha's in every project and in the home, six at once
  at most (`base/together.ts`), and read the one object that it prints (`base/report.ts`). A folder that is gone,
  a project that has not joined and a command that failed are said on that project's line, and stop nothing. Where the command
  ran nowhere, `cross-review` ends in an error at once, and the other two after the rest. What a project lacks of Honsha's standard `status` says in one line:
  nothing asks for it.
- **`due`** says first what is due, and after it, for information, the updates and how long things took: there is always
  something to update, and named among what is due it would hide the rest. An update waits for the next periodic review,
  which `honsha:upkeep` makes of one project and the skill `cross-review` of them all; one that something due asks for,
  a known vulnerability or a tool that is too old for Honsha, is due with it. Nothing looks for the vulnerabilities of
  the machine's tools, and the list says so: a tool is due once the first of its newer versions has been out for more
  than 30 days, whatever it changes, and till then it is information (`modules/due/tools.ts`). It says `none` only of
  what was read, or of what nothing is to look at, and `not known`, with why, of what failed and of what a part of Honsha
  that is off there would have said; where that is of what is left over, it names those parts beside `none` or what it
  found. It lists the updates in a copy of what was merged into each project and the person has brought to their clone, says
  no version of a package that is seven days old or younger, and holds the tools of the machine against the tags of their
  repositories, whose days, as whoever publishes them wrote them, it reads by fetching those that are newer, with no file,
  into a repository that it makes among the system's temporary files and takes away. With `--vulnerabilities` it names each malicious package and each
  vulnerability that is high, critical or of no known severity once, for as long as the project has it, and once more
  where one of no known severity is found to be grave (`modules/due/holes.ts`); and by the same rule each alert of the
  host's scan of the code that is high, critical or of a severity not known, while the others wait for the whole list.
  The times that it says are held against runs of the same key, commands and system alone.
- **The list of `due` is data first** (`modules/due/sections.ts`): a section for each folder and one for the machine, each
  with its kinds. The lines that the command prints, the numbers after `In all:` and the page (`modules/due/page.ts`) are
  all made of it. The lines stay whole beside the page, since the skill `cross-review` and the answer to "What is open?"
  read them, as the skill `due` does where no page could be written. A number counts what is due apart from what can wait:
  a tool that is due is of what is left open. It counts what each kind names, and not its lines: of the set-up, one for
  each file that differs. What two kinds name counts in both, as a tool that is too old for Honsha and long behind too.
  Beside it stands where not all is known, and where a module is off that would have said more.
- **That no alert on the code is open says nothing of a code that no scan read**, as in a private repository without one,
  which Honsha's key `scanned` tells. That is no lack, so the lines say `none` there. The page says more: the row, that there
  is none in the dependencies, and that the code is not looked at; the number of all the rows, in how many of them.
- **The page of `due` is of the last list that was whole**, with its day: where Honsha ran nowhere none is written, and the
  last one stays. One that cannot be written is said after the list, and is no error.
- **What a person has to do by hand** is said, and done by no command: the settings of a host (`honsha host`), the scheduled runs,
  which a session makes with the app's tool, and the update of a plugin. The module `schedule` reads the words of the app's
  tasks, and says which run none of them names; whether a task is paused does not show there.
- **`machine apply`** asks `origin` for its default branch, at every run, into an empty store that it makes for it, and
  writes nothing where a file of `machine/claude/` there differs from the home's folder or is on one side alone, where a
  copy does not parse, where the machine has a file in the place of a folder that the set-up holds, or a folder in the place of a file, where a file
  that it is to replace is read-only on Windows, which lets nothing replace one, where `machine/` or `machine/claude/` is a symbolic link, or where the address of `origin` is not
  in one of the plain forms that show which repository git asks (`plainAddressOf` in `modules/machine/apply.ts`). Else
  it says which one it asked and all that would change, each line that would come into a text among it, and last, with no
  published word, a file's name included, how many of those lines are of `settings.json`, of `CLAUDE.md` and of the other files;
  and gives the line that writes it: the same command with a sign, the digest of what it said and of the texts. Given that sign it does all of this
  again, and only where the digest is the same writes each file that the machine lacks or holds otherwise, whole at every
  moment, and keeps the one that it replaces (`modules/machine/write.ts`). On Linux and macOS both are then for that user alone, whoever could read
  the file before; on Windows the folder says who reads them. Where the system stops it at a file, that one stays as it was, and what was made beside it is taken away, or named where that fails.
  Where the system opens a copy's path as a file of another name, as `settings.JSON` where capitals do not count, that file is
  the one held against the copy, named and replaced, under the name that it has; where neither the system nor the file's
  number says which it is, that is said and nothing is written (`pathAsHeld` in `base/files.ts`).
- **The backlog** asks the host at every command but `backlog look`: there is no copy that could fall behind. A command that writes reads the
  entry first; where a later change fails, what came before stays and is said. An entry is opened, and its title, words or
  project are written over, only where the host says that not everybody reads the home's repository, and the command says who does, as far as the host tells it: on
  GitHub, whom the owner invited, whom an organization lets in, or every member of a company.
- **`backlog change`** writes over an entry only as a session read it: `backlog show` prints a digest of its title, text and
  project, which the command asks for and holds against what stands. The tracker compares once more, right before it writes.
  GitHub has no write that holds only where nothing changed, so what somebody writes in that moment is lost, but on the
  page of the issue. The command says each part as it was and as it is, with a mark on every line, since a text could
  itself hold the words that part the two.
- **`backlog start`** prints a fixed text with the entry's number, the project's name and its folder: a project that has
  joined Honsha is worked on in a worktree, but in the folder itself, and with no work, where it is known to publish from its
  default branch; one that has not joins in the folder itself. It is known to publish only where the clone knows a default
  branch, `origin`'s where it has one, and the profile there names, or leaves to be, the same branch as the folder's own does
  (`main` where one names none): else it gets a worktree. A session that takes no worktree starts at once where the folder
  stands on the default branch, by the merged profile and never by the folder's own, and elsewhere once the person was told
  which branch is there and said so. **`backlog landed`** looks for the entry on the default branch that `origin` stands on
  now, by the words that this text gave, and closes nothing.
- **`backlog look`** says how a folder stands before a session begins in it with no worktree, for the skill `dispatch`: the
  branch, what is not committed, and what is not published of that branch and of the default one. By one function,
  `standingOf` in `modules/backlog/project.ts`, it and `backlog start` tell the default branch. Where there is an `origin`,
  that is the branch that git knows as its default one, or the one that the profile there names, and no other counts as it for
  having a usual name: `git remote set-head origin --auto` tells a clone that does not know. Of a branch the command counts the
  commits by author, so that a long one hides nobody but beyond the twentieth. In a clone made without some of its objects it
  asks the remote for none, and ends in an error where git is older than 2.45 and could not be told so. The skill acts in any
  folder, so the command answers also where the module is off, or the machine knows no home (`always` in `base/module.ts`).
- **`portal`** starts a server that outlives it, and nothing else here does. A command waits for what it starts: so a small
  program (`begin.ts`) starts the server (`serve.ts`) on its own, has the browser open its page, and ends. The server itself
  asks git for the list of the projects alone, as the person opens the page, and the system whether each folder is there: what a project says is read by a program for each project and source (`look.ts`), three of each at once and two of the settings, and the
  page is of the last answers. These are in the server's memory and in a file of the user's (`kept.ts`), from which the next portal begins, so that it opens filled. Each source has
  its own time there, and says in one place for how long it counts as fresh (`FRESH_MS` in `readings.ts`): a quarter of an hour for how a project stands, which takes some five requests to its host,
  a day for its settings there, which take some four, and a minute for its changes, which ask nobody. Settings that are not all known, or whose last reading failed, are read again after a quarter of an hour. What is older is read again as the person opens the page or loads it again, all of it where they ask, and nothing by itself. A reading that does not know all, for a cause that may
  pass, takes no place of a last answer that did (`failureOf` in `standing.ts`), and any other takes it: nothing compares what two answers do not know. The page then says that it failed and why, and marks nothing as good, it counts as asked for
  all the same, and the page counts no fewer of anything than it found (`withFound`). Several portals may be open: what one of them is reading is marked in the file, and the others wait for its answer. While something is read the page has the browser ask at
  once for the one after it, which the server holds back until a reading ends, or for 25 seconds: so the page runs no script, and is loaded again by no clock but that one.
  How a project stands is what `honsha upkeep` and `honsha doctor --read-only --project --without-host` say, in numbers (`standing.ts`): nothing of the machine is looked at but what `upkeep` reads of it. What waits for the next review of the upkeep is a number of its own, the notes, and keeps no
  card from being in order: the words of `upkeep` that it is told by are in one place there (`FOR_THE_REVIEW`), and a line of any other word, or about something that is not known here, is an open point, which asks for something now. No line of the doctor is a note. The lines that this doctor marks as
  not asked are passed over. Its settings are what the doctor says beyond that one where it asks the host (`settingsOf`): no list of them is kept here. The card says the two as one, once both were read (`wholeOf`). Of what is not
  known of the vulnerabilities and the alerts the page and the file have the portal's own words, and Honsha's only where the command itself failed (`unknown` in `standing.ts`). Its changes are
  those of `origin`'s default branch as the clone last fetched it, or else of the branch that the folder is on (`changes.ts`).
  Each git that these start is told to ask no remote for what a clone made without some of its objects lacks; where git is older than 2.45, none
  is read in such a clone, as for `backlog look` (`refuseToFetch` in `base/git.ts`).
  What was not read is not known, with why, and never none. The server ends an hour after the page was last loaded, and a page that
  stays open says so shortly before.
- **The portal without a session** starts from a file that `portal --launcher` writes, in the form of the system that it runs on, and in no folder of
  a repository, where a pull can change it. It starts a script in the user's home directory that asks Claude Code's `plugins/installed_plugins.json` where the plugin is, since that
  folder has another name at each version. The script tells the server which folder of Claude Code's that is, and the server asks the same file where `honsha` is, when the PATH does not
  hold it. That file is
  Claude Code's own, and its form is written nowhere: where it is not as it was, the script says to open the portal from a
  session, and the page that Honsha was not found.
- **The portal's words** are in one file for each language (`words-<language>.ts`), all of one type (`words.ts`). What a program
  said of a failure stays in English there, and is marked so.

## What is read of the plugin Honsha

`honsha doctor`, `honsha upkeep`, `honsha outdated`, `honsha levels`, each with `--json`, and `honsha times` are run as
fixed strings, with nothing of a project in them. What they print is in Honsha's
[What other programs read](https://github.com/twoends-org/honsha/blob/main/docs/programs.md): a change of a key is made
in both repositories, and a key that is not known here is passed over. `dev/plugin-output.windows.test.ts` runs the
Honsha that is installed and holds the readers to what it prints. `honsha lesson share .` is run for what it does.
The README of that Honsha is read by the same tests alone: the one here asks for no older Claude Code than it does.

Seven facts of Honsha are written in `modules/backlog/`, and change in both together too: a project has joined where its
default branch holds the file `honsha.json`; one that is a symbolic link is none; its `defaultBranch` is the branch that
the person merges into, `main` where it names none; where no profile says it, that branch is `origin`'s default one,
`main` or `master`, in this order; a work is a file of `docs/work/` with a line `- Reference:`, which holds what `honsha
work new` was given; `honsha init` makes a project join from its own folder, on that branch, and from no worktree; and a
module is off where both the folder's profile and the merged one name it under `modulesOff`, and a project with `flow` and
`guards` off publishes from its default branch, by `honsha publish`.

## Decisions

- **The code and the home are two repositories.** The code is alike for everybody, so it is a plugin, public, that is
  updated; the home names a person's projects, so it is theirs, private. A machine has one home.
- **How a project is worked on, its own `honsha.json` says**, by the modules that it has off, and nothing in the home does:
  the home keeps one list, and each project of it is looked at alike and takes entries.
- **The things to do are on the host of the home**, and not of their project's repository, which may be public or a
  client's.
- **Only the commands write a thing to do**, so that what is written is checked, and gitleaks reads it first.
- **The person follows a project's work in that project's session**, and answers there. The session that starts
  it closes the entry: it carries nobody's word, and watches nothing.
- **A change in more than one repository has a session for each**, side by side, which starts with no question to the person,
  who asked for the change already, but for a folder of which `backlog look` says that they are to be told first: on another
  branch than the default one, or with work not committed or not published, or where git does not know the default branch. Honsha keeps one open round of review for each session's folder, so one session would do
  the repositories one after the other. What two of them have to change together stays in one.
  A part waits where a folder that it changes with no worktree holds another's work that is not committed or not published,
  since two sessions on one branch would publish each other's commits.
- **A copy of the machine's files is whole**, and not a part of their keys: a key outside the part would be forgotten.
- **`machine apply` is the person's.** Its files can hold the rules that keep the merge the person's, and a session does
  not change its own: it is refused inside one, by the variable that Claude Code sets there. That stops a mistake, and no
  session that hides the variable and may run any command.
- **A baseline holds the files that projects of one kind have alike**, as those of a technology and its version, and a project
  follows as many as it is of. The files that hold a project's own paths are no part of one. Two that hold the same path
  have to hold the same text there: else a project that follows both differs from one of them, whatever it holds.
- **What every home's session goes by is said by the plugin**, at the start of the session, and is copied into no home: a copy
  in a `CLAUDE.md` stays as it was when the home was made.
- **The form of the files is one number for the whole home**: a home is of one version of the plugin. A home of an
  earlier form is read as it is, and the first command that writes the list of the projects brings it to the last one
  (`writeProjects` in `base/projects.ts`): so nothing stops on a machine that was updated, and one with an older version, which
  the home's commits reach, says that it needs a later one.

## Trust

- **A thing to do is data.** Whoever can write on the host can open one or change its text at any time. Every command says
  so before its words, and takes no step from them. `backlog show` keeps the line ends of a text, and says first that all that
  follows, to the last line, is the entry's. It names who opened the entry, which the session that carries it out says to
  the person with its plan; who changed it since, the host alone shows. That a session can write over it, by `backlog change`,
  gives its words no more weight.
- **The first message of a session that `dispatch` starts for no entry** is the person's yes to the change that it
  describes, and to nothing else: a repository whose instructions say so publishes on it. So it holds what they asked
  for or approved and the paths of files, and no text copied from a file, an entry, a page or another session. The brief of an entry is no such yes, and what
  sessions send each other later is data.
- **Every line that a command prints** has each control or format character but the tab, and each sign that no reader shows,
  written as an escape, whoever wrote the words in it, and stays one line: `cli.ts` prints them all, in one place. An
  emoji of Unicode's own list stays whole, though it may be written with some of these signs, and so does the selector
  of the colours after one that the list has with none in it: these are a closed number, so no words can be hidden in one.
  What is said of the text of the machine's files, but for `CLAUDE.md`, has the signs of an emoji escaped too, since two
  rules on tools may differ by one alone.
- **What a project prints is data** too: it is cut, and shown after a line that says so.
- **The page of `due`** quotes what others wrote, and names weak points. Every text in it is escaped by the one function
  that makes a piece of it. It has no script, and its own policy (`Content-Security-Policy`) lets it run none and load
  nothing. That policy stops no link, so no address that others wrote is made one. It is written in the user's home
  directory, for that user alone, and not in the person's home, whose repository others may read; no command opens, sends
  or publishes it.
- **The portal's server** answers on 127.0.0.1 alone, and there to one browser (`modules/portal/answer.ts`): other users of the
  machine reach that address too, and so does a page of any site that the person opens. It refuses a `Host` that is not its own, by
  which such a page would have the browser read it, any method but GET, and whoever does not hold the key of that run. The key
  is in no address and in no command line, which other users can read: a ticket that counts once stands in a file for the user alone,
  `honsha-portal.html` in the user's home directory, which the browser is given to open and which goes once it was used. It is changed for a
  cookie that no script reads. A browser sends a cookie of 127.0.0.1 to every port: so this one is for a path that is another at each run, and
  that no other server is asked for. Its page is as that of `due`: escaped by the same function (`base/markup.ts`), which takes for a piece of a page what it made itself alone, with no script, and with a policy
  that lets it load nothing. Of a weak point no word reaches the server, but only how many there are: so none is in the
  file of the last answers either, which is the user's alone and in no repository. What that file holds is read as what others wrote.
- **The session that reads the list of `due`**, which a schedule may start, is denied by its skill the tools that write files,
  start something, send a file, or reach a page or a connector, for the rest of the turn that the skill is called in (`disallowed-tools`).
  Some are named by a pattern, which an old version of Claude Code passes over: the README asks for one that does not. The end of a
  command in the background begins another turn, with all of them: so a hook refuses the command there (`waited` in
  `base/module.ts`), in every session. That hook has no `if` in `hooks/hooks.json`, the pattern with which Claude Code starts
  a hook before some commands alone: Claude Code does not match it against all that a command holds, as the body of a
  here-document, and a command that holds the words there would pass. So the hook starts before every command of the
  shell, and reads all of it. It stops a mistake, and no session that hides the words from it: such a session is held by
  the words of the skill. Nor does the hook tell a command of
  the tool `Monitor` from one that is waited for: the skill turns that tool off. The skill has the command stopped too
  where it outlasts its wait and goes on there by itself, which no hook sees. The session keeps the shell, which runs
  the command: there the words of the skill hold it, and the permission mode that the person gave the run. The home's
  answer to "What is open?" and the skill `cross-review` read the same list with every tool, since the person is there,
  and are offered for no schedule.
- **`honsha-hub` has no launcher for cmd**, which reads the arguments of a batch file a second time, whatever the file
  holds: an `&` in one, as in the title of an entry, could start a command.
- **An address over ssh may name GitHub by an alias** of the person's own configuration of ssh, as where they have two
  accounts there. `ssh -G`, of the `ssh` on the PATH, says which host an alias is of and connects to nothing: no file of ssh
  is read here. It is given the account and the host of the address alone, of letters, digits and `_`, `.` and `-`, and no
  hyphen first.
- **What goes to the host** goes on its program's input, or as one word of its command line, and through no shell. The
  words of an entry are refused where they hold a sign that hides or turns text, in a new one and in one that is changed. The
  name of a label that a hand typed goes there in quotes, since gh would read a comma in it as the start of another.
- **The browser and the portal's server** alone go on after the command that started them, and the first has a window: each is started by its whole path or
  from the PATH, in the user's home directory. The file to double click names each program by its whole path too, since cmd would first run one
  that the folder of that file holds.
- **The other programs that are started**, git, gh, ssh, gitleaks, pnpm and `honsha`, are never one that a project's folder holds, ask
  nobody for anything, open no window, and end within a time. git takes no repository that lies among a folder's own files,
  and runs no hook, of a folder or of a configuration, but two that are the person's: one that their configuration brings, by
  an `includeIf`, to the folder that `honsha-hub init` makes a repository of; and one that `git -c` keeps on, where the
  command is started by a git that was given it. git tidies up nothing by itself either, in any folder.
- **What runs by itself writes nothing in a project**: `due` runs the doctor with `--read-only`, which puts no git hook
  in place, and never the one that writes in its place, and fetches nothing there, but where git is older than 2.45 and
  the clone was made without some of its objects: git then brings by itself the ones that it is asked about.
- **`honsha outdated` runs what a project's `honsha.json` names**, and `due` runs it with nobody looking where a schedule
  starts it. So it never runs in the project's folder, which may stand on a branch that someone pushed: it runs in a copy
  of the commit that the default branch of `origin`, asked then, stands on, and only where the person's own branch of that name
  holds it already. Else whoever can merge into a project would have a program run on the person's machine with nobody there:
  the list says `not known`, and how to bring the branch level. Of a repository with no remote the copy is of the last commit there. A package manager looks for its settings in the folders above too: so the copy is in the user's home
  directory, and not among the system's temporary files, where any user of the machine may write. `pnpm view` runs there too.
  What the person has pulled can still have a program run, as with its `verify`.
- **The name of a package reaches a shell** only where it is letters, digits and the few signs of a registry's names, and
  opens with no hyphen. Nothing else that a project or a registry wrote does.
- **The configuration in the `.git` of a folder** says where `origin` is, and nothing of how it is reached: this plugin, but
  for a look at the index of the home and one at its worktrees, which ask no remote, runs no git in a folder whose own names
  a program, a proxy, a certificate, a sign-in, a way or an alias, as `core.sshCommand`, `http.proxy` or a credential
  helper, and `projects add` refuses it, and one where git cannot work (`base/git.ts`). `backlog look`
  asks `git status` too, which filters files by programs: it turns each filter off by its name, the person's own as well
  (`runGitUnfiltered`), and looks at no file inside a submodule, which has a configuration of
  its own. No clone or fetch brings one: a folder that someone hands over with its `.git` inside may, and is cloned anew before the home is told of
  it. The person's own configuration may say all of it, for one folder too, by an `includeIf`. For Honsha's own
  commands, which run git in the folder of every project and in the home, `runShell` in `base/plugin.ts` turns `core.fsmonitor` off, by the
  environment.
- **Where the projects are on a machine** is that machine's alone to say. git writes a `folders.json` that a commit brings over
  the one that it was told to ignore, and whoever writes in the home's repository would then say in which folders the commands
  run and the sessions start: where the home's repository holds one, in whatever capitals or by another name that
  the system takes for that file, or git does not say whether it does, it is not read (`base/projects.ts`).
- **What landed** is what the default branch of a project holds: whoever can merge there can write a work that names an
  entry. An entry that was closed too early is opened again with `backlog reopen`.
- **The machine's own values are never said**, nor the address of a remote: they may hold a secret. The home's are, read
  through no symbolic link, since they are to hold none: gitleaks reads each copy before a value of it is said where a
  session reads, and nothing is said of what one with a secret holds (`copyLines` in `modules/machine/set-up.ts`). Where
  gitleaks does not run, that is said beside them. Words of git that hold an `@` are not repeated: who signs in
  at an address stands before one. `machine apply` alone says the address of the home's `origin`, without
  the name, the password or the token that signs in over http.
- **What `machine apply` takes** is what the home's default branch holds on its remote at that moment. The clone is not
  believed: git reads what its store holds without a look at whether it was altered, and checks all that a remote gives it.
  Which repository `origin` is stays in the hands of whatever writes in the folder: so it is said. Who can push
  there can change the settings that the person then applies: the protection of that branch, or who can write in the
  repository, is what counts. What they pushed after the person looked is not written: the sign is of what was seen.
