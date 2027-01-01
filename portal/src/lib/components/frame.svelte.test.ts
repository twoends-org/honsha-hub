// Tests of the frame in a browser: what its menu names and marks, the menu of a narrow window, and the change of the theme.

import { createRawSnippet } from "svelte";
import { beforeEach, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import "../../app.css";
import { type Standing, withColours } from "#lib/project.ts";
import Frame from "./Frame.svelte";

const children = createRawSnippet(() => ({ render: () => "<p>the page</p>" }));
const props = {
  followed: { projects: [], home: { name: "my-home", standing: "good" as const } },
  open: { route: "/" },
  children,
};
const drawer = page.getByRole("dialog", { name: "Menu" });
const button = page.getByRole("button", { name: "Menu" });
const theme = page.getByRole("button", { name: "Change between light and dark" });

beforeEach(async () => {
  document.cookie = "honsha-theme=; Max-Age=0; Path=/";
  document.documentElement.dataset.theme = "";
  await page.viewport(360, 700);
});

/** The links of the menu, on a window that has it at its side. */
async function linksOf(standings: Standing[], open: { route: string | null; project?: string } = { route: "/" }) {
  await page.viewport(1200, 700);
  const projects = withColours(standings.map((standing, at) => ({ name: `shop-${at}`, standing })));
  await render(Frame, { ...props, followed: { projects, home: { name: "my-home", standing: "due" } }, open });
  return page.getByRole("navigation", { name: "Portal" }).getByRole("link");
}

test.for<[Standing[], string[]]>([
  [
    ["good", "good"],
    ["Overview", "my-home Something is due", "shop-0", "shop-1"],
  ],
  [[], ["Overview", "my-home Something is due"]],
  [
    ["grave", "due", "unknown", "good"],
    [
      "Overview",
      "my-home Something is due",
      "shop-0 Needs attention",
      "shop-1 Something is due",
      "shop-2 Not known",
      "shop-3",
    ],
  ],
])(
  "the menu names the overview, the home, each project and how it stands, and nothing else: %j",
  async ([standings, names]) => {
    const links = await linksOf(standings);
    await expect.element(links).toHaveLength(names.length);
    await Promise.all(names.map((name, at) => expect.element(links.nth(at)).toHaveAccessibleName(name)));
  },
);

test("a project that is not in order has a sign of its own form", async () => {
  const links = await linksOf(["grave", "due", "unknown", "good"]);
  await expect.element(links).toHaveLength(6);
  // The shapes without their classes, which hold the colours.
  const forms = links
    .elements()
    .slice(2, 6)
    .map((link) =>
      [...link.querySelectorAll("svg *")]
        .map((shape) => ["d", "r", "stroke-dasharray"].map((name) => shape.getAttribute(name)).join())
        .join(" "),
    );
  expect(forms[3]).toBe("");
  expect(new Set(forms).size).toBe(4);
});

test.for<[{ route: string | null; project?: string }, string[]]>([
  [{ route: "/" }, ["/"]],
  [{ route: "/projects/[name]", project: "shop-1" }, ["/projects/shop-1"]],
  [{ route: "/home" }, ["/home"]],
  [{ route: "/projects/[name]", project: "another" }, []],
  [{ route: null }, []],
])("the entry that leads to the open page is marked, and no other: %j", async ([open, marked]) => {
  const links = await linksOf(["good", "good"], open);
  await expect.element(links).toHaveLength(4);
  const current = links.elements().filter((link) => link.getAttribute("aria-current") === "page");
  expect(current.map((link) => link.getAttribute("href"))).toEqual(marked);
});

test("a narrow window has the menu behind a button, which has the focus again once it is closed", async () => {
  await render(Frame, props);
  await expect.element(drawer).not.toBeInTheDocument();
  await button.click();
  await expect.element(drawer.getByRole("link", { name: "my-home" })).toBeVisible();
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
  await drawer.getByRole("link", { name: "my-home" }).click();
  await expect.element(drawer).not.toBeInTheDocument();
});

test("the menu that is open over the page closes where the window becomes wide, and has it at its side", async () => {
  await render(Frame, props);
  await button.click();
  await expect.element(drawer).toBeVisible();
  await page.viewport(1200, 700);
  await expect.element(drawer).not.toBeInTheDocument();
  await expect.element(page.getByRole("link", { name: "my-home" })).toBeVisible();
});

test("the icon turns the theme and keeps the choice, and turns it back to the system's with none kept", async () => {
  await page.viewport(1200, 700);
  await render(Frame, props);
  const root = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  const other = system === "dark" ? "light" : "dark";
  await expect.element(button).not.toBeInTheDocument();
  const before = getComputedStyle(document.body).backgroundColor;
  const kept = (): unknown => [root.dataset.theme, document.cookie];
  await theme.click();
  await expect.poll(kept).toEqual([other, `honsha-theme=${other}`]);
  expect(getComputedStyle(document.body).backgroundColor).not.toBe(before);
  await theme.click();
  await expect.poll(kept).toEqual(["", ""]);
  expect(getComputedStyle(document.body).backgroundColor).toBe(before);
});
