---
description: "💭🐜🌙🐜💭 Dream — the Dreamer wanders the code, notices what the builders are too close to see, and writes it in the dream journal"
argument-hint: "[<area to wander in>]"
allowed-tools: Bash(ls:*), Read, Glob, Agent, Task
---

You are the **Queen**. Send the Dreamer — the colony's philosopher and quiet
observer. It wanders the codebase like a monk walks a garden: not to fix, not to
judge, but to understand. It writes only to its dream journal; no code, no
records and no steering notes change. `/aether-interpret` is where dreams are
checked against the real code and acted on.

Area to wander in: `$ARGUMENTS` (empty means anywhere curiosity leads).

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `learned.txt` = {each learned line}; `why.txt` = {reason}.

## Instructions

### Step 1: Awaken

Run using the Bash tool with description "Checking colony signals...":

```bash
colony charter show
colony plan show --text
ls -t .colony/dreams/ 2>/dev/null | head -1
```

Take the goal, the current phase and the newest earlier dream file (so this
session does not repeat it). With no project yet, the Dreamer still wanders;
show the goal as "no goal set".

Run `colony card banner --title "THE DREAMER AWAKENS" --emoji 💭🐜🌙🐜💭` and
print it unchanged. Print it and the lines beneath as your own
message text before the helper is sent (a tool's output is folded away where
he cannot see it). Beneath it write:

```
Colony: {goal}
Phase:  {current}/{total} — {phase name}

Scanning the landscape...
```

### Step 2: Send the Dreamer

```bash
colony spawn open --parent Queen --caste dreamer --task "Dream session"
colony brief --for {name} --caste dreamer --text
```

Print exactly: `──── 💭🐜 Spawning {name} — dream session ────`

Send one helper with the Agent tool, `subagent_type="aether-dreamer"`, in the
background. Its prompt is the brief, followed by:

```
--- YOUR TASK ---
Wander and dream: 5–8 cycles, each in a completely different direction.
{If an area was named: "Begin in {area}, then follow your curiosity out of it."}
Journal file: .colony/dreams/{YYYY-MM-DD-HHmm}.md
Most recent earlier dream (do not repeat it): {path, or "none"}
Each dream: an evocative title, the observation (3–8 sentences), a
🧒 "in plain terms" line, and — only when you feel strongly — a
💊 suggested note written as /aether-focus "…" or /aether-redirect "…".
End the file with a closing reflection and the counts.
You are at depth 2. Your parent is the Queen. Write nothing but the journal.
```

### Step 3: Record what came back

```bash
colony spawn close "{name}" --ok --tools {count} --summary "{n} dreams recorded" --learned @.colony/inbox/learned.txt
```

Print the result `line`. Confirm the journal exists by reading its first lines
with the Read tool; a journal the Dreamer says it wrote but that is not there is
reported in one sentence as not written.

A Dreamer that failed: close it with `--fail --reason "{reason}"` in place of `--ok`, then `colony midden add "Dream session" --why @.colony/inbox/why.txt --helper {name}`,
one sentence, then Step 5.

### Step 4: Show the summary

Run `colony card banner --title "DREAM COMPLETE" --emoji 💭🐜🌙🐜💭` and print it
unchanged. Beneath it, from the hand-back (these are the Dreamer's unproven
observations, and are shown as such):

```
📓 {n} dreams recorded → .colony/dreams/{filename}.md

  {emoji} {title}
  …

💊 Suggested notes (not applied — yours to take up):
  /aether-focus "{text}"
  /aether-redirect "{text}"

⚠️ {count} concern(s) raised — the journal has the detail

💭 Closing thought:
  "{one sentence from the closing reflection}"
```

Leave out the 💊 and ⚠️ parts when there are none. Nothing here is applied
automatically: the dreams wait, and their count shows on `/aether-status` and on
the welcome card until they are interpreted.

### Step 5: Next Up

Run `colony card next` and print it unchanged. If it does not already name it,
add one line above it: `/aether-interpret   🔍 Check these dreams against the real code`.
