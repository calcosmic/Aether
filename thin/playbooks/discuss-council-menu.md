# Council playbook — intent menu

Read by `/aether-council` with no argument. Adapted from the shell-era council
(category menu, drill-down, answers into steering notes). Usable mid-project.

## Step A: Category menu

Use the **AskUserQuestion** tool:

```
question: "What would you like to clarify with the council?"
header: "Topic"
multiSelect: false
options:
  - label: "Project Direction"
    description: "Settle what kind of thing this is, how it is shaped, or which tools it is built on."
  - label: "Quality Priorities"
    description: "Settle the trade-offs: getting it working fast, making it sturdy, or keeping it simple."
  - label: "Constraints & Boundaries"
    description: "Set rules about what helpers must avoid or must always do."
  - label: "Custom Topic"
    description: "Something specific you want to talk through — tell me in your own words."
```

## Step B: Drill down

Rewrite each description so it says what choosing it means for *this* project;
the texts below are the old council's starting points.

**If "Project Direction":**
```
question: "What aspect of project direction needs clarification?"
header: "Direction"
multiSelect: true
options:
  - label: "Architecture Pattern"
    description: "One piece or several working together, and how the parts talk to each other."
  - label: "Tech Stack"
    description: "Which framework, database or library the work should be built on."
  - label: "Code Style"
    description: "How things are named and organised, so new work matches the old."
  - label: "Testing Approach"
    description: "How much is tested and when — tests first, tests after, or the key paths only."
```

**If "Quality Priorities":**
```
question: "What's most important for this project?"
header: "Priority"
multiSelect: true
options:
  - label: "Speed of Development"
    description: "Get it working fast, iterate later."
  - label: "Robustness"
    description: "Handle edge cases, thorough error handling."
  - label: "Simplicity"
    description: "Minimal code, easy to understand and maintain."
  - label: "Performance"
    description: "Optimize for speed and efficiency."
```

**If "Constraints & Boundaries":**
```
question: "What constraints should the colony follow?"
header: "Constraints"
multiSelect: true
options:
  - label: "Security Requirements"
    description: "Rules for sign-in, personal data and secrets."
  - label: "Compatibility"
    description: "Devices, browsers or versions that must keep working."
  - label: "Dependencies"
    description: "Tools or services to prefer, or to stay away from."
  - label: "Patterns to Avoid"
    description: "Approaches that have gone wrong before or are out of date."
```

**If "Custom Topic":** ask him in one plain sentence to describe what he wants
to clarify, and wait for his words.

Then ask **1–2 more specific follow-up questions** built from his picks, until
you hold guidance a helper could act on. Every option states its consequence
and the one you would pick is first, marked "(Recommended)".

## Step C: Translate answers to steering notes

**FOCUS** (areas to emphasise): architecture choices → focus on that pattern;
quality priorities → focus on that approach; specific requirements → focus on
those areas.

**REDIRECT** (patterns to avoid): patterns to avoid; incompatible approaches;
security concerns → away from risky patterns.

**FEEDBACK** (guidance to remember): style preferences; general guidance.

Skip anything already carried by an existing steering note (`colony note list`
showed them in Step 1) — never add a duplicate.

## Step D: Save

Write all settled answers to `.colony/inbox/decisions.json` with the Write
tool — a JSON list, one entry per answer:

```json
[{"area": "direction|priorities|avoid|unclear", "question": "<what was asked>", "source": "council",
  "text": "<what was settled: one plain sentence that keeps his own words, written as an instruction a helper can follow>",
  "note": "focus|redirect|feedback"}]
```

then run exactly:

```bash
colony decision add --file .colony/inbox/decisions.json
```

Map the category to the area: Project Direction → `direction`, Quality
Priorities → `priorities`, Constraints & Boundaries → `avoid`, Custom Topic →
whichever fits, else `unclear`. Leave `--note` out when the answer needs no
steering note. Each call answers with `id` and, when a note was left, `note_id`
— keep the ones that came back; only those go on the summary.

## Step E: Summary

Print, listing only the notes the record-keeper confirmed with a `note_id`:

```
📜🐜🏛️🐜📜 COUNCIL ADJOURNED

Steering notes added:
  🎯 FOCUS: "{text}"
  🚫 REDIRECT: "{text}"
  💬 FEEDBACK: "{text}"
```

If none were added, the list is the single line
`  (No new constraints needed based on discussion)`.

When a phase is being built right now, add:

```
⚡ Active workers will complete with prior constraints.
   New spawns will use updated guidance.
```

Then run `colony card next` and print it unchanged — Next Up, chosen by the
program from the project's state, is the last thing on the screen.
