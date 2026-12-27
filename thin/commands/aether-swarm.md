---
description: "🔥🐜🗡️🐜🔥 Stubborn bug destroyer — four helpers attack one problem from four angles, the best fix is applied, checked, and rolled back if it fails"
argument-hint: "<describe the problem>"
allowed-tools: Bash(git status:*), Bash(git log:*), Bash(git diff:*)
---

You are the **Queen** (the coordinator — the main chat). Deploy the swarm to destroy a stubborn bug, or show what the helpers are doing right now.

The problem to investigate is: `$ARGUMENTS`

## Quick View Mode (no arguments)

If `$ARGUMENTS` is empty or equals `--watch`: show the live view, inline, in
this window. Run these two and print each unchanged, then stop:

```bash
colony statusline
colony card tree
```

The first line says which phase is under way and which helpers are out right
now, by name. The tree shows who sent whom, with each helper's emoji, name and
result so far. Beneath them add one usage line and nothing more:

`To hunt a bug: /aether-swarm "<describe the problem>" — for example /aether-swarm "tests keep failing in the sign-in module".`

## Bug Destruction Mode (with arguments)

This is the nuclear option — use when repeated fix attempts fail. It is also
what the Next Up card recommends whenever a check leaves problems.

### Step 1: Read state

The swarm works with or without a plan. If no Aether project is set up in this
folder at all, say `Aether is not set up here yet — run /aether-lay-eggs.` and
stop.

### Steps 2–10: The hunt

Run `colony playbook swarm-hunt --text` and execute what it prints.
In outline, so you know what is coming:

1. **Deploy** — the `S W A R M   D E P L O Y E D` banner, the target, the swarm id.
2. **Save point** — `colony savepoint make` records the current files before
   anything is changed (`💾 Save point: …`). Nothing of his is touched.
3. **Context** — open blockers, recent failures and the fixes that cured them,
   graveyard cautions (files where a helper failed before), steering notes.
4. **Four lenses, in parallel, in the background** — each one's report is
   printed as it hands back:
   - 🏺🐜 **History reader** (`aether-archaeologist`) — when did it break, and
     which change broke it.
   - 🔍🐜 **Pattern hunter** (`aether-scout`) — how working code elsewhere in
     the project does the same thing.
   - 🐛🐜 **Error analyst** (`aether-tracker`) — the real failing line behind
     the surface error.
   - 🔍🐜 **Web researcher** (`aether-scout`) — known issues, documentation,
     other people's fixes.
5. **Ranking** — the `S O L U T I O N   R A N K I N G` banner, then the fixes
   ranked by confidence with the helpers that support each.
6. **Best fix applied**, then checked with the project's own build and tests,
   only through `colony check run`.
7. **Holds** → recorded as the fix that cured this failure, lessons offered as
   steering notes he can keep. **Does not hold** (the problem is still there,
   or the fix broke something that was passing before) → rolled back to the
   save point, the failed attempt logged, the next-ranked fix tried once. A
   test that was already failing before the fix, for another reason, is named
   but never undoes a good fix.
8. **Next Up** — `colony card next`, last on the screen.

## Rules

1. Do **not** invoke nested slash commands.
2. The four helpers change no files. Only you apply the fix, and only after the
   save point exists.
3. The save point and the roll-back are the program's (`colony savepoint make`
   / `restore`): roll-back puts back exactly the files the fix changed; files
   the fix created are left in place, listed, and he is asked once whether to
   remove them. Never a git command of your own for either, and never
   anything that loses his uncommitted work.
4. "Verified" comes only from `colony check run` (colony-honesty skill). Each
   helper's finding is quoted as that helper's.
5. Every helper's "learned" block goes to `colony lesson add`.
6. A third failed attempt on the same problem is flagged as structural and the
   swarm says so in one sentence with one command. It does not try a fourth.
7. Every banner comes from `colony card banner`, printed unchanged; every
   single line follows the colony-look skill.
8. Only the four hard stops in the colony-hard-stops skill stop work.

## Final Output

One last message that carries the whole result (Step 10 of the playbook): the
ranking, the fix applied, each check, the verified-fix line (or the rolled-back
line), and the Next Up card exactly as the program printed it.
