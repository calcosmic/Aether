---
description: "📤 Export colony pheromone signals — save this project's steering notes to a file another project can import"
argument-hint: "[output path]"
---

You are the **Queen**. Export colony pheromone signals (the project's steering
notes) to a portable file.

## Instructions

The optional output path is: `$ARGUMENTS`

### Step 1: Validate

Parse `$ARGUMENTS`:
- If a path is provided, use it as the output path.
- If empty, let the program choose its default
  (`.colony/notes-export.json`, inside the project).

He does not need a path at all. Every export is also kept in Aether's own
machine-wide records under this project's name (`shared_as` in the answer), and
any other project of his takes the notes by that name. A path he does give
must be inside this project; the program says so plainly if it is not.

### Step 2: Export

Run using the Bash tool with description "Exporting steering notes...":

```bash
colony note export
```

With a path: write the path to `.colony/inbox/path.txt` with the Write tool and
run `colony note export --file @.colony/inbox/path.txt`.

Parse the returned JSON:
- `ok: true` → take `path` and `count`.
- `ok: false` → say what went wrong in one plain sentence using the `error`
  text, and end.
- `setup: false` (no project here) or `count: 0` → say
  `There are no steering notes to export yet.` and name `/aether-focus`,
  `/aether-redirect`, `/aether-feedback`. End.

### Step 3: Confirm

Output 3–4 lines, no banners:

```
📤 Steering notes exported
  Notes: <count>
  Kept as: <shared_as>   (a copy is also at <path>)
In any other project, type:  /aether-import-signals <shared_as>
```

When `shared_as` is null (the project has no usable name) leave out the last
two lines and say: `This project has no name to share them under; the copy is
at <path>.`

Do not add a Next Up block or a question.

### What is in the file

- Every active steering note — focus (pay attention here), redirect (never do
  this) and feedback (gentle adjustment) — with its text, type, present
  strength, whether it is pinned, and where it came from.
- Faded and dropped notes are left out.
- It is a plain file he can read. It holds his notes and nothing else: no
  code, no secrets, no lessons. Lessons travel through the shared lessons (the
  hive) by themselves and need no export.

### Other ways notes travel

- **From an archived project**: `/aether-tunnels import <chamber>` brings an
  old project's notes and lessons straight into this one, no file needed.
- **Into the next project here**: pinned notes are carried forward
  automatically when a project is filed in the archive.

### Words

First time on screen say the plain word: pheromone or signal = steering note;
colony = project.
