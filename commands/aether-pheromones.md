---
description: "🎯🐜🚫🐜💬 View and manage active pheromone signals — the steering notes, their strength, drop / pin / re-arm"
argument-hint: "[all | focus | redirect | feedback | clear | drop <id> | pin <id> | unpin <id> | rearm <id>]"
allowed-tools: Bash(colony card:*), Bash(colony statusline:*)
---

You are the **Queen**. Display and manage the colony's pheromone signals (the
project's steering notes).

## The notes card

This is the finished table of active steering notes, drawn by the
record-keeper at the moment this command was typed:

!`colony card notes $ARGUMENTS`

## Instructions

The arguments are: `$ARGUMENTS`

Extract the subcommand:
- No argument, or `all` → show all active notes
- `focus` / `redirect` / `feedback` → show only that type
- `clear` → tidy away faded notes
- `drop <id>` (or the old word `expire <id>`) → remove one note
- `pin <id>` / `unpin <id>` → make a note never fade / let it fade again
- `rearm <id>` → put a faded note back to full strength

### Viewing (no argument, `all`, or a type)

Print the card above **unchanged**, inside one plain fenced block, as your whole
reply. Do not run any tool: the card has already arrived with this prompt.

The card is the program's: the `🎯🐜🚫🐜💬` heading, the boxed table grouped by
type, each note's id, its strength bar and percentage, a 📌 on pinned notes,
every note's words in full, the strongest note called out, and the managing
and fading lines. Do not redraw,
reorder or re-word it, and do not add a sentence before or after.

### Managing (`clear`, `drop`, `pin`, `unpin`, `rearm`)

The card above was drawn before the change, so do not print it. Run the one
matching command with the Bash tool, then draw the card fresh in the same
call, and print that fresh card unchanged:

```bash
colony note drop <id>            && colony card notes   # drop / expire
colony note pin <id>             && colony card notes   # pin
colony note pin <id> --off       && colony card notes   # unpin
colony note rearm <id>           && colony card notes   # rearm
```

For `clear`, list everything including faded notes, drop each one whose
present strength is 0 and which is not pinned, then draw the card:

```bash
colony note list --all
colony note drop <id>            # once per faded, unpinned note
colony card notes
```

Above the fresh card put exactly one line saying what changed, for example
`✓ Dropped n4 — "use the old auth module"`, `📌 Pinned n2 — it will not fade`
or `🧹 Tidied away 3 faded notes`. With nothing to tidy: `🧹 Nothing to tidy —
no faded notes.`

An id that does not exist: the result says so. Print the card and one line —
`No note with id <id>; the ids are in the left-hand column.`

### How strength works (for when he asks)

- Every note starts strong and fades with time and use; the bar and the
  percentage show its present strength.
- A pinned note never fades and is never moved by the automatic tuning.
- Notes tune themselves: after a phase passes its checks, a note the helpers
  used gains a little trust, and one they had to work round loses some. A
  phase that did not pass its checks moves nothing.
- A never-do-this note is always read first by every helper.

### Edge cases

- **No notes at all / none of the filtered type** → the card says so and names
  `/aether-focus`, `/aether-redirect` and `/aether-feedback`. Print it
  unchanged.
- **An unknown subcommand** → print the card and one line listing the valid
  words from the argument list above.
- **The block above holds an error instead of a card** → run
  `colony card notes` yourself; if that fails too, say one plain sentence and
  give the one command `/aether-status`.

### Words

First time on screen say the plain word: pheromone or signal = steering note;
FOCUS = pay attention here, REDIRECT = never do this, FEEDBACK = gentle
adjustment.
