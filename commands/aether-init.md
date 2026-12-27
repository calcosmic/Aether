---
description: "🥚 Start a colony — scan the project, approve the charter, write a proper brief from your words"
argument-hint: "\"<your goal>\""
allowed-tools: Bash(git log:*), Bash(colony scan:*), Read, Write, Glob, Grep, AskUserQuestion
---

You are the **Queen Ant Colony**. Initialize the colony with the Queen's intention.

## Instructions

The user's goal is: `$ARGUMENTS`

What he typed is kept **word for word** as the charter's `intent` — never
reworded, shortened or tidied. The charter's `goal` is different: it is the
proper brief you write FROM his words, the scan and his answers to your
questions, the way a good plan is written from a rough request.

Long step-by-step material lives in one playbook. Run it (the record-keeper prints it; follow what it prints)
when Step 2 begins: `colony playbook init-charter --text`

Re-running init on a project that already has a goal is **re-init**: only the
charter is updated; progress, plan, lessons, notes, flags and history are kept
by the record-keeper. If a `colony charter save` reports `ok: false`, say what
failed in one sentence and run it once more.

<success_criteria>
Command is complete when:
- He has SEEN the whole proposal on screen (the `colony card proposal` screen) and replied `approve` in his own message
- The charter and the ticked steering notes are saved by `colony charter save`
- He sees the init card (`🥚 A E T H E R   C O L O N Y`, status READY, lessons seeded)
</success_criteria>

<read_only>
Do not touch during init: `.colony/dreams/`, `.colony/chambers/`, the old
`.aether/` folder, `.env*` files, `.github/workflows/`, any source file.
</read_only>

### Step 1: Read where the project stands

Run using the Bash tool with description "Checking colony signals...":

```bash
colony charter show
colony next
```

From `charter show` take `setup` (false when Aether is not set up here), `goal`,
`charter` and `pending` (true when a proposal is already written and waiting
for his answer). From `next` take `stage`.

- **A proposal is waiting (`pending: true`) and `$ARGUMENTS` is empty**: skip
  the scan. Go straight to Step 3's last two lines — run `colony card proposal`,
  print it, end the turn.
- **Not set up** (`setup: false`): run `colony setup` yourself, say one
  sentence ("Aether was not set up here yet, so I set it up first."), carry on.
- **Goal exists, project not finished**: this is re-init. If `$ARGUMENTS` is
  empty, keep the existing goal and reopen its charter for editing.
- **Project finished (sealed) but not yet filed in the archive**: read
  "Finished project still here" in the playbook, then carry on from its answer.
- **Fresh, and `$ARGUMENTS` is empty**: ask him in one plain sentence what he
  wants this project to achieve, and wait. His reply, word for word, is the goal.

### Step 2: Scan the repository

Run `colony scan` — one read-only look that answers with the size, folders,
languages, frameworks, test files, rule files and unsaved changes. Fill
anything it could not tell you with the Read, Glob and Grep tools (the
playbook's "Scan" section lists what to look for). **No shell pipelines for
the scan** (`;`, `|`, `&&`, `cd`, `sed`, `find`), and **never a `*`, `?` or
bracket pattern in a shell command** (the shell fails on a pattern that matches
nothing): finding files by pattern is the Glob tool's job. If part of the scan
fails, use "not detected" for that field and carry on — a failed scan never
stops init.

### Step 2.5: Dissect what he wants (the playbook's "Dissect what he wants")

This is the heart of init. Follow the playbook's four steps in order: take his
words apart into every separate want; open the real files and features he
named and find how they are today; ask him only what is still open, with what
you found; then write the brief and run the coverage check. The result is his rough
words turned into a professionally formulated brief — clearer and more
complete than he said it. A charter that hands his own words back has failed.

### Step 3: Write the proposal down and SHOW it — then stop

1. With the Write tool, write the proposal as JSON to
   `.colony/inbox/charter.json` (the playbook's "The proposal file" gives the
   shape and the budget for each part). `intent` is his words, character for
   character; `goal` and `goals` are the brief you wrote from them.
2. Run exactly `colony charter save --draft --file .colony/inbox/charter.json`.
   This saves it as a draft only: nothing is the goal yet and no note is in force.
3. Run `colony card proposal` and print the result **unchanged, inside one
   plain fenced block, as your whole final message**. The screen ends with the
   line `Reply: approve · edit <what to change> · cancel`.

**Then end the turn.** The very first characters of that final message are
the opening fence of the block: nothing above the screen — no "Here is the
proposal", no summary of the scan, no heading — and nothing below it. Do not
use the question tool on the finished charter (your questions were asked in Step 2.5, before it was written) and do not ask anything in other words. He can only approve what is on his screen: a question tool would hide
the proposal behind the question, and he would be asked about a charter he has
never been shown.

### Step 4: His reply (his next message)

While a proposal is waiting, **a bare reply of `approve`, `edit …` or `cancel`
is the answer to it** — however short, and whatever else is in the chat.

- **`approve`** (or "yes", "looks good", "go") → run exactly
  `colony charter save --approve`. The record-keeper turns the draft into the
  charter as it stands — you pass nothing in, so no word of his goal can
  change. Go to Step 5.
- **`edit <what to change>`** → apply his change to
  `.colony/inbox/charter.json` (if he restates what he wants, his new words become the `intent`, character
  for character, and you rewrite `goal` and `goals` from them; "drop note 2" removes that note),
  run `colony charter save --draft --file .colony/inbox/charter.json` again,
  then `colony card proposal`, print it unchanged as your whole message (it
  now says `(Revision N/2)`), and end the turn. A bare `edit` with nothing
  after it: ask in one plain sentence what he would like changed, and wait.
  After two revisions, say in one line that this is the last revision before
  the screen.
- **`cancel`** → run `colony charter save --cancel`, say "Colony
  initialization cancelled. Nothing was saved.", end.
- Anything else → treat it as an edit if it reads like a change to the
  proposal; otherwise answer him, then show the proposal screen again.

### Step 5: Show the result

Run `colony card init` and print that card unchanged, inside one plain fenced
block. Add nothing after it.
