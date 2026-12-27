// What holds together the profile and the pipeline that a commit passes before `main` moves to it: `honsha publish` waits
// on a branch `publish/…` for the checks that the profile names, by the names that the host gives to the pipeline's jobs.

import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { objectIn, textOf } from "../base/files.ts";
import { PLUGIN_ROOT } from "../base/paths.ts";

const read = (path: string): string => textOf(join(PLUGIN_ROOT, path));

test("a publication waits for a job of the pipeline, which runs on the branch that the commit waits on", () => {
  const pipeline = read(".github/workflows/check.yml");
  assert.match(pipeline, /^on:\n {2}push:\n {4}branches: \[main, "publish\/\*\*"\]\n\n/m);
  const [, jobs = ""] = pipeline.split(/^jobs:\n/m);
  // A job with a name of its own is a check of that name, and not of its key's.
  assert.doesNotMatch(jobs, /^ {4}name:/m);
  const names = new Set<unknown>([...jobs.matchAll(/^ {2}([\w-]+):$/gm)].map(([, name]) => name));
  // Not all of them: a job that is to go leaves the profile first, and the pipeline once that is published.
  const { publishChecks } = objectIn(read("honsha.json"), "honsha.json");
  assert.ok(Array.isArray(publishChecks) && publishChecks.length > 0);
  for (const check of publishChecks) assert.ok(names.has(check), String(check));
});
