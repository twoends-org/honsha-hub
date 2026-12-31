// What the menu names: the projects of the person, and their home.

export type Standing = "grave" | "due" | "unknown" | "good";

/** A project, or the home, by the name of its folder. */
interface Project {
  name: string;
  standing: Standing;
}

export interface Followed {
  projects: Project[];
  home: Project;
}
