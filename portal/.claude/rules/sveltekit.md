# How a SvelteKit app is built

This is for a folder that holds this file in its `.claude/rules/`: an app of SvelteKit 3. It follows two baselines, and holds
the files of both side by side: `typescript-7`, with what each project in TypeScript has, and `sveltekit-3`, with what Svelte
adds. Each file of them is the same in every project that follows its baseline and in the copy that they are compared with,
and is changed in all of these together: those of `typescript-7` are also in projects that are no app of SvelteKit. What is
below is chosen already: where another library seems better for the same need, propose the person a change of the baseline.

A setting that is not Svelte's own stands in the file of `typescript-7` alone, which the one of `sveltekit-3` takes in:

| Tool       | Its file             | It finds it by                       | The file takes in    |
| ---------- | -------------------- | ------------------------------------ | -------------------- |
| TypeScript | `tsconfig.json`      | its name                             | `tsconfig.base.json` |
| Oxlint     | `oxlint.config.ts`   | `-c`, without which it stops         | `.oxlintrc.json`     |
| Prettier   | `prettier.config.js` | the key `prettier` of `package.json` | `.prettierrc.json`   |

Without that key Prettier passes over each `.svelte` file and says nothing: its check passes on one that is not in order.

Two settings are not taken in, and are written in both files: `types` of TypeScript, since a list takes the place of the one
before it, and `env` of Oxlint.

`pnpm-workspace.yaml` can take in no other file: pnpm reads Svelte's part from `.pnpmfile.mjs` beside it. Both are needed:
without the first one pnpm does not wait for the seven days, and says nothing.

## Before you use a part of Svelte

SvelteKit 3 and the newest parts of Svelte 5 are younger than most examples. Where you are not sure how one works, or a check
refused what you wrote, read its page of the official documentation first. With `.md` after its address each is Markdown:
`https://svelte.dev/docs/kit/form-actions.md`, or `https://svelte.dev/docs/svelte/$state.md`, whose `$` a shell takes for its
own unless the address is in single quotes. `https://svelte.dev/docs/kit/migrating-to-sveltekit-3.md` says what changed from
SvelteKit 2. The paths of the pages are in `https://svelte.dev/content.json`, under `href`, and are those that begin with
`/docs/`: take out these alone, since the file holds the whole documentation, and leave out what follows a `#` before you add
`.md`. The pages are of the newest version, and may tell of what the app's own does not have yet.

Svelte's MCP server stays out. It gives these same pages, and its check of a component runs on a compiler of its own, which
may be of another version than the app's.

## In every app

- **Base.** Svelte 5 with runes, SvelteKit 3 with `adapter-node`, set up in `vite.config.ts` with no `svelte.config.js`,
  Vite 8 and Node.js 26. pnpm 12 takes only versions that are at least seven days old. The app's own modules are imported as
  `#lib/…`, by the `imports` of `package.json`.
- **Two TypeScripts.** `svelte-check --tsgo` checks the types, in strict mode, with 7, by the name `@typescript/native`; the
  parser of ESLint still needs 6, by the name `typescript`. Once nothing in the app needs 6, the alias and the flag go.
  Modules are looked for as Vite does, by SvelteKit's own settings, and not as Node.js does, by those of `typescript-7`.
- **Linters.** Oxlint reads the scripts, with its rules on types, and ESLint the templates alone: a rule on scripts goes in
  Oxlint's file. knip finds what nothing uses. Prettier writes the format, with its plugins for Svelte and for the order of
  Tailwind's classes.
- **Components.** shadcn-svelte, on Bits UI, copied in `src/lib/components/ui/`, which holds beside them only the `utils.ts`
  that they import: knip and one rule of ESLint leave that folder out, so the app's own components stand elsewhere. That
  rule asks for `resolve()` of `$app/paths` around an address of the app, in `<a>` and in `goto()`, `pushState()` and
  `replaceState()`, in the files `.svelte` and `.svelte.ts`. It looks neither at the `href` of a component nor at a plain `.ts`
  file: write it there too.
- **Icons.** `unplugin-icons`, imported as `~icons/<set>/<name>`, with Lucide from `@iconify-json/lucide`. Install only the
  sets that are used, never `@iconify/json`, which holds them all, and read a set's licence before it comes in. The build
  stops at a name that is not there; the type-check does not see it.
- **Style.** Tailwind 4, with `@import "tailwindcss" source("./")` in `src/app.css` and `tw-animate-css`, which the components
  use.
- **Fonts.** The system's own, or one from Fontsource, as `@fontsource-variable/inter`: never from another host.
- **Security.** A page loads nothing from outside and runs the app's own scripts alone, by `csp` in `sveltekit.base.ts`,
  whose one exception is the style attributes. An app that needs another adds it to `csp` in its own `vite.config.ts`, and
  says why there. SvelteKit gives this policy to the pages that it renders, and `src/hooks.server.ts`, below, a closed one to
  each other response of its routes. A prerendered page has it in a `<meta>`, where `frame-ancestors` does nothing: prerender
  none, unless the server in front sends that header. A file that a user sent is handed out under the closed policy, or as a
  download, and never with the type of a script. HTML that comes from a text is made safe on the server, and `{@html}`
  stands in one component.
- **Tests.** Vitest runs a module, or a component as the server renders it, in Node.js (`*.test.ts`, with `render` of
  `svelte/server`), and a component that somebody uses in the browser (`*.svelte.test.ts`). Playwright runs the built app
  (`tests/*.e2e.ts`), closed to the internet, and on each page looks for faults of accessibility with axe and for what the
  policy refused.

## Only when it is needed

- Small helpers for runes, as a debounce or a value kept in the browser: `runed`.
- The logo of a brand, which Lucide does not have: the set `@iconify-json/simple-icons`.
- Charts: LayerChart.
- A table that is sorted or filtered: TanStack Table, drawn with shadcn-svelte's. A long list: TanStack Virtual.
- Text that comes from Markdown: the plugin `@tailwindcss/typography`, with its class `prose`. `.pnpmfile.mjs` puts right
  a vulnerable package that it asks for.
- Environment variables: `src/env.ts`, with a schema of Zod for each. Its message says the rule and never the value, and a
  test holds `.env.example` against it.
- Forms: SvelteKit's actions, with Zod and `{@attach enhance()}`, so that they work without scripts too. Superforms for one
  that has many steps or lists.
- More languages: Paraglide. A catalogue of the components: Storybook.

Superforms, Paraglide and Storybook were not tried with these files yet: do so before the plan that brings one in.

SvelteKit's remote functions stay out while they are experimental.

## What each app writes itself

A `.gitignore` with `node_modules/`, `.svelte-kit/`, `build/`, `coverage/`, `test-results/`, and `.env`, `.env.*` and
`!.env.example`, since a `.env` holds secrets. A `.prettierignore` with `pnpm-lock.yaml`. Of `package.json`, where
`svelte-kit sync` writes the types that a fresh clone lacks:

```json
{
  "type": "module",
  "engines": { "node": ">=26" },
  "imports": { "#lib/*": "./src/lib/*" },
  "prettier": "./prettier.config.js",
  "scripts": {
    "prepare": "svelte-kit sync",
    "check:types": "svelte-kit sync && svelte-check --tsgo --tsconfig ./tsconfig.svelte.json --fail-on-warnings",
    "check:lint": "oxlint -c oxlint.config.ts --type-aware --deny-warnings --report-unused-disable-directives .",
    "check:svelte": "eslint --max-warnings 0 .",
    "check:unused": "knip",
    "check:format": "prettier --check ."
  },
  "devDependencies": {
    "@typescript/native": "npm:typescript@^7.1.2",
    "typescript": "~6.0.3"
  }
}
```

`vite.config.ts`. By `version.name` an open page notices that a new version is out: let it change with each version, and not
with each build, so that two builds of one commit are equal. The example asks git, also at `pnpm install`: a new repository
needs a first commit, and an app that is built where there is no `.git`, as in a container, must read the name from its
environment there in place of this line. The limit of 0 keeps small images out of `data:` addresses, which the policy refuses:

```ts
const commit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();

export default defineConfig({
  build: { assetsInlineLimit: 0 },
  plugins: [
    tailwindcss(),
    icons(iconOptions),
    sveltekit({ adapter: adapter(), compilerOptions, csp, version: { name: commit } }),
  ],
  test: {
    expect: { requireAssertions: true },
    coverage: { provider: "v8", reporter: ["text", "lcov"], include: ["src/**/*.{ts,svelte}"] },
    projects: [
      {
        extends: true,
        test: {
          name: "server",
          environment: "node",
          include: ["src/**/*.test.ts"],
          exclude: ["src/**/*.svelte.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "browser",
          include: ["src/**/*.svelte.test.ts"],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({ launchOptions: { channel: "msedge" } }),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
```

`src/hooks.server.ts`. It lets styles pass for the page that SvelteKit shows when the root layout fails, and by `nosniff` no
file runs as a script that was not sent as one. A route that needs more sends its own policy, and keeps `default-src 'none'`
and `frame-ancestors 'none'` in it:

```ts
const CLOSED = "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; sandbox";

export const handle: Handle = async ({ event, resolve }) => {
  const answer = await resolve(event);
  // A copy, since the headers of an answer that fetch() gave cannot be changed.
  const response = new Response(answer.body, answer);
  response.headers.set("x-content-type-options", "nosniff");
  if (!response.headers.has("content-security-policy")) response.headers.set("content-security-policy", CLOSED);
  return response;
};
```

`playwright.config.ts`, where a test that passes only at its second try is a failure, and the proxy, at which nothing listens,
closes the internet:

```ts
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.e2e.ts",
  retries: 1,
  failOnFlakyTests: true,
  use: {
    baseURL: "http://127.0.0.1:4173",
    channel: "msedge",
    trace: "on-first-retry",
    proxy: { server: "http://127.0.0.1:9", bypass: "127.0.0.1" },
  },
  webServer: { command: "pnpm exec vite preview --host 127.0.0.1 --strictPort", port: 4173 },
});
```

`components.json`, by hand, since `init` of shadcn-svelte waits for answers:

```json
{
  "$schema": "https://shadcn-svelte.com/schema.json",
  "tailwind": { "css": "src/app.css", "baseColor": "neutral" },
  "aliases": {
    "lib": "#lib",
    "components": "#lib/components",
    "ui": "#lib/components/ui",
    "utils": "#lib/components/ui/utils",
    "hooks": "#lib/hooks"
  },
  "typescript": true,
  "registry": "https://shadcn-svelte.com/registry"
}
```

## A component comes in

Before the first one, two things that the command does not write. In `src/app.css`, the colours of the page "Manual
Installation" of shadcn-svelte, under its "Configure styles". And `src/lib/components/ui/utils.ts`, with `clsx` and
`tailwind-merge` installed:

```ts
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

type Without<T, Key extends string> = T extends Partial<Record<Key, unknown>> ? Omit<T, Key> : T;
export type WithoutChild<T> = Without<T, "child">;
export type WithoutChildren<T> = Without<T, "children">;
export type WithoutChildrenOrChild<T> = WithoutChildren<WithoutChild<T>>;
export type WithElementRef<T, U extends HTMLElement = HTMLElement> = T & { ref?: U | null };
```

Then, for each:

1. `pnpm dlx shadcn-svelte@<version> add <component> --yes --no-deps-install`, with a version that is at least seven days old.
2. In `package.json`, take `@lucide/svelte` out, and put right the ranges that the command wrote: it asks for the newest
   version of some packages, which pnpm refuses for seven days, and for an older one of others.
3. Read the new files, and each name that the command added to `package.json`, before anything is installed or run: they come
   from the registry as it is that day, and neither the lockfile nor the seven days hold for them.
4. In the new files, turn `@lucide/svelte/icons/<name>` into `~icons/lucide/<name>`: Oxlint refuses what is left.
5. `pnpm install`, `pnpm exec prettier --write src`, and the checks.

## A copied component is brought up to date

Nothing says that a component was corrected after it was copied: neither `pnpm outdated` nor a scan for vulnerabilities looks
at it. Bits UI, on which it stands, is a package like the others. So at each review of the app's upkeep, and when Bits UI
comes in with a new major version, copy again those that the app uses, in a change of its own:

1. With nothing left to commit, run the command of the step 1 above with `--overwrite` and their names. It writes again those
   that they need, too.
2. Do the steps 2 to 5 above.
3. Read what differs in git: it is what the registry changed since, and what the app had changed in its copy, which the
   command took away. Put back of the second what the app still needs, and run the format and the checks again.
