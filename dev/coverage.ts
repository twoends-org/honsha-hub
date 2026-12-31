// Adds the coverage of the app in `portal/` to that of the root's tests, in the one report that `honsha.json` names. It
// runs after both, as the last command of `verify`.
// Usage: `node dev/coverage.ts`

import { appendFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { textOf } from "../base/files.ts";
import { PLUGIN_ROOT } from "../base/paths.ts";

const REPORT = join("coverage", "lcov.info");
const OF_THE_APP = join("portal", "coverage", "lcov.info");

export function joinReports(root: string): void {
  const report = join(root, REPORT);
  if (!existsSync(report)) throw new Error(`${report} is not there: \`node dev/tests.ts\` writes it`);
  const ofTheApp = join(root, OF_THE_APP);
  if (!existsSync(ofTheApp)) throw new Error(`${ofTheApp} is not there: \`pnpm --dir portal test\` writes it`);
  // On Windows it writes the paths in the system's own way.
  const app = textOf(ofTheApp).replace(/^SF:.*$/gm, (line) => line.replaceAll("\\", "/"));
  const files = [...app.matchAll(/^SF:(.*)$/gm)].map(([, file = ""]) => file);
  if (files.length === 0) throw new Error(`${ofTheApp} names no file`);
  const other = files.find((file) => !file.startsWith("portal/src/"));
  if (other !== undefined)
    throw new Error(`${ofTheApp} is to name files of portal/src/ alone, from the root, and it names ${other}`);
  appendFileSync(report, app);
}

if (import.meta.main) joinReports(PLUGIN_ROOT);
