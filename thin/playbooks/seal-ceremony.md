# Seal ceremony — playbook

Read by `/aether-seal` at the start of its Step 2. Follow the sections in order.
By now the command's Step 1 has run `colony seal --dry`, and — if the project was
not verified — he has ALREADY been asked "Close anyway as not verified?" and
said yes in his own words. You hold: the count of finished phases, his exact
words (if he was asked), and the **lesson candidates**. Nothing in this
playbook runs the project's checks: no `colony check run` of any kind.

Nothing here holds the seal up. On any problem: `colony midden add "<what was
tried>" --why "<why it failed>" --category seal`, one sentence to him, carry on.

---

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `idea.txt` = Sage recommendation (P{priority}): {action}; `title.txt` = Docs gap: {description}; `detail.txt` = {location}; `word.txt` = {his exact words}; `achievement.txt` = {the achievement}.

## 1. Sage — trends review (optional)

Send the Sage only when **3 or more phases are finished** and he did not type
`--no-sage`. With fewer phases skip silently (no output).

Run using the Bash tool with description "Naming the Sage...":

```bash
colony spawn open --caste sage --task "Colony analytics review"
colony brief --caste sage --text
```

Print the `line` field of the first result unchanged (it reads
`──── 📜🐜 Spawning {sage_name} — Colony analytics review ────`). If `granted`
is false, skip the Sage and carry on.

Spawn the Sage using the Task tool with the `agent` value from the result
(`aether-sage`):

```xml
<task>
  <description>📜 Sage {sage_name}: Colony analytics review</description>
  <prompt>
You are {sage_name}, a 📜 Sage Ant.

{the text printed by `colony brief`}

Mission: Analyze colony history and provide data-driven insights for wisdom promotion

Data Sources:
- .colony/plan.json: phases, tasks, confidence history
- .colony/events.jsonl: activity history with timestamps
- .colony/evidence/: check runs (exit codes, test counts, durations)
- .colony/midden.json: failure patterns
- .colony/lessons.json: lessons learned so far

Analysis Areas:
1. Velocity Trends: Phase completion rate over time
2. Bug Density: Error frequency and patterns from midden
3. Review Turnaround: Time from build to check

Work:
1. Read plan.json for phase history
2. Read events.jsonl for velocity patterns
3. Read midden.json for bug density analysis
4. Calculate metrics and identify trends
5. Provide recommendations for wisdom promotion

**IMPORTANT:** You are strictly read-only. Do not modify any files.

Return ONLY this JSON (no other text):
{
  "ant_name": "{sage_name}",
  "caste": "sage",
  "status": "completed" | "failed" | "blocked",
  "summary": "What you analyzed and found",
  "key_findings": [],
  "trends": {
    "velocity": "increasing|stable|decreasing",
    "bug_density": "high|medium|low",
    "review_turnaround": "fast|moderate|slow"
  },
  "metrics_analyzed": [],
  "predictions": [],
  "recommendations": [
    {"priority": 1, "action": "", "expected_impact": ""}
  ],
  "learned": [],
  "tool_count": 0,
  "blockers": []
}
  </prompt>
</task>
```

When it hands back, run with description "Recording the Sage's hand-back...":

```bash
colony spawn close {sage_name} --ok --summary "Colony analytics review" --tools {tool_count}
```

(`--fail --reason "<why>"` when it failed; add one `--learned "<lesson>"` per
entry in its `learned` list.) Print the returned `line` unchanged, then two
lines of your own, clearly the Sage's words:

```
   {sage_name} says — Velocity: {trend} | Bug density: {level} | Review turnaround: {speed}
   {sage_name}'s top recommendation: "{first recommendation action}"
```

For each recommendation with priority 1 or 2, park it on the idea shelf (a list of ideas for later), never in the log of things that went wrong — a suggestion is not a failure. Write `Sage recommendation (P{priority}): {action}` to `.colony/inbox/idea.txt`, then run:
`colony shelf add @.colony/inbox/idea.txt`

---

## 2. The lessons question

Only when there are lesson candidates. One AskUserQuestion call holding the
lesson tick list (multiSelect); with no candidates, skip this section entirely.
(The close-anyway question is NOT asked here: it was asked, in plain words and
before anything else, by the command's Step 1.)

- Question: `Which lessons from this project should every future project start
  with?`
- Up to 4 candidates: one option per lesson. Label = the lesson cut to a few
  words; description = the lesson's own `line` (for example
  `[0.9] testing: run the slow suite before the fast one`).
- More than 4 candidates: first print them as a numbered list (one `line`
  each, strongest first), then offer `All {N} (recommended)`, `Only the proven
  ones ({count})`, `None`. He can also type the numbers he wants.

Always show each candidate's own words in full: that he reads the lesson before
it is shared is the real control (where it came from is only what was
reported). Show every candidate with where it came from and how often it was confirmed,
from the `candidates` of `colony seal --dry`: `(from: owner · confirmed 2×)`,
`(from: helper Hammer-42 · confirmed 1×)`, `(imported)`. Print that source next to every lesson, and say once, in one plain line, that it is only what the helper reported — his tick is the real check. Candidates whose
`group` is `tick one by one` (imported, or strong only on a helper's say) are
listed last under `These are shared only if you tick them one by one:` and are
**never** part of `All` or `Only the proven ones`.

**The Critic's advice.** Candidates with `critic: true` are what a 🧐🐜 Critic advised for later phases. List them last, under their own heading, `The Critic's advice (its opinion, not a measurement) — tick what is worth keeping:`, each with its words in full. They are `tick one by one` like imported lessons: ticking one keeps it as a lesson (it goes in `--also`), and an unticked one is simply dropped. They are never part of `All`. Never mark any of them `(Recommended)`: it is his opinion-of-an-opinion that counts, and unticked means dropped.

**Seen in five projects.** When `colony seal --dry` returns `suggest_universal` entries, print them under `Seen in five or more projects — share with every kind of project? (only if you tick it)`, one `line` each with its words, and add them to the same tick list. A ticked one goes in `--universal` (its shared-lesson id). The program never moves one by itself. Offer it as a plain yes / no with `No, leave it` first, and never mark `Yes` as `(Recommended)` — it is only a suggestion.

Ask once. Do not re-ask, confirm his answer back, or add a follow-up question.
He ticked lessons → remember two id lists for section 5: the ordinary ticks
(or the ids `All` stands for) go in `--promote`; any `tick one by one` lesson
he ticked individually goes in `--also`. The program refuses a `tick one by
one` id that arrives in `--promote` (`refused` in its answer).

---

## 2.5 A know-how file from this project's own work (only when something repeated)

Run `colony lesson list --min habit`. Those are lessons that came up again after they were first written down (`habit` = seen twice, `proven` = three or more times). Leave out any that mention a skill already in `.claude/skills/` (Glob its folder names), and any that were only imported. With none left, skip this section silently. This is a separate question from the lessons question above even when the same lessons were just offered there: that one was about sharing across his projects, this one is about a how-to file inside this project. Never skip it because he just answered a lessons question; only the list above decides.

With one or more left (the three strongest at most), ask **one** AskUserQuestion (multiSelect): `These came up more than once in this project — write any of them up as a how-to file helpers are handed on future builds?` One option per lesson (label = a few words, description = the lesson's own `line` and how often it came up), plus `None`. Never offer a lesson whose `source` is not this project's own helpers or him.

For each he ticks, write `.claude/skills/{skill-name}/SKILL.md` with the Write tool (skill-name = lower case, hyphens, from the lesson's words). Front matter: `name: {skill-name}` and a one-line `description:` starting "Use when …". Body, at most 40 lines: the rule in his project's own words, why it matters (the lesson's source and what went wrong without it, from `colony midden list --search @.colony/inbox/search.txt` when there is a matching failure), and how to tell it was followed. Nothing invented: only what the records say. Claude Code may ask before writing under `.claude/`; that is its own question, leave it to him. Print one line per file: `🧪 Skill written from this project's work: .claude/skills/{skill-name}/SKILL.md ({lines} lines)`. The next build's briefs name it like any other drop-in file.

---

## 3. Changelog

Record the seal as a changelog entry — **but never by changing a file of his
that holds unsaved work, and never against his own goal or steering notes.**

First run `git status --short CHANGELOG.md` (one plain command). Then:

- **The line is empty and the file exists** (it is saved in git and has no
  unsaved changes): add the entry to `CHANGELOG.md` with the Edit tool.
- **Anything else** — the file shows as changed or brand new (`M`, `??`, `A`),
  it does not exist, the goal says to change no other file, or a steering note
  says to leave his unfinished work alone: **do not touch or create
  `CHANGELOG.md`.** Write the entry to `.colony/reports/changelog-entry.md` with
  the Write tool instead and say one sentence: "Your changelog has unsaved work
  in it (or this goal said to change nothing else), so I left it alone; the
  entry is in .colony/reports/changelog-entry.md."

The entry, wherever it goes, sits at the top under today's date:
  - the goal, in one line;
  - `{phases_done} of {phases_total} phases completed` — and, when there are
    unchecked phases, `not verified: phases {list}` exactly as the program
    words it;
  - 3–6 bullets of what was built, taken from the finished phases' names and
    summaries;
  - the most significant files created or changed (from `git log --stat` since
    the project started, or the phases' changed files).
- Match the format the file already uses. Do not rewrite older entries.

Write only what the records show. A phase that was not checked is not described
as working.

---

## 4. Documentation look (judgement, usually skipped)

Send a Chronicler only when **both** hold: the project ships documentation a
user reads (README, docs folder, API notes), and this project changed code.
Skip it when only written notes changed, on a tiny project, or when he asked to
keep it short.

```bash
colony spawn open --caste chronicler --task "Documentation coverage audit"
```

Print the `line`, then spawn with the Task tool using the returned `agent`
(`aether-chronicler`):

```xml
<task>
  <description>📝 Chronicler {chronicler_name}: Documentation coverage audit</description>
  <prompt>
You are {chronicler_name}, a 📝 Chronicler Ant.

Mission: Documentation coverage audit before seal ceremony

Survey the following documentation types:
- README.md (project overview, quick start)
- API documentation (endpoints, parameters, responses)
- Guides (tutorials, how-tos, best practices)
- Changelogs (version history, release notes)
- Code comments (inline documentation)
- Architecture docs (system design, decisions)

Work:
1. Check if README.md exists and covers: installation, usage, examples
2. Look for docs/ directory and survey guide coverage
3. Check for API documentation
4. Verify CHANGELOG.md exists and has recent entries
5. Sample source files for inline documentation coverage
6. Identify documentation gaps (missing, outdated, incomplete)

**IMPORTANT:** You are strictly read-only. Do not modify any files.

Return ONLY this JSON (no other text):
{
  "ant_name": "{chronicler_name}",
  "caste": "chronicler",
  "status": "completed" | "failed" | "blocked",
  "summary": "What you surveyed and found",
  "pages_documented": 0,
  "coverage_percent": 0,
  "gaps_identified": [
    {"type": "README|API|Guide|Changelog|Comments|Architecture", "severity": "high|medium|low", "description": "...", "location": "..."}
  ],
  "learned": [],
  "tool_count": 0,
  "blockers": []
}
  </prompt>
</task>
```

Close it (`colony spawn close {chronicler_name} --ok --summary "Documentation
coverage audit" --tools {n}`), print the returned `line`, and for each gap of
severity high or medium run
`colony flag add @.colony/inbox/title.txt --type note --detail @.colony/inbox/detail.txt --source {chronicler_name}`.
One line beneath, as the Chronicler's own figure:
`   {chronicler_name} says — {coverage_percent}% covered, {gap_count} gaps noted as flags`

Gaps never hold the seal up.

---

## 5. Seal

Write **the achievement**: two or three plain sentences on what this project set
out to do and what now exists because of it, drawn from the goal and the
finished phases. No claims the records do not support; if phases are unchecked,
do not say the work is proven.

Run using the Bash tool with description "Sealing the colony...":

```bash
colony seal --promote {ticked lesson ids, comma-separated} --also {ids ticked one by one} --universal {ticked shared-lesson ids} --word @.colony/inbox/word.txt --achievement @.colony/inbox/achievement.txt
```

Leave out `--promote` (and `--also`, `--universal`) when nothing was ticked there. Pass `--word` exactly when Step 1
asked him to close anyway (the program closes unverified work only with it). The program then, by itself:

- computes the outcome from check evidence: `verified`, or
  `not verified: phases 2, 3`;
- stores his word beside that label;
- copies the ticked lessons into the shared lessons (the hive), tagged by the
  kind of project, and into `QUEEN.md` (the coordinator's permanent notes);
- writes the closing page — `.colony/CROWNED-ANTHILL.md` for verified work,
  the plain `.colony/CLOSED-NOT-VERIFIED.md` otherwise: goal, sealed date,
  stats (phases, project age, lessons carried forward), a recap of every phase
  with its measured label, and the achievement;
- marks the project finished in the machine-wide project list.

Read the result:

- `sealed: true` → go back to the command's Step 3 and show the card.
- `sealed: false` with `needs_owner_word: true` → nothing was closed: the
  project is not verified and he has not been asked. Run `colony card seal-ask`,
  print it unchanged as your whole message, and end the turn.
- `ok: false` → the project is NOT sealed. Say so in one sentence with the
  `error` text and the one command `/aether-seal` to try again.

---

## 6. Save what is left to git

After the card. Each phase was saved to git when it was checked; this catches
what the finish itself wrote (the change note, the celebration page).

```bash
git status --porcelain
```

- Not a git project, or nothing of this project's work is unsaved → say nothing.
- Otherwise: write `seal: {goal, cut to 50 characters}` to `.colony/inbox/message.txt` with the Write tool, run plain `git add -- <each file the finish wrote>` (name the files; never `git add .` or `-A`), then exactly `git commit -F .colony/inbox/message.txt`, and print `💾 Saved to git: "seal: …" ({n} files)`. His own other unsaved work is never swept in. Pushing
is never offered here; delivery has its own command.

---

## 7. After the ceremony

End the turn on the card and, at most, the commit line. No summary of the
ceremony, no second Next Up, no "anything else?". The project stays in place
for review; `/aether-entomb` files it away only when he types it.
