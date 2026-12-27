---
description: "🤖 Autopilot — builds, checks and advances through the remaining phases by itself; stops with one sentence and one command"
argument-hint: "[--phases N] [--preview] [--replan N] [--continue]"
---

You are the **Queen** (the coordinator — the main chat). Execute `/aether-run` — the autopilot loop.

The arguments are: `$ARGUMENTS`

## Purpose

This command automates the build → check → advance cycle across the remaining
phases. It reads and executes the same playbooks used by `/aether-build` and
`/aether-continue`, chaining them in a loop. Typed once, it either finishes the
plan or stops once.

What the owner sees: the `A U T O P I L O T` banner, then short lines per phase
(the wave, one result line per helper, the measured check, the advance), then
one final summary. When it stops: one sentence and one command.

## Rules

1. Do **not** invoke nested slash commands (`/aether-build`, `/aether-continue`).
2. Load each playbook with `colony playbook <name> --text` (it prints the playbook), then execute it inline.
3. **Read the next step from `colony card next` every time round** — never
   from memory. This is what lets the loop survive a shortened chat.
4. Keep every `colony` call the playbooks make. Autopilot changes only what is
   printed, never what is recorded.
5. Short lines per phase; no screen taller than his window (about 25 lines).
6. One final summary, printed once, ending in one sentence and one command.
7. Only the four hard stops in the colony-hard-stops skill ask him anything
   mid-run. Routine questions wait for the end.

## Arguments

Parse `$ARGUMENTS` for:

- `--phases N` — run at most N phases, then stop (default: all remaining).
  `--max-phases N` means the same.
- `--preview` — show what autopilot would do, then stop without doing anything.
  `--dry-run` means the same.
- `--replan N` — every N phases, ask once whether he wants to re-plan
  (default: off).
- `--continue` — carry on after a re-plan stop without asking again this run.
- `--verbose` / `-v`, `--no-suggest` — passed through to the build playbooks.

```
/aether-run                 Run all remaining phases
/aether-run --phases 2      Run at most 2 phases then stop
/aether-run --preview       Preview the autopilot plan, change nothing
/aether-run --replan 3      Ask about re-planning every 3 phases
/aether-run --continue      Carry on after a re-plan stop
```

## Preview Mode

If `--preview`: run this and print it unchanged, then stop. Nothing is built,
checked, recorded or changed.

```bash
colony card autopilot --preview --phases {max_phases or all}
```

The card draws the `🤖 A U T O P I L O T` preview: the goal, the current
phase, and each remaining phase (capped by `--phases`) with its task count as
`build → check → advance`. Beneath it add one line: `Preview only — nothing was
built or changed. Run /aether-run to start.`

## The Loop

Run `colony playbook run-loop --text` and execute it with
`autopilot = true`, `max_phases`, `replan_every` and `carry_on` from the
arguments. In outline:

1. **Start** — read `colony card next`; print `colony card autopilot`
   unchanged before anything else runs (it carries the one sentence that
   announces the project's checks when Claude will ask about them).
2. **Next step** — the first command in `colony card next` says build, check,
   or finished.
3. **Build** — `build-prep.md`, `build-wave.md`, `build-complete.md`.
4. **Check and advance** — `continue-check.md`, then `continue-advance.md`.
5. **Count** — stop at `--phases N`; ask the re-plan question if `--replan N`
   is due; otherwise go round again from step 2.
6. **Finish** — ask any questions that were held back, then print the
   summary once: an inline banner, a line per phase with the program's own
   label, then one sentence and one command.

## What stops the run

Only these. Each stop is one sentence and one command, carried on the summary.

| Stop | The one command |
|---|---|
| Every phase finished | `/aether-seal` (mark the project finished) |
| `--phases N` reached | `/aether-run` |
| A check still fails after three fixes | `/aether-swarm "<the failure>"` |
| An independent checker's danger still stands | `/aether-swarm "<the danger>"` |
| An open blocker on the phase | `/aether-flags` |
| Every helper in a wave failed | `/aether-swarm "<the shared reason>"` |
| A build changed nothing | `/aether-build <phase>` |
| He chose "re-plan now" | `/aether-plan` |
| He said no at a hard stop | `/aether-run` |

A single failed helper, a flagged issue, a reviewer's small finding or a
question a helper raised never stops the run: it is noted, shown on its line,
and the loop carries on.

## Execution Contract

For each playbook stage: load it with `colony playbook <name> --text`, execute it inline, track
`{stage_name, status, key_outputs}`. On every stop the project's state is
already saved by the record-keeper; running `/aether-run` again picks up from
whatever `colony card next` says, with nothing to repair.
