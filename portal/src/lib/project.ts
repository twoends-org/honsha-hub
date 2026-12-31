// What the menu names: the projects of the person, and their home.

/** How one stands: something grave to answer, something due, what is not known, or nothing of these. */
export type Standing = "grave" | "due" | "unknown" | "good";

export interface Project {
  name: string;
  standing: Standing;
}

export interface Followed {
  projects: Project[];
  home: Standing;
}
