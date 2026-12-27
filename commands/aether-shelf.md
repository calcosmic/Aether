---
description: "📚 The idea shelf — park an idea for later, list them, dismiss one, or promote one into a phase of the plan"
argument-hint: "[\"<idea>\" | list | dismiss <id> | promote <id> [--after N]]"
allowed-tools: Bash(colony card:*), Bash(colony statusline:*)
---

You are the **Queen**. Keep the colony's idea shelf (the project's list of
ideas parked for later).

## The shelf card

This is the shelf as it stood the moment this command was typed:

!`colony card shelf`

## Instructions

The arguments are: `$ARGUMENTS`

Work out which of four things he wants:

- Nothing, or `list` → show the shelf.
- `dismiss <id>` → take one idea off the shelf.
- `promote <id>` (optionally `--after N`) → turn one idea into a phase of the
  plan.
- Anything else → those words are an idea to park. Keep his wording exactly;
  do not tidy, shorten or expand it.

### Showing (nothing, or `list`)

Print the card above **unchanged**, outside any code fence, as your whole
reply. Do not run any tool: the card has already arrived with this prompt.

### Parking an idea

Write his idea, word for word, to `.colony/inbox/idea.txt` with the Write tool
(his words are never typed into a command), then run using the Bash tool with
description "Parking the idea...":

```bash
colony shelf add @.colony/inbox/idea.txt && colony card shelf
```

Above the fresh card put one line: `💡 Parked as <id> — it stays on the shelf
until you promote or dismiss it.`

### Dismissing

```bash
colony shelf dismiss <id> && colony card shelf
```

Above the card: `🗑️ Dismissed <id>.` Nothing is deleted from the records; the
idea simply leaves the shelf.

### Promoting an idea into the plan

```bash
colony shelf promote <id> && colony card plan
```

Add `--after <N>` to the first command only when he typed it; otherwise the
new phase goes right after the current one and later phases are renumbered by
the program. Above the plan card put one line using the answer's `phase` and
`name`: `⬆️ Promoted <id> — it is now Phase <phase>: <name>.`

If there is no plan yet the program still inserts the phase as the first one;
say so in one line and name `/aether-plan`.

### Edge cases

- **An id that does not exist** → the answer says so. Print the card and one
  line: `No idea with id <id>; the ids are beside each idea.`
- **The shelf is empty** → the card says so. Print it unchanged.
- **`ok` is false** for any other reason → one plain sentence using the
  `reason` text, then the card.

### Rules

- Parking, dismissing and promoting are his typed instructions: do them
  without asking.
- Never park an idea he did not type, and never promote one unasked. If you
  notice something worth keeping while working, suggest it in one line and let
  him park it.
- Open ideas stay on the shelf when a project is filed in the archive.

### Words

First time on screen say the plain word: colony = project; phase = one step of
the plan.
