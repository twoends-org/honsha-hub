// Each module can be taken away: turned off in a home, and out of the plugin as a folder. Either way what is left
// works, by the commands as a session types them.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { PLUGIN_ROOT } from "../base/paths.ts";
import { allModules, foundOnMachine } from "../base/registry.ts";
import { honshaThat, hubOf, temporaryFolder } from "../base/testing.ts";

const ALL = allModules();
const CAN = ALL.flatMap(({ name, always }) => (always === true ? [] : [name]));

/** A `honsha` that finds nothing amiss, in the forms that the plugin of that name prints. */
const bin = honshaThat(`
  const [command] = process.argv.slice(2);
  const project = "In this project, " + process.cwd().replaceAll("\\\\", "/") + ":";
  if (command === "doctor") console.log(["On this machine:", "ok       git", "", project, "ok       fine"].join("\\n"));
  if (command === "outdated") console.log("missing  the command that lists what can be updated");
  if (command === "upkeep") console.log([project, "ok       nothing", "", "On this machine:"].join("\\n"));
`);

/** The commands that a home is used with, by the module of each. */
const USED: [string, string[]][] = [
  ["projects", ["projects"]],
  ["projects", ["status"]],
  ["baselines", ["baseline"]],
  ["cross-review", ["cross-review"]],
  ["cross-review", ["due"]],
  ["cross-review", ["due", "--vulnerabilities"]],
  ["start", ["modules"]],
  ["start", ["upgrade"]],
  ["start", ["help"]],
];

/** Runs the commands of a plugin on a machine of its own, and gives what each ended with and showed. */
function machineWith(plugin: string): (args: string[]) => { status: number | null; shown: string } {
  const home = temporaryFolder();
  const PATH = `${bin}${delimiter}${process.env.PATH}`;
  const env = { ...process.env, PATH, HOME: home, USERPROFILE: home, CLAUDE_CONFIG_DIR: join(home, ".claude") };
  return (args) => {
    const words = [join(plugin, "base", "start.mjs"), ...args];
    const ran = spawnSync(process.execPath, words, { cwd: home, encoding: "utf8", env });
    return { status: ran.status, shown: `${ran.stdout}${ran.stderr}` };
  };
}

/** Makes a home that goes without some modules, takes a project in, and uses what is left. */
function used(plugin: string, without: string[], gone: string[] = []): void {
  const run = machineWith(plugin);
  const hub = join(temporaryFolder(), "hub");
  const project = join(temporaryFolder(), "shop");
  mkdirSync(project);
  const passes = (args: string[]): void => {
    const { status, shown } = run(args);
    assert.equal(status, 0, `${args.join(" ")}\n${shown}`);
    assert.doesNotMatch(shown, /undefined/);
  };
  passes(["init", hub, ...(without.length === 0 ? [] : ["--without", without.join(",")])]);
  passes(["projects", "add", project]);
  const out = new Set([...without, ...gone]);
  for (const [module, args] of USED) if (!out.has(module)) passes(args);
  for (const { name, commands = [], keeps = [] } of ALL.filter((each) => out.has(each.name))) {
    for (const { name: command } of commands) {
      const { status, shown } = run(command.split(" "));
      assert.equal(status, 1, command);
      assert.match(shown, gone.includes(name) ? /is not a command/ : new RegExp(`the module \`${name}\``), command);
    }
    for (const kept of keeps) assert.ok(!existsSync(join(hub, kept)), kept);
  }
  assert.deepEqual(JSON.parse(readFileSync(join(hub, "honsha-hub.json"), "utf8")).modulesOff, without);
}

/** The plugin in a folder of its own, without the folder of a module. */
function pluginWithout(name: string): string {
  const plugin = temporaryFolder();
  for (const part of ["base", "modules", "package.json"])
    cpSync(join(PLUGIN_ROOT, part), join(plugin, part), { recursive: true });
  rmSync(join(plugin, "modules", name), { recursive: true });
  return plugin;
}

test("a home without the module of the machine knows nothing of it, which is not that all is in order", () => {
  assert.equal(foundOnMachine(hubOf([], { modulesOff: ["machine"] })), null);
  assert.ok(Array.isArray(foundOnMachine(hubOf([]))));
});

test("a home works with every module, and without all that can be off", () => {
  assert.ok(CAN.length > 4);
  used(PLUGIN_ROOT, []);
  used(PLUGIN_ROOT, CAN);
});

for (const name of CAN) {
  test(`a home works with \`${name}\` off, and the plugin without its folder`, () => {
    used(PLUGIN_ROOT, [name]);
    const without = pluginWithout(name);
    used(without, [], [name]);
    // A home that had it off goes on where a later version of the plugin holds it no longer.
    const run = machineWith(without);
    const hub = join(temporaryFolder(), "hub");
    assert.equal(run(["init", hub]).status, 0);
    writeFileSync(join(hub, "honsha-hub.json"), JSON.stringify({ format: 1, modulesOff: [name] }));
    for (const command of ["projects", "status", "upgrade"]) assert.equal(run([command]).status, 0, command);
    assert.match(run(["modules"]).shown, new RegExp(`^wrong .+ names "${name}", which is no module`, "m"));
  });
}
