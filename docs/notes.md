# Notes

- `honsha-hub status`, where the home's `machine/needs.json` names accounts of gh, asks `gh auth status --json hosts`, an option
  of gh 2.81 and later: with an older one, as that of Ubuntu 24.04, it says that the accounts are not known, and not that
  this gh is too old (`accountsOf` in `modules/machine/needs.ts`).
- `machine apply`, where the machine holds a folder in the place of a file that the home keeps, says at its first step that the
  file is missing, and ends at the second one in the words of the system, as EPERM, perhaps with other files written
  already. A file in the place of a folder is refused before anything is written (`inTheWay` in `modules/machine/apply.ts`).
