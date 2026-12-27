---
description: "➡️🐜🚪🐜➡️ Check the phase that was just built with the project's own checks, extract lessons, and advance to the next phase"
argument-hint: "[--anyway]"
---

You are the **Queen** (the coordinator — the main chat). Execute `/aether-continue` through its playbooks.

The arguments are: `$ARGUMENTS`

## Purpose

This command is intentionally short. It orchestrates checking and phase
advancement via smaller playbooks, each read at the moment it is used.

What the owner sees: one measured line per check (`✅ tests: exit 0 · 42 tests
· 12s`), short `🔧 Fix n/3` lines if something needed fixing, an
independent checker's lines only when the change was risky or wide, then the
`P H A S E   A D V A N C E M E N T` card with Next Up — or, after the last
phase, `P R O J E C T   C O M P L E T E`.

## Rules

1. Do **not** invoke nested slash commands.
2. Load each playbook with `colony playbook <name> --text` (it prints the playbook), then execute it.
3. Preserve variables and results from prior stages and pass them forward.
4. The project's own checks run **only** through the record-keeper:
   `colony check plan` first (read-only: the exact list), then the whole list
   as ONE call, `colony check run --all --phase N`. That is the single source
   of the word "checked" (colony-honesty skill). Never record a result you did
   not see come back from it.
5. **No approval ritual of your own.** Running the project's own build, types,
   lint and tests is ordinary work; never ask permission for it yourself.
   Whether Claude Code asks before the list is run is decided only by his
   own answer in Claude Code's box (Aether keeps no record of it). Before the first run,
   `colony card check-notice` prints the one sentence that announces it
   (the exact commands, and that Claude will ask the first time): print it
   unchanged BEFORE the run; when it prints nothing, say nothing.
   Never choose or recommend a "don't ask again" answer for him.
6. The independent checker (Watcher) is sent only for risky or wide changes —
   never on every job, never when only documents changed.
7. Every fixed screen comes from `colony card <name>`, printed unchanged.
8. Only the four hard stops in the colony-hard-stops skill stop work.

## Arguments

- `--anyway` — advance even though a check still fails or a blocker is open.
  The phase carries the program's honest label ("built, not checked", and so
  on) onto every later screen.

## Stage Order

Run these stages in order:

1. `colony playbook continue-check --text` — read the project's own
   checks, run them in one call through the record-keeper, fix what is fixable (up to 3
   tries), send an independent checker only if earned, ask "does the app
   actually work?" when there is something to run, look for open blockers.
2. `colony playbook continue-advance --text` — `colony phase advance`
   (extracts lessons, rewrites the context page and the hand-over page), a
   "what this phase produced" note for the next helpers, then the advancement
   card (`colony card advance`, or `colony card complete` after the last phase).

## Execution Contract

For each stage:

1. Read the file with the Read tool.
2. Execute the instructions as written.
3. Keep an in-memory stage result record: `stage_name`, `status`,
   `key_outputs`.
4. If stage 1 decides the phase stays where it is, the command ends there with
   exactly **one sentence and one command**, followed by the Next Up card
   (`colony card next`, printed unchanged) — never a long screen, never a list
   of options of your own. Stage 2 is not run.

## Required Cross-Stage State

Carry these values forward when produced:

- `phase_id`, `phase_name`
- `check_results` (as the record-keeper returned them)
- `watcher_verdict` (if a Watcher was sent)
- `stay`, `stay_reason`, `stay_command`
- `anyway`, `autopilot`
- `next` (the next phase), `complete`

## Final Output

After `continue-advance.md` finishes, the last thing on screen is the
advancement card (or the project-complete card) with its Next Up block, exactly
as the program printed it. State is saved; it is safe to `/clear`.
