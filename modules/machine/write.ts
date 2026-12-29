// How `machine apply` puts a text in the place of a file of the machine: whole at every moment, with the file before it
// kept beside it, and with no file of its own left where the system stops it.

import { randomUUID } from "node:crypto";
import { closeSync, lstatSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { anythingAt } from "../../base/files.ts";
import { printable, wordsOf } from "../../base/printing.ts";

/** Only the person reads the new file, from before it holds anything: a file of Claude Code's may hold a key. */
function make(path: string, text: Buffer, made: string[]): void {
  const file = openSync(path, "wx", 0o600);
  made.push(path);
  try {
    writeFileSync(file, text);
  } finally {
    closeSync(file);
  }
}

/** Under the first name that nothing has: the first copy holds the machine's own file. */
function keep(path: string, made: string[]): string {
  const held = readFileSync(path);
  for (let number = 1; ; number += 1) {
    const copy = `${path}.hub${number === 1 ? "" : `.${number}`}.bak`;
    // A link is looked for first, since not every system stops `wx` at one. What takes the name after that `wx` finds.
    if (anythingAt(copy)) continue;
    try {
      make(copy, held, made);
      return copy;
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
    }
  }
}

/** The file that was to be replaced still stands, so its copy goes too. Gives the error to end with. */
function undo(made: string[], stopped: unknown): unknown {
  const left = made.flatMap((path) => {
    try {
      rmSync(path, { force: true });
      return [];
    } catch (error) {
      return [`${printable(path)} is left there, and can be deleted: ${wordsOf(error)}`];
    }
  });
  return left.length === 0 ? stopped : new Error([wordsOf(stopped), ...left].join(". "), { cause: stopped });
}

/** Whether what is at a path is read-only on Windows, which then lets nothing take its place. Linux and macOS do. */
export const isReadOnlyOnWindows = (path: string): boolean =>
  process.platform === "win32" && ((lstatSync(path, { throwIfNoEntry: false })?.mode ?? 0o200) & 0o200) === 0;

/** Gives the path of the copy of the file that was there, where `isThere` says that one was. */
export function putInPlace(path: string, text: Buffer, isThere: boolean): string | undefined {
  mkdirSync(dirname(path), { recursive: true });
  const made: string[] = [];
  try {
    const copy = isThere ? keep(path, made) : undefined;
    // A session that reads the file meanwhile finds the old one or the new one, never a part of either.
    const whole = `${path}.hub.${randomUUID()}.tmp`;
    make(whole, text, made);
    renameSync(whole, path);
    return copy;
  } catch (error) {
    throw undo(made, error);
  }
}
