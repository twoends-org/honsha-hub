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

const named = ({ head, body }: { head: string; body: string }): (string | undefined)[] => [
  /<title>(.*?)<\/title>/.exec(head)?.[1],
  /<h1[^>]*>\s*(.*?)\s*<\/h1>/s.exec(body)?.[1],
];
const askedFor = async (name: string): Promise<unknown> =>
  load({ params: { name }, parent: () => Promise.resolve(data) });

beforeEach(() => {
  open.page = { route: { id: "/" }, params: {}, status: 200, error: null };
});

test("each page has a title and a heading of its own", () => {
  expect(named(render(Overview))).toEqual(["Overview · Honsha", "Overview"]);
  expect(named(render(Home, { props: { data, params: {} } }))).toEqual(["my-home · Honsha", "my-home"]);
  const page = render(Project, {
    props: { data: { ...data, project: first }, params: { name: first.name } },
  });
  expect(named(page)).toEqual([`${first.name} · Honsha`, first.name]);
});

test("what says where a page is names that page alone, and the overview has its title and nothing over it", () => {
  const bodies = [
    render(Overview).body,
    render(Home, { props: { data, params: {} } }).body,
    render(Project, { props: { data: { ...data, project: first }, params: { name: first.name } } }).body,
  ];
  const [overview = ""] = bodies;
  for (const body of bodies) expect(body).not.toMatch(/<a /);
  expect(overview.match(/<svg/g)).toHaveLength(1);
});

test("a page stands in the frame, whose menu marks it, and has the icon of the app", async () => {
  expect(loadLayout()).toEqual(data);
  open.page.route.id = "/projects/[name]";
  open.page.params = { name: first.name };
  const children = createRawSnippet(() => ({ render: () => "<p>the page</p>" }));
  const { head, body } = render(Layout, { props: { data, params: {}, children } });
  expect(head).toMatch(/<link rel="icon" type="image\/svg\+xml" href="[^"]*favicon\.svg"/);
  expect(body).toMatch(/<main[^>]*>.*the page.*<\/main>/s);
  expect(body.match(new RegExp(`href="[^"]*projects/${first.name}"[^>]*aria-current="page"`, "g"))).toHaveLength(1);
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
  expect(named(missing)).toEqual(["There is no such page · Honsha", "There is no such page"]);
  expect(missing.body).toContain("Not Found");
  // The number is for the eye: the heading says it in words.
  expect(missing.body).toMatch(/<p [^>]*aria-hidden="true"[^>]*>404<\/p>/);
  expect(missing.body).toContain("<canvas");
  open.page.status = 500;
  const failed = render(Failed);
  expect(named(failed)).toEqual(["This page cannot be shown · Honsha", "This page cannot be shown"]);
  expect(failed.body).not.toContain("<canvas");
});
