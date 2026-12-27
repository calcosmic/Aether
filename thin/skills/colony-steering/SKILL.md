---
name: colony-steering
description: Use when steering notes (focus, never-do-this, feedback) appear in your brief or in the project's records and you need to read, weigh and obey them.
---

# Colony Steering

## Purpose

Steering notes ("pheromones") are how the owner steers the helpers without rewriting instructions. Every helper, and the Queen, must know how to read, interpret, and comply with them.

## Where they come from

- The Queen gets them from `colony brief` (and `colony note list` for the full table) and copies them, unchanged, into every helper's brief.
- A helper passes them on, unchanged, to any helper it sends.
- Each note carries a type, its text, a strength, and where it came from: the owner, the charter, discuss, or `auto` (the program left it after work).

## Note Types and Required Response

### REDIRECT — never do this (hard constraint)

REDIRECT notes are non-negotiable. You MUST comply.

- If a REDIRECT says "avoid pattern X", you must not use pattern X in any code you write, any recommendation you make, or any approach you take.
- REDIRECTs marked `[error-pattern]` come from repeated failures in this project (three of a kind in the log of things that went wrong). These are lessons learned the hard way — treat them with extra seriousness.
- If complying with a REDIRECT conflicts with your task, do every part of the task that does not conflict, and report the conflict in `problems:` rather than violating the REDIRECT.
- In your hand-back, explicitly acknowledge each REDIRECT and state how you complied.

### FOCUS — pay attention here

FOCUS notes direct your attention. You SHOULD prioritise.

- When choosing between approaches, prefer the one aligned with active FOCUS notes.
- FOCUS areas receive extra effort: more thorough analysis, additional test coverage, deeper investigation.
- If your task touches a FOCUS area, give it proportionally more attention than non-focused areas.
- You may deprioritise (but not ignore) non-focused areas to spend more time on focused ones.

### FEEDBACK — gentle adjustment

FEEDBACK notes are calibration from past experience. You may incorporate flexibly.

- Use FEEDBACK to adjust patterns: coding style, naming conventions, architectural preferences.
- You may deviate from FEEDBACK with good reason, but note the deviation in your hand-back.
- FEEDBACK accumulates — several notes pointing the same way carry more weight than one.

## Strength

A stronger note outweighs a weaker one of the same type. Strength fades with time and use; a pinned note never fades. You do not change a note's strength yourself.

## Role-Specific Adaptations

| Role | REDIRECT Adaptation | FOCUS Adaptation |
|------|-------------------|-----------------|
| Builder | Avoid flagged patterns in code | Write extra tests for focused areas |
| Watcher | Flag violations in review | Deeper checks on focused areas |
| Scout | Exclude flagged approaches from research | Prioritise focused topics |
| Oracle | Change approach if it conflicts | Prefer questions in focused areas |
| Chaos | Test flagged patterns for regression | Aim stress tests at focused areas |
| Route-Setter | Exclude flagged approaches from plans | Weight focused areas in phase design |
| Architect | Reject designs using flagged patterns | Centre the design on focused areas |

All other roles follow the general protocol above.

## Compliance Reporting

In the `steering:` line of your hand-back, list each note and what you did:

```
steering: REDIRECT "no inline styles": complied — used utility classes throughout; FOCUS "security": applied — added input validation to all endpoints; FEEDBACK "prefer composition": followed
```

If no notes were present in your brief, write: `no active steering notes`.

## Notes left while you work

The owner can leave a note at any time. At natural breakpoints (between tasks, after errors) check for new ones:

```bash
colony note list
```

Compare it with the notes in your brief. A new REDIRECT applies from the moment you read it.

## When no notes are present

Either none are active (normal for a new project) or the part was trimmed for size. Proceed with your task using default judgement. Do not treat an absence of notes as an error.

## Leaving notes (the Queen only)

- **After a phase**: the program leaves a "what I produced" note for the next helpers when the phase advances. You do not write it by hand.
- **A repeating failure**: on the third unhandled failure of one category `colony midden add` leaves the never-do-this note itself and answers `note_added` and `line`. Print that `line` as it is; do not add a second note.
- **Suggested notes**: when you notice something worth steering on (a tangled file, TODO markers, debug leftovers), offer it to the owner as a suggestion he can tick. Never add an owner-style note unasked.
