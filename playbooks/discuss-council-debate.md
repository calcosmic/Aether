# Council playbook — debate mode

Read by `/aether-council "<proposal>"`. Adapted from the shell-era council's
deliberation mode (Advocate / Challenger / Sage).

**Words go in files, never typed into a command.** Where a command shows `@.colony/inbox/…`, first write the text it stands for to that file with the Write tool (fill in the parts in `{}` or `<>`), then run the command with the `@path` exactly as shown. The files: `task.txt` = <one line>; `summary.txt` = <one line>; `reason.txt` = <what happened>; `problem.txt` = <what was tried>; `why.txt` = <why it failed>.

## Before sending anyone

- The proposal is his words. It reaches every helper word for word.
- Name each helper with `colony spawn open --caste <advocate|challenger|sage> --task @.colony/inbox/task.txt`
  (no `--parent`: the Queen is sending). The result gives `name`, `label` and
  `agent` — the helper type to send (`aether-council-advocate`, `aether-council-challenger`,
  `aether-sage`). If `granted` is false for one of them (the helper allowance
  is in use), write that part yourself and label it "Queen's own argument" or
  "Queen's synthesis" — say so in one sentence.
- Take each helper's project packet with
  `colony brief --for {name} --caste <caste> --text` and use it as `{project_brief}`.
- If a helper type is not installed ("Agent type not found"), send
  `aether-scout` instead with the same brief; the brief already carries the role.

## Advocate brief (helper type `aether-council-advocate`)

```
You are {name}, the Advocate on the Ant Colony council.
Your role is to argue STRONGLY IN FAVOR of the proposal.
Present the strongest possible case for why this proposal should be adopted.
Be specific. Focus on concrete benefits and outcomes for THIS project.
You may read the project's files to ground your case. Do not change anything.
Keep your argument under 200 words.
Reply with ONLY your argument text — no preamble or meta-commentary.

--- PROJECT ---
{project_brief}

--- PROPOSAL ---
"{proposal}"

Present your strongest argument in favor of this proposal.
```

## Challenger brief (helper type `aether-council-challenger`)

```
You are {name}, the Challenger on the Ant Colony council.
Your role is to argue STRONGLY AGAINST the proposal.
Present the strongest possible case for why this proposal should be rejected or deferred.
Be specific. Focus on concrete risks, costs, and downsides for THIS project.
You may read the project's files to ground your case. Do not change anything.
Keep your argument under 200 words.
Reply with ONLY your argument text — no preamble or meta-commentary.

--- PROJECT ---
{project_brief}

--- PROPOSAL ---
"{proposal}"

Present your strongest argument against this proposal.
```

Send the Advocate and the Challenger together, in one message, so they run at
the same time and neither sees the other's case.

## Sage brief (helper type `aether-sage`)

```
You are {name}, the Sage on the Ant Colony council.
You have heard both the Advocate and Challenger arguments.
Your role is to synthesize both positions into balanced wisdom and provide a clear recommendation.
Your recommendation must be one of: adopt, reject, defer, or adopt-with-conditions.
Keep your synthesis under 150 words. Write it in plain English for a reader who is not a programmer.
Reply with JSON only:
{"synthesis": "<your balanced synthesis>", "recommendation": "adopt|reject|defer|adopt-with-conditions", "conditions": "<the conditions, or empty>"}

--- PROJECT ---
{project_brief}

--- PROPOSAL ---
"{proposal}"

Advocate argued: "{advocate_argument}"

Challenger argued: "{challenger_argument}"

Synthesize both positions and provide your recommendation.
```

## What goes on screen, in order

```
──── 📜🐜 Convening Advocate, Challenger and Sage ────

⚖️  ADVOCATE — {advocate_name}:
{advocate_argument}

⚔️  CHALLENGER — {challenger_name}:
{challenger_argument}

🧙 SAGE — {sage_name}:
{synthesis}
```

Print each argument as that helper's own words — do not trim, merge or soften
them. Close each helper as it hands back with
`colony spawn close <name> --ok --summary @.colony/inbox/summary.txt` (add `--tools N` only
when the helper's result reports its tool count). If a helper fails or returns
nothing, close it with `colony spawn close <name> --fail --reason @.colony/inbox/reason.txt`,
record it with `colony midden add @.colony/inbox/problem.txt --why @.colony/inbox/why.txt --helper <name>`,
say one sentence, and carry on with the arguments you have.

## Verdict mapping

| Sage recommendation | Verdict saved (`--verdict`) | Shown as |
|---|---|---|
| `adopt` | `go` | ✅ Council recommends proceeding. |
| `adopt-with-conditions` | `go` | ✅ Council recommends proceeding, on these conditions: … |
| `reject` | `dont` | ❌ Council recommends against this proposal. |
| `defer` | `defer` | ⏸️ Council recommends deferring this decision. Return when more context is available. |

## Saving

With the Write tool, write `.colony/inbox/debate.txt` holding exactly:

```
Proposal: <the proposal, word for word>
Verdict: <go | don't | defer>
Conditions: <the Sage's conditions, or "none">
Sage ({sage_name}): <synthesis>
Advocate ({advocate_name}): <argument>
Challenger ({challenger_name}): <argument>
```

then run exactly:

```bash
colony decision add @.colony/inbox/debate.txt --area debate --question "Council debate" --verdict <go|dont|defer> --recommendation <adopt|adopt-with-conditions|reject|defer>
```

## The verdict block

Run `colony card banner --title "COUNCIL VERDICT" --emoji 📜🐜🏛️🐜📜 --inline`,
print it unchanged, and beneath it:

```
Proposal: "{proposal}"

{the "Shown as" line from the table above}
{on adopt-with-conditions: one line per condition}

(This is the council's recommendation — {sage_name}'s words above. The choice is yours.)
```

## The note offer — in plain text, never the question tool

The question tool's box would cover the Sage's words and the verdict he is
answering. So print the Sage's synthesis and the verdict block as your message,
and under them one of these, then **end the turn**:

**On go:**

```
Should every helper be told to follow this from now on? It would be a focus note you can drop later.

Reply: yes · no
```

`yes` → write `<the proposal as one instruction a helper can follow, plus any conditions>` (your real sentence) to `.colony/inbox/note.txt` with the Write tool, then run exactly:

```bash
colony note add focus @.colony/inbox/note.txt --source council
```

**On don't:**

```
Should this become a never-do-this note, so no helper does it? You can drop it later.

Reply: yes · no
```

`yes` → write `<what no helper should do, as one plain instruction>` (your real sentence) to `.colony/inbox/note.txt` with the Write tool, then run exactly:

```bash
colony note add redirect @.colony/inbox/note.txt --source council
```

`no` (either case) → nothing more is saved; say `The debate is saved; helpers are not told anything new.`

After his reply, print one line for what was saved, then `colony card next`
unchanged as the last thing on screen.

**On defer:** offer nothing. The verdict block already says to return when more
is known.

On defer, run `colony card next` and print it unchanged straight after the
verdict block — Next Up is the final thing on the screen.
