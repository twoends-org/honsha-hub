# The portal's app

The app of SvelteKit that is to take the place of the page that `honsha-hub portal` opens. It is a package of its own: its
commands run in this folder, and the checks of the root pass it over. Two tests of the root read it: `dev/packages.test.ts`
holds `pnpm-workspace.yaml`, `.pnpmfile.mjs` and the `packageManager` of `package.json`, and `dev/pipeline.test.ts` the script
`test` of `package.json` and the browsers of `playwright.config.ts`, each of which has its machine in the pipeline. After a
change of one of these, run `node --test dev/packages.test.ts dev/pipeline.test.ts` at the root too.

| To                                                 | Run                              |
| -------------------------------------------------- | -------------------------------- |
| Install its packages                               | `pnpm install --frozen-lockfile` |
| Bring the browsers of its tests, but for Edge      | `pnpm browsers`                  |
| Start it, and see each change as it is saved       | `pnpm dev --open`                |
| Check types, lint, templates, unused code, format  | `pnpm check`                     |
| Run its tests, and those on the build in a browser | `pnpm test`                      |

@.claude/rules/sveltekit.md
