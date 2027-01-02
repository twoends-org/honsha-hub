// Projects that nobody has, for the pages to be seen until the real ones come from the portal's server.

import type { Followed } from "#lib/project.ts";

export const INVENTED: Followed = {
  projects: [
    { name: "Atlas", colour: "ochre", standing: "due" },
    { name: "Birch", colour: "moss", standing: "good" },
    { name: "Cinder", colour: "crimson", standing: "grave" },
    { name: "Dune", colour: "umber", standing: "good" },
    { name: "Ember", colour: "azure", standing: "good" },
    { name: "Fjord", colour: "magenta", standing: "good" },
    { name: "Grove", colour: "rust", standing: "unknown" },
  ],
  home: { name: "my-home", standing: "good" },
};
