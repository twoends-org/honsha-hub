# 0011 Build the frame of the portal, with its menu

- Lane: planned
- Status: open
- Branch: work/0011-portal-frame
- Reference: entry 0024
- Opened: 2026-12-31T20:45+01:00
- Reopened: 2026-12-31T21:50+01:00
- Development: 1h 03m

## Intent

The second of the works by which the portal becomes an app of SvelteKit, as the entry 0024 says: the frame that every page stands in. The person designed it with the session
on 2026-12-31, on three drafts with invented data, and decided:

- It looks as Linear does today: dark or light, quiet, with one panel on a darker ground, its own type and few colours.
- The menu is there from the start, at the side, since more sections are to come. It names only what is there: the overview, and each project with the home, with a sign beside
  what is not in order.
- A project opens on a page of its own, with an address, and not in a panel beside the list, which would soon be too narrow for what it is to hold.
- Each project has a tinted mark with its initial. The real icons of the projects are wanted too, and come with the project's page.
- The type is Inter, which the app holds itself, so that it is the same on every system.
- What changes the theme is an icon with no words beside it. No sentence says that the portal only reads, or when it ends.
- The mark of Honsha is a placeholder, a small torii, until an entry of its own gives the real one.
- Which information a page shows is decided one step at a time, in the works that follow.

It also brings the files of the baseline `sveltekit-3` in `portal/` level with the home's, which changed on the same day.

## Scope

In:

- The colours, light and dark, the type, the menu, the frame of a page, and the pages that the menu leads to, each with its head alone.
- A phone's width, and the keyboard.
- The icon of the page in the browser.
- The coverage of the app's own code, which counts from its first component on.
- The files of the two baselines in `portal/`, level with the home's.

Out:

- What the overview and the page of a project say, the real icons of the projects, the search, the filter and the time of the reading: the works that follow.
- Real data. The projects in the menu are invented, in one file that the work of the real data takes away.
- The portal that `honsha-hub portal` opens stays as it is, and so do its words.
- The build in the repository.
- The two exceptions of `portal/pnpm-workspace.yaml`, which cannot go before 2027-01-01 at 22:29, and a newer version of Inter.

## Acceptance criteria

1. Every page of the app has the menu, with the overview, each project by its name and mark, and the home. The entry of the open page is marked, for the eye and for a screen
   reader. A project that asks for something or is not known has a sign that differs by its form and not by its colour alone, with the words for a screen reader.
2. The overview, each project and the home have an address each, which opens the same page when it is loaded anew. An address of no project shows, in the same frame, that there is
   no such page, with the status 404.
3. The portal follows the light or dark of the system until the person changes it by the icon in the menu. The choice then holds on the next pages and after a restart
   at another port, and the page comes from the server in the chosen theme already.
4. On a window narrower than 900 pixels the menu is behind a button; it opens over the page, and closes by Esc, by a click beside it and by a choice, and the focus goes back to
   the button where no page was chosen. No page scrolls sideways at 360 pixels.
5. All of it can be done by keyboard, with a focus that is seen, and the first stop of the Tab leads past the menu to the content.
6. The text is in Inter, from a file of the app, for Latin letters; the letters that this file lacks are of the system. Nothing is asked of another address.
7. On every kind of page, in light and in dark, at a phone's width too, axe finds no fault and the policy refuses nothing.
8. Each file of the baselines `typescript-7` and `sveltekit-3` in `portal/` is as the home holds it, but for the two exceptions at the end of `portal/pnpm-workspace.yaml`, which
   stay until the next change of the packages. The home is outside the repository: the Outcome says when they were compared, and with which commit of it.
9. The coverage report that `honsha.json` names holds the lines of `portal/src/` too.

## Plan

Lane planned: new dependencies, and a design with more than one way.

**When.** All of it on 2026-12-31, with the version of Inter that is seven days old on that day. The first change of the packages after 2027-01-01 takes the two exceptions out and
brings Inter up to date.

**Steps**

0. **The baselines level**: `.claude/rules/sveltekit.md` and `eslint.config.js`, the second in a comment alone, are copied from the home, and all files of both baselines are compared once
   more before the review, since small corrections may follow. What the new rules ask holds for the steps below.
1. **The coverage first**, so that each component is counted from the start: `vite.config.ts` as the baseline has it, with the tests on the server and those in the
   browser; `test` measures. `dev/coverage.ts`, the last command of `verify`, adds the app's report to the one of the root, with the paths from the root.
2. **The colours and the type** in `src/app.css`: names for what each colour is for, each with its light and its dark value, given to Tailwind as its theme. No component names a colour by its value.
3. **The theme.** With no choice the page follows the system. The icon writes the choice in a cookie that holds `light` or `dark` alone, since the portal has another port at
   each start and what a browser keeps otherwise is kept by port; `hooks.server.ts` reads it, passes over any other value, and writes the theme on `<html>`, so that nothing flashes. Choosing what the system has takes
   the choice away again.
4. **The frame**, in `src/lib/components/`: the menu, an entry of it, the mark of a project, the sign of its state, the placeholder of Honsha. `+layout.svelte` holds the menu and the panel; on a narrow
   window the same menu is in the browser's own `<dialog>`, which keeps the focus, closes by Esc and needs no library.
5. **The pages**: `/`, `/projects/[name]`, `/home`, and `+error.svelte`. Each has its title and its head, with the way back to the overview, and nothing that says that something is to come.
   What the menu names comes from `src/lib/server/invented.ts`, through one type that the real data will fill.
6. **The icon of the page**, an SVG of the placeholder; the test in the browser no longer passes over `/favicon.ico`.
7. **The tests**: the theme and the pages as the server makes them, by Vitest in Node.js; the menu on a narrow window and the change of the theme, by Vitest in the browser; and by Playwright, on the build,
   the criteria 2 to 7. Each is seen to fail first.
8. **Inter.** The build then holds the Latin letters (73 KB) and those with the signs of other European languages (133 KB), which the browser asks
   for only where a text needs them.
9. **Where a look is written**: one that comes back with the same meaning, once and with a name, in `src/app.css`, as `link` and `quiet` for the links; a component only for what brings a
   structure, a behaviour or words for a screen reader, as the round button; all else is classes where it is used. Of what is seen, the round of the corners behind the way back to the overview alone changes, by two pixels.
10. **The entry of the menu and the sign**: an entry leads to a project, which has its mark, or to a page with an icon of the library, and the types refuse anything between; how it stands is always
   said, by `null` where there is nothing to say. The frame closes its menu by itself, with nothing handed down for it. The signs are Lucide's, with words of their own each. No linter is turned off where there is another way.
   The home goes by the name of its folder, with the icon of a folder of git, beside the overview and not among the projects: the word alone, with a house, reads as the first page of a site.
11. The documents: `docs/project/architecture.md`, `docs/project/conventions.md`, and the works that follow, below.

**Packages**, all for development in `portal/package.json`, each at least seven days old on the day that it comes in, with no install script of its own:

| Package                                             | Version         | Of         | Licence | For                                   |
| --------------------------------------------------- | --------------- | ---------- | ------- | ------------------------------------- |
| `@fontsource-variable/inter`                        | 5.3.2           | 2026-12-12 | OFL-1.1 | The type                              |
| `@iconify-json/lucide`                              | 1.2.169         | 2026-12-22 | ISC     | The icons, as the baseline says       |
| `@vitest/coverage-v8`, `@vitest/browser-playwright` | 5.1.2, as Vitest | 2026-11-25 | MIT     | The coverage, the tests in a browser |
| `vitest-browser-svelte`                             | 3.1.0           | 2026-09-04 | MIT     | The same                              |
| `playwright`                                        | 1.66.1         | there already | Apache-2.0 | `@vitest/browser-playwright` asks for it |

**What it assumes**: that `honsha verify` runs its commands one after the other, which the first step proves before anything rests on it.

**What could go wrong**: the cookie goes to every server on 127.0.0.1, which is why it holds one of two words and nothing of the person's. The tests in the browser
make the pipeline's job longer: the Outcome says by how much.

**Set aside**: shadcn-svelte now, since the browser's own `<dialog>` does all that the frame needs, and it comes with the first component that needs more; the choice of the theme in the
browser's storage, which would be lost at each start; Inter for the other alphabets; a search in the menu that finds nothing yet; the sections to come shown as closed.

Of `honsha topics`: the cards code and security; dependencies to choose; accessibility.

### Works that follow

They take the place of the list of the work 0009. Each is designed with the person before it is planned.

1. The page of a project: how it stands, what it asks, what is not known or failed and why, its last changes, when each was read, and its real icon.
2. The overview: the rows, those that need attention first, the filter, the search in the menu, and the page with nothing to show or that cannot be read.
3. The real data behind the portal's server, and the form by which a module offers a section.
4. The change of place, with which the entry 0024 is done.

Writes: portal/, dev/, honsha.json, docs/

Approved: the whole plan, with the files of the baseline brought level, 2026-12-31. Later on the same day: the work ends now, with a version of Inter that is not the last one and is
brought up to date once it can be; so the two exceptions stay for the change that does it. After the
first close, on the same day: the person looks at the parts of the frame one by one before the merge, and steps 9 and 10 are what was decided there.

## Outcome

### What changed

The app in `portal/` has its frame: a menu at the side, or behind a button on a narrow window; the overview, a page for each project and one for the home, each with its head alone; a page for an
address that there is none of; light and dark; and Inter, from its own files. The projects are invented (`src/lib/server/invented.ts`). `honsha-hub portal` opens the page that it opened before: no file
of `modules/portal/` is touched.

The coverage counts the app's own code too: `dev/coverage.ts`, the last command of `verify`, adds the app's report to the root's.

Tried by the session on 2026-12-31, on Windows:

- Criteria 1 to 7: by the tests, which run in Edge on the built app too, and by looking at the pages in light, in dark and at a phone's width. Each part of the frame that behaves in some way was taken out or changed, and a
  test failed.
- Criterion 3: no test starts the app at another port. A cookie is kept by the address and not by the port, and has a year.
- Criterion 8: the files were compared with the home's at its commit 2de05ab, the last one that changes the two baselines. `portal/pnpm-workspace.yaml` alone differs, by the two exceptions.

### Deviations

- The whole page scrolls, with the menu held at its side, where on the draft the panel alone did: so the browser finds again the point of a page to which somebody goes back.
- `dev/pipeline.test.ts` lets the pipeline pass over `dev/coverage.ts`, since nobody reads a coverage there. The comment that opens `.github/workflows/check.yml`, which the plan
  does not name, says so; nothing that the pipeline runs is changed.
- The pipeline's job `portal` took 82 seconds on this pull request, and 41 on the one of the work 0009.

### Left over

- The first change of the packages after 2027-01-01 takes the two exceptions out of `portal/pnpm-workspace.yaml`, and brings Inter up to date.
- The tests in the browser take the port 4173: two sessions that run them at once on one machine have the second one fail, and pass once run again.
- `honsha-hub baseline` looks at the root of a project alone: nothing says where `portal/` leaves its baselines.
- The real icon of a project is read from a file of the project, which `docs/project/vision.md` leaves out today: the work on the page of a project puts it to the person.

### Review

- Round 1, on 0e5096a: reviewer fail (5 medium, 5 low); security-reviewer pass
- Round 2, on 67b4ced: reviewer pass (1 low), 1 criterion not verified; security-reviewer pass

What the last round left open, in the reviewers' words:

**reviewer**, findings:

> 1. [low] portal/tests/page.e2e.ts:7 — The comment says "One of each kind, and an address of none", but the list now has three addresses of none. Nothing says why the one of sixty letters is there: it is the only row that holds the correction of the sideways scroll at 360 pixels. Beside `/projects/Another` it looks like a repetition, and whoever takes it out loses that guard with every test passing. A few words with the reason would do.

**security-reviewer**: what it left open is not written here, since anyone can read this repository (`public` in `honsha.json`, or in the one merged before it). Its report is kept on the machine that ended the change, in the plugin's folder inside git's own: `review/0011-portal-frame/security-reviewer-report.md`.

### Verification

- gitleaks: no secret in the change's commits
- osv-scanner: no dependency with a known vulnerability
- `pnpm check`: passed
- `node dev/tests.ts`: passed
- `pnpm --dir portal check`: passed
- `pnpm --dir portal test`: passed
- `node dev/coverage.ts`: passed
- `verify` is `pnpm check`, `node dev/tests.ts`, `pnpm --dir portal check`, `pnpm --dir portal test`, `node dev/coverage.ts` in this commit's profile, and `pnpm check`, `node dev/tests.ts`, `pnpm --dir portal check`, `pnpm --dir portal test` in the merged one
- `verify` took 2m 26s, on the machine that ran it
- coverage: the tests run 94% of the 130 lines that the change adds and the coverage report counts, and the profile asks for 90%; not in the coverage report, which names other files of their kind: `dev/coverage.test.ts`, `dev/pipeline.test.ts`, `portal/playwright.config.ts`, `portal/src/hooks.server.test.ts`, `portal/src/lib/components/frame.svelte.test.ts`, `portal/src/lib/components/frame.test.ts`, `portal/src/lib/theme.test.ts`, `portal/src/routes/pages.test.ts`, `portal/tests/page.e2e.ts`, `portal/vite.config.ts`
- changed since the plan was approved, in commit b9e08be: Intent, Scope, Acceptance criteria, Plan
- criterion 8, not verified by the review: not verifiable from the code — The home is outside the repository, so whether each file of the two baselines is as the home holds it cannot be seen here. The proof would be the comparison, with its commit, in the Outcome of the work. The two exceptions do stand at the end of `portal/pnpm-workspace.yaml`, as the criterion allows.

Verified on commit 3121308 by `honsha work check`, and closed on 2026-12-31 by `honsha work close`.
