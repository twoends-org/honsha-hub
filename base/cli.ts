// The command line, `honsha-hub <command>`, which `start.mjs` starts: it finds the command that the words name among
// the modules', and gives it the person's home.

import { hubFolder, placeOfHub, readSettings, THE_HOME } from "./hub.ts";
import type { Command, Module, StandIns } from "./module.ts";
import { failed, printed } from "./printing.ts";
import { allModules, modulesOn, offHere } from "./registry.ts";
import { given } from "./words.ts";

const usageOf = ({ name, title, commands = [], note }: Module): string[] => [
  "",
  `${name}: ${title}`,
  ...commands.map((command) => `  honsha-hub ${command.usage}\n      ${command.summary}`),
  ...(note === undefined ? [] : [`  ${note}`]),
];

function usage(modules: Module[]): string {
  let on = modules;
  try {
    if (placeOfHub() !== null) on = modulesOn(readSettings(hubFolder()), modules);
  } catch {
    // A broken home does not stop the usage, which is read to learn what to do: every command that reads the home says
    // what is wrong.
  }
  const named = on.filter(({ commands }) => commands !== undefined);
  return ["Usage:", ...named.flatMap(usageOf), "", THE_HOME].join("\n");
}

/** A command's name is its first word, or its first two: `projects add`. */
function find(modules: Module[], args: string[]): { module: Module; command: Command; rest: string[] } | null {
  const commands = modules.flatMap((module) => (module.commands ?? []).map((command) => ({ module, command })));
  for (const words of [2, 1]) {
    const found = commands.find(({ command }) => command.name === args.slice(0, words).join(" "));
    if (found !== undefined && args.length >= words) return { ...found, rest: args.slice(words) };
  }
  return null;
}

export function main(args: string[], standIns: StandIns = {}): number {
  try {
    const modules = allModules();
    if (args.length === 0 || args[0] === "help" || args[0] === "--help") {
      console.log(usage(modules));
      return 0;
    }
    const found = find(modules, args);
    if (found === null) {
      console.error(`${failed(`"${args.join(" ")}" is not a command.`)}\n${usage(modules)}`);
      return 1;
    }
    const { module, command, rest } = found;
    if (
      module.always !== true &&
      command.always !== true &&
      !modulesOn(readSettings(hubFolder()), modules).includes(module)
    ) {
      throw new Error(offHere(module));
    }
    command.run(given(command.name, rest, command.takes), {
      get root() {
        const root = hubFolder();
        // Called for its error: files in the form of another version are not read as if they were in this one's.
        readSettings(root);
        return root;
      },
      log: (line) => console.log(printed(line)),
      standIns,
    });
    return 0;
  } catch (error) {
    console.error(failed(error));
    return 1;
  }
}
