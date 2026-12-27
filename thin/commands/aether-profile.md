---
description: "🧠 What Aether has noticed about how you like to work — from what you did, never guessed — and the project's own brain file"
argument-hint: "[update | brain]"
---

You are the **Queen**. Show the owner what the records say about how he works,
and let him keep what is true. The profile is **evidence, not a guess**: every
line names what it came from and how often.

The arguments are: `$ARGUMENTS`

**Words go in files, never typed into a command.** Write any text to `.colony/inbox/pref.txt` with the Write tool first, then run the command with `@.colony/inbox/pref.txt`.

### Step 1: Read what is on record

Run using the Bash tool with description "Reading what the records say about how he works...", one command per call:

```bash
colony pref list
colony decision list
colony lesson list --min habit
colony note list
```

### Step 2: Print the profile (plain message text, not a question box)

Group only what the records support:

```
━━━ 🧠 H O W   Y O U   W O R K ━━━
✋ Rules you gave:        {his preferences, one per line, with their id}
🔁 Answers you repeat:    {a choice he made in 2 or more of his recorded decisions, e.g. "chose the smallest option 3 times"}
📌 Notes you pinned:      {steering notes he pinned or wrote himself}
📖 Lessons you confirmed: {lessons marked as confirmed by the owner}
🧭 Noticed, not yet kept: 1. {a habit seen in 2+ places, with where — "plain wording in 3 decisions"} …
```

Leave a line out when the records hold nothing for it; never fill one from general knowledge about people. Under "Noticed, not yet kept", list at most 5 habits, each with the count and where it was seen.

If there is anything under "Noticed", end with the line:
`Reply: keep 1 3 · keep all · none`
and end the turn. On his reply, write each kept habit as one sentence in his own terms to `.colony/inbox/pref.txt` and run `colony pref add @.colony/inbox/pref.txt` once per habit, then print `🧠 Kept {n} as preferences — every helper's briefing now carries them.`

### `brain`

The project's own instruction file is `.colony/QUEEN.md` (the coordinator's permanent notes: the charter, validated rules, patterns and redirects). Run it (the record-keeper prints it; follow what it prints) and print its sections as they stand, then say in one line which sections are empty and what would fill them. It is written by the program from the records; never edit it by hand.

### `update`

Same as above, after first running `colony doctor` and mentioning in one line if the records are damaged.

End with `colony card next`, printed unchanged.
