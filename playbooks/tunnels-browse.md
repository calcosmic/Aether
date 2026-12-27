# Tunnels — playbook

Read by `/aether-tunnels` (and `/aether-history archived`) when he opens one
archived project, compares two, or imports from one. The timeline itself needs
no playbook: it is one card, printed unchanged.

The three kinds of archive behave the same on screen:

| Made by | Lives in | What it holds |
|---|---|---|
| This build | `.colony/chambers/<date>-<goal>/` | Every record, verified by hash |
| Shell era | `.aether/chambers/<date>-…/` | `COLONY_STATE.json`, `CROWNED-ANTHILL.md`, `manifest.json` |
| TypeScript era | the machine-wide store, `chambers/chamber-*/` | `manifest.json`, `receipt.json`, the project record |

`colony tunnels` reads all three through read-only adapters. You never open
these folders to change anything, and you never convert one shape to another.

---

## Opening one

`colony card chamber --id <id>` draws the whole view:

- header `CHAMBER DETAILS — {chamber name}`;
- the celebration page (`CROWNED-ANTHILL.md`) in full when the archive has
  one — this IS the seal ceremony record;
- for an older archive without a page: the plain facts from its manifest
  (goal, milestone, phases done of total, when it was filed, how many
  decisions and lessons) under the line "(No seal document — this chamber was
  created before the sealing ceremony was introduced)";
- `Chamber integrity:` verified / hash mismatch / could not check;
- what can be brought back: how many steering notes and lessons;
- the footer naming the commands to import from it, compare it, or return.

The card is capped at the height of his window. When the celebration page is
longer than the card shows, add one line beneath: `The full page is at
{page path}.` — and read it out only if he asks.

**If the chamber is not found:** the card says so and lists what exists. Print
it unchanged.

**If integrity says "hash mismatch":** say one sentence — the archive's files
differ from what was recorded when it was filed, so treat its contents with
care — and carry on. Note it once:
`colony midden add "Archive {name} failed its integrity check" --category archive`.
Do not refuse to show or import it.

---

## Comparing two

`colony card compare --a <id> --b <id>` draws the side-by-side table: goal,
milestone, phases done of total, decisions, lessons, date, and each project's
label (verified / not verified: phases …).

Beneath the card add the growth lines, from `colony tunnels compare <a> <b>`
(JSON) — only figures that are in that result:

```
Growth Between Chambers:
  Phases: +{phases_diff} ({phases_a} -> {phases_b})
  Decisions: +{decisions_diff} new
  Learnings: +{learnings_diff} new
  Time: {time_between} days apart
```

Then one line of reading: "Colony grew" when the later one finished more
phases, "Colony reduced (unusual)" when fewer, "Same milestone reached" or
"Milestone advanced: {a} -> {b}".

If the result lists the decisions and lessons that are new in the later
project, show them: all of them when there are 5 or fewer, otherwise the first
3 and "...and {N-3} more".

When one side is an old-shape archive that lacks a figure, show `—` for it and
do not estimate.

---

## Importing

`colony tunnels import <id>` pulls an archived project's steering notes and
lessons into the current project. `--notes` or `--lessons` narrows it. `hub`
in place of an id pulls from the old machine-wide store of shared lessons.

Import behaviour (the program's, stated so you can explain it):

- Additive — his current notes and lessons are never overwritten.
- Each imported item is tagged with the project it came from.
- A lesson he already has is confirmed (made stronger), not duplicated.
- On any clash the current project wins.

Because it only adds, do it when he asks. No "are you sure?".

**No live project here** (just after an entomb, before the next init): the
program sets up empty records and imports into them; the next `/aether-init`
keeps them. Say that in one sentence.

### After an import

Three or four plain lines, no banner:

```
Brought back from {source project}
  Steering notes: {notes}
  Lessons: {lessons}
Run /aether-pheromones to see the notes, /aether-memory-details for the lessons.
```

If both counts are 0, say so plainly: that archive had nothing to bring back,
or everything in it was already here.

---

## Edge cases

- **Damaged manifest in one archive** → the timeline shows "Invalid manifest"
  for that entry and lists the rest.
- **An archive missing its project record** → shown as "Incomplete chamber";
  it can still be opened for what it has.
- **Very long timeline** → the card shows the newest and says how many more
  there are; `/aether-tunnels --all` and a number from the list reach the rest.
- **He names a project by its goal rather than its folder** → any unique part
  of the name works; if two match, show the timeline and ask him which number.
