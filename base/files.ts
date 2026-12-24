// What the hub asks of files: those that it holds against a folder outside it, as the baselines against a project's, and
// its own in JSON, which a hand may have written.

import { existsSync, readdirSync, readFileSync, statSync, type Stats } from "node:fs";
import { join, relative } from "node:path";
import { slashes } from "./printing.ts";

/** The files under a folder: every file, by its path from there with forward slashes, in order. */
export function filesOf(folder: string): string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((each) => each.isFile())
    .map((each) => slashes(relative(folder, join(each.parentPath, each.name))))
    .toSorted();
}

/** A file's text with the line ends of every system made one: git may write either, as a machine is set. */
export function textOf(path: string): string {
  return readFileSync(path, "utf8").replaceAll("\r\n", "\n");
}

/**
 * What a path holds, or nothing where nothing is there: a path that runs through a file holds nothing either, which
 * Linux says with ENOTDIR and Windows with ENOENT. What cannot be read for another reason stops the command with it.
 */
export function statOf(path: string): Stats | undefined {
  try {
    return statSync(path);
  } catch (error) {
    if (error instanceof Error && "code" in error && (error.code === "ENOENT" || error.code === "ENOTDIR")) {
      return undefined;
    }
    throw error;
  }
}

export function isFolder(path: string): boolean {
  return existsSync(path) && statSync(path).isDirectory();
}

/** What a hand wrote as an object, or an empty one for what is none. */
export function objectOf(held: unknown): Record<string, unknown> {
  return typeof held === "object" && held !== null && !Array.isArray(held) ? (held as Record<string, unknown>) : {};
}

/** The object that a file's text holds as JSON, or the error that names the file. */
export function objectIn(text: string, name: string): Record<string, unknown> {
  try {
    // Some editors open a file with a mark of its encoding, which is no part of what the file says.
    return objectOf(JSON.parse(text.replace(/^\uFEFF/, "")));
  } catch {
    throw new Error(`${name} is not JSON`);
  }
}

/** Refuses a key that the hub does not know: a command that rewrote the file would drop it without a word. */
export function onlyKeys(held: Record<string, unknown>, known: string[], where: string): void {
  const unknown = Object.keys(held).find((key) => !known.includes(key));
  if (unknown !== undefined) throw new Error(`${where} holds \`${unknown}\`, which the hub does not know`);
}
