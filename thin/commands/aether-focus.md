---
description: "🎯 Emit a FOCUS signal — a steering note telling every helper to pay attention here"
argument-hint: "<area> [--pin] [--ttl 2h|1d|7d]"
---

You are the **Queen**. Emit a FOCUS pheromone signal (a "pay attention here"
steering note).

## Instructions

The focus area is: `$ARGUMENTS`

### Step 1: Validate

If `$ARGUMENTS` is empty → show usage: `/aether-focus <area>`, and end.

If the content is over 500 characters → say `Focus content too long (max 500
chars)` and end; he can shorten it and type it again.

Parse optional flags from `$ARGUMENTS`:
- `--pin`: the note never fades.
- `--ttl <value>`: how long the note should last (for example `2h`, `1d`,
  `7d`). Without it the note fades by itself with time and use.
- Strip the flags from the content before using it as the focus area. Keep his
  wording exactly otherwise; do not tidy or expand it.

### Step 2: Write the signal

First write the content, exactly as he gave it, to `.colony/inbox/focus.txt` with the Write tool (his words are
never typed into a command). Then run using the Bash tool with description "Setting colony focus...":

```bash
colony note add focus @.colony/inbox/focus.txt --source owner && colony note list
```

Add `--pin` and `--ttl <value>` to the first command when he gave them.

The record-keeper stores the note, refreshes the project's context page, and
from then on puts the note into every helper's briefing. If no project is set
up here yet it sets one up first by itself, so the note is never lost.

### Step 3: Confirm

Output 3–4 lines, no banners, using the figures from the two results (`id` and
`strength` from the first; `counts` from the second):

```
🎯 FOCUS signal emitted
  Area: "<content truncated to 60 chars>"
  Strength: <strength>% | <"Pinned — never fades" or "Fades with time and use">
  Active signals: <focus> FOCUS, <redirect> REDIRECT, <feedback> FEEDBACK
```

State an expiry time only if the result itself carries one. Do not add a Next
Up block or a question: he is usually in the middle of something else.

### What a FOCUS note does

- Every helper sent from now on is told to give this area extra care. It
  guides attention; it does not forbid anything (that is `/aether-redirect`).
- Its strength fades unless pinned. `/aether-pheromones` shows every note with
  its strength bar, and can drop, pin or re-arm one.
- If `ok` is false, say what went wrong in one plain sentence using the
  `error` text. Nothing else.

### Words

First time on screen say the plain word beside the colony word: pheromone or
signal = steering note; colony = project.
