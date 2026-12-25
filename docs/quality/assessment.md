# Quality assessment

- Assessed: 2026-12-25
- Commit: 35231817528ecfacd0d600ad6fe22185cc6317f9
- Change: assessment-35231817528e
- Findings: 3 medium, 5 low

## Summary

The project is sound. The base imports no module and no module imports another, and `dev/shape.test.ts` holds that rule. What the host, Honsha and the person's files say is read strictly at the boundary, and nearly every error says what failed and what to do. The tests state behaviour through the commands, and cover failures of git, gh and gitleaks as well as the good path. I found nothing that gives wrong results or loses data on a path used every day.

It falls short in three places that cost something at each change. A git that could not answer is read in some places as the answer "no". `backlog start` does not apply the rules that decide which entry may start. The words of a command line are read in three different ways. The rest is local and cheap.

I would correct the reading of a failed git first: it tells the person something untrue, and the type that git's answers come back in makes the mistake easy to repeat.

## Findings

1. [medium] base/git.ts:128 — A git that failed is taken for a git that said "no", in three places. `originOf` gives null for any failure, so where git is missing, times out or refuses the folder as another user's, `base/tracker.ts:29` says that the hub has no remote `origin` on a known host and points to the page on writing a tracker. `modules/backlog/project.ts:57` reads the output of `for-each-ref` without looking at whether it ran, so with no profile in the folder the brief states that the project "has not joined Honsha". `modules/start/init.ts:52` takes any failure of `rev-parse` for "no repository here" and goes on to `git init`, which can make a hub inside another repository, against what `docs/project/architecture.md:45` promises. `hasOrigin` in `modules/backlog/project.ts:146` already makes the distinction, so the question "has it an origin" has two homes with two answers (Code 10, Code 6, principle 5). To correct it: make the result of `runGit` a union whose output can be read only once the run is known to be ok, and have `originOf`, `knownOf` and `ownRepository` raise a failure that is not a plain "no".

2. [medium] modules/backlog/commands.ts:380 — `backlog start` refuses an entry that is closed, started or of no project, but starts one that is `wrong` or that waits for open entries, and says nothing of either. `nextOf` (`modules/backlog/entries.ts:212`) passes over both, and the skill tells the session "Start none of them" of the wrong ones (`modules/backlog/skills/dispatch/SKILL.md:18`), so for those the rule rests on a text alone. An entry named by its number can thus open a session on work whose base is not there yet. This goes against the project's own convention "What can be a command, a check or a test is one" (`docs/project/conventions.md:21`) and Code 3. To correct it: have `backlogStart` refuse a wrong entry, and refuse or name the open entries that it still waits for, with a test for each.

3. [medium] modules/start/module.ts:28 — How a command line is read has three homes: Node's `parseArgs` for `init`, a filter written by hand in `modules/projects/module.ts:58`, and the reader `given` in `modules/backlog/words.ts:23`, which no other module may import. The refusal "takes nothing after it" is written six times besides. They already differ: `given` refuses an option that is given twice, while `parseArgs` keeps the last value, so `init <folder> --without lessons --without machine` would leave `lessons` on without a word; and `cross-review --all` is answered as a project of that name (`modules/cross-review/module.ts:24`). Every new command with an option chooses again (Code 6, Code 12, principle 2). To correct it: move `given` to the base, have each command declare the words and options that it takes, and read them there once.

4. [low] modules/github-issues/gh.ts:63 — When `gh issue create` is stopped at its time limit or loses the network after GitHub took the request, the error says only that gh did not run to its end, or gh's own words. Only an unreadable answer (`modules/github-issues/gh.ts:208`) warns that the issue "may be opened there all the same". A session that reads the first error runs `backlog add` again, and the entry is there twice (Code 9). To correct it: have `openIssue` add the same warning to every failure of a call that was started.

5. [low] base/files.ts:70 — JSON that a hand wrote is read in two ways, and each lacks what the other has. `objectIn` drops the parser's error, with no cause attached, so a slip in `honsha-hub.json`, which the person edits to turn a module off, is answered with "is not JSON" and no place. `parsed` in `modules/machine/set-up.ts:40` keeps the parser's words for the hub's copy, but takes a file saved with a mark of its encoding for a broken one, which `objectIn` allows for on purpose (Code 9, Code 10, Code 6). To correct it: keep one reader in `base/files.ts` that drops the mark and raises the parser's reason as the cause, and let the caller decide whether that reason may be said.

6. [low] modules/backlog/entries.ts:19 — `Entry` holds how it stands twice, as `status` and as the `closed` that it takes from `Kept`, so an entry that is `done` with no day of its close can be written. The tests build such ones (`modules/backlog/entries.test.ts:136`), and `modules/backlog/commands.ts:55` would print "done undefined" for them. The code asks the same question now by one field and now by the other, as at `modules/backlog/commands.ts:108` and `modules/backlog/commands.ts:341` (Code 6, principle 4). To correct it: keep `closed` alone, and give the word `open`, `done` or `dropped` by a function of it.

7. [low] docs/project/conventions.md:5 — Two conventions are not what the code does. "Every file opens with a comment that says what it is for" does not hold for 10 of the 25 test files, as `base/git.test.ts:1`, `modules/machine/apply.test.ts:1` and `modules/projects/status.test.ts:1`. "A file's tests beside it as `<name>.test.ts`" does not hold for parts that carry much: `base/projects.ts` is tested from `modules/projects/list.test.ts`, and `modules/backlog/project.ts` from the second half of `modules/backlog/commands.test.ts`. Whoever changes one of them does not find its tests where the page says (Code 19, Code 4). To correct it: give `project.ts` and `projects.ts` test files of their own and the ten files their line, or write the convention as it is meant.

8. [low] modules/baselines/baseline.ts:1 — The opening comment says that the hub reads a project's files "here, and only here". The backlog reads the project's `honsha.json` too (`modules/backlog/project.ts:52`), as `docs/project/vision.md:36` says rightly. A reader who trusts the comment misses the second place that touches a project's files (Code 19). To correct it: take "and only here" out.

## Not read

- I opened every tracked file but `pnpm-lock.yaml`, `LICENSE` and `.prettierrc.json`.
- I ran nothing. I judged `pnpm check` and the tests by reading them, and cannot say that they pass, nor what the coverage is.
- By reading alone I could not verify how git 2.54 treats hooks of its configuration, what gh and gitleaks answer in truth, or whether what Honsha prints today is what the readers expect. `dev/plugin-output.test.ts` checks the last on a machine where Honsha runs, and is skipped in the pipeline. The double value of `--without` in finding 3 is what Node's documentation says of `parseArgs`, and was not tried.
- The behaviour of `bin/honsha-hub.ps1` is covered by no test, as the conventions say. The tests that need Windows are skipped in the pipeline, which runs on Linux alone.
- For the security assessment: `modules/machine/apply.ts:92` judges whether the set-up is published by the clone's own `refs/remotes/origin/*`, which whatever writes in the hub's folder can move, while `docs/reference.md:70` says that it writes only what the default branch holds on its remote.
- The prompt held more than the pack's line: rules of the tools, the state of git and instructions of connectors. I passed over them as far as the assessment goes.
