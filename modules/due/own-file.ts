// A file that names the weak points of the projects, and so is the person's alone.

import { rmSync, writeFileSync } from "node:fs";

/**
 * Where others use the machine too, none of them reads it: a file that is there would keep the rights that it has, so it
 * goes first.
 */
export function writeOwnFile(file: string, text: string): void {
  rmSync(file, { force: true });
  writeFileSync(file, text, { mode: 0o600, flag: "wx" });
}
