// What the page shows of each project of the home: its last answers, once what is due was asked for again.

import { isFolder } from "../../base/files.ts";
import { HOME, readWithHome, samePath } from "../../base/projects.ts";
import type { Which } from "./answer.ts";
import type { Card } from "./page.ts";
import type { Readings } from "./readings.ts";
import { unknown } from "./standing.ts";

export function cardsOf(root: string, readings: Readings, which: Which): Card[] {
  return readWithHome(root).map(({ name, path }): Card => {
    const isHome = path !== null && samePath(path, root);
    const card = { name: name === HOME ? null : name, isHome };
    if (path === null) return { ...card, read: { unknown: unknown(null, "untold") } };
    if (!isFolder(path)) return { ...card, read: { unknown: unknown(null, "gone") } };
    readings.read(path, which);
    return { ...card, read: { standing: readings.of("standing", path), changes: readings.of("changes", path) } };
  });
}

export const isReading = (cards: Card[]): boolean =>
  cards.some(({ read }) => "standing" in read && (read.standing.isReading || read.changes.isReading));
