# Vision

## Key facts

- **What**: a plugin of Claude Code with which a person follows, from one folder of theirs, all the projects that use the
  plugin Honsha.
- **Who**: whoever runs several projects, through the sessions of Claude Code that they open on their home, the folder
  that holds what the projects have in common.
- **Main use**: see where each project stands, write down the things to do, have each carried out by a session in its
  project, and keep what the projects share.

## What it is for

One way of working on many projects, a person's own and their clients', updated in one place and never copied into each. A
proposal is judged on three points, and on many projects, not on how many there are today:

1. **A second brain**: it knows where to fetch things when they are needed, from experience already had.
2. **Precise rules, one standard**: the same quality on every project.
3. **The joining of existing projects**: a project that joins is brought to a state consistent with the others.

What a script can do, the script does, and what a session reads at its start stays small.

Honsha is the way of working inside one repository, and knows nothing of this plugin. This plugin holds what crosses the
projects: its code is public, and the home of each person is their own private folder.

## Not there yet, and still wanted

- **A personal assistant**: what the person forwards from their phone, as a short video about a technology, is looked
  into, and said for which project it is useful.
- **The start of a new project**: from its idea to a repository that follows the way of working from its first change.

## Non-goals

- It writes in no project but what a fetch from its `origin` brings. One of Honsha's own commands does, which
  `honsha-hub status` runs there for the person: `honsha doctor` puts the git hooks in place where one is missing or old.
  `honsha-hub due`, which a schedule may start, runs `honsha doctor --read-only`, which changes nothing there. What a
  project's session writes is that project's, also where a session of another folder started it.
- Its commands read none of a project's files but those of its baselines, and what Honsha's commands print. Of its
  `honsha.json` the backlog reads the name of the default branch and the modules that are off, and it asks the project's git
  what that branch holds, and how the folder stands.
- The portal shows, and changes nothing: what is to be done is asked for in a session.
- Nothing starts by itself: the plugin makes no watch, and starts no assessment that nobody asked for. A schedule is made
  only on the person's yes, by a session that follows the skill `start`, with the app's own tool: it runs `honsha-hub due`,
  which lists and corrects nothing. No command makes one.
- It takes no part in how a project is built, tested or put in service.
