# Lessons: tests

## 2026-12-30, 0007-portal-asks-the-project-alone

- Symptom: `node dev/tests.ts` said that the tests of Windows ended with 1, though its log held a dot for each of them and no X, and the coverage report named no file of theirs.
- Cause: `node --test --experimental-test-coverage` ends with 1 where one file of the coverage was left half written, as by a process that was stopped, and the reporter `dot` does not print that warning (Node.js 26.15.1).
- Do: count the dots against the tests, look in `coverage/lcov.info` for paths with a backslash, and run the files `*.windows.test.ts` with the reporter `spec`: where all pass, run the checks again.
