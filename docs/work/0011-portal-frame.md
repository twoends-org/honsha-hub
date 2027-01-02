# 0011 Build the frame of the portal, with its menu

- Lane: planned
- Status: open
- Branch: work/0011-portal-frame
- Reference: entry 0024
- Opened: 2026-12-31T20:45+01:00
- Reopened: 2027-01-02T16:23+01:00
- Development: 42h 44m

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

On 2027-01-01, on seven trials outside the repository, the person designed the frame again, and decided:

- The portal is to be quick and useful first, and then a pleasure to use: surfaces with some depth, and an answer that is felt to what somebody does. What moves answers to the person alone,
  nothing makes them wait, and one strong movement at a time is enough.
- The app has components of its own, made for what it needs and tested, with ideas taken from any library and site. A package comes in only for a behaviour that is hard to get right.
- A page opens by a wave from the point of the click. In the menu the box of the chosen entry slides whole to the next one.
- The menu can be folded to its icons, where how a project stands is a badge on its mark. On a phone there is no bar: a pill at the bottom says which page is open, and stretches into the menu.
- The name of the portal leads to the overview. The overview is to sum up everything, and not to hold the projects: no page stands under it, and its own stays empty for now.
- The mark of a project is a solid in its colour, and that of the home a folder with the sign of git, of the same size. They lean towards the pointer only where it is near, and follow a finger that is put on them (decided on 2027-01-01, after a look on an iPhone).
- The colours of the projects are chosen by hand, apart from each other, and the pill has a badge where the page that is open is not in order. How the others stand the menu says (decided on 2027-01-01, after a look on an iPhone: a badge for all of them was there on every page, and read as a fault of the one that was open).
- It is built as the guides of SvelteKit and Svelte say, and how fast it is counts as much as how it looks.

On 2027-01-02, after more looks on an iPhone: the bars of Safari take the colour of the theme as soon as the circle has passed; the grain is fainter on a phone; and a solid does not follow the way in which the phone is held, for which Safari asks
for a page that comes by HTTPS and for a permission, while the portal answers on 127.0.0.1 alone. And after a look on a PC: the light comes after the pointer softly, as on a spring, also as the pointer enters the page; and the edge of a wave has the colours of the project's
mark alone, all three of them in each part that is seen. In the menu the box of the entry that is pointed at slides to the next one, as the one of the open page does, and the mark of a project has a glow in its colour meanwhile.

On the same day, after a look at the code, before the merge:

- The line over a page, its name in the tab and its margins are the frame's, which takes them from the open entry of the menu. A page holds its content alone. Where there is no such page the line and the tab say "Error 404".
- Looks are written with Tailwind and its own values, the nearest one where none is the same. A name in the theme and styles by hand are for where they are strictly needed. No component has a `<style>`, and the styles that stay use `@apply` where Tailwind has a class.
- A `style:` in a component holds what is worked out from data alone.
- The frame keeps its form whatever size of the letters somebody set in the browser. Decided after three rounds of the review that failed, of which each found another place that counted in pixels beside a size that grows: the work goes on, and looks at all of them at once.
- On the page of an address that there is none of, no line of the grid lies on the edge at the top or at the left, which has a line of its own.
- A component that one part of the app alone uses stands in a folder of that part; one that may be used anywhere stands beside it. The scripts of `src/lib/` stay where they are.
- The code is made simpler wherever it can be. The icon of the page stays in the layout, where it may change one day.
- The colour of a project is an attribute of its own, which stays as other projects come and go, and is not worked out by the app. Where it is kept, and who gives a new project its first one, is of the work on the real data.
- The widths at which the frame changes are Tailwind's, and `src/app.css` holds no more than is needed.
- The tooltip stays the app's own. Bits UI comes in with the first component whose behaviour is hard to get right, and the tooltip is weighed again then.

It also brings the files of the baseline `sveltekit-3` in `portal/` level with the home's, which changed on the same day.

## Scope

In:

- The colours, light and dark, the type, the menu, the frame of a page, and the pages that the menu leads to, each with its head alone.
- A phone's width, the keyboard, and whoever asks the system for less movement.
- How a page opens, how the theme turns, and the marks of the projects and of the home.
- The tests on the built app in Firefox and in WebKit too, on a developer's machine and in the pipeline.
- The icon of the page in the browser.
- The coverage of the app's own code, which counts from its first component on.
- The files of the two baselines in `portal/`, level with the home's.

Out:

- What the overview and the page of a project say, the real icons of the projects, the search, the filter and the time of the reading: the works that follow.
- Real data. The projects in the menu are invented, in one file that the work of the real data takes away.
- The portal that `honsha-hub portal` opens stays as it is, and so do its words.
- The build in the repository.
- The rule on the components in the baseline `sveltekit-3`, which the home holds: `docs/project/conventions.md` says where this app differs.
- Any change of the packages. The two exceptions of `portal/pnpm-workspace.yaml`, which cannot go before 2027-01-01 at 22:29, and a newer version of Inter wait for the next one.

## Acceptance criteria

1. Every page of the app has the menu, with the overview, each project by its name and mark, and the home. The entry of the open page is marked, for the eye and for a screen
   reader. A project that asks for something or is not known has a sign that differs by its form and not by its colour alone, with the words for a screen reader.
2. The overview, each project and the home have an address each, which opens the same page when it is loaded anew. An address of no project shows, in the same frame, that there is
   no such page, with the status 404.
3. The portal follows the light or dark of the system until the person changes it by the icon in the menu. The choice then holds on the next pages and after a restart
   at another port, and the page comes from the server in the chosen theme already.
4. On a window narrower than 768 pixels a pill at the bottom says which page is open, and stretches into the menu. This closes by Esc, by a click beside it and by a choice, and the focus goes back to
   the pill where no page was chosen. It stays inside the window, and scrolls where this is too low. No page scrolls sideways at 360 pixels. The pill has the sign, with its words, that the entry of the open page has in the menu (the person's decision of 2027-01-01).
5. All of it can be done by keyboard, with a focus that is seen, and the first stop of the Tab leads past the menu to the content.
6. The text is in Inter, from a file of the app, for Latin letters; the letters that this file lacks are of the system. Nothing is asked of another address.
7. On every kind of page, in light and in dark, at a phone's width too, axe finds no fault and the policy refuses nothing.
8. Each file of the baselines `typescript-7` and `sveltekit-3` in `portal/` is as the home holds it, but for the two exceptions at the end of `portal/pnpm-workspace.yaml`, which
   stay until the next change of the packages. The home is outside the repository: the Outcome says when they were compared, and with which commit of it.
9. The coverage report that `honsha.json` names holds the lines of `portal/src/` too.
10. From 768 pixels on, the menu folds to its icons and opens again, by its button and by Ctrl+B, or Cmd+B on a Mac. The choice holds as the one of the theme does, and the page comes from the server folded already. Folded, each
    entry says its name, and how it stands, in a tooltip, for the pointer and for the focus of the keyboard; the buttons of the theme and of the fold have one in both states. Esc takes a tooltip away.
11. A page that is chosen opens by a wave from the point of the click, or from the entry where it was chosen by keyboard; back and forward show it at once, with no wave. A choice made while a wave runs is not lost: the page
    chosen last is the one that stays. On a phone the menu starts to close at the touch, and the wave is not covered by it.
12. Where the system asks for less movement, the page, the menu and the theme change at once, and nothing leans.
13. A project has the colour that its data say, one of twelve, and no two of these look alike (the person's decision of 2027-01-02). The initial has a contrast of at least 4.5 to 1 on every part of its mark.
14. The name of the portal leads to the overview. What says where a page is names that page alone, and is the same in the line over it and in the tab: of an address that there is no page of, "Error 404".
15. With nobody touching it the page does no work: nothing is animated and no frame is asked for. What moves changes only where a thing is, how large, how clear or how it is cut, and never the size or the place of what is around it, but for the
    menu as it folds. Nothing shifts as a page loads.
16. A page's code and data are asked for as its link is pointed at or touched, before the click. The file of the Latin letters is asked for with the page, and not after its styles.
17. With letters of 9 and of 24 pixels set in the browser, the smallest and the largest that Edge and Chrome offer by name, the menu of a phone fits the window and its pill, no page scrolls sideways at 360 pixels, and the parts
    of the marks over a title stand one before the other as with those of 16 (the person's decision of 2027-01-02).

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
   window the same menu is in the browser's own `<dialog>`, which keeps the focus, closes by Esc and needs no library. Step 16 changes how this one looks and opens.
5. **The pages**: `/`, `/projects/[name]`, `/home`, and `+error.svelte`. Each has its title and its head, and nothing that says that something is to come.
   What the menu names comes from `src/lib/server/invented.ts`, through one type that the real data will fill.
6. **The icon of the page**, an SVG of the placeholder; the test in the browser no longer passes over `/favicon.ico`.
7. **The tests**: the theme and the pages as the server makes them, by Vitest in Node.js; the menu on a narrow window and the change of the theme, by Vitest in the browser; and by Playwright, on the build,
   the criteria 2 to 7. Each is seen to fail first.
8. **Inter.** The build then holds the Latin letters (73 KB) and those with the signs of other European languages (133 KB), which the browser asks
   for only where a text needs them.
9. **Where a look is written**: one that comes back with the same meaning, once and with a name, in `src/app.css`, as `link` and `quiet` for the links; a
   piece that is used in one place is a snippet there, and a component once a second place needs it or where it has a behaviour of its own; all else is classes where it is used. Of what is seen, the round of the corners behind the way back to the overview alone changes, by two pixels.
10. **The entry of the menu and the sign**: both are snippets of the menu, the one place that uses them; how an entry stands is always
    said, by `null` where there is nothing to say. The frame closes its menu by itself, with nothing handed down for it. The signs are Lucide's, with words of their own each. No linter is turned off where there is another way.
    The home goes by the name of its folder, with the icon of a folder of git, beside the overview and not among the projects: the word alone, with a house, reads as the first page of a site.
11. The documents: `docs/project/architecture.md`, `docs/project/conventions.md`, and the works that follow, below.

What was decided on 2027-01-01 is done by the steps from here on. Each ends with its tests, seen to fail first, and with the person, who looks at that part in the app before the next one begins.

How each is written: what follows from something is a `$derived`; an `$effect` only where no event, `{@attach}` or `<svelte:window>` does; what lets an element lean, or gives it a tooltip, is an attachment; what the server can know, as a folded menu, it writes, so that nothing
jumps when the scripts start; and a style that CSS can hold has no script.

12. **What the guides ask and the app lacks**: `data-sveltekit-preload-data="hover"` on `<body>`, and a `preload` of the file of the Latin letters, in `hooks.server.ts` first and by step 19 in the layout. Then what the app weighs and takes is measured, on the build, for the steps that follow to be held against: on
    2027-01-01 a page brings 48 KB of scripts and 4 KB of styles, compressed.
    **How a page opens.** SvelteKit's `onNavigate` and the browser's own view transitions: the new page is uncovered by a circle that grows from the click, with a ring in its colour before it. First of all it is proved on the built
    app that the menu goes on moving and can be clicked meanwhile, that the pill stays above, and that the policy refuses nothing. Where one of these fails, the two pages are held one over the other as on the trial, and the person hears it before
    that is written. It is looked at too why the first change of page since the browser started takes about two tenths of a second on the trial.
    **In which browsers it is tested.** Playwright runs the tests in Edge, in Firefox and in WebKit, the engine of Safari; those that find the same in each, as axe does, in Edge alone, and six at once at most, for the time that they take. The first try found that in Firefox the wave of a page that is chosen by keyboard began at the corner. It brings the last two itself, at
    the versions that go with its own: about 200 MB once on a machine, and 240 MB at each run of the pipeline, which has a line more for it, with the libraries of the system that WebKit asks for. They come from Playwright's own address, and nothing holds them to a
    digest, as the script holds pnpm: that job can read the repository alone, and is given no secret. The job does nothing where the change touches neither `portal/` nor the pipeline, and everything where git cannot tell; it is never skipped whole, since the host takes a
    skipped job for one that passed. WebKit is close to Safari and is not the same, nor is it a phone.
13. **The ground and the buttons.** A light that comes after the pointer on the panel, by a `Spring`, painted once and then only moved; and a grain that is hardly seen, fainter on a phone (the person's decision of 2027-01-02), in the ground itself and not laid over the page, from a small file of the app, since the policy refuses an image written in the style. Nothing blurs what is behind it. The round button goes in as it is pressed.
    The theme turns by a circle from its button, which ends sooner on a phone, and the bars of Safari begin to change as it ends. Its icon is Lucide's sun or moon.
14. **The marks.** Twelve colours chosen by hand, by name in `src/app.css`. A function of `src/lib/project.ts` gives one to each project: the one that its name points to or, where a project before it in the list has that, the next one free; after twelve they begin
    again. Step 19 takes that function away. Small, in the menu, the mark stands still also as its entry is pointed at (the person's decision of 2027-01-01, once they had it in the app); large, over the title, it is a solid with a depth. The home has its folder, with Lucide's `git-branch`, whose sheets come out as the pointer comes to it. One attachment lets either lean while the pointer is within 170 pixels, and listens to it only there and where the page has such a mark.
15. **The menu at the side.** The name leads to the overview, and a shine passes over its sign as it is pointed at. Each icon has the same room above, below and at its left, and the entries stand 4 pixels apart. The chosen entry has its colours from the server already; as another is chosen, its box slides there, and the words that it
    passes turn to its colours. The entry that is pointed at has a fainter box, which slides too, and its mark a glow; the two buttons under the entries slide to their new places as the menu folds (the person's decisions of 2027-01-02). It folds, by its button and by the keyboard, with a badge on a mark for how a project stands; a cookie that holds one word keeps it folded, for the reason that the theme has one. The tooltip is one for the whole menu:
    it holds a line of words and nothing to press, so it needs no package.
16. **The menu of a phone.** The bar goes. The pill opens the `<dialog>`, which grows from its place and size and goes back there; the radius of what is inside is the one outside less the room between. It has the badge of the page that is open, the same sign that its entry has in the menu.
17. **The heads and the page of no address.** `underOverview` goes, and the overview has its title alone. The line that says where a page is names that page, and a phone has it in its pill alone. Over the title of a page that is not there stands its number, and behind its words a grid that bends under the pointer or a finger, drawn past the edges, and again only as it moves.
18. **The documents again**, with the rule on the components: of its own, made when the first use is there, each one that behaves in some way with its tests, the keyboard and a screen reader among them; ideas from anywhere, and code only where its licence allows it and with its source named.
19. **The code made simpler** (the person's decision of 2027-01-02). `PageHead.svelte` goes: `Frame.svelte` writes the line over a page, its title and its margins from the open entry, which `entryOf` of `src/lib/entries.ts` finds for it and for the pill. The styles by hand that Tailwind has classes for go, and so do the values by hand that one of its own is near to. The colour of a project comes with its data. The width of the menu at the side is Tailwind's `md`. The layout asks for the Latin letters by a line of its own; the solids share `Solid.svelte`; and of a colour two tones are written, from which the third and the light are made. No component keeps a `<style>`: what is of the browser's own transitions stands in `src/transitions.css`, one rule in `src/app.css` holds less movement, and both use `@apply` where Tailwind has a class. `Menu.svelte` writes its entries once and draws them twice, the second time in the box of the chosen one. The components that the frame alone uses go in `src/lib/components/frame/`. What is seen stays, but for the few sizes that take the nearest value.

**Packages**, all for development in `portal/package.json`, each at least seven days old on the day that it comes in, with no install script of its own:

| Package                                             | Version          | Of            | Licence    | For                                      |
| --------------------------------------------------- | ---------------- | ------------- | ---------- | ---------------------------------------- |
| `@fontsource-variable/inter`                        | 5.3.2            | 2026-12-12    | OFL-1.1    | The type                                 |
| `@iconify-json/lucide`                              | 1.2.169          | 2026-12-22    | ISC        | The icons, as the baseline says          |
| `@vitest/coverage-v8`, `@vitest/browser-playwright` | 5.1.2, as Vitest | 2026-11-25    | MIT        | The coverage, the tests in a browser     |
| `vitest-browser-svelte`                             | 3.1.0            | 2026-09-04    | MIT        | The same                                 |
| `playwright`                                        | 1.66.1           | there already | Apache-2.0 | `@vitest/browser-playwright` asks for it |

Steps 12 to 18 change no package.

**How fast it is** is measured at the end of each step on the built app, and not in development: the scripts and styles that a page brings, the longest task and the slowest frame at a change of page, of theme and of the menu, also with a processor slowed four times, as a phone's may be. What a step makes worse is
put right in that step, or the person hears by how much and why. The Outcome gives the figures before and after.

**Where the ideas are from**, with no code taken: the wave from the click and the circle of the theme, the page transitions of Motion and of the browsers; the pill that stretches, a video that the person brought, and its badge, Aceternity UI; the solids and how they
lean, Atropos and Spell UI; the colours, Hypercolor and Coolors; the quiet look, Linear.

**What it assumes**: that `honsha verify` runs its commands one after the other, which the first step proves before anything rests on it.

**What could go wrong**: the cookie goes to every server on 127.0.0.1, which is why it holds one of two words and nothing of the person's. The tests in the browser
make the pipeline's job longer: the Outcome says by how much. The change has grown well past its first plan, so its review may take more rounds; the steps stay apart, each in commits of its own. No real phone has shown the trials yet: the person
tries the app on one before the merge, or the Outcome says that nobody did.

**Set aside**: shadcn-svelte, whose copies would be kept up to date by hand, for components of the app's own; Bits UI until a behaviour needs it, as a list to search in would; a chosen entry that flows as a liquid, sounds, and marks of glass or metal, which were tried and were too much; the choice of the theme in the
browser's storage, which would be lost at each start; Inter for the other alphabets; a search in the menu that finds nothing yet; the sections to come shown as closed.

Of `honsha topics`: the cards code and security; accessibility.

### Works that follow

They take the place of the list of the work 0009. Each is designed with the person before it is planned.

1. The page of a project: how it stands, what it asks, what is not known or failed and why, its last changes, when each was read, and its real icon, from which the wave may take its colour.
2. The overview, which sums up everything, the projects among it, and is no list to choose one from: what it shows is decided then, with the search, and the page with nothing to show or that cannot be read.
3. The real data behind the portal's server, and the form by which a module offers a section. The colour of each project comes with them: `projects.json` of the home may keep it, and `projects add` give a new one the first that is free. What the app then reads of the rest of the plugin is named in its job of the pipeline too, which looks at `portal/` alone today.
4. The change of place, with which the entry 0024 is done.

Writes: portal/, dev/, honsha.json, docs/, .github/workflows/check.yml

Approved: the whole plan, with the files of the baseline brought level, 2026-12-31. Later on the same day: the work ends now, with a version of Inter that is not the last one and is
brought up to date once it can be; so the two exceptions stay for the change that does it. After the
first close, on the same day: the person looks at the parts of the frame one by one before the merge, and steps 9 and 10 are what was decided there. Steps 12 to 18, with the
Intent, the Scope and the criteria as they now are: 2027-01-01. On the same day, once the wave was seen in the app: its edge fades before the end, and the tests run in Firefox and in WebKit too, in the pipeline only where the app or the pipeline changed. On 2027-01-02, after three rounds of the review in a row that failed: the work goes on as it is, with what the last one found corrected. On 2027-01-02, after the work was closed and before the merge: step 19, for which it was opened again, with the criteria 4, 10 and 13 as they now are. On the same day, after the rounds 8, 9 and 10 of the review: the work goes on as it is, with every size in pixels looked at, and the criterion 17.

## Outcome

### What changed

The app in `portal/` has its frame: a menu at the side that folds to its icons, or a pill at the bottom of a narrow window that stretches into it; the overview, with its title alone; a page for each project and one for the home, each with its
head alone; a page for an address that there is none of, with a grid that bends under the pointer; light and dark; and Inter, from its own files. A page that is chosen opens by a wave from where it was chosen. The projects are invented (`src/lib/server/invented.ts`).
`honsha-hub portal` opens the page that it opened before: no file of `modules/portal/` is touched.

The components are all the app's own. No package came in for what was decided on 2027-01-01, and `portal/package.json` gains one script, `browsers`, which brings Firefox and WebKit.

Of the values by hand that gave way to the nearest of Tailwind's, these are seen: the initial on a small mark is 12 pixels and not 10.5, the number over a page that is not there 96 and not 88, the name of the portal on a phone 14 and not 15, a title 24 and not 25, and the initial over it 36 and not 40. The menu stands at the side from 768 pixels on and not from 900. Pictures of every page, in light and dark and on both widths, were held against those of before: what else differs is the round of a corner, by a pixel or two, and how long a change takes, by a few hundredths of a second.

The coverage counts the app's own code too: `dev/coverage.ts`, the last command of `verify`, adds the app's report to the root's.

**How fast it is**, on the built app, before step 12 and now, on 2027-01-02, in Edge on Windows with a window of 1280 by 800. The pointer is on what is chosen a third of a second before the click, and the times are the middle one of three:

| What                                                         | Before  | Now     |
| ------------------------------------------------------------ | ------- | ------- |
| Scripts that a page brings, compressed                       | 46.7 KB | 54.4 KB |
| Styles, compressed                                           | 4.0 KB  | 10.1 KB |
| First paint                                                  | 364 ms  | 304 ms  |
| Slowest frame as the first page is chosen                    | 6 ms    | 33 ms   |
| Slowest frame as the next one is                             | 7 ms    | 17 ms   |
| Slowest frame as the theme turns                             | 7 ms    | 78 ms   |
| First page, with a processor slowed four times               | 50 ms   | 156 ms  |
| Next page, with a processor slowed four times                | 17 ms   | 111 ms  |
| The theme, with a processor slowed four times                | 17 ms   | 72 ms   |
| Longest task of the page, with a processor slowed four times | 68 ms   | 90 ms   |

The first paint is the same within what one run differs from the next. The slow frame of a wave is its first, in which the browser takes the two pictures of the page; those that follow are not late. Nothing shifts, and at rest no frame is asked for. Measured in the same hour, the app before its code was made simpler takes as long as this one.

Tried by the session on 2027-01-02, on Windows:

- All the criteria but 8 and 9: by the tests, those on the built app in Edge, Firefox and WebKit, and by looking at the pages in light, in dark and at a phone's width. The tests were seen to fail without what they hold.
- Criterion 3: no test starts the app at another port. A cookie is kept by the address and not by the port, and has a year.
- Criterion 8: the files were compared with the home's at its commit 2de05ab, the last one that changes the two baselines. `portal/pnpm-workspace.yaml` alone differs, by the two exceptions.
- Criterion 9: by `dev/coverage.test.ts`, and by the report that the last command of `verify` writes.

The person tried it on an iPhone, and what they saw there was put right: the wave, the menu that stretches, the solids under a finger, and the bars of Safari. No test holds the bars themselves, but only what they are coloured by and when.

### Deviations

- The whole page scrolls, with the menu held at its side, where on the draft the panel alone did: so the browser finds again the point of a page to which somebody goes back.
- `dev/pipeline.test.ts` lets the pipeline pass over `dev/coverage.ts`, since nobody reads a coverage there. The comment that opens `.github/workflows/check.yml`, which the plan
  does not name, says so.
- The bars of Safari change after the page and not with it: Safari does not look at the page while a view transition runs.
- The pipeline's job `portal` took 82 seconds on this pull request before it ran Firefox and WebKit too, and 41 on the one of the work 0009. What it takes with them is seen once this is pushed.

### Left over

- The first change of the packages after 2027-01-01 takes the two exceptions out of `portal/pnpm-workspace.yaml`, and brings Inter up to date.
- The tests in the browser take the port 4173: two sessions that run them at once on one machine have the second one fail, and pass once run again.
- `honsha-hub baseline` looks at the root of a project alone: nothing says where `portal/` leaves its baselines.
- The real icon of a project is read from a file of the project, which `docs/project/vision.md` leaves out today: the work on the page of a project puts it to the person.

### Review

- Round 1, on 0e5096a: reviewer fail (5 medium, 5 low); security-reviewer pass
- Round 2, on 67b4ced: reviewer pass (1 low); security-reviewer pass
- Round 3, on ab1d204: reviewer fail (1 medium); security-reviewer pass
- Round 4, on aed80f1: reviewer fail (8 medium, 7 low); security-reviewer pass; the checks failed
- Round 5, on 248521b: reviewer fail (2 medium, 1 low); security-reviewer pass
- Round 6, on 8ea5395: reviewer fail (1 medium, 1 low); security-reviewer pass
- Round 7, on ca25b95: reviewer pass (1 low); security-reviewer pass
- Round 8, on e4c2d41: reviewer fail (2 medium, 6 low); security-reviewer pass
- Round 9, on 3d98713: reviewer fail (1 medium, 1 low); security-reviewer pass
- Round 10, on 26e373f: reviewer fail (1 medium, 2 low); security-reviewer pass
- Round 11, on 9110f6c: reviewer pass (4 low), 1 criterion not verified; security-reviewer pass

What the last round left open, in the reviewers' words:

**reviewer**, findings:

> 1. [low] portal/src/lib/components/HomeFolder.svelte:33 — How far the sheets go aside and up as the folder opens now grows with the letters, and no test would fail with pixels back there. `portal/src/lib/components/marks.svelte.test.ts:127` reads the depth alone, and `portal/tests/page.e2e.ts:1238` opens the folder at the ordinary size, where both ways of writing it give the same. It is low since what went wrong in the last round was the depth, which has its test, and I find no wrong result in the rest.
> 2. [low] portal/tests/page.e2e.ts:280 — `new DOMRect()` stands outside `evaluate`, so Node.js would run it, and as far as I know it has no such class. A dialog with no box would fail with a `ReferenceError` that says nothing of the menu. Where the class is there, its zeros pass all four conditions of the next line, and a menu that is not drawn would be said to fit.
> 3. [low] portal/src/lib/tips.svelte.ts:38 — The tooltip stands 11 pixels beside its entry whatever the letters, while the badge at the corner of a folded entry reaches 0.3125rem and a ring of 2 pixels past it (`portal/src/lib/components/frame/Menu.svelte:50`). With letters of 24 there are 1.5 pixels left between them, and from about 29 on the tooltip covers the edge of the badge: that is past the sizes of criterion 17. The new sentence of `docs/project/conventions.md:34` lists what is counted in pixels, and this distance, with the 9 of the other side, is not in it.
> 4. [low] portal/src/lib/components/frame/BarTints.svelte:8 — A doubt the other way round. The strips have the place and the size "that it is known to take", and by what I know of Safari these are limits in pixels: about 4 from the top and 3 from the bottom, which `top-1` and `bottom-0.75` meet exactly with letters of 16. In rem they pass them as soon as the letters are larger, and the bars would keep their old colour. I know of no setting of Safari that makes them larger, so I have no case in which it goes wrong.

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
- `verify` took 3m 28s, on the machine that ran it
- coverage: the tests run 95% of the 484 lines that the change adds and the coverage report counts, and the profile asks for 90%; not in the coverage report, which names other files of their kind: `dev/coverage.test.ts`, `dev/packages.test.ts`, `dev/pipeline.test.ts`, `portal/playwright.config.ts`, `portal/src/hooks.server.test.ts`, `portal/src/lib/components/frame/frame.svelte.test.ts`, `portal/src/lib/components/grid.svelte.test.ts`, `portal/src/lib/components/marks.svelte.test.ts`, `portal/src/lib/kept.test.ts`, `portal/src/lib/theme.test.ts`, `portal/src/lib/wave.svelte.test.ts`, `portal/src/lib/wave.test.ts`, `portal/src/routes/pages.test.ts`, `portal/tests/page.e2e.ts`, `portal/vite.config.ts`
- changed since the plan was approved, in commit b9e08be: Intent, Scope, Acceptance criteria, Plan
- criterion 8, not verified by the review: not verifiable from the code — whether each file of the two baselines is as the home holds it, since the home is outside the repository. The proof would be the comparison, with its commit, in the Outcome. The two exceptions stand at the end of `portal/pnpm-workspace.yaml`, as the criterion allows.

Verified on commit 9110f6c by `honsha work check`, and closed on 2027-01-02 by `honsha work close`.
