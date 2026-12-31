// What the menu names: the projects of the person, and their home.

export type Standing = "grave" | "due" | "unknown" | "good";

interface Project {
  name: string;
  standing: Standing;
}

export interface Followed {
  projects: Project[];
  home: Standing;
}
