// Starts the commands: `node start.mjs projects`. The launchers in `bin/` start it, and so does the line that a person
// types in a terminal of their own, as `typedAs` of `paths.ts` writes it; and
// `node start.mjs hook-start`, the hook of a session. They are TypeScript, which an older Node.js cannot read at all:
// this file is the one that such a Node.js can read, so it is plain JavaScript, and it imports nothing until it knows
// that the rest can run.

const MINIMUM = 26;
const running = process.versions.node;

if (Number(running.split(".")[0]) >= MINIMUM && process.argv[2] === "hook-start") {
  await import("./hook-start.ts");
} else if (Number(running.split(".")[0]) >= MINIMUM) {
  const { main } = await import("./cli.ts");
  process.exitCode = main(process.argv.slice(2));
} else if (process.argv[2] !== "hook-start") {
  // The hook of a session says nothing: the plugin honsha, which this one needs, says it at the same start.
  process.stderr.write("honsha-hub: Node.js " + MINIMUM + " or later is needed, and this is " + running + ".\n");
  process.exitCode = 1;
}
