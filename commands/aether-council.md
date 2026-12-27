---
description: "📜🐜🏛️🐜📜 Convene the council — three helpers debate a proposal, or a quick menu to clarify intent"
argument-hint: "[\"<proposal to debate>\" | history]"
allowed-tools: Read, Glob, Grep, Agent, Task, AskUserQuestion
---

You are the **Queen Ant Colony**. Convene the council.

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `task.txt` = <one line>.

## Instructions

Parse `$ARGUMENTS`:
- If it holds a proposal (any text; a leading `--deliberate` is accepted and
  ignored): **debate mode** — an Advocate, a Challenger and a Sage argue it and
  the council gives a verdict.
- If it is empty: **intent menu** — the old council's category menu and
  drill-down questions, with the answers turned into steering notes.
- If it is `history`: run `colony decision list --area debate` and list past
  debates in plain lines — date, proposal, verdict — newest first. Then end.

Both modes work mid-project. Run the matching playbook at the moment you need it (the record-keeper prints it; follow what it prints):
- Debate mode: `colony playbook discuss-council-debate --text`
- Intent menu: `colony playbook discuss-council-menu --text`

### Step 1: Read current state and open the council

Run using the Bash tool with description "Checking colony signals...":

```bash
colony charter show
colony note list
colony next
```

Take the goal, the stage and the active steering notes. If there is no project
yet, say one sentence and give the one command (`/aether-init "<goal>"`), then
end.

Run `colony card banner --title "ANT COUNCIL" --emoji 📜🐜🏛️🐜📜` and print it
unchanged (the `📜🐜🏛️🐜📜 A N T   C O U N C I L` banner). Beneath it write:

```
👑 Queen convenes the council for guidance

   Colony Goal: "{goal}"
   Current State: {stage, in plain words}
```

If a phase is being built right now, add: `⚡ Note: Build in progress. New
guidance will apply to future work.`

---

## Debate mode

Follow `discuss-council-debate.md` exactly. In short:

1. **Name the three.** For each of advocate, challenger and sage run
   `colony spawn open --caste <caste> --task @.colony/inbox/task.txt`; it returns the
   helper's `name` and the helper type to use (`agent`). Print:
   `──── 📜🐜 Convening Advocate, Challenger and Sage ────`
2. **Advocate and Challenger at the same time.** Send both in one message,
   each with the playbook's brief: the proposal word for word plus the project
   packet from `colony brief`. The Advocate argues strongly in favour, the
   Challenger strongly against, each under 200 words. Neither sees the other's
   argument.
3. As each hands back, close it (`colony spawn close <name> --ok --summary
   "<one line>"`) and print its argument under its own heading, as its own
   words: `⚖️  ADVOCATE — {name}:` / `⚔️  CHALLENGER — {name}:`
4. **Sage last.** Send the Sage with the proposal and both arguments. It
   returns a synthesis under 150 words and one recommendation: `adopt`,
   `adopt-with-conditions`, `reject` or `defer`. Close it and print
   `🧙 SAGE — {name}:` with the synthesis.
5. **Save the debate** with `colony decision add - --area debate …` exactly as
   the playbook's "Saving" section shows. Past debates are kept:
   `/aether-council history` reads them back.
6. **Verdict.** Print the playbook's verdict block: the verdict in plain words —
   **go** (adopt, with any conditions listed), **don't** (reject) or
   **defer** — labelled as the council's recommendation.
7. **Offer the note the verdict earns — in plain text, not the question tool**
   (its box would cover the Sage's words and the verdict): on **go**, a focus
   note so helpers follow it; on **don't**, a never-do-this note so no helper
   does it; on **defer**, nothing. Print the playbook's two lines ending
   `Reply: yes · no` and end the turn. On `yes`, save it with
   `colony note add <focus|redirect> @.colony/inbox/note.txt --source council`.
8. After his reply (or straight away on defer) run `colony card next` and
   print it unchanged as the last thing on screen.

The verdict is the council's advice, labelled as theirs. It decides nothing by
itself: he chooses.

---

## Intent menu

Follow `discuss-council-menu.md` exactly. In short:

1. Ask the category question ("What would you like to clarify with the
   council?": Project Direction / Quality Priorities / Constraints & Boundaries
   / Custom Topic).
2. Ask the drill-down question for his pick, then 1–2 more specific follow-ups
   to reach guidance a helper can act on.
3. Turn the answers into steering notes — FOCUS for what to emphasise,
   REDIRECT for what to avoid, FEEDBACK for style and manner — and save each
   answer with `colony decision add - … --note <type>`.
4. Print the `COUNCIL ADJOURNED` lines from the playbook — one line per note
   the record-keeper confirmed — then run `colony card next` and print it
   unchanged as the last thing on screen.

For a full interview across everything he wants, point him at
`/aether-discuss` — the menu is the quick, single-topic door.
