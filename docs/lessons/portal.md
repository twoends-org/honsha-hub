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

## 2026-12-31, 0009-portal-sveltekit

- Symptom: two builds of the portal's app from the same files, one on Windows and one on Linux, held scripts of other names and files of other bytes.
- Cause: pnpm cuts its folders' names at 60 signs on Windows and 120 elsewhere, which reach the scripts' names; gzip writes in a file the system that made it; SvelteKit lists the types of the files in the disk's order (pnpm 12.30.1, SvelteKit 3.7.0, adapter-node 6.0.8).
- Do: keep virtualStoreDirMaxLength at 60, give adapter-node precompress: false and a builder whose mimeTypes are put in order; compare with a build made in a Linux container, with more kinds of files than the app has.

## 2027-01-01, 0011-portal-frame

- Symptom: A light drawn by a gradient was seen in the app and never in the page that it was tried on, though both held the same text.
- Cause: `light-dark()` takes colours alone. With percentages in it a browser drops the whole declaration and says nothing, while the build of the app, with Vite 8.4.6 and Tailwind 4.3.5, rewrites the function into variables, and so makes it valid.
- Do: Give `light-dark()` two whole colours. Ask a browser with `CSS.supports()` of a style that is tried outside the build, and look at what it draws before it is shown to anyone.

## 2027-01-01, 0011-portal-frame

- Symptom: The first time that a page with a few small gradients was opened, one frame took 228 ms; it takes 50 since they are blended in sRGB, and 28 without them.
- Cause: Colours in `oklch()` are blended in oklab, for which Edge 159 makes a new program of the graphics card at the first painting of each kind of gradient; its size does not matter, and only the first change of page in a browser just started shows it.
- Do: Write `in srgb` in the gradient and keep its colours. Measure the longest frame of the first change of page, each time in a browser just started, with and without the part that is new.

## 2027-01-01, 0011-portal-frame

- Symptom: a test that compares pictures of a view transition passes in one run and fails in the next, or a film shows an empty panel, in Playwright 1.66.1's Firefox with no window and in its WebKit 27.2 on Windows.
- Cause: that Firefox leaves the transition out of its pictures, and draws it right with a window. That WebKit does not draw the new picture of a named element, of the plainest page too, though it does of the whole page.
- Do: compare pictures of it in Edge alone, take a third one to see that nothing else moves, and say that Safari is not proved: only a Mac or an iPhone tells.

## 2027-01-02, 0011-portal-frame

- Symptom: on an iPhone with iOS 26 the bars of Safari kept the colour of the theme before; then they changed only as the menu was closed; then in one jump, half a second after the page.
- Cause: Safari 26 reads no `theme-color`. It takes the colour of what is fixed at the edges of the window, passes over what an open dialog makes inert, and does not look again while a view transition runs.
- Do: keep the two strips of `BarTints.svelte` in the page and in each modal dialog, and begin their change of colour where the transition ends. Only an iPhone shows it: ask for a recording of its screen, and read the colours of the bars frame by frame.

## 2027-01-02, 0011-portal-frame

- Symptom: on an iPhone a solid that leans towards the finger stopped after a tenth of a second, and went on half a second later, though the finger was still. No browser on Windows shows it, Playwright 1.66.1's WebKit included.
- Cause: taken from a recording and not proved: a finger that is held still trembles, each move gave the CSS transition a new end, and so began it again.
- Do: move what follows a pointer by `Spring` of `svelte/motion` and never by a transition. In a test let the finger tremble inside the edge, where each move changes the value.

## 2027-01-02, 0011-portal-frame

- Symptom: a part that only had `duration-700` of Tailwind 4.3.5 moved, also as the pointer left it and where less movement was asked for.
- Cause: the browser's own `transition-property` is `all`, so a duration alone is a transition of everything; `motion-reduce:transition-none` on the element does not reach its `::after`.
- Do: put `transition-*`, `duration-*` and `ease-*` under the same variants, as `group-hover:after:`. Less movement is one rule of `src/app.css`, which reaches `::before` and `::after` too. The test that reads every computed transition with less movement finds the rest.
