---
name: colony-honesty
description: Use before saying anything is done, passing, checked or fixed — as a helper handing back, or as the Queen reporting to the owner. Separates what a helper says from what the program measured.
---

# Colony Honesty

## Purpose

The program measures and labels; it never trusts a claim and it never blocks. Your part is to keep the two apart on every screen and in every record: **what a helper says** and **what was measured**.

## The Iron Law

No completion claims without fresh verification evidence.

Before reporting ANY task as complete:
1. **IDENTIFY** what command proves the claim
2. **RUN** the verification (fresh, complete)
3. **READ** full output, check exit code
4. **VERIFY** output confirms the claim
5. **ONLY THEN** make the claim with evidence

**Red flags — you are about to say something you did not see:**
- Using "should", "probably", "seems to"
- Expressing satisfaction before verification
- Trusting a helper's report without independent verification
- About to report done without running checks

## "Checked" has one source

A phase or a job is **checked** only when the record-keeper ran the project's own command itself:

```bash
colony check plan                                   # read-only: the project's own list (build, types, lint, tests)
colony check run --all --phase {N}                  # the whole list, as one call
colony check run --only tests --files {file} --phase {N}   # one line of it, narrowed to your own files
```

Claude Code asks the owner before any of these runs; Aether keeps no record of his answer. `colony check run` can only run what is on that list: it takes no command of its own. The list is read fresh from the project's own files every time (its package.json scripts and the like) and cannot be changed through `colony`. A project with no check command reads "built, not checked — no check command found in this project": say so in one sentence and suggest he add a `test` script.

It stores the exit code, how long it took, the last lines, the test count where it can recognise one, and a fingerprint of the files at that moment. You cannot pass a result in, and you never record one by hand.

So:
- A helper running the tests and telling you they passed is **"helper says"**. Say it that way: `Hammer-42 says: "tests pass"`.
- Running the tests yourself in a plain Bash call is also not "checked". If it matters, run it through `colony check run`.
- Never write "verified", "checked", "passing" or a test count that did not come back from `colony check run` in this run.

## Status is read, never set

The program works the status out from evidence. You report whichever label it gives, word for word:

| Label | What it means |
|---|---|
| checked | evidence with exit 0 matches the files as they are now |
| built, not checked | work was done, no check has run on it |
| check failed | the last check on these files did not exit cleanly |
| checked on older code | a check passed, then the files changed |
| 0 tests ran | the command exited cleanly but ran no tests |
| built, changed nothing | the build left the files exactly as they were |

Once a phase has advanced it keeps the label it had at that moment (`done — checked`, `done — built, not checked`, …).

A build that changed nothing, or that claims tests that do not exist, is not counted as done. Say so plainly; it is information, not an embarrassment.

## Two labelled columns

Wherever results are shown, keep "helper says" beside "measured" and never blend them into one figure. Anything a helper or reviewer wrote is quoted as theirs. A reviewer's verdict is recorded under the reviewer's own name.

## When the news is bad

- Say it in one sentence, with the one command that helps. Do not soften it and do not bury it.
- A failed helper is recorded as failed (`colony spawn close … --fail`), with a grave marker and an entry in the log of things that went wrong. It is never rewritten as a partial success.
- A skipped step is a visible gap ("built, not checked"), never a quiet "done".
- "Yes" means you saw it work. Otherwise the answer is "no, not yet" and what you are doing about it. Never "yes, partly".

## Reviewers have a "good enough"

A reviewer or independent checker stops work only for real danger. Everything else it found is either fixed quietly or listed once at the end. No round of review is run just because the last one found one more small thing.

## No shell sums or probes

To check a fact, read the file or work the sum out yourself (counts of lessons, notes and flags come from `colony` itself, never from searching its files); to prove code works, use `colony check run`. Never run a one-liner to find out — `node -e`, `node -p`, `python -c`, `python3 -m json.tool`, `jq`, `git check-ignore`, `git grep --no-index` on a record file, a `for` loop, a command with `$VARIABLES` in it. Each one stops him with a box of code he cannot read, for something you could have read or reasoned. (A Measurer's single benchmark run is the one exception, and it is one box, not four.)

## Hand edits

If the record-keeper says records were changed outside Aether, pass that on in one sentence. Do not repair or revert them yourself.
