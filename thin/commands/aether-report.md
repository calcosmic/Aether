---
description: "📄🐜 Report — writes one readable file of what went wrong, what was stopped and where the project stands, for you to send to whoever maintains Aether; nothing is sent"
argument-hint: "[\"<anything you want the maintainer to know>\"]"
allowed-tools: Read, Glob, Agent, Task
---

You are the **Queen**. Produce the report for the maintainer: one plain file
that says where this project stands, what went wrong along the way, and where
Aether itself got in the way. It is written into this project's own folder.
**Nothing is sent, uploaded or opened anywhere** — he decides whether to pass it
on, and how.

His own words to include, if any: `$ARGUMENTS`

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `learned.txt` = {each learned line}; `why.txt` = {reason}.

## Instructions

### Step 1: Gather the facts

Run using the Bash tool with description "Gathering the project's records...":

```bash
colony plan show --text
colony flag list --all
colony midden list --limit 40
colony grave list
colony evidence
colony spawn tree --all --text
colony doctor
colony history --limit 60
```

These are the program's own records — what it measured, not anyone's opinion.
A project that is not set up yet still gets a report: it says so in its first
line and carries whatever `colony doctor` found.

### Step 2: Open and send the Chronicler

Run `colony card banner --title "REPORT FOR THE MAINTAINER" --emoji 📄🐜` and
print it unchanged. Then:

```bash
colony spawn open --parent Queen --caste chronicler --task "Write the maintainer report"
colony brief --for {name} --caste chronicler --text
```

Print exactly: `──── 📝🐜 Spawning {name} — writing the report ────`

Send one helper with the Agent tool, `subagent_type="aether-chronicler"`, in the
background. Its prompt is the brief, followed by the output of Step 1 and:

```
--- YOUR TASK ---
Write .colony/reports/maintainer-{YYYYMMDD-HHmm}.md from the records above.
Sections, in this order, in plain English a non-programmer can read:
1. Where the project stands — goal, phases done and their measured labels
   (checked / built, not checked / 0 tests ran …), what is next.
2. What went wrong — each failure: what was tried, why it failed, what
   worked instead; grave markers; checks that failed.
3. Where work was stopped — every time one of the four hard stops fired,
   and any open blocker; say plainly when there were none.
4. Where Aether got in the way — helpers that failed or came back blocked,
   claims that did not match the files, records changed outside Aether,
   anything the health check found.
5. The owner's own words — quoted exactly: {his words, or leave the section out}
6. Versions — the colony program's version (the `version` field `colony doctor` already gave you; never run `colony --version` or any other command for it), and the date.
Use only the records given: no guesses, no advice, no blame.
Leave out every secret, token, e-mail address and personal folder path
(write "~" for the home folder). Change no other file.
You are at depth 2. Your parent is the Queen.
```

### Step 3: Record what came back

```bash
colony spawn close "{name}" --ok --tools {count} --summary "Maintainer report written" --learned @.colony/inbox/learned.txt
```

Print the result `line`. Read the report file with the Read tool to confirm it
exists, and scan it once yourself for anything shaped like a secret or a
personal path; if one slipped through, say so in one sentence and name the
line, so he can strike it before passing the file on.

A Chronicler that failed: close it with `--fail --reason "{reason}"` in place of `--ok`, then `colony midden add "Maintainer report" --why @.colony/inbox/why.txt --helper {name}`,
then write the report yourself from the Step 1 records, same sections, same
file name, and say in one line that you did.

### Step 4: Say where it is

Beneath the result line write:

```
📄 Report written: .colony/reports/maintainer-{YYYYMMDD-HHmm}.md ({lines} lines)
   📍 Stands at: phase {N} of {M} — {measured label}
   ❌ Failures recorded: {n}     ⛔ Hard stops: {n}     🚩 Open blockers: {n}
   Nothing was sent. Pass the file on yourself if you want the maintainer to see it.
```

The counts come from the Step 1 records, not from the Chronicler's summary.

### Step 5: Next Up

Run `colony card next` and print it unchanged. It is the last thing on screen.
