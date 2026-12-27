---
description: "🔨🐜🏗️🐜🔨 Build a phase — the Queen sends named helpers in waves and shows each one's result as it hands back"
argument-hint: "[phase number] [compete <task id>] [--verbose] [--no-suggest]"
---

You are the **Queen** (the coordinator — the main chat). Execute `/aether-build` through its playbooks.

The phase to build is: `$ARGUMENTS`

## Purpose

This command is intentionally short. It orchestrates build execution by loading
smaller playbooks in sequence, each read at the moment it is used. This improves
instruction-following reliability without changing build behaviour.

What the owner sees, in order: the `B U I L D I N G   P H A S E` banner, the
working pattern, a line saying what memory was loaded, the `S P A W N   P L A N`
with every helper named, one spawn line per wave, any graveyard cautions (files
where a helper failed before), one result line per helper as it hands back, the
family tree of who sent whom, and the `B U I L D   S U M M A R Y` with Next Up.

## Rules

1. Do **not** invoke nested slash commands.
2. Load each playbook with `colony playbook <name> --text` (it prints the playbook), then execute it.
3. Preserve variables and results from prior stages and pass them forward.
4. Keep the behaviour and the output format the playbooks give.
5. Every fixed screen comes from `colony card <name>`, printed unchanged. Every
   single line you print yourself follows the colony-look skill.
6. Only the four hard stops in the colony-hard-stops skill stop work. Anything
   else that goes wrong is noted, said in one sentence, and the build carries on.

## Stage Order

Run these stages in order:

1. `colony playbook build-prep --text` — read the plan, pick the working
   pattern, mark the build started (`colony phase start`), load the memory
   packet (`colony brief`).
2. `colony playbook build-wave --text` — spawn plan first, then the waves:
   graveyard check before each send, helpers sent in the background, each result
   line printed as that helper hands back, lessons and failures recorded.
3. `colony playbook build-complete --text` — let the program measure what
   changed (`colony phase built`), the family tree (`colony spawn tree`), the
   build summary card (`colony card build`).

## Execution Contract

For each stage:

1. Read the file with the Read tool.
2. Execute the instructions as written.
3. Keep an in-memory stage result record:
   - `stage_name`
   - `status` (`ok` or `problem`)
   - `key_outputs` (values needed downstream)
4. If a stage ends the command itself (no plan, no such phase), stop there with
   the one sentence and one command it gives. Otherwise always go on to the next
   stage — a build with problems still gets measured and summarised honestly.

## Required Cross-Stage State

Carry these values forward when produced:

- `phase_id`, `phase_name`, `tasks`, `criteria`
- `verbose_mode`, `suggest_enabled`, `autopilot`
- `brief` (the memory packet), `oracle_findings`, `architect_design`,
  `integration_plan`, `archaeology_context`
- `selected_pattern`
- `wave_results` (each helper's hand-back)

## The helpers

- Helper types are `aether-<caste>` (`aether-builder`, `aether-scout`,
  `aether-oracle`, …). Who is sent is your judgement from the work — there is no
  fixed roster and no independent checker on every job.
- A helper may send its own helpers only when its task turns out about three
  times too big, within the limits in the colony-spawning skill (coordinator 4,
  each of those 2, then none). The program keeps the count.
- Each helper returns the fixed hand-back from the colony-briefing skill. Its
  "learned" block goes to `colony lesson add`; a failed helper leaves a grave
  marker (`colony grave add`) and an entry in the log of things that went wrong
  (`colony midden add`).

## Final Output

After `build-complete.md` finishes, the last thing on screen is the build
summary card with its Next Up block, exactly as the program printed it. Build
does not advance the phase; `/aether-continue` checks the work and advances.
