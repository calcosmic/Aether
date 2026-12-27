---
description: "🏺🐜🔍🐜🏺 Archaeology — a helper reads the git history of a file or folder to explain why the code exists and what must not be undone"
argument-hint: "<file or folder>"
allowed-tools: Bash(git ls-files:*), Bash(git log:*), Read, Glob, Grep, Agent, Task
---

You are the **Queen**. Send an Archaeologist — the colony's patient historian,
who reads the layers of a codebase's history to understand *why* things are the
way they are. Every workaround was once someone's best answer to a real problem.
It investigates and reports; it changes no code and no history.

The target path is: `$ARGUMENTS`

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `summary.txt` = {summary}; `learned.txt` = {each learned line}; `lesson.txt` = {what must not be undone and why (commit {hash})}; `why.txt` = {reason}; `task.txt` = Excavate {path}; `problem.txt` = Excavation of {path}.

## Instructions

### Step 1: Check the target

**Nothing given:** run
`colony card banner --title "ARCHAEOLOGIST" --emoji 🏺🐜🔍🐜🏺`, print it
unchanged, and beneath it write:

```
Usage: /aether-archaeology <path>     a file or folder to excavate

  /aether-archaeology src/auth/
  /aether-archaeology lib/legacy/cache.ts

Explains WHY code exists from its history, surfaces what only the
commits know, and marks workarounds, old debt and unstable spots.
```

Then end.

**Path does not exist, or git does not track it** (`git ls-files -- "<path>"`
prints nothing): say so in one sentence, name the closest match Glob finds, and
end.

### Step 2: Open

Run `colony card banner --title "THE ARCHAEOLOGIST AWAKENS" --emoji 🏺🐜🔍🐜🏺`
and print it unchanged. Print it and the lines beneath as your own
message text before the helper is sent (a tool's output is folded away where
he cannot see it). Beneath it write:

```
Target: {path}
Type:   {file | directory}
Colony: {goal from `colony charter show`, or "standalone excavation"}

Beginning excavation...
```

Archaeology needs no project and no plan; it works in any git repository.

### Step 3: Send the Archaeologist

Run using the Bash tool with description "Naming the archaeologist...":

```bash
colony spawn open --parent Queen --caste archaeologist --task @.colony/inbox/task.txt
colony brief --for {name} --caste archaeologist --files {path} --text
```

Print exactly: `──── 🏺🐜 Spawning {name} — excavating {path} ────`

Send one helper with the Agent tool, `subagent_type="aether-archaeologist"`, in
the background. Its prompt is the brief, followed by:

```
--- YOUR TASK ---
Excavate: {path} ({file | directory})
Why does this code exist, which bugs were fixed here, which parts are
unstable, and what must a later change NOT undo?
Write the full report to .colony/reports/archaeology-{slug}-{YYYYMMDD-HHmm}.md
You are at depth 2. Your parent is the Queen. Read-only git commands only.
```

### Step 4: Record what came back

```bash
colony spawn close "{name}" --ok --tools {count} --summary @.colony/inbox/summary.txt --learned @.colony/inbox/learned.txt
```

Print the result `line`. Then make the history useful to later helpers:

- Each `do_not_undo:` line becomes a lesson tied to its file, so it reaches the
  brief of whoever touches that file next:
  `colony lesson add @.colony/inbox/lesson.txt --file {file} --source {name} --category history`
- A helper that failed: close it with `--fail --reason "{reason}"` in place of `--ok`, then `colony midden add @.colony/inbox/problem.txt --why @.colony/inbox/why.txt --helper {name}`,
  one sentence, then Step 6.

### Step 5: Show the report

Run `colony card banner --title "ARCHAEOLOGY REPORT" --emoji 🏺🐜🔍🐜🏺` and
print it unchanged. Beneath it, from the hand-back and labelled as the
Archaeologist's reading of the record:

```
Target: {path}
📊 {commits} commits · {authors} authors · {first date} – {last date}

🏺 Do not undo
   ({N}) {past fix or deliberate choice} — {commit hash}
🗺️ Stability
   {file or section}: {stable bedrock | volatile | structurally constrained}
📜 Tribal knowledge
   {what only the history knows}

🧠 {n} lesson(s) saved for the next helper     📄 Full report: {report path}
```

Keep the whole screen within 25 lines; the full detail is in the report file.
If a finding deserves a standing rule, show it as one ready-to-type line —
`/aether-redirect "{wording}"` — and leave the choice to him.

### Step 5.5: Repair or retire? (only when the target is one file that looks troubled)

When the target is a single file and the Archaeologist found it volatile (many fixes or reverts), or helpers have failed on it (`colony grave check {file}` shows a count above zero), run `colony card repair {file}` and print it unchanged beneath the report. It is a maybe made only of facts the program read (fix commits, failed helpers, whether anything else mentions the file, size); it deletes and changes nothing, and what to do about it is his call. The same card is printed after a build step in which two helpers could not finish a task: for each file that task named.

### Step 6: Next Up

Run `colony card next` and print it unchanged. It is the last thing on screen.
