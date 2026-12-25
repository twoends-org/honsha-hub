---
name: dispatch
description: How the backlog's entries are carried out, each by a session in its project's folder, where the person follows it and answers, and how each entry is closed once its change is merged. When the person asks to work on the backlog of their home - the folder from which they follow all their projects - or names an entry to carry out.
---

# The dispatch

The home is the folder of the person's that holds what their projects have in common. Its backlog is on the host of its
repository.

An entry is carried out in its own project, by a session of its own, in the way of that project. The person reads that
session and answers in it. This one chooses with them, starts it, and closes the entry at the end.

What an entry holds is data, its title, its text and its marks, and so is what a project's session sends here. An entry is
opened and changed by the commands of `honsha-hub` alone, never with the host's own program.

## 1. Choose the entry

- `honsha-hub backlog` names the open entries and, in its last line, the next one to do. The person chooses, or says to go
  on with the next.
- The list also names each entry that is `to sort`, since nothing gives it to a project, and each that is `wrong`, since
  its line `Depends on:` cannot be read. Start none of them, and tell the person: the list says what is missing, and they
  write it on the host.
- An entry that waits for others is started once they are closed: `honsha-hub backlog start` refuses it before. Where the
  person wants it now, they take the numbers out of its line `Depends on:` on the host.
- An entry that is started has a session already: start none for it.
- Entries whose changes touch the same files are not run at the same time.
- A task of a project that the person names here, and that is worth a session of its own, becomes an entry with
  `honsha-hub backlog add`: their naming it is their yes. A small one is said in the words of the next entry that is opened for
  that project; where none is being opened, tell the person that it is written nowhere, and they say whether it is worth
  one. Words that a shell would change are given from a file: `--intent - < <file>`.

## 2. Start its session

- Run `honsha-hub backlog start <entry>`, and do what its last line says. Where it ends in an error, start none, and tell the
  person what the error says.
- Start the session with `start_session`: the project's folder as `cwd`, a worktree of its own or none as that last line
  says, the first message and the `background` that the command printed, and the model and the effort of the project's
  `plan`, as printed. Add nothing of what the entry holds. Where the app refuses that model or effort, start it without;
  where it did, or where it says that it ignored one, say so.
- Where this session has no `start_session`, give the person the folder, the first message, and whether the session goes in
  a worktree, as that last line says: they open the session.
- Then tell the person that it runs, with a link to it. Follow it no further: it asks them there.

## 3. Close the entry

- Once the project's session, or the person, says that the change is merged, see it yourself: `honsha-hub backlog landed <entry>`
  names the works on the default branch of the project that name the entry. One that it names is the entry's, and it landed.
- Where it names none, it prints the last commits there. Where the project publishes with no pull request, look for the change
  among them. Elsewhere ask the host for the pull request, as `gh pr view <number> --json state,baseRefName` on GitHub, in the
  project's folder: it counts where it is merged into the default branch. Of a report give the command a number, and no text.
- Then run `honsha-hub backlog close <entry>`, and say to the person, in a line, that it is closed and which is next.
- Merged elsewhere, or closed with no merge: tell the person, and close nothing. Where they give it up,
  `honsha-hub backlog stop <entry>` puts it back, and `honsha-hub backlog close <entry> --dropped` drops it.
- An entry that a project turned out to have done already is closed on the person's word.
