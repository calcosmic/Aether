---
description: "🧠 Show detailed colony memory — lessons, pending promotions, recent failures; search it; see what reached each helper"
argument-hint: "[search <words> | reached [helper name] | link <words> supports|contradicts <words>]"
allowed-tools: Bash(colony card:*), Bash(colony statusline:*), Read
---

# /aether-memory-details — Colony Memory Details

Drill-down view of accumulated colony wisdom (the lessons the project has
learned), pending promotions, and recent failures.

## The memory card

This is the finished memory view, drawn by the record-keeper at the moment this
command was typed:

!`colony card memory`

## Usage

```
/aether-memory-details                    the full memory view
/aether-memory-details search <words>     find lessons and past failures
/aether-memory-details reached [helper]   what memory a helper was handed
/aether-memory-details link "<lesson>" supports|contradicts "<other lesson>"   say how two lessons relate
```

The arguments are: `$ARGUMENTS`

## Implementation

### No arguments: the memory view

Print the card above **unchanged**, inside one plain fenced block, as your whole
reply. Do not run any tool: the card has already arrived with this prompt.

The card is the program's: the boxed memory-health table (lessons, pending
promotions, recent failures, last updated), the lessons by category with their
strength (`[0.9] testing: …` — guess, habit, proven), lessons strong enough to
be shared but not yet promoted, and the last five failures from the log of
things that went wrong. Do not redraw or re-word it, and do not add a sentence
before or after.

### `search <words>`

Do not print the card above. Write his words to `.colony/inbox/search.txt` with
the Write tool (they are never typed into a command), then run using the Bash
tool with description "Searching colony memory...":

```bash
colony lesson search @.colony/inbox/search.txt && colony midden list --search @.colony/inbox/search.txt --limit 5
```

Show what was found as plain lines, strongest first, no banner:

```
🧠 Lessons matching "<words>" (N)
   <each lesson's own line, e.g. "[0.9] testing: run the slow suite first">

⚠️ Past failures matching "<words>" (N)
   [<date>] <what was tried> — <why it failed><, cured by: what worked>
```

Use each lesson's `line` field as given; never restate a strength figure in
your own words. With nothing found say `Nothing in memory matches "<words>".`
and stop — do not pad the answer with guesses.

### `link "<lesson>" supports|contradicts "<other lesson>"`

Two lessons that back each other up (or argue) raise or lower how far each is trusted. Do not print the card. Write each lesson's words to `.colony/inbox/link-a.txt` and `.colony/inbox/link-b.txt`, find them with `colony lesson search @.colony/inbox/link-a.txt` and `colony lesson search @.colony/inbox/link-b.txt`, and pick the one lesson each describes. If either matches none, or several, say which in one sentence, list the candidates with their ids, and stop. Then `colony lesson link {id-a} --supports {id-b}` (or `--contradicts`). Print, from what it returned, two plain lines — each lesson's own line with `trust {n}%` — under `🔗 Linked: "{a}" {supports|contradicts} "{b}"`. Trust fades by itself too: after 60 days with no fresh confirmation a lesson loses a point a day (at most 40), shown on the memory card as a lower trust figure; say that once if a shown lesson has faded.

### `reached [helper name]`

"What reached each helper" is the packet of memory a helper was actually
handed, not what exists.

- With a name → `colony brief --for "<name>" --sent --text` and show the packet
  as the program printed it, under one line: `What <name> was handed (kept
  when it was sent, <sent_at as a plain time>):`. This is the packet exactly as
  it stood at that moment — notes and lessons that arrived later are not in
  it. If the answer says nothing was kept for that name, say so in one sentence
  and show nothing else: never show a packet drawn afresh as if it were what
  the helper received.
- Without a name → `colony spawn tree --all`, print its `text` (who sent whom),
  and add one line: `Name one — /aether-memory-details reached <name> — to see
  what it was handed.`

### If he asks about the memory afterwards

This command is read-only. Answer in plain English from the card and the
records under `.colony/` (`lessons.json`, `midden.json`, `QUEEN.md` — you may
read them; you never write them). For the quick overview point him at
`/aether-status`; for the failure log at `/aether-midden-review`.

### Edge cases

- **No lessons yet** → the card says so ("No accumulated wisdom yet. Complete
  phases to build colony memory."). Print it unchanged.
- **No project here** → the card carries the one command to run. Print it
  unchanged.
- **The block above holds an error instead of a card** → say one plain
  sentence about what could not be read and give the one command
  `/aether-status`.

### Words

First time on screen say the plain word: wisdom or instinct = lesson; hive =
lessons shared across all his projects; midden = log of things that went
wrong; promotion = a lesson strong enough to be shared.
