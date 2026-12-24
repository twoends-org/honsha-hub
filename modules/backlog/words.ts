// How the backlog's commands read what follows them on the command line: plain words, options with a value or with none,
// the numbers of entries, and the words of an entry from a file.

import { fstatSync, readFileSync } from "node:fs";
import { WORDS_LIMIT } from "./entries.ts";

/**
 * The number of one entry, as the only word after a command, or an error that names the command. It is typed as `30`
 * or as `0030`, and the commands say it in four digits.
 */
export function oneNumber(command: string, args: string[]): number {
  const [number, ...more] = args;
  if (number === undefined || more.length > 0 || !/^\d+$/.test(number)) {
    throw new Error(`${command} takes the number of one entry`);
  }
  return Number(number);
}

/**
 * What follows a command: its plain words, and its options, each with the value that it takes or with none. An option
 * of `repeated` may be given more than once, and its values are then joined by commas; any other is given once.
 */
export function given(
  command: string,
  args: string[],
  valued: string[],
  flags: string[],
  repeated: string[] = [],
): { words: string[]; options: Map<string, string> } {
  const words: string[] = [];
  const options = new Map<string, string>();
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] as string;
    if (!arg.startsWith("--")) {
      words.push(arg);
    } else if (flags.includes(arg)) {
      options.set(arg, "");
    } else if (valued.includes(arg)) {
      const value = args[index + 1];
      if (value === undefined) throw new Error(`${arg} takes a value after it`);
      const before = options.get(arg);
      if (before !== undefined && !repeated.includes(arg)) throw new Error(`${arg} is given twice`);
      options.set(arg, before === undefined ? value : `${before},${value}`);
      index += 1;
    } else {
      throw new Error(`\`${command}\` does not know ${arg}`);
    }
  }
  return { words, options };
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
