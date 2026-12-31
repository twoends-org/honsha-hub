// Tests of the frame and its menu as the server writes them.

import { createRawSnippet } from "svelte";
import { render } from "svelte/server";
import { expect, test } from "vitest";
import type { Standing } from "#lib/project.ts";
import Frame from "./Frame.svelte";

const children = createRawSnippet(() => ({ render: () => "<p>the page</p>" }));

function written(open: { route: string | null; project?: string }, standings: Standing[] = ["good"]): string {
  const projects = standings.map((standing, at) => ({ name: `shop-${at}`, standing }));
  return render(Frame, { props: { followed: { projects, home: "good" }, open, children } }).body;
}
/** The words of each link of the menu, those for a screen reader too. */
const entries = (body: string): string[] =>
  [...body.matchAll(/<a [^>]*href="(?!#)[^>]*>(.*?)<\/a>/gs)].map(([, held = ""]) =>
    held
      .replaceAll(/<!--.*?-->|<svg.*?<\/svg>|<span[^>]*aria-hidden="true".*?<\/span>(?:<!--.*?-->)*\s*<\/span>/gs, "")
      .replaceAll(/<[^>]*>/g, " ")
      .replaceAll(/\s+/g, " ")
      .trim(),
  );
const marked = (body: string): string[] =>
  [...body.matchAll(/<a [^>]*href="([^"]*)"[^>]*aria-current="page"/g)].map(([, href = ""]) => href);

test("the menu names the overview, each project and the home, and nothing else", () => {
  expect(entries(written({ route: "/" }, ["good", "good"]))).toEqual(["Overview", "shop-0", "shop-1", "The home"]);
  expect(entries(written({ route: "/" }, []))).toEqual(["Overview", "The home"]);
});

test("a project that is not in order has a sign of its own form, with its words", () => {
  const body = written({ route: "/" }, ["grave", "due", "unknown", "good"]);
  expect(entries(body)).toEqual([
    "Overview",
    "shop-0 Needs attention",
    "shop-1 Needs attention",
    "shop-2 Not known",
    "shop-3",
    "The home",
  ]);
  const signs = [...body.matchAll(/<svg class="size-3 .*?<\/svg>/gs)].map(([sign]) =>
    [...sign.matchAll(/ (?:d|r|stroke-dasharray)="[^"]*"/g)].join(""),
  );
  expect(new Set(signs).size).toBe(3);
});

test("the entry of the open page is marked, and no other", () => {
  const two: Standing[] = ["good", "good"];
  expect(marked(written({ route: "/" }, two))).toHaveLength(1);
  expect(marked(written({ route: "/projects/[name]", project: "shop-1" }, two))).toEqual([
    expect.stringMatching(/projects\/shop-1$/),
  ]);
  expect(marked(written({ route: "/home" }, two))).toEqual([expect.stringMatching(/home$/)]);
  expect(marked(written({ route: "/projects/[name]", project: "another" }, two))).toEqual([]);
  expect(marked(written({ route: null }, two))).toEqual([]);
});
