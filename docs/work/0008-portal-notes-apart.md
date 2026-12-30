# 0008 Tell apart in the portal what waits for the person and what waits for the next upkeep

- Lane: planned
- Status: closed
- Branch: work/0008-portal-notes-apart
- Reference: entry 0023
- Opened: 2026-12-30T21:56+01:00
- Closed: 2026-12-30T22:17+01:00
- Development: 0h 21m

## Intent

The portal counts as open points, in yellow, what the works of a project left for the next review of its upkeep: findings that
a reviewer left open, things left over, lessons on an older version of a tool. Nothing of it waits for the person now, the
number grows with each work that is merged, and a project in order looks as if it had trouble.

After this work the card tells two things apart:

- Yellow is for what asks something of the person now, as a review that is due or a setting that is not in order.
- What waits for the next review of the upkeep is one grey line with its number, as "21 notes for the next review". It does not
  keep a card from saying that the project is in order.

Vulnerabilities and alerts stay red, and what is not known is said as today. The plan says of each kind of line of `honsha
upkeep` and `honsha doctor` on which side it goes, with why, and a kind that the portal does not know yet goes on the yellow
side.

It is done when, on the person's own home, the cards of honsha and honsha-hub say that they are in order, with their notes in
grey, and the one of the third project keeps its vulnerability and its reviews; in English and in Italian.

## Scope

In:

- On which side the portal counts each line of `honsha upkeep`, and the number of the notes among a project's last answers.
- The grey line of the card, in English and in Italian.
- That the reader of Honsha's lines says where a line is about something that is not known here.
- The README, the reference and the documents of the project where they say what the card counts.

Out:

- A list of the notes, which the page of each project may have by another entry.
- How Honsha counts them, and what it prints.
- Everything else of the page, its look and what it asks of GitHub.
- What `honsha-hub due`, `status` and `cross-review` say of the same lines.

## Acceptance criteria

1. The lines of `honsha upkeep` that the plan's table puts on the grey side are counted as notes, and in no other number.
2. Every other line that names something to do is counted as today: in yellow, or in red where it is a vulnerability or an
   alert. A line of the doctor is never a note, whatever its word is.
3. A line of a word that is not known here, or about something that is not known here, is on the yellow side, also where its
   word is one of a note.
4. A card with notes and nothing else to say is in order, with its mark, and has one grey line with their number: "1 note for
   the next review", "21 notes for the next review", and in Italian "1 nota per la prossima verifica", "21 note per la prossima
   verifica". With no note there is no such line.
5. Beside vulnerabilities, reviews that are due, open points or what is not known, the grey line is there too and changes none of them.
6. An answer that an earlier version kept, whose open points held the notes too, is not shown: it is read anew.

## Plan

Each line of the two commands is told by its word and by what it is `about`. Those that are `ok` or `off` count nowhere, as today.

| Line of `honsha upkeep` | What it is | Side | Why |
| --- | --- | --- | --- |
| `left` | what a work left over, or a note of `docs/notes.md` | grey | it was written for that review |
| `finding`, about nothing | what a reviewer left open in a merged work | grey | the person merged with it, and that review weighs it |
| `held` | the same, not written in the work's file | grey | as above; the session told it before the merge |
| `old` | a lesson on another version of a tool, or a text that names a file that is gone | grey | that review judges whether it still holds. The two are told apart by their words alone, which are no form that is kept |
| `double` | a sentence or a lesson that is there twice | grey | nothing is broken, and that review takes one away |
| `lesson` | a lesson learnt since | neither, as today | it is experience, and nothing to do |
| `open` | an assessment whose findings no review has read | yellow | the findings of a whole assessment may be serious; it comes after an assessment, and not with each merge |
| `wrong` | a file of lessons that cannot be read as such | yellow | sessions miss a lesson until it is corrected |
| `hole` about `gone` | a vulnerability that the person took and that is gone | yellow | it is theirs to take off their list |
| `hole`, `finding` about `alert` | a vulnerability, an alert | red | as today |
| `unknown`, and what says that nothing was scanned | what is not known | as today | as today |
| any other word, or about something that is not known here | – | yellow | nobody weighed it yet |

| Line of `honsha doctor` | What it is | Side | Why |
| --- | --- | --- | --- |
| `missing`, `old`, `wrong` about `review` | a review that is due | yellow, among the reviews | as today |
| `missing` about `standard` | a point that the project could have | neither, as today | nothing asks for it |
| `old` | a git hook that is old, or a check that was put off and whose day has come | yellow | both ask for something now |
| `missing`, `wrong`, and any other word | a hook, a setting or a profile that is not in order | yellow | as today |
| `unknown` | what is not known | as today | as today |

Steps:

1. `base/report.ts`: a line about something that is not known here is read as one about nothing. It comes to say so, in a key of
   its own, so that a `finding` of a kind to come is not taken for a note. Its other readers pass that key over.
2. `modules/portal/standing.ts`: `Standing` gets the number `notes`, by the first table, and `open` no longer holds them.
   `Settings` has none, since it is of the doctor alone.
3. `modules/portal/kept.ts`: the number is read as the others are. An answer with none is of another form, and that is what has the
   answers of an earlier version read anew: no migration, and `FORMAT` is not touched, since the file is no home's.
4. `modules/portal/page.ts` and the two languages: the line, in the grey that the card has already, with no mark.
5. The documents, and the tests beside each file, written first.

What could go wrong: a portal of the version before that is still open writes the file without the number, and the new one reads
those answers again once; nothing is lost. A new word of Honsha's makes a card yellow until it is weighed here, as was asked.

Set aside: a key in Honsha that says what waits for the review, since how Honsha says it is out of this work and the word is
enough; telling the two kinds of `old` apart by their text, which may change with any version.

Of security: nothing new comes in or goes out. The file and the page get one more number, and no words.

Trial, by the session: the page made from the person's own home, with a file of the answers of the trial's own, in both languages.

Writes: base/report.ts, modules/portal/, dev/plugin-output.windows.test.ts, README.md, docs/reference.md, docs/project/architecture.md, docs/project/data-model.md, docs/lessons/

Approved: on 2026-12-30 the person approved this plan and its lane as they stand, with the line `open` on the yellow side.

## Outcome

### What changed

The card of the portal counts apart what waits for the next review of the upkeep: one grey line with its number, which does not keep
the project from being in order. Yellow holds what asks for something now, and any line of a kind that is not known here. The
reader of Honsha's lines marks one that is about something not known here. The file of the last answers keeps the number of the
notes, and an answer of an earlier version, which has none, is read anew.

Trial of 2026-12-30, on the person's own home, with a file of the answers of the trial's own, in English and in Italian: the cards
of honsha and honsha-hub are in order, with 17 and 21 notes; the third project keeps its vulnerability and its three reviews
that are due, with 18 notes. The Italian page was looked at in Edge.

Of criterion 1, what Honsha prints is outside this repository. The proof is of 2026-12-30, with the Honsha that is installed: in the
trial every `left`, `finding` and `held` of the three projects, and the two `old` of one of them, were about nothing and were
counted as notes, 56 in all. No project had a `double`: that it is about nothing too was read in Honsha's code alone.

### Deviations

The work was opened in the standard lane and took the planned one before its plan was shown: it changes the form of the file of the last answers.

### Left over

nothing

### Review

- Round 1, on a092849: reviewer pass (2 low), 1 criterion not verified; security-reviewer pass

What the last round left open, in the reviewers' words:

**reviewer**, findings:

> 1. [low] base/report.ts:87 — An `about` that is there but is no text, as a list or an object of a later Honsha, is read as "about nothing", with no `isOfNewKind`. A `finding` with such an `about` would be counted in grey, where the plan wants what nobody weighed yet on the yellow side. I know of no Honsha that prints one. Only an `about` that is lacking or null is surely about nothing.
> 2. [low] modules/portal/module.ts:22 — The help of `honsha-hub portal` still lists what the page counts as vulnerabilities, alerts, reviews due and open points, while the same sentence in `docs/reference.md:37` now names the notes too. Whoever reads the help does not learn of the grey number, and the two texts have drifted apart.

**security-reviewer**: what it left open is not written here, since anyone can read this repository (`public` in `honsha.json`, or in the one merged before it). Its report is kept on the machine that ended the change, in the plugin's folder inside git's own: `review/0008-portal-notes-apart/security-reviewer-report.md`.

### Verification

- gitleaks: no secret in the change's commits
- `pnpm check`: passed
- `node dev/tests.ts`: passed
- `verify` took 1m 52s, on the machine that ran it
- coverage: the tests run 100% of the 35 lines that the change adds and the coverage report counts, and the profile asks for 90%; not in the coverage report, which names other files of their kind: `modules/portal/kept.test.ts`, `modules/portal/page.test.ts`, `modules/portal/readings.test.ts`, `modules/portal/standing.test.ts`
- criterion 1, not verified by the review: not verifiable from the code — What I verified: a line of `left`, `finding`, `held`, `old` or `double` that is about nothing counts as a note and leaves `open` (`modules/portal/standing.ts:108`, `:111`, `:147`, `:148`), held by `modules/portal/standing.test.ts:79`. What I could not see: the plan's table puts `left`, `held`, `old` and `double` on the grey side whatever they are about, while the code asks `about === null` of all five. So the criterion holds only if Honsha gives these lines no `about` of a known kind, as `lesson` on an `old` or a `double`. The stand-in in `base/report-testing.ts:37` gives them none, but no test of `dev/plugin-output.windows.test.ts` looks at these words. The proof would be in Honsha's `docs/programs.md`, or in the trial on the person's home. Were it otherwise, such a line would stay yellow.

Verified on commit cbfcb92 by `honsha work check`, and closed on 2026-12-30 by `honsha work close`.
