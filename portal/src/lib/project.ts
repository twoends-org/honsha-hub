// What the menu names: the projects of the person, and their home.

export type Standing = "grave" | "due" | "unknown" | "good";

/** Of a project, or of the home, by its name. */
interface Folder {
  name: string;
  standing: Standing;
}

/** Apart from each other, as `app.css` draws them. */
export const COLOURS = [
  "azure",
  "rust",
  "emerald",
  "violet",
  "ochre",
  "crimson",
  "teal",
  "umber",
  "indigo",
  "moss",
  "magenta",
  "slate",
] as const;
export type Colour = (typeof COLOURS)[number];

export interface Project extends Folder {
  /** The project's own, which stays as others come and go. */
  colour: Colour;
}

export interface Followed {
  projects: Project[];
  home: Folder;
}

/** What the mark of a project shows. */
export const initialOf = (name: string): string => Array.from(name)[0]?.toUpperCase() ?? "";
