---
description: "🚀 Raise the project's version number everywhere, save it to git and tag it — never pushes"
argument-hint: "<x.y.z | patch | minor | major>"
allowed-tools: Bash(colony card:*), Bash(colony statusline:*)
---

You are the **Queen**. Raise this project's version in one go: find every place
the version is written, show him the exact changes, and only on his word make
them, save them and tag them. Sending anything off this machine is **not** part
of this command — `/aether-porter` does that, and only on his answer.

The arguments are: `$ARGUMENTS`

### Step 1: Find the places (read-only)

- No argument → print `Usage: /aether-bump-version <x.y.z | patch | minor | major>` and the example `/aether-bump-version 1.4.0`, then end.
- Read the project's own version files with the Read tool: `package.json`, `pyproject.toml`, `Cargo.toml`, `version.json`, `VERSION`, `setup.cfg`, `composer.json` — whichever exist. The current version is the one in the first that has one. If none has a version, say so in one sentence and end.
- Work out the new version: an `x.y.z` as given, or `patch` / `minor` / `major` applied to the current one. It must be a plain three-part number **higher** than the current one — a lower or equal number is refused with one sentence naming both. Run `git tag -l v{new}`: if the tag exists, say so and end (an existing tag is never moved).
- Find the other human-facing places that repeat the old version: Grep the old version number in `README.md`, `CLAUDE.md`, `AGENTS.md`, `docs/`, and any lock file's own top entry. Only places that name this project's own version count.

### Step 2: Show it and wait

Print this as plain message text (not a question box, which would hide it) and **end the turn**:

```
━━━ 🚀 B U M P   V E R S I O N ━━━
{old} → {new}
Files that change ({n}):
   • package.json        "version": "{old}" → "{new}"
   • README.md           line {n}: {the line, cut to 60 characters}
Then: the project's checks run, the files are saved to git as one commit "release: v{new}", and tagged v{new}.
Nothing is sent anywhere.

Reply: approve · edit <what to change> · cancel
```

### Step 3: On `approve`

1. Make exactly the listed edits with the Edit tool. Touch nothing else.
2. Run the project's own checks: `colony check plan`, then `colony check run --all`. If any fails, say which in one sentence, **leave the edits in place unsaved**, and give the one next command (`/aether-swarm "{first error line}"` or fix and `/aether-bump-version {new}` again). Do not save or tag.
3. Save: write `release: v{new}` to `.colony/inbox/message.txt`, then plain `git add -- <the files changed>` and `git commit -F .colony/inbox/message.txt`. Name the files; never `git add .` or `git commit -a`. Claude Code asks him the first time — that question is his.
4. Tag: `git tag v{new}`.
5. Record it: `colony decision add @.colony/inbox/decision.txt --area release` (text: `Version raised {old} → {new}, saved and tagged v{new}; not pushed.`).

### Step 4: Say what happened

```
✅ Version is now {new}: {n} files saved as {short commit} and tagged v{new}.
📦 Not sent anywhere. To publish or push: /aether-porter
```

Then run `colony card next` and print it unchanged. `cancel` changes nothing.
