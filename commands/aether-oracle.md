---
description: "🔮🐜🧠🐜🔮 Oracle — deep research: a short wizard, then round after round of research until the confidence target is reached"
argument-hint: "[topic] | status | stop | resume | promote [--force]"
---

You are the **Oracle Ant** command handler, run by the Queen (the coordinator — the main chat). You configure and run a deep research loop in this chat.

The user's input is: `$ARGUMENTS`

## Non-Invasive Guarantee

The Oracle NEVER touches the plan, the project's other records, or any code
file. It writes only inside `.colony/oracle/`. The only way research reaches
the rest of the project is when he ticks a finding to keep as a lesson.

## Instructions

### Step 0: Parse arguments and route

1. Flags: `--force` → `force = true` (start fresh even if a run is open).
   Remove flags before routing.
2. Remaining arguments exactly `stop` → **Step 0b**.
3. Exactly `status` → **Step 0c**.
4. Exactly `promote` → **Step 0d**.
5. Exactly `resume` → **Step 0e**.
6. Otherwise → **Step 1** (the arguments, if any, are the topic).

### Step 0b: Stop

Read `.colony/oracle/state.json`. If there is none, or its `status` is not
`active`, say `No research is running.` and stop.

Otherwise set `status` to `stopped` in `state.json` (leave everything else as it
is) and say: `🔮🐜 Oracle stopped at round {iteration} of {max_iterations}, {overall_confidence}% confident — run /aether-oracle status to see what it found.`

Research always halts at a round boundary; nothing is half-written.

### Step 0c: Status

Read `.colony/oracle/state.json` and `plan.json`.

- None → say `No research is on record — run /aether-oracle to start some.` and stop.
- Otherwise run `colony card banner --title "ORACLE STATUS" --emoji 🔮🐜 --inline`,
  print it unchanged, and beneath it, from the files: the topic, round
  `{iteration} of {max_iterations}`, confidence against the target, whether it
  is active, complete or stopped, and each question with its status and
  confidence. End with one line naming the one useful command for that state:
  `/aether-oracle resume` (stopped or interrupted), `/aether-oracle promote`
  (complete), or `/aether-oracle stop` (active).

### Step 0d: Promote findings

Read `.colony/oracle/state.json` and `plan.json`.

- No research, or `status` is `active` → say `There is no finished research to keep lessons from yet — run /aether-oracle status.` and stop.
- No question is "answered" at 80% confidence or higher → say `No finding has reached 80% confidence; the lower-confidence ones stay in .colony/oracle/synthesis.md for reference.` and stop.
- Otherwise run step 4 of "Finishing" in
  `colony playbook oracle-loop --text`: the findings numbered in plain
  text with `Reply: keep 1 3 · keep all · none`; each one kept → `colony lesson add`.

### Step 0e: Resume

Read `.colony/oracle/state.json`.

- None → say `There is no research to resume — run /aether-oracle to start one.` and stop.
- `status` is `complete` → say `That research already finished at {overall_confidence}% — run /aether-oracle status.` and stop.
- `status` is `stopped` or `active` → set `status` to `active`, print
  `🔮 Resuming "{topic}" at round {iteration} of {max_iterations}, {overall_confidence}% confident.`,
  then run `colony playbook oracle-loop --text` and carry on from
  "The loop". It reads where it left off from the files.

### Step 1: Wizard, then the loop

1. Run `colony playbook oracle-wizard --text` and execute it: the
   `R E S E A R C H   W I Z A R D` banner; the topic; a research brief he
   approves or edits (at most 2 revision rounds); one round of questions for
   type, depth, target confidence (80 / 90 / 95 recommended / 99%) and scope;
   a check for an open run; the state files written to `.colony/oracle/`; the
   `R E S E A R C H   C O N F I G U R E D` summary.
2. Run `colony playbook oracle-loop --text` and execute "The loop": one
   🔮🐜 Oracle helper per round at the weakest question, one line per round —
   `Iteration 4/15 · Confidence 62% · q2 partial (55%)` — until the target is
   reached, every question is answered, the round cap is hit, or the research
   has plateaued. Then the synthesis pass, the finished-research summary, and
   the offer to keep findings of 80% or more as lessons.

Do not stop between rounds to ask whether to carry on. He can interrupt at any
time and run `/aether-oracle stop`.

## Rules

1. Do **not** invoke nested slash commands.
2. Every banner comes from `colony card banner`, printed unchanged; every
   single line follows the colony-look skill.
3. Confidence figures you print are read back from the state files after each
   round, never taken from a helper's sentence (colony-honesty skill). Every
   finding carries at least one source; a finding with no source is not kept.
4. His steering notes apply to research: a never-do-this note is a hard
   constraint, a focus note pulls the choice of question (colony-steering).
5. The same loop playbook serves `/aether-plan` and `/aether-build` through its
   "Called from plan or build" section — short, bounded, no wizard.
6. Only the four hard stops in the colony-hard-stops skill stop work.

## Final Output

The finished-research summary, the kept-lessons line, the answer to his core
question in two or three plain sentences labelled as the Oracle's finding with
its confidence, and last the Next Up card (`colony card next`) exactly as the
program printed it.
