# Discuss playbook — how to hold the interview

Read by `/aether-discuss` before its Step 2. Built from the shell-era council
interview plus the later discuss areas. The owner is not a programmer: every
question and option must be answerable without opening a file.

## Question craft

- Ask about **outcomes he can picture**, not mechanisms. "When the list is
  empty, what should he see?" — not "should the component render a fallback?".
- 2–4 options per question. The tool adds "Other" itself, so he can always
  answer in his own words; never add your own "Other" option.
- Each option: a label of three to eight plain words, and a description that
  says **what choosing it means** — what gets built, what it costs in time or
  risk, what he gives up. No file names, flags, codes or repo words in either.
- Put the option you would pick first and end its label with "(Recommended)".
  Recommend from evidence: the goal, the charter, the code, his earlier answers.
- `header` is a short tag of at most 12 characters (for example "Direction",
  "Priority", "Avoid", "Unclear", "Follow-up").
- Use `multiSelect: true` only when several options can honestly hold at once
  (for example "which of these matter"); otherwise false.
- Never ask something the goal, the charter, a saved decision or the code
  already answers. Never ask him to approve a routine choice you can make.
- If he answers with a question, answer it plainly in a sentence or two, then
  ask again.

## The four areas and where to start

These starting points are adapted to the project in front of you — replace the
generic wording with the real things at stake in his goal. They are not a
script to read out.

**Direction** — what this is for and where it is going.
- Who is this for, and what should they be able to do when it is finished?
- What does "done" look like to him — the smallest version he would be happy with?
- Is this a quick thing to get working, or something to build on for a long time?
- Drill-downs from the old council: the overall shape of the thing (one piece
  or several working together), which existing tools or services it should
  lean on, how it should be organised, how much testing he wants behind it.

**Priorities** — what matters most when things compete.
- From the old council's "What's most important for this project?":
  - Speed of development — get it working fast, iterate later
  - Robustness — handle edge cases, thorough error handling
  - Simplicity — minimal code, easy to understand and maintain
  - Performance — optimize for speed and efficiency
- When two of these pull apart in *this* project (name the real clash), which wins?
- Which part should get the most care, and which part can be rough for now?

**Avoid** — what must never happen or never be used.
- From the old council's "What constraints should the colony follow?":
  security requirements (sign-in, personal data, secrets), compatibility
  (devices, browsers, versions that must keep working), dependencies (tools or
  services to prefer or stay away from), patterns to avoid (approaches he has
  been burned by).
- Is there anything in the project today that must not be touched or changed?
- Has something like this gone wrong before, and what should not be repeated?

**Unclear** — anything that could be read two ways.
- Go through the goal and charter phrase by phrase. For each phrase with two
  honest readings, ask which he means, giving both readings as options with
  what each would lead to.
- Ask about gaps the code scan exposed: something the goal needs that does not
  exist yet, or something that exists and the goal does not mention.
- Ask about the edges: what should happen when it is empty, when it fails,
  when two things happen at once — but only the edges that change what is built.

## Rounds

1. **Round 1:** if he gave a starting topic, begin there; otherwise open with
   direction. Mix in one question from another area when it is clearly needed.
2. **Every later round:** first, follow-ups born from his last answers — the
   thing he added under "Other", the tension between two of his choices, the
   consequence he may not have seen ("you chose fast and also chose every edge
   case handled — which gives way?"). Then the next uncovered area.
3. Keep a running list in your head of: areas covered, decisions settled,
   questions still open. An area is **covered** when at least one decision in
   it is settled and you have no material open question left in it — not
   merely when one question about it has been asked.
4. There is no cap on rounds. A small goal may need three rounds; a large or
   vague one may need ten. Stop when the questions stop mattering, not before.
5. If he says stop ("that's enough", "stop", "done", "skip the rest") at any
   point, record what is settled and go straight to the summary card. Do not
   ask "are you sure". The card lists any area left open.

## Recording

Record each round's settled answers immediately: write them to
`.colony/inbox/decisions.json` with the Write tool and run
`colony decision add --file .colony/inbox/decisions.json` (shape in the command
file; the words go in through a file so nothing can change them and no
approval question appears). Rules:

- The settled sentence keeps his choice or his typed words, word for word, and
  adds what it changes for the work — for example: `Chose "works on phones
  first": every screen is built and checked at phone width before desktop.`
  If you cannot write that sentence, the answer is not settled — ask a
  follow-up instead.
- `--question` is the question as you asked it, with any `"` written as `'`.
- `--area` is the area the question belonged to; use `follow-up` only when it
  fits none of the four.
- Add `--note <type>` when every helper should be steered by it:
  - what to emphasise → `focus`
  - what never to do or use → `redirect`
  - a preference about style or manner → `feedback`
- One decision per call. If he ticked several options in a multi-select, that
  is one decision whose answer lists them all.
- If a call reports `ok: false`, say so in one sentence, try once more, and
  carry on with the interview either way.

## The closing question

Only after all four areas are covered and nothing material is open:

```
question: "Is there anything else I should have asked?"
header: "Finish"
multiSelect: false
options:
  - label: "No, that covers it (Recommended)"
    description: "I save the summary and the plan will be built on these answers."
  - label: "Yes, one more thing"
    description: "Tell me what is on your mind and I will ask about it properly."
```

"Yes" or anything typed under "Other" → another round built from what he said.

## The goal question (only when needed)

Only when his answers describe a clearly different goal from the saved one:

```
question: "What you described is different from the saved goal. Which should the project follow?"
header: "Goal"
multiSelect: false
options:
  - label: "Keep the saved goal (Recommended)"
    description: "The goal stays exactly as you wrote it; these answers shape how it is built."
  - label: "Change the goal"
    description: "You give me the new goal in your own words and I save it exactly as typed. Progress is kept."
```

"Change the goal" → ask him to type it, then save his exact words: write
nothing but his words to `.colony/inbox/goal.txt` with the Write tool, then run
`colony charter save --goal @.colony/inbox/goal.txt` (the record-keeper keeps the rest of the
charter and all progress). Never
compose a goal for him.
