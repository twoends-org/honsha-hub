// The tests of the app as it is built, in the Edge of the machine, and in Firefox and in the WebKit of Safari as Playwright
// brings them. The proxy, at which nothing listens, closes the internet to them.

import { availableParallelism } from "node:os";
import { defineConfig } from "@playwright/test";

/** What finds the same in each browser, as axe does, or can be asked of Edge alone, runs there alone: it is most of the time. */
const grepInvert = /@edge/;

/** Firefox asks the system whether there is a mouse, and a machine of the pipeline may have none: 6 is one that hovers. */
const firefoxUserPrefs = { "ui.primaryPointerCapabilities": 6, "ui.allPointerCapabilities": 6 };

export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.e2e.ts",
  fullyParallel: true,
  // Half of the processors, as Playwright does by itself, but no more than six: from there on the browsers slow each other down.
  workers: Math.min(6, Math.max(1, Math.floor(availableParallelism() / 2))),
  retries: 1,
  failOnFlakyTests: true,
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "on-first-retry",
    proxy: { server: "http://127.0.0.1:9", bypass: "127.0.0.1" },
  },
  projects: [
    { name: "edge", use: { channel: "msedge" } },
    { name: "firefox", use: { browserName: "firefox", launchOptions: { firefoxUserPrefs } }, grepInvert },
    { name: "webkit", use: { browserName: "webkit" }, grepInvert },
  ],
  webServer: { command: "pnpm exec vite preview --host 127.0.0.1 --strictPort", port: 4173 },
});
