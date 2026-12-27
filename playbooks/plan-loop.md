# Plan playbook — the research and planning loop

Read by `/aether-plan` at Step 3. The loop logic is the shell-era `plan.md`
loop. Two things moved to the record-keeper so they cannot be misremembered:
the confidence history and the decision to stop.

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `task.txt` = Round {iteration} research / Round {iteration} plan.

## Before round 1

**Load the planning packet** (Bash description: "Loading compact planning context..."):

```bash
colony brief --caste route-setter --text
```

Keep the text as `{context_packet}`. It carries the goal, the charter, the
settled decisions, the steering notes (never-do-this first), the top lessons
including shared ones, and extracts from the territory survey. If it includes
survey extracts, print:

```
🗺️ Territory survey loaded — incorporating context into planning
```

If there is no survey, continue without it (the Scout explores from scratch).
Fetch the packet again at the start of any round that follows a new decision or
steering note; otherwise reuse it.

**Ask how deep, once.** When no plan is saved yet, `autopilot` is not driving and he did not already say (a word such as `light`, `deep`, `quick`, `thorough` in his message, or a plan detail he set himself in `/aether-settings`), ask ONE question before round 1:

```
question: "How deep should the planning go?"
header: "Plan depth"
options:
  - label: "Balanced (Recommended)"
    description: "One phase for each separate thing to build. The Queen decides how many that is."
  - label: "Light"
    description: "Fewer, bigger phases and the least research. Quickest to start building."
  - label: "Deep"
    description: "Small phases, each checked on its own, and more research rounds first. Slowest, most careful."
```

Light → `colony project set --plan-detail few`; Deep → `colony project set --plan-detail many`; Balanced → change nothing.

**How finely to split the plan.** Run `colony project show` and read `plan_detail` (set by `/aether-settings`). Hand it to the Route-Setter in every round as one line, `PLAN DETAIL: {few|normal|many}`, with its meaning: `few` = join deliverables wherever that is safe, so there are fewer, larger phases; `normal` = one phase per independent deliverable, however many that makes; `many` = split finer, small phases of 2–3 tasks, each short enough to check on its own. None of these is a number: the Route-Setter decides how many phases the goal needs. Say it in one line on the first plan screen: `✂️ Plan detail: {word}`. When it is `normal`, say nothing and change nothing.

When the packet has a FORAGE FINDINGS part (the brief's `forage` field lists which of stack, architecture, features, pitfalls were found — written by `/aether-forage`), the planner reads them from the packet: print one line, `🌾 Forage findings used: {the names in forage}`. They count as research already done for the deep-research decision below only if they are about this goal.

### Before round 1 — the deep-research decision (never skipped, never silent)

Do these in this order, every time, as the first thing after the packet is loaded:

1. **Decide** from the goal's own words. Research is **required** when the goal asks to research, compare or choose between technologies or methods, or names a library, service or technique that none of the project's files already use; it is your judgement when the goal leans on technology the project does not use yet or on an outside service nobody here has touched; otherwise it is "no".
2. **Print one line as message text before anything else is sent** (a tool result is folded away where he cannot see it): `🔮 Deep research first: yes — {the word or technology that needs it}` or `🔮 Deep research first: no`. A plan that went ahead without this line is a plan that skipped the step.
3. **If yes, the Oracle goes before the Scout — a Scout is not a substitute.** Write the question to `task.txt` ("what must a plan for this get right?" plus the goal), run `colony spawn open --caste oracle --task @.colony/inbox/task.txt`, and print the `line` it returns (`──── 🔮🐜 Spawning {name} — deep research ────`). Send one `aether-oracle` helper (Agent tool, background) with the goal, the question and the packet. When it hands back run `colony spawn close "{name}" --ok --tools {n} --summary @.colony/inbox/summary.txt`, print the result `line`, and hand its findings to the Route-Setter in round 1 under RESEARCH FINDINGS.
4. If the Oracle cannot open web pages it says so and hands back only what it can verify; the plan then lists the question as an open gap, says in one line "no web access: this comes from what the helper already knows, not from sources", and goes on.

## What you track

- `iteration` — from the record: the last saved round, plus one.
- `gaps` — the open knowledge gaps (from the last Scout, trimmed by the Route-Setter).
- `plan_draft` — the last saved plan (`colony plan show` after a `/clear`).
- `target`, `cap` — from Step 2, or from the saved history when resuming.

You do **not** track confidence history, the gain between rounds or a stall
count. `colony plan save` holds those.

## The loop

Each round sends 2 helpers: 1 Scout, then 1 Route-Setter. Repeat until the
save answers `stop: true`.

### 1. Research (always runs — one Scout per round)

Name and record (Bash description: "Naming scout..."):

```bash
colony spawn open --caste scout --task @.colony/inbox/task.txt
```

Print the `line` it returns (it reads like
`──── 🔍🐜 Spawning Swift-12 — Round 2 research ────`).

Send the helper type the answer names (`aether-scout`) with:
- **Round 1:** the *Broad exploration* brief from `plan-briefs.md`.
- **Round 2 and later:** the *Gap-focused* brief, listing the current `gaps`.

When it hands back (Bash description: "Recording scout findings..."):

```bash
colony spawn close {name} --ok --summary "{count} findings, {count} gaps open"
```

and print the returned result `line`. Add `--tools N` only when the helper's
result reports its tool count. Update `gaps` from the Scout's `gaps_remaining`.

If the Scout fails or returns nothing usable: close it with `--fail --reason
"…"`, record `colony midden add "Planning scout returned nothing usable" --why
"…" --helper {name}`, say one sentence, and go on to the Route-Setter with the
findings you already have.

**Never fill a gap by running code in the shell.** When research comes back empty (no web, nothing in the project), do not try things out yourself with `python`, `node`, heredocs or scratch scripts: each one stops the owner with a box about code he cannot read. Leave the gap open — the plan lists it as a gap deferred to the build — and go on.

### 2. Planning (always runs — one Route-Setter per round)

```bash
colony spawn open --caste route-setter --task @.colony/inbox/task.txt
```

Print the returned `line`. Send the helper type it names
(`aether-route-setter`) with the *Route-Setter* brief from `plan-briefs.md`,
filled with this round's findings, the remaining gaps and the current
`plan_draft` (or "No plan yet. Create initial draft.").

When it hands back, close it (`colony spawn close {name} --ok --summary
"{phases} phases, confidence {overall}%"`) and print the result `line`. Parse
its JSON: update `plan_draft`, the five confidence dimensions and `gaps` (from
`unresolved_gaps`).

If the Route-Setter fails or its answer cannot be read: close it with `--fail`,
add a midden entry, and send one more Route-Setter (a fresh name) with the same
brief. If that one fails too, save the round without a plan file (step 3 with
no `--file`, confidence as last saved) so the round still counts, and continue.

### 3. Save the round — every round

With the Write tool, write `.colony/inbox/plan.json`:

```json
{
  "phases": [ ...exactly as the Route-Setter returned them... ],
  "gaps": ["...open gap...", "..."],
  "delta": "<the Route-Setter's one sentence on what changed>"
}
```

then run exactly:

```bash
colony plan save --file .colony/inbox/plan.json --round {iteration} --confidence {overall} --dimensions "knowledge={n},requirements={n},risks={n},dependencies={n},effort={n}" --target {target} --cap {cap}
```

(Long text never rides on the command line: that makes Claude Code stop and ask him to approve a wall of code.)

- The numbers are the Route-Setter's own, copied exactly. Never round them up,
  never nudge one to reach the target.
- `{overall}` is the weighted average: knowledge 25%, requirements 25%, risks
  20%, dependencies 15%, effort 15%. Work it out from the five numbers; if the
  Route-Setter's own `overall` differs, use the weighted figure.
- If the save answers `ok: false`, say so in one sentence and run it once
  more. A round that is not saved did not happen.

### 4. Show the round

Print the `line` from the save's answer, unchanged:

```
Iteration 2/8 · Confidence 72%
```

Nothing else between rounds — no summary of findings, no commentary on the plan.

### 5. Stop or go round again

Read the same answer:

| `stop` | `stop_reason` | What you do |
|---|---|---|
| `false` | — | Next round. `iteration` goes up by one. |
| `true` | `target` | Confidence reached the target in round 2 or later. Leave the loop. (Round 1 never ends the loop by itself, however high its score: the second, gap-focused round is what checks the first draft. The record-keeper holds this rule; just follow `stop`.) |
| `true` | `cap` | The round limit is reached. Leave the loop. |
| `true` | `stall` | A round, from the second on, gained 5 points or fewer with confidence already at 70 or more. Leave the loop. |

The stall is worked out by the program from the saved history, so it holds even
after a `/clear`. Do not ask him whether to continue: the plan finalises by
itself. Back in the command file, Step 4 says the one closing line and Step 5
draws the plan.

## Confidence scoring reference

Each dimension rated 0–100%:

| Dimension | What it measures |
|-----------|------------------|
| Knowledge | Understanding of codebase structure, patterns, tech stack |
| Requirements | Clarity of success criteria and acceptance conditions |
| Risks | Identification of potential blockers and failure modes |
| Dependencies | Understanding of what affects what, ordering constraints |
| Effort | Ability to estimate relative complexity of tasks |

**Target:** the selected planning depth. Higher targets trade waiting time for
a stronger plan up front.

## Safeguards

1. **Confidence threshold** — the loop exits when overall confidence reaches the target.
2. **Hard round cap** — 4 / 6 / 8 / 12 rounds by depth; 2 helpers per round.
3. **Stall detection** — a round (from the second on) that gains 5 points or fewer, with confidence at 70 or more, finalises the current plan.
4. **Single Scout research** — one researcher per round (broad in round 1,
   gap-focused after); no parallel researchers, no separate synthesis helper.
5. **Compressed output** — helpers are held to 5 findings, 2-sentence summaries, compact JSON.
6. **Escape hatch** — `/aether-plan --accept` takes the current plan whatever its confidence.
