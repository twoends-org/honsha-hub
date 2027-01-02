# Conventions

## Key facts

- **Naming**: files in small letters, a file's tests beside it as `<name>.test.ts`, or `<name>.windows.test.ts` where
  they run on Windows too, what tests share in `testing.ts` or `<name>-testing.ts`, functions and types in plain
  English words. Every file opens with a comment that says what it is for, which a test holds of the scripts.
- **Boundaries**: what a part may import is in `docs/project/architecture.md`, under "The parts".
- **Validation**: what a person types after a command's name is read by `base/words.ts`, by what the command says that it
  `takes`, and what it means is checked by the module's command; what a hand wrote in a home, the
  folder that holds what a person's projects have in common, by `readSettings`, `readProjects` and, of what a machine needs, `needsIn`, at every read; what the host answers strictly, in the module of the tracker. What is in another form is
  refused, and nothing guesses.

A change is a work, as Honsha's skill `honsha:work` says. `.claude/rules/plugin.md` says what a plugin adds to it, and what
becomes of a weakness of the security; `CLAUDE.md`, what is of this plugin alone.

## Rules

- What is here is in English, and names no person's project, no client, no machine and no technology of the projects.
- The documents say what is true now, each fact once. How a thing came to be is no part of them.
- Commits: Conventional Commits, `<type>(<scope>): <subject>`, imperative, lower case, no full stop.
- Of two forms of a check, the simpler. No check decides by a number where a judgement is asked.
- A path in the home is read by `textInHome` or `plainFileIn`, and written after `refuseLink`, which follow no link in any
  part of it. `anythingAt` and `isLink` look at the last part alone: for a path with a folder in it, `linkIn` is asked first.
  What a module keeps there it names under `keeps`: the files `dev/links-<number>.test.ts`, which divide these paths among
  them, put a link at each, type every command, and hold that none looks through the link, and that what each says does not
  tell whether it leads to anything. What a program that a command starts looks at by itself they do not see. They name what
  they lack of a new command, or of a path that `init` does not make.
- A text that a session has to follow is a last resort. What can be a command, a check or a test is one.
- In the app in `portal/`, a look that comes back with the same meaning has a name, and is written once in `src/app.css`: a colour in the theme, more than that in
  an `@utility`, as `link` for a link in a text. The title of a page has its look on `h1`, in the base layer. What decides is whether
  a change of the one has to change the other too. All else is classes where it is used.
- In the app in `portal/`, a look is written with the classes of Tailwind, and with its values (decided on 2027-01-02). Where none is the one that is wanted, the nearest is taken; a value of the app's own gets a name in the theme only where it is strictly needed,
  and stays in brackets where it is the measure of one single element. No component has a `<style>`. What is fixed is in the classes, and a `style:` holds only what is worked out from data as the page is made, since Tailwind reads the classes before there is any. What no class can be given to, as the page itself and the parts that the browser draws of a view transition, stands in `src/app.css` and `src/transitions.css`, with `@apply` wherever Tailwind has a class for it; an element that these name has a class for it, and no class is there for a test alone. Where less movement is asked for, one rule in `src/app.css` takes away every transition that is written in styles, and no class says it again. What a script moves, as a `transition:` or an `out:` of Svelte or a `Spring`, no style reaches: it asks `prefersReducedMotion` itself. The sizes of Tailwind grow with the letters that somebody set in the browser: what has to fit one of them, its depth too, is counted in `rem` or in `--spacing`, or measured. In pixels is what fits none: a line, a shadow, the distance from which a depth is seen, the grid, and the wave, which goes over the window.
- In the app in `portal/`, the frame says where a page is, in the line over it and in the tab, from the entry of the menu that is open, and gives each page its margins. A page holds its content alone, from its `<h1>` on.
- In the app in `portal/`, the components are its own, in `src/lib/components/`, and made when their first use is there (decided on 2027-01-01). A component that one part of the app alone uses stands in a folder of that part, as `frame/`, and one that may be used anywhere stands beside it (decided on 2027-01-02); the scripts of `src/lib/` stay there. One that behaves in some way has its tests, the keyboard and what a screen reader is told among them. Ideas
  come from any library or site, and code only where its licence allows it, with its source named beside it. A package comes in for a behaviour that is hard to get right, as a list to search in, and Bits UI is the first to look at.
  Here the app differs from the baseline `sveltekit-3`, whose rule is to copy those of shadcn-svelte in `src/lib/components/ui/`, until that rule is changed where the baseline is kept.
- In the app in `portal/`, what follows a pointer is moved by `Spring` of `svelte/motion`, and what moves changes only where a thing is, how large, how clear or how it is cut. With nobody touching it the page asks for no frame, and where less movement is asked for it stands still.
- In the app in `portal/`, a piece that is used in one place is a snippet in the file that uses it, as an entry of the menu. Once a second place needs it, it is weighed whether it becomes a
  component. One that has a behaviour of its own, and not a structure alone, is a component from the start, as the button of the theme. A link, a title or a paragraph is never one.
- In the app in `portal/`, no comment turns a rule of a linter or of the types off where the code can be written so that the rule holds. One that stays says beside it why there is no other way.
- `docs/` is left out of Prettier.
- Whoever installs the plugin receives `main`, so it moves only by a pull request that the pipeline passed: the host's rule on
  `main` asks for the pipeline's job `check`, which passes where all the others did, on a branch that is level with `main`.
  The pipeline runs on the pull request alone, and not again on `main`. No command says whether that rule is still there. Another
  job takes the place of `check` in this order, or no pull request could be merged: it runs beside it, the person has the rule
  ask for it and no more for `check`, and only then `check` leaves the pipeline.
- pnpm refuses a version of a package younger than seven days. One that corrects a known vulnerability may come in sooner, on the
  person's yes: that exact version alone stands under `minimumReleaseAgeExclude` of `pnpm-workspace.yaml`, with the vulnerability and the day on which
  it is seven days old, and the first change of the packages after that day takes it out. The pipeline holds each action to a commit,
  and pnpm to the digest that `pnpm-lock.yaml` keeps of it. `dev/packages.test.ts` holds both files to this, and the settings
  of the app in `portal/` to the same rule.

## Tests

- The app in `portal/` has tests of its own, by Vitest and, on the built app, by Playwright: in the Edge of the machine, in Firefox and in WebKit, the engine of Safari, which
  `pnpm --dir portal browsers` brings. They run on the
  person's machine and in a job of the pipeline, with a machine for each browser side by side, never in the container, which has neither its packages nor a browser. That job does nothing where the change touches neither the app nor the pipeline. Vitest runs a file `*.svelte.test.ts` in Edge too, and any other
  in Node.js, and measures the coverage of `portal/src/`, which `dev/coverage.ts` adds to the report of the root as the last command of `verify`. What Playwright alone runs is not in it.
  What is below is of the others.
- All the tests run in Linux: in the pipeline, in parts of their files on machines that run side by side, and in the round
  of a change by `node dev/tests.ts`, which starts a container where the machine is not Linux. On Windows only the files
  `*.windows.test.ts` run beside it, in about a minute.
- The coverage is measured in the round alone, where `honsha review` holds to it the lines that the change adds: the
  pipeline measures none.
- What another system does in its own way is tested in such a file: how a program is found, started and ended, paths
  and their letters, the shells, files that are held open, links and rights, what only a git newer than the container's
  does, and a real run of the commands and of Honsha's. That every program is started hidden is read in the scripts, by
  `dev/shape.test.ts`. A script that asks for `win32` has one of its name, and no other test asks on which system it
  runs, but to be passed over on Windows: `dev/tests.windows.test.ts` holds both. A test that only Windows can pass is
  there too, and is passed over in Linux. One of another file that the container passes over runs nowhere, and fails
  the run, by `dev/skipped.ts`.
- The containers of two sessions run side by side: each may take 30% of Docker's memory, and of the processors up
  to three quarters. Where all are taken, each weighs less than another container of the machine does.
- What fails on Windows alone outside those files is found by no check, and is seen in use: the defect is then
  corrected with a test in one of them.
- A Docker Desktop that is there and off is started, on the machine of whoever runs the script, which says so first, and
  is left running. Where Docker does not answer, in about three minutes from that start, all the tests run on the machine, and
  the last line says so.
- The commit that the container tests is chosen before Docker is waited for: one that is made meanwhile does not take its
  place. The tests that run on the machine read its folder, so where that no longer holds this commit as it is once the wait
  is over, none runs there, and the script says so and fails.
- No test reaches a host, or starts `claude`. The container has no network, which holds the tests that run in it to
  this; those that run on a machine are held to it by no check. `base/testing.ts` gives them a user's home directory of
  their own, lets git take no remote but a folder, and gives gh an empty configuration and no token. The backlog's
  tests keep the things to do in memory (`base/tracker-testing.ts`); those of `github-issues` use its stand-in for gh.
  The whole run passes on a machine that holds none of gh, ssh and gitleaks.
- What a file does is tested beside it. What is seen only through a command is tested through the command, in the module
  that has it: `base/projects.ts`, by `modules/projects/list.test.ts`.
- `base/cli.test.ts` and `base/cli.windows.test.ts` type the commands on homes made for each test, with a PATH that
  holds git, and neither gh nor gitleaks.
- `dev/plugin-output.windows.test.ts` runs Honsha's own commands and holds the readers against what they print. Where
  Honsha does not run, as in the pipeline and in the container, it is skipped and says why.
- No test starts PowerShell: a change of `bin/honsha-hub.ps1` gives the person one line to run there, with what it should
  print.

## Not to be proposed again

Each opens again only where the person opens it, or on the condition said.

- A watch on a project's change, a relay of the person's words to a session that runs already, or a way to start sessions
  without the desktop app. The last opens where a person's home is on a server.
- Packs of practice for a technology.
- A way to skip a check, and a threshold in lines for what is small.
- More homes than one for a person on a machine.
- A lock on the list of the projects, until something that runs by itself writes it.
- A list of numbers kept by hand for the order of the entries, or a priority written as a false dependency.
- A tracker written for a host that nobody here uses: `docs/trackers.md` says how whoever needs one makes it.
