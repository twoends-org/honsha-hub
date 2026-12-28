// A part of the paths that a home keeps, each with a link in its place: `links-testing.ts` says which. The files
// `links-<number>.test.ts` are the same.

import { test } from "node:test";
import { noCommandLooksThrough } from "./links-testing.ts";

test(
  "no command looks through a link in the home, nor says whether it leads to what stood there or to nothing",
  // Windows lets only some users make a link to a file.
  { skip: process.platform === "win32" },
  (context) => noCommandLooksThrough(import.meta.filename, context),
);
