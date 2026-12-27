---
description: "🌾🐜 Forage — four research helpers look at a topic from four angles (stack, architecture, features, pitfalls) and save what they find for your plan"
argument-hint: "\"<topic>\" | go | cancel"
allowed-tools: Read, Write, Glob, Grep, Agent, Task
---

You are the **Queen**. Forage is the research you do *before* planning: four 🔍🐜 Scouts, each looking at one angle of the same topic at the same moment. They only read and report; nothing in the project changes. What they find is saved, and the next `/aether-plan` hands it to the planner.

The input is: `$ARGUMENTS`

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool, then run the command with the `@path` exactly as shown.

## Instructions

### Step 1: Show what it will take, then wait

Unless the input is exactly `go`, treat it as the topic (with none given, use the project's goal from `colony plan show --text`; with no goal either, say "Forage needs a topic: /aether-forage \"what to look into\"" and end). Print this as message text and **end the turn on its `Reply:` line** (a question box would hide the plan he is approving):

```
🌾 Forage: {topic}
   Four Scouts go out together, one angle each:
   🧰 stack — what it is built with, and what it should use
   🏛️ architecture — how pieces like this are usually put together
   ✨ features — what people expect it to do
   ⚠️ pitfalls — what usually goes wrong
   About four helpers and a few minutes; they only read, nothing is changed.
Reply: go · cancel
```

`cancel` → say `Forage cancelled — nothing was sent.` and end. Remember the topic from this message when he replies `go` (it is in this chat); if the chat was cleared, ask for the topic again.

### Step 2: Send the four Scouts in ONE message

For each angle write its question to `.colony/inbox/task.txt` ("{angle}: {topic} — what must a plan for this get right?"), run `colony spawn open --caste scout --task @.colony/inbox/task.txt` and keep the `name`. Print `──── 🌾🐜 Spawning 4 Scouts in parallel — forage: {topic} ────`, then send all four in a SINGLE message (Agent tool, `subagent_type: "aether-scout"`, `run_in_background: true`, `description: "🔍 Scout {name}: forage {angle}"`). Each brief: its name and angle, the topic, the project's goal and steering notes from `colony brief --caste scout --text`, and: "Return 3 to 6 findings, each one line with where you saw it (a file in this project, or a web page). If you could not open web pages, say so in your first line and give only what you can verify from this project's own files. End with the open gaps."

### Step 3: Save what came back

As each Scout hands back: `colony spawn close "{name}" --ok --tools {n} --summary @.colony/inbox/summary.txt` (or `--fail --reason @.colony/inbox/reason.txt`), print its result `line`. Then write each angle's findings to `.colony/reports/forage/{angle}.md` with the Write tool (create the folder by writing the file), the topic and the date on the first line. Print:

```
🌾 Forage done: {topic}
   🧰 stack {n} · 🏛️ architecture {n} · ✨ features {n} · ⚠️ pitfalls {n} findings
   {one line: web pages opened, or "no web access — from this project's own files only"}
   📄 Saved in .colony/reports/forage/ — /aether-plan will use it
```

Never invent a finding a Scout did not return. Then run `colony card next` and print it unchanged as the last thing on screen.
