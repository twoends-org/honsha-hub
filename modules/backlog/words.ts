// How the backlog's commands read what they alone take on the command line: the numbers of entries, and the words of an
// entry from a file.

import { fstatSync, readFileSync } from "node:fs";
import type { Takes } from "../../base/words.ts";
import { WORDS_LIMIT } from "./entries.ts";

/** What a command takes that acts on one entry. */
export const ONE_NUMBER: Takes = { says: "the number of one entry", words: [1, 1] };

/** The number of an entry, typed as `30` or as `0030`, or an error that says what the command takes. The commands say it in four digits. */
export function numberOf(command: string, word = "", { says }: Takes = ONE_NUMBER): number {
  if (!/^\d+$/.test(word)) throw new Error(`\`${command}\` takes ${says}: "${word}"`);
  return Number(word);
}

/**
 * The entry's words that `--intent -` takes: those of a file redirected to the standard input, `< <file>`. Nothing else
 * is read: a pipe or a terminal may stay open, as a session's command leaves its input, and a read would wait on it for
 * ever.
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

/** The numbers of entries as a person types them: `3` or `0003`, and `1,2` for more than one. */
export function numbersOf(text: string, what: string): number[] {
  const parts = text.split(",").map((part) => part.trim());
  if (!parts.every((part) => /^\d+$/.test(part))) {
    // A shell may split `1,2` in two words: the option given once for each number reaches the command whole.
    throw new Error(`${what} takes the number of an entry, and is given once for each: "${text}"`);
  }
  return parts.map(Number);
}
