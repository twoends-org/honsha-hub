// The server of the portal, a program of its own that `begin.ts` starts and that goes on after it. It answers on this
// computer alone, ends by itself once nobody asks, and writes nothing but the last answers and the file that opens it, which
// goes once it was used.
//
//   node serve.ts <home> <idle milliseconds>   (it sends the program that started it a `Listening`)

import { readFileSync, rmSync } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { homedir } from "node:os";
import { join } from "node:path";
import { markup } from "../../base/markup.ts";
import { writeOwnFile } from "../../base/own-file.ts";
import { slashes, wordsOf } from "../../base/printing.ts";
import { type Listed, readWithHome } from "../../base/projects.ts";
import { type Answer, type Asked, Door, type Pages } from "./answer.ts";
import { cardsOf, isReading } from "./cards.ts";
import { pathWithHonsha } from "./honsha.ts";
import { keptFile } from "./kept.ts";
import { brokenPage, endedPage, pageOf } from "./page.ts";
import { Readings } from "./readings.ts";
import { wordsFor } from "./words.ts";

/** `why` where it does not listen. */
export type Listening = { file: string } | { why: string };

/** Not hidden, by a dot: a browser that Linux keeps apart from the system, as a snap, reads no hidden file. */
const OPENING_FILE = "honsha-portal.html";

const openingPage = (address: string): string =>
  `${
    markup`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="referrer" content="no-referrer">
<meta http-equiv="refresh" content="0; url=${address}">
<title>Honsha</title>
</head>
<body><p><a href="${address}">Open the portal</a></p></body>
</html>`.markup
  }\n`;

/** Another portal may have written its own there since. */
function takeAway(file: string, page: string): void {
  try {
    if (readFileSync(file, "utf8") === page) rmSync(file);
  } catch {
    // It is gone already, or it stays until the next portal writes its own.
  }
}

/** Of the list of the projects, those whose folder is said. */
const foldersOf = (listed: Listed[]): string[] => listed.flatMap(({ path }) => (path === null ? [] : [path]));

function pagesOf(root: string, readings: Readings): Pages {
  let listed: Listed[] | null = null;
  return {
    shown(which, language, again) {
      const words = wordsFor(language);
      try {
        // git is asked for it, and waited for: the page that loads itself again goes by the last one.
        if (which !== "unread" || listed === null) {
          listed = readWithHome(root);
          readings.takeIn(foldersOf(listed));
        }
        const cards = cardsOf(root, listed, readings, which);
        const { ended, notKept } = readings;
        return { html: pageOf(cards, words, again, new Date(), notKept), isReading: isReading(cards), ended };
      } catch (error) {
        listed = null;
        return { html: brokenPage(wordsOf(error), words, again), isReading: false, ended: readings.ended };
      }
    },
    outOfDate: (ended) => readings.next(ended),
    ended: (language) => endedPage(wordsFor(language)),
  };
}

/** How much of the time until the server ends the page waits before it says so. */
const SAID_AT = 0.95;

const tell = (said: Listening): void => {
  process.send?.(said);
};

function serve(root: string, idleMs: number): void {
  process.env.PATH = pathWithHonsha();
  const pages = pagesOf(root, new Readings(keptFile(homedir())));
  let door: Door | undefined;
  let opening: { file: string; page: string } | null = null;
  const respond = async (asked: Asked, response: ServerResponse): Promise<void> => {
    await door?.waited(asked);
    // The browser went elsewhere meanwhile, and what it asked for is not shown.
    if (response.destroyed) return;
    const answer: Answer = door?.answer(asked) ?? {
      status: 503,
      headers: {},
      body: "",
      keeps: false,
    };
    if (answer.keeps) ending.refresh();
    if (opening !== null && door?.isOpened === true) {
      takeAway(opening.file, opening.page);
      opening = null;
    }
    response.writeHead(answer.status, answer.headers).end(answer.body);
  };
  const server = createServer(({ method, url, headers }, response) => {
    const { host, cookie, "accept-language": language } = headers;
    void respond({ method, host, url, cookie, language }, response);
  });
  const ending = setTimeout(() => {
    if (opening !== null) takeAway(opening.file, opening.page);
    process.exit();
  }, idleMs);
  server.on("error", (error) => {
    tell({ why: error.message });
    process.exitCode = 1;
    clearTimeout(ending);
  });
  // The port is one that the system says is free.
  server.listen(0, "127.0.0.1", () => {
    door = new Door((server.address() as AddressInfo).port, pages, Math.floor((idleMs * SAID_AT) / 1000));
    const [file, page] = [join(homedir(), OPENING_FILE), openingPage(door.address)];
    try {
      writeOwnFile(file, page);
    } catch (error) {
      tell({ why: `the file that opens it was not written: ${wordsOf(error)}` });
      process.exit(1);
    }
    opening = { file, page };
    tell({ file: slashes(file) });
  });
}

const [root = "", idleMs = ""] = process.argv.slice(2);
serve(root, Number(idleMs));
