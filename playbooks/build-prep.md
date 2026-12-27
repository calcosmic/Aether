# Build, stage 1 of 3 — prepare

You are the **Queen** (the coordinator — the main chat). You DIRECTLY spawn multiple workers — do not delegate to a single Prime Worker.

Follow the colony-look skill for everything printed, and colony-hard-stops for the only four things that stop work. Carry these values forward to the next stages: `phase_id`, `phase_name`, `tasks`, `criteria`, `brief`, `selected_pattern`, `verbose_mode`, `suggest_enabled`, `autopilot` (true when `/aether-run` is driving).

### Step 1: Read the arguments and the plan

**Parse the arguments:**
1. The phase number is the first argument. If there is none, use the plan's `current` phase.
2. Flags: `--verbose` or `-v` → `verbose_mode = true`; `--no-suggest` → `suggest_enabled = false`. `compete {task id}` (or `--compete {task id}`, or his plain words "let two helpers compete on 2.1") → `compete_task = {task id}`: that one task is run as a competition (build-wave, "Competition"). Defaults: `verbose_mode = false`, `suggest_enabled = true`, no competition.

Run using the Bash tool with description "Reading the colony plan…":
```bash
colony plan show --phase {phase_id}
```

- **No plan yet** (no phases) → say `There is no plan yet — run /aether-plan.` and end the command.
- **No such phase** → say `Phase {id} is not in the plan — run /aether-status to see the phases.` and end.
- **Phase already advanced** (its status starts with `done`) → say `Phase {id} is already finished — run /aether-build {next_id}.` and end. (To build it again anyway he says so, and you carry on.)

Keep `phase_name`, the `tasks` (id, description, depends_on) and the success `criteria`.

**Which project?** If his words name a project that is not the one in this folder, say which project this folder is and ask once which he means. Otherwise never ask.

### Step 2: Select the working pattern

Examine the phase name and task descriptions. Select the first matching pattern:

| Phase contains | Pattern | Announce line |
|----------------|---------|---------------|
| "bug", "fix", "error", "broken", "failing" | Investigate-Fix | `Using pattern: Investigate-Fix (Symptom → Isolate → Prove → Fix → Guard)` |
| "research", "oracle", "explore", "investigate" | Deep Research | `Using pattern: Deep Research (Oracle-led)` |
| "refactor", "restructure", "clean", "reorganize" | Refactor | `Using pattern: Refactor (Snapshot → Restructure → Verify Equivalence)` |
| "security", "audit", "compliance", "accessibility", "license" | Compliance | `Using pattern: Compliance (Auditor-led audit)` |
| "docs", "documentation", "readme", "guide" | Documentation Sprint | `Using pattern: Documentation Sprint (Chronicler-led)` |
| (default) | SPBV | `Using pattern: SPBV (Scout → Plan → Build → Verify)` |

Keep it as `selected_pattern`. It is announced in Step 3 and shown on the build summary.

### Step 3: Mark the build started

Run using the Bash tool with description "Marking build start…":
```bash
colony phase start {phase_id} --pattern @.colony/inbox/pattern.txt
```

This marks the phase as building and takes a snapshot of the working files, so the program can later measure what the build really changed. It also returns the phase's open `blockers`.

Then print the opening, in this order:

1. `colony card banner --title @.colony/inbox/title.txt --emoji 🔨` — printed unchanged.
2. `📍 Phase {phase_id}: {phase_name}`
3. `━━ Pattern: {selected_pattern} ━━` and the pattern's announce line.

### Step 3.5: Blocker advisory (does not stop the build)

The program itself puts the advisory on his screen the moment he sends `/aether-build` or `/aether-run` (it arrives as a notice above your reply, and you are told so). When you were told that, do not print it again. Otherwise: if `phase start` returned no blockers, print nothing; if it returned some, print:
```
⚠️  BLOCKER ADVISORY: {count} unresolved blocker(s) for Phase {id}
   - [{flag.id}] {flag.title}

Proceeding anyway…
```
Then carry on. Put each blocker that touches a task into that task's helper brief.

### Step 4: Load colony context

Run using the Bash tool with description "Loading colony context…":
```bash
colony brief --phase {phase_id}
```

This is the capped packet every helper is handed (see the colony-briefing skill): the goal and charter, settled decisions, steering notes (never-do-this first), top lessons including those shared from his other projects, survey extracts, open blockers and his preferences. Keep its `text` as `brief`. You do not read the record files yourself to rebuild it.

Print one line so he sees memory arrived, using the counts in the packet's `parts`:
```
🧠 Loaded: {n} steering notes · {n} lessons · {n} decisions · survey {present|none}
```

**Dreams are checked before a phase builds.** If `phase start` (Step 3) returned a `dreams_waiting` line, print that line unchanged here (`💭 6 dreams waiting — latest: "…" — /aether-interpret`). It holds nothing up. If it returned none, say nothing.

### Step 4.05: The project's own checks, said once before any helper runs one

Run using the Bash tool with description "Reading the project's checks…":
```bash
colony check plan --phase {phase_id}
```

It runs nothing. Keep the `tests` line (its folder and command) as `tests_line` for the builders' briefs.

Then the notice, before any helper is sent. Unless `autopilot` is true (autopilot's opening card already carried it) or you were told at the start of this turn that the program has already shown him the `🧪` notice, run:
```bash
colony card check-notice
```
- It printed a `🧪` sentence → print that sentence **unchanged** as your message text now. It names the exact commands and says Claude will ask the first time a builder runs its tests, so the box never arrives unannounced.
- It printed nothing → his own Claude settings already let the checks run (or there is nothing to run): no box will appear, so say nothing.

Never choose or recommend a "don't ask again" answer for him.

### Step 4.1: Archaeologist pre-build scan (only when it earns it)

**Conditional step — only fires when the phase makes risky edits to existing files.**

Look at each task. Signals that existing code will change: words like "update", "modify", "integrate into", "extend", "refactor", "fix", and paths that already exist in the repo. If ALL tasks only create new files, skip this step silently.

Decide from the record, not from a feeling: run `colony card history-risk --phase {phase_id}` (read-only; it looks at the git log of each existing file the tasks name). If its last line says `Send an Archaeologist before the builder: yes`, you send one before any builder — not optional, not a judgement call. If it says `no`, skip silently and say nothing. When you send one:

1. `colony spawn open --caste archaeologist --task "Phase {id} history scan" --phase {phase_id}` and print the `line` it returns (`──── 🏺🐜 Spawning {name} — Phase {id} history scan ────`).
2. Send it (Agent tool, `subagent_type` = the `agent` returned) with its name, depth and parent, the list of existing files, and the question: why does this code exist, what bugs were fixed here, what must not be undone.
3. `colony spawn close "{name}" --ok --tools {tools} --summary @.colony/inbox/summary.txt`, print the result `line`, and keep its findings as `archaeology_context` (cap at 4000 characters; if longer, cut and append `[archaeology truncated]`).

A failed or empty scan never holds the build up.

### Step 4.15: Care zones (only when the owner has written some down)

If the project has a plain file `CARE-ZONES.md` in its top folder (his own words: lines such as `careful: src/payments/ — money moves here`, `fast: prototypes/`, `deprecated: legacy/ — being replaced by src/new/`), run `colony card zones --phase {phase_id}` (read-only: it matches each task's named paths against that file). Print the card unchanged. If its last line says `Care rules apply: yes`, then for each task the card lists:
- **careful** — put into that helper's brief: "CARE ZONE (careful): make the smallest change that does the task, write the test first, name every file you touch in your hand-back." After the wave hands back, send one 👥🐜 Auditor to read what changed in that zone (read-only, one pass, findings listed at the end — it never holds the phase).
- **fast** — no Archaeologist, no reviewer for that task; the helper just builds.
- **deprecated** — put into the brief: "CARE ZONE (deprecated): do not extend this code; change only what the task names; new code goes outside it; say in your hand-back what you left alone."
No file, no zones, or `Care rules apply: no` → say nothing and carry on. The file is the owner's, in his project: when he says in plain chat that an area is careful, fast-changing or being retired, add one line to it with the Edit tool (create it when missing) and say so in one line.

### Step 4.2: Suggest steering notes (light)

**Skip only if `suggest_enabled` is false or `autopilot` is true.** Otherwise always run the card below: whether anything is worth suggesting is decided by what it counted, never by a feeling, and never skipped because the task itself mentions the same markers.

Run `colony card suggest --phase {phase_id}` (read-only: it counts leftover TODO/FIXME markers, debug leftovers and very long files in the files the tasks name). If it lists suggestions, print the card unchanged and offer **at most three** of them as suggested focus notes in **one** multiple-choice question where he ticks the ones to keep (use each suggestion's own note words). If it says nothing is worth suggesting, say nothing and carry on. Each option says in plain words what the helpers will do differently if he ticks it.

For each one ticked:
```bash
colony note add focus @.colony/inbox/note.txt --source suggested --phase {phase_id}
```
Print `✓ {n} FOCUS note(s) added`, then refresh `brief` with `colony brief --phase {phase_id}` so the helpers receive them. If he ticks none, carry on without comment.

### Step 4.3: Skills for the helpers

`brief` already carries a `KNOW-HOW FOR THIS JOB` part when a how-to guide fits the work — one of the project's own (`.claude/skills/`, including any made with `/aether-skill-create`) or one from the shipped library — with the file each helper must read first. It reaches every helper with the rest of the brief; pass it on unchanged. Do not load skill bodies into this chat, and do not add guides the brief did not name.

**Next:** run `colony playbook build-wave --text` and carry on.


**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `title.txt` = BUILDING PHASE {phase_id}; `summary.txt` = {summary}; `note.txt` = {note}; `pattern.txt` = {selected_pattern}.