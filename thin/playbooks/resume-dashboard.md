# Resume — playbook

Read by `/aether-resume` when the answer from `colony resume` needs more than
the two plain sentences the command file gives.

---

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `why.txt` = <what doctor said>.

## Where the restore came from

`colony resume` always says which of two sources it used. He is always told,
in one sentence, beneath the card.

| `source` | What happened | Say |
|---|---|---|
| `pause note` | `/aether-pause` wrote `.colony/HANDOFF.md`, and it is at least as new as the last recorded event | `Restored from your pause note of {date}.` |
| `rebuilt from records` | No pause note; or the records moved on after it was written (a phase advanced, a check ran); or the note could not be read | `No pause note was found, so this was rebuilt from the project's records.` — or, when a note existed but was stale: `Your pause note was older than the records, so this was rebuilt from the records.` |

Both are equally trustworthy for progress: phase status always comes from the
plan and the check evidence. What a rebuild cannot know is what was in your
head at the pause — the "what was happening" sentence. When rebuilt, do not
make one up; the card leaves that part out.

---

## Drift

Drift is the gap between what the records describe and what is on disk now.
The program measures it with git: files changed since the pause (or since the
last recorded event), whether new commits arrived, and the current branch.

- **None** → say nothing about drift.
- **Small** (a handful of files) → the one sentence from the command file.
- **Large** (many files, a different branch, commits that are not Aether's) →
  the one sentence, plus the three or four most-changed paths from
  `drift.files`, plus this when a finished phase's files are among them:
  `Phase {n} now shows "checked on older code" — /aether-continue re-runs its
  checks.` That label is the program's; you are only pointing at it.
- **Not a git project** → drift cannot be measured. Say exactly that in one
  sentence; do not guess.

Drift never blocks and never triggers work on its own.

---

## Damaged records

Two different things, handled differently.

**Changed outside Aether** (the event history's chain of hashes does not line
up — someone, or some tool, edited a record by hand). This is noticed, not
blocked:

- Say one sentence: `Some of this project's records were changed outside
  Aether; the figures below are what the records say now.`
- Show the dashboard as normal. Point at `/aether-medic` for the detail.

**Unreadable** (a record file is missing or will not parse, so the dashboard
cannot be trusted). Do not auto-fix and do not proceed with made-up data:

1. Run `colony doctor` and read `summary` and `missing`.
2. Say in one or two plain sentences what is damaged and what is intact.
3. Ask once, with AskUserQuestion — this is a real choice about his records:
   - `Keep what is there` — "I carry on with the records as they are; the
     damaged part shows as missing until it is rebuilt."
   - `Undo to the last good copy` — "I put back the last copy the program
     saved before the damage (from {when}). Anything recorded after that is
     lost from the records; your code is not touched."
4. Keep → carry on to the dashboard. Undo → `/aether-medic fix` does the
   restore with a backup first; run that flow, then come back to the
   dashboard.

Note either case once:
`colony midden add "Records damaged at resume" --why @.colony/inbox/why.txt --category records`.

---

## The next command

It comes from `colony resume` (`next`) and is drawn at the top of the card.
For reference, the program chooses it like this, so you can explain it if he
asks:

| The records say | Next | Reason on the card |
|---|---|---|
| Goal set, no plan yet | `/aether-plan` | No plan created yet |
| Plan ready, nothing built | `/aether-build 1` | Plan ready, first phase not started |
| A phase is building or built, not checked | `/aether-continue` | Build in progress — check it |
| The last check left problems | `/aether-swarm` | Problems left by the last check |
| A phase is done, another waits | `/aether-build {next}` | Phase {n} complete, ready for next |
| Every phase is done | `/aether-seal` | All phases complete |
| Sealed | `/aether-entomb` or `/aether-init` | Finished — file it away or start the next |

Alternatives (preview the next phase, check the flags, see full status) are on
the card's "Also:" line. Do not add more.

---

## The short forms other commands use

`/aether-resume` shows the full dashboard. Other commands orient him with less:

- Action commands (build, plan, continue): one line,
  `🔄 Resuming: Phase {current_phase} - {phase_name}`.
- Status: that line plus `Last activity: {when}`.

Those lines are theirs to print; they are listed here so the three forms stay
consistent.

---

## After the dashboard

The program has cleared the paused mark; the hand-off note stays on disk until
the next pause or phase advance rewrites it. End the turn on the card and the
one or two sentences. Do not ask what he would like to do: the card's first
line is the answer.
