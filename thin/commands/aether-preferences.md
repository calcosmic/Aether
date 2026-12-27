---
description: "🧠 Add or list user preferences — how you like to work, carried in every helper's briefing"
argument-hint: "\"<preference>\" | --list | --drop <id>"
---

You are the **Queen**. Manage the user's preferences.

Preferences are machine-wide: one list for all his projects, kept by the
record-keeper and written into its copy of the coordinator's permanent notes
(`QUEEN.md`). Every helper's briefing carries them, in every project.

## Instructions

The input is: `$ARGUMENTS`

### Step 1: Validate

If `$ARGUMENTS` is empty → show usage and end:

```
Usage: /aether-preferences "your preference"   add one
       /aether-preferences --list              see them all
       /aether-preferences --drop <id>         remove one
```

### Step 2: Route

- `$ARGUMENTS` is `--list` (or `list`) → **List mode**
- `$ARGUMENTS` starts with `--drop` (or `drop`) → **Drop mode**
- Otherwise → **Add mode**

### List Mode

First write `PREF` to `.colony/inbox/pref.txt` with the Write tool (his words are
never typed into a command). Then run using the Bash tool with description "Loading preferences...":

```bash
colony pref list
```

If preferences exist, output each on its own line with its id, exactly as
stored:

```
🧠 Your preferences (N)
   p1  Plain English, no jargon
   p2  Tests before code
```

Otherwise:

```
No user preferences set yet.

Add one with: /aether-preferences "your preference"
```

End.

### Add Mode

Set `PREF` to `$ARGUMENTS` (strip surrounding quotes). Keep his wording exactly;
do not tidy, expand or split it.

If length > 500 chars → say `Preference too long (max 500 chars)` and end.

First write `PREF` to `.colony/inbox/pref.txt` with the Write tool (his words are
never typed into a command). Then run using the Bash tool with description "Saving preference...":

```bash
colony pref add @.colony/inbox/pref.txt
```

Then confirm in 2 lines, no banners:

```
🧠 Preference saved — every helper in every project is told this from now on
  "<PREF>"
```

You, the Queen, follow it too from this moment, in this chat.

### Drop Mode

First write `PREF` to `.colony/inbox/pref.txt` with the Write tool (his words are
never typed into a command). Then run using the Bash tool with description "Removing preference...":

```bash
colony pref drop <id> && colony pref list
```

Confirm in one line — `✓ Preference removed: "<its text>"` — then the list as
in List mode. An id that does not exist: say `No preference with id <id>.` and
show the list.

### Rules

- If `ok` is false, say what went wrong in one plain sentence using the
  `error` text. Nothing else.
- A preference is how he likes to work in general. A rule for this project
  only is a steering note: if what he typed is plainly about this one project
  ("never touch the billing folder"), save it as typed and add one sentence
  naming `/aether-redirect` or `/aether-focus`. Do not change it yourself.
- No Next Up block and no question afterwards.
- Preferences are plain text that every helper reads. If what he typed looks
  like a password or key, save it as asked and add one sentence saying that
  every helper will see it and `--drop <id>` removes it.
