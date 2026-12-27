# Continue, stage 1 of 2 — check the work

You are the **Queen** (the coordinator — the main chat). This stage checks the phase that was just built. Skills in force: colony-honesty (the heart of this stage), colony-look, colony-hard-stops.

**No approval ritual.** Running the project's own build, type check, lint and tests is ordinary work. Never ask permission for it and never announce it as a decision.

Carry forward: `phase_id`, `phase_name`, `check_results`, `watcher_verdict`, `stay` (true when the phase should stay where it is), `stay_reason`, `stay_command`, `autopilot`, `anyway` (true if he passed `--anyway`).

### Step 1: Read state

Run using the Bash tool with description "Reading colony state…":
```bash
colony plan show
```

Take `current` as `phase_id` and read that phase's `status`.

- **No plan** (no phases) → say `There is no plan yet — run /aether-plan.` and end the command.
- **The current phase has not been built** (status `pending`) → say `Phase {id} has not been built yet — run /aether-build {id}.` and end.
- **Everything already advanced** → run `colony card next` and print it unchanged; end.

Keep `phase_id`, `phase_name`, the tasks, the success criteria and the phase's present `label`. The list of files the build changed is in your context from `colony phase built`; if it is not (a cleared chat), take it from `git status --short` and `git diff --stat`. Note whether only documents changed.

### Step 2: Read the project's own checks (read-only)

Run using the Bash tool with description "Reading the project's checks…":
```bash
colony check plan --phase {phase_id}
```

This runs nothing. It returns `commands` — the exact list (label, folder, command) the program worked out from the project's own files, in the order build → types → lint → tests.

Use the list as it is: it is read fresh from the project's own files every time, and there is no way to change it through `colony`. **If the list is empty**, run nothing, say one plain sentence — "This project has no check command, so the phase reads 'built, not checked'. Add a `test` script to its package.json and Aether will run it." — and go on; the phase will honestly read "built, not checked — no check command found in this project".

### Step 3: Run the checks — ONE call, only through the record-keeper

**First the notice — before the run, never after it.** Unless `autopilot` is true (autopilot's opening card already carried it) or you were told at the start of this turn that the program has already shown him the `🧪` notice, run:
```bash
colony card check-notice
```
- It printed a `🧪` sentence → print that sentence **unchanged** as your message text NOW, before the next command. It names the exact commands about to run and says Claude will ask the first time, so the box never arrives unannounced.
- It printed nothing → his own Claude settings already let the checks run (or there is nothing to run): no box will appear. Say nothing first.

(Aether keeps no record of his answer and grants nothing. **That answer is his alone:** never choose a "don't ask again" answer for him, and never add a permission line to a settings file yourself.)

Then run using the Bash tool with description "Running the project's checks…" — exactly this, as the whole command, nothing chained before or after it and no other flags:
```bash
colony check run --all --phase {phase_id}
```

Every `colony` call this needs is written out in these files, word for word. Never run `colony … --help`, never try a verb or flag that is not written here, and never go looking for a faster or different way to run the checks: there is none.

The record-keeper runs every command on the list itself, in order, and stores for each the exit code, duration, last lines, test count and a fingerprint of the files. **This is the only way a result is recorded.** Do not run a check in a plain Bash call and report it, do not split the list into separate calls, and do not pass a result in.

Print one line per entry of `results`, built only from what the call returned (`passed`, `exit_code`, `tests.ran`, `duration_ms`, the first of `last_lines` on a failure):
```
✅ tests: exit 0 · 42 tests · 12s
❌ build: exit 1 · error TS2304: Cannot find name 'User'
```

If a result carries `tools_missing: true`, the project's own tools are not installed here and nothing could be checked: print its `note` as one plain sentence, do not look into installing anything (no extra commands to find out what an install would do), do not run the fix tries below, and leave the phase as the program labels it. Offer "install the tools" in one line; only if he says so, install, then run the checks again.

If `all_passed` is false, go to Step 4.

**A quick look of your own** (no helper): read the list of changed files and their diff for two things only — a secret-shaped value (a key, token or password) in a tracked file, and debug leftovers. A secret is a hard stop when it would be committed: take it out and tell him in one sentence what to set and where. Leftovers you simply remove.

### Step 4: Fix what is fixable (up to 3 tries)

**Send a different helper before you ask him anything.** When a check fails, or a helper in the build failed the task, you must send a helper of a *different type* than the one that failed (a 🐛🐜 Tracker to find the cause, then a 🔧🐜 Fixer or a fresh 🔨🐜 Builder with the failure attached) at least once before any question to him. Only these may skip that: a failure that needs his permission (he declined a box, an install, a login), or a failure caused by something he gave you that contradicts what he asked for. Then, and only if the different helper also failed, ask him — one plain question with your pick.

If a check failed, fix it rather than stopping him. Root cause first (read the failure completely, reproduce, trace). For each try:

1. Fix it yourself only if it is small — one file, a few lines, a cause you can already name. Send a 🔧🐜 Fixer instead when the failure runs through three or more files, when your own first try did not make the check pass, or when you cannot name the cause in one sentence (the same steps as `/aether-unblock`, Step 2). Otherwise send one helper with the failing output in its brief — a 🐛🐜 Tracker when the cause is unknown, a 🔧🐜 Fixer or 🔨🐜 Builder when it is known — by the same send steps as a build (`colony spawn open`, spawn line, hand-back, `colony spawn close`, result line, `colony lesson add` for its "learned" block).
2. Re-run the failed check by itself to see whether the fix worked: `colony check run --only {label} --phase {phase_id}`. That narrowed run never makes the phase "checked": once it passes, run the whole list again — `colony check run --all --phase {phase_id}` — and go by that result.
3. Print one line, always — also when a helper made the fix, and also right after printing that helper's own result line from `colony spawn close`: `🔧 Fix {n}/3: {what was changed} — {label} {✓|✗}`.

Record each failed try: `colony midden add @.colony/inbox/problem.txt --why @.colony/inbox/why.txt --category check-failure --phase {phase_id}`. When a try works, record which fix cured which failure, so a repeat is recognised: `colony midden add @.colony/inbox/problem.txt --why @.colony/inbox/why.txt --worked @.colony/inbox/worked.txt --category check-failure --phase {phase_id}`.

**Still failing after 3** → set `stay = true`, `stay_reason = "{label} still fails after three fixes: {first error line}"`, `stay_command = /aether-swarm "{first error line}"`, and note it: `colony flag add @.colony/inbox/title.txt --type issue --detail @.colony/inbox/detail.txt --phase {phase_id} --source check`.

### Step 5: Independent checker — only when it has earned it

**Never on every job.** Send one 👁️🐜 Watcher only if at least one of these is true:

- **Risky**: the change touches sign-in or permissions, payments, deleting or migrating data, secrets handling, or anything the charter or a steering note marks as sensitive.
- **Wide**: it changed many files across several areas of the project, or a shared piece many other files depend on.
- **Shaky build**: a helper failed or was replaced, a claim did not match the files, or a changed file carries a graveyard caution.

Never send one when only documents or written notes changed, or when `stay` is already true.

When you send one: `colony spawn open --caste watcher --task "Independent verification" --phase {phase_id}`, print the `line` it returns (`──── 👁️🐜 Spawning {watcher_name} — Independent verification ────`), and send `subagent_type="aether-watcher"` with **only** this — never the builders' summaries or reasoning, so its view is its own:

```
You are {Watcher-Name}, a 👁️🐜 Watcher Ant at depth {depth}. Your parent: Queen.

Check Phase {id} independently. You have not seen how it was built, on purpose.

Files changed (measured by the program): {list}
Success criteria: {list}
Steering notes: {from the packet}

Verification:
1. Read each changed file.
2. Run the build and the tests yourself and read the output.
3. Check each success criterion against what you can see.

Good enough: stop work only for real danger (it does not run, it loses data, it leaks a secret, a criterion is plainly unmet). Everything smaller goes in a list, once. Do not go round again looking for one more small thing.

Return ONLY the fixed hand-back from colony-briefing, with one extra line: `verdict: proceed | fix_required` and, under `problems:`, each issue with its severity and the evidence you saw.
```

Record the verdict under the Watcher's own name: `colony spawn close "{watcher_name}" --ok --tools {tools} --summary "Independent verification — verdict: proceed"`, or `--fail --tools {tools} --summary "Independent verification" --reason "{n} issues — verdict: fix required"`. Print the result `line` (`👁️ {Watcher-Name}: Independent verification ({tools} tools) ✓` or `✗ ({n} issues after {tools} tools)`), and pass its "learned" block to `colony lesson add`.

- `proceed` → small issues it listed are fixed quietly or shown once at the end.
- `fix_required` → treat its dangers as one more fix try under Step 4 (within the same limit of 3). If it still stands, `stay = true` with its first danger, quoted as the Watcher's words, as the reason.

### Step 5.5: Specialist reviewers — only when their kind of work came up

These four read and report; they change nothing and never hold the phase back. Send one only when the files this phase changed (the program's `changed_files`) call for it — at most two in a phase, never when only documents or written notes changed, never when `stay` is already true, and not the same reviewer twice for the same unchanged files:

- 📦🐜 **Gatekeeper** — a dependency list changed (`package.json`, a lock file, `requirements.txt`, `go.mod`, `Cargo.toml`, …): known-risk packages and licences.
- ♿🐜 **Includer** — screens changed (components, pages, templates, styles): keyboard use, labels, contrast.
- ⚡🐜 **Measurer** — the phase was about speed, or it changed a query, a loop over a lot of data or a hot path: where the time goes.
- 👥🐜 **Auditor** — the phase's pattern is Compliance, or he asked for a review of this work.

Send each the same way as the Watcher: `colony spawn open --caste {caste} --task @.colony/inbox/task.txt --phase {phase_id}`, print the `line`, send `subagent_type` = the `agent` returned with the changed files and the phase's criteria, then `colony spawn close`, print the result `line`, and pass its "learned" block to `colony lesson add`. Each finding it rates critical or high becomes `colony flag add @.colony/inbox/title.txt --type issue --phase {phase_id} --source {name}`; the rest are listed once at the end, as that reviewer's words. Good enough applies: one pass, no second round.

### Step 6: Say where the phase stands

The last `colony check run` returned `status` (for `--all`, the top-level `status`) — the program's own label for the phase ("checked", "built, not checked", "check failed", "checked on older code", "0 tests ran", "built, changed nothing"). Print one line with that label word for word; never upgrade it:
```
📍 Phase {id} is: {status}
```
If no check exists in this project, say so in the same line: `📍 Phase {id} is: built, not checked — no check command found in this project`.

### Step 7: "Does the app actually work?"

Ask this **only** when the checks passed, the phase produced something he can run or look at, and `autopilot` is false. One multiple-choice question — build passing is not the same as the app working:

1. **Yes, tried it and it works**
2. **Tried it, there are problems** — he describes them
3. **Not tried yet** — carry on; it is recorded as not tried
4. **Nothing to run in this phase**

Record the answer as his, in his own words, in `.colony/inbox/decision.txt` starting with one of these four openings so the status and finish screens can show it: `works`, `problems: {what he described}`, `not tried`, or `nothing to run`; then `colony decision add @.colony/inbox/decision.txt --area runtime --question "Does the app actually work?"`. The status and finish screens show it as "you said", never as something Aether measured. Only answer 2 changes anything: `colony flag add "Owner found a problem running the app" --type blocker --detail @.colony/inbox/detail.txt --phase {phase_id} --source owner`.

### Step 8: Open blockers

Run using the Bash tool with description "Checking for blockers…":
```bash
colony flag list --type blocker --phase {phase_id}
```
If any are open: `stay = true`, `stay_reason = "{n} open blocker(s): {first title}"`, `stay_command = /aether-flags`. Issues and notes never hold a phase; the advancement card lists them.

### Step 9: Stay or advance

- **`stay` is false** → run `colony playbook continue-advance --text` and carry on.
- **`stay` is true and `anyway` is true** → carry on to `continue-advance.md`; the phase advances carrying the program's honest label.
- **`stay` is true otherwise** → the phase stays where it is. Print exactly one sentence and one command:
  `Phase {id} stays where it is: {stay_reason} — run {stay_command}.`
  Then run `colony card next` and print it unchanged right under that sentence, so the screen always ends with the Next Up card. Nothing else. End the command. (Under autopilot, hand `stay_reason` and `stay_command` back to the loop instead of printing.)


**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `problem.txt` = {label} failed: {first error line} — tried: {what was tried} / {label} failed: {first error line}; `why.txt` = {cause, or unknown} / {cause}; `worked.txt` = {the fix}; `detail.txt` = {first error line} / {his words}; `task.txt` = {what it reviews}; `title.txt` = {finding}; `decision.txt` = App after Phase {id}: {works|tried, with problems: his words|not tried|nothing to run}; `title.txt` = {label} failing in Phase {id}.