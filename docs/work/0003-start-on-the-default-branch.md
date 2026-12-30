# 0003 Start a session in a project's folder where it stands on the default branch, and elsewhere at the person's word

- Lane: planned
- Status: open
- Branch: work/0003-start-on-the-default-branch
- Opened: 2026-12-30T12:08+01:00

## Intent

After the work 0002 the person asked for one more, small one, on where `backlog start` has a session begin when it takes no
worktree:

- whether a join to Honsha did not end is told by the project's real default branch, and not by the branch that the folder's
  profile names alone;
- a session begins in a project's folder at once where the folder stands on the default branch; where it stands on another, the
  person hears first which branch that is and who made its commits, and the session begins at their word;
- `docs/project/architecture.md` says when a project is not known to publish from its default branch, and so gets a worktree.

## Scope

In:

- `joinOf` and what `backlog start` prints last.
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
   nothing that it sees there.
5. `docs/project/architecture.md` says both, and that a project publishes from its default branch only where the clone knows
   `origin`'s default branch and the profile there names, or leaves to be, that branch.

## Plan

1. **The join** (`modules/backlog/project.ts`). `begun` asks also that the usual default branch holds no profile, by the same list of names that
   `none` and `publishes` go by. The test comes first: a folder whose profile names a branch with no profile, in a project that has joined.
2. **Where the folder stands** (the same file). A function says whether `HEAD` is on the default branch: the one that the profile on the
   usual default branch names, or that branch itself where it holds none. Whatever is not known is a no. A repository with no commit yet
   counts as a yes, since nothing is there to look at.
3. **The last line** (`modules/backlog/commands.ts`). For the three cases with no worktree, and only on a no, it has the person told and
   asked before the session begins. The entry is marked as started all the same, as where the session waits for the folder: `backlog stop`
   puts it back. An error in place of the line was considered, and a join that goes on in its own branch would then never start.
4. **`dispatch`**. Its section 2 does what the line says, and loses the sentence that passes over what is there of a join. Its section 4 has the
   branch that a folder stands on looked at with the rest: on another than the default one, the part waits for the person's word.
5. **`docs/project/architecture.md`**: the point on `backlog start`.

**What it costs**: a join that goes on in its own branch now asks the person twice, once before its session and once in it.

**What could go wrong**: a clone that does not know `origin`'s default branch, with no `main` and no `master`, asks each time. The line says
what makes it known, `git remote set-head origin --auto`.

Of `honsha topics`: the cards code and security.

Writes: modules/backlog/, docs/project/architecture.md, docs/reference.md

Approved: the person approved this plan and its lane on 2026-12-30.

## Outcome

### What changed

- A project has joined Honsha where its real default branch holds a `honsha.json`: a branch that the folder's profile names in its
  place no longer makes `backlog start` speak of a join that did not end.
- Where a session takes no worktree and the folder does not stand on the default branch, or git does not know which that is, the last
  line of `backlog start` has it begin at the person's word alone, once they heard which branch is there and who made its commits.
  Everywhere else the line is as it was.
- `dispatch` follows that line, and asks the same before a part of a change that has no entry. It passes over nothing that it sees
  in the folder, of a join either.
- `docs/project/architecture.md` says both, and when a project is known to publish from its default branch.
- The new tests failed before the change, and taking each condition of the two functions away was seen to fail one. The commands of git
  that `dispatch` names were run on a repository made for it, with and without a default branch of `origin`.

### Deviations

- Criterion 5 speaks of `origin`'s default branch alone. A project with no `origin` publishes by the default branch of its own clone, as
  before this work, and `docs/project/architecture.md` says so.
- `docs/reference.md` said that `dispatch` starts its sessions without asking again: it names the one case where it asks.

### Left over

nothing

### Review

<written by `honsha work close`>

### Verification

<written by `honsha work close`>
