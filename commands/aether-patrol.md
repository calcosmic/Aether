---
description: "🐜🔦 Patrol the colony — a pre-finish review of all work against the plan, with a report"
argument-hint: "[--no-tests]"
allowed-tools: Bash(git log:*), Bash(git status:*), Read, Write, Glob, Grep, Task
---

You are the **Queen**. Send patrol ants through the colony before sealing
(marking the project finished).

## Instructions

The arguments are: `$ARGUMENTS` (`--no-tests` skips Step 4).

<success_criteria>
Command is complete when:
- All six review steps have run (a step that could not run is reported as
  "could not run", never skipped silently)
- The report is written to `.colony/reports/completion-report.md`
- He sees one results screen and one next command
- No file was changed except that report
</success_criteria>

<read_only>
Do not touch during patrol (except the report): source code, `.env*`,
`.claude/settings.json`, `.colony/dreams/`, `.colony/chambers/`, any record.
</read_only>

Keep three tallies as you go: passes, fails, warnings, and a list of issues.
While working print only short progress lines ("Verifying plan against
codebase...", "Reviewing unresolved issues..."); the detail goes in the report.

### Step 1: Load

Run with description "Loading the colony's records...":

```bash
colony plan show && colony flag list && colony midden list --limit 30 && colony lesson list && colony note list && colony doctor
colony card banner --emoji "🔍" --title "COLONY AUDIT"
```

No project or no goal → `colony card next`, print unchanged, end. Otherwise
print the banner, then `Goal: {goal}` and `Auditing...`. A project with no plan
or one still building is patrolled anyway; say so in the report.

### Step 2: Plan vs reality

For each phase take its measured label from the program (checked · built, not
checked · check failed · 0 tests ran · checked on older code · changed nothing
· skipped · pending). Then for each task look for evidence in the code with
Glob and Grep — a file it says it created exists, a command or function it
names is there, a test it mentions is there — and class it **VERIFIED**,
**UNVERIFIABLE** (too vague to look for) or **MISSING**. Any MISSING task, or
any finished phase not labelled checked → a fail, added to the issues.

### Step 3: Documentation accuracy

Only when the project has documentation a user reads. Check the README and
docs against reality yourself: commands and paths they name exist, the install
and usage steps match the project files, version numbers agree across files.
On a large documentation set send one `aether-watcher` helper, read-only, with
that same brief (`colony spawn open --caste watcher --task "Documentation
accuracy audit"`, print its `line`; `colony spawn close` after, print its
`line`). Each mismatch → a warning, quoted with file and line.

### Step 4: Checks

Run the project's own tests **through the program**, from its own check
list (`colony check plan` shows it), so the result is measured and stored:

```bash
colony check run --only tests
```

Report `tests.ran`, `tests.passed`, `tests.failed` and `exit_code` exactly as
returned. Failing → a fail. No test command, or `0 tests ran` → a warning
worded just so. Never report a test count from memory or from a helper's say.

### Step 5: Unresolved issues and health

From Step 1's results: open blockers → a fail each; open issues → warnings; a
failure category seen 3 or more times in the log of things that went wrong →
a warning ("RECURRING: …"); records changed outside Aether or a broken event
chain (from `colony doctor`) → a warning. Health figures are information only:
lessons (and how many proven), active steering notes, events.

### Step 6: Report and results

Recommendation: no fails and no warnings → **READY TO SEAL**; warnings only →
**READY TO SEAL (with warnings)**; any fail → **ISSUES TO RESOLVE**.

Write `.colony/reports/completion-report.md` with the Write tool: title, date,
goal, the recommendation, then sections Plan vs Reality (per phase: label and
any MISSING task), Documentation Accuracy, Checks (the measured figures and the
evidence id), Unresolved Issues, Colony Health, and Issues to Address. Mark
what you looked at yourself as "reviewer's reading" and what the program
measured as "measured".

Then show the results: `colony card banner --emoji "📋" --title "AUDIT
RESULTS"`, printed unchanged, and beneath it at most 12 lines:

```
Plan         {phases_done}/{phases_total} phases · {verified} verified | {unverifiable} unverifiable | {missing} missing   {✅|❌}
Docs         {mismatches} mismatches                                        {✅|⚠️|—}
Checks       {passed} passing | {failed} failing (measured)                 {✅|❌|⚠️}
Open issues  {blockers} blockers | {issues} issues | {recurring} recurring  {✅|⚠️|❌}
PASSED: {passes} | FAILED: {fails} | WARNINGS: {warnings}
{recommendation}
Report: .colony/reports/completion-report.md
```

List each fail in one line beneath. End with exactly one command: `/aether-seal`
when ready; `/aether-swarm` when checks fail or a failure recurs;
`/aether-build <phase>` when work is missing; `/aether-flags` when only
blockers remain. Fix nothing yourself in this command; patrol reports.
