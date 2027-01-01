// Projects that nobody has, for the pages to be seen until the real ones come from the portal's server.

import { type Followed, withColours } from "#lib/project.ts";

export const INVENTED: Followed = {
  projects: withColours([
    { name: "Atlas", standing: "due" },
    { name: "Birch", standing: "good" },
    { name: "Cinder", standing: "grave" },
    { name: "Dune", standing: "good" },
    { name: "Ember", standing: "good" },
    { name: "Fjord", standing: "good" },
    { name: "Grove", standing: "unknown" },
  ]),
  home: { name: "my-home", standing: "good" },
};
