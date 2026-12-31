# 0009 Begin the portal's app of SvelteKit with an empty one that starts

- Lane: planned
- Status: open
- Branch: work/0009-portal-sveltekit
- Reference: entry 0024
- Opened: 2026-12-31T17:51+01:00

## Intent

The portal is to become an app of SvelteKit, in English and in sections, as the entry 0024 says. The person decided on 2026-12-31 how it is cut: this first work makes the
skeleton of the app alone, an empty portal of SvelteKit that starts. Its pieces are then built one at a time, each designed together with the person, component by
component.

What holds from here on, by the entry and the person's words:

- The app follows the baselines of the person's home for SvelteKit, `typescript-7` and `sveltekit-3`, side by side in its folder. The trial with TypeScript 7 that the
  entry asked for is made, and is not made again.
- Its pages run the scripts of the portal and no other, and load nothing from outside.
- Whoever installs the plugin installs no package.

## Scope

In:

- The folder `portal/`, with an app that starts and shows an empty page.
- Its checks and its tests, here and in the pipeline.

Out:

- How anything looks, and any component: each is designed with the person in the works that follow.
- The portal that `honsha-hub portal` opens, its server and its words: it stays as it is until the new one says all that it says.
- The build in the repository, which nobody needs before then.

## Acceptance criteria

1. In `portal/`, `pnpm dev` starts the app on this computer alone, and its page is empty but for its title. The app that `pnpm build` makes shows the same.
2. The files of the baselines `typescript-7` and `sveltekit-3` stand in `portal/` as the home holds them, but for the exception that the person approved in
   `portal/pnpm-workspace.yaml`, and those of the baselines at the root are unchanged.
3. The policy of the page lets it run the app's own scripts alone and load nothing from another address. A test in a browser finds nothing that the policy refused, and no
   fault of accessibility.
4. The checks and the tests of the app run in `honsha verify` and in the pipeline, and a change that fails one cannot be merged.
5. The checks and the tests of the root read nothing of `portal/`, but for the test of the packages, which holds the settings and the version of pnpm there, and pass with its
   packages installed and without.
6. `honsha-hub portal` opens the same page as before.

## Plan

**Where it stands.** `portal/`, at the root: a package of its own, with its own lockfile. The root's checks read `base/`, `modules/` and `dev/`, so they do not meet it, but for two:
Prettier is told to pass it over, and `node --test` to read those three folders alone.

**The baselines.** `portal/` holds the files of both as they are. A `portal/CLAUDE.md` brings in their rules for whoever works there. `honsha-hub baseline` looks at a project's root
alone: this work compares the files once, and says so.

**Steps**

1. The files of the baselines, and what the rules have each app write itself, as they give it: `package.json`, `vite.config.ts`, `src/hooks.server.ts`, `playwright.config.ts`.
2. One route with its title, `src/app.html` and a `src/app.css` that takes in Tailwind and nothing else.
3. The tests: Vitest on the policy of `hooks.server.ts`; Playwright, in the Edge that is on Windows and on the pipeline's machines, on the built app: the page opens, its script starts,
   the policy refused nothing, and axe finds no fault.
4. A job `portal` in the pipeline, which `check` waits for. The test of the packages holds pnpm's settings in `portal/` too.
5. `honsha.json` (`verify`, `outdated`, `sensitivePaths`), `docs/project/architecture.md` and `CLAUDE.md`. The README says nothing of it yet, since who uses the plugin does not meet it.

**Packages.** All are for development, in `portal/package.json` alone, at versions of seven days or more but for the two below, with no install script: `svelte`, `@sveltejs/kit`,
`@sveltejs/adapter-node`, `@sveltejs/vite-plugin-svelte`, `vite`, `tailwindcss`, `@tailwindcss/vite`, `unplugin-icons`; to check, `svelte-check`, `@sveltejs/ts-content-mapper`, TypeScript 7 as
`@typescript/native` and 6 as `typescript`, `@types/node`, `oxlint`, `oxlint-tsgolint`, `eslint`, `eslint-plugin-svelte`, `@typescript-eslint/parser`, `prettier` with its plugins for Svelte
and Tailwind, `knip`; to test, `vitest`, `@playwright/test`, `@axe-core/playwright`. The icons, shadcn-svelte and what tests components come with the first component that needs them.

**Two versions younger than seven days.** ESLint brings in `minimatch` and `@isaacs/nonrecursive-glob-match`, whose versions of seven days have two known vulnerabilities, of
medium severity: GHSA-69rp-mmxg-f33g and GHSA-p9q2-3w37-w9wr. The smallest ones that correct both are 11.0.25 and 1.1.13, of 2026-12-25. They come in now, each as an exception for
that exact version, with its reason and the day on which it goes. The rule of the project, which allowed none, allows this one kind, and the test of the packages holds its form.

**What could go wrong**: the pipeline's job needs the registry, and Edge on GitHub's machines. The plugin that is installed holds the sources of an app that it does not use yet.

**Set aside**: the new page opened by `honsha-hub portal` from now on, which would take the projects away from who uses it; one long branch until all is there, which nobody could try or
merge piece by piece; the build in the repository from now on, which each component would have to make again.

**Tried before this plan**, on a small app outside the repository, for the works that follow: SvelteKit's handler works behind a server with a secret path that is another at each run, and is
given data with each request. A build on Windows and one on Linux are the same with `.pnpmfile.mjs` of `sveltekit-3`, with `precompress: false`, and with the list of the files'
types put in order by a few lines around the adapter; without any one of the three they differ.

Of `honsha topics`: the cards code and security; a dependency to choose; CI.

### Works that follow

Each is designed with the person before it is planned, on a page that runs with invented data. The order is a proposal, and may change after each.

1. The frame, which first takes the two exceptions out of `portal/pnpm-workspace.yaml`: the page's head, its colours, light and dark, and its type. It holds on a phone's width and by keyboard.
2. The card of a project, a component at a time: how it stands, what is not known or failed and why, its last changes, the ages. It says in English all that today's card says.
3. The list: the cards together, the home's own, a search by name and a filter, and the page with nothing to show or that cannot be read.
4. The real data: the app behind the portal's server, which decides who is let in as today, with a test for each refusal, for the data and the scripts too; the form by which a module offers a
   section, where one that is off has none; and data that come up to date by themselves.
5. The change of place: the build in the repository, which the pipeline makes again and compares, with the licences of what it holds; `honsha-hub portal` opens the new page with nothing to
   install; the old page, the Italian words and the choice of the language go. With it the entry 0024 is done.

Writes: portal/, dev/, .github/workflows/check.yml, .prettierignore, knip.json, package.json, honsha.json, CLAUDE.md, docs/

Approved: 2026-12-31, the plan of the skeleton alone, with the works that follow in the order that they are listed, which may change after each. On the same day:
the two corrected versions that are younger than seven days, by an exception for each, and the rule of the project that allows it.
And that the criterion 5 leaves out the test of the packages, as the step 4 asks.

## Outcome

### What changed

`portal/` holds an app of SvelteKit that starts and shows an empty page with its title. It follows the baselines `typescript-7` and `sveltekit-3`, whose fourteen files
stand there as the home held them on 2026-12-31 (compared byte by byte), but for the exceptions at the end of `portal/pnpm-workspace.yaml`. Its checks and tests are in `honsha verify` and in a job `portal` of the pipeline, for which `check` waits.
`honsha-hub portal` opens the page that it opened before: no file of `modules/portal/` is touched.

Tried by the session on 2026-12-31, on Windows:

- Criterion 1: the app that `pnpm dev` starts was looked at in a browser, and Playwright opened the one that `pnpm build` makes, which is the same page.
- Criterion 2: the files were compared with the home's again after the last correction. All are the same but `portal/pnpm-workspace.yaml`, and the change touches none of the root's.
- Criterion 3: with each line of `hooks.server.ts` taken out in turn a test failed.
- Criterion 4: the host's rules on `main`, read on that day, ask for the job `check`, and for a branch that is up to date.
- Criterion 5: the checks of the root passed with the packages of `portal/` installed, and its tests in the container, which has none.

### Deviations

- `knip.json` is written too: knip takes each test that it finds for one of the root's, those of `portal/` among them.
- The alias `#lib` is not in `portal/package.json` yet: knip refuses it until a module stands in `src/lib/`.

### Left over

- The coverage of the round counts no line of `portal/src/`: the one script that is there is run whole by its tests. The work of the first component brings in `@vitest/coverage-v8`
  and joins the two reports.
- The tests in the browser take the port 4173, as the baseline has it: two sessions that run them at once on one machine have the second one fail, and pass once run again.
- The two exceptions of `portal/pnpm-workspace.yaml` are of no use from 2027-01-01 on: the next work takes them out, and the file is then the baseline's again.
- `honsha-hub baseline` looks at the root of a project alone: nothing says where `portal/` leaves its baselines.
- The app has no icon, so the browser asks for `/favicon.ico` and is told that it is not there. It comes with the frame, and the test in the browser then stops passing it over.

### Review

<written by `honsha work close`>

### Verification

<written by `honsha work close`>
