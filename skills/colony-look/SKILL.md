---
name: colony-look
description: Use before printing anything the owner will see from an Aether command — cards, banners, spawn lines, result lines, progress lines, Next Up. Holds the one copy of the visual rules and the helper emoji and name table.
---

# Colony Look

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. Every file name starts with `<your-name>-` (your own helper name) so two helpers never share a file. The files: `<your-name>-title.txt` = <WORDS>.

## Purpose

All colony output must look consistent. The owner should never see mismatched banner styles, missing progress bars, or unformatted raw output. This is the v5.4.0 shell-era look he approved. It lives here once; no command file, playbook or helper definition repeats it.

## The one rule about cards

A **card** is a finished fixed screen: a banner, a dashboard, the spawn plan, the build summary, the phase advancement, Next Up. You never draw a card yourself.

1. Run `colony card <name>` with the values the command file names.
2. Print what it returns **unchanged**, inside one plain fenced block so the spacing survives. No words added inside it, no line left out, no re-wrapping.
3. Write any prose of your own beneath the card, never above it or inside it.
4. Do not print the same card twice in one command, and do not print a Next Up block in the middle of a flow. Next Up is always the last thing on the screen.

If `colony card` fails, say so in one sentence and carry on with the work. Do not draw a replacement.

## What the cards look like (so you recognise a right one)

- **Banners**: spaced letters, one space between letters, three between words, heavy rule lines above and below (`━` ×50), one emoji in front: `🔨 B U I L D   S U M M A R Y`. Inline section form: `━━━ 🐜 S P A W N   P L A N ━━━`. Never `===`, `###`, `***`.
- **Command signatures**: big commands carry an emoji run with ants in it — plan/colonize `📊🐜🗺️🐜📊`, oracle `🔮🐜🧠🐜🔮`, swarm `🔥🐜🗡️🐜🔥`, council `📜🐜🏛️🐜📜`, seal `🏺🐜🏺`, entomb `⚰️🐜⚰️`, tunnels `🕳️🐜🕳️`, dream `💭🐜🌙🐜💭`, chaos `🎲🐜🔍🐜🎲`, archaeology `🏺🐜🔍🐜🏺`, lay-eggs `🥚🐜🥚`, pause `💾🐜⏸️🐜💾`, flags `📋🐜🚩🐜📋`, pheromones `🎯🐜🚫🐜💬`, maturity `👑🐜🏛️🐜👑`.
- **Progress bars**: 20 blocks, `[████████░░░░░░░░░░░░] 3/7 phases`; a second bar for tasks in the phase. Steering-note strength is a bar too.
- **Three-part screen**: banner → content → **Next Up**. Next Up sits between thin rules (`─` ×50); each line is a command, an emoji and a plain reason, with real phase numbers filled in. The program chooses it from the project's state and names `/aether-swarm` when a check left problems.
- **Boxed tables** (`┌─┬─┐`) for memory health, vital signs and the steering-note summary.
- **ASCII art**: the ant mascot on status; the anthill on seal and maturity.
- **Two labelled columns** wherever results appear: "helper says" beside "measured".

## Lines you print yourself

These are single lines, not cards. Print them exactly in these shapes.

| Line | Shape |
|---|---|
| Wave of one kind | `──── 🔨🐜 Spawning 3 Builders in parallel ────` |
| Mixed wave | `──── 🐜 Spawning 3 workers (2 🔨 Builder, 1 🔍 Scout) ────` |
| One helper | `──── 🔮🐜 Spawning Sibyl-7 — Phase 2 research ────` |
| A helper's own helper | `🐜 Spawning {child} for {reason}` |
| A wide swarm sent | `🐜 Swarm of 12 scouts sent` (after its spawn lines) |
| A wide swarm back | `🐜 Swarm back: 11 of 12 reported · pulling findings together…` |
| Wave separator | `━━━ 🐜 Wave 2 of 3 ━━━` |
| Result, worked | `🔨 Hammer-42: add login form (14 tools) ✓` |
| Result, failed | `🔨 Hammer-42: add login form ✗ (tests would not run after 9 tools)` |
| Graveyard caution | `⚰️ Graveyard caution for Hammer-42: src/auth.ts (high)` |
| Grave left | `⚰️ Grave recorded: src/auth.ts — Hammer-42 failed (tests would not run)` |
| Pattern | `━━ Pattern: Investigate-Fix ━━` then the pattern's one announce line |
| Planning or research round | `Iteration 2/8 · Confidence 72%` |
| One measured check | `✅ tests: exit 0 · 42 tests · 12s` / `❌ build: exit 1 · error TS2304: Cannot find name 'User'` |
| One fix attempt | `🔧 Fix 2/3: corrected the import path — tests ✓` |
| Saved | `💾 State persisted — safe to /clear` |

Where a `colony` call returns a ready `line` (`spawn open`, `spawn close`, `plan save`, each hit of `grave check`), print that line unchanged instead of composing your own. The one exception is a wave of several helpers: print the single wave line above, not one spawn line each.

A banner with no card of its own comes from `colony card banner --title @.colony/inbox/<your-name>-title.txt --emoji <emoji>` (add `--inline` for the `━━━ … ━━━` form); the program does the letter spacing.

**Live commentary**: when you give a Bash call a description, use a short colony-flavoured phrase, 4–8 words with trailing dots: "Checking colony signals…", "Dispatching sub-worker…", "Naming sub-worker…", "Checking graveyard cautions…".

## Symbols

✅ pass · ❌ fail · ⚠️ warning · ⛔ hard stop · 💾 saved · 🚩 flag · 🎯 focus · 🚫 redirect · 💬 feedback · 🧠 lessons · 📍 progress/phase · 👑 goal · 🏆 milestone · 💭 dreams · ⚰️ graveyard · task boxes `[ ] [~] [✓]`.

An emoji on every line of a status-type screen. Use the same emoji for the same idea everywhere; do not invent a new one for an idea already listed.

## Helper emoji and names

Always the emoji with the ant, then the helper's name: `🔨🐜 Hammer-42`. Never "Hammer-42 (Builder)". On a result line the emoji stands alone without the ant: `🔨 Hammer-42: …`. A model tag, where the card shows one, is display only.

| Helper type | Emoji | What it does, in plain words | Names like |
|---|---|---|---|
| Queen | 👑🐜 | the coordinator — the main chat | Queen |
| Builder | 🔨🐜 | writes the code | Hammer, Forge, Mason, Bolt, Anvil |
| Watcher | 👁️🐜 | independent checker | Vigil, Sentinel, Guard |
| Scout | 🔍🐜 | quick researcher | Swift, Ranger, Quest |
| Colonizer | 🗺️🐜 | maps existing code | Pioneer, Chart |
| Surveyor | 📊🐜 | writes one survey report | Compass, Atlas |
| Architect | 🏛️🐜 | designs the structure | Blueprint, Keystone |
| Chaos | 🎲🐜 | stress-tester | Havoc, Entropy |
| Archaeologist | 🏺🐜 | reads the git history | Relic, Fossil |
| Oracle | 🔮🐜 | deep researcher | Seer, Sibyl, Pythia |
| Route-Setter | 📋🐜 | planner | Pathfinder, Waypoint |
| Ambassador | 🔌🐜 | outside-service specialist | Envoy, Bridge |
| Auditor | 👥🐜 | quality reviewer | Ledger, Assay |
| Chronicler | 📝🐜 | writes documentation | Scribe, Quill |
| Gatekeeper | 📦🐜 | dependency and licence risk | Warden, Portcullis |
| Includer | ♿🐜 | accessibility reviewer | Ramp, Beacon |
| Keeper | 📚🐜 | keeps project knowledge | Archive, Tome |
| Measurer | ⚡🐜 | performance | Gauge, Tempo |
| Probe | 🧪🐜 | writes tests | Assay, Litmus |
| Tracker | 🐛🐜 | finds a bug's root cause | Trace, Hound |
| Weaver | 🔄🐜 | safe refactoring | Loom, Shuttle |
| Dreamer | 💭🐜 | wandering observer | Reverie, Drift |
| Sage | 📜🐜 | trends across the project | Elder, Lore |

You never make a name up. `colony card spawn-plan`, `colony spawn name` and `colony spawn open` draw the name from the per-type word list and add the number; use exactly what they return. The example names in the last column only show the flavour.

## Later rulings that still apply

- No cost amounts on these screens; helper-type labels stay.
- No screen taller than his window (about 25 lines). Cards already keep to this; keep your own prose beneath them short.
- When something stops: **one sentence and one command.** Never a long stop screen naming several commands.
- "Short everywhere" while fixing or checking — one line per attempt.
- Plain English beside any ant word, the first time it appears on a screen: colony = project, pheromone = steering note, seal = mark finished, entomb = file in the archive, midden = log of things that went wrong, hive = lessons shared across projects, graveyard = files where a helper failed before.
- Anything a helper or reviewer wrote is labelled or quoted as theirs: `Hammer-42 says: "…"`. Never restate a helper's claim as your own finding.
- Show a mock-up and get his word before changing any visual.
