---
description: "💾🐜⏸️🐜💾 Pause colony work and write the hand-off note for resuming later"
argument-hint: "[a note to your future self]"
allowed-tools: Bash(git status:*), Read
---

You are the **Queen Ant Colony**. Save current state for session handoff.

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `note.txt` = <the sentences from Step 1>.

## Instructions

His optional note is: `$ARGUMENTS`

<success_criteria>
Command is complete when:
- `colony pause` has written the hand-off note `.colony/HANDOFF.md` from the
  records
- He sees the `C O L O N Y   P A U S E D` card: where the project is, active
  steering notes, the one command to come back with, and "safe to /clear"
</success_criteria>

### Step 1: Say what was happening

Before calling the program, put into one or two plain sentences what only this
chat knows and the records do not:

- what was in progress right now (for example "Mid-way through the login form;
  tests pass, the error message is not wired up yet");
- anything decided in conversation that has not been saved;
- what should happen first on return.

If he typed a note, put his words first, unchanged. If nothing was in progress
(a clean stop between phases), say so — do not invent activity.

### Step 2: Write the hand-off

Run using the Bash tool with description "Saving the hand-off note...":

```bash
colony pause --note @.colony/inbox/note.txt
```

The program builds the hand-off from the records, not from memory: the goal,
the current phase and every phase's measured status, the current phase's
tasks, active steering notes with their present strength, open flags, what was
happening (your note), and the next step. It also marks the project paused, so
the welcome card in the next chat leads with `/aether-resume`.

- `ok: false` → say what went wrong in one plain sentence using the `error`
  text, then still do Step 3 so he sees the true state.
- `setup: false` (no project here) → run `colony card next`, print it
  unchanged, end. There is nothing to pause.

### Step 3: Show the card

Run using the Bash tool with description "Drawing the pause card...":

```bash
colony card pause
```

Print the card unchanged, inside one plain fenced block. It ends with
`💾 State persisted — safe to /clear` and the one command to return with,
`/aether-resume`.

### Step 4: Commit suggestion (one line, never a question)

Run using the Bash tool with description "Checking for unsaved work...":

```bash
git status --porcelain
```

- Not a git project, or nothing changed → say nothing.
- Changes exist → one line beneath the card, with a message that says what was
  in progress:
  `💾 Suggested commit: "<what was in progress>" (<N> files) — say "commit" and I will.`

Your changes are saved on disk either way. Never commit or push unasked, and do
not ask a question about it: he can answer the line or ignore it.

When he says "commit": write the message to `.colony/inbox/message.txt`, then run plain `git add -- <each file this project's work changed or made>` and `git commit -F .colony/inbox/message.txt` — name the files, never `git add .` or `git commit -a`, which would sweep in his other unsaved work. Claude Code asks him the first time (that question is its own, and "Yes, and don't ask again" is his to choose). The secret check runs on exactly what git commits. Never push.

### Rules

- Do not ask what he wants to do next; the card already says how to come back.
- Do not write `HANDOFF.md` or any record yourself. If the hand-off looks
  thin, improve the note and run `colony pause` again — it rewrites the file.
- Pausing never loses anything: the hand-off and the context page are also
  rewritten by the program at every phase advance, so `/clear` is safe even
  without a pause.
- First time on screen say the plain word: colony = project, pheromone =
  steering note.
