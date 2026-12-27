# Continue, stage 2 of 2 — advance

This stage runs when the check stage decided the phase moves on. One record-keeper call does the bookkeeping; you print what it produced. Follow colony-look and colony-honesty.

### Step 1: Advance the phase

Think back over the phase as a whole. If it taught something no single helper wrote down — a way of splitting the work that paid off, a check that caught what the helpers missed, a fix that cured a failure — put it in a plain sentence. At most three; none is fine.

Run using the Bash tool with description "Advancing the colony…":
```bash
colony phase advance {phase_id} --lesson @.colony/inbox/lesson.txt --lesson @.colony/inbox/lesson.txt
```
(leave `--lesson` out when there is none.)

In one go the record-keeper:

- records the phase finished with the label the evidence supports (it works the label out itself; you do not pass one in);
- **extracts lessons** from the phase's records, and makes stronger the ones this phase confirmed (guess → habit → proven);
- rewrites the always-fresh context page (`.colony/CONTEXT.md`) and the hand-over page (`.colony/HANDOFF.md`), so `/clear` is safe from this moment;
- moves the project to the next phase, or marks the plan complete.

It returns `completed` (the phase with its `label`), `next` (the next phase, or null), `lessons`, `open_blockers`, `complete`, and the name of the card to print.

If the call answers `ok: false`, say so in one sentence, log it with `colony midden add "phase advance failed" --why @.colony/inbox/why.txt --category record-keeper --phase {phase_id}`, and end with `colony card next` printed unchanged. Do not edit the record files by hand to make it advance.

### Step 2: Leave a note for the next helpers

So the next phase's helpers know what now exists, leave one short "what this phase produced" note — what was built and where it lives, in one sentence:
```bash
colony note add feedback @.colony/inbox/note.txt --source auto --phase {next_id}
```
Skip this when that was the last phase.

### Step 2.2: The Critic's marks (only when the phase earned a look back)

Send one 🧐🐜 Critic when `colony phase advance` answered `critic_due: true` (the program counted from its records: **three or more tasks**, or **any helper failed in this phase**, and no Critic yet; `critic_reason` says which). When it is true the Critic goes: a look back at a phase where a helper failed is how he learns which kind of helper to trust, so it is not an optional extra and "the change was small" is no reason to skip it. The only exceptions are — never when only written notes or documents changed, never twice for the same phase, and never on a quick job. Otherwise skip silently (no ceremony on small jobs).
`colony spawn open --caste critic --task "Look back at Phase {id}" --phase {phase_id}`, print the `line`, send `aether-critic` (Agent tool) with the phase's tasks, the check result word, who was sent and who failed (all from `colony phase {id}` and `colony card tree --phase {phase_id}`), then `colony spawn close "{name}" --ok --tools {n} --summary @.colony/inbox/summary.txt` where `summary.txt` starts `Marks: plan {a}/5, checking {b}/5, care {c}/5 —`, then its one-line headline. Print its result `line`, then its three points (went well / badly / adapt next) as **the Critic's view — an opinion, not a measurement**; the marks are never mixed into the program's own "checked" word. For each helper that failed, it adds one plain line on why (a fact from its hand-back) — that is the helper quality note; the program's own tally per helper kind is in `/aether-status trend`. Its advice becomes a feedback note for the next phase only when he says so. **Keep its advice for the finish:** add one `--advice "<one adapt-next point, plain words>"` to the same `colony spawn close` for each of its adapt-next points (at most three). The program keeps them as the Critic's advice and `/aether-seal` offers them in its tick list — nothing is shared unless he ticks it there.

### Step 2.5: Let the notes tune themselves

A steering note gains trust when it was used in work that then passed its checks, and loses it when the helpers had to work round it. Only when `completed.label` says the phase is **checked** (the program's own measurement), read the builders' `steering:` hand-back lines for this phase and run `colony note list` for the ids. Then, once per note, one Bash call each (description "Tuning the steering notes…"), running whichever one line fits that note. Every `colony` call is its own command: never join two with `;` or `&&`.
```bash
colony note tune {id} --helped      # the helpers said they applied or complied with it
colony note tune {id} --did-not     # the helpers said it did not apply, or that they had to deviate from it
```
A note no helper mentioned is left alone, and so is every note when the phase was not checked. A pinned note never moves (the program holds it). Print nothing unless one changed by 10 points or more across the project; then one line: `🎯 Notes tuned: {id} ↑ {new}% · {id} ↓ {new}%`.

### Step 3: Short lines above the card

Print only what applies, one line each, before the card:

- Small issues the independent checker listed and that were not fixed: `👁️ {Watcher-Name} also noted: "{issue}"` — quoted as the Watcher's.
- If he answered "not tried yet" to the app question: `Not yet tried by you — worth a look before the project is finished.`
- **Save the phase to git — done by you, every time a phase is checked and advanced.** Work that is not in git history cannot be undone or delivered. When the project is a git project (`git status` answers) and the phase's `built.changed_files` (from `colony plan show --phase {phase_id}`) still show as changed:
  1. Write the message with the Write tool to `.colony/inbox/message.txt`: one imperative line under 72 characters saying what the phase achieved for him, a blank line, then `Phase {id}: {phase name} (checked)`.
  2. Run plain `git add -- <each of those changed_files that still exists or was deleted>` — those files and no others; never `git add .`, `-A` or `git commit -a`, which would sweep in his other unsaved work.
  3. Run exactly `git commit -F .colony/inbox/message.txt`. The secret check runs on exactly what git commits; if it stops the commit, say what it found in one sentence and leave the files unsaved.
  4. Print one line: `💾 Saved to git: "{first line}" ({n} files)`.
  Never push — sending work anywhere is `/aether-porter`'s job and always his decision. A phase that stayed (not advanced) is not saved. Not a git project → say once per project, in one line: `This folder is not under git, so this work has no history and cannot be undone.`

### Step 4: Show the result — the card is last

**There is a next phase** → run and print unchanged:
```bash
colony card advance
```
It draws `➡️ P H A S E   A D V A N C E M E N T`: `✅ Phase {prev_id}: {prev_name} -- COMPLETED` with the program's label, the lessons extracted, `➡️ Advancing to Phase {next_id}: {next_name}` with its task count, then **Next Up** with the real phase number and the `💾 State persisted` line.

**That was the last phase** → run and print unchanged:
```bash
colony card complete
```
It draws `🎉 P R O J E C T   C O M P L E T E 🎉`: the goal, the phases completed with their labels, the lessons the project learned, and Next Up → `/aether-seal` (mark the project finished).

Print the card once and print nothing after it. Under autopilot, do not print either card; hand `next`, the completed phase's `label` and `complete` back to the loop.

Do not ask whether to clear the chat, and do not ask him to confirm the advance. The command is finished.


**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `lesson.txt` = {phase-level lesson} / {another}; `why.txt` = {its message}; `note.txt` = Phase {id} produced: {what now exists and where}.