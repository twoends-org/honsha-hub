// What the tests of the baselines share: a baseline, and how its files are written in a folder.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/** Writes files in a folder, each by its path from there. */
export function write(folder: string, files: Record<string, string>): void {
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, file)), { recursive: true });
    writeFileSync(join(folder, file), text);
  }
}

export const BASELINE = {
  ".gitattributes": "* text=auto eol=lf\n",
  "config/lint.json": '{\n  "rules": {}\n}\n',
  "tsconfig.json": '{\n  "strict": true\n}\n',
};
