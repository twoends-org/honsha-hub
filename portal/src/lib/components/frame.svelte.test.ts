// Tests of the frame as it is used in a browser: the menu of a narrow window, and the change of the theme.

import { createRawSnippet } from "svelte";
import { beforeEach, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import "../../app.css";
import Frame from "./Frame.svelte";

const children = createRawSnippet(() => ({ render: () => "<p>the page</p>" }));
const props = { followed: { projects: [], home: "good" as const }, open: { route: "/" }, children };
const drawer = page.getByRole("dialog", { name: "Menu" });
const button = page.getByRole("button", { name: "Menu" });
const theme = page.getByRole("button", { name: "Change between light and dark" });

beforeEach(async () => {
  document.cookie = "honsha-theme=; Max-Age=0; Path=/";
  document.documentElement.dataset.theme = "";
  await page.viewport(360, 700);
});

test("a narrow window has the menu behind a button, which has the focus again once it is closed", async () => {
  await render(Frame, props);
  await expect.element(drawer).not.toBeInTheDocument();
  await button.click();
  await expect.element(drawer.getByRole("link", { name: "The home" })).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(drawer).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
  // Beside it: the drawer leaves the last pixels of the window free.
  await button.click();
  await expect.element(drawer).toBeVisible();
  await userEvent.click(document.documentElement, { position: { x: 350, y: 300 }, force: true });
  await expect.element(drawer).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

test("the menu closes as a page is chosen, and stays as it is clicked where nothing is", async () => {
  await render(Frame, props);
  await button.click();
  await drawer.getByText("Projects").click();
  await expect.element(drawer).toBeVisible();
  // What the choice leads to is SvelteKit's, which is not here.
  document.addEventListener("click", (event) => event.preventDefault(), { once: true });
  await drawer.getByRole("link", { name: "The home" }).click();
  await expect.element(drawer).not.toBeInTheDocument();
});

test("the menu that is open over the page closes where the window becomes wide, and has it at its side", async () => {
  await render(Frame, props);
  await button.click();
  await expect.element(drawer).toBeVisible();
  await page.viewport(1200, 700);
  await expect.element(drawer).not.toBeInTheDocument();
  await expect.element(page.getByRole("link", { name: "The home" })).toBeVisible();
});

test("the icon turns the theme and keeps the choice, and turns it back to the system's with none kept", async () => {
  await page.viewport(1200, 700);
  await render(Frame, props);
  const root = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  const other = system === "dark" ? "light" : "dark";
  await expect.element(button).not.toBeInTheDocument();
  const before = getComputedStyle(document.body).backgroundColor;
  await theme.click();
  expect([root.dataset.theme, document.cookie]).toEqual([other, `honsha-theme=${other}`]);
  expect(getComputedStyle(document.body).backgroundColor).not.toBe(before);
  await theme.click();
  expect([root.dataset.theme, document.cookie]).toEqual(["", ""]);
  expect(getComputedStyle(document.body).backgroundColor).toBe(before);
});
