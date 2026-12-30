# Lessons: portal

## 2026-12-30, 0004-portal

- Symptom: a session could not look at the page of the portal: `honsha-hub portal` opens it in the browser of the person, and its address, which lets one browser in once, is printed nowhere.
- Cause: the address stands only in `honsha-portal.html` of the user home directory, which goes as soon as it was used.
- Do: call `open(hubFolder(), console.log, <idle milliseconds>, [process.execPath, <a script that copies the file it is given>])` of `modules/portal/open.ts`, and give the address in the copy to the browser of the session; for a look at the data alone, run `node modules/portal/look.ts standing <folder>`.

## 2026-12-30, 0006-portal-opens-filled

- Symptom: to see whether a browser draws a page of the portal while the request for the next one is held, the tools of the session's browser pane were of no use: they refuse a page that is loading, and no paint was reported there.
- Cause: the page asks for the one after it at once, so it is loading as long as something is read, and a pane that is hidden draws nothing.
- Do: serve a trial page with the same `Refresh: 0` that sends each entry of a `PerformanceObserver` of `paint` to its server, and open it with `msedge --headless=new` and `firefox --headless`, each with a profile of its own; Firefox reports `first-contentful-paint` alone.

## 2026-12-30, 0007-portal-asks-the-project-alone

- Symptom: a trial of the portal on the person's own home, with nothing kept or against the version before, seemed to need their file of the last answers moved away and their browser.
- Cause: the server takes that file from the user's home directory, whose other files Honsha, git and gh need as they are.
- Do: from a script, give `Readings` a file of the trial's own and call `takeIn`, then `cardsOf` until `isReading` says no; take the version before from `git archive origin/main`. `HTTPS_PROXY` to a small proxy, with `NODE_USE_ENV_PROXY=1`, counts connections, each of one request or more.
