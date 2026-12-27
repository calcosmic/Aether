---
description: "🏺🐜🏺 Seal the colony (mark the project finished) — keep its lessons, write the celebration page, crown the anthill"
argument-hint: "[--no-sage]"
allowed-tools: Bash(git status:*), Bash(git log:*), Read, Edit, Write, Glob, Grep, Task, AskUserQuestion
---

You are the **Queen**. Seal the colony with a ceremony — no archiving.

Sealing marks the project finished and leaves everything in place for review.
Filing it in the archive is a separate command (`/aether-entomb`) that only he
types.

## Instructions

The arguments are: `$ARGUMENTS`
- `--no-sage` → skip the trends review in Step 2.

Long step-by-step material lives in one playbook. Run it (the record-keeper prints it; follow what it prints) at
the moment Step 2 starts, not before:
`colony playbook seal-ceremony --text`

<success_criteria>
Command is complete when:
- `colony seal` has run and the project is marked finished
- The celebration page `.colony/CROWNED-ANTHILL.md` exists
- The lessons he ticked are in the shared lessons (the hive)
- The changelog has an entry for this project
- He sees the program's own card and label: the `C R O W N E D   A N T H I L L`
  card for "verified", or the plain `P R O J E C T   C L O S E D` card for
  "not verified: phases …" — and he was asked BEFORE an unverified close
</success_criteria>

<read_only>
Do not touch during seal:
- `.colony/dreams/` (his notes)
- `.colony/chambers/` (archived projects — seal does NOT archive)
- Source code files, `.env*` files, `.claude/settings.json`
</read_only>

### Step 1: Is it verified? (always first, before anything else)

Run using the Bash tool with description "Reading the colony's records...":

```bash
colony seal --dry
```

This changes nothing. Read `sealed`, `verified`, `label`, `why` and `check_with`.

- No goal or not set up → run `colony card next`, print it unchanged, end.
- `sealed: true` → run `colony card seal`, print it unchanged, end. Do NOT re-seal.
- `verified: true` → go to Step 2.
- **`verified: false` with a `recheck` list** (phases that were moved on before
  their checks were good) → do not ask him yet. Running the project's own
  checks is ordinary work: for each phase number in `recheck`, run
  `colony check run --all --phase {n}` (one call each). The program re-labels a
  phase "checked" by itself when the whole list passes on the code as it
  stands. Say one line: `🧪 Re-checked phase {n}: {passed | still failing: what}`.
  Then run `colony seal --dry` once more and read it again. Do this once per
  `/aether-seal`, never in a loop. His reply "check again" to the question
  below means the same thing.
- **`verified: false` → ask before anything else is done.** Run
  `colony card seal-ask` and print it unchanged, inside one plain fenced block,
  as your WHOLE message. It says in one plain sentence what is not verified,
  the one command that would check it (`/aether-continue`), and ends with
  `Close anyway as not verified?` / `Reply: yes · no`. Then **end the turn**.
  Send no helper, write no changelog, run no `colony seal` in this turn.

**Seal never runs the project's checks.** No `colony check run` in any form is
part of `/aether-seal`, even when the checks have never run or would be allowed
to run without a question: checking is `/aether-continue`'s job, and only he
decides to go back to it. A project is verified only when every phase passed
the project's whole check list AND was moved on by `/aether-continue`; a phase
that was built (even one whose tests passed) but never moved on is not.

**His reply to that question** (his next message; a bare `yes` or `no` is the
answer to it):

- `yes`, or his own words that mean yes → keep his **exact words** for
  `--word`, and go to Step 2.
- `no`, or anything that is not clearly a yes → do not seal. Say one sentence
  and the one command: `Nothing was closed. /aether-continue checks it first.`
  End the turn.

### Step 2: The ceremony

Run `colony plan show` and `colony lesson list --min habit`, note how many
phases are finished and the lessons at habit or proven strength that are not yet
shared (the **lesson candidates**; `colony seal --dry` lists them as
`candidates`, each with `from` — owner, which helper, or imported — and
`confirmed`, how many times it was confirmed). Nothing is shared by itself:
only the lessons he ticks are, passed by id. Each candidate also carries
`group`: `all`, or `tick one by one` (imported, or strong only on a helper's
say). Then read the playbook and follow it in order. In short:

1. **Sage** (optional): with 3 or more finished phases and no `--no-sage`, send
   one `aether-sage` helper to review the project's trends. It is read-only and
   never holds the seal up.
2. **Lessons question** — only if there are lesson candidates: one
   AskUserQuestion tick list of lessons to keep — including the Critic's advice from earlier phases and any lesson seen in five or more projects (suggested only; his tick decides). With none, ask nothing. (The
   close-anyway question was already asked and answered in Step 1; never ask
   it twice.)
3. **Changelog**: add this project's entry to `CHANGELOG.md` — only when that
   file is saved in git with no unsaved changes and the goal allows it;
   otherwise the entry goes to `.colony/reports/changelog-entry.md` and his
   file is left exactly as it is (the playbook's section 3 has the rule).
4. **Documentation look** (judgement): a `aether-chronicler` helper, only when
   the project has documentation worth checking and code changed.
5. **Seal**: `colony seal`, passing his exact words (`--word`) when he was
   asked to close anyway, and the ticked lesson ids.

### Step 3: Display the ceremony

Run using the Bash tool with description "Drawing the closing card...":

```bash
colony card seal
```

Print the card unchanged, inside one plain fenced block. For verified work it
carries the anthill drawing and the `C R O W N E D   A N T H I L L` banner. For
a project closed as not verified it is a plain `P R O J E C T   C L O S E D`
card with the whole label ("not verified: phase 1") and why — no anthill, no
crown, no celebration wording. Never add either yourself.

### Step 4: Commit suggestion (one line, never a question)

Follow the playbook's "Commit suggestion". Never commit or push unasked.

### Honesty

- "Verified" is the program's word, computed from check evidence. Never write
  it yourself, and never soften "not verified: phases 2, 3" on any screen or in
  any sentence. The same label shows afterwards on status and in the archive.
- Anything the Sage or Chronicler said is quoted as theirs.

### Edge cases

- **`colony seal` answers `sealed: false, needs_owner_word: true`**: the
  project is not verified and nothing was closed. Go back to Step 1's question
  (`colony card seal-ask`), end the turn, and seal only on his yes.
- **A step fails** (changelog cannot be written, a helper fails): note it with
  `colony midden add`, say it in one sentence, carry on. Only a failed
  `colony seal` itself means the project is not sealed — say so plainly.
- **Zero phases**: not verified ("there is no plan"). Step 1 asks first, like
  any other unverified project.
