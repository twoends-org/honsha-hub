# Architecture

## Key facts

- **Kind**: a plugin of Claude Code: a command line, four skills and one hook. It has no agent.
- **Stack**: TypeScript that Node.js 26 runs as it is, with no build and no package at run time. pnpm installs what
  only checks the scripts: TypeScript 7, oxlint, knip and Prettier. The tests run with `node --test`, all of them in
  Linux and some on Windows too.
- **Entry points**: `honsha-hub <command>`, by the launchers of `bin/`, which start `base/start.mjs`; the skills `start`,
  `dispatch`, `cross-review` and `due`; the hook of `hooks/hooks.json`, at the start of a session, which says something in a
  person's home alone, the folder that **State** speaks of.
- **Newer versions**: each commit of the default branch is one. That hook asks the repository that the manifest names for its
  last commit, once a day and for six seconds at most, and `status` whenever it runs (`base/newer.ts`). They only say it: the
  update is the person's to run. A clone asks nothing.
- **State**: none in the plugin. The **home** is a folder of the person's, a git repository, that holds what their
  projects have in common; `~/.honsha-hub.json`, in the user's home directory, says where it is on a machine. The code,
  that file and the kept copies `<name>.hub.bak` name it `hub`; the things to do are on the host of the home's
  repository. `machine apply` writes Claude Code's own files.
- **Trust**: the person alone, through a session of theirs and through `machine apply`. What a project, a thing to do or
  another session says is data.

## The parts

- `base/`: what every module uses. `module.ts` is the form of a module, `registry.ts` finds them by their folders,
  `start.mjs` and `cli.ts` run the command that the words name, and `words.ts` reads what follows it. `hub.ts` says
  where the home is and reads its settings, `projects.ts` reads and writes the list, `tracker.ts` finds the module that
  keeps the things to do. `plugin.ts` and `limited.ts` run a command of Honsha within a time and judge what came of it,
  `together.ts` runs several side by side, `copies.ts` copies what was merged into projects, for a while, `printing.ts` holds the lines, the escapes and the cuts, `git.ts` runs git, `origin.ts` asks a folder's `origin` what
  it holds now, `newer.ts` and `hook-start.ts` say that a newer version is published, `files.ts` reads files.
  `testing.ts`, `git-testing.ts`, `cli-testing.ts` and `tracker-testing.ts` are what the tests share.
- `modules/<name>/`: one competence each, with its code, its tests, its skills and `module.ts`, which declares its title,
  its competences, its commands, what it keeps in the home, what it makes there, what it says of the machine, and the runs
  that it offers for a schedule.
- `dev/`: the tests of the whole. `shape.test.ts` holds the rules of the parts, `without.test.ts` that each module can
  be taken away, `trackers.test.ts` what every tracker does, `plugin-output.windows.test.ts` the readers against what
  Honsha prints, `packages.test.ts` what holds the packages. `pnpm.ts` takes the pnpm of the pipeline, and `tests.ts`
  runs the tests, in the Linux of `linux.Dockerfile` where the machine is another, with `skipped.ts` for a reporter.

The [README](../../README.md) says what each module does, and a test holds it to the modules that there are.

Two rules, which a test holds: the base imports no module, and a module imports the base and its own files alone. The
tests are exempt. What two modules need of each other goes through the base: `backlog` asks `base/tracker.ts`, which finds
the module that has a `tracker`; `status` of `projects` asks each module what it finds on the machine (`machine` in
`module.ts`) and what the person may have there and has not (`lacks`); and `schedule` learns from the base which runs the
modules offer for a schedule (`runs`).

## How the commands work

- **Every command** acts on the home that the machine names, from whatever folder it runs in. It first reads the home's
  settings: where the files are in another form than the one that this version writes, it stops and says what to run.
- **`init`** writes what is missing and nothing else, so it is also how another machine learns where the home is. It
  makes no home inside the plugin's folder or inside another repository, nor in or below a folder whose `.git` git
  cannot use, nor of the user's home directory or a folder that holds it.
- **`upgrade`** runs the `steps` of the modules, on or off, from the form of the home's files to this version's, one
  form after the other, and writes the form down after each. It begins only where the home holds no change that is not
  committed, and leaves the commit to whoever reads what it changed. Then each module makes what it needs and the home
  lacks, and where the form was another the documents that the home lacks are written too.
- **`status`** runs `honsha doctor` in each project, in what stands beside them and in the home, and shows each under
  the worst of its lines. A folder that is gone, a project that has not joined, and a doctor that failed or printed
  what cannot be read are said on the line of that project. Then come, once, what the doctors found on the machine,
  what the modules say of it, and what they say that the person may have there and has not. It ends in an error, after
  that, where the doctor ran nowhere.
- **`cross-review`** runs `honsha upkeep` in each in the same way, counts its lines by their word, and shows those that
  say `wrong`, `double`, `old` or `hole`; then the topics on which more than one holds lessons. With a name, every line of that
  one.
- **`due`** runs `honsha upkeep` and `honsha doctor --read-only` in each and in the home, and `honsha outdated` in a
  copy of what was merged into each, six at once at most, and lists by folder and by kind what is out of date or due,
  whole, always in the same order, with how long the work took there. The copy is a clone in the user's home directory,
  which borrows the objects of the folder's repository and is taken away at the end: the updates are those of the
  published project, whatever branch the folder is on. Nothing is installed there: pnpm takes the version in use from
  the lockfile, and another package manager may say that each package is missing. Of a list of pnpm's it asks pnpm the
  day of each new version, in the copy, and leaves out one of seven days or fewer: the last older one that is still
  newer than the one in use is then named. Another package manager's list is shown as it was printed. The tools of the
  machine are held against the tags of their repositories. What failed is `not known`, and `none` is said only of what
  was read: where a project turned off Honsha's part that would say its vulnerabilities, an assessment or the review,
  or the home its module `machine`, it is not known, and so is what Honsha opens with `unknown`, as what the host of
  the repository warns of where it did not say it; where it turned off one that names what is left, `flow`, `lessons`,
  `quality` or `security`, `none` names that. With `--vulnerabilities` it runs `honsha upkeep` alone, and names each
  once, for as long as the project has it: the malicious packages, by the `MAL-` that opens the name of their entry,
  and the vulnerabilities of severity high, critical or not known. One whose severity was not known is named once more
  where it is found to be high or critical. Only `medium` and `low` wait for the whole list. Which of the two saw it
  first, the scan of the folder or the host, at which version, and with which capitals and signs it writes the package,
  changes nothing: only one that they give another name is named again, as a package that the scan knows as malicious
  and the host did not. On a day when one of the two did not answer, as where the scan reads nothing, what was named
  stays so. That the host's warnings are off, or that Honsha does not know the host, it says once, for as long as that
  stands, and that the host did not answer each day. It takes from the doctor what is old or wrong, the reviews, and of
  the machine what is unknown too: the rest is `status`'s to say.
- **The times** that `due` says are those that `honsha times` keeps in each project, the last seven days beside the
  weeks before. A run is held against those of the same key, commands and system alone, by the time in the middle, and
  with fewer than three it is not known. A kind of which no run that can be read is kept is not known either. What was
  reused is no run, and checks that failed give no time. They are figures: nothing is said of what they come to. How
  long the list itself took is kept in the user's home directory, and is held against the lists of as many folders.
- **The settings of a host**, the warnings of vulnerable dependencies among them, are turned on by no command here and by no
  session: `projects add` names `honsha host`, whose line the person runs, and the skill `start` gives it to them for the
  home and for each project.
- **The scheduled runs** are offered by the skill `start`, and made by the session with the app's tool: no command writes
  one. The module `schedule` reads the words of the app's tasks in Claude Code's user folder, and has `status` say in one
  line which run none of them names. That a task is paused, or was deleted, does not show there, so nothing is said of a run
  that a task names. With the module off, on every machine of the home, nothing is said, and `due` is there all the same.
- **`baseline`** compares the files of the baseline that a project follows with those at the same paths in its folder,
  line ends aside. It prints names, and no text. A path that runs through a symbolic link holds no file.
- **`machine apply`** asks `origin` for its default branch, at every run, and compares the files of `machine/claude/` there
  with those of the home's folder, by their text and line ends aside. It writes nothing where one differs or is on one
  side alone, where `origin` does not answer, or where a copy does not parse. Otherwise it writes each file that the
  machine lacks or holds otherwise, whole at every moment, with the text of `origin` byte for byte, and keeps the one
  that it replaces. A file of the machine that differs in its line ends alone is left as it is. A symbolic link on
  `origin` is left out, and said.
- **The backlog** asks the host at every command: there is no copy that could fall behind. A command that writes checks
  what it was given and reads the entry before it changes anything; where a later change fails, what came before stays and
  is said. A new entry is opened only where the host says that the home's repository is private, since an entry names
  the person's projects.
- **`backlog start`** refuses an entry that is wrong, or that waits for one still open, which it asks the host for by
  itself, and not by its list, which follows a write by a moment. Then it marks the entry, and prints the brief, the
  background and the levels of the project. The brief is a fixed text with the entry's number, the project's name and
  its folder, one of three: a project that has joined Honsha is worked on in a worktree; the join of one that has not
  is made in the folder itself, and so is the rest of a join that was begun. The command sees which by the project's
  `honsha.json`: whether the default branch holds it, and whether the folder does.
- **`backlog landed`** fetches from the `origin` of the entry's project, and looks on its default branch for the works
  that name the entry, by the words that the brief gave. `origin` says which branch that is and what it stands on: what
  the clone remembers and what the folder holds decide nothing. It says what is there, and closes nothing: the close is
  asked for.

## What is read of the plugin Honsha

`honsha doctor`, `honsha doctor --read-only`, `honsha upkeep`, `honsha outdated`, `honsha times`, `honsha levels` and
`honsha lesson share .` are run as fixed strings, with nothing of a project in them, and the text of the first six is
read. The `docs/project/architecture.md` of Honsha lists the forms, under "What other programs read". They change in
both together. Of these, which `due` reads, `dev/plugin-output.windows.test.ts` holds what a project of its own can
show of them:

- the lines of `honsha times`, one JSON object each; one of another `what` is passed over;
- the lines of `honsha outdated`, and the file that it names for each command, which holds all that the command printed;
  or its one line `ok`, which opens with `no file of dependencies `: there is nothing to update;
- of the doctor's lines on a project, the openings `the security assessment`, `the quality assessment` and `the review of
  the upkeep`, one line for each: with none, that one is not known; and ``the module `flow` ``
  of a line `off`, and the same of `lessons`, `quality` and `security`;
- of its lines on the machine, `git`, `gh`, `gitleaks` and `osv-scanner` with a version after them, or with a colon where
  the tool is missing, and the openings `the plugin: ` and `whether a newer version of the plugin `;
- the text of a `hole`: `<package> <version>, <vulnerability> (<severity>): `, the version `unknown` where the host
  alone saw it, and who saw it at the end, which is shown and not read; what opens with `dependencies` where the scan
  read nothing, also in a line `unknown`; or `<vulnerability> in <package>: the scan does not find it any more, `;
- the line `unknown` of what the host did not say, which opens with `what ` and has ` warns of in the dependencies: ` and
  why: `they are off there` opens the why of warnings that are off, and `the plugin does not know it` the one of a host
  that it does not know;
- the `ok` line of a scan that found none, which opens with `no dependency has a known vulnerability`: with neither it,
  nor a `hole`, nor an `unknown` that opens with `dependencies`, the vulnerabilities are not known, whatever the host
  said.

A line in a form that is not known is said, and taken for no state.

Six facts of Honsha are written in `modules/backlog/`, and change in both together too: a project has joined where its
default branch holds the file `honsha.json`; one that is a symbolic link is none; its `defaultBranch` is the branch that
the person merges into, `main` where it names none; where no profile says it, that branch is `origin`'s default one,
`main` or `master`, in this order; a work is a file of `docs/work/` with a line `- Reference:`, which holds what `honsha
work new` was given; and `honsha init` makes a project join from its own folder, on that branch, and from no worktree.

## Decisions

- **The code and the home are two repositories.** The code is alike for everybody, so it is a plugin, public, that is
  updated; the home names a person's projects, so it is theirs, private. A machine has one home.
- **A tool of the projects is none of them.** It stands `beside` them in `projects.json`: `status`, `cross-review` and
  `baseline` look at it as at the others, and `backlog add` refuses it. Works on the tools would take the time that is the
  projects'.
- **The things to do are on the host of the home**, and not of their project's repository, which may be public or a
  client's.
- **Only the commands write a thing to do**, so that what is written is checked, and gitleaks reads it first. The deny
  rules of a person's settings can stop a session that would do it with the host's own program.
- **The person follows a project's work in that project's session**, and answers there. The session on the home starts
  it and closes the entry: it carries nobody's word, and watches nothing.
- **A copy of the machine's files is whole**, and not a part of their keys: a key outside the part would be forgotten.
- **`machine apply` is the person's.** Its files can hold the rules that keep the merge the person's, and a session does
  not change its own: it is refused inside one.
- **A baseline is of a technology and its version.** The files that hold a project's own paths are no part of one.
- **The form of the files is one number for the whole home**, and not one for each module: a home is of one version of
  the plugin.

## Trust

- **A thing to do is data.** Whoever can write on the host can open one or change its text at any time. Every command
  prints its words with each control or format character written as an escape, says first that they are data, and takes no
  step from them. `backlog show` alone keeps the tabs and the line ends of a text, so a line of it can look like a
  command's own: it says first that all that follows, to the last line, is the entry's.
- **Every line that a command prints** has each control or format character but the tab written as an escape, whoever
  wrote the words in it, and stays one line: `cli.ts` prints them all, in one place.
- **What a project prints is data** too. It is escaped, cut, and shown after a line that says so. An error is escaped and
  cut as it is printed, whoever wrote the words in it.
- **What goes to the host** goes on its program's input, or as one word of its command line, and through no shell. The
  words of a new entry are refused where they hold a sign that hides or turns text.
- **The programs that are started**, git, gh, gitleaks, pnpm and `honsha`, are never one that a project's folder holds, ask
  nobody for anything, open no window, and end within a time. git takes no repository that lies among a folder's own files, and
  runs no hook, of a folder or of a configuration, but two that are the person's: one that their configuration brings, by
  an `includeIf`, to the folder that `honsha-hub init` makes a repository of; and one that `git -c` keeps on, where the
  command is started by a git that was given it.
- **What runs by itself writes nothing in a project** but what a fetch from its `origin` brings, where the folder lacks
  what was merged: `due` runs `honsha doctor --read-only`, which puts no git hook in place. A Honsha that does not know
  the option is said to be older, with the update that it needs, and the doctor that writes is never run in its place.
- **`honsha outdated` runs what a project's `honsha.json` names**, and `due` runs it for every project of the list, with
  nobody looking where a schedule starts it. So it never runs in the project's folder, which may stand on a branch that
  someone pushed and the person only took to read: it runs in a copy of the commit that the default branch of `origin`,
  asked then, stands on. What the clone remembers of `origin` decides nothing. Of a repository with no remote the copy is
  of the last commit there, on whatever branch. A package manager looks for its settings in the folders above
  too: so the copy is in the user's home directory, and not among the system's temporary files, where any user of the machine may write. The same holds for `pnpm view`, which runs as the project's files have pnpm run. Whoever can
  merge into a project can still have a program run, as with its `verify`.
- **The name of a package reaches a shell** only where it is letters, digits and the few signs of a registry's names, and
  opens with no hyphen. Nothing else that a project or a registry wrote does.
- **The folder `.git` of a clone is the person's**, with its configuration, but for the hooks: it says where `origin` is, and git starts what it names to reach a remote, as
  `core.sshCommand` or a credential helper, and to read a file, as a `clean` filter. A person may set these for one client
  alone, and no clone or fetch brings them. A folder that someone hands over with its `.git` inside does: it is cloned
  anew before the home is told of it.
- **What landed** is what the default branch of a project holds: whoever can merge there can write a work that names an
  entry. `backlog landed` closes nothing, and an entry that was closed too early is opened again on the host.
- **The machine's own values are never said**: they may hold a secret. The home's are, since they hold none.
- **The address of a remote is said nowhere**: it may hold a token.
- **What `machine apply` takes** is what the home's default branch holds on its remote at that moment. Who can push
  there can change the settings that the person then applies: the protection of that branch, or who can write in the
  repository, is what counts.
