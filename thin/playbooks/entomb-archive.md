# Entomb — playbook

Read by `/aether-entomb`. The record-keeper does the archiving; this playbook
is the order of events, how to read its answer, and what to say.

---

## What `colony entomb` does, in order

1. Makes the chamber (archive folder) `.colony/chambers/<date>-<goal>/`.
   Date first, then the goal cut to a short name. If that name is taken it
   adds a counter; it never overwrites an existing chamber.
2. Copies everything: goal and charter, the plan with every phase's measured
   label, the event history, check evidence, who-sent-whom, steering notes,
   flags, lessons, the log of things that went wrong, grave markers, the
   celebration page (`CROWNED-ANTHILL.md`), `QUEEN.md`, the hand-off and
   context pages, survey reports, research, dreams and reports.
3. Verifies the copy file by file, by hash. **Nothing is cleared until every
   file matches.**
4. Keeps for the next project: every lesson at full strength (never downgraded
   for being archived), open flags, pinned steering notes.
5. Clears the working records so the project folder is ready for a new goal.
6. Writes a short hand-off saying which chamber the last project went to.

The seal label travels with the archive: a project closed as
"not verified: phases 2, 3" shows that label in the archive forever.

---

## Reading the result

The result holds `chamber`, `path`, `files`, `verified`, `kept{lessons, flags,
notes}` and `label`.

- `ok: true` and `verified: true` → go to the command's Step 3 and show the
  receipt card.
- `verified: false` → the copy did not match and nothing was cleared. Follow
  the command's "If the copy could not be verified".
- `ok: false` for another reason → one sentence using the `error` text, say
  plainly that nothing was archived or cleared, and give the one command
  `/aether-entomb`.

Never tell him the project is archived unless `verified` is true.

---

## What you may add beneath the card

Nothing, in the ordinary case: the card and its Next Up are the whole screen.

One sentence is right in these cases only:

- **Flags or notes were carried.** `{n} open flags and {m} pinned steering
  notes came with you into the next project.` (Only when the numbers are not
  already on the card.)
- **The project was closed unverified.** Nothing extra: the label is on the
  card. Do not apologise for it or explain it again.
- **He gave an archive name and the program changed it** (a clash). Say the
  name it actually used.

---

## What comes next (so the hand-over makes sense)

- `/aether-init "<next goal>"` starts the charter flow. Its proposal opens with
  Prior Context — up to three earlier projects here, this one first — and the
  shared lessons arrive already seeded, with no per-lesson question.
- `/aether-tunnels` browses every archived project: the timeline, one opened
  with its celebration page, two compared side by side, and pulling an old
  project's steering notes and lessons into a new one.
- `/aether-go "<what you want>"` does a one-off job without starting a project.

If he asks to undo an entomb: the chamber holds a verified copy of every
record. Say so, and that `/aether-tunnels` opens it. Putting records back as
the live project is not something to improvise by copying files — flag it
(`colony flag add "Asked to restore an archived project" --type note`) and
tell him in one sentence that it needs doing with care, on his word.

---

## Edge cases

- **Sealed with zero phases** → archive it; the card shows 0 of 0.
- **Celebration page missing** though the project is sealed (the seal was
  interrupted) → run `colony seal` once more (it always succeeds and rewrites
  the page), then entomb.
- **He typed `/aether-entomb` twice** → the second run finds nothing live.
  Print `colony card next` unchanged and end.
