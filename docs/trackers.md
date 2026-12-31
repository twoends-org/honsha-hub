# A module that keeps the things to do on another host

The home is the folder of the person's that holds what their projects have in common. The things to do are kept on the
**host** of its own repository, so that the person sees them there and no copy falls
behind. What is particular to one host is a module, as `modules/github-issues/`: a **tracker**. This page says how to make
another: for Bitbucket, Azure DevOps, GitLab, a tool that keeps tasks alone.

## What works without it

Everything but the module `backlog`. A home whose repository is on a host with no tracker is made with
`honsha-hub init <folder> --without backlog`.

## What it gives

A folder `modules/<name>/`. Nothing else in the plugin names it.

| File         | Holds                                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------- |
| `module.ts`  | The declaration, with a `tracker` (`TrackerModule` in `base/module.ts`)                        |
| `<name>.ts`  | The tracker: how a thing to do is read, opened, changed, closed and opened again there         |
| `testing.ts` | `EXAMPLES`, what the common tests try it with (`TrackerExamples` in `base/tracker-testing.ts`) |

| Of `tracker` | What it is                                                                                      |
| ------------ | ----------------------------------------------------------------------------------------------- |
| `label`      | The host's name, as a person writes it                                                          |
| `holds`      | Whether the address of the home's `origin` is of this host                                      |
| `at`         | The `Tracker` of one home: its place in words, `read`, `one`, `open`, `change`, `rewrite`, `close`, `reopen` |

A tracker that is not where the home's repository is, as a tool that keeps tasks alone, answers false to `holds`, and
the person names it in `honsha-hub.json`: `"tracker": "<name>"`. Its `EXAMPLES` give no address then.

A thing to do is a `Kept`: number, title, text, project, priority, whether it is started, how it was closed, who opened it.
The host needs a place for each, but for the last: that is the name of the account that no other can take, and not the one
that it chose to show, and null where the host names none. The text is the plugin's: its first line is `Depends on: …`, and
it goes and comes back as it was given.

## How to make one

1. Copy `modules/github-issues/`, and rename what is GitHub's. An address over ssh may name the host by an alias of the
   person's: `hostBySsh` in its `gh.ts` asks ssh which host that is.
2. Write `EXAMPLES` first: the addresses, and a program that stands in for the host's own, as `standin.ts` does for gh. Run
   `node --test dev/trackers.test.ts`, and go on until it passes.
3. Start the host's program as `run` does in `modules/github-issues/gh.ts`: `onThePathAlone()` first, then `spawnSync` with
   each word an argument of its own, a time limit, and the text on its input. Never with `shell`, nor through
   `base/limited.ts`, which runs fixed lines through one: the title and the text of a thing to do are typed by others. A
   host with no program is asked by a script of your own that is started the same way.
4. Read the answers strictly: what is in another form, or of another repository than the home's, is an error, and never a
   thing to do in some state. A question that fails throws why.
5. Give back what a hand typed as it is: whoever prints it escapes it. Say in no error the address of the remote, which may
   hold a token. Name no secret and ask for none: the program has its own sign-in, which the person makes.
6. Refuse to open a thing to do where anyone can read it: it names the person's projects. Ask the host each time, since a
   repository may be made public at any moment, and open none where the host cannot say who reads it. The common tests try
   it with what `inPublic` of your `EXAMPLES` gives: `null` says that the host has no such place, as a tool for one
   person's tasks, and that test is then not made. With the number of one that you open, give back who can read it, in
   words, a whole organization too: `backlog add` says it to the person. Where a call to open one failed after it was
   started, say that the thing may be there all the same.
7. `change` gives a priority or the mark of a start, and `rewrite` the title, the text or the project, each alone or
   together: what it is not given stays as it is on the host, the priority and that mark too. It refuses where anyone can
   read the place, as `open` does, and gives back who can. Right before it writes it reads the thing once more, and gives it
   to `refuseChanged` of `base/module.ts` with the one that it was given: what somebody changed or closed meanwhile is not
   written over. Where the host takes a write only if nothing changed since a version that you name, use that too. Elsewhere,
   as on GitHub, a change made between that look and the write is lost, but where the host keeps what stood before. Where a
   call failed after it was started, say that the thing may be changed all the same, in part too. `reopen` opens a closed
   thing again, with all that it held.
8. Add tests of your own for how you read the host's answers, as `modules/github-issues/gh.test.ts`.
9. Add the module to the table of `README.md`, and run `pnpm test` and
   `pnpm check`.

The tests reach no host: they prove that the module keeps the contract, and not that the host answers as you expect. Try it
in a home of a trial, on a repository of the host, before you rely on it.
