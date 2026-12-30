# 0003 Start a session in a project's folder where it stands on the default branch, and elsewhere at the person's word

- Lane: planned
- Status: closed
- Branch: work/0003-start-on-the-default-branch
- Opened: 2026-12-30T12:08+01:00
- Closed: 2026-12-30T14:12+01:00
- Development: 1h 54m

## Intent

After the work 0002 the person asked for one more, small one, on where `backlog start` has a session begin when it takes no
worktree:

- whether a join to Honsha did not end is told by the project's real default branch, and not by the branch that the folder's
  profile names alone;
- a session begins in a project's folder at once where the folder stands on the default branch; where it stands on another, the
  person hears first which branch that is and who made its commits, and the session begins at their word;
- `docs/project/architecture.md` says when a project is not known to publish from its default branch, and so gets a worktree.

After three rounds of the review they decided, on the same day, that a command says how a folder stands, `honsha-hub backlog look`, and
that `dispatch` runs it in the place of commands of git typed by hand: the rule of the default branch is then written once.

## Scope

In:

- `joinOf` and what `backlog start` prints last.
- A command that only reads, `honsha-hub backlog look <folder>`.
- The skill `dispatch`, where it starts a session with no worktree.
- What `docs/project/architecture.md` says of `backlog start`.

Out:

- The brief: its words on the branch and on the person's yes stay, as a second look by the session itself.
- A project that is worked on in a worktree: its folder stays on whatever branch it is on, as today.
- `backlog landed`, which asks `origin` for its default branch already.

## Acceptance criteria

1. Where the usual default branch, `origin`'s where git knows it, holds a `honsha.json`, the project has joined, whatever branch the
   folder's own profile names: `backlog start` gives a worktree, and says of no join that it did not end. A join whose profile the default
   branch lacks is told as today.
2. Where a session takes no worktree and the folder does not stand on the project's default branch, or git does not know which that is,
   the last line of `backlog start` has the session begin only at the person's word, once they were told which branch the folder stands on and who
   made its commits. The line names no branch: what a project wrote is not printed.
3. Where the folder stands on the default branch, or holds no commit yet, and where the session takes a worktree, that line is as today.
4. `dispatch` begins no session in such a folder before the person's word, for an entry or for a part of a change with none, and passes over
   nothing that it sees there. It types no command of git for this.
5. `docs/project/architecture.md` says both, and that a project is known to publish from its default branch only where the clone knows a
   default branch, `origin`'s where it has one, and the profile there names, or leaves to be, the same branch as the folder's own.
6. `honsha-hub backlog look <folder>` says which branch the folder stands on, which is the default one, by the rule of `backlog start`,
   and who made the commits that the default one lacks; what is not committed; and what is not published of the branch that is there and of the
   default one. Its last line says whether the person is to be told first. It changes nothing, asks no remote, and starts no program that the
   configuration in the folder's `.git` names.
7. Where the folder has an `origin` whose default branch git does not know, no branch is taken for the default one: `backlog start` and
   `backlog look` say so.

## Plan

1. **The join** (`modules/backlog/project.ts`). `begun` asks also that the usual default branch holds no profile, by the same list of names that
   `none` and `publishes` go by. The test comes first: a folder whose profile names a branch with no profile, in a project that has joined.
2. **Where the folder stands** (the same file). A function says whether `HEAD` is on the default branch: the one that the profile on the
   usual default branch names, or that branch itself where it holds none. Where there is an `origin`, only the branch that git knows as its
   default one counts. Whatever is not known is a no. A repository with no commit yet
   counts as a yes, since nothing is there to look at.
3. **The last line** (`modules/backlog/commands.ts`). For the three cases with no worktree, and only on a no, it has the person told and
   asked before the session begins. The entry is marked as started all the same, as where the session waits for the folder: `backlog stop`
   puts it back. An error in place of the line was considered, and a join that goes on in its own branch would then never start.
4. **`backlog look`** (`modules/backlog/look.ts`). It asks git through `runGit`, as all that this plugin asks of a project's folder, and
   goes by the same function for the default branch. Of a branch it names the authors, all of them, and not its commits' titles; of what is not
   published the commits. It turns off
   every filter of files, the person's own as well (`base/git.ts`). It answers where the module `backlog` is off too, or the machine knows no home,
   since `dispatch` acts there (`base/cli.ts`). In a clone that lacks some of its objects it ends in an error where git, older than 2.45, could
   not be told to ask no remote.
   **`dispatch`** runs the command for an entry whose session takes no worktree and for a part with none, and does what its last line says.
   Words in the skill for the same rule were tried, and differed from the code at each round.
5. **The documents**: `docs/project/architecture.md` on `backlog start`, on the new command and on what it does not run, and the reference.

**What it costs**: a join that goes on in its own branch now asks the person twice, once before its session and once in it.

**What could go wrong**: a clone that does not know `origin`'s default branch asks each time. The command says what makes it known,
`git remote set-head origin --auto`.

Of `honsha topics`: the cards code and security.

Writes: base/git.ts, base/git.windows.test.ts, base/cli.ts, base/cli.test.ts, base/module.ts, modules/backlog/, dev/links-testing.ts, dev/without.test.ts, docs/project/architecture.md, docs/project/vision.md, docs/reference.md

Approved: the person approved this plan and its lane on 2026-12-30, and on the same day, after the third round, the command `backlog look` and what goes with it. After the fourth round, on the same day, they approved what point 4 says of the filters, of the module that is off and of a clone that lacks objects.

## Outcome

### What changed

- A project has joined Honsha where its real default branch holds a `honsha.json`: a branch that the folder's profile names in its
  place no longer makes `backlog start` speak of a join that did not end.
- Where a session takes no worktree and the folder does not stand on the default branch, or git does not know which that is, the last
  line of `backlog start` has it begin at the person's word alone, once they heard what `backlog look` says of the folder. Everywhere else
  the line is as it was.
- `honsha-hub backlog look <folder>` says how a folder stands, and in its last line whether the person is to be told first. `dispatch` runs
  it for an entry and for a part of a change with none, and types no command of git. The command runs no filter of files, and answers where
  the module `backlog` is off too.
- Where there is an `origin`, only the branch that git knows as its default one counts, or the one that the profile there names.
- `docs/project/architecture.md` says all of it, and when a project is known to publish from its default branch.
- Each new behaviour has a test that failed without it.

### Deviations

- git tidies up nothing by itself in a folder where this plugin runs it (`base/git.ts`), which the plan did not name.

### Left over

- `docs/project/architecture.md` says of `backlog start` that a session with no worktree starts at once where the folder stands on the default
  branch, and does not say that it does so in a repository with no commit yet too.

### Review

- Round 1, on 45e5f93: reviewer fail (4 medium, 2 low); security-reviewer pass (1 low); the checks failed
- Round 2, on 456d8fc: reviewer fail (2 medium, 2 low); security-reviewer pass (1 low)
- Round 3, on 2282dc6: reviewer fail (2 medium, 2 low); security-reviewer pass (1 low)
- Round 4, on 98ad038: reviewer fail (5 medium, 2 low); security-reviewer fail (1 high, 1 medium, 1 low)
- Round 5, on b35a527: reviewer fail (2 medium, 2 low); security-reviewer pass (1 high)
- Round 6, on facfdc4: reviewer fail (2 medium, 1 low); security-reviewer pass (1 low)
- Round 7, on 38a1580: reviewer pass (1 low); security-reviewer pass
- Round 8, on f1e4f44: reviewer pass (1 low); security-reviewer pass

What the last round left open, in the reviewers' words:

**reviewer**, findings:

> 1. [low] docs/project/architecture.md:114 — the text has a session with no worktree start at once only where the folder stands on the default branch, "and elsewhere once the person was told". A repository with no commit yet starts at once too, whatever its branch is called (`modules/backlog/project.ts:197`, criterion 3). Nothing is there to look at, so nobody is misled into harm: a few words on that case would make the sentence true.

**security-reviewer**: what it left open is not written here, since anyone can read this repository (`public` in `honsha.json`, or in the one merged before it). Its report is kept on the machine that ended the change, in the plugin's folder inside git's own: `review/0003-start-on-the-default-branch/security-reviewer-report.md`.

### Verification

- gitleaks: no secret in the change's commits
- `pnpm check`: passed
- `node dev/tests.ts`: passed
- `verify` took 2m 0s, on the machine that ran it
- coverage: the tests run 100% of the 331 lines that the change adds and the coverage report counts, and the profile asks for 90%; not in the coverage report, which names other files of their kind: `base/cli.test.ts`, `base/git.windows.test.ts`, `dev/without.test.ts`, `modules/backlog/commands.test.ts`, `modules/backlog/dispatch.test.ts`, `modules/backlog/look.test.ts`, `modules/backlog/project.test.ts`
- changed since the plan was approved, in commit e5c451a: Intent, Scope, Acceptance criteria, Plan

Verified on commit f1e4f44 by `honsha work check`, and closed on 2026-12-30 by `honsha work close`.
