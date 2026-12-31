# The portal's app

The app of SvelteKit that is to take the place of the page that `honsha-hub portal` opens. It is a package of its own: its
commands run in this folder, and the checks of the root do not read it.

| To                                                | Run                              |
| ------------------------------------------------- | -------------------------------- |
| Install its packages                              | `pnpm install --frozen-lockfile` |
| Start it, and see each change as it is saved      | `pnpm dev --open`                |
| Check types, lint, templates, unused code, format | `pnpm check`                     |
| Run its tests, those in the browser on the build  | `pnpm test`                      |

@.claude/rules/sveltekit.md
