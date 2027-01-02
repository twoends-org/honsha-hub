# honsha-hub

This is the plugin `honsha-hub`, with which a person follows all their projects from one place. How it is changed is in
[.claude/rules/plugin.md](.claude/rules/plugin.md), which is the same in each plugin of theirs: read it first. What is here
is of this plugin alone.

It holds nothing of any person's home, the folder that holds what their projects have in common: no project, no client, no
machine.

Anyone may install it. So a defect counts, as a weakness of the security does, by what any of them can meet, alone or in a
group, with changes that others wrote among their own: that the person who maintains it does not meet it settles nothing.

The README names every module, `docs/reference.md` every command and skill, and a test holds both.

The command `honsha-hub` runs the installed version, to which `honsha work clear` brings each merge, on the person's own
home: `node base/start.mjs <command>` runs the one that you are changing, on that same home. The tests use homes, and
users' home directories, of their own.

**A change of the form of a home's files** counts one more in `FORMAT` (`base/hub.ts`), and comes with what brings the homes
that are there to it. That form is `docs/project/data-model.md`'s, which says how it was done before. `folders.json` is of no
form: it is each machine's, and whoever reads it goes on reading what an earlier version wrote.

What `honsha` itself lacks is changed in its own repository, as its `CLAUDE.md` says. What this plugin reads of it is
in `docs/project/architecture.md`, under "What is read of the plugin Honsha": that changes in both together.

| To                                        | Run                                                 |
| ----------------------------------------- | --------------------------------------------------- |
| Run the tests of a module                 | `node --test modules/<name>/*.test.ts`              |
| Run the tests of the last commit          | `node dev/tests.ts`                                 |
| Install what checks the scripts           | `pnpm install --frozen-lockfile`                    |
| Check types, lint, unused code and format | `pnpm check`                                        |
| Install what the app in `portal/` needs   | `pnpm --dir portal install --frozen-lockfile`       |
| Bring the browsers that its tests need    | `pnpm --dir portal browsers`                        |
| Check and test the app in `portal/`       | `pnpm --dir portal check`, `pnpm --dir portal test` |
| Try a checkout for a session              | `claude --plugin-dir <folder>`                      |
