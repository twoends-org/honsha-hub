// Starts the commands, `node start.mjs projects`, and the hooks, `node start.mjs hook-start` at the start of a session and
// `node start.mjs hook-shell` before each command of its shell. An older Node.js cannot read TypeScript at all, so this file
// is plain JavaScript, and imports nothing until it knows that the rest can run.

const MINIMUM = 26;
const running = process.versions.node;
const asked = process.argv[2];

if (Number(running.split(".")[0]) >= MINIMUM && asked === "hook-start") {
  await import("./hook-start.ts");
} else if (Number(running.split(".")[0]) >= MINIMUM && asked === "hook-shell") {
  await import("./hook-shell.ts");
} else if (Number(running.split(".")[0]) >= MINIMUM) {
  const { main } = await import("./cli.ts");
  process.exitCode = main(process.argv.slice(2));
} else if (asked !== "hook-start" && asked !== "hook-shell") {
  // The hooks say nothing: the plugin honsha, which this one needs, says it at the start of the session, and a command
  // of this one says it here.
  process.stderr.write("honsha-hub: Node.js " + MINIMUM + " or later is needed, and this is " + running + ".\n");
  process.exitCode = 1;
}
