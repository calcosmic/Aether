# Oracle — the research wizard

This is the setup phase. The Oracle asks questions to configure the research before launching. Follow colony-look for everything printed. `topic_hint` is whatever he typed after `/aether-oracle` (it may be empty); `force` is true if he passed `--force`.

### Step 1: Research Wizard

The program puts the opening banner (`🔮🐜🧠🐜🔮 O R A C L E   A N T — R E S E A R C H   W I Z A R D`) on his screen itself the moment he sends the command, and tells you so at the start of the turn. Only if you were not told that, run this and print it unchanged:
```bash
colony card banner --title "ORACLE ANT — RESEARCH WIZARD" --emoji 🔮🐜🧠🐜🔮
```

**What he can and cannot see.** Text you write before a tool call in the same turn is folded away; only the last message of a turn is on his screen. So the brief and the configuration below are each the LAST thing in their turn.

Ask the questions with the native multiple-choice question tool. Every option says what choosing it means.

**Question 1: Research Topic**

If `topic_hint` already contains a topic, skip this question and use it.

Otherwise ask: "What should the Oracle research?"

1. **Codebase analysis** — a deep dive into how this project works (architecture, patterns, conventions)
2. **External research** — a technology, library or concept, using web search
3. **Both** — combine exploring this project with outside research

Then ask him to describe the topic in his own words ("The more specific, the better the Oracle's results.").

**Question 1.5: Research Brief — formulate and approve**

Take his raw topic and reformulate it into a structured research brief. He may have typed casual natural language — your job is to sharpen it into a clear, well-scoped research prompt that will produce better results.

Guidelines for formulation:
- Turn vague topics into specific ones ("auth stuff" → "Authentication architecture: session-based vs token-based for this Node.js API")
- Add codebase context if relevant (tech stack, existing patterns)
- Make the core question answerable — not open-ended philosophy
- Keep success criteria concrete ("A recommendation with trade-offs" not "understand everything")

Run `colony card banner --title "RESEARCH BRIEF" --emoji 🔮` and print it unchanged, then beneath it:
```
**Topic:** {reformulated topic — clear, specific, actionable}
**Core Question:** {the single most important question this research should answer}
**Context:** {what we already know from the codebase or his input}
**Success Criteria:** {what a good answer looks like — what would make this research useful}
```

Do **not** use the question tool for this: its box would cover the brief he is approving. Under the brief print these two lines and **end the turn**:
```
Does this capture what you're looking for?
Reply: approve · edit <what to change> · cancel
```

- `approve` (or any plain yes): use the reformulated topic from here on.
- `edit …`: fold in his changes, print the brief again with the same `Reply:` line, end the turn. Max 2 revision rounds; after 2, the line reads `Reply: approve · cancel`.
- `cancel`: say `Research cancelled — nothing was started.` and end the command.

**Questions 2–5: asked together, in one round, straight after he approves the brief** (the question tool is right here: nothing is being covered)

*Question 2: Research Template* — "What type of research is this?"

1. **Technology evaluation** — compare and evaluate a technology, library, or tool
2. **Architecture review** — analyse system design, components, and dependencies
3. **Bug investigation** — track down and understand a specific bug or issue
4. **Best practices** — recommended approaches for a domain or technique
5. **Custom research** — free-form (the Oracle breaks the topic down as it sees fit)

Map: 1→tech-eval, 2→architecture-review, 3→bug-investigation, 4→best-practices, 5→custom. If the tool offers only four options, fold "Custom" into the free-text "Other".

*Question 3: Research Depth* — "How deep should the Oracle go?"

1. **Quick scan (5 rounds)** — surface-level overview, fast results
2. **Standard research (15 rounds)** — thorough investigation, good balance
3. **Deep dive (30 rounds)** — exhaustive, leaves no stone unturned
4. **Marathon (50 rounds)** — maximum depth, may take hours

*Question 4: Confidence Target* — "When should the Oracle consider the research complete?"

1. **80% confidence** — good enough for a first pass, stops early
2. **90% confidence** — solid understanding, most questions answered
3. **95% confidence (recommended)** — thorough, few gaps remaining
4. **99% confidence** — near-exhaustive, won't stop until almost everything is known

*Question 5: Research Scope* (only if the topic involves this project's code; otherwise scope is web) — "Should the Oracle also search the web, or stay within the codebase?"

1. **Codebase only** — only explore local files
2. **Codebase + web** — also search for docs, best practices, prior art
3. **Web only** — focus on outside research

**Strategy and focus are not asked.** Strategy is `adaptive` (the Oracle decides when to go broad and when to go deep) unless he said "breadth-first" or "depth-first" in his own words. Focus areas are his active focus steering notes, read from `colony note list --type focus`; a never-do-this note is a hard constraint on the research.

### Step 1.5: Check for an existing research session

Read `.colony/oracle/state.json` if it exists.

- **None**, or its `status` is `complete` or `stopped` → carry on; Step 2 archives it.
- **`status` is `active`** (a run was interrupted) and `force` is false → do not overwrite it. Say exactly one sentence and end: `A research run on "{its topic}" is still open at round {iteration} of {max_iterations} — run /aether-oracle resume to carry it on (or /aether-oracle --force to start fresh).`
- **`force` is true** → carry on; Step 2 archives the old one.

### Step 2: Configure Research

All Oracle state is plain files under `.colony/oracle/`. The Oracle never touches the plan, the project's other records, or any code file.

Run using the Bash tool with description "Setting up oracle research…":
```bash
mkdir -p .colony/oracle/archive
```

**Archive previous research if it exists.** If `.colony/oracle/state.json` exists, keep the old run — with plain single commands only (a script with variables or a loop stops him with a box he cannot read). Run `date +%Y-%m-%d-%H%M%S`, take the stamp it prints, then, each as its own Bash call with description "Archiving previous research…", the stamp typed out in full:
```bash
mkdir -p .colony/oracle/archive/{stamp}
cp .colony/oracle/state.json .colony/oracle/plan.json .colony/oracle/gaps.md .colony/oracle/synthesis.md .colony/oracle/research-plan.md .colony/oracle/archive/{stamp}/
```
(Two calls. Leave out of the `cp` any of the five files that is not there — look with the Glob tool first.)

**Write `.colony/oracle/state.json`:**
```json
{
  "version": "1.1",
  "topic": "<the approved topic>",
  "scope": "<codebase|web|both>",
  "template": "<tech-eval|architecture-review|bug-investigation|best-practices|custom>",
  "phase": "survey",
  "iteration": 0,
  "max_iterations": <number from the depth choice>,
  "target_confidence": <number from the confidence choice>,
  "overall_confidence": 0,
  "confidence_history": [],
  "started_at": "<ISO-8601 UTC timestamp>",
  "last_updated": "<ISO-8601 UTC timestamp>",
  "status": "active",
  "strategy": "<adaptive|breadth-first|depth-first>",
  "focus_areas": [<his active focus notes, or empty>]
}
```

**Write `.colony/oracle/plan.json`.** If the template is NOT `custom`, pre-populate with the template's default questions. If it IS `custom`, break the topic into 3–8 sub-questions (broader topics get more, focused topics fewer).

Template default questions:
- **tech-eval**: q1 "What problem does this technology solve and what are its core capabilities?", q2 "How does it compare to alternative solutions?", q3 "What are its known limitations and tradeoffs?", q4 "What is the adoption and community status?", q5 "What is the migration or integration path?"
- **architecture-review**: q1 "What are the main components and their responsibilities?", q2 "What are the dependency relationships between components?", q3 "Where are the risk areas (coupling, complexity, single points of failure)?", q4 "How does it handle scale and growth?", q5 "What would an expert change about this architecture?"
- **bug-investigation**: q1 "What is the exact failure behavior?", q2 "What are the reproduction conditions?", q3 "What is the root cause?", q4 "What are possible fixes and their tradeoffs?", q5 "Are there related issues or regression risks?"
- **best-practices**: q1 "What is current industry best practice for this domain?", q2 "How does our implementation compare to best practice?", q3 "What gaps exist between our approach and best practice?", q4 "What is the recommended improvement path?"

```json
{
  "version": "1.1",
  "sources": {},
  "questions": [
    { "id": "q1", "text": "<question text>", "status": "open", "confidence": 0, "key_findings": [], "iterations_touched": [] }
  ],
  "created_at": "<ISO-8601 UTC timestamp>",
  "last_updated": "<ISO-8601 UTC timestamp>"
}
```

**Write `.colony/oracle/gaps.md`** with the headings `# Knowledge Gaps`, `## Open Questions` (every question, 0%), `## Contradictions` (none yet), `## Last Updated`.

**Write `.colony/oracle/synthesis.md`** with `# Research Synthesis`, `## Topic`, `## Findings by Question` (one empty heading per question), `## Last Updated`.

**Write `.colony/oracle/research-plan.md`** with `# Research Plan`, the topic, target and round cap, `## Questions` (each with status and confidence), `## Next Steps`.

### Step 3: Launch

Run `colony card banner --title "RESEARCH CONFIGURED" --emoji 🔮 --inline` and print it unchanged, then beneath it the configuration, showing the sub-questions from plan.json:
```
📍 Topic:       <topic>
📐 Template:    <template type, e.g. "tech-eval" or "custom">
🔄 Rounds:      <max_iterations>
🎯 Confidence:  <target_confidence>%
🔍 Scope:       <scope>
📐 Strategy:    <strategy>
🎯 Focus:       <focus areas comma-separated, or "None">

📋 Sub-Questions:
   q1. <question text from plan.json>
   q2. <question text from plan.json>
```

Then one line: `🔮 The Oracle is researching in this chat — round 1 is out now. To stop early, run /aether-oracle stop.`

**Order matters, so he sees it.** run `colony playbook oracle-loop --text` and send the first round's Oracle (in the background, as the loop says) FIRST; then print the `RESEARCH CONFIGURED` block and that line as the last message of the turn. The rounds carry on by themselves from there.
