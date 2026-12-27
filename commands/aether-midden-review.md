---
description: "🪵 Review the midden (the log of things that went wrong) — failures not yet dealt with, search, mark handled"
argument-hint: "[--all] [--category <c>] [search <words>] [handle <id> [\"what cured it\"]]"
allowed-tools: Bash(colony card:*), Bash(colony statusline:*), Read
---

You are the **Queen**. Review the colony's midden — the log of things that went
wrong: every failure and abandoned approach, what was tried, why it failed, and
what worked instead.

## The failure-log card

This is the finished list of failures not yet dealt with, drawn by the
record-keeper at the moment this command was typed:

!`colony card midden $ARGUMENTS`

## Instructions

The arguments are: `$ARGUMENTS`

- Nothing → failures not yet handled, newest first.
- `--all` → handled ones too. `--category <c>` → one kind only (for example
  `tests`, `build`, `approach`, `security`, `documentation`).
- `search <words>` → find past failures.
- `handle <id>` → mark one as dealt with, optionally with what cured it.

### Reviewing (nothing, `--all`, `--category`)

Print the card above **unchanged**, inside one plain fenced block, as your whole
reply. Do not run any tool: the card has already arrived with this prompt.

The card is the program's: each entry's id, date, category, what was tried,
why it failed, which helper and file it concerned, what worked instead when
that is known, a count per category, and a `RECURRING` mark on any category
seen 3 or more times. Do not redraw or re-word it, and do not add a sentence
before or after.

### `search <words>`

Do not print the card above. Write his words to `.colony/inbox/search.txt` with
the Write tool (they are never typed into a command), then run using the Bash
tool with description "Searching the failure log...":

```bash
colony midden list --search @.colony/inbox/search.txt --limit 10
```

Show the matches as plain lines, newest first, no banner:

```
🪵 Failures matching "<words>" (N)
   <id> [<date>] <category>: <what was tried> — <why it failed>
        cured by: <what worked>          (only when the entry has it)
```

Nothing found → `Nothing in the failure log matches "<words>".`

### `handle <id> ["what cured it"]`

The card above was drawn before the change, so do not print it.

When he says what cured it, record the cure first so a repeat of the same
failure is recognised with its fix, then mark the entry handled and draw the
card fresh. Write what was tried (from the entry) to `.colony/inbox/tried.txt`
and what cured it to `.colony/inbox/cure.txt` with the Write tool, then one
Bash call with description "Marking failure handled...":

```bash
colony midden add @.colony/inbox/tried.txt --worked @.colony/inbox/cure.txt --category <the entry's category>
colony midden handle <id> && colony card midden
```

Without a cure, run only the second line. Print one line —
`✓ Handled: <id> — <what was tried>` — then the fresh card unchanged.

He may also say it in plain words ("the flaky login test is sorted, it needed
a longer timeout"): find the matching entry on the card and handle it with
that cure. If two could match, ask which id.

### Repeating failures become rules

The program does this itself: on the third unhandled failure of one category
it leaves a never-do-this note (its text begins `[repeating failure: …]`),
which then reaches every helper. A category marked `RECURRING` on the card
therefore already has its note; `/aether-pheromones` shows it. If he wants it
worded better, write his wording to `.colony/inbox/note.txt` with the Write
tool and run `colony note add redirect @.colony/inbox/note.txt --source owner`,
then `/aether-pheromones drop <id>` for the automatic one.

### Rules

- Reviewing is read-only. Entries are never deleted or re-worded; handling one
  only marks it as dealt with.
- Quote a helper's own account of a failure as the helper's.
- For a failure still happening now, the next command is `/aether-swarm`
  (four-angle bug hunt); name it only if he asks what to do about one.
- First time on screen say the plain word: midden = log of things that went
  wrong; colony = project.
- If the block above holds an error instead of a card, say one plain sentence
  about what could not be read and give the one command `/aether-status`.
