// Projects that nobody has, for the pages to be seen until the real ones come from the portal's server.

import type { Followed } from "#lib/project.ts";

export const INVENTED: Followed = {
  projects: [
    { name: "Atlas", standing: "due" },
    { name: "Birch", standing: "good" },
    { name: "Cinder", standing: "grave" },
    { name: "Dune", standing: "good" },
    { name: "Ember", standing: "good" },
    { name: "Fjord", standing: "good" },
    { name: "Grove", standing: "unknown" },
  ],
  home: { name: "my-home", standing: "good" },
};
