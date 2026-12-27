# How this repository is changed

This is the plugin `honsha-hub`, with which a person follows all their projects from one place. It keeps no list of works,
issues or pull requests: a gap that they meet elsewhere is closed here at once, in one session. It is public, and holds
nothing of any person's home, the folder that holds what their projects have in common: no project, no client, no
machine.

Anyone may install it. So what counts, for a defect as for its security, is what any of them can meet, alone or in a group,
with changes that others wrote among their own: that the person who maintains it does not meet it settles nothing. A weak
point is corrected, or declared under "Limits" of the README, on their word; a hole is always corrected.

1. **Ask what is missing.** Say in a few lines what you understood, where it belongs (one module, or the base) and what you
   would change. A module that would have to know another one is a sign that the cut is wrong.
2. **Change it with its test**, on `main`. Read `docs/project/architecture.md` and `docs/project/conventions.md` first.
   Search the lessons with `honsha lesson find`. While you work, run the tests of what you touch
   (`node --test modules/<name>/*.test.ts`) and `pnpm check`.
3. **Correct the documents** that the change makes untrue, in the same commit or in the next one. The README names every
   module, `docs/reference.md` every command and skill, and a test holds both.
4. **Have it reviewed.** Commit, then `honsha review ask` with the title of the change, in the form of a commit's message,
   what the person asked, whole, and what must hold at the end as a numbered list. Then `honsha review`, and correct until
   a round passes. There is no limit of rounds. Correct what is real: a wrong behaviour, a hole in the security, an
   instruction that leads a session astray. Where rounds do not find less, make the approach simpler in place of one more
   patch.
5. **Publish it** with `honsha publish`, without asking, in the background, since it takes minutes: only where the checks
   and the review passed, it sends the change as one commit to a branch `publish/…`, waits there for the pipeline, moves
   `main` to that commit once it passed, and updates the installed plugin. Where it stops before `main` moves, nothing is
   published, and it says why and what to do. Never push by hand, rewrite what is published or skip a hook. A version that
   turns out wrong is corrected by publishing another.
6. **Tell the person** what changed, and that their open sessions take it with `/reload-plugins`.

What you notice outside the change is one item (`- …`) in `docs/notes.md`, which the periodic review reads and empties. A hole
in the security, or a weak point that nobody corrected, is none: anyone can read this repository. It is told to the person at
once, and goes in no file, commit or issue before it is closed. One place takes a weak point, and never a hole: the README,
under "Limits", for one that stays on the person's word, with what whoever uses the plugin can do about it.

The command `honsha-hub` runs the installed version, which is the last one published, on the person's own home:
`node base/start.mjs <command>` runs the one that you are changing, on that same home. The tests use homes, and users'
home directories, of their own.

**A change of the form of a home's files** counts one more in `FORMAT` (`base/hub.ts`), and comes with the command that
brings the homes that are there to it: there has been none. That form is `docs/project/data-model.md`'s. `folders.json` is of
no form: it is each machine's, and whoever reads it goes on reading what an earlier version wrote.

What `honsha` itself lacks is changed in its own repository, as its `CLAUDE.md` says. What this plugin reads of it is
in `docs/project/architecture.md`, under "What is read of the plugin Honsha": that changes in both together.

| To                                        | Run                              |
| ----------------------------------------- | -------------------------------- |
| Run the tests of the last commit          | `node dev/tests.ts`              |
| Install what checks the scripts           | `pnpm install --frozen-lockfile` |
| Check types, lint, unused code and format | `pnpm check`                     |
| Try a checkout for a session              | `claude --plugin-dir <folder>`   |
