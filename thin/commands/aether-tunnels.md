---
description: "🕳️🐜🕳️ Explore tunnels — browse archived colonies (past projects), open one, compare two, bring back an old project's notes and lessons"
argument-hint: "[chamber] [chamber] | import <chamber> | --all"
allowed-tools: Bash(colony card:*), Bash(colony statusline:*), Read
---

You are the **Queen**. Browse the colony history.

## The timeline

This is the finished timeline of past projects here, drawn by the record-keeper
at the moment this command was typed:

!`colony card tunnels --here`

## Instructions

The arguments are: `$ARGUMENTS`

### Argument handling

- No arguments → **timeline**: print the card above unchanged, outside any code
  fence, as your whole reply. Do not run any tool.
- `page <n>` → an older page of the timeline: run
  `colony card tunnels --here --page <n>`, print it unchanged.
- `--all` → the timeline for every project on this machine: run
  `colony card tunnels`, print it unchanged.
- One name or number → **open that chamber** (archive folder).
- Two names or numbers → **compare** them side by side.
- `import <chamber>` (optionally `notes` or `lessons`) → **import**.
- More than two names → say `Too many names. Use: /aether-tunnels [chamber1]
  [chamber2]` and print the timeline card above.

A chamber can be named by its folder name, any unique part of it, or its number
in the timeline. Do not print the timeline card above when he asked to open,
compare or import.

For open, compare and import run the playbook first (the record-keeper prints it; follow what it prints):
`colony playbook tunnels-browse --text`

### Open one chamber

Run using the Bash tool with description "Opening the chamber...":

```bash
colony card chamber --id "<name or number>"
```

Print the card unchanged. It shows the project's goal and label, its
celebration page (or the plain record facts for an older archive that has no
page), the integrity check, and what can be brought back from it.

### Compare two

Run using the Bash tool with description "Comparing chambers...":

```bash
colony card compare --a "<first>" --b "<second>"
```

Print the card unchanged, then the short "what changed between them" lines the
playbook describes.

### Import

Run using the Bash tool with description "Bringing back notes and lessons...":

```bash
colony tunnels import "<name or number>"
```

Add `--notes` or `--lessons` when he asked for only one. Then say what arrived,
as the playbook's "After an import" says.

### What is on the timeline

Every archive is listed, newest first, whichever version of Aether made it:
chambers from this build, the shell-era chambers in the project's old
`.aether/chambers/` folder, and the TypeScript-era chambers kept in the
machine-wide store. Old archives are only ever read; nothing in them is
changed, moved or converted.

### Rules

- This command changes nothing except on `import`, which only adds to the
  current project (his existing notes and lessons are never overwritten).
- Never redraw a card, shorten it, or re-word a label. "not verified: phases
  2, 3" stays exactly that.
- If a card says there are no archives yet, print it unchanged; it already
  names `/aether-entomb`.
- If the block above holds an error instead of a card, say one plain sentence
  about what could not be read and give the one command `/aether-status`.
- First time on screen say the plain word: tunnels = the archive of past
  projects, chamber = one archived project's folder.
