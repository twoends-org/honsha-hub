// What the plugin asks of files: those that it holds against a folder outside it, as the baselines against a project's,
// and its own in JSON, which a hand may have written.

import { existsSync, lstatSync, readdirSync, readFileSync, statSync, type Stats } from "node:fs";
import { join, relative } from "node:path";
import { slashes } from "./printing.ts";

/** The files under a folder: every file, by its path from there with forward slashes, in order. */
export function filesOf(folder: string): string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((each) => each.isFile())
    .map((each) => slashes(relative(folder, join(each.parentPath, each.name))))
    .toSorted();
}

/** What a file held, as text, with the line ends of every system made one: git may write either, as a machine is set. */
export const textIn = (held: Buffer): string => held.toString("utf8").replaceAll("\r\n", "\n");

/** A file's text, with its line ends made one. */
export const textOf = (path: string): string => textIn(readFileSync(path));

/**
 * What a path holds, or nothing where nothing is there: a path that runs through a file holds nothing either, which
 * Linux says with ENOTDIR and Windows with ENOENT. What cannot be read for another reason stops the command with it.
 */
export function statOf(path: string): Stats | undefined {
  return thereOf(() => statSync(path));
}

function thereOf(asked: () => Stats): Stats | undefined {
  try {
    return asked();
  } catch (error) {
    if (error instanceof Error && "code" in error && (error.code === "ENOENT" || error.code === "ENOTDIR")) {
      return undefined;
    }
    throw error;
  }
}

/**
 * What the file of a project is, at a path from its folder with forward slashes, or nothing where no plain file is there.
 * A path that runs through a symbolic link holds none: whoever writes in the project may have it lead out of the folder.
 */
export function plainFileIn(folder: string, path: string): Stats | undefined {
  let at = folder;
  let found: Stats | undefined;
  for (const part of path.split("/")) {
    at = join(at, part);
    const here = at;
    found = thereOf(() => lstatSync(here));
    if (found === undefined || found.isSymbolicLink()) return undefined;
  }
  return found?.isFile() === true ? found : undefined;
}

/** Whether a path is a symbolic link, wherever it leads, or a junction of Windows. */
export const isLink = (path: string): boolean => thereOf(() => lstatSync(path))?.isSymbolicLink() === true;

/** Whether anything is at a path, a symbolic link that leads nowhere included. */
export const anythingAt = (path: string): boolean => thereOf(() => lstatSync(path)) !== undefined;

export function isFolder(path: string): boolean {
  return existsSync(path) && statSync(path).isDirectory();
}

/** What a hand wrote as an object, or an empty one for what is none. */
export function objectOf(held: unknown): Record<string, unknown> {
  return typeof held === "object" && held !== null && !Array.isArray(held) ? (held as Record<string, unknown>) : {};
}

/** The object that a file's text holds as JSON, or the error that names the file and says what is wrong in it: it may quote a part. */
export function objectIn(text: string, name: string): Record<string, unknown> {
  try {
    // Some editors open a file with a mark of its encoding, which is no part of what the file says.
    return objectOf(JSON.parse(text.replace(/^\uFEFF/, "")));
  } catch (error) {
    throw new Error(`${name} is not JSON: ${(error as Error).message}`, { cause: error });
  }
}

/** Refuses a key that the plugin does not know: a command that rewrote the file would drop it without a word. */
export function onlyKeys(held: Record<string, unknown>, known: string[], where: string): void {
  const unknown = Object.keys(held).find((key) => !known.includes(key));
  if (unknown !== undefined) throw new Error(`${where} holds \`${unknown}\`, which honsha-hub does not know`);
}
