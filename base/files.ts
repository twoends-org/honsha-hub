// How the plugin reads files: those of a folder that it holds against another, and JSON that a hand may have written.

import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync, statSync, type Stats } from "node:fs";
import { basename, dirname, join } from "node:path";
import { slashes } from "./printing.ts";

/**
 * The files below a folder, by their paths from it. What is behind a symbolic link is not read, and a link is no file: the
 * `recursive` of `readdirSync` would follow one out of the folder.
 */
export const filesOf = (folder: string): string[] => below(folder, "").toSorted();

function below(folder: string, from: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((each) => {
    const path = `${from}${each.name}`;
    if (each.isDirectory()) return below(join(folder, each.name), `${path}/`);
    return each.isFile() ? [path] : [];
  });
}

/** Line ends become `\n`: git may write either kind, as a machine is set. */
export const textIn = (held: Buffer): string => held.toString("utf8").replaceAll("\r\n", "\n");

export const textOf = (path: string): string => textIn(readFileSync(path));

/**
 * Undefined where nothing is there, and any other error is thrown. A path that runs through a file is ENOTDIR on Linux
 * and ENOENT on Windows.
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
 * Undefined where the path holds no plain file, or runs through a symbolic link: whoever writes in the project may have
 * one lead out of the folder.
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

/** The first part of a path in a folder that is a link: what comes after it is looked for where that one leads. */
export function linkIn(folder: string, path: string): string | undefined {
  const parts = path.split("/");
  return parts.map((_, at) => parts.slice(0, at + 1).join("/")).find((part) => isLink(join(folder, part)));
}

/**
 * Refuses a path in the home that is a link, or runs through one: whoever writes in the home's repository may have put it
 * there, and what is written at that path, or read from it, would be so where the link leads, anywhere on the machine.
 */
export function refuseLink(root: string, path: string): void {
  const link = linkIn(root, path);
  if (link === undefined) return;
  throw new Error(
    `${link} in the home, ${slashes(root)}, is a symbolic link, and nothing is read or written through one: the person ` +
      "looks at where it leads, and deletes it or puts a file or a folder in its place",
  );
}

export function textInHome(root: string, path: string): string | undefined {
  refuseLink(root, path);
  const file = join(root, path);
  return existsSync(file) ? readFileSync(file, "utf8") : undefined;
}

function isSameFile(one: string, other: string): boolean {
  const [first, second] = [one, other].map((path) => lstatSync(path, { bigint: true, throwIfNoEntry: false }));
  // A file system that numbers no file gives 0 for each.
  if (first === undefined || second === undefined || first.ino === 0n) return false;
  return first.ino === second.ino && first.dev === second.dev;
}

/** Some systems pass over the capitals of a name, and some over the signs that nobody sees. */
export const folded = (name: string): string => name.replaceAll(/\p{DI}/gu, "").toUpperCase();

/**
 * Whether what stands at `path` in a folder is what some system opens there by `name`. This one is asked too, since it may
 * have a name of its own for a file, as the short ones of Windows.
 */
export const opensAs = (folder: string, path: string, name: string): boolean =>
  folded(path) === folded(name) || isSameFile(join(folder, path), join(folder, name));

/**
 * The name that this system says it opened a file by: Windows and macOS give the file's own, Linux the one that was asked
 * for, and some disks none. Of a link each says where it leads, which is no name of it.
 */
function nameSaid(path: string): string | undefined {
  if (isLink(path)) return undefined;
  try {
    return basename(realpathSync.native(path));
  } catch {
    return undefined;
  }
}

/**
 * The path with the name that its folder holds for what this system opens there: it may be opened by others, and what is
 * put in its place under one of them takes its own name away. No name is guessed, since each system has its own rules for
 * those that it takes for one: undefined where neither the system nor the file's number tells it.
 */
export function pathAsHeld(path: string): string | undefined {
  if (!anythingAt(path)) return path;
  const folder = dirname(path);
  const names = readdirSync(folder);
  if (names.includes(basename(path))) return path;
  const said = nameSaid(path);
  if (said !== undefined && names.includes(said)) return join(folder, said);
  // The names of one file, as hard links are, have one number.
  const [own, another] = names.filter((each) => isSameFile(path, join(folder, each)));
  return own === undefined || another !== undefined ? undefined : join(folder, own);
}

/** Whether anything is at a path, a symbolic link that leads nowhere included. */
export const anythingAt = (path: string): boolean => thereOf(() => lstatSync(path)) !== undefined;

export function isFolder(path: string): boolean {
  return existsSync(path) && statSync(path).isDirectory();
}

export function objectOf(held: unknown): Record<string, unknown> {
  return typeof held === "object" && held !== null && !Array.isArray(held) ? (held as Record<string, unknown>) : {};
}

/** Throws an error that names the file and may quote a part of its text. JSON that is no object gives an empty one. */
export function objectIn(text: string, name: string): Record<string, unknown> {
  try {
    // Some editors put a byte order mark at the start of a file.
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
