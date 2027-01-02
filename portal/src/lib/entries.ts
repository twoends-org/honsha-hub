// What the menu leads to, and the sign of each that is not in order. The pill of a phone names the one that is open.

import type { Component } from "svelte";
import type { SvelteHTMLElements } from "svelte/elements";
import type { PathnameWithSearchOrHash } from "$app/types";
import Box from "~icons/lucide/box";
import CircleQuestionMark from "~icons/lucide/circle-question-mark";
import Clock from "~icons/lucide/clock";
import FolderGit from "~icons/lucide/folder-git-2";
import Triangle from "~icons/lucide/triangle-exclamation-point";
import type { Followed, Project, Standing } from "./project.ts";

type Icon = Component<SvelteHTMLElements["svg"]>;

export interface Entry {
  to: PathnameWithSearchOrHash;
  label: string;
  standing: Standing;
  icon: Icon | Project;
}

/** A folder may have signs in its name that an address has for itself. */
const pathOfProject = (name: string): `projects/${string}` => `projects/${encodeURIComponent(name)}`;

/** What is no project's stands above them. */
export function entriesOf({ home, projects }: Followed): { own: Entry[]; projects: Entry[] } {
  return {
    own: [
      { to: "", label: "Overview", standing: "good", icon: Box },
      { to: "home", label: home.name, standing: home.standing, icon: FolderGit },
    ],
    projects: projects.map((project) => ({
      to: pathOfProject(project.name),
      label: project.name,
      standing: project.standing,
      icon: project,
    })),
  };
}

export interface OpenPage {
  route: string | null;
  project?: string | undefined;
}

/** As an entry leads to it, where one does. */
export const pathOf = ({ route, project }: OpenPage): string | undefined =>
  route === "/projects/[name]" && project !== undefined ? pathOfProject(project) : route?.slice(1);

export function entryOf(followed: Followed, open: OpenPage): Entry | undefined {
  const { own, projects } = entriesOf(followed);
  const path = pathOf(open);
  return [...own, ...projects].find(({ to }) => to === path);
}

/** In order a project has none. */
export const SIGNS = {
  grave: { Icon: Triangle, words: "Needs attention", colour: "text-grave" },
  due: { Icon: Clock, words: "Something is due", colour: "text-due" },
  unknown: { Icon: CircleQuestionMark, words: "Not known", colour: "text-unknown" },
};
