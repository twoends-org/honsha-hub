// How the words of a command line are read: each command says what it takes after its name, and here alone it is read.

/** What a command takes after its name. One that says nothing takes nothing. */
export interface Takes {
  /** What its error says that it takes, as "one folder". */
  says: string;
  /** How many plain words, at least and at most. */
  words: readonly [least: number, most: number];
  /** The options with no value, as `--all`. */
  flags?: readonly string[];
  /** The options that take the word after them, each given once. */
  valued?: readonly string[];
  /** Those that take one too and may be given more than once: their values are joined by commas. */
  repeated?: readonly string[];
}

/** What was typed after a command's name: its plain words, and its options, each with its value or with an empty one. */
export interface Given {
  words: string[];
  options: Map<string, string>;
}

const NOTHING: Takes = { says: "nothing after it", words: [0, 0] };

/** What is meant as an option, and no plain word: `--all`, and `-h` too, by which nobody names a folder. */
const OPTION = /^(?:--|-\w$)/;

/** Reads what follows a command's name, or says what of it the command does not take. */
export function given(command: string, args: string[], takes: Takes = NOTHING): Given {
  const {
    says,
    words: [least, most],
    flags = [],
    valued = [],
    repeated = [],
  } = takes;
  const words: string[] = [];
  const options = new Map<string, string>();
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] as string;
    const before = options.get(arg);
    if (!OPTION.test(arg)) {
      words.push(arg);
    } else if (flags.includes(arg)) {
      options.set(arg, "");
    } else if (valued.includes(arg) || repeated.includes(arg)) {
      const value = args[index + 1];
      if (value === undefined) throw new Error(`${arg} takes a value after it`);
      if (before !== undefined && !repeated.includes(arg)) throw new Error(`${arg} is given twice`);
      options.set(arg, before === undefined ? value : `${before},${value}`);
      index += 1;
    } else {
      throw new Error(`\`${command}\` does not know ${arg}`);
    }
  }
  if (words.length < least || words.length > most) {
    throw new Error(`\`${command}\` takes ${says}${words.length === 0 ? "" : `: "${words.join(" ")}"`}`);
  }
  return { words, options };
}
