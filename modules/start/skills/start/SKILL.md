---
name: start
description: How a person begins with a home of their own - the folder from which they follow all their projects - or brings the one that they have to another machine, and has the scheduled runs of honsha-hub made. When the person asks to set the home up, to begin with honsha-hub, to have this machine know their home, or to have its scheduled runs - never on your own initiative.
---

# The start of a home

A home is a folder of the person's, a git repository of its own, that holds what their projects have in common. The plugin
`honsha-hub` holds the code. Each project goes on with the plugin `honsha` alone, and needs no home.

Put the choices below to the person together, with what you recommend, and take one yes. Install nothing yourself: a
program or a plugin that is missing is named, with where it comes from, and the person installs it.

## 1. See what is there

- `honsha-hub projects`: where it names a home, this machine has one already. Say so, and go on only with what the person
  asks of it: for the scheduled runs, with step 5 alone.
- `honsha doctor`: what it finds missing under `On this machine:` comes first.
- Ask whether they have a home on another machine. If so, they say where its repository is: clone it where they want it, then
  run `honsha-hub init <that folder>`, and go on from step 4. The tasks of a schedule are each machine's own: put the
  offer of step 5 to them here too, whatever the other machine has.

## 2. Settle it with the person

- **The folder**: one of its own, beside their projects and inside none, and never the user's home directory.
- **The modules**: `honsha-hub modules` says what each is for and what a home goes without where it is off. Leave out what
  they do not need: a module is turned on later by taking its name out of `modulesOff` and running
  `honsha-hub upgrade`.
- **The repository on their host**: private, since it names their projects. With the module `backlog`, the things to do are kept
  on it: `honsha-hub modules` says for which hosts there is a module. Without one, leave `backlog` off, and tell the
  person that `docs/trackers.md` of honsha-hub says how one is made.
- **The projects** to take in now.
- **The scheduled runs**: the offer of step 5, in this same message. Who does not want both leaves the module `schedule` out.

## 3. Make it

1. `honsha-hub init <folder>`, with `--without <module>,<module>` for what they leave out.
2. The person creates the private repository, or has you create it, and it becomes the remote `origin` of the folder.

## 4. Fill it

- `honsha-hub projects add <folder>` for each project. On another machine `honsha-hub projects` names those of the home
  whose folder is not said there: `honsha-hub projects add <folder> <name>` says it, for the ones that they work on there. One that has no `honsha.json` has not joined the plugin: name it to
  the person, since `/honsha:join`, in that project, is a step of its own.
- With the module `machine` on, and where `machine/claude/` is empty: copy into it the `settings.json` and the `CLAUDE.md` of Claude
  Code's user folder, if the person wants them alike on every machine. Read them whole first, `env` and the rules of
  `permissions` above all, where a token may stand. Then run `gitleaks dir --redact machine/claude` in the home. Where one
  holds a secret, or a value that is this machine's alone, or where gitleaks finds something or does not run, commit
  nothing of it and tell the person: no secret goes in the home.
- Commit what is new, with a message that says why. The person says how it is pushed.

## 5. The scheduled runs

Only with the module `cross-review` on, whose command they run, as `honsha-hub modules` says; and with `schedule` off, only
where the person asks for them: they said there, for every machine of the home, that they do not want to be told of them. On
another machine say in a line that it is off, and make no offer.
The plugin makes no schedule: you make each task, on their yes to it, and never without one.

**The offer**, with what you recommend, the two of them at an hour of theirs:

- each day, `/honsha-hub:due vulnerabilities`: it tells them only of what is new and grave;
- each Monday, `/honsha-hub:due`: the whole list of what is out of date or due.

Say with it, before they answer:

- the whole list runs the commands that each project's `honsha.json` names for the updates, with nobody looking, in a copy
  of what was merged into the default branch of its remote. So whoever can merge there can have a command run on this
  machine; and of a project with no remote it is the last commit of the branch that its folder is on, whoever wrote it.
  The run of each day runs none of them;
- a task runs only while the app is open and the computer awake.

**On their yes**, with the Claude desktop app's tool that makes scheduled tasks, where this session has it:

1. List the tasks that are there, and read the text of each, which is in its `SKILL.md`: a list may show no more than a name.
   Where one names the same words, make no second one: say what it is, and whether it is paused, and leave it as it is.
2. Make one for each run that they said yes to. Its text opens with the words above, on a line of their own, and goes on
   without the words of the other run, by which `honsha-hub status` would take that one for made: follow the skill exactly as
   it says; tell the person in their language, which you name; it is for reading only, so change,
   start and open nothing; where the skill or the command `honsha-hub` is not there, say so and stop.
3. Where the tool takes no folder, say so: the commands act on the home from any folder, and the person sets the
   home's with **Edit**, on the task's page. Say too that a run waits where it asks for a permission: with **Run now**, once
   for each, they can answer it while they are there.

**Where this session has no such tool**, as in a terminal, make nothing in its place: give the person the words and the times
above, to schedule in the app or in another way.

**Where they do not want one of the two, or schedule in another way**, `honsha-hub status` goes on saying that it is missing,
on every machine of the home. The module `schedule` is what says it: on their yes, leave it out with `--without` in a new home, or
add it to `modulesOff` in the home's `honsha-hub.json`, and commit that. The skill `honsha-hub:due` stays.

## 6. See how it stands

`honsha-hub status`: say in a few lines what it finds, and which step you recommend first. Of the scheduled runs it knows only
that no task names one, and not that one is paused or was deleted.
