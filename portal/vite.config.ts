// How the app is built and tested. What each app of SvelteKit has alike comes from `sveltekit.base.ts`.

import { execFileSync } from "node:child_process";
import adapter from "@sveltejs/adapter-node";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { playwright } from "@vitest/browser-playwright";
import icons from "unplugin-icons/vite";
import { defineConfig } from "vitest/config";
import { compilerOptions, csp, iconOptions } from "./sveltekit.base.ts";

const commit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8", windowsHide: true }).trim();

export default defineConfig({
  build: { assetsInlineLimit: 0 },
  plugins: [
    tailwindcss(),
    icons(iconOptions),
    sveltekit({ adapter: adapter(), compilerOptions, csp, version: { name: commit } }),
  ],
  test: {
    expect: { requireAssertions: true },
    coverage: {
      provider: "v8",
      // `dev/coverage.ts`, at the root, adds it to the report of the root's tests: its paths are from there.
      reporter: ["text", ["lcovonly", { projectRoot: ".." }]],
      include: ["src/**/*.{ts,svelte}"],
    },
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
