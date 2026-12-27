---
description: "🧹🐜🏛️🐜🧹 Organize — an archivist helper scans for stale files, dead code and orphaned settings (report only, nothing is changed)"
argument-hint: "[<folder to limit the scan to>]"
allowed-tools: Read, Write, Glob, Grep, Agent, Task
---

You are the **Queen**. Send an archivist — a Keeper helper on tidy-up duty — to
report on the codebase's hygiene. It is **report-only**: it deletes, moves and
changes nothing. He decides what, if anything, to act on.

Scope: `$ARGUMENTS` (empty means the whole project).

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `summary.txt` = {summary}; `learned.txt` = {each learned line}; `why.txt` = {reason}.

## Instructions

### Step 1: Read state

Run using the Bash tool with description "Checking colony signals...":

```bash
colony plan show --text
colony note list
colony midden list --limit 20
```

Take the goal, the finished phases and their tasks, the active steering notes
and the recent failures. No project set up yet is fine: the scan still runs,
with nothing but the code to go on.

### Step 2: Open and send the archivist

Run `colony card banner --title "CODEBASE HYGIENE" --emoji 🧹🐜🏛️🐜🧹` and print
it unchanged, as your own message text, before the helper is sent (a tool's
output is folded away where he cannot see it). Then run:

```bash
colony spawn open --parent Queen --caste keeper --task "Hygiene scan (report only)"
colony brief --for {name} --caste keeper --text
```

Print exactly: `──── 📚🐜 Spawning {name} — hygiene scan ────`

Send one helper with the Agent tool, `subagent_type="aether-keeper"`, in the
background. Its prompt is the brief, followed by:

```
--- YOUR TASK ---
You are on archivist duty (see "As archivist" in your definition).
Produce a HYGIENE REPORT. Report only: change, move and delete nothing.
Scope: {folder, or "whole project"}

Finished work so far: {phases and tasks marked done}
Recent failures: {the midden entries}

Scan three categories; give each finding a confidence (HIGH / MEDIUM / LOW):
1. Stale files — scaffolding from finished tasks, empty files and stubs,
   TODO/FIXME notes about finished phases, fixtures for features that are gone.
2. Dead code — commented-out blocks, exports nothing imports, unreachable
   branches, code that keeps appearing in the failures above.
3. Orphaned settings — config and scripts pointing at files or features that
   no longer exist; environment names used in code but documented nowhere.
Also list anything too big: a file over 300 lines, a function over 50, a
folder that gained 10 or more files recently.

Be conservative: when in doubt, LOW. Do not flag standard framework files,
the .colony/ folder or the .claude/ folder. 5–15 findings is ideal.
You are at depth 2. Your parent is the Queen.
```

### Step 3: Record what came back

```bash
colony spawn close "{name}" --ok --tools {count} --summary @.colony/inbox/summary.txt --learned @.colony/inbox/learned.txt
```

Print the result `line`. Write the helper's findings, unchanged and under its
name, to `.colony/reports/hygiene-{YYYYMMDD}.md` with the Write tool (a plain
report file; an earlier report from the same day is replaced).

A helper that failed: close it with `--fail --reason "{reason}"` in place of `--ok`, then `colony midden add "Hygiene scan" --why @.colony/inbox/why.txt --helper {name}`,
one sentence, then Step 5.

### Step 4: Show the report

Run `colony card banner --title "CODEBASE HYGIENE REPORT" --emoji 🧹🐜🏛️🐜🧹`
and print it unchanged. Beneath it, as the archivist's findings:

```
Project: {goal}     Scanned: {date}

HIGH CONFIDENCE — worth acting on
  [{category}] {description}
    Evidence: {what supports it}     Location: {file path(s)}
MEDIUM CONFIDENCE — observations
  [{category}] {description} — {location}
LOW CONFIDENCE — {count} note(s), listed in the report file

📏 Too big: {file or function — size}, or "nothing over the limits"
📊 High: {n} · Medium: {n} · Low: {n}     Health: {CLEAN | MINOR ISSUES | NEEDS ATTENTION}
📄 Report saved: .colony/reports/hygiene-{YYYYMMDD}.md — advisory only, no files were changed
```

Health is CLEAN with no HIGH findings, MINOR ISSUES with 1–3, NEEDS ATTENTION
with 4 or more. Keep the screen within 25 lines; show at most the five
strongest HIGH findings and say how many more are in the file.

When something is over the size limits, add one nudge line:
`🧹 {file} has grown past 300 lines — /aether-focus "split {file}" would point the next build at it.`

### Step 5: Next Up

Run `colony card next` and print it unchanged. It is the last thing on screen.
