---
description: "🚫 Emit a REDIRECT signal — a hard never-do-this steering note every helper must obey"
argument-hint: "<pattern to avoid> [--pin] [--ttl 2h|1d|7d]"
---

You are the **Queen**. Emit a REDIRECT pheromone signal (a "never do this"
steering note).

## Instructions

The pattern to avoid is: `$ARGUMENTS`

### Step 1: Validate

If `$ARGUMENTS` is empty → show usage: `/aether-redirect <pattern to avoid>`,
and end.

If the content is over 500 characters → say `Redirect content too long (max 500
chars)` and end; he can shorten it and type it again.

Parse optional flags from `$ARGUMENTS`:
- `--pin`: the note never fades.
- `--ttl <value>`: how long the note should last (for example `2h`, `1d`,
  `7d`). Without it the note fades by itself with time and use.
- Strip the flags from the content before using it as the pattern. Keep his
  wording exactly otherwise; do not soften a "never" into a "prefer not to".

### Step 2: Write the signal

First write the content, exactly as he gave it, to `.colony/inbox/redirect.txt` with the Write tool (his words are
never typed into a command). Then run using the Bash tool with description "Setting colony redirect...":

```bash
colony note add redirect @.colony/inbox/redirect.txt --source owner && colony note list
```

Add `--pin` and `--ttl <value>` to the first command when he gave them.

The record-keeper stores the note, refreshes the project's context page, and
from then on puts it **first** in every helper's briefing, ahead of every
other steering note. If no project is set up here yet it sets one up first by
itself, so the note is never lost.

### Step 3: Confirm

Output 3–4 lines, no banners, using the figures from the two results (`id` and
`strength` from the first; `counts` from the second):

```
🚫 REDIRECT signal emitted
  Avoid: "<content truncated to 60 chars>"
  Strength: <strength>% | <"Pinned — never fades" or "Fades with time and use">
  Active signals: <focus> FOCUS, <redirect> REDIRECT, <feedback> FEEDBACK
```

State an expiry time only if the result itself carries one. Do not add a Next
Up block or a question: he is usually in the middle of something else.

### What a REDIRECT note does

- It is the strongest of the three steering notes: a hard constraint. Every
  helper is told not to do this, and you, the Queen, follow it too from this
  moment — including for work already under way in this chat.
- If work in progress already goes against it, say so in one sentence and put
  it right as part of the current job; do not stop to ask.
- Its strength fades unless pinned. A rule meant to last should be typed with
  `--pin`. `/aether-pheromones` shows, drops, pins and re-arms notes.
- If `ok` is false, say what went wrong in one plain sentence using the
  `error` text. Nothing else.

### Words

First time on screen say the plain word beside the colony word: pheromone or
signal = steering note; colony = project.
