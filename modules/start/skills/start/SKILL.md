---
name: start
description: How a person begins with a home of their own - the folder from which they follow all their projects - or brings the one that they have to another machine. When the person asks to set the home up, to begin with honsha-hub, or to have this machine know their home - never on your own initiative.
---

# The start of a home

A home is a folder of the person's, a git repository of its own, that holds what their projects have in common. The plugin
`honsha-hub` holds the code. Each project goes on with the plugin `honsha` alone, and needs no home.

Put the choices below to the person together, with what you recommend, and take one yes. Install nothing yourself: a
program or a plugin that is missing is named, with where it comes from, and the person installs it.

## 1. See what is there

- `honsha-hub projects`: where it names a home, this machine has one already. Say so, and go on only with what the person
  asks of it.
- `honsha doctor`: what it finds missing under `On this machine:` comes first.
- Ask whether they have a home on another machine. If so, they say where its repository is: clone it where they want it, then
  run `honsha-hub init <that folder>`, and go on from step 4.

## 2. Settle it with the person

- **The folder**: one of its own, beside their projects and inside none, and never the user's home directory.
- **The modules**: `honsha-hub modules` says what each is for and what a home goes without where it is off. Leave out what
  they do not need: a module is turned on later by taking its name out of `modulesOff` and running
  `honsha-hub upgrade`.
- **The repository on their host**: private, since it names their projects. With the module `backlog`, the things to do are kept
  on it: `honsha-hub modules` says for which hosts there is a module. Without one, leave `backlog` off, and tell the
  person that `docs/trackers.md` of honsha-hub says how one is made.
- **The projects** to take in now.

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
- `honsha-hub status`: say in a few lines what it finds, and which step you recommend first.
