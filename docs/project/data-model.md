# Data model

## Key facts

- **Storage**: a home is a folder of the person's, a git repository, that holds what their projects have in common and
  no file of this plugin. The things to do
  are on the host of that repository. Honsha owns the shape of a lesson, and Claude Code that of the set-up's files.
- **Definitions**: `Settings` and `FORMAT` in `base/hub.ts`; `Listed` in `base/projects.ts`; `Kept` in `base/module.ts`, and that of the portal in `modules/portal/kept.ts`;
  `Entry` in `modules/backlog/entries.ts`; `Found` in `modules/baselines/baselines.ts`; `Standing` in
  `modules/machine/set-up.ts`; `Issue` in `modules/github-issues/gh.ts`.
- **The form** described here is 2. In the form 1 a project followed one baseline at most, whose name stood under `baseline`:
  it is read still, and the first command that writes `projects.json` writes the form 2, and its number in `honsha-hub.json`.

## On a machine

`~/.honsha-hub.json`: `{ "hub": "<the whole path of the home's folder>" }`. `init` writes it. It alone says which folder is the
home on this machine: another that holds the files of one is none.

`~/.honsha-hub-published.json`: `{ "day": "<day>", "asked": "<commit>", "published": "<commit>" or null }`, what the plugin's
repository answered that day to the copy at `asked`. Where it is not there or cannot be read, it is asked again.

`~/.honsha-hub-named.json`: `{ "<name>": ["<package> <vulnerability>"] }`, the malicious packages and the
vulnerabilities that `due --vulnerabilities` named and that the project of that name, or `the home`, still has, at
whatever severity, the package in small letters and with `-` between its words; ` ?` closes one that was named while its
severity was not known. What opens with `the host's warnings: ` is why the host does not warn there, where that was said
and still stands. What opens with `the code: ` is of the host's scan of the code, and goes on with `alert <number>`, by
which the host names it, or with why nothing is known of it, as above. Where the file is not there or cannot be read,
none counts as named. It is written after they are said. Nobody but the person reads it, as the page of `due` below.

`~/.honsha-hub-times.json`: `[{ "at": "<ISO 8601>", "took": <milliseconds>, "folders": <how many> }]`, how long the last 52 lists
of `due` took. Where it is not there or cannot be read, no list came before.

`~/.honsha-hub-due.html`: the page of the last list of `due` that was whole, with the day and the hour of it. It holds what the
list holds, the weak points of the projects among it, so nobody but the person reads it where the system keeps the files of
one user from the others. No command reads it, and it can be deleted.

`~/honsha-portal.html`: the page that has the browser open the portal, with a ticket that counts once. The server takes it away once
it was used, and as it ends. One that is there while no portal runs was left by one that was ended from outside, and is to be deleted: the next portal does it.

`~/.honsha-hub-portal.json`: the last answers of the portal, by the folder of each project: `{ "<folder>": { "standing": <answer>, "settings": <answer>, "changes": <answer> } }`. An answer is
`{ "last": { "at": "<ISO 8601>", "what": … }, "failed": { "at": "<ISO 8601>", "why": …, "stays": [ … ] }, "begun": "<ISO 8601>" }`: what the page shows and when it was read, the reading after it that failed, with why and with what stays unknown until somebody acts, and when one began that has not ended yet, each null where there is none. `Standing` and `Settings` in `modules/portal/standing.ts` and `Changes` in
`modules/portal/changes.ts` are the forms of `what`: how many weak points a project has and none of their words, how many open points, how many notes wait for the next review of its upkeep, how many open points are among its settings on its host, and the titles of its last changes. What Honsha says of why the vulnerabilities or the alerts are not known is not in it, but where the command itself failed. An answer that is lacking, or in another form, is read anew, and a source that is
not known is passed over. Nobody but the user reads it where the system keeps the files of one from the others. A folder that the list of the projects no longer has goes from it as a portal is opened, and no portal that was open before puts it back. It can be deleted: the next
portal then begins empty. `<file>.<signs>.tmp` beside it is one that was being written: one that is there while no portal runs was left by one that was ended from outside, and can be deleted.

`~/.honsha-hub-portal.mjs`: what the file of `portal --launcher` starts, with where Claude Code's user folder is. The person deletes
both to be without. Nothing else reads them.

`~/.honsha-hub-copies-<six signs>/`: the copies that `due` lists the updates in. It takes them away at its end: one
that is there while no `due` runs was left by one that was ended from outside, or that said that it could not take it
away, and can be deleted. The same holds of `honsha-hub-tags-<six signs>/`, among the system's temporary files: the tags
of the machine's tools, whose days it reads there.

`<file>.hub.<signs>.tmp`, beside a file of Claude Code's user folder: the text that `machine apply` was putting in that
file's place. One that is there while no apply runs was left by one that was ended from outside, or that said that it could
not take it away, and can be deleted. Where that apply was replacing a file, the last of the file's `.hub.bak` copies may
be left over from it too, and the file itself still stands.

`scheduled-tasks/<task>/SKILL.md`, in Claude Code's user folder, is the Claude desktop app's, and only read: the words of
each scheduled task. The app keeps elsewhere when a task runs, in which folder and whether it is paused, and leaves the
file where the task is deleted.

## In a home

`honsha-hub.json`, which every home holds:

| Key          | Type     | Note                                                                                       |
| ------------ | -------- | ------------------------------------------------------------------------------------------ |
| `format`     | number   | the form that the home's files are in                                                      |
| `modulesOff` | string[] | the modules that the home goes without                                                     |
| `tracker`    | string   | the module that keeps the things to do, only where the address of `origin` does not say it |

`honsha.json`, the profile of the plugin Honsha: the home uses it on itself, with `flow` and `guards` off, for the
shared lessons, which that plugin writes only in a repository that has joined it, and for the review of a change. `init`
writes the least of it, and it is the person's from then on.

A project, one of the list under `projects` in `projects.json`, which is alike on every machine:

| Field       | Type     | Note                                                                         |
| ----------- | -------- | ---------------------------------------------------------------------------- |
| `name`      | string   | small letters, digits and hyphens, the first a letter or a digit             |
| `baselines` | string[] | the names of folders of `baselines/`, only where the project follows some    |

`folders.json` holds where each is on this machine: an object with the name of a project and its folder, whole and
with forward slashes. It is in no commit, by a line of the home's `.gitignore` that `init`
writes, and where the home's repository holds it all the same, or git cannot say, it is refused at every read: on another machine `projects add <folder> [name]` says where a project of the list is there. It is of no form, since the
number of the form reaches a machine with the home's commits, and this file does not.

A baseline, the folder `baselines/<name>/`: its name says which projects it is of, as `typescript-7` those of a technology and
its version, and each of its files is one that a project which follows it holds at the same path from its folder, with the
same text.

A copy of the machine's set-up, a file of `machine/claude/`: whole, as the file at the same path in Claude Code's user
folder holds it. `settings.json` is Claude Code's settings, `CLAUDE.md` the instructions of every session of the machine.

`machine/needs.json`, which a hand writes: what a machine needs beside those files. `status` says what of it is not so, and
nothing puts it right.

| Key        | Type     | Note                                                                                       |
| ---------- | -------- | ------------------------------------------------------------------------------------------ |
| `programs` | object   | under the name of a program that has to be on the PATH, why it is needed and where it is from |
| `git`      | object   | whom git signs commits as: under `user.name` and `user.email`, the value of each                                  |
| `gh`       | string[] | the accounts that gh is signed in with on github.com, the one that the sessions work as first |

`accepted.md`, which `init` makes with an empty table: the weak points of the security that were found, in the projects,
in the home or on a machine, and stay as they are on the person's word. A line holds where it is, what stays and why
it was not corrected, the day, and what opens it again. No command reads it: a session writes and reads it, by what the plugin says to it at its start
(`modules/start/at-start.md`) and by the skill `cross-review`.

A lesson, a `## ` heading of `lessons/<topic>.md` under the file's title `# Lessons: <topic>`, with three lines:
`- Symptom: `, `- Cause: ` and `- Do: `. `honsha lesson add shared <topic>` writes it.

## An entry

A thing to do, as `backlog` reads it from the tracker:

| Of the entry | Note                                                                                                |
| ------------ | --------------------------------------------------------------------------------------------------- |
| number       | the host gives it; said in four digits, as `0008`                                                   |
| title        | one line, as `backlog add` and `backlog change` take it                                             |
| project      | the name of a project, where exactly one is named                                                   |
| priority     | `high`, `normal` or `low`                                                                           |
| started      | from `backlog start` until `backlog stop` or the close                                              |
| status       | `open`, `done` or `dropped`                                                                         |
| closed       | the day of the close at Greenwich (UTC), as 2026-01-31                                              |
| depends on   | the first line `Depends on:` of the text: the entries to close before it, as `#12, #15`, or `none`  |
| words        | the text without that line, as `backlog add` or `backlog change` was given them                     |
| opened by    | whom the host names as having opened it, or nobody; not who changed it since                        |

- An open one that names no one project, or a project that the home does not manage, is to sort.
- A text with no line `Depends on:`, as one that a hand typed, waits for nothing. A line in another form makes the entry
  wrong, and is not guessed at.

As an issue on GitHub, by `github-issues`:

| Of the entry | Where the issue holds it                                                             |
| ------------ | ------------------------------------------------------------------------------------ |
| project      | the label `project:<name>`: exactly one names it                                     |
| priority     | the label `priority:high` or `priority:low`; `normal` with neither, `high` with both |
| started      | the label `started`                                                                  |
| status       | `done` where closed as completed, `dropped` where closed for another reason          |
| text         | the issue's body                                                                     |
| opened by    | the account that opened the issue; nobody where GitHub names none                    |

- Every issue of the home's repository that is no pull request is read as an entry. A label counts by its exact name,
  but for the capitals in `project:<name>`, since GitHub holds one label for names that differ in these alone;
  any other is shown by `backlog show`, and nothing reads it.
- A label that a command gives is made where the repository lacks it, each kind in a colour of its own.

## Relationships

- A project follows any number of baselines, each by its name.
- An entry names one project. The open ones of a project that the home manages no longer are to sort.
- An entry waits for those of the entries that it depends on that are still open, and is not started while one is. No
  command has it depend on itself, or on one that depends on it, through others too, closed ones among them: one of these may
  be opened again.
- The work of a project that carries an entry out says `entry <four digits>` as its reference, or `entry <four digits> of
  the hub`, which the brief gave before: the skill `dispatch` has `backlog landed` look for both on the default branch
  before it closes the entry.

## Invariants

- A home whose files are of a later form than this version's is read by no command but `help`.
- `readProjects` refuses a file with a name that is not of its kind or comes twice, a path that is not whole, or a key that
  it does not know. `baseline follow` refuses a baseline that the home does not hold.
- An answer of the host in another form, or of another repository than the one asked, is an error, and never an entry in
  some state.
- The title of an entry is one line of 100 signs at most. Its words are 32,000 signs at most. Neither holds a control
  sign, but tab and line ends in the words, nor a sign that turns the direction of a line, a tag, or a selector of a
  variation, as an emoji may. `backlog add` and `backlog change` refuse them. What a hand writes on the host is not checked, and is printed
  with these signs escaped, but where they are part of an emoji.
- The line `Depends on:` is the first of the text that a command writes, so that no line of the words is read in its
  place.
- An entry keeps its number for good. It is changed only by whoever gives the sign of its title, text and project as they
  stand.
- Only an open entry is closed, started, stopped, changed or given another priority, and only a closed one is opened again,
  with no mark of a start; one is started once, and only where its
  project's folder is there.
- `machine apply` reads every copy before it writes, and writes nothing where one is broken, nor without the sign of what
  stands at that moment.
