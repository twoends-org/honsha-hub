// Tests of the pages as the server writes them: what each is named, and which there is none of.

import { createRawSnippet } from "svelte";
import { render } from "svelte/server";
import { beforeEach, expect, test, vi } from "vitest";
import { INVENTED } from "#lib/server/invented.ts";
import Failed from "./+error.svelte";
import Layout from "./+layout.svelte";
import { load as loadLayout } from "./+layout.server.ts";
import Overview from "./+page.svelte";
import Home from "./home/+page.svelte";
import Project from "./projects/[name]/+page.svelte";
import { load } from "./projects/[name]/+page.ts";

interface Open {
  route: { id: string };
  params: Record<string, string>;
  status: number;
  error: { message: string } | null;
}
const open = vi.hoisted((): { page: Open } => ({
  page: { route: { id: "/" }, params: {}, status: 200, error: null },
}));
vi.mock("$app/state", () => open);

const data = { followed: INVENTED };
const [first] = INVENTED.projects;
if (first === undefined) throw new Error("no project is invented");

const headingOf = ({ body }: { body: string }): string | undefined => /<h1[^>]*>(.*?)<\/h1>/s.exec(body)?.[1];
/** The frame as the page of this address stands in it: what it is named, and what stands in its panel. */
function framed(id: string, name?: string): { head: string; body: string; title: string | undefined; panel: string } {
  open.page.route.id = id;
  open.page.params = name === undefined ? {} : { name };
  const children = createRawSnippet(() => ({ render: () => "<p>the page</p>" }));
  const { head, body } = render(Layout, { props: { data, params: {}, children } });
  const title = /<title>(.*?)<\/title>/.exec(head)?.[1];
  return { head, body, title, panel: /<main[^>]*>.*<\/main>/s.exec(body)?.[0] ?? "" };
}
const askedFor = async (name: string): Promise<unknown> =>
  load({ params: { name }, parent: () => Promise.resolve(data) });

beforeEach(() => {
  open.page = { route: { id: "/" }, params: {}, status: 200, error: null };
});

test("each page has a heading of its own", () => {
  expect(headingOf(render(Overview))).toBe("Overview");
  expect(headingOf(render(Home, { props: { data, params: {} } }))).toBe("my-home");
  const page = render(Project, { props: { data: { ...data, project: first }, params: { name: first.name } } });
  expect(headingOf(page)).toBe(first.name);
});

test.for([
  { id: "/", named: "Overview" },
  { id: "/home", named: "my-home" },
  { id: "/projects/[name]", name: first.name, named: first.name },
  { id: "/projects/[name]", name: "another", named: "Error 404" },
])("the frame says by itself where a page is, in the tab and over the page, and links nowhere: $named", (one) => {
  const { title, panel } = framed(one.id, one.name);
  expect(title).toBe(`${one.named} · Honsha`);
  expect(panel).toMatch(new RegExp(`aria-hidden="true".*${one.named}</span>.*the page`, "s"));
  expect(panel).not.toMatch(/<a /);
});

test("the menu of the frame marks the page, and the app has its icon and asks at once for the Latin letters alone", () => {
  expect(loadLayout()).toEqual(data);
  const { head, body } = framed("/projects/[name]", first.name);
  expect(head).toMatch(/<link rel="icon" type="image\/svg\+xml" href="[^"]*favicon\.svg"/);
  expect(head.match(/<link rel="preload"[^>]*>/g)).toEqual([expect.stringContaining("inter-latin-opsz-normal")]);
  // In the menu, and once more in the box of the chosen entry, which is for the eye alone.
  const marks = new RegExp(`href="[^"]*projects/${first.name}"[^>]*aria-current="page"`, "g");
  expect(body.match(marks)).toHaveLength(2);
  expect(body.slice(0, body.indexOf(" inert")).match(marks)).toHaveLength(1);
});

test("a project that is followed has a page, and another name has none", async () => {
  expect(await askedFor(first.name)).toEqual({ project: first });
  await expect(askedFor("another")).rejects.toMatchObject({
    status: 404,
    body: { message: "You follow no project named another." },
  });
});

test("a page that is not there is told from one that failed, each with why", () => {
  open.page.status = 404;
  open.page.error = { message: "Not Found" };
  const missing = render(Failed);
  expect(headingOf(missing)).toBe("There is no such page");
  expect(missing.body).toContain("Not Found");
  // The number is for the eye: the heading says it in words.
  expect(missing.body).toMatch(/<p [^>]*aria-hidden="true"[^>]*>404<\/p>/);
  expect(missing.body).toContain("<canvas");
  open.page.status = 500;
  const failed = render(Failed);
  expect(headingOf(failed)).toBe("This page cannot be shown");
  expect(failed.body).not.toContain("<canvas");
});
