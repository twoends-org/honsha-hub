// A program of its own, which `plugin.ts` starts: it runs a command of the plugin through a shell in a folder, and where
// the command has not ended in time stops it with all that it started. The time limit of `spawnSync` stops the shell
// alone: on Windows the command goes on, and holds the folder that it runs in.
//
//   node limited.ts <command> <folder> <milliseconds>

import { spawn, spawnSync } from "node:child_process";
import { join } from "node:path";

const [command = "", folder = "", limitMs = ""] = process.argv.slice(2);
const windows = process.platform === "win32";

// On the other systems the shell leads a group of its own, which is stopped as one.
const shell = spawn(command, { cwd: folder, shell: true, stdio: "inherit", detached: !windows, windowsHide: true });

const limit = setTimeout(() => {
  if (shell.pid === undefined) return;
  if (windows) {
    const taskkill = join(process.env.SystemRoot ?? "C:\\Windows", "System32", "taskkill.exe");
    spawnSync(taskkill, ["/T", "/F", "/PID", String(shell.pid)], { stdio: "ignore", windowsHide: true });
  } else {
    process.kill(-shell.pid, "SIGKILL");
  }
  // `plugin.ts` knows the plugin's own words by this beginning.
  console.error(`honsha: it was stopped, since it had not ended in ${Number(limitMs) / 1000} seconds`);
}, Number(limitMs));

shell.on("error", (error) => {
  clearTimeout(limit);
  console.error(error.message);
  process.exitCode = 1;
});
shell.on("exit", (status) => {
  clearTimeout(limit);
  process.exitCode = status ?? 1;
});
