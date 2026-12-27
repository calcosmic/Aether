# Init playbook — the charter proposal

Read by `/aether-init` at Step 2. Adapted from the shell-era `init.md`.

## Scan

`colony scan` answers most of these in one go (`file_count`, `complexity`,
`commit_count`, `top_dirs`, `file_endings`, `manifests`, `lock_files`,
`frameworks`, `scripts`, `test_files`, `rule_files`, `ci_files`,
`unsaved_changes`, `survey_reports`). Fill the rest with the Read, Glob and Grep
tools — never with shell pipelines, which make Claude Code stop and ask him to
approve code. Use the fallback when something cannot be found; never stop
because a scan step failed.

| Field | How to find it | Fallback |
|---|---|---|
| `tech_langs` | Manifests (package.json, go.mod, Cargo.toml, pyproject.toml, Gemfile, pom.xml, build.gradle) and the commonest source file endings | "not detected" |
| `tech_fwks` | Dependencies named in those manifests (React, Next, Express, Django, Rails…) | "none" |
| `tech_pkg` | Lock files and manifests present (npm, pnpm, yarn, cargo, pip, go modules…) | "not detected" |
| `file_count`, `complexity` | `colony scan` gives both (under 50 files = small, 50–500 = medium, over 500 = large) | "unknown" |
| `top_dirs` | Top-level folders, comma separated | "flat" |
| `commit_count` | `colony scan` gives it | "unknown" (not a git repo: say "not a git repository") |
| `survey_note` | `colony survey load` shows no reports on a medium or large repo → "No survey yet — `/aether-colonize` maps the existing code before planning" | omit the line |
| `governance_rules` | The rules the project already keeps: CONTRIBUTING.md, CLAUDE.md, lint/format configs, test setup, CI checks | none |
| `note_suggestions` | See "Suggested steering notes" below | none |

## Turn what he said into a professional brief

**The point of this stage:** he says what he wants roughly, out loud, as it
comes to him. Your job is to hand it back properly formulated — the way a
senior consultant would write up a client's rambling request: precise,
complete, specific, in plain confident language, better than he could have
written it himself and unmistakably what he meant. He should read it and think
"yes — that is exactly it, and clearer than I said it." Handing his own words
back, or a vague one-line summary of them, is failure.

How it reads:

- specific, never generic: real names of the things involved, real numbers
  where he gave any, the actual cause of a complaint;
- complete: every separate thing he asked for is there;
- active and plain: short sentences, no filler, no jargon he did not use, none
  of his spoken hesitations ("like", "and stuff", "things like this");
- shaped for work: an outcome, what will be visibly true when it is done, what
  is wrong today and why, what is not part of it, the limits.

The four steps below are how you get there. Questions (step 3) are the
exception, not the ritual: ask only where a real fork would change the work;
many goals need none.


He speaks his goal roughly, often dictated, several wants in one breath. The
charter is only as good as your reading of it. Work through these four steps in
order; none is optional except where it says so.

**1. Take his words apart.** List every separate thing in what he said, one per
line, each tied to the words it came from. Sort each into:

- *outcome* — something he wants to be true ("more human in how it discusses things");
- *complaint* — what is wrong today ("gives me text in clumps");
- *limit* — something that must or must not happen;
- *named thing* — a file, feature, person, product or service he mentioned;
- *unclear* — a phrase that could mean two different pieces of work.

Dictation garbles names: when a word matches nothing, look for what it sounds
like in the project before deciding it is unknown. Count the outcomes and
complaints: that number is `wants`.

**2. Look at the real thing.** For every named thing and every complaint, open
what it refers to with Read, Glob and Grep and find out how it actually is
today: the file that sets the behaviour he complains about, the feature he
wants extended, what is switched off. A complaint with its cause found
("replies come in blocks because the reply template asks for bullet lists") is
worth ten restated wishes. This is where the brief stops being his words back
at him. Spend real effort here; on a large project send one `aether-scout` per
named area rather than reading everything yourself.

**3. Ask what is still open.** Now, and only now, ask — in ONE question-tool
call, up to four questions:

- each is a real fork you found in steps 1–2 that changes what gets built
  (an *unclear* item; two outcomes that pull against each other; how far to
  go; what "done" looks like; what must not be touched);
- each says what you found first ("Chris's personality file already asks for
  short warm replies, but replies still come in blocks"), then asks;
- options are concrete, in plain words, your recommended one first;
- never ask what you could find by looking, how to structure code, or
  anything he could not answer without opening a file.

If his answers open a new fork that matters, ask ONE more round. Skip the
questions only for a small, plain goal ("fix the typo on the About page").

**4. Write the brief** — for a capable colleague who has never seen this
project and will get nothing else:

- **`goal`** — one or two plain sentences: the outcome, for whom, and why it
  matters, naming the real things involved. Not his words copied; never vaguer
  than his words.
- **`goals`** — three to six outcomes, each visibly true when the work is done
  and checkable by looking ("Chris answers in short spoken sentences, never
  bullet blocks"). Each under 100 characters. None is a task ("research X").
- **`today`** — one or two sentences: what is wrong now and the cause you
  found in step 2, with the file or setting named.
- **`out_of_scope`** — what this will NOT do, so helpers do not wander (from
  his answers; empty if nothing was ruled out).
- **`vision`** — one sentence: what it is like when this has worked.
- **`governance`** — limits: what must not be touched, published or spent.
- **`intent`** — his typed words, character for character, then on new lines
  each question and his answer ("Asked: … — He said: …").
- **`wants`** — the number from step 1.

**Coverage check, every time.** Go down your step-1 list: every outcome and
complaint must be answered by a line of `goals`, `today` or `out_of_scope`. If
one is missing, add it. Nothing he said may quietly disappear. Then read the
brief as a stranger: would you know what to build, and when to stop?

## The proposal file

The proposal is NOT written into the chat by hand. You write it to
`.colony/inbox/charter.json`, save it as a draft, and the record-keeper draws
it (`colony card proposal`) — so what he approves is exactly what is saved.

```json
{
  "goal": "<the brief: one or two sentences you write — see step 4>",
  "intent": "<his words, character for character, then each question and his answer>",
  "vision": "<ONE sentence you derive from his goal>",
  "governance": "<at most 3 rules the project already keeps, separated by semicolons; may be empty>",
  "goals": ["<outcome that is visibly true when done>", "<three to six of these>"],
  "today": "<what is wrong now and the cause you found>",
  "out_of_scope": "<what this will not do; may be empty>",
  "wants": <the number of separate wants you counted in his words>,
  "context": "Tech Stack: <tech_langs> | <tech_fwks> | <tech_pkg>. Project Size: <complexity> (<file_count> files). Structure: <top_dirs>. Git: <commit_count> commits.",
  "notes": [
    {"type": "focus|redirect|feedback", "text": "<under 90 characters>", "reason": "<a few words: what the scan found>"}
  ]
}
```

Escape only what JSON itself requires (`"` as `\"`, backslash as `\\`, line
breaks as `\n`). Never paste the JSON into a shell command.

**The screen must fit about 25 lines**, so keep each part short:

| Part | Budget |
|---|---|
| `goal` | one or two sentences |
| `intent` | his words, whole — never shortened (kept in the record; the screen shows only their opening, because the screen is for the brief) |
| `vision` | ONE sentence |
| `governance` | one line, at most 3 rules; on re-init, the saved governance |
| `goals` | three to six, each under 100 characters |
| `today` | one or two sentences |
| `out_of_scope` | one line; may be empty |
| `context` | the four facts above, each a short sentence ending in a full stop; add "Note: no survey yet — /aether-colonize maps the code before planning." only on a medium or large project with no survey reports |
| `notes` | at most 3, each drawn from something the scan actually found — never a generic one |

Steering notes ("pheromones") are short notes every helper receives. Types:
FOCUS (pay attention here), REDIRECT (never do this), FEEDBACK (gentle
adjustment). Typical triggers: tests present → a FOCUS note on keeping the test
habit; `.env*` files → a REDIRECT note on never committing secrets; lint/format
config → a FOCUS note on following it; a written rule in CONTRIBUTING.md or
CLAUDE.md → a note quoting that rule. No suggestions is fine: `"notes": []`.
The notes on the screen are the ones that will be saved when he approves; he
removes or rewords one with `edit` ("edit drop note 2").

Re-init (a goal is already saved): start from the saved charter (`colony charter
show`) and change only what he asked; the screen says by itself that progress is
kept.

## Showing it, and his reply

```bash
colony charter save --draft --file .colony/inbox/charter.json
colony card proposal
```

Print the second command's output unchanged, in one plain fenced block, as your
whole final message, and end the turn. The screen carries the banner, Prior
Context (earlier projects here, drawn by the program), Charter, Context, the
suggested notes, and the line `Reply: approve · edit <what to change> · cancel`.
**No question tool is used on the finished charter** — the questions came before it was written.

His next message is the answer — a bare `approve`, `edit …` or `cancel` counts:

| He replies | You run |
|---|---|
| `approve` | `colony charter save --approve` (nothing else is passed: the saved draft becomes the charter as it stands) |
| `edit <change>` | change `.colony/inbox/charter.json`, then the two commands above again; the screen then reads `(Revision N/2)` |
| `cancel` | `colony charter save --cancel` |

`colony charter save --approve` stores the charter, applies the notes, seeds
lessons from the shared lessons ("hive") by itself, and keeps all progress on a
re-init. Its answer gives `rerun`, `notes_applied` and `seeded`. If `ok` is false, say what failed in one sentence and run it
once more. Then `colony card init` draws the result; print it unchanged.

## Finished project still here

When Step 1 found a finished (sealed) project that has not been filed in the
archive, starting a new goal would write over its working records. Ask once:

```
question: "The last project here is finished but not yet filed in the archive. What should happen to it?"
header: "Old project"
multiSelect: false
options:
  - label: "File it away first (Recommended)"
    description: "Copies the finished project into the archive, checks the copy, then starts the new one. You can browse it later with /aether-tunnels."
  - label: "Cancel"
    description: "Leave everything as it is. Nothing changes."
```

"File it away first" → run `colony entomb`. From its JSON say one line —
"Filed in the archive as {chamber} — copy checked." — when `verified` is true,
then continue init as a fresh project. (Do not print the entomb card here: its
Next Up would land in the middle of init.) When `verified` is not true, say
what it reported in one sentence and end: the finished project's records stay
exactly as they are and nothing new is started over them.

"Cancel" → say "Colony initialization cancelled." and end.
