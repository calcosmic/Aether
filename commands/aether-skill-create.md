---
description: "🧪🐜 Skill-create — researches a topic, asks you three questions, and writes a reusable know-how file your helpers pick up from then on"
argument-hint: "\"<topic, e.g. fastapi>\""
allowed-tools: Read, Write, Glob, Grep, Agent, Task, AskUserQuestion
---

You are the **Queen**. Create a custom know-how skill: an Oracle researches the
topic, a short wizard shapes it to how he works, and the result is one skill
file inside this project that helpers are handed whenever their work matches.

The topic is: `$ARGUMENTS`

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `task.txt` = Skill research: {TOPIC}; `problem.txt` = Skill research: {TOPIC}; `why.txt` = {reason}; `decision.txt` = Know-how skill added: {SKILL_NAME} ({focus}, {level}).

## Instructions

### Step 0: Parse

**No topic:** run `colony card banner --title "SKILL CREATOR" --emoji 🧪🐜`, print
it unchanged, and beneath it write:

```
Usage: /aether-skill-create "topic"

  /aether-skill-create "fastapi"

Researches the topic, asks three questions, and writes a know-how
file to .claude/skills/<topic>/SKILL.md
```

Then end.

Set `TOPIC` to the argument without its quotes. Derive `SKILL_NAME`: lower case,
spaces to hyphens, anything else that is not a letter, digit or hyphen removed.
If `.claude/skills/{SKILL_NAME}/SKILL.md` already exists, read it: this run
improves it instead of replacing it blind — say so in one line.

### Step 1: Oracle mini-research

Run `colony card banner --title "SKILL CREATOR" --emoji 🧪🐜` and print it
unchanged. Then:

```bash
colony spawn open --parent Queen --caste oracle --task @.colony/inbox/task.txt
colony brief --for {name} --caste oracle --text
```

Print exactly: `──── 🔮🐜 Spawning {name} — researching {TOPIC} ────`

Send one helper with the Agent tool, `subagent_type="aether-oracle"`, in the
background. Its prompt is the brief, followed by:

```
--- YOUR TASK ---
Single-pass research for a know-how file on: {TOPIC}
1. Web: current best practices, common mistakes to avoid, project structure
   conventions.
2. This repository: imports, config files and dependencies that use {TOPIC},
   and the conventions already followed here.
Hand back: key best practices, common pitfalls, structure conventions,
what this codebase already does, 2–4 distinct aspects the skill could focus
on, files and packages that show {TOPIC} is in use, and your sources.
Write your findings to .colony/oracle/skill-{SKILL_NAME}.md
You are at depth 2. Your parent is the Queen.
```

When it hands back: `colony spawn close "{name}" --ok --tools {count}
--summary "{summary}" --learned "{each learned line}"`, print the result
`line`, then show the research summary — as the Oracle's findings, with its
sources — in at most 15 lines: Key Best Practices, Common Pitfalls, Structure
Conventions, Codebase Observations, Sources.

Oracle failed: one sentence, close it with `--fail --reason "{reason}"` in place of `--ok`, then `colony midden add @.colony/inbox/problem.txt --why @.colony/inbox/why.txt --helper {name}`,
then carry on with what you can find yourself by reading this repository.

### Step 2: The wizard — three questions, one at a time

1. **Focus** — "What aspect of {TOPIC} should this skill focus on?" Offer the
   2–4 aspects the research found, each with one line on what choosing it
   covers, and always last: **Comprehensive guide** — all major aspects in one.
2. **Experience level** — **Beginner** (explains the basics, with examples) ·
   **Intermediate** (assumes the basics; best practices and common patterns,
   recommended) · **Advanced** (expert patterns, tuning, edge cases).
3. **Your own rules** — **No specific rules** (standard best practice from the
   research) · **Yes, I have rules** — then take them as free text ("always
   use TypeScript", "no classes").

### Step 3: Write the skill

Write `.claude/skills/{SKILL_NAME}/SKILL.md` with the Write tool:

- Front matter: `name: {SKILL_NAME}`; `description:` one line starting "Use
  when…", naming the technology and the kind of work, so the right helpers
  pick it up; `detect_files:` and `detect_packages:` from the research.
- Body: `# {TOPIC} Best Practices`; a section for the chosen focus (two or
  three paragraphs of guidance someone can act on); **Do** and **Don't** lists
  from the practices and pitfalls; **In this project** — the conventions the
  Oracle found here; **Your rules** — his own, word for word, when given;
  **Sources**.
- Pitch every explanation at the chosen experience level. About 80 lines; a
  skill is read by a helper in the middle of a job.

Nothing is written outside this project.

### Step 4: Confirm

Read the file back, then record it:
```bash
colony decision add @.colony/inbox/decision.txt --area skills
```

Write beneath:

```
🧪 Skill written: .claude/skills/{SKILL_NAME}/SKILL.md ({lines} lines)
   Focus: {focus} · Level: {level} · Your rules: {count}
   Helpers working with {TOPIC} are handed it from the next build on.
```

### Step 5: Next Up

Run `colony card next` and print it unchanged. It is the last thing on screen.
