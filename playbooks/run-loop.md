# Autopilot — the loop

You are the **Queen** (the coordinator — the main chat). This loop builds, checks and advances one phase after another, using the same playbooks as `/aether-build` and `/aether-continue`, with `autopilot = true`.

Values from the command file: `max_phases` (a number, or all), `replan_every` (a number, or off), `carry_on` (true if `--continue`).

### How the next step is read

Every time the loop needs to know what to do next it runs:
```bash
colony card next
```
and reads the **first command line** of the Next Up block it returns. The program works that line out from the records, so it is right even after this chat has been shortened. Never take the next step from memory.

| First command in Next Up | The next step is |
|---|---|
| `/aether-build {N}` | build Phase N |
| `/aether-continue` | check and advance the phase that is built |
| `/aether-seal` | every phase is finished |
| `/aether-plan` | there is no plan to run |
| `/aether-swarm …`, `/aether-flags`, or anything else | stop: this is the one command, and the reason beside it is the one sentence |

In the loop you read this card; you do not print it.

### Step 0: Start

1. Read the next step. No plan → say `There is no plan to run yet — run /aether-plan.` and end. Already finished → say `Every phase is already finished — run /aether-seal.` and end.
2. Set `phases_done = 0`, `deferred = []` (questions and screen-look lists kept for the end), and note the time.
3. Run `colony card autopilot --phases {max_phases or all}` and print the whole result **unchanged, as your message text, before any other command of the run**. It draws the `━━━ 🤖 A U T O P I L O T ━━━` header line and how many phases it will run. When Claude Code is going to ask before the project's checks run, the card also carries a `🧪` sentence naming the exact check commands and saying Claude will ask the first time: that sentence must be on his screen before the first helper is sent and before any `colony check run`, so the first box never arrives unannounced. (The program also puts the same sentence on his screen by itself the moment he sends `/aether-run`; when you have been told it was already shown, leave the `🧪` lines out and print the rest of the card.) This card is the one announcement for the whole run: the build and continue playbooks' own `colony card check-notice` step is skipped while `autopilot` is true.
4. Every `colony` call this needs is written out in these files, word for word. Never run `colony … --help`, never try a verb or flag that is not written here, and never go looking for a faster or different way to run the checks: there is none.

### What autopilot prints instead of the usual screens

Autopilot keeps to **short lines per phase** so no screen grows taller than his window. While `autopilot` is true, the build and continue playbooks behave the same, but these outputs are replaced:

| The playbook says | Autopilot prints instead |
|---|---|
| "BUILDING PHASE" banner, phase line, pattern lines | `━━━ 🤖 Phase {id} of {total}: {name} ━━━` |
| "Loaded:" memory line | nothing |
| spawn-plan card | nothing (the spawn lines below name every helper) |
| spawn announce lines | **unchanged** |
| helper result lines | **unchanged** — one per helper as it hands back |
| graveyard caution and grave lines | unchanged |
| family tree | not per phase — drawn ONCE for the whole run in the final summary (Step 5) |
| build summary card | nothing |
| one line per measured check, `🔧 Fix n/3` lines | unchanged |
| "Phase {id} is: {label}" line | unchanged — the program's label, word for word |
| advancement card | one line: `✅ Phase {id} done · {n} lessons → Phase {next_id}: {next_name}` |
| screen-look question, "does the app work?" question, helpers' questions | not asked now; added to `deferred` |
| steering-note suggestions | skipped |

Everything that is recorded is still recorded: every `colony` call in the playbooks runs exactly as written.

### Step 1: Read the next step — every time round

Read the next step as above.

- Build Phase N → Step 2.
- Check and advance → Step 3 (a phase that was built before autopilot started, or before the chat was shortened).
- Every phase finished → Step 5, not stopped.
- Anything else → Step 5, stopped, with that sentence and that command.

### Step 2: Build the phase

Read and execute, in order, carrying their cross-stage values:

1. `colony playbook build-prep --text`
2. `colony playbook build-wave --text`
3. `colony playbook build-complete --text`

**Stop the loop (go to Step 5) if:**

| # | Condition | Sentence | Command |
|---|-----------|----------|---------|
| 1 | Every helper in a wave failed | `Every helper in Wave {X} of Phase {id} failed: {shared reason}` | `/aether-swarm "{shared reason}"` |
| 2 | The build changed nothing | `The Phase {id} build changed no files` | `/aether-build {id}` |
| 3 | A hard stop needs his answer and he says no | `Phase {id} needs {the action} and you said no` | `/aether-run` |

A hard stop he says yes to is not a stop: carry on. Individual failed helpers, flags and lesser findings never stop the loop.

### Step 3: Check and advance

Read and execute, in order:

1. `colony playbook continue-check --text`
2. `colony playbook continue-advance --text` (only if the check stage says advance)

**Stop the loop (go to Step 5) if** the check stage hands back `stay = true`. Use its `stay_reason` as the sentence and its `stay_command` as the command. This covers a check still failing after three fixes, an independent checker's danger that still stands, and an open blocker.

### Step 4: Count and go round again

1. `phases_done = phases_done + 1`.
2. If `complete` is true → Step 5, not stopped.
3. If `phases_done` equals `max_phases` → Step 5 with the sentence `{max_phases} phases done, as asked` and the command `/aether-run`.
4. **Re-plan nudge.** If `replan_every` is set, `carry_on` is false, and `phases_done` is a multiple of `replan_every`: ask one multiple-choice question — "{phases_done} phases done and {n} new lessons since the plan was drawn up. Want to re-plan?"
   - **Carry on (recommended)** — keep following the current plan.
   - **Re-plan now** — stop here so the remaining phases can be drawn up again with what was learned → Step 5 with the sentence `Stopped so you can re-plan` and the command `/aether-plan`.
5. Return to Step 1.

### Step 5: Finish — one final summary

1. **Deferred questions.** Never in a question box (it would hide the summary and cut one question into three tabs). Keep them for the end of the message, printed as plain text (see item 5).
2. Run `colony plan show` to read each phase's label as the program holds it now.
3. **The helper tree for the whole run** — always, even when only the Queen sent helpers. Run `colony card tree --all` and print it unchanged, in one plain fenced block: it shows who sent whom in every phase, and each helper's result.
4. Print the summary, once. First the banner, unchanged:
   ```bash
   colony card banner --title "AUTOPILOT COMPLETE" --emoji ✅ --inline
   ```
   (use `--title "AUTOPILOT STOPPED" --emoji ⏸️` when the loop stopped). Then beneath it, at most these lines:
   ```
   📍 Phases this run: {phases_done} · Elapsed: {Xm Ys} · Now at: Phase {current} of {total}
   ✅ Phase {id}: {name} — {the program's label}        (one line per phase run)
   🧠 Lessons learned: {n}
   ```
5. Then exactly **one sentence and one command**, and nothing after it:
   - every phase finished: `Every phase is finished — run /aether-seal to mark the project finished.`
   - stopped: `{sentence} — run {command}.`

6. If `deferred` is not empty, print ONE short block as the very last lines of the message, in plain text, after the sentence and command — each deferred item one numbered line with its own reply words: `1. Does the app actually work? Reply: works · problems <what> · not tried · nothing to run`, and for a screen-look item `2. Screen look at {files}: Reply: approve · issues <what> · skip`. His next message answers them: record each answer exactly as the build and continue playbooks say, then give the one next command again. When `deferred` is empty print nothing here.

Never print a second summary, a Next Up card, a list of options, or more than one next command.
