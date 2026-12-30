// `portal`: starts the server and has the browser open its page.

import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { failure } from "../../base/plugin.ts";
import { line, type Log } from "../../base/printing.ts";
import type { Begun } from "./begin.ts";

const BEGIN = fileURLToPath(new URL("./begin.ts", import.meta.url));

/** Past the limits that its own steps have. */
const BEGIN_MS = 30_000;

const ENDS_AFTER_MINUTES = 60;

/**
 * What opens a file in the person's browser: it is given the file as its last word, and never the address, since other
 * users of the machine can read the words that a program is started with.
 */
export function opener(platform = process.platform): string[] {
  if (platform === "win32")
    return [join(process.env.SystemRoot ?? "C:\\Windows", "System32", "rundll32.exe"), "url.dll,FileProtocolHandler"];
  return [platform === "darwin" ? "open" : "xdg-open"];
}

export function open(root: string, log: Log, idleMs = ENDS_AFTER_MINUTES * 60_000, browser = opener()): void {
  const ran = spawnSync(process.execPath, [BEGIN, root, String(idleMs), JSON.stringify(browser)], {
    encoding: "utf8",
    timeout: BEGIN_MS,
    windowsHide: true,
  });
  if (ran.status !== 0) throw new Error(`the portal did not start: ${ran.error?.message ?? failure(ran.stderr)}`);
  const begun = JSON.parse(ran.stdout) as Begun;
  if ("why" in begun) throw new Error(`the portal did not start: ${begun.why}`);
  // What opens a file does not always say that it failed.
  if (begun.isOpened)
    log(line("ok", `the portal is open in the browser. Where no page came, the person opens ${begun.file} in theirs`));
  else log(line("missing", `no browser took the portal: the person opens ${begun.file} in theirs, which works once`));
  log(
    `It ends by itself ${ENDS_AFTER_MINUTES} minutes after its page was last loaded, and this command opens it again.`,
  );
}
