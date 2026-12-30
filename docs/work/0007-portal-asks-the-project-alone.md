# 0007 Have the portal ask Honsha for the project alone, and for its settings once a day

- Lane: planned
- Status: closed
- Branch: work/0007-portal-asks-the-project-alone
- Reference: entry 0022
- Opened: 2026-12-30T20:29+01:00
- Closed: 2026-12-30T20:59+01:00
- Development: 0h 30m

## Intent

The portal shows nothing of the machine, and yet each project that it reads has Honsha check the tools and ask GitHub for a newer version of the plugin. Honsha can be asked for the project alone
by now, so the portal asks so. It is done when one opening makes none of those checks, and the page says the same as before.

The work 0006 left a second part to this entry, which the person had decided on 2026-12-30: the settings of a repository on GitHub are read once a day and not at each new reading, with their own age on the card, while the
alerts follow the quarter of an hour of how a project stands. "Read again" reads the settings too. What the doctor says without GitHub, as the reviews that are due, does not age by a day, and the page never
shows a setting of yesterday as just read.

Added on the same day, before the plan was approved: where the vulnerabilities or the alerts of a project are not known, the page and the file of the portal say so in words of the portal's own, and Honsha's words are there where they
explain why a reading failed. A plugin Honsha that is older than the two options is borne, the daily reading takes few projects at a time, and the plan counts the requests of an opening with four folders and with twenty projects.
What the page holds and how it looks stays as it is, but for the words that these points need.

## Scope

In:

- What the module `portal` asks of `honsha doctor`, and the settings as a source of their own in its readings, in its file and on its page.
- What `base/` knows of the doctor's options and of the key `asked` of its lines.
- What the page and the file say where the vulnerabilities or the alerts are not known.
- The words that these need, in English and in Italian, and the documents that they make untrue.

Out:

- `honsha upkeep`, which the portal goes on running as it is: it has no such option. It asks GitHub for no newer version of the plugin; of the machine it reads the lessons, and the versions of the tools that these name.
- `status` and `due`, which show the machine and go on asking for it.
- What the page counts, and how it looks, but for the age of the settings and the words of the criterion 9.

## Acceptance criteria

1. Each `honsha doctor` that the portal runs has `--read-only` and `--project`: none checks the tools of the machine or asks for a newer version of the plugin.
2. How a project stands is read with `--without-host` too, at most every 15 minutes as today, and takes from it no line that the doctor left unasked: such a line is neither counted nor said as not known.
3. The settings are a source of their own: the lines of a doctor that asks the host which the doctor without the host left unasked, whichever these are, with no list of them here. They count as fresh for a day where all of them was known,
   and for 15 minutes where something was not or the last reading failed.
4. "Read again" reads the settings too, whatever their age.
5. The card adds up the open points of the two, and says once what neither knows. It says when the settings were read, in English and in Italian, and that a new reading of them failed, when and why, as of the other sources.
6. A card says how the project stands, and that it is in order, only once both were read for a first time. Until then it says that it is being read.
7. The file of the last answers keeps the settings under `settings`, in numbers and with no word of a weak point. One written by the version before still gives the other two sources.
8. A Honsha that lacks the options is said on the card to be too old, with no older form of the command run in its place, and what `honsha upkeep` says there is shown all the same.
9. Where a line of Honsha's says that the vulnerabilities or the alerts are not known, the page says it in its own words, and that a session in that project can say why: Honsha's words of it are neither on the page nor in the file, also
   where the file was written by the version before. They stay where a command failed, and for the reviews, the settings and the other open points.
10. At most two projects have their settings read at once.
11. The README and `docs/project/` say what is asked, how often, and what is kept.

## Plan

**Measured on 2026-12-30**, in this repository, by the connections that pass a proxy of the trial's own:

| Command                                              | Time  | To GitHub's API | For a newer version |
| ---------------------------------------------------- | ----- | --------------- | ------------------- |
| `honsha upkeep`                                      | 4.9 s | 5               | 0                   |
| `honsha doctor --read-only`, as today                | 4.3 s | 4               | 1                   |
| `honsha doctor --read-only --project`                | 3.0 s | 4               | 0                   |
| `honsha doctor --read-only --project --without-host` | 0.9 s | 0               | 0                   |

Requests to GitHub's API of one opening in which all is old, by these numbers:

| Folders                      | Today | After this work | After it, once a day |
| ---------------------------- | ----- | --------------- | -------------------- |
| Four                         | 36    | 20              | 36                   |
| Twenty projects and the home | 189   | 105             | 189                  |

Opened again and again for an hour, twenty projects make 420, and 84 more once a day, of the 5000 that GitHub allows an account. Each command asks two things at once at most: with three projects read for their state and two for
their settings, 10 requests go together at the most, where today they are 12.

The two options are enough to have the settings alone, and nothing is asked of Honsha: the lines that the doctor leaves unasked without the host are the settings, and it marks each.

1. **What is asked** (`base/plugin.ts`, `base/report.ts`): the two new forms of the doctor, as fixed strings; and the key `asked` of the lines of a point of the standard and of who can read the repository.
2. **The two sources** (`look.ts`, `standing.ts`): `standing` runs `upkeep` and the doctor without the host, and passes over the lines that were not asked. `settings` runs the doctor with the host and without it, side by side: the second says which
   lines of the first are settings, and costs a second and no request. It gives the open points among them, and what is not known. What is not known of the vulnerabilities and the alerts gets a reason of the portal's own,
   in the one place where such a line is made, and again as the file is read.
3. **The readings** (`readings.ts`, `kept.ts`): the third source, two projects at once. How long an answer is fresh depends on whether it knew all: a day for the settings, or else a quarter of an hour. So a project that joined
   Honsha, or a plugin that was updated, does not show the old answer for a day.
4. **The page** (`cards.ts`, `page.ts`, `words*.ts`): the two are put together for the card, so that it says the same as today, with the age of the settings beside the other two.
5. **The documents**, and the tests of each criterion, each seen to fail first.

**What could go wrong**:

- A setting that somebody changes on GitHub shows after a day at the most, or at once by "Read again". The card says when the settings were read.
- The first opening after the update says "being read" until the settings came, some seconds. An answer of before, which held the settings too, is added to them until it is read again, within a quarter of an hour: an open point may count
  twice until then, where the profile does not say who can read the repository.
- Why the vulnerabilities are not known is one step further away: a session in the project, or `honsha upkeep` there, says it.
- A repository of which GitHub never says some setting is asked every quarter of an hour, as today: no project of the person's is so now.

**Set aside**: the change of the options alone, with the settings read every quarter of an hour as today, which is a few lines and leaves out what the person had decided; a list of the settings kept here, which a new one of Honsha's would make untrue;
to read which lines are settings from the last answer of the other source, which ties two sources that end at different times.

**Trials**, by the session: on Windows, on the person's own home, one opening with nothing kept and one with the answers kept, with the connections counted as above and the numbers on each card compared with those of the version before.

Of `honsha topics`: an older and a newer version on one file; a call that can fail; an interface for people; text that users read; the cards code and security. No new way in, and no new data but numbers.

Writes: base/plugin.ts, base/report.ts, base/report-testing.ts, modules/portal/, docs/project/architecture.md, docs/project/data-model.md, README.md, dev/plugin-output.windows.test.ts, modules/projects/status.test.ts, docs/lessons/

Approved: 2026-12-30, the whole plan as it stands here, with the settings read once a day and the words of the criterion 9.

## Outcome

### What changed

The portal asks `honsha doctor` for the project alone: none of its readings checks the tools of the machine or looks for a newer version of the plugin. How a project stands is read every quarter of an hour at the most, without
the host's settings. These are a source of their own, read once a day where all of them was known, with their own age on the card and in the file of the last answers. "Read again" reads them too. The card adds the two up and
says the same as before. Where the vulnerabilities or the alerts are not known, the page and the file say it in the portal's own words, and that a session in that project can say why.

Tried by the session on 2026-12-30, on Windows and on the person's own home, of three projects and the home, with the version before and this one one after the other, each with a file of the trial's own, and with the
connections counted:

| Opening                                        | Whole after | To GitHub's API | At once, at the most | For a newer version |
| ---------------------------------------------- | ----------- | --------------- | -------------------- | ------------------- |
| Before, with nothing kept                      | 11.5 s      | 32              | 9                    | 4                   |
| Now, with nothing kept                         | 10.6 s      | 32              | 7                    | 0                   |
| Now, with a state of 16 minutes ago            | 8.6 s       | 16              | 4                    | 0                   |
| Now, opened again at once                      | at once     | 0               | 0                    | 0                   |
| Now, the first time on the file of before      | 8.9 s       | 16              | 4                    | 0                   |

The numbers on each of the four cards were the same in all of them. The page was not looked at in a browser: its text is held by the tests alone, and its look did not change.

### Deviations

none

### Left over

- `dev/tests.ts` ends with 1, and says nothing of why, where every test passed and Node.js could not read one file of the coverage. It was so once in this work, in the tests of Windows. The script could print that warning, or tell the two apart.

### Review

- Round 1, on 4073ade: reviewer fail (4 medium, 3 low); security-reviewer pass
- Round 2, on 7cfa397: reviewer fail (2 medium, 2 low); security-reviewer pass; the checks failed
- Round 3, on 1ff6956: reviewer pass (3 low); security-reviewer pass

What the last round left open, in the reviewers' words:

**reviewer**, findings:

> 1. [low] modules/portal/standing.ts:221 — a point of the standard is now found again by its title, but a lacking line of another kind is still told by a count of all the lines, those of the standard among them. Take a doctor without the host that leaves unasked who can read the repository and one point. With the host, it answers that point, says one more point that nothing marked, and is silent on who can read. The two counts agree, so the settings count as all known for a day. Counting only the lines of other kinds against each other would close it. I know of no Honsha that does this.
> 2. [low] modules/portal/page.ts:99 — where the cause is no failed command, the line of a failed reading still names only the first part that is not known. Given a last answer that knew all, then an `upkeep` whose host did not answer and a doctor that ran out of time, the card says "Vulnerabilities not known". It does not say that the reviews and the open points were not read either: `failureOf` keeps the first cause that may pass and drops the others that may pass.
> 3. [low] dev/plugin-output.windows.test.ts:254 — `settingsOf` now relies on the doctor giving a point the same `title` with the host and without it, and the test against the real plugin compares only the number of lines. If Honsha worded a title otherwise in the two runs, every card would go on saying "Open points not known" and never be in order, with no test here failing. That file is there to notice such a change first.

**security-reviewer**: what it left open is not written here, since anyone can read this repository (`public` in `honsha.json`, or in the one merged before it). Its report is kept on the machine that ended the change, in the plugin's folder inside git's own: `review/0007-portal-asks-the-project-alone/security-reviewer-report.md`.

### Verification

- gitleaks: no secret in the change's commits
- `pnpm check`: passed
- `node dev/tests.ts`: passed
- `verify` took 1m 49s, on the machine that ran it
- coverage: the tests run 100% of the 218 lines that the change adds and the coverage report counts, and the profile asks for 90%; not in the coverage report, which names other files of their kind: `dev/plugin-output.windows.test.ts`, `modules/portal/kept.test.ts`, `modules/portal/look.test.ts`, `modules/portal/open.windows.test.ts`, `modules/portal/page.test.ts`, `modules/portal/readings.test.ts`, `modules/portal/standing.test.ts`, `modules/projects/status.test.ts`

Verified on commit 1ff6956 by `honsha work check`, and closed on 2026-12-30 by `honsha work close`.
