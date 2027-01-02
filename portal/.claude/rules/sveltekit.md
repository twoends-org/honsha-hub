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
- **Linters.** Oxlint reads the scripts, with its rules on types, and ESLint the templates: a rule on scripts goes in Oxlint's
  file. ESLint refuses a `<style>` in a component and, by `eslint-plugin-better-tailwindcss`, a class of Tailwind that can be
  written in a simpler way, has another name now or is undone by one beside it. It reads the classes in the template of a
  component, and in its script those that are given to a function as `cn` or `clsx`, or that a variable called `classes`,
  `className` or `styles` holds as plain text, and not in an object. It reads none of an `@apply`, and none of a file that is
  no component, and says nothing of a class that it does not know. knip finds what nothing uses. Prettier writes the format,
  with its plugins for Svelte and for the order of Tailwind's classes.
- **Components.** The app's own, in `src/lib/components/`. What behaves in some way is one from its first use, with its tests,
  the keyboard and what a screen reader is told among them. What is a structure alone is a snippet in the file that uses it,
  until a second place needs it, and what is a look alone is a style. A package comes in for a behaviour that is hard to get
  right, as a list to search in, and Bits UI, which brings no look, is the first to weigh.
- **Code from elsewhere.** Ideas come from any library or site. Code that is copied, from a collection of components, a page
  or an example, comes in only where its licence allows it, with its source named beside it. A command that copies it runs by
  `pnpm dlx <name>@<version>`, in the app's folder, and never by `npx`: there pnpm refuses what is younger than seven days,
  the packages that the command itself needs among it. Read what came, and the name of each package that it asks for, before
  anything else is installed or run: neither the lockfile nor the seven days hold for the code that was copied, and nothing
  says later that it was corrected where it came from.
- **Addresses.** One rule of ESLint asks for `resolve()` of `$app/paths` around an address of the app, in `<a>` and in
  `goto()`, `pushState()` and `replaceState()`, in the files `.svelte` and `.svelte.ts`. It looks neither at the `href` of a
  component nor at a plain `.ts` file: write it there too.
- **Icons.** `unplugin-icons`, imported as `~icons/<set>/<name>`, with Lucide from `@iconify-json/lucide`. Install only the
  sets that are used, never `@iconify/json`, which holds them all, and read a set's licence before it comes in. The build
  stops at a name that is not there; the type-check does not see it.
- **Style.** Tailwind 4, with `@import "tailwindcss" source("./")` in `src/app.css`. A look is written with its classes, where
  it is used, and with its values: where none is the one that is wanted, the nearest is taken, and a value of the app's own
  has a name in the theme only where it is strictly needed. A `style:` holds only what is worked out from data, since Tailwind
  reads the classes before there is any. What no class can be given to, as the page itself, stands in `src/app.css`, with
  `@apply` wherever Tailwind has a class for it.
- **A look with a name.** One that comes back with the same meaning is written once, in `src/app.css`: a colour in the theme,
  more than that in an `@utility`, as `link` for a link in a text. What decides is whether a change of the one has to change
  the other too.
- **Sizes.** Those of Tailwind grow with the letters that somebody set in the browser. What has to fit one of them is counted
  in `rem` or in `--spacing`, or measured, and never in pixels. What fits none, as a line or a shadow, may be in pixels: by a
  class of Tailwind that is, as `border-2` or `h-px`, or in `src/app.css`, since ESLint refuses `h-[2px]` for `h-0.5`, which
  grows. A test of Playwright opens the app with letters of 9 and of 24 pixels, by the `font-size` of `<html>`. It shows
  nothing of the breakpoints: these go by the browser's own setting, and with larger letters begin at a wider window.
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
- Something that moves. It changes only where a thing is, how large, how clear or how it is cut, and with nobody touching it
  the page asks for no frame. Where less movement is asked for, one rule in `src/app.css` takes away each transition and each
  animation that is written in styles, on `*`, `::before` and `::after`. It reaches nothing that a script begins, as a
  `transition:` of Svelte, a `Spring` or a view transition: that asks `prefersReducedMotion` of `svelte/motion` itself.
- An app that is used from an iPhone or in Firefox: the tests of Playwright in these browsers too, by the `projects` below.
- A table that is sorted or filtered: TanStack Table, drawn by the app's own component. A long list: TanStack Virtual.
- Text that comes from Markdown: the plugin `@tailwindcss/typography`, with its class `prose`. `.pnpmfile.mjs` puts right
  a vulnerable package that it asks for.
- Environment variables: `src/env.ts`, with a schema of Zod for each. Its message says the rule and never the value, and a
  test holds `.env.example` against it.
- Forms: SvelteKit's actions, with Zod and `{@attach enhance()}`, so that they work without scripts too. Superforms for one
  that has many steps or lists.
- More languages: Paraglide. A catalogue of the components: Storybook.

Bits UI by itself, TanStack Table, Superforms, Paraglide and Storybook were not tried with these files yet: do so before the
plan that brings one in.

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

With Firefox and WebKit, which is close to Safari and is not the same, `channel` goes from `use` to the first of these. A test
that finds the same in each browser, as one of axe, has `@edge` in its name and runs there alone. Firefox asks the system
whether there is a mouse, and a machine of a pipeline may have none: 6 is one that hovers. `playwright install firefox webkit`
brings the two, with `--with-deps` in a pipeline. There that job has no secret and no right to write, keeps no credentials of
the checkout, shares no cache with a job that has any of these, and hands no file on to the one that publishes the app. Each
browser takes about as long as Edge does:

```ts
const grepInvert = /@edge/;
const firefoxUserPrefs = { "ui.primaryPointerCapabilities": 6, "ui.allPointerCapabilities": 6 };

projects: [
  { name: "edge", use: { channel: "msedge" } },
  { name: "firefox", use: { browserName: "firefox", launchOptions: { firefoxUserPrefs } }, grepInvert },
  { name: "webkit", use: { browserName: "webkit" }, grepInvert },
],
```
