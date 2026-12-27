---
description: "⚙️ This project's own settings — its name, and how finely its plan is split into phases"
argument-hint: "[name \"<new name>\" | detail few|normal|many]"
allowed-tools: Bash(colony card:*), Write
---

You are the **Queen**. Show or change the two settings a project has of its own: its **name** (what screens call it) and its **plan detail** (how finely `/aether-plan` splits the work: `few` = fewer, bigger phases · `normal` · `many` = small phases, each quick to check).

**Words go in files, never typed into a command.** When he gives a new name, first write it to `.colony/inbox/name.txt` with the Write tool, then run the command with the `@path` exactly as shown.

The input is: `$ARGUMENTS`

## Show (nothing typed)

Run `colony project show`, then print exactly this, filled from what it returned:

```
⚙️ Settings for this project
   Name:         {name}
   Plan detail:  {plan_detail} — {few: fewer, bigger phases | normal: the usual split | many: small phases, quick to check}

Change one:  /aether-settings name "<new name>"
             /aether-settings detail few|normal|many
```

## Change

- `name "<new name>"` → write the name to `.colony/inbox/name.txt`, then `colony project set --name @.colony/inbox/name.txt`.
- `detail <word>` → `colony project set --plan-detail {word}` (the word is one of the three, nothing else).
- A change to the plan detail does not redraw a plan that already exists. Say so once: `A plan already drawn stays as it is; the next /aether-plan uses this.` — only when a plan exists (`colony plan show` lists phases).

Print one line from what `project set` returned: `⚙️ Changed: name is now "{name}"` or `⚙️ Changed: plan detail is now {word}`. When it answers `ok: false`, print its `reason` as one sentence and change nothing. When `changed` is empty, say `Already set that way.`

Then run `colony card next` and print it unchanged. This command never changes the plan, a phase, or any other record.
