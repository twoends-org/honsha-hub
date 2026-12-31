// The built app in a browser: its page opens and starts, asks nobody but its own server, and has no fault that axe finds.

import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("the empty portal starts, with nothing refused by its policy, asked of another address or hard to reach", async ({
  baseURL,
  page,
}) => {
  const troubles: string[] = [];
  const asked = new Set<string>();
  page.on("console", (said) => {
    // The browser asks for it by itself: the portal has no icon yet.
    const isIcon = said.location().url === `${baseURL}/favicon.ico`;
    if (["error", "warning"].includes(said.type()) && !isIcon) troubles.push(said.text());
  });
  page.on("pageerror", (error) => troubles.push(error.message));
  page.on("request", (request) => asked.add(new URL(request.url()).origin));

  const answer = await page.goto("/");
  // SvelteKit adds it once the script of the page has started.
  await expect(page.locator("#svelte-announcer")).toBeAttached();
  await expect(page).toHaveTitle("Honsha");
  await expect(page.locator("main")).toHaveText("Honsha");

  const policy = answer?.headers()["content-security-policy"] ?? "";
  expect(policy).toMatch(/^default-src 'none'; /);
  expect(policy).toMatch(/script-src 'self' 'nonce-[^']+'; /);
  expect(policy).toContain("frame-ancestors 'none'");
  expect([...asked]).toEqual([baseURL]);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  expect(troubles).toEqual([]);
});

test("the browser refuses a script and an image that are not the portal's own", async ({ page }) => {
  await page.goto("/");
  // It comes back once both were refused: where one is not, the test ends by its own limit.
  const refused = await page.evaluate(async () => {
    const found: string[] = [];
    const both = new Promise<void>((resolve) => {
      document.addEventListener("securitypolicyviolation", ({ effectiveDirective }) => {
        if (found.push(effectiveDirective) === 2) resolve();
      });
    });
    const script = document.createElement("script");
    script.textContent = "document.title = 'taken'";
    const image = document.createElement("img");
    image.src = "http://127.0.0.1:9/a.png";
    document.body.append(script, image);
    await both;
    return found.toSorted();
  });
  expect(refused).toEqual(["img-src", "script-src-elem"]);
  await expect(page).toHaveTitle("Honsha");
});
