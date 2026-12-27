---
description: "➕🐜 Insert a corrective phase into the active plan"
argument-hint: "[what is not working]"
allowed-tools: AskUserQuestion
---

You are the **Queen**. Insert a new corrective phase without forcing the user
to provide flags.

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `name.txt` = <phase name>; `description.txt` = <what it accomplishes>; `note.txt` = <constraint>.

## Instructions

What he typed: `$ARGUMENTS`

### Step 1: Read the plan

Run using the Bash tool with description "Reading the colony plan...":

```bash
colony next && colony plan show
```

- `setup: false` or no goal → run `colony card next`, print it unchanged, end.
- No phases in the plan → say `There is no plan yet, so there is nothing to
  insert into.` and give the one command `/aether-plan`. End.
- The `stage` from `colony next` says sealed (finished) → a finished project takes no new phases.
  Say that in one sentence and give the one command `/aether-init "new goal"`.
  End.

Otherwise note `current` (the current phase's number and name) and the total.

### Step 2: Collect Minimal Input

This command is designed to work with no arguments.

- **He typed something** → that is the issue summary. Work out what the
  inserted phase should accomplish from it and from this chat; ask nothing.
- **He typed nothing, but this chat makes the problem plain** (a check just
  failed, he just described what is wrong) → use that; ask nothing.
- **Otherwise** ask one plain question, as text:
  `What is not working and needs a corrective phase?`

A hard constraint is captured only when he states one ("…and don't touch the
payment code"). Do not ask for constraints.

### Step 3: Derive the phase

Create a concise phase name from the goal of the fix:
- Start with `Stabilize`
- Add a short noun phrase from the goal (max 6 words)
- Keep under 80 characters

Example:
- Goal: `Fix retry flow and stop duplicate requests`
- Name: `Stabilize retry flow and duplicate requests`

Then write 2–5 tasks that would actually fix it, and 1–3 success criteria that
a check could measure (for example "the retry test passes", not "works well").
Keep them specific to what he described; do not pad the phase with clean-up he
did not ask for.

### Step 4: Insert Phase Safely

Run using the Bash tool with description "Inserting corrective phase...":

```bash
colony plan insert --name @.colony/inbox/name.txt --description @.colony/inbox/description.txt \
  --task "<task>" --task "<task>" --criteria "<criterion>" \
  && colony card plan
```

The phase goes in right after the current one; later phases are renumbered by
the program and their records follow them. To place it elsewhere add
`--after <N>`.

If he stated a hard constraint, save it as a never-do-this steering note so
every helper obeys it: `colony note add redirect @.colony/inbox/note.txt --source owner`

If `ok` is false, say what went wrong in one plain sentence using the `error`
text, and end.

### Step 5: Confirm Outcome

Display, using the `id` from the result:

```text
➕ Inserted corrective phase
  New phase: <inserted_phase_id> — <phase_name>
  Inserted after phase: <after_phase>
  Goal: <what it accomplishes>
```

If a constraint was saved, also display:

```text
  🚫 Never-do note saved: <constraint>
```

Then print the plan card the program drew, unchanged. It shows the new phase
in place with its tasks, and its Next Up names
`/aether-build <inserted_phase_id>`. Add nothing after it.

### Rules

- Finished phases are never renumbered into something else or marked undone.
- An inserted phase starts as pending; it is "checked" only when the program
  measures a passing check, like any other.
- Do not start building it yourself. He runs the build.
