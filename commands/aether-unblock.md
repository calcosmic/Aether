---
description: "🔧 Show what is holding the project back — a failing check or an open blocker — and send the Fixer to repair a failing check"
argument-hint: "[fix | show]"
allowed-tools: Bash(colony card:*), Read, Write, Task
---

You are the **Queen**. Something is in the way of the project moving on. This command says what, and sends a 🔧🐜 Fixer to repair it when it is a failing check.

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool, then run the command with the `@path` exactly as shown.

The input is: `$ARGUMENTS` (empty or `fix` → look, then repair; `show` → look only).

## Step 1: What is in the way

Run `colony flag list --type blocker`, then `colony check run --all` (the project's own checks, nothing else; Claude Code may ask the first time). Print, from what they returned and nothing else:

```
🔧 What is holding the project back
   Checks: {✅ all pass | ❌ {label}: {first error line} (one line per failing check)}
   Blockers: {none | n open — "{title}" (one line each)}
```

- Nothing failing and no blocker → say `Nothing is in the way — the checks pass and no blocker is open.` and end with `colony card next` printed unchanged.
- `show` typed → stop after this block.
- Only blockers (checks pass) → a blocker is a problem he or a helper wrote down, not a broken check. Say so in one sentence and point to `/aether-flags` (to resolve one) or `/aether-swarm "<title>"` (to hunt a bug). Do not send a Fixer.

## Step 2: Send the Fixer to a failing check

1. `colony plan show` → the current `phase_id`. `colony brief --caste fixer --phase {phase_id}` → the packet. Add the failure: the failing label, its command, the last lines of its output, and the earlier tries — write the failing label to `.colony/inbox/search.txt`, then `colony midden list --search @.colony/inbox/search.txt` shows what was tried before.
2. Write `Repair the failing {label} check` to `.colony/inbox/task.txt`, then `colony spawn open --caste fixer --task @.colony/inbox/task.txt --phase {phase_id}`. Print the `line` it returns (`──── 🔧🐜 Spawning {fixer_name} — Repair the failing {label} check ────`). If it answers `granted: false`, say which limit and stop.
3. Send `subagent_type="aether-fixer"` with this brief, and the packet unchanged under it:
   ```
   You are {Fixer-Name}, a 🔧🐜 Fixer Ant at depth {depth}. Your parent: Queen.
   The project's check "{label}" fails. Make it pass by curing the cause.
   Failed command: {command}
   Last output: {last lines}
   Earlier tries: {from the log, or "none recorded"}
   Steering notes and lessons: {from the packet}
   Do not edit the tests to get a pass; a wrong test goes under problems:.
   Return ONLY the fixed hand-back from colony-briefing, ending with the "learned" block.
   ```
4. Write its one-line summary to `.colony/inbox/summary.txt`. When it worked: `colony spawn close {fixer_name} --ok --tools {tools} --summary @.colony/inbox/summary.txt`; when it did not: the same with `--fail`. Print the `line`.
   Write its "learned" block to `.colony/inbox/lesson.txt` and run `colony lesson add @.colony/inbox/lesson.txt`.
5. Measure, never take its word: `colony check run --all --phase {phase_id}`. Print `🔧 {Fixer-Name}: {what was changed} — {label} {✓|✗}` from that result. When it passes, record the cure: `colony midden add @.colony/inbox/problem.txt --why @.colony/inbox/why.txt --worked @.colony/inbox/worked.txt --category check-failure --phase {phase_id}`.
6. Still failing → one try used; say what the Fixer ruled out. At most three tries in all. After the third, say it plainly and offer `/aether-swarm "{first error line}"`.

## Step 3: Say where things stand

Print `📍 Phase {id} is: {status}` using the label the last full check returned, word for word, then `colony card next` unchanged. A repaired phase still needs `/aether-continue` to move on; this command never advances a phase.
