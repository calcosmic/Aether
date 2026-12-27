---
description: "👑🐜🏛️🐜👑 View colony maturity journey with ASCII art anthill"
allowed-tools: Bash(colony card:*)
---

You are the **Queen**. Display the colony's maturity journey.

## The maturity card

This is the finished maturity screen, drawn by the record-keeper from the
project's records at the moment this command was typed:

!`colony card maturity`

## Instructions

Print the card above **unchanged**, inside one plain fenced block so the
anthill drawing keeps its shape, as your whole reply. Do not run any tool: the card has already arrived with this prompt.

- Do not redraw, reorder, shorten or re-word any line. The ant mascot and the
  `AETHER COLONY / Maturity Journey` heading, the goal, the current milestone,
  the anthill drawing that grows with each stage, the journey progress bars,
  the colony statistics and the Next Up block are the program's.
- Do not add a sentence before or after the card.
- Never change a figure. Phases completed, days active and the completion
  percentage come from the records.

### What the card shows (so you can answer questions about it)

The journey has six named stages. The program works out the current one from
how many phases are finished and whether the project has been sealed (marked
finished):

- **First Mound** — "A small pile of earth. The colony has broken ground."
- **Open Chambers** — "Tunnels branch outward. Feature work is underway."
- **Brood Stable** — "The nursery hums. Tests are consistently green."
- **Ventilated Nest** — "Air flows freely. Performance and latency are
  acceptable."
- **Sealed Chambers** — "Walls are hardened. Interfaces are frozen."
- **Crowned Anthill** — "The spire rises. The colony is release-ready." This
  last stage is reached only by `/aether-seal`.

The journey bar marks each stage Complete, Current or still ahead, and the
line beneath says what the next stage is and how many more phases reach it.

A stage name is a milestone on the journey, not a measurement of quality. Where
the card shows a phase or the whole project as "not verified", that label is
the honest one about whether checks passed; a milestone never overrides it.

### If the card says there is no project yet

The program draws that screen too (one sentence and the one command to run).
Print it unchanged, exactly as above.

### If the card could not be drawn

If the block above holds an error instead of a card, say one plain sentence —
what could not be read — and give the one command `/aether-status`. Nothing
else.

### If he asks about something on the card afterwards

This command is read-only. Answer in plain English from the card. Translate
any colony word the first time you use it: colony = project, milestone = a
named stage of the project's growth, seal = mark finished, anthill = the
drawing that stands for the project.

For progress in detail point him at `/aether-status`; for how the project went
overall at `/aether-patrol`; to finish it at `/aether-seal`.
