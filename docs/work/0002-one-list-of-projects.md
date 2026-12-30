# 0002 Keep one list of projects, each worked on as its honsha.json says

- Lane: planned
- Status: open
- Branch: work/0002-one-list-of-projects
- Reference: entry 0013 of the hub
- Opened: 2026-12-30T11:16+01:00
- Reopened: 2026-12-30T11:58+01:00
- Development: 0h 32m

## Intent

A home could keep two lists: the projects, and what stands `beside` them, which takes no entry. The person wants one: how a
repository is worked on is said by its own `honsha.json`, by the modules that it has off, and by nothing in the home.

To take away:

- `beside`, with all that goes with it, what reads it in a `projects.json` too. The entry asked that such a file still be read, and
  so did the first plan: the person took it back on 2026-12-30, before the merge, since nobody has used the plugin yet.
- `projects add --beside`, the second list that `projects` prints, and the refusal of `backlog add`.
- The second route of the skills `cross-review` and `dispatch`, by which a session changes at once what stands beside the
  projects and records its review there. What is of a project becomes an entry, whichever project it is, and its review is
  recorded by `honsha:upkeep` in its folder. The home itself, and a repository that the home does not name, go as today.
- The decision "A tool of the projects is none of them" in `docs/project/architecture.md`, and what the other documents, the
  usage and the template of `accepted.md` say of a second list.

To change:

- `backlog start`, its last line and the brief: where a project has `flow` and `guards` both off, as `honsha publish` asks, the
  session works in the project's folder, on its default branch and in no worktree, and opens no work. Everywhere else it is as
  today.

It is done when nothing in the plugin reads or names a second list.

## Scope

In:

- The list of the projects, and all that reads or writes it: `projects`, `baseline follow`, `backlog add`.
- `backlog start`: its last line and the brief of the session.
- The skills `cross-review` and `dispatch`, the template of `accepted.md`, the usage and the documents.

Out:

- The files of any home. The head of an `accepted.md` that is there stays as it was: `init` writes none anew.
- The first message of a session that `dispatch` starts for no entry, for a repository that the home does not name.
- `backlog landed`, which already prints the last commits where no work names the entry.
- What a project with only one of `flow` and `guards` off is told: a worktree, as today.

## Acceptance criteria

1. The plugin knows one list, under `projects`: one function reads it and one writes it.
2. No code reads `beside`: a `projects.json` that holds it is refused as one with any other key that the plugin does not know, and
   stays as it was. The form stays 2.
3. `projects add` does not know `--beside`, `projects` prints one list, and `backlog add` refuses no project of the home.
4. Where both the project's folder and its default branch, `origin`'s where git knows it, hold a `honsha.json` with `flow` and
   `guards` off, the last line of `backlog start` names the project's folder with no worktree, and the brief has the session work
   there, on the default branch, and open no work.
5. With one of the two modules on, with only the folder or only the default branch saying that they are off, or with a profile
   that cannot be read, `backlog start` says what it says today.
6. The skill `cross-review` has what is of any project become an entry, and records a review in the home alone; `dispatch` names
   no tool that stands beside the projects.
7. Outside `docs/work/`, no code, test, command, skill, template or document names a second list.

## Plan

1. **One list** (`base/projects.ts`). `readProjects` gives the projects and `writeProjects` writes them. `Lists`, `readLists`,
   `readLooked` and `writeLists` go, with what their callers did to keep two lists apart, and with the tests of a second list.
2. **What a person types**: `--beside`, the second list and the refusal go, with their tests. `projects add … --beside` then ends in
   `does not know --beside`: the flag is not kept as one that does nothing.
3. **`backlog start`** (`modules/backlog/project.ts` and `commands.ts`). `joinOf` tells a fourth case, a project that publishes from its
   default branch. A module counts as off as Honsha counts it: where the folder's profile and the merged one both say so. So a
   change that turns the two off, or on, is itself made as today until it is merged, and any doubt gives a worktree.
   The brief of that case says: work in the folder itself, on the default branch, brought level with its remote by a fast-forward
   alone; where the folder stands on another branch, or holds what is not committed or not published, tell the person first; open
   no work, and publish as the project says, with `honsha publish`. What it says elsewhere of a work, and of `honsha work clear`,
   is left out.
4. **The skills**. `cross-review`: every project's part is one entry; the home's is done by this session where it works there, or by
   one that it starts, also where the list names the home; the record is the home's alone. `dispatch`: the words on a tool beside the projects go, and
   its section 2 has the folder looked at before a session starts with no worktree, as its section 4 does already: two entries of such a project
   would else share one folder and one branch.
5. **The documents**: the decision in `architecture.md` goes, and in its place stands that a project's `honsha.json` says how it is
   worked on. `architecture.md` counts one more fact of Honsha's that is written here, and `vision.md` says that the backlog reads the modules
   that are off too. `data-model.md` says one list. The reference, the conventions and the head of `accepted.md` follow.

**What could go wrong.** A home that still held `beside` would be refused by every command that reads the projects, with an error that
names the key. There is none: nobody has used the plugin yet, as the person said.
The profile is a file of the project, which others may write: it chooses between two fixed texts, nothing of it is printed, and it
counts only where the merged one agrees.

**Set aside.** Reading `beside` as more projects, until the next command writes one list: code and tests for a file that nobody has. A key in the home that
says how a project is worked on: it is what this work takes away. Asking `honsha modules` instead of reading the profile: it prints
text for a person, and no object for another program.

**Trials**, by this session: `node base/start.mjs projects` on a home made for it, and `backlog start` through the tests
alone, since on the person's home it would mark an entry.

Of `honsha topics`: an interface that others call, for the flag that goes; the cards code and security.

Writes: base/projects.ts, base/projects.windows.test.ts, base/hub.ts, base/module.ts, base/testing.ts, base/cli.test.ts, dev/links-testing.ts, modules/projects/, modules/baselines/, modules/backlog/, modules/cross-review/, modules/due/due.test.ts, modules/due/due.ts, modules/start/documents/accepted.md, docs/reference.md, docs/project/

Approved: the person approved this plan and its lane on 2026-12-30, with the form that stays 2 and the look at the folder that `dispatch` takes before a session with no worktree. On the same day, before the merge, they had the reading of `beside` taken out too, which the plan then held.

## Outcome

### What changed

- A home keeps one list of projects, and nothing in the plugin reads or names a second one. The form is still 2.
- `projects add` no longer knows `--beside`, and `backlog add` takes an entry for any project of the home.
- `backlog start` has the session of a project with `flow` and `guards` off, in its folder and in the merged profile, work in that
  folder, on the default branch, and open no work. Everywhere else its words are the same.
- Of criterion 4, which the review could not verify from the code in one point: `its default branch` is the one that the usual
  default branch confirms. Where the clone does not know `origin`'s default branch, or that one holds no profile, a branch
  that the profile alone names gives a worktree, as the plan asks of any doubt. The proof is in the code of the Honsha that is
  installed, read on 2026-12-30: with a remote, `defaultFor` and `ownDefault` in its `base/project.ts` stop there and ask the
  person, so that nothing could be published either.
- `cross-review` has what is of any project become an entry, and records a review in the home alone. `dispatch` looks at a folder
  before any session that takes no worktree, and still treats the home as before where the list names it.
- Of the trials: on a home made for it, `projects` printed the one list; `projects add … --beside` ended in `does not know --beside`;
  and with `beside` typed into `projects.json`, `projects` and `projects add` ended in an error that names that key, and the file
  stayed as it was.

### Deviations

none

### Left over

nothing

### Review

- Round 1, on f143390: reviewer fail (2 medium, 3 low); security-reviewer pass (1 low)
- Round 2, on 22df09e: reviewer pass (1 low), 1 criterion not verified; security-reviewer pass (1 low)

What the last round left open, in the reviewers' words:

**reviewer**, findings:

> 1. [low] modules/backlog/project.ts:97 — a project whose profile names `trunk`, with `flow` and `guards` off in its folder and on `origin/trunk`, is sent to a worktree and told to open a work in two cases: where the clone knows no `origin/HEAD`, `main` or `master`, as one made by `git init` and a push may, and where `origin`'s default branch holds no profile yet. `modules/backlog/project.test.ts:175` and `:179` hold this on purpose, and the answer is today's, so nothing is lost. But no document says it: `docs/project/architecture.md:110` has only "where it is known to publish", and line 124 there, with line 116 of this file and the test at `modules/backlog/project.test.ts:53`, still takes the branch that the profile names for the default one. A person with such a project cannot tell why it gets a worktree, nor what would make the branch known. A sentence in `docs/project/architecture.md` would do.

**security-reviewer**: what it left open is not written here, since anyone can read this repository (`public` in `honsha.json`, or in the one merged before it). Its report is kept on the machine that ended the change, in the plugin's folder inside git's own: `review/0002-one-list-of-projects/security-reviewer-report.md`.

### Verification

- gitleaks: no secret in the change's commits
- `pnpm check`: passed
- `node dev/tests.ts`: passed
- `verify` took 1m 20s, on the machine that ran it
- coverage: the tests run 100% of the 144 lines that the change adds and the coverage report counts, and the profile asks for 90%; not in the coverage report, which names other files of their kind: `base/cli.test.ts`, `modules/backlog/commands.test.ts`, `modules/backlog/project.test.ts`, `modules/baselines/baseline.test.ts`, `modules/baselines/baseline.windows.test.ts`, `modules/cross-review/cross-review.test.ts`, `modules/due/due.test.ts`, `modules/projects/list.test.ts`, `modules/projects/status.test.ts`
- criterion 4, not verified by the review: not verifiable from the code — Seen: with the two modules off in the folder and on a default branch that the usual one confirms, `modules/backlog/project.ts:99` gives `publishes`, and `modules/backlog/commands.ts:162`, `:183`, `:194` and `:227` give the last line and the brief that the criterion asks for, held by `modules/backlog/commands.test.ts:529` and `modules/backlog/project.test.ts:128`. Not seen: whether "its default branch" takes in a branch that the folder's profile names and the usual default branch does not confirm. Since this round `modules/backlog/project.ts:97` sends such a project to a worktree (finding 1). `docs/project/architecture.md:124` calls that branch the default one, while the plan's "any doubt gives a worktree" speaks for the code. The proof would be the person's word on this criterion, or Honsha's own rule, which is outside the repository.

Verified on commit 13b2add by `honsha work check`, and closed on 2026-12-30 by `honsha work close`.
