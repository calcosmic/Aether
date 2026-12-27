---
description: "📥 Import pheromone signals — bring steering notes in from another project's export file or from an archived project"
argument-hint: "<path to notes file | chamber name>"
allowed-tools: Read
---

You are the **Queen**. Import pheromone signals (steering notes) from another
colony's export.

## Instructions

The arguments are: `$ARGUMENTS`

### Step 1: Validate

Parse `$ARGUMENTS`:
- First argument: the **name of another project** that has run
  `/aether-export-signals` (the name that command printed), **or** a notes
  file inside this project, **or** the name (or timeline number) of an
  archived project's chamber. Required. Pass it to the program as typed; the
  program works out which of the three it is.

If no arguments are provided, show usage and end:

```
Usage: /aether-import-signals <project name | notes file | chamber>

  <project name>  Another project that has run /aether-export-signals
  <notes file>    A notes file inside this project
  <chamber>       An archived project, by name or timeline number

Examples:
  /aether-import-signals sample-app
  /aether-import-signals 2026-12-25-dashboard
```

Do not check for the file yourself and do not ask about anything: run the
import and report what the program answers.

### Step 2: Import

Run using the Bash tool with description "Importing steering notes...":

```bash
colony note import @.colony/inbox/import.txt && colony note list
```

First write the argument, exactly as typed, to `.colony/inbox/import.txt` with
the Write tool: his words are never typed into a command.

Parse the first result:
- `ok: true` → take `count` and the source.
- `ok: false` → say what went wrong in one plain sentence using the `reason`
  text. When it lists `exported_projects`, add one line naming them (`Projects
  that have exported notes: …`), or, when the list is empty, `No project has
  exported its notes yet — run /aether-export-signals in the other project
  first.` Then end.

If no project is set up here yet the program sets one up first by itself and
imports into it.

### Step 3: Confirm

Output 4–5 lines, no banners:

```
📥 Steering notes imported
  From folder: <source_path>        (first line after the heading, whenever the answer has one)
  Source: <from>
  Notes imported: <count>   (<already_here> were already here)
  Active signals now: <focus> FOCUS, <redirect> REDIRECT, <feedback> FEEDBACK
Note: where a note was already here, this project's own copy was kept.
```

With `count: 0` say so plainly: nothing new arrived, either because the source
had no notes or every one was already here. Do not add a Next Up block or a
question.

### Import behaviour

- Additive: his current notes are never overwritten or removed.
- Each imported note is tagged with where it came from, so
  `/aether-pheromones` shows its origin.
- On a clash the current project wins.
- Imported notes arrive at the strength they were exported with and fade like
  any other. A note that was pinned in the other project arrives **unpinned**
  (`pinned_in_source` says how many): say so in one line and that
  `/aether-pheromones pin <id>` pins one here. Only when he typed
  `--keep-pins` himself, pass that flag on and the pins are kept.
- The name must be the other project's name exactly as its export printed it.
  If the answer carries `matches` (two projects exported under one name), list
  each name with its folder and ask him to type the command again with the
  folder of the one he means. Never pick one for him.
- Because it only adds, do it without asking. If he wants one back out,
  `/aether-pheromones drop <id>` removes it.

### Related

`/aether-tunnels import <chamber>` brings both the steering notes **and** the
lessons of an archived project. This command brings notes only.

### Words

First time on screen say the plain word: pheromone or signal = steering note;
colony = project; chamber = an archived project's folder.
