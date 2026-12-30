# 0001 Work on this plugin with every module of Honsha on

- Lane: planned
- Status: open
- Branch: work/0001-every-module-on
- Reference: entry 0012 of the hub
- Opened: 2026-12-30T01:28+01:00

## Intent

This plugin is to be changed as any other project is, with the modules `flow` and `guards` of Honsha on: a plan that the
person approves, a work on a branch, and a pull request that they merge. The small corrections are done, and features begin.
The plugin Honsha has a change of its own, which takes the same words.

- `honsha.json`: `modulesOff` goes, and with it `publish` and `publishChecks`, which do nothing where changes are merged
  by pull requests. That takes effect in the folder at once, so this change is itself the first work.
- `.github/workflows/check.yml` runs on a branch `publish/…` alone. It is to run on a pull request, since the host's rule on
  `main` asks for `check`. `dev/pipeline.test.ts`, which holds `publishChecks` to the pipeline, changes with it.
- `.claude/rules/plugin.md` says how a plugin is changed on `main` and published from there. What Honsha's own workflow says
  already goes. What is left is of a plugin alone: that anyone may install it, that each merge is a version that people
  receive, and what becomes of a weakness of the security. That goes in no work, plan, commit or pull request here, since
  anyone reads them: the plan says how a hole is corrected with this kept.
- The plan says what becomes of `docs/notes.md`, since a work has a place for what is left over.
- `docs/project/conventions.md` and what else speaks of a change made on `main` are corrected. Its point on works, issues and
  pull requests, under "Not to be proposed again", goes: the person opened it.
- The plan says how the installed copy comes to the merged version, which a command under `publish` saw to.
- Once it is merged, the person is told what `honsha host` says is left to set, with the line that they run.

It is done when the person merged this change from a pull request on which `check` passed, and `honsha modules` says that every
module is on.

## Scope

In:

- The profile, the pipeline and its test, `.claude/rules/plugin.md`, `CLAUDE.md`, `docs/project/conventions.md` and
  `docs/notes.md`.

Out:

- What the plugin's own skills and commands say of a project that publishes with `honsha publish`: other projects still may.
- The same text of `plugin.md` in the plugin Honsha and in the copy that the person keeps to compare them with: each is changed
  in its own repository, and until then the comparison says that they differ.
- The settings of the host, which the person puts right after the merge.

## Acceptance criteria

1. `honsha.json` holds none of `modulesOff`, `publish` and `publishChecks`, so that every module of Honsha is on.
2. The pipeline runs on a pull request and on nothing else, its job `check` passes only where every other job passed, and
   `dev/pipeline.test.ts` holds both, with no word of `publishChecks`.
3. No job of the pipeline is without a limit of time, which is ten minutes at most, and the test holds it.
4. `.claude/rules/plugin.md` says of a plugin alone: that anyone may install it, that each merge is a version, how the installed
   copy comes to it, where what is noticed outside a change goes, and how a weakness of the security is corrected with nothing
   of it written where anyone reads. It repeats no step of Honsha's workflow.
5. `docs/notes.md` is gone, and no document sends anyone to it for a change of this plugin.
6. No document says that this plugin is changed on `main` or published by a command, and "Not to be proposed again" holds no
   point on works, issues and pull requests.

## Plan

1. **The profile**: the three keys go.
2. **The pipeline**: `on: pull_request` in place of the push to `publish/**`. It still only reads and holds no secret, and never
   runs on `pull_request_target`, which would give a stranger's code the rights of the repository. The limit of four minutes a job was
   there for `honsha publish`, which gave up after five: it becomes ten, so that a slow machine fails no change. The test is changed
   first, and seen to fail.
3. **`plugin.md`** is written anew, with what is of a plugin alone.
   - **A hole in the security**: it is told to the person in the session alone. The work that corrects it, with its slug, its branch,
     its plan, its commits, its tests and its pull request, says what the code does from then on, as any correction does. The push shows the
     correction to anyone before the merge brings it to those who installed the plugin: so it is made only once the person is
     ready to merge as soon as `check` passes. A private fork of the host's was set aside, since the pipeline does not run there.
   - **The installed copy**: after each merge the session gives the person the line `claude plugin update <plugin>@honsha`, and says that
     open sessions take the version with `/reload-plugins`. The update stays the person's to run, as `architecture.md` says.
   - **What is noticed outside a change** goes under "Left over" in the work's file, which `honsha upkeep` reads.
4. **The documents**: `docs/notes.md`, which is empty, goes. `conventions.md` and `CLAUDE.md` say what is true with pull requests.

What it costs: the smallest correction takes a work and a merge; the rule on `main` wants a branch that is level with it, so
of two open works the second is brought level and reviewed again; and with no `publishChecks`, `honsha host` says no more
whether the rule on `main` asks for `check`, though the rule stays.

What could go wrong: a pull request where `check` does not run could not be merged. This work's own pull request shows it before
the merge.

After the merge the person is told what `honsha host` says is left to set, with the line that they run.

Of `honsha topics`, "CI and deployment" bears on this, and the card on security.

Writes: honsha.json, .github/workflows/check.yml, dev/pipeline.test.ts, .claude/rules/plugin.md, CLAUDE.md, docs/project/conventions.md, docs/notes.md

Approved: the person approved this plan and its lane on 2026-12-30, with the end of `docs/notes.md`, the ten minutes and the way in which a hole is corrected.

## Outcome

### What changed

- Every module of Honsha is on: a change of this plugin is a work, with a plan that the person approves and a pull request that
  they merge.
- The pipeline runs on each pull request and on nothing else, and each of its jobs has ten minutes at most.
  `dev/pipeline.test.ts` holds both, and failed before the pipeline was changed.
- `.claude/rules/plugin.md` says of a plugin alone: each merge is a version, how the installed copy comes to it, where what is
  noticed goes, and how a weakness of the security is corrected. `docs/notes.md`, which was empty, is gone.
- `CLAUDE.md` and `docs/project/conventions.md` speak of pull requests. `CLAUDE.md` names the command that runs the tests of a
  module, which stood in `plugin.md`.
- That `check` runs on a pull request, this work's own shows, before the merge.
- Of criterion 1, which the review could not verify from the code: `honsha modules`, run in this folder on 2026-12-30, says `on` of
  every module.

### Deviations

none

### Left over

nothing

### Review

<written by `honsha work close`>

### Verification

<written by `honsha work close`>
