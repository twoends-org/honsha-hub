// Starts the commands, `node start.mjs projects`, and the hook of a session, `node start.mjs hook-start`. An older
// Node.js cannot read TypeScript at all, so this file is plain JavaScript, and imports nothing until it knows that the
// rest can run.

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
