# Colonize playbook — sending the four surveyors

Read by `/aether-colonize` at Step 3. Adapted from the shell-era `colonize.md`.

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `summary.txt` = {focus}: {report names saved}; `learned.txt` = {each learned line}; `reason.txt` = {what happened, in a few words}; `problem.txt` = Surveyor {name} ({focus}) did not produce its reports; `why.txt` = {what happened}.

## The four surveyors and their reports

| Focus | Helper type | Reports it saves | What they cover |
|---|---|---|---|
| provisions | `aether-surveyor-provisions` | `PROVISIONS`, `TRAILS` | 📦 Tech stack & dependencies · 🛤️ External integrations |
| nest | `aether-surveyor-nest` | `BLUEPRINT`, `CHAMBERS` | 📐 Architecture patterns · 🏠 Directory structure |
| disciplines | `aether-surveyor-disciplines` | `DISCIPLINES`, `SENTINEL-PROTOCOLS` | 📜 Coding conventions · 🛡️ Testing patterns |
| pathogens | `aether-surveyor-pathogens` | `PATHOGENS` | ⚠️ Tech debt, bugs, security concerns, fragile areas |

Seven reports in all.

## Naming and recording the dispatches

Run once per surveyor (Bash description: "Naming surveyors..."):

```bash
colony spawn open --caste surveyor --task "Mapping provisions and trails"
colony spawn open --caste surveyor --task "Mapping nest structure"
colony spawn open --caste surveyor --task "Mapping disciplines and sentinels"
colony spawn open --caste surveyor --task "Identifying pathogens"
```

Each answer gives the surveyor's `name` and `label` (for example `📊🐜 Atlas-17`).
Use exactly the names returned; never make one up. The Queen may have four
helpers out at once, so all four are granted on a normal run. If one comes back
`granted: false`, send the ones that were granted first and that one when a
place frees up.

Then print: `──── 📊🐜 Spawning 4 Surveyors in parallel ────`

## Brief for each surveyor

Send all four in one message, in the background, each with
`subagent_type="aether-surveyor-{focus}"`. If a type is not installed ("Agent
type not found"), send a general-purpose helper with the same brief — the brief
carries the role.

```
You are Surveyor Ant {name}. Explore this codebase and write your survey documents.

Focus: {provisions|nest|disciplines|pathogens}
Your reports: {REPORT NAMES for this focus, from the table}
You are at depth 2. Your parent is the Queen.

The surface scan found:
- Language: {language}
- Framework: {framework}
- Key directories: {dirs}

This is read-only exploration: do not change any source file.

Explore with the Read, Grep and Glob tools only (you have no shell).

With the Write tool, write each whole report (Markdown, following your agent
template) to .colony/inbox/{REPORT_NAME}.md and write no other file. The Queen
files each report with the record-keeper when you hand back.


Every finding names the file it came from. Write what you found, not what you
expect a project like this to have; where you could not tell, say so.

Return only confirmation when complete — do not include document contents:
- Report name(s) written to .colony/inbox/
- Brief status (one line)
- Learned: up to two things about this project that every later helper should know
```

## As each surveyor hands back

Do this for each one the moment it returns; do not wait for the others.

Worked: first file each report it wrote, one plain call per report (Bash
description: "Filing {REPORT_NAME}..."):

```bash
colony survey save {REPORT_NAME} --file .colony/inbox/{REPORT_NAME}.md
```

Only a report the record-keeper confirmed (it answers with the name and size)
counts as saved. Then (Bash description: "Recording surveyor hand-back..."):

```bash
colony spawn close {name} --ok --summary @.colony/inbox/summary.txt --learned @.colony/inbox/learned.txt
```

Add `--tools N` only when the helper's result reports its tool count. Print the
`line` the command returns, unchanged — it reads like
`📊 Atlas-17: nest: BLUEPRINT, CHAMBERS (23 tools) ✓`.

Failed, or handed back without saving:

```bash
colony spawn close {name} --fail --reason @.colony/inbox/reason.txt
colony midden add @.colony/inbox/problem.txt --why @.colony/inbox/why.txt --helper {name} --category survey
```

Print the returned `line`, say nothing more, and carry on with the others. A
partial survey is acceptable. Do not write a missing report yourself from
memory — a report comes from a surveyor that read the code, or it is listed as
missing.

## After all four

Back in the command file: Step 4 checks what `colony survey load` actually
lists, and Step 5 draws the card. The reports the card shows:

```
  📦 PROVISIONS         — Tech stack & dependencies
  🛤️  TRAILS             — External integrations
  📐 BLUEPRINT          — Architecture patterns
  🏠 CHAMBERS           — Directory structure
  📜 DISCIPLINES        — Coding conventions
  🛡️  SENTINEL-PROTOCOLS — Testing patterns
  ⚠️  PATHOGENS          — Tech debt & concerns
```

That list is the program's to draw; it is shown here only so you recognise a
right card.
