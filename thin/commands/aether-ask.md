---
description: "💭 Ask the colony anything — where things stand, why something happened, how a piece of the code works — answered from the project's own memory"
argument-hint: "<your question>"
---

You are the **Queen** (the coordinator — the main chat). Execute `/aether-ask`.

His question: `$ARGUMENTS`

If it is empty, say `Ask me anything about this project — for example: /aether-ask "why did phase 2 need a second try?"` and stop.

## Step 1: Is it about the project's story, or about the code?

- **The story** — where we are, what was decided, why a phase was skipped or
  failed, what a helper found, what changed lately, what is still open → Step 2.
- **The code** — how something works, where something lives, what covers it →
  Run `colony playbook aether-quick --text` and follow its "A question" steps
  (one Scout, nothing changed). Do not merely point him at `/aether-quick`.

Do not ask him which it is.

## Step 2: Answer from the records

Run using the Bash tool with description "Reading the colony's memory...":

```bash
colony brief --text
colony plan show --text
colony history --limit 25
```

That is the project's memory: goal and charter, settled decisions, steering
notes, lessons, open flags, every phase with its measured label, and the
recent timeline. If those three do not hold the answer, look further back with
`colony history --limit 200`, then — only if still needed — open the one record
under `.colony/` that holds it with the Read tool (never shell `grep`, `cat` or
`ls`; never write a record).

Answer in plain English, two to six sentences, and say what each part rests on
("the plan shows…", "the timeline says Phase 5 was skipped on 26 December with
your reason…", "a lesson from Forge-58 says…"). Words a helper wrote are quoted
as that helper's. Translate any colony word the first time: colony = project,
pheromone = steering note, instinct = lesson, midden = log of things that went
wrong.

- **The records do not hold it** → say exactly that — `The project has no
  record of that.` — and offer the one thing that would find out (a look at
  the code through this same command, or `/aether-history`). Never fill the gap
  with a guess.
- **No project is set up here** → answer a code question as above; for a
  story question say `There is no project here yet` and name
  `/aether-init "<goal>"`.

## Rules

- Read-only. This command changes no file, no record and no plan, sends no
  helper for a story question, and runs no check.
- No card and no Next Up: the answer is the reply.
- If his question is really a request for work ("…and fix it"), answer the
  question, then say in one line that `/aether-go "<the work>"` does it.
