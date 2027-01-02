# 0012 Test the portal's app in each browser on a machine of its own

- Lane: planned
- Status: closed
- Branch: work/0012-pipeline-browsers-apart
- Opened: 2027-01-02T16:46+01:00
- Closed: 2027-01-02T16:58+01:00
- Development: 0h 13m

## Intent

The pipeline takes about five minutes since the app in `portal/` is tested in Firefox and WebKit too, where it took two to three. It is made shorter, by testing the app in each browser on a machine of its own, side by side. No test is taken out.

## Scope

In:

- The job `portal` of the pipeline, and the tests in `dev/` that hold it.
- The scripts `test` and `browsers` of `portal/package.json`, each made of what the pipeline can run apart.
- What the project's documents say of that job.

Out:

- What the tests of the app do, and how many run at once on one machine.
- `verify` on a developer's machine, which goes on testing in the three browsers before a push: WebKit found there what Edge hid.
- The jobs `scripts`, `tests` and `check`, and GitHub's rule on `main`, which asks for `check` alone.
- The packages.

## Acceptance criteria

1. Where a change touches the app or the pipeline, the tests on the built app run in Edge, in Firefox and in WebKit, each on a machine of its own, side by side. Each machine brings the browser that it tests alone, and that of Edge, which holds it already, none.
2. All that the job did is still done: the checks and Vitest once, beside Edge, and the tests on the built app in every browser that `portal/playwright.config.ts` names. A browser that is added there alone has a test fail.
3. The three are said at once, also where one fails, and `check` passes only where each of them did.
4. A change that touches neither the app nor the pipeline has the three do nothing and pass, and where git cannot tell the app is tested.
5. `pnpm --dir portal test` and `verify` do what they did.

## Plan

Lane planned: it changes the pipeline.

1. **The scripts.** In `portal/package.json`, `test` becomes `pnpm test:parts && pnpm test:app`: `test:parts` is `vitest run --coverage`, and `test:app` is `pnpm build && playwright test`.
2. **The job.** `portal` gets a matrix, `browser: [edge, firefox, webkit]`, with `fail-fast: false`. Each machine looks at the change, takes pnpm and the packages as today, and runs `pnpm --dir portal test:app --project=` with its browser. `pnpm --dir portal check` and `test:parts` run beside Edge alone, which both need. `playwright install --with-deps`, by the script `browser`, runs for Firefox and for WebKit, with that one's name.
3. **The tests of it**, written first: `dev/pipeline.test.ts` holds that the browsers of the matrix are those of `portal/playwright.config.ts`, that no step is passed over but by the two conditions above, and that the two scripts together are `test`; `dev/packages.test.ts` holds each line that a shell runs.
4. **The documents**: `docs/project/conventions.md`, and the comment over the job.

**What it rests on.** GitHub gives a job with a matrix one result, which is `success` only where each of its machines passed, so `check` stays as it is. The name that the host asks for stays too.

**How much it gives.** Of the 304 seconds of the last run, 200 are the tests in the browsers and 49 the download of two. By the share of each browser, as it was measured on the developer's machine, the longest of the three takes a little over two minutes, which is what the slowest part of `tests` takes. This is worked out and not measured.

**The trial**, by the session, on the pull request: the time of each machine, which the person hears before they merge. Where the longest takes over three minutes, the session says why and what it proposes.

**What could go wrong.** The preparation is done three times, some 15 seconds each, side by side. Three machines may wait for a free one where several pull requests run at once.

**Set aside**: a fourth machine for the checks and Vitest, which would take some 35 seconds from the one of Edge and leave the pipeline as long as `tests` makes it; more browsers at once on one machine, where they slow each other down; keeping the downloaded browsers from one run to the next, which saves less and has to be held to its content; Edge alone on the developer's machine, which finds the faults of the other two only after a push.

Of `honsha topics`: the cards code and security. The job reads the repository alone as before, and is given no secret.

Writes: .github/workflows/check.yml, dev/, portal/package.json, docs/

Approved: the whole plan, 2027-01-02.

## Outcome

### What changed

The job `portal` of the pipeline runs on three machines side by side, one for each browser of the app's tests, and says of each how it ended. The one of Edge runs the checks and Vitest too. `pnpm --dir portal test` is made of `test:parts` and `test:app`, and does what it did; no test is taken out.

Tried by the session on 2027-01-02, on Windows: `pnpm --dir portal test:app --project=webkit` builds the app and runs its tests in WebKit alone, 70 passed and 4 skipped. The tests of `dev/` were seen to fail before the change.

How long it takes on GitHub is seen only on the pull request: the session says it to the person there, before they merge.

### Deviations

none

### Left over

nothing

### Review

- Round 1, on cb132f8: reviewer fail (2 medium); security-reviewer pass
- Round 2, on 0b6495a: reviewer pass (1 low); security-reviewer pass

What the last round left open, in the reviewers' words:

**reviewer**, findings:

> 1. [low] dev/pipeline.test.ts:83 — The names are counted wherever `name: "…"` stands under `projects`, and not in an entry's own place alone. Given a cookie in the `storageState` of a project, as `{ name: "theme", value: "dark" }`, or an entry that is commented out in the configuration and taken out of the matrix too, the test stops a configuration that is right. Its message, "a browser whose name is not written in its entry", then sends the reader to look for a fault that is not there. It never lets a browser through, since each name that is counted is also compared with the matrix; a message that gives the names and the entries that were found would be enough.

### Verification

- gitleaks: no secret in the change's commits
- osv-scanner: no dependency with a known vulnerability
- `pnpm check`: passed
- `node dev/tests.ts`: passed
- `pnpm --dir portal check`: passed
- `pnpm --dir portal test`: passed
- `node dev/coverage.ts`: passed
- `verify` took 3m 24s, on the machine that ran it
- coverage: the change adds no line that the coverage report counts; not in the coverage report, which names other files of their kind: `dev/packages.test.ts`, `dev/pipeline.test.ts`

Verified on commit 0b6495a by `honsha work check`, and closed on 2027-01-02 by `honsha work close`.
