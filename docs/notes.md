# Notes

- `machine apply` on Windows, where a file that it is to replace is read-only, ends in the words of the system, as EPERM,
  perhaps with other files written already (`putInPlace` in `modules/machine/write.ts`). On Linux it replaces such a file.
