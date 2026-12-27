# Notes

- `machine apply`, where the machine holds a folder in the place of a file that the home keeps, says at its first step that the
  file is missing, and ends at the second one in the words of the system, as EPERM, perhaps with other files written
  already. A file in the place of a folder is refused before anything is written (`inTheWay` in `modules/machine/apply.ts`).
