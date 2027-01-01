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
const button = page.getByRole("button", { name: /^Menu/ });
const folds = page.getByRole("button", { name: "Fold or open the menu" });
const theme = page.getByRole("button", { name: "Change between light and dark" });

beforeEach(async () => {
  for (const name of ["honsha-theme", "honsha-menu"]) document.cookie = `${name}=; Max-Age=0; Path=/`;
  Object.assign(document.documentElement.dataset, { theme: "", menu: "" });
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
    ["Honsha", "Overview", "my-home Something is due", "shop-0", "shop-1"],
  ],
  [[], ["Honsha", "Overview", "my-home Something is due"]],
  [
    ["grave", "due", "unknown", "good"],
    [
      "Honsha",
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
  await expect.element(links).toHaveLength(7);
  // The shapes without their classes, which hold the colours.
  const forms = links
    .elements()
    .slice(3, 7)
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
  await expect.element(links).toHaveLength(5);
  const current = links.elements().filter((link) => link.getAttribute("aria-current") === "page");
  expect(current.map((link) => link.getAttribute("href"))).toEqual(marked);
});

test("a narrow window has the menu in a pill, which has the focus again once it is closed", async () => {
  await render(Frame, props);
  await expect.element(drawer).not.toBeInTheDocument();
  await button.click();
  await expect.element(drawer.getByRole("link", { name: "my-home" })).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(drawer).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
  // Over it: the menu leaves the first pixels of the window free.
  await button.click();
  await expect.element(drawer).toBeVisible();
  await userEvent.click(document.documentElement, { position: { x: 180, y: 10 }, force: true });
  await expect.element(drawer).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

test.for<[{ route: string | null; project?: string }, Standing[], Standing, string]>([
  // What is not in order elsewhere is the menu's to say, and not the pill's.
  [{ route: "/" }, ["grave", "due"], "due", "Menu, Overview"],
  [{ route: "/projects/[name]", project: "shop-0" }, ["good", "grave"], "due", "Menu, shop-0"],
  [{ route: "/projects/[name]", project: "shop-0" }, ["grave", "good"], "good", "Menu, shop-0 Needs attention"],
  [{ route: "/projects/[name]", project: "shop-0" }, ["due", "good"], "good", "Menu, shop-0 Something is due"],
  [{ route: "/projects/[name]", project: "shop-0" }, ["unknown", "good"], "good", "Menu, shop-0 Not known"],
  [{ route: "/home" }, ["grave"], "due", "Menu, my-home Something is due"],
  [{ route: null }, ["grave"], "due", "Menu"],
])(
  "the pill says which page is open and how this one stands, and nothing of the others: %j",
  async ([open, all, standing, name]) => {
    const projects = withColours(all.map((one, at) => ({ name: `shop-${at}`, standing: one })));
    await render(Frame, { ...props, followed: { projects, home: { name: "my-home", standing } }, open });
    await expect.element(button).toHaveAccessibleName(name);
  },
);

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

/** The part of the menu that the box of the chosen entry shows, from its top, or null where there is no box. */
function boxOf(menu: Element): { top: number; bottom: number } | null {
  const ink = menu.querySelector(".ink");
  if (ink === null) return null;
  const [, top, rest] = /^inset\((\d+)px \d+px calc\(100% - (\d+)px\) /.exec(getComputedStyle(ink).clipPath) ?? [];
  return { top: Number(top), bottom: Number(rest) };
}

test.for(["", "folded"])("the box stands on the entry of the open page, whichever this is: menu %j", async (menu) => {
  document.documentElement.dataset.menu = menu;
  await page.viewport(1200, 700);
  const projects = withColours(["shop-0", "shop-1", "shop-2"].map((name) => ({ name, standing: "good" })));
  const followed = { projects, home: { name: "my-home", standing: "due" as const } };
  const { rerender } = await render(Frame, { ...props, followed });
  const nav = page.getByRole("navigation", { name: "Portal" }).element();
  const open = [
    { route: "/" },
    { route: "/home" },
    ...projects.map(({ name }) => ({ route: "/projects/[name]", project: name })),
  ];
  for (const at of open) {
    // oxlint-disable-next-line no-await-in-loop -- one page is open at a time
    await rerender({ ...props, followed, open: at });
    for (const move of document.getAnimations()) move.finish();
    const entry = nav.querySelector("[aria-current]")?.getBoundingClientRect();
    const { top } = nav.getBoundingClientRect();
    expect(entry).toBeDefined();
    expect(boxOf(nav)).toEqual({ top: (entry?.top ?? 0) - top, bottom: (entry?.bottom ?? 0) - top });
  }
  await rerender({ ...props, followed, open: { route: null } });
  expect(boxOf(nav)).toBeNull();
});

const keptOfMenu = (): unknown => [document.documentElement.dataset.menu, document.cookie];

test("the menu folds by its button and by the keyboard, and the choice is kept", async () => {
  await page.viewport(1200, 700);
  await render(Frame, props);
  await folds.click();
  expect(keptOfMenu()).toEqual(["folded", "honsha-menu=folded"]);
  await userEvent.keyboard("{Control>}b{/Control}");
  expect(keptOfMenu()).toEqual(["", ""]);
  // Another key, and the same with one more.
  await userEvent.keyboard("{Control>}{Shift>}b{/Shift}{/Control}b");
  expect(keptOfMenu()).toEqual(["", ""]);
  // Where the menu is not at the side there is nothing to fold.
  await page.viewport(360, 700);
  await userEvent.keyboard("{Control>}b{/Control}");
  expect(keptOfMenu()).toEqual(["", ""]);
});
