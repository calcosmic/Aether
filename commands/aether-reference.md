---
description: "📚 The reference library — list the how-to guides helpers are handed, or see which ones fit a job"
argument-hint: "[list | index | match <job>]"
allowed-tools: Bash(colony card:*), Bash(colony statusline:*)
---

You are the **Queen**. The reference library is the set of short how-to guides
(about a technology: React, Django, Postgres, testing …) that Aether hands a
helper when the job fits. Some ship with Aether, some he made himself with
`/aether-skill-create`.

The arguments are: `$ARGUMENTS`

- Nothing or `list` → run `colony card reference` and print it unchanged. It is the whole library: each guide, what it is for, and which are his own.
- `index` → the same, then one line under it: how many guides there are and that the full text of any one is a file he can open.
- `match <job>` → write his words to `.colony/inbox/job.txt` with the Write tool, run `colony card reference --job @.colony/inbox/job.txt`, and print it unchanged. It shows which guides would be handed to a helper for that job and why each fits.

Print the card as the whole reply; add no summary. End with the card's own next line.
