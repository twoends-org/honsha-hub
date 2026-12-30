# Lessons: portal

## 2026-12-30, 0004-portal

- Symptom: a session could not look at the page of the portal: `honsha-hub portal` opens it in the browser of the person, and its address, which lets one browser in once, is printed nowhere.
- Cause: the address stands only in `honsha-portal.html` of the user home directory, which goes as soon as it was used.
- Do: call `open(hubFolder(), console.log, <idle milliseconds>, [process.execPath, <a script that copies the file it is given>])` of `modules/portal/open.ts`, and give the address in the copy to the browser of the session; for a look at the data alone, run `node modules/portal/look.ts standing <folder>`.
