# Lessons: skills

## 2026-12-30, 0003-start-on-the-default-branch

- Symptom: three rounds of the review failed on the same place, where a skill said in words how to find a folder's default branch and what to ask of git there.
- Cause: the code held the same rule, and each correction of one left the other different; a test ran the commands that the skill had typed, and none the rule in the words around them.
- Do: where a skill needs a rule that the code holds, give it a command that applies the rule and says what to do next, and have the skill run that alone.
