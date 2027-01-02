// What the menu names: the projects of the person, and their home. And the colour that each project has among the others.

export type Standing = "grave" | "due" | "unknown" | "good";

/** Of a project, or of the home, by its name. */
interface Folder {
  name: string;
  standing: Standing;
}

/** In the order in which a project takes the next one that is free: those beside each other are far apart. `app.css` draws them. */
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
  colour: Colour;
}

export interface Followed {
  projects: Project[];
  home: Folder;
}

const placeOf = (name: string): number =>
  Array.from(name).reduce((sum, sign) => (sum * 31 + (sign.codePointAt(0) ?? 0)) % 360, 7) % COLOURS.length;

/** The order decides who has a colour that two names point to: so a project that is added at the end changes no other's. */
export function withColours(folders: Folder[]): Project[] {
  const free = new Set<Colour>();
  return folders.map((folder) => {
    if (free.size === 0) for (const colour of COLOURS) free.add(colour);
    const place = placeOf(folder.name);
    const colour = [...COLOURS.slice(place), ...COLOURS].find((one) => free.has(one)) ?? COLOURS[0];
    free.delete(colour);
    return { ...folder, colour };
  });
}

/** What the mark of a project shows. */
export const initialOf = (name: string): string => Array.from(name)[0]?.toUpperCase() ?? "";
