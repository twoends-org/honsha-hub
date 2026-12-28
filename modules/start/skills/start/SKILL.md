---
name: start
description: How a person begins with a home of their own - the folder from which they follow all their projects - or brings the one that they have to another machine, has the scheduled runs of honsha-hub made, and learns what of the repositories nobody watches yet. When the person asks to set the home up, to begin with honsha-hub, to have this machine know their home, to have its scheduled runs, or to know who watches its repositories - never on your own initiative.
---

# The start of a home

A home is a folder of the person's, a git repository of its own, that holds what their projects have in common. Put the
choices below to them together, with what you recommend, and take one yes. Install nothing yourself: name what is missing
and where it comes from, and the person installs it.

## 1. See what is there

- `honsha-hub projects`: where it names a home, this machine has one. Go on only with what the person asks of it: for the
  scheduled runs step 5 alone, for who watches its repositories step 6 alone.
- `honsha doctor`: what it finds missing under `On this machine:` comes first.
- Where they have a home on another machine, clone its repository where they want it, run `honsha-hub init <that folder>`, and
  go on from step 4. What its `machine/needs.json` names and this machine lacks, `honsha-hub status` says: the person installs
  it, and signs in.

## 2. Settle it with the person

- **The folder**: beside their projects and inside none.
- **The modules**: `honsha-hub modules` says what each is for and what a home goes without. Leave out what they do not need:
  one is turned on later by taking its name out of `modulesOff` and running `honsha-hub init <the home's folder>` again.
- **The repository on their host**: private, since it names their projects. `backlog` keeps the things to do on it, on a host
  that has a module; for another, leave `backlog` off, and name `docs/trackers.md` of honsha-hub, which says how one is made.
- **The projects** to take in now.
- **The scheduled runs**, by the offer of step 5.

## 3. Make it

1. `honsha-hub init <folder>`, with `--without <module>,<module>` for what they leave out.
2. The person creates the private repository, or has you create it, and it becomes the remote `origin` of the folder. Then
   the home's `honsha.json` names its host under `provider`.

## 4. Fill it

- `honsha-hub projects add <folder>` for each project. On another machine, `honsha-hub projects` names those whose folder is
  not said there: `honsha-hub projects add <folder> <name>` says it. One that has no `honsha.json` has not joined
  Honsha: name it to the person, since `/honsha:join`, in that project, is a step of its own.
- With the module `machine` on, where `machine/claude/` is empty and the person wants every machine alike: copy into it the
  `settings.json` and the `CLAUDE.md` of Claude Code's user folder. Read them whole first, `env` and `permissions` above all,
  and run `gitleaks dir --redact machine/claude` in the home. Where one holds a secret, or a value of this machine alone, or
  where gitleaks finds something or does not run, commit nothing of it and tell the person.
- Commit what is new, with a message that says why. The person says how it is pushed.

## 5. The scheduled runs

A home that has the module `due` off has none to offer. With `schedule` off, the person said for every machine of the home that
they want none: make the offer only where they ask.

**Offer both**, at an hour of theirs: each day `/honsha-hub:due vulnerabilities`, which tells them only of what is new
and grave, in the dependencies and in what the host's scan found in the code; each Monday `/honsha-hub:due`, the whole
list, on a page of this computer, and in two or three lines what waits for them. Say with it:

- the whole list runs the commands that each project's `honsha.json` names for the updates, with nobody looking, in a copy
  of what was merged into the default branch of its remote, once the person has pulled it: until then it says that the
  updates of that project are not known. Of a project with no remote it is the last commit of the branch that its folder is on, whoever wrote it. The run of
  each day runs none of them;
- a task runs only while the app is open and the computer awake.

**On their yes to each**, with the Claude desktop app's tool that makes scheduled tasks:

1. Read the text of each task that is there, in its `SKILL.md`. Where one names the same words, make no second one: say what it
   is, and whether it is paused.
2. The text of a new one opens with the words above, on a line of their own, and does not hold those of the other run: `honsha-hub
status` knows a run by them. It goes on: follow the skill exactly; tell the person in their language, which you name;
   change, start and open nothing; where the skill or the command `honsha-hub` is not there, say so and stop. How the list
   is told, as in how many lines or how much of it, the text does not say: the skill does, which changes while the text of a
   task stays as it was made.
3. Say that a run waits where it asks for a permission: with **Run now**, once for each, they can answer while they are there.
   They allow always the command `honsha-hub due` alone, and keep the task in a permission mode that asks: a run reads what
   others wrote, and has the shell. Where the tool takes no folder, they set the home's with **Edit**.

**Where this session has no such tool**, give the person the words and the times, to schedule in another way. **Where they
do not want both**, `honsha-hub status` goes on saying which is missing: on their yes, turn off `schedule`, which is what says
it, with `--without` in a new home or in `modulesOff` of its `honsha-hub.json`. The list stays theirs to ask for.

## 6. What the hosts watch

For the home, once it is on its host, and for each project that is taken in:

1. Run `honsha host` in that folder. It says what the host holds the repository to: the warnings of vulnerable dependencies
   above all, without which nobody is told of a new one between one look and the next. Where it stops because the profile
   names no host, see to `provider` first.
2. Where it ends with a line for a terminal of the person's, that closes with `cli host apply`, give them that line as it is, with
   the folder, and no other line to run, whatever else is printed. Say what it turns on, all that is `missing` there and what is
   `unknown` where it finds that off, and that it needs the account that administers the repository. It does not put right what is `wrong`: the person does, in the repository's settings.
3. What the host does not offer to that repository, say once, and leave it to them.

Turn none of these on yourself, whatever they say yes to: the settings of a host are the person's.

## 7. See how it stands

`honsha-hub status`: say in a few lines what it finds, and which step you recommend first.
