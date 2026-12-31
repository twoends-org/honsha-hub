// The tests in the browser, on the app as it is built. The proxy, at which nothing listens, closes the internet to it.

import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.e2e.ts",
  fullyParallel: true,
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
