# Build, stage 3 of 3 — wrap up

**This stage runs after every helper has handed back.** All values come from actual helper hand-backs and from what the program measured. Follow colony-honesty: a helper's word is "helper says"; only the program's figures are "measured".

### Step 6: Let the program measure the build

Add up, from the hand-backs: `pass_count`, `fail_count`, and `total_tools` (the sum of every helper's `tools`). These are what the helpers say. Then run using the Bash tool with description "Measuring what the build changed…":
```bash
colony phase built {phase_id} --pass {pass_count} --fail {fail_count} --tools {total_tools} --summary @.colony/inbox/summary.txt
```

It compares the files now with the snapshot `phase start` took. It returns what was measured: `changed` (number of files), `changed_files`, `changed_nothing`, `duration_s` and the phase's `label`.

- **`changed_nothing` is true** → the label reads "built, changed nothing". The build is not counted as done. Log it: `colony midden add "Phase {id} build changed no files" --why @.colony/inbox/why.txt --category empty-build --phase {phase_id}`.
- **Claims that do not match.** Compare each helper's `files_created` and `files_modified` with `changed_files`. For each file a helper claims that is not there, print a plain one-liner — `Hammer-42 says it created src/api/auth.ts — the program found no such change.` — and note it: `colony flag add @.colony/inbox/title.txt --type issue --phase {phase_id} --source "{ant_name}"`. Carry on.

- **Too big?** If it returned `tidy`, the program measured that this build pushed a code file past 300 lines, or landed more than 10 new files in one folder. Print `tidy.line` unchanged on its own line just above the build summary (`🧹 Getting big: … — /aether-go "tidy up …" would split it up safely.`). If a helper's hand-back names a function it wrote or grew past 50 lines, add one line in the same style naming that function. A nudge only: nothing is held up and no helper is sent unasked.

Build does NOT mark the phase finished, and it does not advance. `/aether-continue` checks the work and advances.

### Step 6.1: Stress test — never unasked

The stress-tester (🎲🐜 Chaos) is not sent automatically. Send one at the files this build changed only when he has switched it on — `colony brief` returned `stress_test: "on"` (he typed `/aether-chaos on`; `/aether-chaos off` turns it off again), or a steering note asks for it — and never on a phase that changed only documents. Send it like any single helper (`colony spawn open --caste chaos --task "Stress test of Phase {id}" --phase {phase_id}`, the spawn line, `subagent_type` = the `agent` returned, the changed files in its brief, `colony spawn close`, the result line). Each finding it rates critical or high becomes a blocker: `colony flag add @.colony/inbox/title.txt --type blocker --detail @.colony/inbox/detail.txt --phase {phase_id} --source chaos`. Lesser findings are listed once beneath the summary, quoted as the stress-tester's.

### Step 6.2: Screen-look checkpoint (only if the interface changed)

If `changed_files` includes interface files (pages, components, styles, templates), and `autopilot` is false, ask **one** multiple-choice question:

- **Approve** — the screens look right; carry on.
- **Reject** — something looks wrong; he describes it and it is recorded for fixing.
- **Skip** — he will look later; nothing is recorded as approved.

List the interface files beneath the question. Record his answer: `colony decision add @.colony/inbox/decision.txt --area look --question "Do the changed screens look right?"`. On reject also: `colony flag add @.colony/inbox/title.txt --type issue --phase {phase_id} --source owner`. Under autopilot, do not ask; keep the file list for the final summary.

### Step 6.3: Questions the helpers raised

If any hand-back had `questions:`, ask them now — together, in one multiple-choice round where possible, each option saying what choosing it means. Save each answer so every later helper receives it:
```bash
colony decision add @.colony/inbox/decision.txt --area unclear --question @.colony/inbox/question.txt --source "{ant_name}"
```
Under autopilot, keep them for the final summary instead.

### Step 7: The family tree and the build summary

Everything in this step is printed in this order, and the summary card is the last thing on the screen.

**1. The family tree.** Run using the Bash tool with description "Drawing the colony family tree…":
```bash
colony spawn tree --phase {phase_id} --text
```
Print it unchanged. It shows who sent whom, each helper's result, and every time a helper was told to do the work itself. (If only the Queen sent helpers and none of them sent their own, the tree is short; print it anyway.)

**2. Only what applies, one line each:**

- **If every helper in a wave failed**, exactly one sentence: `Every helper in Wave {X} failed, so the later waves were not started.`
- **Tasks skipped** because the task they depend on was flagged: `Skipped: Task {id} (waits on Task {id}).`
- **If `verbose_mode` is true**, under `colony card banner --title "Details" --inline`: tasks done, tests each helper says it wrote, lessons stored, and each helper's `steering:` line, quoted as theirs.
- **If a lesson became proven** in this build (`colony lesson add` answered `strength: proven`): `🧠 {n} lesson(s) now proven — they will be offered for sharing when the project is finished.`

**3. The summary card.** Run and print unchanged:
```bash
colony card build --phase {phase_id}
```

The card draws `🔨 B U I L D   S U M M A R Y`: the phase, the pattern, helpers passed and failed, tool calls, duration, what the program measured the build changed, and **Next Up**, which the program chooses from the project's state — the check when the build went through, `/aether-swarm` when it left problems. Print nothing after it.

The build is finished. The hand-over page and the context page are rewritten by the program when the phase advances.


**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `summary.txt` = {one line: what the phase built}; `why.txt` = {best reason from the hand-backs}; `title.txt` = {finding} / Screen look rejected: {his words}; `detail.txt` = {how to reproduce}; `decision.txt` = Screen look after Phase {id}: {approved|rejected: his words|skipped} / {his answer, as a settled sentence}; `question.txt` = {question}; `title.txt` = Claim does not match the files: {file}.