---
description: "👁️🐜 Live view of what the helpers are doing — shown right here in this window, never in a second terminal"
argument-hint: "[replay] [tree]"
allowed-tools: Bash(colony card:*), Bash(colony statusline:*)
---

You are the **Queen** (the coordinator — the main chat). Show live visibility into colony activity, inline, in the one window he is already using.

The arguments are: `$ARGUMENTS`

## The live view, as it stands right now

!`colony statusline`

!`colony card tree`

## Instructions

### Step 1: Pick the view

- **No arguments** → the live view above is the answer: the status line, then
  the family tree. Print both unchanged, inside one plain fenced block, exactly
  as they arrived with this prompt. Make no tool call.
- **`replay`** → the last run, played back from the event timeline in the
  order things happened: each helper sent, each hand-back, each grave marker,
  each check. Run this and print it unchanged instead of the live view:
  ```bash
  colony card replay --limit 30
  ```
- **`tree`** → who sent whom across the whole project, not just this phase. Run this and print it
  unchanged instead of the live view:
  ```bash
  colony spawn tree --all --text
  ```

Print exactly one of the three. Never two.

### Step 2: Say what he is looking at (one line)

Beneath the card add one plain line, and nothing more:

- Helpers are out: `{n} helper(s) out right now — run /aether-watch again for a fresh look.`
- Nobody is out: `Nobody is out right now — /aether-watch replay shows the last run.`
- Replay: `That was the last run, as it happened.`

## What the live view shows

The card is drawn by the program from its own records, which the helper
start and stop hooks keep up to date, so it is right even when this chat has
been cleared or shortened:

- the status line: the phase, the helpers that are out right now by name, and
  the next command
- the family tree for the phase: each helper with its emoji and name, whose
  helper it is if another helper sent it, and its result so far
  (✓, ✗, or still out)
- any helper that was told to do the work itself because the budget was used up

## Where else he sees helpers, without asking

He does not need this command to follow a build. Three things already show the
work live in this same window:

1. the spawn plan and spawn lines the Queen prints before sending (a wide
   sweep says how many: `🐜 Swarm of 12 scouts sent`);
2. each helper's result line, printed as that helper hands back;
3. the status line at the bottom of the window, which names who is out now.

`/aether-watch` is the on-demand look, and the replay afterwards.

## Rules

1. **Never open, suggest or mention a second terminal window, tmux, or a
   separate watcher process.** Everything shows inline, here.
2. The card is printed unchanged (colony-look skill). You do not draw a live
   view yourself, and you do not read the record files to build one.
3. This command changes nothing: no records written, no helpers sent, no checks
   run.
4. If the card says Aether is not set up in this folder, pass that on in its
   own words and stop.
