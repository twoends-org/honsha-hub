# 0013 Bring the portal's app to the baseline sveltekit-3 as it is now

- Lane: planned
- Status: open
- Branch: work/0013-portal-baseline
- Opened: 2027-01-02T18:39+01:00
- Reopened: 2027-01-02T19:01+01:00
- Development: 0h 13m

## Intent

The app in `portal/` follows the baseline `sveltekit-3`, which changed: the components of an app are its own, and no more copied from shadcn-svelte. Three files of the app are still those of before. They are brought to the baseline as it is now, and nothing else is done: no page, no component, no change of how the app looks.

With them:

- `eslint-plugin-better-tailwindcss`, which the new `eslint.config.js` uses, comes in for development, once its release date, its licence, the packages that it brings, install scripts and known vulnerabilities were looked at.
- The two exceptions to the seven days in `portal/pnpm-workspace.yaml`, which stood until 2027-01-01, go, and the packages install without them.
- `docs/project/conventions.md` no longer says that the app differs from the baseline on the components, which is no longer true. What would then be said both there and in the file of the rules is proposed in the plan.
- Of `@fontsource-variable/inter` the plan says whether there is a new version and what it changes, as a choice apart. It is updated only where the person chooses so.

## Scope

In:

- `.claude/rules/sveltekit.md`, `eslint.config.js` and `knip.json` in `portal/`.
- `portal/package.json` and `portal/pnpm-lock.yaml`, for the one new package and those that it brings.
- The two exceptions in `portal/pnpm-workspace.yaml`.
- The rules on the app in `docs/project/conventions.md`.
- What `docs/project/architecture.md` says of a colour that is written by its value, which the new rules of ESLint made untrue (the person's decision of 2027-01-02).

Out:

- The code, the tests and the styles of the app, and every other file of the baseline, which the app already has as it is.
- Every other package, `@fontsource-variable/inter` among them.

## Acceptance criteria

1. `portal/.claude/rules/sveltekit.md`, `portal/eslint.config.js` and `portal/knip.json` are those of the baseline `sveltekit-3`, byte by byte. The baseline is not in this repository: the proof is the comparison that the session makes, which the Outcome tells.
2. `portal/package.json` has `eslint-plugin-better-tailwindcss` among the packages for development, and no other change. The lockfile gains it and the seven packages that it brings, and no package that was there moves.
3. `portal/pnpm-workspace.yaml` holds the rule of the seven days as before, and no exception to it.
4. `docs/project/conventions.md` no longer says that the app differs from the baseline. Of the app it says what is the app's alone, and names the file of the rules for the rest.
5. No file in `portal/src/`, `portal/tests/` or `portal/static/` changes.

## Plan

Lane planned: it brings in a dependency.

1. **The three files** are copied as they are. ESLint then refuses in a component a `<style>` and a class of Tailwind that can be written in a simpler way, has another name now or is undone by one beside it; the exceptions for the folder `src/lib/components/ui/`, which the app does not have, go from it and from knip.
2. **The package**, by `pnpm add -D eslint-plugin-better-tailwindcss@^4.12.0`, which is the newest. It and the seven that it brings are each at least seven days old, and have no install script and no known vulnerability:

   | Package                            | Version | Of         | Licence    | Brought by                             |
   | ---------------------------------- | ------- | ---------- | ---------- | -------------------------------------- |
   | `eslint-plugin-better-tailwindcss` | 4.12.0  | 2026-12-08 | MIT        | this work                              |
   | `@eslint/css-tree`                 | 4.1.5   | 2026-11-30 | MIT        | the plugin                             |
   | `mdn-data`                         | 2.38.1  | 2026-11-20 | CC0-1.0    | `@eslint/css-tree`                     |
   | `synckit`                          | 0.12.5  | 2026-12-25 | MIT        | the plugin                             |
   | `@pkgr/core`                       | 0.3.6   | 2026-05-28 | MIT        | `synckit`                              |
   | `tailwind-csstree`                 | 0.3.3   | 2026-06-09 | Apache-2.0 | the plugin                             |
   | `valibot`                          | 1.6.0   | 2026-12-04 | MIT        | the plugin                             |
   | `@valibot/to-json-schema`          | 1.8.1   | 2026-12-04 | MIT        | the plugin                             |

   One person maintains it. It runs on a developer's machine and in the pipeline alone, and nothing of it reaches the built app. To leave it is to take three rules out of `eslint.config.js`.
3. **The exceptions** go from `portal/pnpm-workspace.yaml`, with the comment over them: `minimatch` 11.0.25 and `@isaacs/nonrecursive-glob-match` 1.1.13 are both of 2026-12-25, and stay in the lockfile at these versions.
4. **The conventions.** The sentence on the difference goes. Five rules on the app now stand in the file of the rules too, where the baseline keeps them: a look with a name, the look by Tailwind's classes and its sizes, the components, what moves, and when a piece becomes a component. Each fact is said once, so they go from `docs/project/conventions.md`, which names that file in a line and keeps what is of this app alone:
   - the title of a page has its look on `h1`, in the base layer;
   - a value of the app's own stays in brackets where it is the measure of one single element;
   - what is of a view transition stands in `src/transitions.css`; an element that the styles name has a class for it, and no class is there for a test alone;
   - what is counted in pixels in this app;
   - the folder `frame/`, and the scripts of `src/lib/`, which stay there;
   - a link, a title or a paragraph is never a component;
   - what follows a pointer is moved by `Spring`.

   The rules on the frame and on the comments that turn a rule off stay as they are, since the baseline does not have them.

   After the first round of the review the person had three sentences of the documents corrected (2027-01-02): what the conventions say of less movement, where the app differs from the file of the rules; what they said twice of `src/app.css`; and what the architecture says of a colour that is written by its value.
5. **`@fontsource-variable/inter` stays at 5.3.2**, as is recommended to the person. The new major version, 6.0.0 of 2026-12-25, takes out the files WOFF, which the app does not use, and cuts the letters in other sets. The two files that the app loads keep their names, and are of the same Inter, 4.001: the app would gain nothing that is seen, and its `@font-face` would have to be looked at again. Three corrections followed 6.0.0 in a week, and none of these is seven days old yet.

**What was tried**, in a copy outside the repository: with the three files, the package and no exception the packages install, and types, Oxlint, ESLint, knip and Prettier pass with no change of the app's code. There ESLint refused, in a component of trial, a `<style>`, `h-[16px]`, `flex-grow` and `p-2 p-4`.

**The trials of the session**, on the work itself: the four refusals again, in a component that is then taken away, and the comparison of the three files with the baseline. The Outcome tells both.

**What could go wrong.** ESLint reads the classes by Tailwind's own code, so a later version of Tailwind may have it refuse a class that passes today: the change that brings that version in then sees it.

**Set aside**: to leave the five rules in both places, which would drift apart at the next change of the baseline.

Of `honsha topics`: a dependency to choose; the cards code and security.

Writes: portal/.claude/rules/sveltekit.md, portal/eslint.config.js, portal/knip.json, portal/package.json, portal/pnpm-lock.yaml, portal/pnpm-workspace.yaml, docs/

Approved: the whole plan, with `@fontsource-variable/inter` kept at 5.3.2, 2027-01-02; the correction of the three sentences of the documents, 2027-01-02.

## Outcome

### What changed

- The app in `portal/` has the files of the baseline `sveltekit-3` as it is now. ESLint refuses in a component a `<style>`, and a class of Tailwind that can be written in a simpler way, has another name now or is undone by one beside it. Neither it nor knip leaves a folder of components out any more.
- `eslint-plugin-better-tailwindcss` 4.12.0 is there for development, with the seven packages of the plan's table, at the versions written there. In the lockfile no line of another package changed.
- No version younger than seven days has an exception in `portal/`.
- `docs/project/conventions.md` names the file of the baseline's rules for how the app is written, and says itself what is of this app alone. To that it adds where the app differs from the file of the rules: the rule of `src/app.css` for less movement takes away the transitions alone, since each animation that is written in styles goes with a view transition, which a script begins.
- `docs/project/architecture.md` says that no check refuses every colour that is written by its value: ESLint now refuses some.

**Proof of criterion 1.** The session compared the three files of the commit with those of the baseline, byte by byte, and each is equal.

**The trial of ESLint.** In a component of trial, then taken away, `pnpm --dir portal exec eslint` refused `h-[16px]` and `flex-grow` by `enforce-canonical-classes`, `flex-grow` by `no-deprecated-classes` too, `p-2 p-4` by `no-conflicting-classes`, and the `<style>` by `no-restricted-syntax`. In another it refused `bg-[light-dark(#fdfdfd,#0f1011)]` for `bg-panel` and `bg-[rgb(0_0_0/0.45)]` for `bg-veil`, and let `bg-[#0f1011]` and `text-[#ff00aa]` pass, and `text-[light-dark(#62666f,#8a8f98)]` too, whose value has two names.

### Deviations

none

### Left over

- `@fontsource-variable/inter` 6 is for a later review of the packages, once its corrections are seven days old. `src/app.css` copies the sets of letters of two files as 5.3.2 cuts them, in `unicode-range`, and 6 cuts them in another way, with some signs in a new set `extra`: both are compared when it comes in.

### Review

- Round 1, on febd820: reviewer pass (4 low), 1 criterion not verified; security-reviewer pass

What the last round left open, in the reviewers' words:

**reviewer**, findings:

> 1. [low] docs/project/conventions.md:36 — the new file of the rules says that one rule in `src/app.css` takes away each transition and each animation that is written in styles (`portal/.claude/rules/sveltekit.md:101-103`). In this app it takes away the transitions alone (`portal/src/app.css:196-201`). The conventions state the app's case, but not that it departs from the file that line 30 sends the reader to, and the approved plan does not list this sentence among what stays. Somebody who reads the file of the rules alone, which `portal/CLAUDE.md` loads, could add an `animate-…` class that goes on where less movement is asked for. The person should be told of this difference, since the styles are out of this change's scope.
> 2. [low] docs/project/conventions.md:36 — "every animation goes with a view transition" is too wide. The two `out:fade` of Svelte, at `portal/src/lib/components/frame/Menu.svelte:117` and `portal/src/lib/components/frame/Tip.svelte:27`, go with none, and ask `prefersReducedMotion` themselves. It is true of the animations that are written in styles, which is what the sentence should say.
> 3. [low] docs/project/conventions.md:32 — "What no class can be given to stands in `src/app.css`" repeats `portal/.claude/rules/sveltekit.md:72`. The project's rule is each fact once (`docs/project/conventions.md:20`), and the plan set aside keeping a rule in both places because the two would drift apart. The part on `src/transitions.css` is the app's own, and is enough.
> 4. [low] portal/eslint.config.js:5 — the comment says that ESLint is there "for the rules on Svelte's templates alone". The rules added below it also read the classes in a component's script, as `portal/.claude/rules/sveltekit.md:48-50` says. Criterion 1 fixes this file as the baseline's, so the correction belongs where the baseline is kept.

### Verification

- gitleaks: no secret in the change's commits
- osv-scanner: no dependency with a known vulnerability
- `pnpm check`: passed
- `node dev/tests.ts`: passed
- `pnpm --dir portal check`: passed
- `pnpm --dir portal test`: passed
- `node dev/coverage.ts`: passed
- `verify` took 4m 20s, on the machine that ran it
- coverage: the change adds no line that the coverage report counts
- criterion 1, not verified by the review: not verifiable from the code — the baseline `sveltekit-3` is not in the repository, so I could not compare the three files with it byte by byte. What I could see fits the plan: `portal/eslint.config.js:12-29` has the three rules of the plugin and the refusal of a `<style>`. No exception for `src/lib/components/ui/` is left there or in `portal/knip.json`, and `portal/.claude/rules/sveltekit.md:53-56` has the components as the app's own. The proof would be the session's comparison, told in the Outcome.

Verified on commit febd820 by `honsha work check`, and closed on 2027-01-02 by `honsha work close`.
