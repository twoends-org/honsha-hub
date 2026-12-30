// A program of its own, which `open.ts` starts and waits for: it starts the server, which goes on by itself, has the browser
// open its page, and ends. A command waits for what it starts, and could not leave a server behind.
//
//   node begin.ts <home> <idle milliseconds> <browser as JSON>   (on stdout, a `Begun` as JSON)

import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import type { Listening } from "./serve.ts";

/** `isOpened` is false where no browser took the file. */
export type Begun = { file: string; isOpened: boolean } | { why: string };

const SERVE = fileURLToPath(new URL("./serve.ts", import.meta.url));

const LISTEN_MS = 15_000;

/** What opens a file may end at once, or only with the browser that it started: after this it is taken to have done it. */
const OPEN_MS = 3000;

/** The server holds no folder of a project or of the plugin, which could then not be deleted on Windows. */
const ON_ITS_OWN = { cwd: homedir(), detached: true };

const listening = (words: string[]): Promise<Listening> =>
  new Promise((resolve) => {
    const server = spawn(process.execPath, [SERVE, ...words], {
      ...ON_ITS_OWN,
      windowsHide: true,
      stdio: ["ignore", "ignore", "ignore", "ipc"],
    });
    const late = setTimeout(() => {
      server.kill();
      resolve({ why: `the server did not listen in ${LISTEN_MS / 1000} seconds` });
    }, LISTEN_MS);
    const end = (said: Listening): void => {
      clearTimeout(late);
      resolve(said);
    };
    server.once("error", (error) => end({ why: error.message }));
    server.once("exit", (status) => end({ why: `the server ended with ${status}` }));
    server.once("message", (said) => {
      end(said as Listening);
      if (server.connected) server.disconnect();
      server.unref();
    });
  });

const opened = ([program = "", ...words]: string[], file: string): Promise<boolean> =>
  new Promise((resolve) => {
    const browser = spawn(program, [...words, file], { ...ON_ITS_OWN, windowsHide: true, stdio: "ignore" });
    const long = setTimeout(() => resolve(true), OPEN_MS);
    const end = (isOpened: boolean): void => {
      clearTimeout(long);
      resolve(isOpened);
    };
    browser.once("error", () => end(false));
    browser.once("exit", (status) => end(status === 0));
    browser.unref();
  });

const [root = "", idleMs = "", browser = "[]"] = process.argv.slice(2);
const said = await listening([root, idleMs]);
const begun: Begun =
  "why" in said ? said : { ...said, isOpened: await opened(JSON.parse(browser) as string[], said.file) };
process.stdout.write(JSON.stringify(begun), () => process.exit());
