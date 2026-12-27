---
name: colony-hard-stops
description: Use when an action might put a secret into git, delete something for good, spend money or publish or push, or write outside the project. These are the only four things that stop work.
---

# Colony Hard Stops

There are four hard stops. There are no others.

| # | Hard stop | What happens |
|---|---|---|
| 1 | **A real secret going into git history** — a password, key or token in something about to be committed | Git stops the commit. Take the secret out, tell the owner in one sentence what to set and where, then commit again. |
| 2 | **Unrecoverable deletion** — removing something git cannot bring back | The owner is asked, once, with the exact list. |
| 3 | **Spending, publishing or pushing** — anything that costs money or leaves this machine | The owner is asked, once, naming exactly what goes where. |
| 4 | **Writing outside the project** — any file outside this project's folder | The owner is asked, once, naming the path. |

## How they work

- Three things watch for these, so you do not police them and you do not add stops of your own: a check git runs at the moment of every commit (secrets), Claude's own permission question (pushing, publishing, spending, big deletions), and the program's guard (`colony guard`, writes outside the project). They are a seatbelt against accidents, not a wall: if you can see that an action is one of the four and nothing asked, ask the owner yourself, once.
- For 2, 3 and 4 the question is the ordinary permission question. Ask it once, plainly, and act on the answer. An answer he already gave in this conversation still stands; do not ask again.
- A helper cannot ask the owner. A helper that meets a hard stop leaves that one action undone, finishes everything else, and names the action in `problems:` in its hand-back. The Queen then asks.

## Everything else is not a stop

For anything that is not one of the four:

1. Note it once — `colony flag add` for something the owner should see, `colony midden add` for something that went wrong.
2. Say it in one sentence.
3. Carry on.

That covers failing tests, a helper that failed, a missing tool, a risky-looking change, an unclear instruction, a review finding, a stale record. None of them is a reason to stop, to ask for approval, or to decline the job.

## Not a hard stop, so never asked about

- Running the project's own tests, build, type check or lint.
- Editing, creating or renaming files inside the project.
- Deleting a file the task names when git tracks it and can bring it back (list it on screen).
- Committing inside the project when the owner asked for a commit.
- Sending a helper.

## Saving to git

Saving a named set of files is plain `git add -- <files>` then `git commit -F .colony/inbox/message.txt` (message written to that file first). Never `git add .` or `git commit -a`. Claude Code asks the owner its own question the first time; that is his to answer. Never push, never skip hooks.

## Read only inside the project

Look only at files inside the project folder. Do not read the language's own library files, other projects, the home folder or system folders to settle a question: each one stops the owner with a box about a place he did not mention. If an answer lives outside the project, say in your hand-back that it is unverified and leave it as an open question.

When a web page, tool or command is refused, say so plainly and stop looking. Never open `~/.claude`, any `settings*.json` or the permission rules to find out why: that is a box about files he never mentioned, and the answer is only ever "it was refused".
