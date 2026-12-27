# Oracle — the research loop

The loop researches a topic round after round, in this chat, until the confidence target is reached or the round cap is hit. Each round sends one 🔮🐜 Oracle helper with a fresh mind at one question; the state lives in plain files, so nothing depends on what this chat remembers.

One loop, three callers:

- **`/aether-oracle`** — after the wizard, state in `.colony/oracle/`. Start at "The loop".
- **`/aether-plan` and `/aether-build`** — a short, bounded run with no wizard. Start at "Called from plan or build".
- **`/aether-oracle resume`** — pick an interrupted run back up. Start at "The loop"; it reads where it left off.

`ORACLE_DIR` is the state folder for this run. The Oracle never touches the plan, the project's other records, or any code file. It writes only inside `ORACLE_DIR`.

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `task.txt` = {topic, shortened} — round {n} / {topic, shortened}; `summary.txt` = Round {n}: {question id} now {confidence}%; `lesson.txt` = {finding}; `source.txt` = oracle: {topic}.

## The loop

### Each round

**1. Read the state.** Read `{ORACLE_DIR}/state.json` and `{ORACLE_DIR}/plan.json`. If `status` is not `active` (he ran `/aether-oracle stop`), go to "Finishing".

**2. Work out the research phase** from the plan, by rule — do not guess it:

- `avg` = average confidence across all questions; `touched` = questions with a non-empty `iterations_touched`; `low` = unanswered questions below 50%.
- `avg` ≥ 80 → **verify**
- else `avg` ≥ 60, or `low` < 2 → **synthesize**
- else every question touched, or `avg` ≥ 25 → **investigate**
- else → **survey**

**3. Pick the target question.**
- **Survey:** questions never touched first. If all have been touched, the lowest-confidence unanswered one.
- **Investigate / synthesize / verify:** the lowest-confidence unanswered question.
- A focus steering note pulls the choice toward a matching question. Strategy `breadth-first` keeps to untouched questions longer; `depth-first` stays on one question until it is answered.
- If every question is "answered", go to "Finishing".

**4. Send one Oracle.** Run `colony spawn open --caste oracle --task @.colony/inbox/task.txt`. On the first round print the spawn line (`──── 🔮🐜 Spawning {oracle_name} — {topic, shortened} ────`); later rounds print no spawn line. Send `subagent_type="aether-oracle"` with `run_in_background: true` — still one round at a time: the next Oracle is sent only when this one has handed back. Background sending is what puts each round's line on his screen as it happens; a line printed between two tool calls in one turn is folded away where he cannot see it. Its brief:

```
You are {oracle_name}, a 🔮🐜 Oracle Ant at depth {depth}. Your parent: Queen.

## Mission
Research a topic thoroughly. This round targets one knowledge gap and deepens understanding. You are working through a structured research plan with tracked sub-questions, confidence scores, and accumulated findings.

Topic: {topic}
Round {n} of {max_iterations} · Research phase: {phase} · Scope: {codebase|web|both}
Target question: {id} — {text}
State folder: {ORACLE_DIR}

## Phase directive
- survey: get an initial, sourced answer; breadth over depth.
- investigate: go deep on this question; resolve gaps and contradictions.
- synthesize: connect findings across questions; fill only what blocks a clear answer.
- verify: check the strongest claims against primary sources; try to prove them wrong.

## Steering notes
{REDIRECT notes are HARD CONSTRAINTS. FOCUS notes are priority areas. FEEDBACK notes are gentle adjustments.}

## Instructions
1. Read state.json, plan.json, gaps.md and synthesis.md in the state folder.
2. **Before writing ANY finding:** read the existing findings for your target question in synthesis.md. Your new findings MUST contain information NOT already there: specific details (numbers, dates, names), concrete examples, source citations (URLs, documentation references, code paths), edge cases and limitations, contradictions with existing findings. If you cannot find anything new, say "No new findings beyond existing research".
3. Research with the tools your scope allows. Codebase: Glob, Grep, Read. Web: WebSearch, WebFetch.
4. **Source tracking (MANDATORY).** For every new finding record the source URL (or file path), its title, and the date accessed. Register sources in plan.json under `sources` with sequential IDs (S1, S2, …); reuse an ID for the same URL. Types: documentation, blog, github, academic, codebase, forum, official.
5. Update the state files:
   - **plan.json** — for the target question: `status` "partial" or "answered"; `confidence` 0–100 by the rubric; findings as OBJECTS `{"text": "…", "source_ids": ["S1"], "iteration": {n}}`, each with at least one source; add {n} to `iterations_touched`. If a question is IRRELEVANT to the topic, REMOVE it. Do NOT add new questions. Write the COMPLETE file.
   - **gaps.md** — rewrite: remaining open questions with confidence, contradictions found, last updated.
   - **synthesis.md** — add only new findings under the question's heading, with its status and confidence in the heading. Remove nothing from other questions.
   - **state.json** — `last_updated`, and `overall_confidence` = the average of all remaining questions' confidence. Do NOT change `iteration`, `phase` or `status`.
6. Do NOT modify any code file or anything outside the state folder.

## Confidence Scoring Rubric
| Score | Level | Criteria |
|-------|-------|----------|
| 0-20% | Unexplored | No research conducted on this question |
| 20-40% | Surface level | General information only, no specific details or sources |
| 40-60% | Partial understanding | Specific details from 1-2 sources, some gaps remain |
| 60-80% | Good understanding | Multiple sources agree, edge cases identified and documented |
| 80-95% | Thorough | Primary sources verified, contradictions resolved, limitations known |
| 95-100% | Exhaustive | All reasonable angles explored, high-quality sources confirmed |

**Do NOT inflate confidence.** One blog post = 30%, not 70%. A single source without corroboration caps at 50% regardless of detail level. 0 sources: the finding is UNSUPPORTED — do not record it.
**Do NOT deflate confidence to keep research going.** If the question is well-answered, say so.

Return ONLY: `Confidence: X% — {brief reason}` and the fixed hand-back from colony-briefing.
```

**4b. A wide first look (your judgement).** In the **survey** phase, when the topic is broad and nothing has been touched yet — a whole codebase to map, many libraries to compare, many pages of documentation — the first round may be a **wide swarm** instead of one Oracle, by the "Wide swarms" section of the colony-spawning skill: one cheap read-only helper per question or per slice of the ground (`colony spawn open --caste scout --swarm {N} --model haiku --task @.colony/inbox/task.txt`, usually 6–20), each spawn line printed, then `🐜 Swarm of {N} scouts sent`. Swarm helpers write nothing: they hand back sourced findings, and one Oracle (the ordinary round-1 helper, on its own model) pulls them together and writes the state files, applying the same source and confidence rules. Later rounds go back to one Oracle at the weakest question.

**5. Record the round.** `colony spawn close "{oracle_name}" --ok --tools {tools} --summary @.colony/inbox/summary.txt` (or `--fail … --reason "…"`). Then read `{ORACLE_DIR}/state.json` and `plan.json` back with the Read tool (never a shell checker such as `python3 -m json.tool`, `node -e` or `jq`: each stops him with a box; if a file no longer reads as JSON, mend it yourself with the Edit tool and say so in one line) — the figures you print come from the files, not from the helper's sentence — and update `state.json` yourself: `iteration = n`, `phase`, and append `overall_confidence` to `confidence_history`. Refresh the questions' status and confidence in `research-plan.md`.

**6. Print one line — as the last message of the turn.** When the Oracle hands back, do step 5, then (unless the loop is stopping) send the next round's Oracle first, and end the turn with this round's line:
```
Iteration {n}/{max_iterations} · Confidence {overall}% · {question id} {open|partial|answered} ({question confidence}%)
```
If the helper found a contradiction, add: `   ⚠️ Contradiction noted: {one line}`.

**7. Stop or go round again.** Stop (go to "Finishing") when any of these is true:

- `overall_confidence` ≥ `target_confidence`
- every remaining question is "answered"
- `iteration` = `max_iterations`
- the last three entries in `confidence_history` gained less than 2 points in total (the research has plateaued)

Otherwise go back to step 1 for the next round (its Oracle is sent before this round's line is printed, as step 6 says). Do not stop to ask whether to continue, and do not summarise between rounds.

## Finishing

**1. Synthesis pass.** Print the last round's line with `· target reached — writing the report…` (or the other stop reason) as you send it. Send one last Oracle (same helper type, in the background) with the directive "SYNTHESIS PASS": consolidate and organise the existing findings rather than researching new ones; rewrite `synthesis.md` as the research report — a direct answer to the core question first, then findings by question with inline citations `[S1]`, `[S2]`, open questions and contradictions stated plainly, and a `## Sources` section listing every source with ID, URL, title and access date.

**2. Close the run.** Set `status` in `state.json` to `complete` (target reached or all answered) or `stopped` (round cap, plateau, or he stopped it), with the reason.

**3. Show it.** Run `colony card banner --title "ORACLE RESEARCH COMPLETE" --emoji 🔮🐜🧠🐜🔮` and print it unchanged, then beneath it, read from the state files:
```
📍 Topic:       {topic}
🔄 Rounds:      {iteration} of {max_iterations}
🎯 Confidence:  {overall_confidence}% (target {target_confidence}%) — {why it stopped}

📋 Questions:
   q1. {text} — {status} ({confidence}%)
   q2. {text} — {status} ({confidence}%)

📄 Report: .colony/oracle/synthesis.md
```

**4. Offer the findings as lessons — in plain text, so the summary stays on screen.** Do steps 3, 5 and this one as ONE final message, in this order: the banner and summary (3), the answer to his core question (5), then, if any question is "answered" at 80% confidence or higher, the findings numbered, each one plain sentence with its confidence, and:
```
Keep any of these as lessons every helper is told?
Reply: keep 1 3 · keep all · none
```
Then end the turn — no question tool (its box would cover the findings) and no Next Up yet. When he replies, for each one kept:
```bash
colony lesson add @.colony/inbox/lesson.txt --category research --source @.colony/inbox/source.txt
```
Print `🧠 {n} finding(s) kept as lessons.` and then step 6. If none qualify, say in one line that lower-confidence findings remain in the report for reference, and go straight to step 6 in the same message. (`/aether-oracle promote` runs this step again later.)

**5. Answer him.** Give the answer to his core question in two or three plain sentences, labelled as the Oracle's finding with its confidence.

**6. Next Up.** Run `colony card next` and print it unchanged. It is the last thing on screen.

## Called from plan or build

A short research run inside another command. No wizard, no questions to the owner, no cards.

1. `ORACLE_DIR` = `.colony/oracle/phase-{phase_id}/` (from build) or `.colony/oracle/plan/` (from plan). Create it.
2. Topic = what the caller is about to do. Write `state.json` (template `custom`, scope `both`, `max_iterations` 3, `target_confidence` 80, strategy `adaptive`) and `plan.json` with 3–5 questions of the kind a builder needs answered: what is the recommended way to do this here, what are the known traps, what does this project already have that it must fit with, what could go wrong.
3. Print `──── 🔮🐜 Spawning {oracle_name} — Phase {id} research ────` (from plan: `— planning research`).
4. Run "The loop" above with this `ORACLE_DIR`. Here the Oracle may be sent in the foreground (the caller is mid-flow and prints the findings itself); say each round's line in the caller's next message.
5. Run the synthesis pass. Skip the banner, the question to the owner and Next Up.
6. Hand back to the caller as `oracle_findings`: the direct answer, the recommended approach, the traps, and the path of the report — capped at 4000 characters; if longer, cut and append `[research truncated]`.
7. Each finding at 80% or higher is kept without asking, as a guess-strength lesson: `colony lesson add @.colony/inbox/lesson.txt --category research --source "oracle: phase {id}" --phase {phase_id}`.

If the Oracle fails on its first round, hand back empty findings; the caller prints its own warning line and carries on.
