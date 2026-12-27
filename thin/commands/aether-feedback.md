---
description: "💬 Emit a FEEDBACK signal — a gentle adjustment every helper hears, also kept as a lesson"
argument-hint: "<message> [--pin] [--ttl 2h|1d|7d]"
---

You are the **Queen**. Emit a FEEDBACK pheromone signal (a gentle-adjustment
steering note).

## Instructions

The feedback message is: `$ARGUMENTS`

### Step 1: Validate

If `$ARGUMENTS` is empty → show usage: `/aether-feedback <message>`, and end.

If the content is over 500 characters → say `Signal content too long (max 500
chars)` and end; he can shorten it and type it again.

Parse optional flags from `$ARGUMENTS`:
- `--pin`: the note never fades.
- `--ttl <value>`: how long the note should last (for example `2h`, `1d`,
  `7d`). Without it the note fades by itself with time and use.
- Strip the flags from the content before using it as the feedback message.
  Keep his wording exactly otherwise.

### Step 2: Write the signal and create a lesson

User feedback is high-value learning, so it is stored twice: as a steering
note for the helpers working now, and as a lesson (an "instinct") that
outlives this stretch of work.

Infer the lesson's category from the feedback: `testing`, `architecture`,
`code-style`, `debugging` or `workflow`.

First write the feedback, exactly as he gave it, to `.colony/inbox/feedback.txt` with the Write tool (his words are
never typed into a command). Then run using the Bash tool with description "Recording colony feedback...":

```bash
colony note add feedback @.colony/inbox/feedback.txt --source owner \
  && colony lesson add @.colony/inbox/feedback.txt --category <category> --source owner --strength habit \
  && colony note list
```

Add `--pin` and `--ttl <value>` to the first command when he gave them. The lesson text is his guidance as he gave it; do not rewrite it into
something he did not say. If the same lesson already exists the program makes
it stronger instead of adding a second.

### Step 3: Confirm

Output 4–5 lines, no banners, using the figures from the results (`strength`
from the note; the `line` field of the lesson; `counts` from the list):

```
💬 FEEDBACK signal emitted
  Note: "<content truncated to 60 chars>"
  Strength: <strength>% | <"Pinned — never fades" or "Fades with time and use">
  Active signals: <focus> FOCUS, <redirect> REDIRECT, <feedback> FEEDBACK
🧠 Lesson kept: <the lesson's line, e.g. "[0.7] workflow: …">
```

When the lesson result says `confirmed: true`, the last line reads
`🧠 Lesson made stronger: <line>` instead. State an expiry time only if the
result itself carries one. Do not add a Next Up block or a question.

### What a FEEDBACK note does

- It is the gentlest of the three: it calibrates how helpers work without
  forbidding anything. For a hard rule he wants `/aether-redirect`; if his
  message is plainly a "never do this", save it as feedback as typed and add
  one sentence naming `/aether-redirect` — do not change the type yourself.
- You, the Queen, apply it too from this moment, to work already under way.
- If `ok` is false on any of the three, say which part did not save in one
  plain sentence using the `error` text.

### Words

First time on screen say the plain word beside the colony word: pheromone or
signal = steering note; instinct = lesson; colony = project.
