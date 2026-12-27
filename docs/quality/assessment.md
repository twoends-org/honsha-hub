# Quality assessment

- Assessed: 2026-12-27
- Commit: 13ff2487693105135831222e32a12ca852e093d5
- Change: assessment-13ff24876931
- Findings: 1 high

## Summary

The project is sound. The base imports no module and no module imports another, and `dev/shape.test.ts` holds that. What a host, Honsha or a hand wrote is read strictly at the boundary, and what is in another form is refused. Errors say what failed and what to do about it. The tests state behaviour, and they cover failures of git, gh, gitleaks and Honsha as well as the good path. The documents of `docs/project/` say what the code does, and all eight findings of the last assessment are closed.

It falls short in one place. `honsha-hub init` tells the person that every project reads the home's lessons even where the command that arranges this failed, because the check for the failure asks for a key that no answer has. Neither the compiler nor a test notices. I would correct that first, together with the form of the answer that let the slip through.

## Findings

1. [high] modules/lessons/module.ts:31 — The failure of `honsha lesson share .` is never seen. `judged` (`base/plugin.ts:174`) gives `{ printed }` or `{ ran, why }`, and this line asks `"says" in shared`, a key that neither form has, so the branch `wrong` cannot be reached. Where `honsha` is not on the PATH, fails or is too old, `init` still prints `ok … every project of this machine reads lessons/`, and the person takes for shared a folder that no project may read. The compiler accepts the line, since `in` with an unknown key only narrows to a value of unknown type; every other caller asks for `why` or `printed`. No test covers it either: `modules/lessons/` has no test file, against `docs/project/conventions.md:49`, and the stand-in for `honsha` always succeeds in the tests that reach this code (`modules/start/init.test.ts:15`, `modules/start/init.windows.test.ts:13`, `dev/without.test.ts:17`). This goes against Code 10, Code 12, Code 15 and principle 5. It is high and not critical because the result is wrong only where the share fails. To correct it: ask `"why" in shared` and print `shared.why`, after a test beside the module in which `honsha lesson share .` fails, and give what `judged` returns a discriminant such as the `ok` of `runGit`, so that the compiler refuses the next slip of this kind.

## Since the last assessment

1. closed — A git that failed was taken for one that said "no". `runGit` now gives a union whose output exists only where the run went well, `originOf` and `knownOf` raise the failure, and `ownRepository` (`modules/start/init.ts:72`) tells a git that did not run from one that found no repository, and refuses where a `.git` is there.
2. closed — `backlog start` started entries that were wrong or that waited for others. It now refuses both (`modules/backlog/commands.ts:392`), and `modules/backlog/commands.test.ts:663` states it, including the cases where the host's list is late.
3. closed — A command line was read in three ways. `given` in `base/words.ts` reads them all by what each command says that it `takes`, called once in `base/cli.ts`, and `base/words.test.ts` tests it.
4. closed — A `gh issue create` that was stopped did not say that the issue may be there. Every failure of a call that was started now says it (`modules/github-issues/gh.ts:214`), and `modules/github-issues/gh.test.ts:301` holds it.
5. closed — JSON written by hand was read in two ways. `objectIn` (`base/files.ts:70`) now drops the mark of the encoding and raises the parser's words with their cause. The reader in `modules/machine/set-up.ts:50` stays apart, and its comment says why.
6. closed — `Entry` held how it stands twice. It keeps `closed` alone, and `statusOf` (`modules/backlog/entries.ts:27`) gives the word.
7. closed — Two conventions were not what the code did. `dev/shape.test.ts:62` now holds the opening comment, `modules/backlog/project.test.ts` exists, and `docs/project/conventions.md:49` says how `base/projects.ts` is tested.
8. closed — The opening comment of `modules/baselines/baseline.ts` no longer says that a project's files are read only there.

## Not read

I opened every tracked file but `pnpm-lock.yaml` and `LICENSE`.

I ran nothing. I judged `pnpm check` and `node dev/tests.ts` by reading them, so I cannot say that they pass, nor what the coverage is. That the compiler and the linter let finding 1 through is what I read from their configuration and from the code that stands on `main`; I did not try it.

By reading alone I could not verify how the installed git, gh, gitleaks and pnpm answer, nor whether the installed Honsha prints what the readers expect. `dev/plugin-output.windows.test.ts` checks the last on a machine where Honsha runs, is skipped elsewhere, and does not run `honsha lesson share .`. The pipeline runs on Linux alone, so the tests that only Windows can pass run on the person's machine only, and `bin/honsha-hub.ps1` is run by no test: both are choices that the conventions state.

For the security assessment: I met no hole that I would name, and I did not look for one.

The prompt held more than the pack's line: rules of the tools, the state of git, instructions of connectors, and the text of Honsha's session hook. I passed over them as far as the assessment goes.
