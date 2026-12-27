# Build, stage 2 of 3 — the waves

**YOU (the Queen) will spawn workers directly. Do NOT delegate to a single Prime Worker.**

Skills in force: colony-look (every line you print), colony-briefing (what each helper is handed and the hand-back it returns), colony-spawning (the nesting rule), colony-steering, colony-honesty.

### Step 5: Analyze tasks and show the spawn plan

1. **Tasks fall into waves by their dependencies:**
   - **Wave 1:** Tasks with no `depends_on` (can run in parallel)
   - **Wave 2:** Tasks depending on Wave 1 tasks
   - **Wave 3+:** Continue until all tasks assigned
   - Two tasks that write the same file never go out together in the same working copy; send the second after the first hands back. **The spawn-plan card tells you when (a `🌿 Separate copies:` line): obey it — those tasks go out TOGETHER, in one message, each with `isolation: "worktree"`; do not send them one after the other instead (the card's line is the decision, and "one after the other" is only for the case where the card shows no such line).** **Exception — separate working copies:** when two or more helpers of one wave really must run side by side and might touch the same file, send each with the Agent tool's `isolation: "worktree"` option, so each works in its own private copy of the project. Tell each in its brief: when its work is done, commit it inside its own copy with exactly ONE command, `git add -A && git commit -m "<one line>"`, and say its branch name and folder in its hand-back (one command is one permission question, not two). Do nothing else with git in the copy. When all have handed back, bring the work into the project in ONE step, one single command chained with `&&` — `git merge --no-ff {branch1} && git merge --no-ff {branch2} && git worktree remove {folder1} && git worktree remove {folder2} && git branch -d {branch1} {branch2}` — so Claude Code asks him once for the whole merge, then say in one line per branch what came in. The chain stops by itself at the first merge that conflicts: then run `git merge --abort`, say which files clash, and send the second task again alone, after the first (the copies stay until it is merged). Never run git add, commit, merge or worktree remove as separate calls here, and never write a patch file: separate calls are what made nine questions out of one merge. Print `🌿 {name} works in its own copy` beside each such helper's spawn line. Everything else stays in the one shared copy.

2. **Show the spawn plan first — before anything is sent.** Decide who goes (step 3) *before* you draw it, and pass the real cast with one `--cast {task id}={caste}` per task, so a test-writing task shows as a Probe and not a Builder. Run it and print the card itself, unchanged, in one plain fenced block as message text (a sentence describing the plan does not replace the card):
   ```bash
   colony card spawn-plan --phase {phase_id}
   ```
   **A big build gets a team check-in instead.** When the phase needs 5 or more helpers, or 3 or more waves, or he asked to see the team first, decide who goes (step 3 below) first, then draw `colony card spawn-plan --phase {phase_id} --checkin --cast {task id}={caste} (one --cast per task, e.g. --cast 2.1=probe --cast 2.3=builder) --optional {task ids that could be dropped without the phase failing, comma-separated}` instead, print it unchanged, and END THE TURN on its `Reply:` line — send nothing yet (a question box would hide the plan he is approving). His next message decides: `proceed` → carry on; `trim 1.3` → leave those tasks out (`colony plan skip` is for phases; say plainly which tasks you left out and why that is safe); `redirect …` → change the approach as he says, then draw the check-in again. Small builds skip this silently.
   The card draws `━━━ 🐜 S P A W N   P L A N ━━━`: the waves worked out from the task dependencies, each helper with its emoji and name, and the total. It reserves the helper names; from here on a helper's name is whatever `colony spawn open` returns for its task.

3. **Choose who to send — your judgement, no fixed roster:**
   - Implementation tasks → 🔨🐜 Builder
   - Research or look-up tasks → 🔍🐜 Scout
   - Tests only → 🧪🐜 Probe · restructuring without behaviour change → 🔄🐜 Weaver · a bug with no known cause → 🐛🐜 Tracker first, then a Builder · documentation only → 📝🐜 Chronicler
   - A review of code that already exists (quality, security, "is this sound?") → 👥🐜 Auditor · a question about dependencies, licences or known-risk packages → 📦🐜 Gatekeeper · an accessibility task or review of a screen → ♿🐜 Includer · "is it fast enough?", a slow path, a baseline before speeding something up → ⚡🐜 Measurer
   - Writing down what the project knows (patterns, conventions, a decision record) → 📚🐜 Keeper · trends across the project's history → 📜🐜 Sage · connecting to an outside service → 🔌🐜 Ambassador first (Step 5.1), then a Builder · a structure to decide before code → 🏛️🐜 Architect (Step 5.0.2)
   - The reviewers among these (Auditor, Gatekeeper, Includer, Measurer) only read and report; a Builder acts on what they find. Tell the program who really goes, so the card and the tree show it: `colony card spawn-plan --phase {phase_id} --cast 2.1=probe --cast 2.3=builder` (one `--cast` per task).
   - A specialist joins only when the work calls for it. A phase that only changes written notes or documents gets no reviewer and no stress test.
   - **No independent checker (Watcher) is sent by the build.** `/aether-continue` decides whether one has earned its place.
   - The Queen may have up to 4 helpers out at once. A wider wave goes out in batches of 4.
   - Where your choice differs from the card (a Scout where it shows a Builder), say so in one line beneath it: `Task 1.3 goes to a 🔍🐜 Scout — it is a look-up, not a build.`

### Step 5.0.1: Oracle research before the phase (your judgement)

Send an Oracle **before the waves** when the phase touches technology that is unfamiliar here or comes from outside: a library, service or API this project has not used; a technique the survey and lessons say nothing about; a task you could not brief a Builder on with confidence. Otherwise skip silently — there is no depth dial.

When you send one, run `colony playbook oracle-loop --text` and follow its **"Called from plan or build"** section with the phase's tasks as the topic. It prints `──── 🔮🐜 Spawning {oracle_name} — Phase {id} research ────`, keeps its state in `.colony/oracle/phase-{id}/`, and returns `oracle_findings` for the Builder briefs. If it fails, print `⚠ Oracle {oracle_name} research unavailable — proceeding without research context` and carry on.

### Step 5.0.15: A wide sweep before the waves (your judgement)

When a phase first needs a lot of looking — every place a function is called, every file that uses an old pattern, every page that needs the same change — send a **wide swarm** of cheap read-only helpers before the builders, by the "Wide swarms" section of the colony-spawning skill: one `colony spawn open --caste scout --swarm {N} --model haiku …`, a spawn line each, `🐜 Swarm of {N} scouts sent`, then one mid-model helper (or you) pulls the findings together. Size it to the sweep, usually 6–20. These helpers change no files and do not count against the 4-at-once limit for builders. Keep the merged account as `sweep_findings` and put the relevant part in each Builder's brief. For a phase with little to look for, skip silently.

### Step 5.0.2: Architect design (your judgement)

When the phase needs a structure decided before anyone writes code (new components, a data flow, interfaces several Builders must agree on), send one 🏛️🐜 Architect after the Oracle, the same way as any single helper (Step 5.1). Hand it the Oracle findings; keep its decisions as `architect_design` for the Builder briefs. On simple phases skip it silently.

### Step 5.1: Spawn Wave 1 workers (parallel, in the background)

**Outside services.** If a task in the wave connects to an outside service (API, SDK, OAuth, webhook, payments, mail, cloud), first send one 🔌🐜 Ambassador to design the connection: which authentication, which pattern (client wrapper, retry with backoff, circuit breaker), which error cases, which environment variables. Keep its plan as `integration_plan`. No secret is ever written into a tracked file; the plan names the variable and the owner sets it.

**PER WORKER — record the send.** Run using the Bash tool with description "Dispatching builder…":
```bash
colony spawn open --caste {caste} --task-id {task_id} --task @.colony/inbox/task.txt --phase {phase_id}
```
No `--parent` means the Queen is sending. Keep the `name`, `emoji`, `depth` and `agent` it returns. When a helper failed on this task before, the answer also carries `caution` (`⚰️ Graveyard caution for {ant_name}: {file} ({severity})`) and `graves`: print the `caution` line, and put each grave's what and why into that helper's brief as `grave_context`. If it answers `granted: false`, four helpers are already out: wait for one to hand back, then send.

**PER WORKER, before sending — graveyard check.** Take the file paths the task names (files, hints, description). Run using the Bash tool with description "Checking graveyard cautions…":
```bash
colony grave check {file_1} {file_2} … --for "{ant_name}"
```
It covers each file and its folder neighbours. If `count` is above zero, print one caution line — `⚰️ Graveyard caution for {ant_name}: {file_1} ({severity_1}), {file_2} ({severity_2})` — and keep its `text` (already capped at 2000 characters) as `grave_context` for that helper's brief. No paths or no hits → empty, print nothing.

**Announce the wave** immediately before sending: for several helpers, `──── 🔨🐜 Spawning {N} Builders in parallel ────` (or the mixed-wave line from colony-look); for a single helper, the `line` that `spawn open` returned.

**CRITICAL: send ALL of the wave's helpers in a SINGLE message**, one Agent tool call each, with `subagent_type` = the `agent` returned (`aether-{caste}`), `description: "🔨 Builder {Ant-Name}: {task_description}"` and `run_in_background: true`. Background sending is what lets each result line appear as that helper hands back, in the one window he is using.

**Helper brief:**
```
You are {Ant-Name}, a {emoji} {Caste} Ant at depth {depth}. Your parent: Queen.

Task {id}: {description}
Files: {exact paths}
Success criteria for the phase: {criteria that this task serves}

{ brief — the packet from `colony brief`, unchanged: goal, decisions, steering notes, lessons, survey, blockers, preferences }

{ oracle_findings if exists }
{ sweep_findings for this task's files, if a wide sweep ran }
{ architect_design if exists }
{ integration_plan if exists — follow its steps in order, use its authentication method, handle its error cases, reference its environment variables and never hardcode a value }
{ archaeology_context if exists }
{ grave_context if exists }
{ for_next_helper lines from the tasks this one depends on, if any — the program also puts them in the packet itself (HAND-OVER FROM THE LAST HELPER) when the previous helper was closed with --handover; never leave them out }

Your tests: `colony check run --only tests --files <your test file(s), written from {the folder in tests_line, or "the project folder"}> --phase {phase_id}` — exactly that form, nothing added. Never run a test, a search or `git` raw in the shell: look with Grep, Glob and Read. {omit this line when the list has no tests line}

Work:
1. Follow the colony-briefing skill: read your context first, test first, root cause before fixes.
2. Implement the task. Obey every steering note (colony-steering).
3. Spawn sub-workers ONLY if 3x complexity, and only by the colony-spawning skill: write the one-line task to `.colony/inbox/task.txt` with the Write tool, then `colony spawn open --parent "{Ant-Name}" --caste <type> --task @.colony/inbox/task.txt` tells you the child's name and whether you still have budget; no budget means do it yourself.
4. Return ONLY the fixed hand-back from colony-briefing, ending with the "learned" block.
```

### Step 5.15: Competition (only when he asked for it)

When `compete_task` is set, that one task goes to **two rival 🔨🐜 Builders** instead of one, each in its own private copy (the Agent tool's `isolation: "worktree"`, as in the separate-copies rule above), with the same brief and one extra line each: "Another builder is doing this same task in its own copy; do it your own way and do not look at theirs." Print `⚔️ Task {id}: {nameA} and {nameB} compete` and a `🌿 … works in its own copy` line for each. Each commits inside its copy with the same single command (`git add -A && git commit -m "<one line>"`) and hands back its branch and folder.
When both have handed back, send one 👥🐜 Auditor as **referee** (read-only: it reads both copies' files by their folders and the task's success criteria; it runs nothing) and ask for: the winner, and the one reason in plain words. Print `⚖️ Referee {name}: {winner} wins — {reason}` as the referee's opinion. Then bring in **only the winner** with ONE chained command (`git merge --no-ff {winner branch} && git worktree remove {winner folder} && git worktree remove {loser folder} && git branch -d {winner branch}` — the loser's branch is kept, never deleted, so its work can still be looked at; say its name in one line) and run the project's checks on the result as usual: **the referee picks, the project's own checks prove.** Record both helpers' hand-backs as for any helper; the loser is closed `--ok` (it did its job) with the summary "lost the competition on task {id}".

### Step 5.2: Process the wave's results

**As each helper hands back, IMMEDIATELY do these for that helper — do not wait for the others:**

1. **Record it.** Run using the Bash tool with description "Recording {name} completion…":
   ```bash
   First write the helper's `for_next_helper:` lines (its assumptions, what it left undone, what the next helper must know) to `.colony/inbox/handover.txt`; leave the file out of the command if the helper gave none.
   colony spawn close "{ant_name}" --ok --tools {tools} --summary @.colony/inbox/summary.txt --handover @.colony/inbox/handover.txt --files {files it created or modified, comma-separated}
   colony spawn close "{ant_name}" --fail --tools {tools} --summary @.colony/inbox/summary.txt --reason @.colony/inbox/reason.txt --handover @.colony/inbox/handover.txt
   ```
   (one or the other). `status: blocked` is closed with `--fail` and the reason `blocked: …`. A hand-back that is missing or not in the fixed format is closed with `--fail --reason "no usable hand-back"`.

2. **Print its result line as message text, every time, for every helper** — the `line` returned, unchanged (he cannot see tool results, so a line you do not write out is a helper that silently vanished from his screen): `🔨 {Ant-Name}: {task_description} ({tools} tools) ✓` or `🔨 {Ant-Name}: {task_description} ✗ ({reason} after {tools} tools)`.

3. **Pass on what it learned.** For each line of its "learned" block except `nothing new`, run using the Bash tool with description "Storing colony lesson…":
   ```bash
   colony lesson add @.colony/inbox/lesson.txt --category {category} --source "{ant_name}" --phase {phase_id} --file @.colony/inbox/file.txt
   ```
   (leave `--file` out when the lesson is not about one file). A repeat of a lesson already held confirms it and makes it stronger.

4. **If it failed**, leave a grave marker on each file it created or modified (or, if it touched none, each file its task named) and log the failure. Run using the Bash tool with description "Recording failure grave…":
   ```bash
   colony grave add @.colony/inbox/file.txt --what @.colony/inbox/what.txt --why @.colony/inbox/why.txt --helper "{ant_name}" --phase {phase_id}
   colony midden add @.colony/inbox/problem.txt --why @.colony/inbox/why.txt --category worker-failure --helper "{ant_name}" --phase {phase_id}
   ```
   Print `⚰️ Grave recorded: {file} — {ant_name} failed ({reason})`. If `midden add` answers `suggest_redirect: true`, leave the never-do-this note described in colony-steering and print one line saying so.

5. **Requests it could not carry out itself.** `helpers_wanted:` → send them now under that helper's name (`colony spawn open --parent "{ant_name}" …`), with the same lines. `questions:` → keep for the end of the build. A hard stop named in `problems:` → ask the owner that one question now.

Wait until every helper in the wave has handed back before starting the next wave.

**Some failed — send a different kind of helper, before you ask him anything.** Asking him first is wrong unless the failure needs his permission (he declined a box, an install, a login) or the project's own tools are not installed here (a check result with `tools_missing: true` — say that in one sentence, offer "install the tools", and do not run extra commands to find out what an install would do). For each failed task, try once more with a different helper type suited to why it failed (a Tracker for an unexplained error, a Probe when the tests were the trouble, a Scout when knowledge was missing, otherwise a fresh Builder), with the failed helper's `problems:` and the new grave caution in its brief. If that also fails, note it and move on:
```bash
colony flag add @.colony/inbox/title.txt --type blocker --detail @.colony/inbox/detail.txt --phase {phase_id} --source build
```
Print one line: `🚩 Task {id} is flagged — two helpers could not finish it.` then, for the file the task names, `colony card repair {file}` unchanged (a maybe: repair it or think about retiring it; nothing is changed). Tasks that depend on it are skipped and named in the summary; everything else carries on.

**All failed.** If EVERY helper in the wave failed, something is fundamentally wrong: do not start later waves. Go straight to stage 3, which will say it in one sentence with one command.

### Step 5.3: Wave 2+ (one wave after another)

Before each later wave print `━━━ 🐜 Wave {X} of {N} ━━━`, refresh the packet with `colony brief --phase {phase_id}` (so new notes and lessons from the last wave reach the next helpers), then repeat Steps 5.1–5.2. Put the previous wave's `for_next_helper:` lines into the briefs of the tasks that depend on them.

**Next:** run `colony playbook build-complete --text` and carry on.


**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `task.txt` = {task_description}; `summary.txt` = {task_description}; `reason.txt` = {first line of problems}; `lesson.txt` = {lesson}; `what.txt` = {task_id}: {task_description}; `why.txt` = {first line of problems}; `problem.txt` = {caste} {ant_name} failed on task {task_id}: {task_description}; `title.txt` = {task title}; `detail.txt` = {what was tried and what failed}; `file.txt` = {file}.