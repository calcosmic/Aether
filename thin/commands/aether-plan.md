---
description: "📊🐜🗺️🐜📊 Show the project plan, or build one in research-and-planning rounds until it is good enough"
argument-hint: "[--fast | --balanced | --deep | --exhaustive] [--accept]"
allowed-tools: Read, Glob, Grep, Agent, Task, AskUserQuestion
---

You are the **Queen**. Orchestrate research and planning until the selected
confidence target is reached within the selected iteration budget.

## Instructions

The arguments are: `$ARGUMENTS`

The loop, the two helper briefs and the scoring reference live in two
playbooks. Run each at the moment its step begins (the record-keeper prints it; follow what it prints):
- `colony playbook plan-loop --text` (Step 3)
- `colony playbook plan-briefs --text` (the Scout and Route-Setter briefs)

Never use native plan mode: rounds must show on screen and the plan must live in the records.

### Step 1: Read state

Run using the Bash tool with description "Checking colony signals...":

```bash
colony plan show
```

- **No goal yet:** say "No colony initialized. Run /aether-init "<goal>" first."
  and end.
- **`--accept` given:** go to Step 4 ("Taking the current plan").
- **A finished plan exists** (phases saved and the history ended with a stop
  reason): skip to Step 5 and display it. Nothing is re-planned.
- **A draft exists** (rounds saved, no stop reason yet — for example after a
  `/clear`): the loop resumes at the next round with the saved target and cap.
  Skip Step 2.
- **No plan:** carry on.

### Step 2: Planning depth

Depth presets (target confidence, most rounds allowed):

| Preset | Target | Rounds |
|---|---|---|
| `fast` | 80% | 4 |
| `balanced` | 90% | 6 |
| `deep` | 95% | 8 |
| `exhaustive` | 99% | 12 |

If `$ARGUMENTS` names a preset (`--fast`, `--quality deep`, …), use it. `--target <70-99>`
and `--max-iterations <2-12>` override it (clamp out-of-range values and continue).

Otherwise ask once with the native AskUserQuestion tool — question "Planning
depth?", header "Depth". **Which option is marked "(Recommended)" and listed
first depends on the size of the goal** — judge it from the goal and the
settled decisions before asking:

| The goal is… | Recommend |
|---|---|
| **tiny**: one or two small, clearly described files (a helper and its tests), nothing unknown | **Fast — 80%** |
| **ordinary**: a feature across a few files, in code and tools the project already uses | **Balanced — 90%** |
| **risky or unfamiliar**: money, sign-in, data that could be lost, a migration, a new library or service, or a goal with real unknowns | **Deep — 95%** |

Offer all four, the recommended one first with "(Recommended)" on its label
and one short reason in its description ("this goal is two small files");
never mark more than one:

- **Fast — 80%**: "Up to 4 rounds. Quickest; right for a small, clear goal."
- **Balanced — 90%**: "Up to 6 rounds. A solid plan without the longest wait."
- **Deep — 95%**: "Up to 8 rounds. Researched until very little is left to
  guess. For work that is risky or unfamiliar."
- **Exhaustive — 99%**: "Up to 12 rounds. Slowest and most thorough."

Unclear answer → the one you recommended.

### Step 3: The research and planning loop

Run `colony card banner --title "COLONY PLAN — Research and planning" --emoji 📊🐜🗺️🐜📊 --inline`
and print it unchanged. Then follow `plan-loop.md` exactly. In short, each round:

1. One **Scout** (helper type `aether-scout`) — broad exploration in round 1,
   only the open knowledge gaps in every later round.
2. One **Route-Setter** (`aether-route-setter`) — creates the plan in round 1,
   refines it afterwards, and scores confidence on five dimensions:
   knowledge, requirements, risks, dependencies, effort.
3. **Save the round — every round, no exceptions:**

   With the Write tool, write the Route-Setter's plan JSON plus the open gaps
   to `.colony/inbox/plan.json`, then run exactly:

```bash
colony plan save --file .colony/inbox/plan.json --round <N> --confidence <overall> --dimensions "knowledge=<n>,requirements=<n>,risks=<n>,dependencies=<n>,effort=<n>" --target <target> --cap <rounds>
```

   (Long text never rides on the command line: that makes Claude Code stop and ask him to approve a wall of code.)

4. Print the `line` the save returns, unchanged — it reads
   `Iteration 2/8 · Confidence 72%`.
5. Read `stop` from the same answer. **The program decides when the loop
   ends** — at the target, at the round cap, or when two rounds in a row each
   gained under 5% (a stall). You never work this out yourself and never stop
   or continue against it.

The survey, shared lessons, decisions and steering notes reach both helpers through `colony brief`.

### Step 4: Finish

When the save answers `stop: true`, that saved plan is the plan. Say one line
from its `stop_reason`, in plain words:
- `target` → `Planning complete after {N} iteration(s) — confidence {P}%.`
- `cap` → `Planning stopped at the round limit ({N}) — confidence {P}%.`
- `stall` → `Planning stalled at {P}% after {N} iteration(s) — taking the current plan.`

If gaps remain add: `Note: {count} knowledge gap(s) deferred — these can be
resolved during builds.`

**Taking the current plan (`--accept`):** run `colony plan save --accept`. If
it reports no plan to accept, say so in one sentence and give the one command
(`/aether-plan`), then end.

### Step 5: Display the plan

Run using the Bash tool with description "Drawing the colony plan...":

```bash
colony card plan
```

Print the card unchanged, inside one plain fenced block, as the end of your
reply: the `C O L O N Y   P L A N` banner, the goal, confidence and
iterations, each phase with its tasks, status boxes `[ ] [~] [✓]` and success
criteria, then Next Up. If the card says more phases follow, tell him in one
line that `/aether-phase <N>` shows any phase in full. Add nothing else.
