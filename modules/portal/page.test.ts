// Tests of what the page says, in each language, and that nothing of what others wrote is more than text there.

import assert from "node:assert/strict";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { test } from "node:test";
import type { Seen } from "./look.ts";
import { brokenPage, type Card, endedPage, pageOf } from "./page.ts";
import { type Settings, type Standing, unknown } from "./standing.ts";
import { textIn } from "./testing.ts";
import { en } from "./words-en.ts";
import { it } from "./words-it.ts";

const NOW = new Date(2026, 11, 30, 12, 0);
const AT = new Date(2026, 11, 30, 11, 57);
const WELL: Standing = {
  vulnerabilities: 0,
  alerts: 0,
  reviews: 0,
  open: 0,
  notes: 0,
  unknown: [],
  isCodeUnread: false,
};
const CHANGES: Seen["changes"] = {
  branch: "origin/main",
  last: [{ at: "2025-01-31T12:00:00Z", title: "Sell a book" }],
};

const last = <What>(what: What | null): { at: Date; what: What } | null => (what === null ? null : { at: AT, what });

const SETTINGS: Settings = { open: 0, unknown: [] };

/** `settings` is null where they were never read. */
function card(
  standing: Partial<Standing> | null,
  changes: Seen["changes"] | null = CHANGES,
  isReading = false,
  settings: Settings | null = standing === null ? null : SETTINGS,
): Card {
  return {
    name: "shop",
    isHome: false,
    read: {
      standing: { last: last(standing === null ? null : { ...WELL, ...standing }), failed: null, isReading },
      settings: { last: last(settings), failed: null, isReading },
      changes: { last: last(changes), failed: null, isReading },
    },
  };
}

const said = (one: Card, words = en): string => textIn(pageOf([one], words, "/again", NOW));

test("the page goes on where the folder of the plugin's version is gone", (context) => {
  context.mock.method(fs, "readFileSync", () => {
    throw new Error("gone");
  });
  syncBuiltinESMExports();
  context.after(() => {
    context.mock.restoreAll();
    syncBuiltinESMExports();
  });
  assert.match(said(card({})), /shop in order/);
  assert.match(textIn(brokenPage("no home", en, "/again")), /no home/);
});

test("a card says in each language how many of each thing there are, one or more, and names no other", () => {
  const counts = { vulnerabilities: 1, alerts: 2, reviews: 1, open: 3 };
  const english = said(card(counts));
  assert.match(english, /1 known vulnerability 2 open alerts on the code 1 review due 3 open points Last changes/);
  assert.match(
    said(card(counts), it),
    /1 vulnerabilità nota 2 avvisi aperti sul codice 1 verifica da fare 3 punti aperti Ultime modifiche/,
  );
  assert.doesNotMatch(english, /in order|\b0\b/);
});

test("only a project of which all is known, and nothing is to do, is in order", () => {
  assert.match(said(card({})), /shop in order Last changes/);
  const partly = said(card({ unknown: [unknown("open", "said", "no answer")] }));
  assert.match(partly, /shop Open points not known: Honsha says why: no answer Last changes/);
  assert.doesNotMatch(partly, /in order/);
  assert.match(said(card({ isCodeUnread: true })), /in order Nothing looks for weak points in its code\./);
});

test("a project with notes and nothing to do is in order, and one grey line says how many wait for the next review", () => {
  const page = pageOf([card({ notes: 21 })], en, "/again", NOW);
  assert.match(textIn(page), /shop in order 21 notes for the next review Last changes/);
  assert.match(page, /class="mark good"/);
  assert.match(page, /<li class="quiet">21 notes for the next review<\/li>/);
  assert.match(said(card({ notes: 1 })), /in order 1 note for the next review Last/);
  assert.match(said(card({ notes: 21 }), it), /in ordine 21 note per la prossima verifica Ultime/);
  assert.match(said(card({ notes: 1 }), it), /in ordine 1 nota per la prossima verifica Ultime/);
  assert.doesNotMatch(said(card({})), /note/);
});

test("the notes stand beside what asks for something and what is not known, and change none of it", () => {
  const rest = { vulnerabilities: 1, reviews: 3, open: 2, unknown: [unknown("open", "said", "no answer")] };
  const lines = "1 known vulnerability 3 reviews due 2 open points Open points not known: Honsha says why: no answer";
  assert.match(said(card(rest)), new RegExp(`shop ${lines} Last changes`));
  assert.match(
    said(card({ ...rest, notes: 18 })),
    new RegExp(`shop ${lines} 18 notes for the next review Last changes`),
  );
});

test("where the vulnerabilities are not known the card says who can say why", () => {
  const one = card({ unknown: [unknown("security", "said", "SECRET")] });
  assert.match(said(one), /shop Vulnerabilities not known: a session in that project can say why Last changes/);
  assert.match(
    said(one, it),
    /shop Vulnerabilità non note: il perché lo può dire una sessione in quel progetto Ultime/,
  );
});

test("a card counts the open points among the settings, and is in order only where they are too", () => {
  const withSettings = (settings: Settings | null, isReading = false): string =>
    said(card({ open: 1 }, CHANGES, isReading, settings));
  assert.match(withSettings({ open: 2, unknown: [] }), /shop 3 open points Last changes/);
  assert.match(
    withSettings({ open: 0, unknown: [unknown("open", "said", "no answer")] }),
    /shop 1 open point Open points not known: Honsha says why: no answer Last changes/,
  );
  assert.doesNotMatch(said(card({}, CHANGES, false, { open: 1, unknown: [] })), /in order/);
  // Until both were read once, neither is said, nor when it was read.
  assert.match(withSettings(null, true), /shop being read… Last changes/);
  assert.match(withSettings(null), /shop not read yet Last changes/);
  assert.doesNotMatch(withSettings(null, true), /open point|State read/);
  assert.match(said(card(null, CHANGES, true, SETTINGS)), /shop being read… Last changes/);
});

test("where a last answer stays, the card says what the reading that failed does not know", () => {
  const { standing, settings, changes } = card({}).read as Extract<Card["read"], { standing: unknown }>;
  const [passing, staying] = [unknown("security", "said", "SECRET"), unknown("security", "said", "SECRET", false)];
  const failed = { at: AT, why: passing, stays: [staying] };
  const english = said({ ...card({}), read: { standing: { ...standing, failed }, settings, changes } });
  assert.match(
    english,
    /The new reading of the state failed 3 minutes ago \(11:57 AM\): Vulnerabilities not known: a session in that project can say why Last changes/,
  );
  const broke = { at: AT, why: unknown("reviews", "failed", "it broke"), stays: [] };
  assert.match(
    said({ ...card({}), read: { standing: { ...standing, failed: broke }, settings, changes } }),
    /The new reading of the state failed 3 minutes ago \(11:57 AM\): it broke Last changes/,
  );
});

test("the settings have an age of their own, and a reading of them that failed is said as any other", () => {
  const { standing, settings, changes } = card({}).read as Extract<Card["read"], { standing: unknown }>;
  const yesterday = new Date(2026, 11, 29, 12, 0);
  const at = new Date(2026, 11, 30, 11, 59);
  const old = { ...settings, last: { at: yesterday, what: SETTINGS } };
  const pageWith = (each: typeof settings, words = en): string =>
    pageOf([{ ...card({}), read: { standing, settings: each, changes } }], words, "/again", NOW);
  assert.match(
    textIn(pageWith(old)),
    /State read 3 minutes ago \(11:57 AM\)\. Settings read yesterday \(12:00 PM\)\. Changes/,
  );
  assert.match(textIn(pageWith(old, it)), /Impostazioni lette ieri \(12:00\)\. Modifiche/);
  const failed = { ...old, failed: { at, why: unknown("open", "said", "no answer"), stays: [] } };
  assert.match(
    textIn(pageWith(failed)),
    /shop in order The new reading of the settings failed 1 minute ago \(11:59 AM\): Open points not known: Honsha says why: no answer Last changes/,
  );
  assert.match(textIn(pageWith(failed, it)), /La nuova lettura delle impostazioni non è riuscita 1 minuto fa/);
  assert.doesNotMatch(pageWith(failed), /class="mark good"/);
});

test("a card says when each of the three was read, and that it is read again", () => {
  assert.match(
    said(card({})),
    /State read 3 minutes ago \(11:57 AM\)\. Settings read 3 minutes ago \(11:57 AM\)\. Changes read 3 minutes ago \(11:57 AM\)\./,
  );
  assert.match(
    said(card({}, CHANGES, true), it),
    /Stato letto 3 minuti fa \(11:57\), in rilettura… Impostazioni lette 3 minuti fa \(11:57\), in rilettura… Modifiche lette 3 minuti fa \(11:57\), in rilettura…/,
  );
});

test("a card keeps the last answer beside a reading that failed, and says when it did and why", () => {
  const { standing, settings, changes } = card({ open: 2 }).read as Extract<Card["read"], { standing: unknown }>;
  const at = new Date(2026, 11, 30, 11, 59);
  const silent = {
    ...standing,
    failed: {
      at,
      why: unknown("open", "said", "the host <b>did not answer</b>"),
      stays: [unknown("reviews", "said", "a link", false)],
    },
  };
  const english = said({ ...card({}), read: { standing: silent, settings, changes } });
  assert.match(
    english,
    /shop 2 open points The new reading of the state failed 1 minute ago \(11:59 AM\): Open points not known: Honsha says why: the host <b>did not answer<\/b> Reviews not known: Honsha says why: a link Last changes/,
  );
  assert.match(english, /State read 3 minutes ago \(11:57 AM\)\. Settings read/);
  const broke = { ...changes, failed: { at, why: unknown(null, "failed", "it broke"), stays: [] } };
  const absent = { ...standing, failed: { at, why: unknown(null, "absent"), stays: [] } };
  assert.match(
    said({ ...card({}), read: { standing: absent, settings, changes: broke } }, it),
    /La nuova lettura dello stato non è riuscita 1 minuto fa \(11:59\): il plugin Honsha non è stato trovato o non è partito La nuova lettura delle modifiche non è riuscita 1 minuto fa \(11:59\): it broke/,
  );
});

test("a card shows no mark of what is well beside a reading that failed, of either source, and says it all the same", () => {
  const { standing, settings, changes } = card({}).read as Extract<Card["read"], { standing: unknown }>;
  const failed = { at: AT, why: unknown(null, "failed", "it broke"), stays: [] };
  const pageWith = (read: Card["read"]): string => pageOf([{ ...card({}), read }], en, "/again", NOW);
  assert.match(pageWith({ standing, settings, changes }), /class="mark good"/);
  for (const read of [
    { standing: { ...standing, failed }, settings, changes },
    { standing, settings, changes: { ...changes, failed } },
  ]) {
    assert.doesNotMatch(pageWith(read), /class="mark good"/);
    assert.match(textIn(pageWith(read)), /shop in order The new reading of the (state|changes) failed/);
  }
  // Of a state that was never read there is nothing else to say.
  const unread = { standing: { last: null, failed: null, isReading: true }, settings, changes: { ...changes, failed } };
  assert.match(textIn(pageWith(unread)), /shop being read… The new reading of the changes failed/);
});

const pageThatKept = (notKept: string | null): string => textIn(pageOf([card({})], en, "/again", NOW, notKept));

test("where the answers could not be kept, the page says so, with why", () => {
  assert.match(pageThatKept("no <i>room</i>"), /could not be kept for the next opening: no <i>room<\/i>/);
  assert.doesNotMatch(pageThatKept(null), /could not be kept/);
});

test("before the first answer a card says that it is being read, and never that all is in order", () => {
  const first = said(card(null, null, true));
  assert.match(first, /shop being read… Last changes being read…/);
  assert.doesNotMatch(first, /in order/);
  assert.match(said(card(null, null)), /shop not read yet Last changes not read yet/);
});

test("the changes come with their day, the year where it is another, and their branch", () => {
  assert.match(said(card({})), /Last changes of origin\/main Jan 31, 2025 Sell a book/);
  const now: Seen["changes"] = { branch: null, last: [{ at: "2026-12-25T12:00:00Z", title: "Open the shop" }] };
  assert.match(said(card({}, now), it), /Ultime modifiche 25 dic Open the shop/);
  assert.match(said(card({}, { branch: "main", last: [] })), /Last changes of main none yet/);
  assert.match(
    said(card({}, { unknown: unknown(null, "failed", "no repository") })),
    /Last changes Not known: the reading failed: no repository/,
  );
});

test("a project whose folder is not there has a card that says why, and the home has one by its own name", () => {
  const gone: Card = { name: "shop", isHome: false, read: { unknown: unknown(null, "gone") } };
  assert.match(said(gone), /Project shop not known: its folder is not there/);
  const home: Card = { ...card({}), name: null, isHome: true };
  const page = textIn(pageOf([gone, home], it, "/again", NOW));
  assert.match(page, /1 progetto e la home/);
  assert.match(page, /Home La home in ordine/);
});

test("what others wrote is text alone, wherever it stands", () => {
  const hostile = `"><script>alert(1)</script><a href='x'>&amp;`;
  const page = pageOf(
    [
      { ...card({ unknown: [unknown("open", "said", hostile)] }), name: hostile },
      card({}, { branch: hostile, last: [{ at: hostile, title: hostile }] }),
      card({}, { unknown: unknown(null, "failed", hostile) }),
    ],
    en,
    "/again",
    NOW,
  );
  for (const each of [page, brokenPage(hostile, en, "/again")]) {
    assert.doesNotMatch(each, /<script|href='x'/);
    assert.ok(each.includes("&lt;script&gt;"));
    // The one link is the page's own, and nothing is loaded from anywhere.
    assert.deepEqual(each.match(/(?:href|src)="[^"]*"/g), ['href="/again"']);
  }
});

test("the page that the portal ends with leads nowhere", () => {
  const page = endedPage(it);
  assert.match(textIn(page), /Progetti Il portale si spegne un'ora dopo/);
  assert.doesNotMatch(page, /href=/);
});

test("where the home cannot be read, the page says why, in its language", () => {
  const page = brokenPage("projects.json is not JSON", it, "/again");
  assert.match(textIn(page), /Non si riesce a leggere la home Leggi di nuovo projects\.json is not JSON/);
  assert.match(page, /<html lang="it"/);
});
