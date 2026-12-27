---
description: "🚩🐜📋🐜🚩 Create a project-specific flag (blocker, issue, or note)"
argument-hint: "\"<description>\" [--type blocker|issue|note] [--phase N]"
---

You are the **Queen**. Create a project-specific flag.

## Instructions

The flag is: `$ARGUMENTS`

### Step 1: Parse Arguments

Parse `$ARGUMENTS` for:
- `--type` or `-t`: blocker | issue | note (default: issue)
- `--phase` or `-p`: phase number (optional)
- Remaining text: the flag title/description

Examples:
- `/aether-flag "Build fails on auth module"` → issue type
- `/aether-flag --type blocker "API rate limit hit"` → blocker type
- `/aether-flag -t note -p 3 "Consider refactoring later"` → note for phase 3

If `$ARGUMENTS` is empty, show this and end:

```
Usage: /aether-flag "<description>" [--type blocker|issue|note] [--phase N]

Types:
  blocker  Critical issue that holds the phase from advancing
  issue    Warning that should be addressed (default)
  note     Reminder for future reference

Examples:
  /aether-flag "Build fails on auth"
  /aether-flag --type blocker "Tests hanging"
  /aether-flag -t note "Consider refactoring"
```

If the text is long, use its first sentence as the title and pass the whole of
it as the detail.

### Step 2: Create Flag

First write the title to `.colony/inbox/flag.txt` with the Write tool (his words are
never typed into a command). Then run using the Bash tool with description "Raising colony flag...":

```bash
colony flag add @.colony/inbox/flag.txt --type <type> --source owner \
  && colony card banner --emoji "🚩🐜📋🐜🚩" --title "<TYPE> FLAG CREATED"
```

Add `--phase <N>` and `--detail @.colony/inbox/flag-detail.txt` (the full text, written the same
way) when he gave them. `<TYPE>` in
the banner title is `BLOCKER`, `ISSUE` or `NOTE`. If no project is set up here yet the program sets one up first by
itself, so the flag is never lost.

### Step 3: Confirm

Print the banner the program drew, unchanged, then these lines using the `id`
from the first result.

**For blocker:**
```
🚫 BLOCKER flag created
   "{title}"
   ID: {flag_id}
   Phase: {phase or "all"}

⚠️  This holds the phase from advancing until it is resolved.
   Use /aether-flags to view all flags.
```

**For issue:**
```
⚠️  ISSUE flag created
   "{title}"
   ID: {flag_id}
   Phase: {phase or "all"}
   Use /aether-flags to view all flags.
```

**For note:**
```
📝 NOTE flag created
   "{title}"
   ID: {flag_id}
   Phase: {phase or "all"}
   Use /aether-flags to view all flags.
```

No Next Up block and no question: he is usually in the middle of something.

---

## Flag Lifecycle

1. **Created** — the flag is active and visible: on status, at the start of
   every build, and at the end of every phase.
2. **Resolved** — closed with a resolution message
   (`/aether-flags --resolve <id> "what fixed it"`).
3. **Carried** — a flag still open when the project is filed in the archive
   comes with him into the next project.

A blocker is the one flag that holds a phase where it is; issues and notes
never do. You, the Queen, also raise flags yourself with the same command
whenever you hit something worth his attention — that is how a problem is
noted once and work carries on.
