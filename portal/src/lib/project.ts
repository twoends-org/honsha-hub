// What the menu names: the projects of the person, and their home. And the colour of a project.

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

/** From the name alone, in degrees. */
export const hueOf = (name: string): number =>
  Array.from(name).reduce((sum, sign) => (sum * 31 + (sign.codePointAt(0) ?? 0)) % 360, 7);
