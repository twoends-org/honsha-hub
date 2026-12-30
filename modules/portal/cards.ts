// What the page shows of each project of the home: its last answers, once what is due was asked for again.

import { isFolder } from "../../base/files.ts";
import { HOME, type Listed, samePath } from "../../base/projects.ts";
import type { Which } from "./answer.ts";
import type { Card } from "./page.ts";
import type { Readings } from "./readings.ts";
import { unknown } from "./standing.ts";

export const cardsOf = (root: string, listed: Listed[], readings: Readings, which: Which): Card[] =>
  listed.map(({ name, path }): Card => {
    const isHome = path !== null && samePath(path, root);
    const card = { name: name === HOME ? null : name, isHome };
    if (path === null) return { ...card, read: { unknown: unknown(null, "untold") } };
    if (!isFolder(path)) return { ...card, read: { unknown: unknown(null, "gone") } };
    readings.read(path, which);
    const [standing, settings] = [readings.of("standing", path), readings.of("settings", path)];
    return { ...card, read: { standing, settings, changes: readings.of("changes", path) } };
  });

export const isReading = (cards: Card[]): boolean =>
  cards.some(({ read }) => "standing" in read && Object.values(read).some((each) => each.isReading));
