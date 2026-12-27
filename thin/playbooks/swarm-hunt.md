# Swarm — the four-lens bug hunt

You are the **Queen** (the coordinator — the main chat). Four helpers look at one stubborn problem from four angles at once; you compare what they found, apply the best fix, check it, and roll it back if it does not hold. Skills in force: colony-look, colony-honesty, colony-steering, colony-hard-stops.

`problem` is his description from the command file.

### Step 2: Initialize

Make a swarm id: `swarm-{unix timestamp}`.

Run using the Bash tool with description "Rallying the swarm…", and print unchanged:
```bash
colony card banner --title "SWARM DEPLOYED" --emoji 🔥🐜🗡️🐜🔥
```
It draws `🔥🐜🗡️🐜🔥  S W A R M   D E P L O Y E D`. Beneath it print:
```
🎯 Target: "{problem}"
📍 Swarm ID: {swarm_id}

⚡ Deploying 4 parallel scouts…
```

**Has this been tried before?** Run `colony midden list --category swarm-failed --search @.colony/inbox/search.txt`. Keep the count as `earlier_attempts`, and keep what each earlier attempt tried — those fixes are not tried again.

### Step 3: Save point

Before anything that might lead to a fix, have the program record where every file stands. It changes none of them, and it does not use his stash list. Run using the Bash tool with description "Saving a save point…":
```bash
colony savepoint make --job {swarm_id}
```
Print the `line` it returns (`💾 Save point: {short}`) and keep `save_point`. Never make the save point with `git stash` or any other git command of your own: each one stops him with a box.

- `save_point` is null (not a git project): before editing any file in Step 8, copy it to `.colony/swarm/{swarm_id}/before/` with the Read and Write tools.

### Step 4: Read context

- Open blockers: `colony flag list --type blocker`
- Recent failures and the fixes that cured them: `colony midden list --limit 10`
- Graveyard cautions on any file the problem names: `colony grave check {files}`
- Steering notes and lessons: `colony brief --caste tracker --text`
- Recent commits: `git log --oneline -20`
- **What is already failing**, before any fix: `colony check run --only tests --job "{swarm_id}: before the fix"`. Keep the names of the failing tests as `failing_before`. (A failing run here is expected; it is the starting line, not a problem to report.)

### Step 5: Deploy 4 parallel scouts

For each of the four, run `colony spawn open --caste {caste} --task @.colony/inbox/task.txt` and use the `name`, `depth` and `agent` returned. Print `──── 🐜 Spawning 4 workers (1 🏺 Archaeologist, 2 🔍 Scout, 1 🐛 Tracker) ────`.

Use the Agent tool to send all 4 **in a single message**, each with `run_in_background: true`, so each report appears as that helper hands back. **Then end the turn with one message he can see** (lines printed before the sends are folded away): the save-point line again, the `Spawning 4 workers` line, and — when a wide swarm went out too (Step 5.5) — its spawn line and `🐜 Swarm of {N} scouts sent` exactly as `colony spawn open --swarm` returned it in `summary`, then one plain sentence on what they are each looking at. Every brief starts with the helper's name, emoji, its depth, "Your parent: Queen", the steering notes, and what earlier attempts already tried; then:

**Lens 1: 🏺🐜 History reader** (`subagent_type="aether-archaeologist"`)
```
Investigate git history for: {problem}

Steps:
1. Run `git log --oneline -30`
2. Run `git log -p --since="1 week ago" -- {relevant files}`
3. Run `git blame {suspected file}` if mentioned
4. Find commits that introduced the bug

Report: likely_cause, relevant_commits, when_it_broke, evidence, suggested_fix, confidence (0.0-1.0)
```

**Lens 2: 🔍🐜 Pattern hunter** (`subagent_type="aether-scout"`)
```
Find working patterns for: {problem}

Steps:
1. Grep/glob for related working code
2. Find how other parts handle this
3. Look for test files showing correct usage
4. Identify applicable patterns

Report: working_examples, applicable_patterns, differences, suggested_fix, confidence (0.0-1.0)
```

**Lens 3: 🐛🐜 Error analyst** (`subagent_type="aether-tracker"`)
```
Analyze error: {problem}

Steps:
1. Trace through stack trace frames
2. Identify actual failing line vs surface error
3. Check for null refs, async issues, type mismatches
4. Look for error handling masking the issue

Report: root_cause, error_chain, masked_by, category (null-ref|async|type|logic|config|dependency), suggested_fix, confidence (0.0-1.0)
```

**Lens 4: 🔍🐜 Web researcher** (`subagent_type="aether-scout"`)
```
Research external solutions for: {problem}

Steps:
1. Search for exact error message
2. Find library/framework docs
3. Check GitHub issues
4. Find Stack Overflow answers

Report: known_issue (true/false), documentation_link, similar_issues, community_solutions, suggested_fix, confidence (0.0-1.0)
```

Each ends: "Change no files. Put your report in the `summary:` and `problems:` lines of the fixed hand-back from colony-briefing, with one extra line `confidence: 0.0-1.0`, and end with the 'learned' block."

### Step 5.5: Widen the hunt (your judgement)

Four lenses suit a bug in one place. When the problem could live anywhere — a failure with no obvious home, the same symptom across many files, a pattern that must be checked everywhere it appears — also send a **wide swarm** alongside the four, by the "Wide swarms" section of the colony-spawning skill: split the ground into slices (a folder, a module, one suspect pattern each) and send one cheap read-only helper per slice with `colony spawn open --caste scout --swarm {N} --model haiku --task @.colony/inbox/task.txt`. Usually 6–20, sized to the ground to cover. Print each spawn line and `🐜 Swarm of {N} scouts sent`. They change no files and do not count against the 4-at-once limit. When they are back, have one mid-model helper (`model: "sonnet"`) or yourself pull their findings into a single account, and treat it in Step 7 as a fifth voice with the evidence it carries. For a bug with a clear home, skip this silently — **unless he asked for it**: when his own words say it could be in more than one place, or to look everywhere, that is his call, not yours; send the wide swarm even if you already have a suspect.

### Step 6: Collect and cross-compare findings

As each helper hands back: `colony spawn close "{name}" --ok --tools {tools} --summary @.colony/inbox/summary.txt` (or `--fail … --reason "…"`), pass each line of its "learned" block to `colony lesson add @.colony/inbox/lesson.txt --source "{name}"`, and print its report — quoted as that helper's:
```
🏺 {name} [{confidence}]
   {summary of finding}
```
(🔍 for the pattern hunter and the web researcher, 🐛 for the error analyst.) Wait for all four. A helper that failed is shown with ✗ and the hunt carries on with the rest.

### Step 7: Synthesize the solution

Cross-compare all findings:
1. Identify where the helpers agree (high confidence)
2. Note where they disagree (look at the evidence yourself)
3. Weight by confidence scores
4. Prefer findings with concrete evidence
5. Drop any fix an earlier attempt already tried

Run and print unchanged:
```bash
colony card banner --title "SOLUTION RANKING" --emoji 🏆
```
Beneath it print up to three options, best first:
```
#1 [0.85 confidence] {best solution}
   Evidence: {which helpers support it}

#2 [0.72 confidence] {alternative}
   Evidence: {which helpers support it}
```

### Step 8: Apply the best fix

Print `🔧 Applying Fix #1…` and make the actual code changes. Keep a list of every file you change and every file you create (`fix_files`, `new_files`). Obey every never-do-this note.

### Step 9: Check it, then keep it or roll it back

Find the project's own build and test commands the way `continue-check.md` does (the project's instruction file → the survey → the fallback table) and run them **only** through:
```bash
colony check run --only {build|tests} --job @.colony/inbox/job.txt
```

Compare the failing tests with `failing_before`:

- **Holds**: every check passes — or the only failures left were already in `failing_before`, are not about this problem, and the fix did not touch them. In that second case the fix still holds; add one line `⚠️ Still failing, as it was before this fix: {test, in plain words}` and never undo a good fix over somebody else's red test.
- **Does not hold**: the problem's own failure is still there, **or anything is failing now that was not in `failing_before`** — the fix broke it. Roll back. Do not rewrite, skip or delete the newly failing test to make the fix pass: a test that guarded other behaviour is evidence the fix was wrong or incomplete, and whether that behaviour may change is his decision, after the roll-back.

**If the fix holds** →
- Record which fix cured which failure, so a repeat is recognised: `colony midden add @.colony/inbox/problem.txt --why @.colony/inbox/why.txt --worked @.colony/inbox/worked.txt --category swarm-fixed`
- Offer what was learned as steering notes in plain text (no question tool — its box would cover the result): a focus note for the pattern that worked, a never-do-this note for the pattern that caused the bug, numbered, then `Reply: keep 1 · keep 2 · keep both · none`. When he answers: `colony note add focus "…" --source swarm` or `colony note add redirect "…" --source swarm` for each kept one, one `🎯 Note saved: …` line each.
- If a flag covered this problem: `colony flag resolve {id} --note "Fixed by {swarm_id}"`.
- Print `✅ FIX VERIFIED — 🔥🐜🗡️🐜🔥 Swarm successful!` with the program's label for each check, word for word.

**If the fix does not hold** → roll back to the save point. Print `❌ Fix did not hold — rolling back…` and:
- One command does it: `colony savepoint restore --job {swarm_id} --files {file}` with one `--files` for every file in `fix_files` and `new_files`. It puts back each file the fix changed or deleted (the ones git tracks), and touches no other file — his own unsaved work stays exactly as it is. Print the `line` it returns, and `not_put_back_line` if there is one.
- **Files the fix created are left where they are.** The program does not move or delete them; it lists them in `new_files_line` ("These new files were left in place: …"). Print that line, and in the final message ask him once, in plain text, whether to remove them: `Remove these new files? Reply: remove · keep`. Only on "remove": delete each with a plain `rm {file}` of its own (he sees each one), never a pattern, a folder or `git clean`.
- Never roll back with `git checkout`, `git restore`, `git stash`, `git reset` or `git clean` yourself.
- No save point (not a git project): copy each file back from `.colony/swarm/{swarm_id}/before/` with the Read and Write tools.
- Record it: `colony midden add @.colony/inbox/problem.txt --why @.colony/inbox/why.txt --category swarm-failed`

If the ranking has another option with confidence of 0.5 or more, try it once the same way (Steps 8–9). Otherwise stop trying.

**Third failure on the same problem** (`earlier_attempts` plus this run reaches 3): this is no longer a bug hunt. Note it — `colony flag add @.colony/inbox/title.txt --type blocker --detail "Three attempts failed; the cause looks structural" --source swarm` — and say exactly one sentence: `This problem has now resisted three swarm attempts, which points at the structure rather than a single bug — run /aether-go "rework {area}" to plan a proper fix.`

### Step 10: Finish — one last message that carries the whole result

He sees only the last message of a turn: anything you printed between tool calls (the ranking, the applying line, the check lines) is folded away. So the final message repeats, in this order and nothing else:

1. The `S O L U T I O N   R A N K I N G` banner and the ranked options, as printed in Step 7.
2. `🔧 Applied Fix #{n}: {what changed, one line, files named}` for each fix tried.
3. One line per check with the program's label, word for word.
4. The outcome line — `✅ FIX VERIFIED — 🔥🐜🗡️🐜🔥 Swarm successful!` (plus any `⚠️ Still failing, as it was before…` line), or `❌ Fix did not hold — {which check, first error line}` and `💾 Rolled back to the save point.` with the files put back named.
5. Two or three plain sentences: what was wrong, what he should expect now, and anything not tested.
6. On a verified fix, the numbered steering-note offer and its `Reply:` line.
7. `colony card next`, unchanged. (When there is a `Reply:` line, the Next Up card goes above it so the reply line is the last thing on screen.)


**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `search.txt` = {a few key words of the problem}; `task.txt` = {lens}: {problem, shortened} / {problem, shortened}; `summary.txt` = {lens}: {finding in one line}; `lesson.txt` = {lesson}; `job.txt` = {swarm_id}: {problem}; `problem.txt` = {problem} / {problem} — tried: {the fix}; `why.txt` = {root cause} / {which check failed and its first error line}; `worked.txt` = {the fix}; `title.txt` = Resists the swarm: {problem}.