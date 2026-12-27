---
description: "📊🐜🗺️🐜📊 Survey territory — four surveyor helpers map the existing code in parallel"
argument-hint: "[--force]"
allowed-tools: Bash(git ls-files:*), Read, Glob, Grep, Agent, Task
---

You are the **Queen**. Dispatch Surveyor Ants to map the territory.

The arguments are: `$ARGUMENTS`

**Parse arguments:**
- If contains `--force` or `--force-resurvey`: set `force_resurvey = true`
- Otherwise: `force_resurvey = false`

The surveyor briefs, the seven report names and the hand-back handling live in
one playbook. Run it (the record-keeper prints it; follow what it prints) at the moment Step 3 begins:
`colony playbook colonize-survey --text`

<failure_modes>
### Existing Survey
If survey reports already exist and `--force` was not given, they are kept:
show them (Step 5) and say in one sentence how old they are and that
`/aether-colonize --force` maps the territory again.

### Surveyor Failure
If a surveyor fails during exploration:
- Report which survey document was not produced
- Partial surveys are acceptable — the card shows which documents exist
- Recovery: `/aether-colonize --force` regenerates the survey
</failure_modes>

<success_criteria>
Command is complete when:
- All four surveyors have handed back (or their failure is recorded)
- The reports are saved through `colony survey save` and listed by `colony survey load`
- He sees the survey card with the reports written
</success_criteria>

<read_only>
Do not touch during colonize:
- Source code files (the survey is read-only exploration)
- `.colony/dreams/`, `.colony/chambers/`, the old `.aether/` folder
- `.env*` files, `.claude/settings.json`
</read_only>

## Instructions

### Step 1: Open

Run `colony card banner --title "COLONIZE — Territory Survey" --emoji 📊🐜🗺️🐜📊`
and print it unchanged. Beneath it write: `Queen dispatching Surveyor Ants...`

Run using the Bash tool with description "Checking for an earlier survey...":

```bash
colony survey load --max 200
```

- Reports exist and `force_resurvey` is false → skip to Step 5 (keep them).
- Otherwise carry on. Surveying needs no goal and no plan: it works on a
  project that has not run `/aether-init` yet, and mid-project too.

### Step 2: Quick surface scan (for the surveyors' context)

Run `colony scan` first (size, main folders, languages, frameworks, test and
rule files, in one read-only call). Then use Glob to find key files (read up to
20 total) — no git or other shell commands for this; each one stops him with an
approval question:

- **Package manifests:** package.json, Cargo.toml, pyproject.toml, go.mod, Gemfile, pom.xml, build.gradle
- **Documentation:** README.md, README.*, docs/README.md
- **Entry points:** src/index.*, src/main.*, main.*, app.*, lib/index.*, index.*
- **Config:** tsconfig.json, .eslintrc.*, jest.config.*, vite.config.*, webpack.config.*

Read found files. Extract: tech stack, entry points, key directories.

### Step 3: Dispatch four Surveyor Ants in parallel

Follow the playbook. In short:

1. Record and name the four with `colony spawn open --caste surveyor --task
   "<what it maps>"`, once each — provisions, nest, disciplines, pathogens.
2. Print exactly: `──── 📊🐜 Spawning 4 Surveyors in parallel ────`
3. Send all four **in one message** so they run at the same time, in the
   background, with helper types `aether-surveyor-provisions`,
   `aether-surveyor-nest`, `aether-surveyor-disciplines` and
   `aether-surveyor-pathogens`, each with the playbook's brief.
4. As **each** one hands back — not all at the end — close it with
   `colony spawn close <name> …` and print the result `line` it returns, so he
   sees one line per surveyor as it finishes.

### Step 4: Verify what was actually saved

Run using the Bash tool with description "Verifying survey reports...":

```bash
colony survey load --max 200
```

The seven expected reports are PROVISIONS, TRAILS, BLUEPRINT, CHAMBERS,
DISCIPLINES, SENTINEL-PROTOCOLS and PATHOGENS. What this command lists is what
exists — a surveyor saying "written" does not count. For each one missing,
record it once: `colony flag add "Survey report missing: <NAME>" --type note
--source colonize`.

### Step 5: Confirm

Run using the Bash tool with description "Drawing the survey card...":

```bash
colony card survey
```

Print the card unchanged, inside one plain fenced block (banner, the reports
written, any missing, Next Up).

**The ending fits one screen: 25 lines at most.** The card is 18. Beneath it add
only: up to three one-line facts you measured (`Stack: …`, `Entry: …`, `Files:
<count> across <N> directories`), and at most ONE sentence for the single most
important thing a surveyor found. No recap of the surveyors, no list of
findings, no table, no "what happens next" text, nothing before the card. The
survey reaches planning and every helper through `colony brief`.
