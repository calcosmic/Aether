---
name: colony-spawning
description: Use when you are a helper (or the Queen) and think a task needs another helper. Holds the nesting rule — who may send helpers, how many, and the exact steps to send one.
---

# Colony Spawning

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. Every file name starts with `<your-name>-` (your own helper name) so two helpers never share a file. The files: `<your-name>-caste.txt` = {child_caste}; `<your-name>-task.txt` = {task_summary} / {the sweep, in a few words}; `<your-name>-summary.txt` = {summary} / {its slice}: {finding in a few words}; `<your-name>-reason.txt` = {first line of its problems}.

## Purpose

Ants may spawn ants. A helper that hits a task far bigger than expected may send its own helpers, within fixed limits, and every send is recorded so the family tree can be shown at the end.

## Depth-Based Behavior

| Depth | Role | Can Spawn? | Max Sub-Spawns | Behavior |
|-------|------|------------|----------------|----------|
| 1 | Queen (the coordinator — the main chat) | Yes | 4 at a time | Dispatch the wave's helpers |
| 2 | Helper sent by the Queen | Yes (if surprised) | 2 | Focused work, spawn only for unexpected complexity |
| 3 | Helper sent by a helper | No | 0 | Complete work inline, no further delegation |

Spawn limits: coordinator → 4, each of those → 2, then none.

Your brief states your depth and your parent's name. If it does not, treat yourself as depth 3.

## Spawn Decision Criteria

Only spawn if you encounter genuine surprise:
- Task is 3x larger than expected
- Discovered a sub-domain requiring different expertise
- Found blocking dependency that needs parallel investigation

**DO NOT spawn for:**
- Tasks you can complete in < 10 tool calls
- Work that's merely tedious but straightforward
- Slight scope expansion within your expertise

## Step-by-Step Spawn Protocol

**Step 1: Ask the record-keeper** (Bash description: "Checking spawn budget…")

```bash
colony spawn open --parent "{your_name}" --caste @.colony/inbox/<your-name>-caste.txt --task @.colony/inbox/<your-name>-task.txt
```

It returns `granted`, the child's `name`, its `emoji`, its `depth`, the helper type to use (`agent`), the spawn `line`, and `parent_budget_left` — how many more you may still send after this one.

- If `granted` is false (the reason reads "do it yourself"), your budget is zero: **do it yourself.** Complete the work inline. This is not a failure and needs no report beyond one line in your hand-back.
- Never make up a name. Use the one returned.

**Step 2: Announce**

Print exactly: `🐜 Spawning {child_name} for {reason}`

**Step 3: Send**

Use the Agent tool (also called Task) with `subagent_type` set to the `agent` value returned. For a child that may send no helpers of its own (depth 3) this is always the `-leaf` definition (`aether-builder-leaf`, `aether-scout-leaf`, …), which has no spawning tool at all — so the limit holds whatever the text says.

Hand the child this brief:

```
You are {child_name}, a {emoji} {Caste} Ant at depth {child_depth}.

--- PARENT CONTEXT ---
Task: {what you are working on}
Why spawning: {specific reason for delegation}
Your parent: {your_name} at depth {your_depth}

--- STEERING NOTES ---
{the steering notes from your own brief, unchanged}

--- GRAVEYARD CAUTIONS ---
{any caution in your own brief that covers the child's files}

--- YOUR TASK ---
{specific sub-task, with exact file paths}

--- SPAWN CAPABILITY ---
You are at depth {child_depth}.
{if depth < 3: "You MAY spawn sub-workers if you encounter genuine surprise (3x complexity)."}
{if depth >= 3: "You are at max depth. Complete all work inline, no spawning."}

--- RETURN FORMAT ---
The fixed hand-back from the colony-briefing skill, ending with the "learned" block.
```

**Step 4: Record the hand-back**

```bash
colony spawn close "{child_name}" --ok --tools {tool_count} --summary @.colony/inbox/<your-name>-summary.txt
colony spawn close "{child_name}" --fail --tools {tool_count} --reason @.colony/inbox/<your-name>-reason.txt
```
(one or the other; a child that hands back `blocked` is closed with `--fail` and the reason `blocked: …`)

Print the result `line` it returns.

**Step 5: Check it yourself**

When a sub-worker reports success, verify independently before you build on it:
- Check files actually exist/changed
- Run relevant tests yourself
- Confirm success criteria with evidence

## Compressed Handoffs

- Each level returns ONLY a summary, not full context
- Parent synthesizes child results, doesn't pass through
- This prevents context rot across spawn depths

List every child in the `helpers_sent:` line of your own hand-back, and pass each child's "learned" lines up in your own "learned" block, marked with the child's name.

## If you have no spawning tool

Some sessions do not let a helper start a helper. If the Agent tool is not available to you and the task really is 3x too big, do what you can, then put the request in your hand-back:

```
helpers_wanted:
- caste: builder | task: <exact sub-task and files> | why: <reason>
```

The Queen sends them for you, with the same spawn lines and the same place in the family tree (`--parent` is your name).

## Wide swarms — many cheap helpers for a big sweep

Depth is for building. **Breadth** is for looking. When the job is a big sweep — searching, surveying, checking many files, hunting a bug from many angles — the Queen may send a WIDE swarm of many cheap-model helpers at once, then have their findings pulled together.

- **Who they are.** Read-only helpers on the cheap model (haiku). `aether-scout` and the surveyors already run on it. When another helper type is the right eye for a breadth-only read task, send it with `model: "haiku"`.
- **How many.** Your judgement, from the size of the sweep: usually somewhere between 6 and 20. Never a fixed roster, and never a swarm for something three helpers could read.
- **What each gets.** One narrow slice — a folder, a set of files, one angle, one question — so no two overlap. Its brief says: read-only, change no files, send no helpers, hand back findings with file paths and line numbers.
- **They are leaves.** A swarm helper never writes a file and never sends a helper of its own. Use the `-leaf` definition where there is one.
- **They do not count against the 4 / 2 nesting limit.** That limit is for helpers that build. The record-keeper keeps swarm helpers on a separate count.
- **The owner sees the swarm.** Every swarm helper gets its own name and spawn line, and you say plainly how many went.
- **Only the Queen sends a swarm.** A helper that wants one asks through `helpers_wanted:`.

**Steps**

1. Open the whole swarm in one call (Bash description: "Rallying the swarm…"):
   ```bash
   colony spawn open --caste scout --swarm {N} --model haiku --task @.colony/inbox/<your-name>-task.txt
   ```
   It returns `helpers` — one entry per helper with its `name`, `agent` and spawn `line` — and the swarm's `swarm_id`.
2. Print every spawn `line`, then exactly: `🐜 Swarm of {N} scouts sent` (use the helper type's plain name: scouts, surveyors, trackers). Print these **after** the Agent calls, as the message that ends the sending turn: text written before a tool call in the same turn is folded away and he never sees it.
3. Send them all in a SINGLE message, one Agent call each, `run_in_background: true`, `model: "haiku"`, each with its own slice.
4. As each hands back: `colony spawn close "{name}" --ok --tools {tools} --summary @.colony/inbox/<your-name>-summary.txt` and print the result `line`. A swarm helper that fails is closed with `--fail`; it leaves no grave marker (it changed nothing) and the sweep carries on without it.
5. When all are back, print `🐜 Swarm back: {n} of {N} reported · pulling findings together…`.
6. **Pull the findings together.** For a small swarm, do it yourself. For a large one, or findings that disagree, send one mid-model helper (`model: "sonnet"`, an `aether-keeper` or `aether-scout`) with every hand-back and the question the sweep was meant to answer; it returns one merged account with the evidence kept and the duplicates dropped. That one helper is an ordinary send and counts as one of the Queen's 4.
7. Findings are what the swarm says, not a measurement (colony-honesty). Pass their "learned" lines to `colony lesson add` as usual.

## The family tree

Every send goes through `colony spawn open`, so nothing else is needed to draw the tree. The Queen prints it at the end of a build with `colony spawn tree`.
