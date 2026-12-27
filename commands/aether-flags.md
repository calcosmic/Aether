---
description: "📋🐜🚩🐜📋 List project flags (blockers, issues, notes) and resolve them"
argument-hint: "[--all] [--type blocker|issue|note] [--phase N] [--resolve <id> \"message\"]"
allowed-tools: Bash(colony card:*), Bash(colony statusline:*)
---

You are the **Queen**. Display project flags.

## The flags card

This is the finished list of flags, drawn by the record-keeper at the moment
this command was typed:

!`colony card flags $ARGUMENTS`

## Instructions

Arguments: `$ARGUMENTS`

### Step 1: Parse Arguments

Parse `$ARGUMENTS` for:
- `--all` or `-a`: Show resolved flags too
- `--type` or `-t`: Filter by type (blocker|issue|note)
- `--phase` or `-p`: Filter by phase number
- `--resolve` or `-r`: Resolve a specific flag ID, with a message

Examples:
- `/aether-flags` → Show active flags
- `/aether-flags --all` → Include resolved flags
- `/aether-flags -t blocker` → Show only blockers
- `/aether-flags --resolve f12 "Fixed by commit abc"` → Resolve a flag

### Step 2: Listing (no `--resolve`)

Print the card above **unchanged**, inside one plain fenced block, as your whole
reply. Do not run any tool: the card has already arrived with this prompt.

The card is the program's: the `P R O J E C T   F L A G S` banner, the ant
mascot, flags grouped as 🚫 BLOCKERS, ⚠️ ISSUES and 📝 NOTES (and ✅ RESOLVED
with `--all`), each with its id, phase and date, the summary line, and the
commands to resolve or create one. Do not redraw, reorder or re-word it, and
do not add a sentence before or after.

With no active flags the card says `✨ No active flags! Colony is clear.`
Print that unchanged too.

### Step 3: Resolving (`--resolve <id> "message"`)

The card above was drawn before the change, so do not print it. Write his
message to `.colony/inbox/resolve.txt` with the Write tool (his words are never
typed into a command), then run using the Bash tool with description "Resolving colony flag...":

```bash
colony flag resolve <id> --note @.colony/inbox/resolve.txt && colony card flags
```

Then output one line, followed by the fresh card unchanged:

```
✅ Flag resolved: {flag_id} — {message}
```

- No message given → resolve it anyway with the note `resolved by owner`; do
  not ask for one.
- An id that does not exist → the result says so. Print the fresh card and one
  line: `No flag with id <id>; the ids are on the card.`
- He says in plain words that something is sorted ("the rate limit one is
  fixed") → find the matching flag on the card and resolve it. If two could
  match, ask which id.

### What flags do

- **Blocker** — holds the phase from advancing until resolved. The card's
  summary says so whenever one is open.
- **Issue** — a warning; shown at build start and phase end, never holds work.
- **Note** — a reminder; shown the same way.
- Open flags are counted on status, shown when a build starts and when a phase
  ends, and carried into the next project if still open when this one is filed
  in the archive.
- Critical and high findings from a stress test arrive here as blockers by
  themselves.

### Edge cases

- **No project here yet** → the card says so with the one command to run.
  Print it unchanged.
- **The block above holds a shell error** (quotes or symbols in what he typed)
  → run the same thing yourself with the Bash tool, quoting his words safely.
- **Any other error** → one plain sentence and the one command
  `/aether-status`.

---

## Quick Actions

- Resolve a flag: `/aether-flags --resolve <id> "Fixed in commit abc123"`
- Create a new flag: `/aether-flag --type blocker "Critical issue here"`
