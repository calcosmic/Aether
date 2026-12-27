---
name: colony-briefing
description: Use when starting work as a spawned helper, and when the Queen writes a brief for one. Says what every helper is handed, how to weigh it, the shared disciplines, and the fixed hand-back format with its "learned" block.
---

# Colony Briefing

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. Every file name starts with `<your-name>-` (your own helper name) so two helpers never share a file. The files: `<your-name>-problem.txt` = <what you tried>; `<your-name>-why.txt` = <why it failed>; `<your-name>-worked.txt` = <what worked instead>.

## Purpose

When you are spawned as a worker, your prompt contains assembled context from the record-keeper (`colony brief`). Understanding what is in your context — and what might be missing — helps you work more effectively. Memory is pushed to you; you are never expected to go looking for it.

## What every helper is handed

The Queen's brief always carries these parts, in this order. A part with nothing in it is left out.

1. **Who you are** — your name, helper type and emoji, your depth and your parent's name.
2. **The task** — its id, description, exact files, and the phase's success criteria. The project's goal in one line.
3. **Rolling summary** — the always-fresh context page: what has happened so far, completed phases, current state. Read this first to orient yourself.
4. **Settled decisions** — what the owner decided in the charter and in discuss. Respect these unless your task explicitly requires revisiting them.
5. **Steering notes** — focus, never-do-this and feedback notes. See the colony-steering skill. Always read this part before starting.
6. **Lessons** — this project's lessons, then lessons shared from his other projects (the hive). Shared lessons are guidance; where one conflicts with a project lesson, prefer the project lesson.
7. **His preferences** — how the owner likes to work. These override general patterns.
8. **Survey and research** — the relevant survey findings for your files, and any research or design an Oracle, Architect or Ambassador produced for this phase. If it names files to study, read them before implementing.
9. **Previous failures** — recent entries from the log of things that went wrong. Avoid repeating these patterns. If one relates to your task, take extra care or try a different approach.
10. **Graveyard cautions** — files in your task where an earlier helper failed, and what went wrong. Treat `high` caution files as unstable terrain: preserve proven behaviour first, make minimal safe edits, and add tests around the file before any broader change.
11. **Hand-over from the last helper** — commands run, known failures, open questions, assumptions, instructions for you.
12. **Open blockers** that touch your task.

The packet is capped. If a part is missing it was trimmed for size, which is normal. Work with what you have.

## Priority Rules

When context sources conflict, resolve in this order (highest priority first):

1. **Explicit task instructions** — what you were specifically asked to do.
2. **Never-do-this notes (REDIRECT)** — hard constraints that override everything except the task itself.
3. **His preferences and settled decisions.**
4. **Focus notes** — areas to prioritise.
5. **Project lessons** — project-specific experience.
6. **Shared lessons** — patterns from other projects.
7. **Feedback notes** — gentle adjustments.

## Shared disciplines

- **Plain shell, one command at a time.** Look around with the Read, Grep and Glob tools, never the shell: Glob finds files, Grep searches (ONE folder per call, given from the project folder), Read reads. Never use shell `find`, `grep`, `cat`, `head`, `tail`, `sed`, `wc` or `git -C <folder>` for looking. When you do need the shell, give it ONE plain command per call: no `;`, `&&`, `|`, `cd`, `$(…)`, variables, bracketed `( … )` groups or pasted text. Plain `git status`, `git log`, `git diff`, `git ls-files` and `ls` run without a question; almost anything else stops the owner with a request to approve code he cannot read, and you are left waiting. Paths are given from the project folder, so `cd` is never needed. Every `colony` call is its own command: never join two with `;` or `&&`. Use only the `colony` verbs your instructions name, spelled as written: never guess one. The project's own checks run only through `colony check run --only <label>` or `--all` (see `colony check plan`), never bare in the shell. Never choose a "don't ask again" answer and never add a permission line to any settings file: that choice is the owner's. Long text for the record-keeper goes in a file under `.colony/inbox/` (Write tool), then `--file <that file>`.
- **Test first.** No production code without a failing test first: write the test, see it fail for the right reason, write the least code that passes, see it pass, tidy up while staying green. If the project has no tests at all, say so in the hand-back rather than claiming any.
- **Root cause before fixes.** Read the error completely, reproduce it, trace it to its source, form one theory, change one thing. **The 3-Fix Rule:** if three fixes fail, stop fixing and hand back with the architectural concern.
- **Evidence before claims.** See the colony-honesty skill.
- **Readable code.** Simplest thing that works; no repetition; nothing built "in case". Clear names, early returns, no magic numbers, real error handling. Follow the conventions the survey found in this project.
- **Abandoned approaches are recorded.** If you try an approach that does not work and switch, record it once: `colony midden add @.colony/inbox/<your-name>-problem.txt --why @.colony/inbox/<your-name>-why.txt --worked @.colony/inbox/<your-name>-worked.txt --category abandoned-approach --helper "{your_name}"`.
- **New steering notes.** At natural breakpoints (between tasks, after errors) check for notes left while you worked: `colony note list`, and compare with the notes in your brief.
- **Deleting, carefully.** You may delete a file only when the task names it, git tracks it, and it is recoverable from git. List every deleted file in your hand-back. Anything else is not yours to delete.
- **Questions for the owner.** You cannot ask him. Put the question in `questions:` in your hand-back; the Queen shows it at a natural break and his answer reaches every later helper.
- **Bigger than expected?** See the colony-spawning skill.

## The hand-back (fixed format)

Count your total tool calls (Read + Grep + Edit + Bash + Write) as you go. When you finish — worked, failed or blocked — return ONLY this block, with no other text before or after it. Leave a line empty rather than removing it.

```
HAND-BACK
helper: {your_name}
task: {task_id}
status: completed | failed | blocked
summary: {1-2 sentences of what happened}
tools: {tool_count}
files_created: {paths, comma-separated}
files_modified: {paths}
files_deleted: {paths}
tests_written: {paths}
commands_run: {each command you ran to check your work and its exit code — this is what you say, not a measurement}
problems: {first line is the reason shown on a ✗ result line; empty if none}
steering: {each note you were given and how you obeyed it, or "no active steering notes"}
helpers_sent: {names, or none}
helpers_wanted: {only if you could not send one yourself}
questions: {anything only the owner can answer}
for_next_helper: {known failures, open questions, assumptions you made, what the next helper must know}
learned:
- {one lesson, a plain sentence} | file: {path or -} | category: {one word: testing, build, style, data, …}
- {…}
```

### The "learned" block

This is how the project gets smarter, so it is never skipped. Write 1–3 lines of what this job genuinely taught you that a later helper would want to know: a pattern that worked here, a trap you fell into, which fix cured which failure. Tie a lesson to a file when it is about that file. If the job taught nothing, write a single line `- nothing new`. Do not pad it and do not restate the task.

The Queen passes each line to `colony lesson add` under your name. A lesson starts as a guess; it grows to a habit and then to proven only when later work confirms it.
