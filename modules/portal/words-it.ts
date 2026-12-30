// The words of the portal in Italian.

import type { Words } from "./words.ts";

const things = (count: number, one: string, more: string): string => `${count} ${count === 1 ? one : more}`;

export const it: Words = {
  language: "it",
  title: "Progetti",
  whole: (projects) => `${things(projects, "progetto", "progetti")} e la home`,
  home: "La home",
  kinds: { project: "Progetto", home: "Home" },
  vulnerabilities: (count) => things(count, "vulnerabilità nota", "vulnerabilità note"),
  alerts: (count) => things(count, "avviso aperto sul codice", "avvisi aperti sul codice"),
  reviews: (count) => things(count, "verifica da fare", "verifiche da fare"),
  open: (count) => things(count, "punto aperto", "punti aperti"),
  notesForReview: (count) => things(count, "nota per la prossima verifica", "note per la prossima verifica"),
  allWell: "in ordine",
  codeUnread: "Nessuno cerca punti deboli nel suo codice.",
  notKnown: "non noto",
  notKnownOf: {
    security: "Vulnerabilità non note",
    reviews: "Verifiche non note",
    open: "Punti aperti non noti",
  },
  why: {
    untold:
      "non è detto dove sia la sua cartella su questo computer: chiedi a una sessione nella tua home di indicarla",
    gone: "la sua cartella non c'è",
    unjoined: "non è ancora entrato in Honsha",
    absent: "il plugin Honsha non è stato trovato o non è partito",
    older: "il plugin Honsha è troppo vecchio: aggiornalo",
    unsaid: "lì Honsha non ne dice nulla",
    off: "lì il modulo che le cerca è spento",
    failed: "la lettura non è riuscita",
    said: "Honsha spiega perché",
    unshown: "il perché lo può dire una sessione in quel progetto",
  },
  lastChanges: "Ultime modifiche",
  ofBranch: (branch) => `di ${branch}`,
  noChanges: "ancora nessuna",
  changesNotKnown: "Non note",
  reading: "in lettura…",
  readAgain: "in rilettura…",
  neverRead: "non ancora letto",
  standingRead: (age, hour) => `Stato letto ${age} (${hour})`,
  settingsRead: (age, hour) => `Impostazioni lette ${age} (${hour})`,
  changesRead: (age, hour) => `Modifiche lette ${age} (${hour})`,
  standingFailed: (age, hour) => `La nuova lettura dello stato non è riuscita ${age} (${hour})`,
  settingsFailed: (age, hour) => `La nuova lettura delle impostazioni non è riuscita ${age} (${hour})`,
  changesFailed: (age, hour) => `La nuova lettura delle modifiche non è riuscita ${age} (${hour})`,
  notKept: "Non è stato possibile conservare quanto letto per la prossima apertura",
  refresh: "Leggi di nuovo",
  notes: [
    "Le modifiche di un ramo di origin sono quelle dell'ultima volta che la tua copia le ha chieste: il portale non chiede a nessuno.",
    "Il portale legge soltanto. Si spegne da solo un'ora dopo l'ultima volta che la pagina è stata caricata.",
  ],
  broken: "Non si riesce a leggere la home",
  ended:
    "Il portale si spegne un'ora dopo l'ultima volta che la sua pagina è stata caricata, quindi qui non si vede più nulla. Riaprilo come avevi fatto.",
};
