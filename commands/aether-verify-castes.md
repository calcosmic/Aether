---
description: "✓🐜 Verify-castes — which AI model each helper type runs on, and why"
---

You are the **Queen**. Show which AI model each type of helper runs on. This is
a read-only screen: nothing is changed.

## Instructions

### Step 1: Read what is installed

Run `colony playbook helpers` (it only reads). It lists every helper type that
ships, the model each one asks for (`inherit` means the same model as this
chat), whether it is really installed, and whether its no-further-helpers copy
for the deepest level is installed (`leaf_installed`): count those copies, but
list each type once.

Run `colony card banner --title "CASTE ASSIGNMENTS" --emoji ✓🐜` and print it
unchanged.

### Step 2: The list

Beneath the banner, print the helper types grouped by the model they ask for,
name first — only what Step 1 actually found:

```
🧠 Deep thinking (opus) — planning, design, research, root causes
   Queen · Route-Setter · Architect · Oracle · …
🔨 Everyday work (sonnet) — building, checking, testing
   Builder · Watcher · Probe · Weaver · …
⚡ Cheap and fast (haiku) — quick lookups and mapping, often several at once
   Scout · Surveyor (nest, disciplines, pathogens, provisions)
🔁 Same as this chat (inherit)
   Keeper · Chronicler · Includer · …
```

Then one line: `{installed} helper types installed ({leaf_copies} leaf copies) · {opus} deep · {sonnet} everyday · {haiku} cheap · {inherit} same as chat`.

If Step 1 found nothing, write one sentence — no helper definitions are
installed on this machine — and the one command: `/aether-lay-eggs`. Then go to
Step 4.

### Step 3: Why, in plain words

Add these lines, unchanged:

```
Each helper type names its model in its own definition file; Claude Code
reads that and routes the helper by itself. Nothing else is involved.

Scouts and surveyors use the cheap model on purpose: they read and report,
and several are often sent at once.

To change one: edit the "model:" line at the top of its file in
~/.claude/agents/aether-colony/ (opus, sonnet, haiku or inherit). It changes for
every project, and the next Aether update puts the shipped line back.
```

A helper type in the required set that is missing from the list (`installed` is false) (the core:
queen, builder, watcher, scout, route-setter, the four surveyors) is named in
one line: `⚠️ Missing: {type} — Aether needs to be installed again on this machine to restore it.` Record it once:
`colony flag add "Helper definition missing: {type}" --type note --source verify-castes`.

### Step 4: Next Up

Run `colony card next` and print it unchanged. It is the last thing on screen.
