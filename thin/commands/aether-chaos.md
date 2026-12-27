---
description: "🎲🐜🔍🐜🎲 Chaos — a stress-test helper probes five kinds of edge case and reports each weakness with how to reproduce it"
argument-hint: "[<file path> | <module name> | \"<feature description>\" | on | off | planted [<file>]]"
allowed-tools: Bash(git diff:*), Bash(git ls-files:*), Read, Glob, Grep, Agent, Task
---

You are the **Queen**. Send a Chaos helper — the colony's resilience tester, the
one who asks "but what if?" when everyone else says "it works!". It investigates
and reports; it changes no code. Builders fix what it finds.

The target is: `$ARGUMENTS`

- **A file path** (`src/auth/login.ts`) — that file.
- **A module name** (`authentication`) — find its files with Grep and Glob.
- **A feature description** (`"user signup flow"`) — find the files that carry it.
- **`on` or `off`** — the switch for the automatic stress test after builds (see "The switch" below; nothing is tested now).
- **`planted`** (optionally a file) — the planted-bug test of the reviewer, not a stress test: run `colony playbook planted-bug --text`, follow it, and stop here.
- **Nothing** — roam: take the files the current phase changed
  (`colony plan show`, then `git diff --name-only` against the phase's start).

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `task.txt` = Resilience test: {target}; `summary.txt` = {summary}; `learned.txt` = {each learned line}; `title.txt` = {title}; `detail.txt` = {file:line — how to reproduce} / {…}; `problem.txt` = Chaos test of {target}; `why.txt` = {reason}.

## The switch (`/aether-chaos on` · `/aether-chaos off`)

Off unless he turns it on; his choice holds for every project on this machine.
Run `colony pref set stress_test on` (or `off`) and print exactly one line,
then `colony card next` unchanged:

- on → `🎲 Stress test after every build: ON — a Chaos helper will try to break what each build changed (never a documents-only phase). Off again: /aether-chaos off`
- off → `🎲 Stress test after every build: OFF — it runs only when you type /aether-chaos <target>.`

## Instructions

### Step 1: Find the target

Build a list of 1–5 core files. A path that does not exist: search with Glob for
the closest match and use it, saying so in one line.

If no target was given and nothing has changed yet, or nothing matches: run
`colony card banner --title "CHAOS ANT — Resilience Tester" --emoji 🎲🐜🔍🐜🎲`,
print it unchanged, and beneath it write one sentence — nothing matched — and
the one command: `/aether-chaos <file, module or "feature">`. Then end.

### Step 2: Open

Run `colony card banner --title "RESILIENCE TESTER ACTIVE" --emoji 🎲🐜🔍🐜🎲`
and print it unchanged. Print it and the lines beneath as your own
message text before the helper is sent (a tool's output is folded away where
he cannot see it). Beneath it write:

```
Target: {target description}
Files:  {the files being investigated}
Scope:  5 scenarios across 5 categories

Probing for weaknesses...
```

### Step 3: Send the Chaos helper

Run using the Bash tool with description "Naming the chaos helper...":

```bash
colony spawn open --parent Queen --caste chaos --task @.colony/inbox/task.txt
colony grave check {files} --for {name}
colony brief --for {name} --caste chaos --files {files} --text
```

Print exactly: `──── 🎲🐜 Spawning {name} — resilience test ────`, and any
graveyard caution line the check returned.

Send one helper with the Agent tool, `subagent_type="aether-chaos"`, in the
background. Its prompt is the brief, followed by:

```
--- YOUR TASK ---
Investigate these files: {files}
Exactly 5 scenarios, one per category: edge cases, boundary conditions,
error handling, state corruption, unexpected inputs.
Write the full report to .colony/reports/chaos-{slug}-{YYYYMMDD-HHmm}.md
You are at depth 2. Your parent is the Queen. Change no project file.
```

### Step 4: Record what came back

When it hands back, run:

```bash
colony spawn close "{name}" --ok --tools {count} --summary @.colony/inbox/summary.txt --learned @.colony/inbox/learned.txt
```

Print the result `line` it returns. Then, for **each finding** in the hand-back:

- CRITICAL or HIGH → a blocker (it holds the phase's advance until dealt with):
  `colony flag add @.colony/inbox/title.txt --type blocker --detail @.colony/inbox/detail.txt --source chaos`
- MEDIUM → `colony flag add @.colony/inbox/title.txt --type issue --detail @.colony/inbox/detail.txt --source chaos`
- LOW and INFO → recorded nowhere; they are listed once on screen.

If the helper failed: close it with `--fail --reason "{reason}"` in place of `--ok`, then `colony midden add @.colony/inbox/problem.txt --why @.colony/inbox/why.txt --helper {name}`,
say so in one sentence, and go to Step 6.

### Step 5: Show the report

Run `colony card banner --title "CHAOS REPORT" --emoji 🎲🐜🔍🐜🎲` and print it
unchanged. Beneath it, in the helper's own words (they are the Chaos helper's
findings, not something the program measured):

```
Target: {target}   Files investigated: {count}   Scenarios probed: 5

📊 {findings} finding(s) | {critical} critical | {high} high | {medium} medium | {low} low | {info} info
   {resilient} category(ies) showed resilience

   (1) {SEVERITY}: {one-line description} [{file}]
   …
🎯 {name} recommends: {top_recommendation}
🚩 {n} blocker(s) recorded     📄 Full report: {report path}
```

With no findings write instead: `✅ RESILIENCE CONFIRMED: all 5 categories held up.`
Keep the whole screen within 25 lines; the full detail is in the report file.

### Step 6: Next Up

Run `colony card next` and print it unchanged. It is the last thing on screen.
