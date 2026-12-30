# 0006 Open the portal already filled, from the last answers kept on the machine

- Lane: planned
- Status: open
- Branch: work/0006-portal-opens-filled
- Reference: entry 0020
- Opened: 2026-12-30T17:20+01:00

## Intent

Each opening of the portal begins with no answer, and takes about 15 seconds to fill with four folders. After this one it opens filled.

- The last answers are kept in a file on the machine that the user alone can read, outside every repository: what the page shows and
  when it was read, and no word of a weak point. The page opens with them at once, with their age, and what is old is read again behind it.
  Only the very first opening begins empty. The work 0004 had chosen to keep nothing on the disk: the person agreed to change that.
- The page learns sooner that a reading ended than by loading itself again every 2 seconds.
- GitHub limits how much an account asks, and the portal stays far from it: how long an answer counts as fresh holds from one opening to the
  next, so that opening again soon asks nothing, and a page that stays open asks nothing by itself. Where a new reading fails, as where GitHub
  refuses for too many requests, the page keeps the last answer with its age, says that the new one failed and why, and does not try
  again by itself.
- The plan says how many requests to GitHub one opening makes, with four projects and with twenty, and how long an answer counts as fresh, with why.

Not in it: the contents and the look of the page, which stay as they are but for the words that the points above need; and how fast Honsha
answers, which an entry of the project honsha takes.

Added on the same day, before the plan was approved: the settings of a repository on GitHub are to be read once a day, and not at each new reading, while the alerts follow
how long the plan has an answer count as fresh. "Read again" reads the settings too. What `honsha doctor` says without GitHub, as the reviews that are due, does not age by a day, and the page never
shows a setting of yesterday as just read. Honsha has no way yet to be asked without the settings: this work prepares the portal for it, and the entry 0022, which waits for that way, does it.

It is done when, with answers kept, the page opens filled in less than a second, measured on the person's own home.

## Scope

In:

- The module `portal`: a file of the last answers, how long each counts as fresh, what becomes of a reading that fails, and how the page learns
  that one ended.
- An age and a time to count as fresh for each source by itself, in the file too, so that the settings can become a source of their own with no new form of the file.
- The words that these need, in English and in Italian, and the documents that they make untrue.

Out:

- What else the page shows, and how it looks.
- How long Honsha's commands take, and how many requests they make.
- A script in the page: it goes on running none.
- The settings of a repository as a source of their own, read once a day, with their age on the card: the entry 0022 does it, once Honsha can be asked for the rest without them, and for them alone.
  Until then they are read with the rest, every 15 minutes at the most, and the page says so of all of it.

## Acceptance criteria

1. The last answers of each project are kept in `~/.honsha-hub-portal.json`, which the user alone can read: the numbers, the titles, days and branch of
   the last changes, why something is not known, and when each was read. No text of a vulnerability or of an alert is in it, and it holds no folder that the
   list of the projects no longer has.
2. With answers kept, the first page that a portal gives holds them, each with its age, and says of what is old that it is being read again. With no file, or with one
   that cannot be read or is in another form, the portal opens as on the first day.
3. How a project stands counts as fresh for 15 minutes from the last time that it was asked, whether that reading succeeded or not, and in whichever portal it was: an opening
   or a reload within them asks nothing of GitHub. The last changes, which ask nobody, count as fresh for a minute.
4. The link "Read again" reads all, whatever its age. Nothing else but an opening or a reload by the person begins a reading: a page that stays open begins none.
5. Where the last answer knew all and a new reading does not, for a cause that may pass, as a program that failed or a host that did not answer, the last answer stays with its age. The card then says among the lines of
   the state that the new reading failed, when and why, shows no green mark, and counts no fewer of anything than that reading found. Any other new answer takes the place of the last, and says what it does not know and why.
6. The page loads itself again as a reading ends, and not on a clock: the server holds that request until one ends, for 25 seconds at most. It holds none of whoever is not
   let in.
7. Two portals open at once lose none of each other's answers but where both write in the same instant, and then only until the next reading.
8. Where the file cannot be written, the page says so with why, and works as before.
9. With answers kept, the page opens filled in less than a second on the person's own home: the proof is the measure in the Outcome.
10. The README and `docs/project/` say what is kept, where, for how long an answer is fresh, and that the file can be deleted.
11. The file keeps each source of a project with its own time, and how long it counts as fresh is said for each source in one place. A file that lacks a source, or that holds one that this version does
    not know, still gives the others.

## Plan

**Measured on 2026-12-30**, by counting the connections of a run of `look.ts` in each folder of the person's home:

- How a project stands takes 9 to 11 requests to GitHub's API, and 7 to 8 seconds: 3 to 5 are of `honsha upkeep`, which asks for the alerts, and 6 of `honsha doctor`, which asks for the settings. With four
  folders that is 16 and 24. Its last changes take none, and less than a second.
- The page itself comes 0.6 seconds after the command, and is whole after 14.7. So with the answers kept there is time to spare for the second that is asked.

Requests to GitHub, at the most:

| Folders                      | One opening, after this work | In an hour, opened again and again | One opening, after the entry 0022 | In an hour, then | The settings, once a day |
| ---------------------------- | ---------------------------- | ---------------------------------- | --------------------------------- | ---------------- | ------------------------ |
| Four projects and the home   | 55                           | 220                                | 25                                | 100              | 30                       |
| Twenty projects and the home | 231                          | 924                                | 105                               | 420              | 126                      |

The first opening of a day makes, after the entry 0022 too, as many as one after this work. These are the numbers of Honsha as it is: what its entry 0021 spares comes off them.

GitHub allows an account 5000 requests an hour, which the sessions of the person's projects draw on too. **15 minutes** keeps twenty projects under a fifth of it, where 5 minutes would
take more than half. How a project stands changes by the day, and who wants it sooner has the link.

1. **When a reading failed** (`standing.ts`): each thing that is not known says whether it may pass by itself: a command that failed or did not start, a scan or a host that did not answer. A new answer with one of these takes no
   place of a last one that knew all. Nothing compares what two answers do not know.
2. **The file** (`kept.ts`, new): it reads the file strictly, and takes one that it does not know for none; it writes the whole beside it and puts it in its place, for the user alone. An answer that is
   newer in the file than in the server stays, and a reading that has begun is marked there, so that two portals ask once. Where Windows refuses the file for a moment, it is tried again.
3. **The readings** (`readings.ts`): they begin from the file, take in at each opening what another portal wrote, hold beside the last answer the failure that came after it, and write as each reading ends. A
   time in the future, as after the clock was set back, counts as old. Each source has its own time and its own limit: 15 minutes for how a project stands, one for its changes.
4. **The page learns** (`answer.ts`, `serve.ts`): it asks at once for its next version, by the same header as today and with no script, and names how many readings had ended when it was made. The server answers as
   one more ends, waiting a quarter of a second for others that end together; the browser shows the page that it has until then. At the last one the page goes back to its own address, as today.
5. **The words** (`page.ts`, `words-*.ts`): that a new reading failed, when and why; and that the answers could not be kept.
6. **The documents**, and the tests of each criterion.

**What is left to the entry 0022**, which this work makes a change of a few files: a third source, `settings`, that counts as fresh for a day and that "Read again" reads too; its own age on the card; and the open points
of the two added up on the page. It needs two things of Honsha: the doctor without the settings, for the reviews that are due, and the settings alone, or each of their lines marked as one. With the first
alone the portal could not tell which lines to keep for a day.

**What could go wrong**:

- The browser shows its sign of loading as long as something is read, since the request is held. It is true, and it ends with the last reading.
- The titles of the last changes, of private repositories too, now stay on the disk, where they already are in each project's git. How many weak points a project has stays there too, in a file for the user alone, as the
  page of `due` that says which.
- The link "Read again" has no limit but that nothing is read twice at once: with twenty projects a round takes about a minute, so only who presses it without rest for some twenty minutes reaches GitHub's limit.

**Set aside**: the whole doctor once a day, by which a review that is due would show a day late; a source for the settings already now, which nothing could fill nor try; a script or a stream of events in the page, which would open the policy that lets it run nothing; keeping the file in the home, whose repository others may read; the same 15 minutes for the
last changes, which ask nobody.

**Trials**, by the session: on Windows, on the person's own home, the time from the command to the filled page; that a second opening makes no request to GitHub, by the same count as above; and the page in
the session's browser while it is read again. Nobody tries macOS.

Of `honsha topics`: a new store; a call that can fail or be slow; two processes that must agree, as two portals on one file; an interface for people; text that users read; the cards code and security.

Writes: modules/portal/, docs/project/architecture.md, docs/project/data-model.md, README.md

Approved: 2026-12-30, the whole plan, with the settings read once a day left to the entry 0022; and on the same day, after three rounds of the review that failed, the plan as it stands here, with the criterion 5 and the steps 1 and 2 written again.

## Outcome

### What changed

The portal keeps its last answers in `~/.honsha-hub-portal.json`, for the user alone, and the next one opens with them, each with its age. How a project stands counts as fresh for 15 minutes and its last
changes for one, from one opening to the next; "Read again" reads all. A reading that fails leaves the last answer in its place, and the card says when it failed and why. While something is read the page asks for the one after it,
and the server answers as a reading ends. Two portals opened together read each project once. Each source has its own time in the file, so the settings can become one with no new form of it.

Tried by the session on 2026-12-30, on Windows and on the person's own home, of three projects and the home:

- With no file, the page was whole after 18.5 seconds, in 7 loads, with 40 requests to GitHub's API. The next two openings gave a page with all four cards filled 0.87 and 0.95 seconds after the command was started, a start of Node.js for the
  trial among them, in one load and with no request to GitHub. The browser itself is not in that time: a program took its place.
- In the session's browser the page opened filled, "Read again" led to the page that is being read and back to the page's own address, with the new time on each card.
- With a page of a trial that asks for the next one in the same way, Edge and Firefox drew each page within half a second, while the request for the next was held for 4 seconds.
- With GitHub out of reach, the real Honsha's answer was one that takes no place of a last answer that knew more.
- With the code as it was after the first round of the review, a second portal opened 2.5 seconds after the first: the two made 40 requests together, as one alone, and a third opened filled 0.71 seconds after the command, with none.
- On Windows, with two programs that wrote the file without rest for 5 seconds and a third that read it, no write and no reading was refused. Without the new tries three writes in four were.
- With each of some thirty lines of the change taken out or turned in turn, a test failed.

### Deviations

- A last answer that stays beside a reading that failed counts as many vulnerabilities, alerts, reviews and open points as that reading found, where these are more. The plan had it stay just as it was.
- A reading that has begun is marked in the file, and another portal waits for its answer, for 200 seconds at most, so that two openings within one round ask GitHub once. The plan did not name it.

### Left over

nothing

### Review

<written by `honsha work close`>

### Verification

<written by `honsha work close`>
