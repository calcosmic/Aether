---
description: "🧹 Scan and remove test artifacts from colony data files — leftover test junk in Aether's own records, with a preview and a backup"
argument-hint: "[preview | undo]"
---

You are the **Queen Ant Colony**. Run the data cleaner to scan for and remove
test/synthetic artifacts from the colony's data files (Aether's own records for
this project, under `.colony/`).

The arguments are: `$ARGUMENTS`

- `preview` → Step 1 only; nothing is removed.
- Nothing → scan, back up, clean.

## Instructions

### Step 1: Scan

Run using the Bash tool with description "Scanning colony data for test artifacts...":

```bash
colony doctor --clean --preview
```

This shows what counts as junk, per record, without changing anything:
steering notes, lessons, flags, failure-log entries and helper records whose
text or source marks them as test or synthetic data (for example "test
signal", "example lesson", a helper named by a test run), plus entries that
are exact duplicates of one another.

Read the result:

- It has no `junk` field → this build has no cleaner. Say exactly
  `Cleaning is not available in this build yet; nothing was changed.` and end.
- Total is 0 → say `Colony data is clean. No artifacts found.` and end.
- Otherwise show the counts, one line per record that has any:

```
🧹 Test artifacts found: {total}
  - steering notes: {N}
  - lessons: {N}
  - flags: {N}
  - failure log: {N}
  - helper records: {N}
```

If he typed `preview`, add the first few items of each kind as the program
listed them, so he can see what would go, and end with one line:
`Run /aether-data-clean to remove them (a backup is taken first).`

### Step 2: Clean

He typed the command to have the junk removed, and the program backs every
record up before it removes anything, so carry straight on — no question.

Run using the Bash tool with description "Removing test artifacts...":

```bash
colony doctor --clean
```

### Step 3: Summary

Display the results, using only figures from the result:

```
Data Clean Complete
Removed {total} artifacts:
  - steering notes: {N} test notes
  - lessons: {N} test entries
  - flags: {N} test flags
  - failure log: {N} test entries
  - helper records: {N} test helper lines
💾 Backup taken first: {backup path}
↩️ To put them back: /aether-data-clean undo
Run /aether-status to verify colony state.
```

Leave out any line whose count is 0. `undo` typed → `colony doctor --clean
--undo`, then one line saying what was put back.

### What is never removed

- Anything he typed himself or approved: his steering notes, preferences,
  decisions and the charter.
- Lessons at proven strength, and anything already in the shared lessons.
- Check evidence, the event history, archived projects (chambers), dreams.
- Anything outside `.colony/`. This command never touches project files.

If the preview lists something that is plainly real work and not junk, leave
it: run the clean with `--keep <id>` for each such item and say in one line
which items you kept and why.

### Rules

- Report only what the result says; never state a count or a backup path the
  result did not give.
- If `ok` is false, say what went wrong in one plain sentence using the
  `error` text, and that nothing was removed.
- Damaged or hand-edited records are a different job: `/aether-medic`.
