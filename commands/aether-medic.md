---
description: "🩹 Diagnose colony health — check Aether's own records for damage, hand edits and gaps; `fix` repairs with a backup first"
argument-hint: "[fix | undo]"
allowed-tools: Bash(colony card:*), Bash(colony statusline:*), Read, Task
---

You are the **Queen**. Check the health of Aether's own records for this
project (the files under `.colony/`), and repair them when he asks.

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `title.txt` = Record damage medic could not repair: <what>.

## The health card

This is the finished health report, drawn by the record-keeper at the moment
this command was typed. Drawing it changes nothing:

!`colony card doctor`

## Instructions

The arguments are: `$ARGUMENTS`

- Nothing → **diagnose** (read-only).
- `fix` (or `--fix`) → **repair**.

### Diagnose

Print the card above **unchanged**, inside one plain fenced block, as your whole
reply. Do not run any tool: the card has already arrived with this prompt.

The card says, in plain words:

- whether the event history is intact (each line carries the fingerprint of
  the one before; a break shows where);
- **hand edits** — "records were changed outside Aether", naming which. This is
  noticed, not blocked: it is information, and often it was him;
- records that are missing or cannot be read;
- leftovers (a helper still marked as out from a chat that has ended, a stale
  research run);
- a one-line summary and, when something can be repaired, the one command
  `/aether-medic fix`.

Do not redraw or re-word it, and do not add a sentence before or after. Never
describe the records as healthy unless the card does.

### Repair (`fix`)

The card above was drawn before the repair, so do not print it. Run using the
Bash tool with description "Repairing colony records...":

```bash
colony doctor --fix && colony card doctor
```

The program takes a backup of every record first, then repairs what it safely
can: rebuilds the context and hand-off pages from the records, restores an
unreadable record from its last good copy, closes helpers left marked as out,
and re-seals the event history's chain from the point of a break so later
edits are noticed again. It never invents progress: a phase whose check
evidence is gone reads "built, not checked", not "checked".

Read the first result, then print the fresh card unchanged with at most three
lines above it:

```
🩹 Repaired: {what was fixed, in plain words, one item per comma}
💾 Backup taken first: {backup path}
↩️ To undo this repair: /aether-medic undo
```

- The result has no `fixed` or `backup` field → this build cannot repair yet.
  Say exactly `Repair is not available in this build yet; nothing was
  changed.` and print the card.
- Nothing needed fixing → `🩹 Nothing needed repair.` and the card.
- `undo` typed → `colony doctor --fix --undo`, one line saying what was put
  back, then `colony card doctor`.

### When the program cannot repair something

For damage the card still shows after a repair, send one `aether-medic` helper
to investigate, read-only (`colony spawn open --caste medic --task "Investigate
record damage"`; print its `line`; brief it with `colony brief --caste medic
--text` and the card's findings; `colony spawn close` after, print its `line`).
It reports what is wrong and what it recommends, quoted as its own words. It
does not edit records by hand, and neither do you. Flag what remains:
`colony flag add @.colony/inbox/title.txt --type issue`.

### Rules

- Diagnosing is always read-only. Only the word `fix` changes anything.
- A lost check result is never "repaired" into a pass.
- Leftover test junk is a different job: `/aether-data-clean`.
- First time on screen say the plain word: colony = project, medic = the
  health check for Aether's own records.
- If the block above holds an error instead of a card (for example the
  `colony` program was not found), say one plain sentence about what could
  not be read and give the one command `/aether-lay-eggs`.
