# 0010 Change an entry of the backlog in place, and open a closed one again

- Lane: planned
- Status: open
- Branch: work/0010-change-an-entry-in-place
- Reference: entry 0034
- Opened: 2026-12-31T19:46+01:00

## Intent

An entry of the backlog is refined in place, by a command of `honsha-hub`, and keeps its number. Until now a command opens
an entry, closes it and changes its priority alone: whatever else changes costs a new entry in the place of the old one,
or a hand on the host.

- What can be changed: the title, the words, the entries that it waits for, and the project that it is of, each alone or
  together. The words come from a file, as with `honsha-hub backlog add`.
- An entry that was closed too early can be opened again. The plan says whether by this command or by one of its own.
- What `backlog add` refuses is refused here too: a secret, a repository that anyone can read, a sign that it does not
  take. An entry that waits for itself, for one that waits for it, or for one that is not there is refused.
- The command says what stood there and what stands now, so that the session can tell the person. Where the entry changed
  on the host since the session read it, nothing is written over.
- Of an entry that is started it says that its session read the words as they were, and is to be told.
- The words of an entry stay data, and no yes of the person's: that a session can change them gives them no more weight.
- The tracker of GitHub does it, and `docs/trackers.md` says what a tracker written by somebody else has to do.
- Where the skill `honsha-hub:dispatch`, the commands and the documents send the person to the host to correct an entry,
  sort it or change what it waits for, they name the command instead.

It is done when, on the home's backlog, the words, the title, the project and the entries waited for of an open entry are
changed by the command with the number kept, a closed one is opened again, `honsha-hub backlog` and `honsha-hub backlog
show` say the new state, and no text of the plugin asks the person to edit an entry by hand for one of these.

## Scope

In:

- Two commands, `backlog change` and `backlog reopen`, and the sign of an entry, which `backlog show` prints.
- Two calls of the contract of a tracker, `rewrite` and `reopen`, in `github-issues`, in the tracker that the tests keep in
  memory, and in the tests that every tracker passes.
- `byHand` goes out of that contract: it said how a person names the project on the host, and no text says that any longer.
- The skill `dispatch`, the messages of the commands, and the documents that name the host for one of these.

Out:

- The priority, which `backlog priority` changes, and the mark that an entry is started.
- A closed entry is not changed: it is opened again first.
- What `backlog add` takes stays as it is, and so does the brief of a session.
- The history of an entry, and who changed it: the host's page says both.
- The form of the home's files, which hold nothing of this.

## Acceptance criteria

1. `honsha-hub backlog change <number> --sign <sign>` with one or more of `--title`, `--intent` (words, or `-` with a file),
   `--project` and `--after` changes these of an open entry, keeps its number, and leaves the rest of it as it was;
   `--after` names all that the entry waits for from then on, and `--after none` nothing.
2. `backlog show` prints the sign of the entry, before anything that the entry holds. A change with no sign, or with one of
   an entry whose title, text or project is another by now, writes nothing and says to read the entry again; the tracker
   compares them once more, right before it writes.
3. A change writes nothing where gitleaks finds a secret or does not run, where anyone can read the home's repository, where
   the title or the words are what `backlog add` refuses, where the home does not manage the project, and where the entry
   would wait for itself, for one that waits for it, directly or through others, or for one that is not there.
4. A change prints of each part what stood there and what stands now, with every line of it marked as one or the other, as
   data and escaped; and of a started entry that its session read it as it was, and is to be told.
5. An entry whose line `Depends on:` cannot be read, and one that names no project or several, are put right by
   `backlog change` alone.
6. `honsha-hub backlog reopen <number>` opens a closed entry again, with its number and with no session started, says how it
   was closed and since when, and refuses one that is open.
7. The tests that every tracker passes hold `rewrite` and `reopen`, and `docs/trackers.md` says what both have to do.
8. No text of the plugin sends the person to the host to correct an entry, to sort it, to change what it waits for or to
   open it again: each names the command.

## Plan

Lane planned: a public interface, a contract that others may implement, and text that is not trusted written on the host.

**The commands.** `backlog change` is one command, since its parts are changed together as often as alone. `backlog reopen`
is one of its own, as `close`, `start` and `stop` are: it changes how an entry stands and not what it holds, and needs no
sign, since it writes over nothing.

1. **The sign.** `backlog show` prints, before the entry, a digest of its title, its text and its project, and the line that
   changes it. `change` asks for it, so a session changes only what it read. The priority and the mark of the start are not
   in it: neither is written over.
2. **`backlog change`** (`commands.ts`, `entries.ts`): checks what it was given with the checks of `add`, taken out into
   functions that both use; reads the entry and holds its sign; reads each entry named by `--after` by its number, and the
   list of all, closed ones too, to follow who waits for whom; has gitleaks read the title and the text that will stand;
   writes; says what stood and what stands. A part that is given and is the same already does not count, and where none
   is left the command says so and writes nothing. The words, or the line `Depends on:`, that are not given stay. An entry
   whose line cannot be read takes new words only together with `--after`, so that what it meant is not lost in silence.
   Words that begin with a line `Depends on:`, as copied from `backlog show`, are refused: `--after` says that.
3. **The tracker** (`base/module.ts`): `rewrite(item, changes)` refuses where anyone can read the place, as `open` does, and
   where the thing is no longer as `item` has it, and gives back who can read it, which the command says; `reopen(item)`.
   On GitHub `gh issue edit` with the text on its input, and `gh issue reopen`. A label `project:` that a hand typed in
   another form is taken away too, quoted as gh reads its lists.
4. **The messages and the documents**: `to sort`, `wrong`, the refusals of `backlog start`, the skill `dispatch`,
   `docs/reference.md`, `docs/trackers.md`, `docs/project/architecture.md` and `docs/project/data-model.md`. `byHand` goes.
5. **Tests first**, in `modules/backlog`, `modules/github-issues` and `dev/trackers.test.ts`.
6. **A trial on the home's backlog**, by the session, with this checkout: it opens one entry that says that it is a trial,
   changes its title, words, project and what it waits for, closes it, opens it again, and closes it as dropped. It touches
   no other entry, and the dropped one stays among the closed.

What the work assumes: that gh 2.45 and later edits an issue's title, text and labels in one call.

What could go wrong:

- GitHub has no way to say "write only where nothing changed": between the last look and the write a moment stays, in which a
  change by somebody else would be written over. The page of the issue keeps what stood there. It is said in `docs/trackers.md`,
  which asks a host that does have such a way to use it.
- `gh issue edit` may fail when it has changed one part and not another: the error says that part may be changed, and that
  `backlog show` says how the entry stands.
- What somebody else's tracker lacks of the two calls stops at the check of types and at the common tests.

Set aside: a change with no sign, that would compare nothing; the moment of the last change in place of the sign, which a
priority or a comment moves too; an editor of the whole text, where the line `Depends on:` would be typed by hand; a flag of
`change` that opens an entry again.

Of `honsha topics`: code, for one home of each check and the errors; security, for text from outside, what bounds it, and who
can read what is written.

Writes: base/module.ts, base/tracker-testing.ts, base/cli.test.ts, dev/links-testing.ts, modules/backlog/, modules/github-issues/, dev/trackers.test.ts, docs/reference.md, docs/trackers.md, docs/project/architecture.md, docs/project/data-model.md, docs/project/conventions.md, docs/lessons/, docs/work/0010-change-an-entry-in-place.md

Approved: the whole plan, with the trial on the home's backlog, 2026-12-31.

## Outcome

### What changed

`honsha-hub backlog change <number> --sign <sign>` changes the title, the words, the project and what an open entry waits
for, each alone or together, and its number stays; `honsha-hub backlog reopen <number>` opens a closed one again. `backlog
show` prints the sign, a digest of the title, the text and the project: where the entry is another by now, nothing is
written. A tracker has two calls more, `rewrite` and `reopen`, and `byHand` no longer. The messages of `backlog` and of
`backlog start`, the skill `dispatch` and the documents name the commands where they named the host.

The trial on the home's backlog, with gh and GitHub themselves: an entry opened for it had its title, words, project and
what it waits for changed in one call, with quotes, `&`, `$HOME` and letters outside ASCII kept as they were given; a second
change with the sign of before was refused; a wait was taken away; a wait for itself was refused; it was closed, opened
again, and closed as dropped. `backlog` and `backlog show` said the new state each time. Of the first criterion and the fifth this proves that gh takes away the
label of the old project, whose name it is given in quotes: the entry went from one project to another, and its marks held
the new label alone.

Tried on the stand-in of gh alone,
with no proof on GitHub: that a label typed by hand with a comma or a quote in it is taken away, and, of the fifth
criterion, that an entry is given to `shop` where the repository holds `project:Shop`.

### Deviations

- A label `project:<name>` counts whatever its capitals, where before it counted by its exact name alone. GitHub holds one
  label for names that differ in these alone, so an entry with `project:Shop` could not have been given to `shop`. The
  labels of the priority and of the start are read as before.

### Left over

nothing

### Review

<written by `honsha work close`>

### Verification

<written by `honsha work close`>
