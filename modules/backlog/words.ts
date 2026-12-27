// How the backlog's commands read what they alone take on the command line: the numbers of entries, and the words of an
// entry from a file.

import { fstatSync, readFileSync } from "node:fs";
import type { Takes } from "../../base/words.ts";
import { WORDS_LIMIT } from "./entries.ts";

export const ONE_NUMBER: Takes = { says: "the number of one entry", words: [1, 1] };

/** Typed as `30` or as `0030`, since the commands say it in four digits. */
export function numberOf(command: string, word = "", { says }: Takes = ONE_NUMBER): number {
  if (!/^\d+$/.test(word)) throw new Error(`\`${command}\` takes ${says}: "${word}"`);
  return Number(word);
}

/**
 * Reads only a file redirected to the standard input: a pipe or a terminal may stay open, as a session's command leaves
 * its input, and a read would wait on it for ever.
 */
export function wordsOfFile(): string {
  const input = fstatSync(0);
  if (!input.isFile()) {
    throw new Error(
      "--intent - reads the entry's words from a file redirected to the standard input: --intent - < <file>",
    );
  }
  // A sign takes four bytes at most: a larger file is refused before it is read whole into memory.
  if (input.size > WORDS_LIMIT * 4) {
    throw new Error(
      `the file redirected to the standard input holds ${input.size} bytes, more than an entry's words can take`,
    );
  }
  const words = readFileSync(0, "utf8");
  if (words.trim() === "") throw new Error("the file redirected to the standard input is empty");
  return words;
}

export function numbersOf(text: string, what: string): number[] {
  const parts = text.split(",").map((part) => part.trim());
  if (!parts.every((part) => /^\d+$/.test(part))) {
    // A shell may split `1,2` in two words: the option given once for each number reaches the command whole.
    throw new Error(`${what} takes the number of an entry, and is given once for each: "${text}"`);
  }
  return parts.map(Number);
}
