# 0005 Bring the installed plugin to each merged version by honsha work clear

- Lane: planned
- Status: closed
- Branch: work/0005-update-after-merge
- Reference: entry 0018 of the hub
- Opened: 2026-12-30T14:55+01:00
- Closed: 2026-12-30T15:03+01:00
- Development: 0h 08m

## Intent

Once the person merged a work of this plugin, the installed copy of it is brought to the merged version with nothing for them to run
by hand, as the plugin Honsha does for itself already:

- `honsha.json` has `publish` again, with the update of this one plugin as it stood there before the work 0001. Nothing else of
  the profile changes.
- `.claude/rules/plugin.md` is the text that Honsha holds on its default branch, word for word, so that `honsha-hub baseline`,
  run from the home, finds the same text in both plugins.
- What else of this repository says that the person updates the installed copy of the plugin by hand after a merge is
  corrected. What it says to whoever only installed the plugin stays.

A part by itself, which the person can leave out: the reference that the brief of a session gives for the work of an entry
is one that a work of Honsha may hold too, where a test lets no file name the hub, as `entry 0017` alone; and
`honsha-hub backlog landed` finds the works by the new reference and by the old one, which the works on the default branches hold.

## Scope

In:

- The key `publish` of `honsha.json`.
- `.claude/rules/plugin.md`, and the line of `CLAUDE.md` on the installed version.
- The reference in the brief of `backlog start`, what `backlog landed` looks for, their tests, and the line of
  `docs/project/data-model.md` on it.

Out:

- What is said to whoever installed the plugin: the README, `SECURITY.md`, `docs/reference.md`, the line of a newer version
  at the start of a session and in `status`, and what `docs/project/architecture.md` says of them.
- Every other key of `honsha.json`, and the works that are on the default branch.
- The copy of the rules that the home keeps to compare the plugins with.

## Acceptance criteria

1. `honsha.json` holds `"publish": ["claude plugin update honsha-hub@honsha"]`, and no other key of it differs from `main`.
2. `.claude/rules/plugin.md` is the text of the same file on the default branch of Honsha, sign for sign.
3. No file outside `docs/work/` says that the person updates the installed copy by hand after a merge of this repository:
   `CLAUDE.md` says that `honsha work clear` brings it there. What whoever installed the plugin reads is unchanged.
4. The brief that `honsha-hub backlog start` prints gives `--reference "entry <four digits>"`, with no other word in it.
5. `honsha-hub backlog landed` names the works of the default branch whose reference is `entry <four digits>`, and those whose
   reference is `entry <four digits> of the hub`; a work of another entry, or one that only speaks of this one, is not named.

## Plan

1. **The profile**: `publish` goes back into `honsha.json`, as its last key, with the one command that it had. `honsha work
   clear` reads it from the default branch, so it holds for the merge of this work already.
2. **The rules**: `.claude/rules/plugin.md` is taken from Honsha's default branch on the host. Only the paragraph on the
   installed copy differs today.
3. **`CLAUDE.md`**: the installed version is the one to which `honsha work clear` brings each merge.
4. **The reference**: `referenceOf` in `modules/backlog/commands.ts` gives `entry 0012`, and `landedIn` in
   `modules/backlog/project.ts` takes the forms to look for, the new one and the old one, each a whole line. The tests come first:
   the brief gives the new form, both forms are found, and `dev/plugin-output.windows.test.ts` opens a work with the new one.
   `data-model.md` says the two.

Trials: the session runs `honsha-hub baseline` from this machine before the merge against the text, and after the merge
`honsha work clear`, which has to say that it ran the command; then the installed copy is of the merged commit.

What could go wrong: the update fails, as with no network. Then `honsha work clear` says so, and runs it again the next time. A
machine with an older version of this plugin does not find a work of the new form by `backlog landed`: it prints the last
commits, as for any work that it does not find.

Set aside: `entry 0012 of the home`, which would tell this list from another that a project may number alike. Honsha's works
hold `entry 0014` and `entry 0017` alone already, and would not be found by it. The cost that is left: in a project whose
works cite a list of its own by the same words, `backlog landed` could name one of those.

Of what `honsha topics` lists, two bear on this: the versions that run side by side, answered by the two forms, and a command
that a merged profile runs, which is one fixed line with nothing of a change in it.

Writes: honsha.json, .claude/rules/plugin.md, CLAUDE.md, modules/backlog/commands.ts, modules/backlog/commands.test.ts, modules/backlog/project.ts, modules/backlog/project.test.ts, dev/plugin-output.windows.test.ts, docs/project/data-model.md

Approved: 2026-12-30, the whole plan, the new reference included, and that a session has the installed copy updated through `honsha work clear` after each merge.

## Outcome

### What changed

- `honsha.json` names under `publish` the update of this plugin, which `honsha work clear` runs once a work is merged.
  `.claude/rules/plugin.md` and `CLAUDE.md` say so.
- The brief of `backlog start` gives `entry <four digits>` as the reference, and `backlog landed` finds the works that hold it
  and those that hold the longer form of before.

Proofs beside the tests:

- 1: `git diff main -- honsha.json` shows the key `publish` alone, and the comma before it.
- 2: a `diff` of `.claude/rules/plugin.md` with the file that the host gives of Honsha's default branch found nothing on
  2026-12-30.
- 3: a search of the repository outside `docs/work/` for `plugin update`, `by hand` and `installed` left only what whoever
  installed the plugin reads, which this work did not change.

### Deviations

none

### Left over

nothing

### Review

- Round 1, on be95d4c: reviewer pass (1 low), 1 criterion not verified; security-reviewer pass

What the last round left open, in the reviewers' words:

**reviewer**, findings:

> 1. [low] modules/backlog/skills/dispatch/SKILL.md:53 — "One that it names is the entry's, and it landed" is now said with no reserve, while the approved plan accepts that `backlog landed` may name a work whose `entry 0012` is of a list of the project's own. In such a project a session that was told of a merge which did not reach the default branch would take the other work for the proof, and close the entry. The person took that cost with the plan, so this fails nothing; a few words there, to look at whether the work named is the one that was reported, would keep the skill true.

**reviewer**: what it saw of the security goes in no commit. Its report is kept on the machine that ended the change, in the plugin's folder inside git's own: `review/0005-update-after-merge/reviewer-report.md`.

**security-reviewer**: what it left open is not written here, since anyone can read this repository (`public` in `honsha.json`, or in the one merged before it). Its report is kept on the machine that ended the change, in the plugin's folder inside git's own: `review/0005-update-after-merge/security-reviewer-report.md`.

### Verification

- gitleaks: no secret in the change's commits
- `pnpm check`: passed
- `node dev/tests.ts`: passed
- `verify` took 1m 46s, on the machine that ran it
- coverage: the tests run 100% of the 12 lines that the change adds and the coverage report counts, and the profile asks for 90%; not in the coverage report, which names other files of their kind: `dev/plugin-output.windows.test.ts`, `modules/backlog/commands.test.ts`, `modules/backlog/project.test.ts`
- criterion 2, not verified by the review: not verifiable from the code — Honsha's default branch is outside this repository, so I could not compare the two texts sign for sign. Here only the paragraph on the installed copy changed (`.claude/rules/plugin.md:12-14`), as the plan says. The proof is the run of `honsha-hub baseline` that the plan names, against Honsha's default branch.

Verified on commit be95d4c by `honsha work check`, and closed on 2026-12-30 by `honsha work close`.
