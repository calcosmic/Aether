# `colony` — the record-keeper's verbs (the contract)

`colony` keeps records and draws fixed screens ("cards"). It measures and labels; it never decides
and never blocks. The four hard stops are held by three separate things, described under
"The four hard stops — where each one really lives" below.

## Rules that hold for every verb

- **Form:** `colony <verb> [<sub-verb>] [<positional>…] [--flag value]… [--json]`
- **Project folder:** `--project <dir>`, else `$COLONY_PROJECT`, else the nearest parent of the
  current folder holding `.colony/`, else the git top level, else the current folder.
- **One rule for every path given on the command line** (`--file`, `--from`, `@path`, a positional file, an export
  destination, an import source): it is confined to the project the *working directory* is in, or the system's temporary
  folders, links followed first. Writes are also never allowed into `.git/` or `.claude/settings*.json`. `--project` (and
  `$COLONY_PROJECT`) never widens this: it is accepted only when it names the working directory's own project or a project
  already on the machine's list, and never `/`, the home folder or a folder above the project. `colony setup --from` accepts
  only the installed assets folder. Built-in default locations (old hub, TypeScript-era home) stay readable, read-only.
  A refused path answers `{"ok": false, "reason": …}` with exit code 1.
- **Machine-wide records:** `$AETHER_COLONY_HOME` (default `~/.local/share/aether-colony`).
- **Output:** every verb prints one JSON object on stdout with `"ok": true|false`. `card` and
  `statusline` print finished text instead; add `--json` to get `{ok, card, text, lines}`.
  `brief`, `spawn tree`, `grave check`, `survey load` and `plan show` accept `--text` for plain text.
- **Exit code:** 0 whenever the verb ran (a failing check, a missing record or a refused helper
  request is data, not an error: look at the JSON). 2 only for an unknown verb.
- **Flags:** `--key value` or `--key=value`; a bare `--key` is `true`; a flag given twice becomes a
  list. **Unknown flags are stored on the record under `extra`, never rejected.** Every verb
  accepts `--json`.
- **Long text:** any text flag or positional may be `-` (read stdin) or `@path` (read that file).
  `--file <path>` reads a whole JSON/Markdown body where a verb takes one.
- **Phase numbers** are the numbers shown on screen (1, 2, 3…). Task ids are `<phase>.<n>` (`2.3`).
  Leaving the phase number out means "the current phase".
- **A missing project** (`.colony/` not there) never errors: read verbs answer
  `{"ok": true, "setup": false, …}`; write verbs run `setup` first by themselves.
- Every writing verb appends one line to `.colony/events.jsonl` (hash-chained).
- When a verb's result has a matching screen it names it: `"card": "<name>"` → run
  `colony card <name>` and print it unchanged.

## Setup and state

| Invocation | What it does | JSON fields |
|---|---|---|
| `colony setup [--name <n>] [--kind <kind>]` | Creates `.colony/` and empty records, registers the project machine-wide. Safe to run twice. | `created` (false on re-run), `project`, `name`, `records`, `registered`, `card:"setup"` |
| `colony charter save --goal "<goal>" [--intent <t>] [--vision <t>] [--governance <t>] [--goals <t>]… [--context <t>] [--note "<focus\|redirect\|feedback>:<text>"]… [--file <charter.json>]` | Saves goal + four-part charter (re-running updates the charter and keeps all progress), applies the ticked steering notes, seeds shared lessons, writes `QUEEN.md`. | `goal`, `rerun`, `notes_applied`, `seeded`, `prior` (up to 3 earlier projects here), `card:"init"` |
| `colony charter show` | The saved goal and charter. | `goal`, `charter{intent,vision,governance,goals[],context}` |
| `colony help --json` | The verb table: `verbs`, `runs_commands` (`check`), and `no_question` — the verbs `src/build.mjs` writes into `settings.fragment.json` as allowed without a permission question. | `verbs[]`, `no_question[]` |
| ~~`colony check run --cwd <subfolder> -- <command>`~~ | **Removed.** `colony check run` takes no command of its own; see "Checks, times, pause and resume". |
| `colony scan` | Read-only look at the project for the charter: file count and size word, commit count, top folders, file endings, manifests, lock files, frameworks, scripts, test-file count, rule files, CI files, unsaved changes, survey report count. Writes nothing. | `file_count`, `complexity`, `commit_count`, `top_dirs`, `frameworks`, `test_files`, `rule_files`, `unsaved_changes`, … |
| `colony decision add --file <path>` | Stores a whole round at once: the file holds one decision or a JSON list of `{text, area, question, note}`. | `added[]`, `count`, `total` |
| `colony decision add "<what was settled>" [--area direction\|priorities\|avoid\|unclear\|<any>] [--question <q>] [--note focus\|redirect\|feedback]` | Stores one settled answer; `--note` also leaves it as a steering note. | `id`, `area`, `note_id` |
| `colony decision list [--area <a>]` | | `decisions[]` |
| `colony survey save <name> [--file <path> \| --text <t> \| -]` | Stores one survey report as `.colony/survey/<name>.md`. | `name`, `path`, `chars` |
| `colony survey load [<name>] [--max <chars>]` | Reports (all, or one), each trimmed to `--max` (default 4000). | `reports[{name,chars,age_days,text}]`, `fresh` |
| `colony brief [--for <helper name>] [--caste <c>] [--phase N] [--task <id>] [--files a,b] [--max <chars>]` | The capped packet a helper is handed: goal, charter, decisions, steering notes (never-do first), top lessons, survey extracts, graveyard cautions for `--files`, open blockers, preferences, the helper's depth / parent / remaining budget. Default cap 6000 characters. | `text`, `chars`, `parts{…}` (`--text` prints `text` only) |
| `colony context rebuild` | Rewrites `.colony/CONTEXT.md` (≤ 50 lines) and `.colony/HANDOFF.md` from records. | `path`, `lines`, `handoff` |

## Plan and progress

| Invocation | What it does | JSON fields |
|---|---|---|
| `colony plan save [--file <plan.json> \| -] --round N --confidence P [--dimensions "knowledge=70,requirements=80,risks=60,dependencies=75,effort=70"] [--target 80\|90\|95\|99] [--cap N] [--accept]` | Saves the plan and one line of confidence history. Computes the stop rule from the saved history. Without `--file` it records the round only. Caps default from the target: 80→4, 90→6, 95→8, 99→12. | `round`, `cap`, `confidence`, `target`, `gain`, `stalled`, `stop`, `stop_reason` (`target`\|`cap`\|`stall`\|`accepted`\|null), `line` (`Iteration 2/8 · Confidence 72%`), `phases`, `card:"plan"` |
| `colony plan show [--phase N]` | The plan with each phase's derived status. | `goal`, `confidence`, `rounds`, `history[]`, `phases[{id,name,description,status,label,tasks[{id,description,status,depends_on}],criteria[]}]`, `current` |
| `colony plan insert --name "<n>" [--after N] [--description <t>] [--task <t>]… [--criteria <t>]…` | Inserts a phase (default: right after the current one); later phases are renumbered, records follow them. | `id`, `name`, `phases` |
| `colony plan skip N [--reason <t>]` | Marks a phase skipped (shown as skipped, never as done). | `id`, `status:"skipped"` |
| `colony plan task <id> --status pending\|doing\|done` | Task box `[ ] [~] [✓]` (a helper's say, not a measurement). | `id`, `status` |
| `colony phase start [N] [--pattern "<working pattern>"]` | Marks the phase building and snapshots the working tree. | `phase`, `name`, `tasks`, `blockers[]`, `snapshot` |
| `colony phase built [N] [--summary <t>] [--pass n] [--fail n] [--tools n]` | Computes what changed since `phase start`. | `phase`, `changed` (count), `changed_files[]`, `changed_nothing`, `duration_s`, `label`, `card:"build"` |
| `colony phase advance [N] [--lesson "<t>"]…` | Records the phase finished with its derived label, extracts lessons, rewrites `CONTEXT.md` + `HANDOFF.md`, moves to the next phase. Also answers `critic_due` / `critic_reason` from the records (three or more tasks, or a helper failed, and no Critic yet). Every record write also keeps `.colony/lastgood/<record>.json`, which `doctor --fix` puts back when a record is unreadable. | `completed{id,name,status,label}`, `next{id,name,tasks}\|null`, `lessons[]`, `open_blockers[]`, `complete`, `card:"advance"\|"complete"` |
| ~~`colony check run [--phase N] [--label <tests\|build\|lint\|…>] [--timeout <seconds>] -- <command…>`~~ | **Removed.** `colony check run` takes no command of its own; see "Checks, times, pause and resume". |
| `colony check list [--phase N]` | Stored evidence, newest first. | `checks[]` |
| `colony check plan [--text]` | **Read-only.** The project's own checks as one list, in the order build → types → lint → tests: the saved list (`.colony/checks.json`) or, with none saved, what the project's own files declare (package.json scripts, go.mod, Cargo.toml, pytest). Runs nothing, writes nothing. | `commands[{label,cwd,command}]`, `source: saved\|detected`, `text` |
| ~~`colony check set --label <l> [--cwd <subfolder>] -- <command>` · `--label <l> --drop` · `--reset`~~ | **Removed.** See "Checks, times, pause and resume". |
| `colony check run --all [--phase N] [--job "…"]` | Runs every command on the list, in order, each stored as evidence exactly as a single run is. Accepts no `--`, `--cwd` or `--label`: nothing that is not on the list can be run this way. | `ran`, `all_passed`, `results[{id,label,cwd,command,exit_code,passed,duration_ms,tests,last_lines (failures only),status}]`, `status` |
| `colony check run --only <label> [--files a,b] [--phase N]` | One line of the list; `--files` narrows it to named files (plain paths inside the project, written from that line's folder; added after `--` for a package-manager script). Odd file names are refused and nothing runs. | as `--all` |

**"checked" has one source:** the latest `colony check run --all` for the phase — every line of the list exited 0, tests ran, on the files as they are now. A `--only` run (a builder's own tests) or a free-form run is stored as evidence and reported as "a builder ran its own tests", and never makes a phase checked.

**Derived phase status** (never set by hand): `pending` · `building` · `built, changed nothing` ·
`built, not checked` · `check failed` · `0 tests ran` · `checked on older code` · `checked` ·
`skipped`. Once advanced, a phase keeps the label it had at that moment (`done — checked`,
`done — built, not checked`, …).

**Plan file shape** (generous: `title`/`name`, `tasks` as strings or objects, `criteria` or
`success_criteria` all accepted):

```json
{"phases":[{"name":"…","description":"…","tasks":[{"description":"…","depends_on":["1.1"]}],"criteria":["…"]}]}
```

## Helpers

Limits: the coordinator (Queen) may have **4** helpers out at once; each of those may send **2** in
total; their helpers send **none**. Names come from per-caste word lists plus a number.

| Invocation | What it does | JSON fields |
|---|---|---|
| `colony spawn name --caste <caste> [--count n]` | Names only; records nothing. | `names[]`, `emoji`, `caste` |
| `colony spawn open --caste <caste> [--parent <helper name>] [--task "<what>"] [--task-id <id>] [--name <n>] [--phase N] [--model <m>] [--reason <t>]` | Records one helper being sent. No `--parent` means the coordinator sends it. | `granted`, `name`, `caste`, `emoji`, `label` (`🔨🐜 Hammer-42`), `depth`, `parent`, `budget_left` (how many this new helper may send), `parent_budget_left`, `leaf`, `agent` (`aether-builder` or `colony-builder-leaf`), `line` (the spawn line to print). When the parent has no budget: `granted:false`, `reason:"do it yourself"` (still `ok:true`). |
| `colony spawn close <name> [--ok \| --fail] [--summary "<what it did>"] [--tools n] [--reason <t>] [--learned "<lesson>"]… [--files a,b]` | Records the hand-back. Each `--learned` becomes a lesson under the helper's name. | `name`, `outcome`, `line` (the result line to print: `🔨 Hammer-42: add login form (14 tools) ✓`), `lessons[]` |
| `colony spawn tree [--phase N] [--all]` | The family tree of who sent whom. | `tree[]`, `text`, `total`, `passed`, `failed`, `out` |
| `colony spawn hook start\|stop` | For the SubagentStart / SubagentStop hooks: reads the hook's JSON on stdin and updates `.colony/live.json`. Record-only, prints nothing. | — |

Castes: `queen builder watcher scout colonizer surveyor architect chaos archaeologist oracle
route-setter ambassador auditor chronicler gatekeeper includer keeper measurer probe tracker weaver
dreamer sage porter medic fixer` (anything else gets the plain 🐜).

## Notes, flags, memory

| Invocation | What it does | JSON fields |
|---|---|---|
| `colony note add <focus\|redirect\|feedback> "<text>" [--strength 0-100] [--pin] [--source <who>] [--phase N]` | Leaves a steering note. | `id`, `type`, `strength` |
| `colony note list [--type <t>] [--all]` | Active notes with their present (faded) strength; `--all` includes faded and dropped. | `notes[{id,type,text,strength,pinned,age_days,source}]`, `counts{focus,redirect,feedback}` |
| `colony note drop <id>` · `colony note pin <id> [--off]` · `colony note rearm <id>` · `colony note tune <id> --helped\|--did-not` | Drop; pin (never fades); back to full strength; nudge trust up or down (pinned notes never move). | `id`, `strength`, `pinned`, `dropped` |
| `colony project show` · `colony project set [--name "<text>" \| @file] [--plan-detail few\|normal\|many]` | The project's name and how finely plans are split. A name is cleaned (control characters and `<>` become spaces, whitespace collapsed, at most 60 characters); a bad value refuses with `ok:false, changed:false`. | `name`, `plan_detail`, `changed` |
| `colony note export [--file <path>]` · `colony note import <file \| chamber id>` | Move notes between projects / out of an archived one. | `count`, `path` |
| `colony flag add "<title>" [--type blocker\|issue\|note] [--phase N] [--detail <t>] [--source <who>]` | Default type `issue`. | `id`, `type` |
| `colony flag list [--type <t>] [--phase N] [--all]` · `colony flag resolve <id> [--note <t>]` | | `flags[]`, `counts{blockers,issues,notes}` |
| `colony shelf add "<idea>"` · `shelf list` · `shelf dismiss <id>` · `shelf promote <id> [--after N]` | The idea shelf; promote inserts it as a phase. | `id`, `ideas[]`, `phase` |
| `colony lesson add "<text>" [--category <c>] [--source <who>] [--phase N] [--file <path>] [--strength guess\|habit\|proven]` | A repeat of the same text confirms the existing lesson instead of adding a second. | `id`, `strength`, `score`, `confirmed` |
| `colony lesson confirm <id>` · `lesson promote <id>…` · `lesson list [--min guess\|habit\|proven] [--file <path>]` · `lesson search "<words>"` | Confirmations move a lesson guess (0.5) → habit (0.7) → proven (0.9). `promote` copies into the shared lessons. | `lessons[{id,text,category,strength,score,confirmations,source,line}]` (`line` = `[0.9] testing: …`) |
| `colony hive seed [--limit n]` · `hive add "<text>" [--kind <project kind>] [--category <c>]` · `hive list [--kind <k>]` · `hive import [--from <old wisdom.json or lessons.json>]` | Shared lessons across all projects. `seed` copies the best matching ones into this project (no per-lesson yes, never twice). `import` reads an old record and never writes back to it. | `seeded`, `lessons[]`, `imported` |
| `colony midden add "<what was tried>" [--why <t>] [--worked <t>] [--category <c>] [--file <path>] [--helper <name>] [--phase N]` | The log of things that went wrong. | `id`, `repeats` (same category so far); at 3 unhandled of one category the program leaves one never-do note itself: `note_added{id,text}`, `line` |
| `colony midden list [--category <c>] [--search <words>] [--open] [--limit n]` · `midden handle <id>` | | `entries[]`, `total` |
| `colony grave add <file> --what "<what was tried>" --why "<why it failed>" [--helper <name>] [--severity high\|medium\|low] [--phase N]` | Leaves a marker on a file a helper failed on. | `id`, `file` |
| `colony grave check <file>… [--for <helper name>]` | The files and their folder neighbours. | `hits[{file,grave,relation(same\|neighbour),severity,what,why,helper,line}]`, `text` (≤ 2000 characters, for the brief), `count` |
| `colony grave list` | | `graves[]` |
| `colony pref add "<how he likes to work>"` · `pref list` · `pref drop <id>` | Machine-wide preferences, carried in every brief. | `prefs[]` |

## Lifecycle

| Invocation | What it does | JSON fields |
|---|---|---|
| `colony pause [--note <t>]` | Writes `.colony/HANDOFF.md` from records. | `path`, `next`, `card:"pause"` |
| `colony resume` | Says where the restore came from and what drifted. | `source` (`pause note`\|`rebuilt from records`), `drift{changed_since_pause, files[], branch, head_moved}`, `next`, `card:"resume"` |
| `colony seal [--word "<his words>"] [--promote <lesson id>,…] [--also <ids>] [--universal <shared-lesson ids>]` | Computes the outcome from evidence. Verified work is sealed at once. **Unverified work is closed only with `--word`** (what the owner answered when asked); without it nothing changes and the answer is `sealed:false, needs_owner_word:true, card:"seal-ask"`. Writes `.colony/CROWNED-ANTHILL.md` (verified) or the plain `.colony/CLOSED-NOT-VERIFIED.md`. Runs no check. | `sealed`, `verified`, `label` (`verified` \| `not verified: phases 2, 3`), `unverified[]`, `owner_word`, `promoted`, `page`, `card:"seal"` |
| `colony entomb [--name <n>]` | Copies every record into `.colony/chambers/<date>-<goal>/`, verifies the copy by hash, keeps lessons (full strength), open flags and pinned notes, then clears the working records. | `chamber`, `path`, `files`, `verified`, `kept{lessons,flags,notes}`, `label`, `card:"entomb"` |
| `colony tunnels list [--here] [--limit n]` | Every archive, newest first: new chambers, shell-era `.aether/chambers/*`, TypeScript-era chambers (`$AETHER_TS_HOME`, default `~/.local/share/aether-ts`), and the old machine-wide hub (`$AETHER_OLD_HUB`, default `~/.aether`). All old shapes are read-only. `--here` = this project only. | `chambers[{id,shape(colony\|shell\|ts),date,name,goal,phases_done,phases_total,milestone,outcome,path}]`, `total`, `hub{lessons,projects,queen}` |
| `colony tunnels open <id>` | One archive: finish page, integrity check, what can be imported. | `chamber{…}`, `integrity{ok,checked,mismatched[]}`, `page`, `notes`, `lessons`, `card:"chamber"` |
| `colony tunnels compare <id> <id>` | Side by side. | `a{…}`, `b{…}`, `card:"compare"` |
| `colony tunnels import <id\|hub> [--notes] [--lessons]` | Pulls an old project's steering notes and/or lessons into this one (both when neither flag is given). | `notes`, `lessons` |

`<id>` is the chamber's folder name, any unique part of it, or its number in the list.

## Screens and upkeep

| Invocation | What it does |
|---|---|
| `colony card <name> [--flag value]…` | Prints one finished screen, at most 25 lines. See the card list. |
| `colony next` | The Next Up block as data: `stage`, `commands[{command,emoji,reason}]`, `sentence`. |
| `colony history [--limit n] [--verb <v>]` | The event timeline: `events[{ts,verb,summary}]`. |
| `colony registry list` | Every project on this machine: `projects[{name,path,goal,stage,updated}]`. |
| `colony statusline` | One line for the status line: phase, helpers out by name, next command. |
| `colony guard` | (1) asks about a hand edit (Write/Edit tools) of anything under `.colony/`, whatever the letter case, except the working folders `inbox/`, `reports/`, `oracle/`; (2) for Aether's own helpers only (hook input `agent_type` starting `aether-`), answers `deny` — no question reaches the owner — to a raw shell search (`grep`, `find`, `cat`, `git -C`, `git grep` …) or a raw test/check command, with the tool or `colony check run --only …` form to use instead. It has no rule about `colony check run` and still never denies the owner's own chat. |
| `colony precommit` | Run by git's own pre-commit hook (installed by `colony setup`). Reads every file exactly as staged; exits 1 with a plain message on stderr when one holds a secret-shaped value, or when it cannot read the staged files (over 100 MB, over 20 seconds, git unreadable). |
| `colony doctor` | Checks the records: `chain{ok,events,broken_at}`, `hand_edits[]` ("records were changed outside Aether"), `missing[]`, `summary`. Changes nothing. |
| `colony adopt [--from <old project.json>]` | Starts records from a live TypeScript-era project; carried phases are labelled `checks not re-measured`. `adopted`, `phases`, `from`. |

## Cards — `colony card <name>`

| Card | Screen | Extra flags |
|---|---|---|
| `setup` | 🥚🐜🥚 "Aether is set up here" + Next Up | |
| `init` | `🥚 A E T H E R   C O L O N Y`, "👑 Queen has set the colony's intention", READY, lessons seeded | |
| `welcome` | Session-start card: project, progress, the one next command, open issues, top lessons, context page | |
| `status` | Ant mascot, goal, two progress bars, notes / lessons / flags / milestone, Next Up | |
| `plan` | `C O L O N Y   P L A N`: goal, confidence, iterations, phases with task boxes | `--phase N` (start from), `--page n` |
| `phase` | One phase: tasks, status, criteria, measured vs helper-says | `--phase N` |
| `spawn-plan` | `━━━ 🐜 S P A W N   P L A N ━━━` waves from task dependencies; reserves the helper names | `--phase N`, `--watcher` |
| `tree` | The family tree for the phase | `--phase N` |
| `build` | `🔨 B U I L D   S U M M A R Y` | `--phase N`, `--pattern`, `--duration` |
| `advance` | `➡️ P H A S E   A D V A N C E M E N T` + Next Up | |
| `complete` | `🎉 P R O J E C T   C O M P L E T E 🎉` | |
| `next` | The Next Up block alone | |
| `autopilot` | `━━━ 🤖 A U T O P I L O T ━━━` header line | `--phases N`, `--preview` |
| `discuss` | Summary of what was settled | |
| `survey` | Reports written by the surveyors | |
| `notes` | 🎯🐜🚫🐜💬 steering notes, boxed table with strength bars | |
| `flags` | 📋🐜🚩🐜📋 flags by type | |
| `memory` | Boxed memory-health table, top lessons, recent failures | |
| `graves` | ⚰️ grave markers | |
| `midden` | Recent failures | |
| `shelf` | Parked ideas | |
| `history` | Event timeline | `--limit n` |
| `pause` | 💾🐜⏸️🐜💾 hand-off saved | |
| `resume` | Where he left off, where the restore came from, drift, next | |
| `seal` | 🏺🐜🏺 anthill + `C R O W N E D   A N T H I L L` with the verified / not verified label | |
| `entomb` | ⚰️🐜⚰️ filed in chamber … | |
| `tunnels` | 🕳️🐜🕳️ `TUNNELS — Colony Timeline` | `--here`, `--limit n` |
| `chamber` | One archive opened | `--id <id>` |
| `compare` | Two archives side by side | `--a <id> --b <id>` |
| `maturity` | 👑🐜🏛️🐜👑 named stages, growing anthill, journey bar | |
| `registry` | Projects on this machine | |
| `doctor` | Record health in plain words | |
| `help` | Everyday menu (`--all` for everything) | `--all` |
| `banner` | Any banner in the house look | `--title "<words>"`, `--emoji <e>`, `--inline` |

Every card except `next`, `banner`, `autopilot` and `tree` ends with the Next Up block where one
applies. Next Up names `/aether-swarm` when the last check left problems.

## The project's checks: shown first, run in one call, nothing remembered

No `colony check …` form is on the list of verbs that run without a permission question except `check plan`, which is
read-only. `check set` is asked about too, because it writes shell text that runs later. `colony evidence [--phase N]`
reads the stored results (the same list as `check list`) without a question. Every `colony check run` — `--all`, `--only …` or free-form — is
asked about by Claude Code's own permission question. Whether it asks again next time is the owner's own "don't ask
again" answer there. The program keeps **no approval record of any kind** and grants nothing; the guard never answers `allow`.

The read-only shell looks allowed without a question are `git log`, `git status`, `git diff`, `git ls-files` and `ls`.
The guard asks when a git command's text contains `--output` (or the shortened `--outpu`), `--no-index` or `--ext-diff`
(any letter case), because those turn a look into a write or into running another program.

## The four hard stops — where each one really lives

*Reconcile note for the `colony-hard-stops` skill: its line "The program's guard (`colony guard`)
catches these four by itself" is no longer true and should be aligned with this section.*

| Hard stop | What holds it | How |
|---|---|---|
| A real secret into git history | git **pre-commit hook** | `colony setup` (and `setup --update`) installs it in the repository's shared `.git/hooks/pre-commit`. It runs `colony precommit`, which scans the staged files themselves, so it works however the commit was typed. An existing shell hook is kept and ours is chained in front of it. Any other existing hook, or a project that keeps hooks in its own folder (`core.hooksPath`), is left untouched: setup returns `secret_check{state:"not installed",reason}`, raises a flag, and the setup, status and doctor cards say commits are NOT checked. |
| Push / publish / spend | Claude Code's own permission question | `permissions.ask` entries in `settings.fragment.json`, merged into the project's `.claude/settings.json` by the installer (added to the owner's own list, never replacing it). |
| Deletion that cannot be undone | Claude Code's own permission question | Same list (`rm -rf`, `git reset --hard`, `git clean`, `find … -delete`, …). Bare `rm <file>` is deliberately not on it. |
| Writing outside the project | `colony guard` | Exact for the Write / Edit / NotebookEdit tools (real path, links followed). For Bash, one cheap look: an absolute or `~` path outside the project and temp folders, next to a write-ish word → ask. |

**Said plainly (also printed by `colony doctor` as `guard`, and on its card):** the guard is a
seatbelt against accidents by a cooperative assistant, not a wall against a hostile one. It reads
command text with no understanding of shell grammar. Not caught by it: commands wrapped in
`sh -c "…"` or `eval`, paths written with `$HOME` or `../`, and argument forms such as
`git -C x push` (which a `git push` permission entry does not match either). The walls are the
pre-commit hook and the owner's own permission settings.

**Shared lessons, said plainly:** where a lesson came from (`owner`, a helper's name, `unknown` when nothing was passed) is the assistant's own report, and the program does not track who confirmed it. The real control is that the owner sees each lesson's own words on the seal tick list before anything is shared; nothing reaches the shared lessons without an id he ticked.

`colony setup` now also returns `secret_check{state: installed|chained|not installed|no git, reason?, file?}`;
`colony doctor` returns `secret_check` and `guard` (the honest note).

## Further verbs

| Invocation | What it does |
|---|---|
| `colony seal --dry` | Reports `verified`, `label`, `unverified[]` and changes nothing (`changed:false`). |
| `colony seal [--word "…"] [--promote ids] [--achievement "…"]` | `--achievement` is written into the seal page. **Any flag seal does not know → `ok:false, changed:false`, nothing sealed.** |
| `colony entomb [--name "…"]` | **Any flag entomb does not know → `ok:false, changed:false`, nothing filed or cleared.** |
| `colony doctor --fix [--undo]` | Repairs unreadable or missing records behind a backup in `.colony/backups/`; `--undo` puts the backup back. `fixed[]`, `backup`, `rejected[]`. |
| `colony doctor --clean [--preview] [--undo] [--keep id,…]` | Removes leftover test items (notes, lessons, flags) behind a backup. `items[{record,id,text}]`, `total`. |
| `colony playbook <name> [--text]` | Prints one shipped playbook (`build-prep`, …), command (`aether-quick`, …) or technology guide (`django`, …) from the installed copy in the Aether home (`assets/`), read through the one checked path (a link is never followed). Works in any folder and changes nothing (no lock, no record). `--text` prints just the text. `colony playbook helpers` lists the helper types that ship: `types[{name, model, installed, leaf_installed}]`, `count`, `installed`, `leaf_copies` (read-only; `installed` is looked up in the home `.claude/agents/aether-colony/`). Replaces `colony setup --update`, which no longer exists: nothing of Aether's is laid into a project any more. |
| `colony report save <kind> -` / `colony report list [--kind k]` | Stores a report under `.colony/reports/` (kinds `dream` → `dreams/`, `oracle` → `oracle/`) and writes an event. `path`. |
| `colony phase start [N] [--pattern "…"]` | Also records `save_point` (a git commit of the files as they are, kept under `refs/aether/phase-<key>`; the working tree, index and branches are not touched). |
| `colony phase rollback N [--preview]` | Puts the files back as they were at phase start. Only on the owner's typed command. `would_restore[]`, `new_files_left[]` on preview; `restored[]`, `new_files_left[]` (new files are left in place and listed, never removed; see the Lane R note at the end) — formerly `removed[]`, `left_alone[]`, `undo_ref` otherwise. The files as they were just before are kept under `undo_ref`. If any file cannot be put back it stops there and deletes nothing. |
| `colony phase advance [N] --anyway` | Advances with the honest label (`not checked`, `check failed`, …); returns `anyway:true`. Advance never refuses without it either; the flag records that the owner chose to. |
| `colony check run --job "…"` | A check for a quick job with no phase (`phase:null`, `job`). |
| `colony check list [--phase N]` | `checks[]`. |
| `colony spawn open --swarm N [--model m]` | One grant for N helpers: `swarm_id`, `count`, `helpers[{name,label,agent,line}]`, `summary` ("🐜 Swarm of N scouts sent"). Outside the 4 / 2 nesting budget; members cannot send helpers. |
| `colony spawn close <name> --status ok|completed|fail|failed|blocked` | Same as `--ok` / `--fail`. |
| `colony spawn hook start|stop` | SubagentStart / SubagentStop hooks; keep `live.json` for the status line. Silent. |
| `colony card spawn-plan [--cast 1.2=watcher,…] [--watcher]` | Shows each helper's real caste; reserves the names it shows. |
| `colony plan show` | Also `final` (yes/no), `stop_reason` (`target|stall|cap|accepted`), `gaps[]`, `delta`, `target`, `cap`, `rounds`, `history[]`, `sealed`, so a planning loop can resume after `/clear`. |
| `colony plan save --accept` | Marks the plan final without adding a round. |
| `colony plan skip N [--reason "…"]`, `colony plan task <id> --status done|doing|todo` (or `--done` / `--doing`) | Skip a phase; tick a task box. |
| `colony note add … [--ttl 2d|12h] [--pin]` | `expires`. Also `note pin|rearm|tune <id> --helped|--did-not`, `note export [file]`, `note import <file>`. |
| `colony pref add|list|drop`, `colony pref set <key> <value>`, `colony pref get <key>` | Machine-wide preferences. `stress_test` (`on|off`, default off) is returned by `pref list` and by `colony brief`. |
| `colony resume` | Also `damaged`, `hand_edits[]`. A record that cannot be read is reported and left for repair; nothing is written over it. |
| `colony tunnels list` | Also `hub{lessons,projects,queen,path}` and a `summary` per chamber. |
| `--file -`, `-` as text | Reads standard input (`charter save`, `plan save`, `decision add`, `survey save`, `report save`). `@path` reads a file. **A file is read only from inside the project or the system's temporary folders (links followed first); anything else answers `ok: false` with a plain reason and exit code 1.** Charter `notes` may be objects `{type,text,reason}`. |

Extra castes in the name and emoji table: `advocate`, `challenger`, `sage` (also as `council-…`),
`critic`, `dreamer`, `porter`, `medic`, `fixer`, `surveyor`, `route-setter`.

Extra cards: `council`, `watch`, `replay`, `run-summary`, `check`, `swarm`, `oracle`, `chaos`,
`archaeology`, `hygiene`, `dream`, `interpret`, `porter`, `castes`, and `report` (a banner, a body
passed on standard input or `--file -`, then Next Up). Cards `phase`, `help`, `notes`, `flags`,
`history` and `midden` take bare words (`card phase 2`, `card phase list`, `card help all`) and
ignore words they do not use.

## Checking the instruction files against this contract

`node thin/lint.mjs` reads every `colony …` call in `thin/commands`, `thin/playbooks`,
`thin/agents` and `thin/skills` and exits 1 if one uses a verb, sub-verb, card or flag the program
does not know. Flags are checked against everything the program reads, not verb by verb.
`decision add` is exempt from the flag check: its extra labelled fields are stored as data.

## Checks, times, pause and resume (see `test/checks-and-times.test.mjs`)

| Invocation | What it does |
|---|---|
| `colony charter save --draft [--file <charter.json>]` | Saves the proposal as a draft only (`pending:true` in `charter show`); nothing is the goal and no note is in force. `card:"proposal"`. A second `--draft` is a revision (`revision` counts up). |
| `colony charter save --approve` | Turns the saved draft into the charter exactly as it stands (nothing is passed in). `ok:false` when no draft is waiting. |
| `colony charter save --cancel` | Drops the draft. `cancelled`. |
| `colony card proposal` | The whole proposal (banner, earlier projects here, Charter, Context, suggested notes) ending `Reply: approve · edit <what to change> · cancel`. Never cut. |
| `colony next` | New stage `charter waiting for approval` → `/aether-init`. |
| `colony check run` | Runs ONLY entries of the saved list: `--all`, or `--only <label> [--files <paths>]` (plus `--phase`, `--job`, `--timeout`). The form `-- <command>` (and `--cwd`, `--label`) is gone: `ok:false, ran:0`. `--files` must be plain paths inside the project and are handed to the command as separate arguments, never as shell text. |
| ~~`colony check set`~~, `.colony/checks.json` | **Removed.** No list is stored. `check plan` and `check run` detect the commands fresh from the project's own files every time (package.json scripts, go.mod, Cargo.toml, pytest). A leftover `checks.json` is never read. With nothing detected: `check plan` says so, `check run` answers `ok:false, ran:0`, and a built phase's `detail` is `no check command found in this project`. The sub-verb (`plan`, `run`, `list`) must come straight after `check`; a flag in front of it is refused. |
| `colony card checks` | The project's exact check commands and one sentence: `The first time Aether runs these, Claude will ask. Choose "Yes, and don't ask again" if you are happy for them to run without asking.` Aether stores no answer and writes no settings. |
| `colony doctor` | Also `checks_unasked`: read-only, the settings line (if any) that currently lets `colony check run` through without a question; shown on the doctor card. Never flagged, never changed. |
| `colony check plan [--phase N]` | Also `asks`, `before_run`, `before_builders`: the sentence to print before a run, showing the same text Claude Code's box will show and that he may choose "Yes, and don't ask again"; `null` when his own Claude settings already let check runs through (read-only look). |
| `colony seal --dry` | Also `why[]` (one plain sentence per unverified phase), `check_with` (the command that would check it), `ask`, `card:"seal-ask"`. |
| `colony card seal-ask` | The question that comes BEFORE an unverified close: what is not verified, the command that would check it, `Close anyway as not verified?` / `Reply: yes · no`. Writes nothing. |
| `colony card seal` | Verified: the anthill and `C R O W N E D   A N T H I L L`. Not verified: a plain `P R O J E C T   C L O S E D` card with the whole label — no anthill, no crown, no "final form". |
| `colony setup` | Also returns `old_rules[]` (files under `.claude/`, or `.claude/rules/` one or two folders down, that still name `/ant-…` commands). Flags it raised from a condition are resolved by themselves when the condition is gone. |
| `colony setup` (linked folder) | The project is always worked in by its real path. When the path typed (`AETHER_TYPED_PATH`, `--project`, `COLONY_PROJECT`) differs, `typed_path` is returned and the setup card prints the real folder. |
| `colony setup --set-aside-old-rules` | Moves those files whole into `.colony/set-aside/<today>/<same path>`; never deletes, never overwrites, never follows a link. `set_aside[{from,to}]`, `left_alone[]`. |
| `colony setup --set-aside-old [--settings-removed <text>]… [--settings-backup <.claude/settings…>]…` | Run by the installer (/aether-lay-eggs and /aether-update) for a project. Moves everything an OLDER Aether left under `.claude/` — the files on the TypeScript-era list `.claude/aether-installed.json` (and that list), `commands/aether-*.md`, `commands/ant-*.md`, `commands/ant/`, `agents/aether-*.md`, `agents/ant/`, `skills/aether-*`, `rules/aether-*.md` and rules files that name `/ant-…` commands — whole into `.colony/set-aside/<today>/<same path>`. The earlier per-project copies of the commands, helpers, skills, playbooks and guides (the files on `.claude/aether/installed.json`) ARE moved, but only a file still byte-for-byte what the installer wrote (it hashes to the list's fingerprint, compared now); one he edited stays, is named in `kept_edited[]`, and keeps the list in place; the list itself moves once no edited copy is left. a link is never followed or moved; a folder left empty is removed. Writes `RESTORE.md` (how to put each thing back) and `set-aside.json` there. The two flags are the installer's own account of what it took out of the settings file, written into the note: this program never reads or writes settings. Safe to run twice (the second run finds nothing). `set_aside[{from,to}]`, `left_alone[]`, `settings_removed[]`, `changed`, `folder`, `restore_note`. |
| `colony card discuss [--page n]` | Every area is always shown; answers that do not fit run on to further pages (`📄 Page 1 of N`). |
| `colony card tree --all` | The helper tree for the whole run (autopilot prints it once at the end). |
| `colony entomb` | Only **pinned** steering notes travel on to the next project (never-do notes no longer do). |
| `colony guard` | (1) asks about a hand edit (Write/Edit tools) of anything under `.colony/`, whatever the letter case, except the working folders `inbox/`, `reports/`, `oracle/`; (2) for Aether's own helpers only (hook input `agent_type` starting `aether-`), answers `deny` — no question reaches the owner — to a raw shell search (`grep`, `find`, `cat`, `git -C`, `git grep` …) or a raw test/check command, with the tool or `colony check run --only …` form to use instead. It has no rule about `colony check run` and still never denies the owner's own chat. |

**Verified** now means: there is a plan, and every phase that was not skipped passed the whole check list and was then
advanced with the label `checked`. A phase that is built — even with passing checks — but not advanced is not verified.
Labels: `verified` · `not verified: phase 1` · `not verified: phases 1, 3` · `not verified: there is no plan` ·
`not verified: every phase was skipped`. No screen cuts the label.

Times on screens are the machine's local time (`2026-12-25 20:35`), never UTC; archive folder names use the local date.

## Installer and settings changes (see `test/installer-and-status.test.mjs`)

| Verb / card | What changed |
|---|---|
| `colony <verb> --help` (also `-h` straight after the verb; for `check`, the word anywhere on the line) | Prints a short usage and runs, reads and writes **nothing**, exit 0. `colony check --help`, `colony check run --help` and `colony check list --help` are on the no-question list, so a stray probe raises no box. The instructions tell Claude never to probe: every call it needs is written out. |
| `colony card check-notice` | One `🧪` sentence for BEFORE a check run Claude Code will ask about: the exact commands and "Claude will ask the first time; choose "Yes, and don't ask again"…". Prints nothing when no box will appear (the owner's settings already allow check runs) or the project has no check command. Read-only. |
| `colony card autopilot` | Carries the same `🧪` sentence under its header (not in `--preview`), so `/aether-run` announces the checks before its first helper. |
| `colony card <name> --json` | Also `drawn`: how many lines the card had before the 25-line cap. A card whose layout fits has `drawn` ≤ 25 (`test/screens.test.mjs` holds every card to that on a busy project). |
| `colony card proposal` | Holds to 25 lines by shortening the supporting parts in a fixed order (context, earlier projects, vision / governance / goals, note reasons). The Intent, every note and the Reply line are never cut. |
| `colony tunnels …`, cards `tunnels`, `chamber`, `compare`, `proposal`, `entomb` | An archive's outcome is worked out from the plan saved inside it each time it is shown; the archive is never rewritten. An archive filed as "verified" whose own plan shows a phase never checked and moved on reads `not verified: phase N`, with no crown and no milestone; `stored_outcome` carries the label it was filed with, and the chamber card says so in one line. Evidence can only take "verified" away. An archive that is not verified shows no milestone (trophy) name anywhere. |
| `colony setup --settings-check`, `colony doctor`, cards `doctor`, `checks` | The line about the owner's own "don't ask again" answer is neutral: `check runs are allowed without asking — your choice (<file>: <entry>)`. Nothing is warned about or flagged. |
| `install.mjs` | No warning about that answer; its result carries `check_runs` (the same neutral sentence, or `Claude asks before they run`) and `pruned_ask`. It records the "always ask" lines it added in `.claude/aether/settings-entries.json` and, on a later install, removes those it no longer ships (plus the four `colony check set` / `colony checks allow` lines written by builds from before that list existed). A line the owner wrote is never on the list and is never removed. |
| `colony notice` | For Claude Code's UserPromptSubmit hook (a sixth hook in `settings.fragment.json`); never run by Claude. Reads the hook's JSON on stdin. When the owner has just sent `/aether-run`, `/aether-continue` or `/aether-build` (not `--preview`), a phase is still unfinished and Claude Code is going to ask about check runs, it answers `{systemMessage: "🧪 Aether is about to run this project's own checks: … — Claude will ask the first time; …", hookSpecificOutput.additionalContext}` so the sentence is on his screen before the first box. Otherwise prints nothing. Writes nothing. |
| `colony card tunnels [--here] [--page n]` | Five whole archives a page (an entry is never cut); `Page 1 of 3 — 6 older: /aether-tunnels page 2`. Numbers carry on across pages and are the numbers that open an archive. `--limit n` caps how many are listed in all. |

## Research and review helpers: oracle, swarm, council, dream, chaos, archaeology, organize (see `test/research-helpers.test.mjs`)

| Verb | What changed |
|---|---|
| `colony notice` | Also shows the **opening banner** of `/aether-council`, `/aether-oracle` (not `status|stop|resume|promote`), `/aether-dream`, `/aether-chaos <target>`, `/aether-archaeology <target>`, `/aether-organize`, `/aether-interpret` and `/aether-swarm "<problem>"` the moment he sends the command. These commands begin with a question or a helper sent into the background, and text Claude writes before either is folded away where he cannot see it. Claude is told not to draw that banner again. |
| `colony card banner --title "A — B"` | A part after the dash written in capitals is spaced out too (`O R A C L E   A N T — R E S E A R C H   W I Z A R D`); an ordinary-case subtitle stays as written. |
| `colony card welcome`, `colony card status` | `💭 6 dreams waiting — latest: "…" — /aether-interpret`: dream journals under `.colony/dreams/` that no decision in area `dreams` names yet. Gone once `/aether-interpret` has recorded its decision. |
| `colony phase start` | Also `dreams_waiting` (that same line, or null) so the build can say it before a phase builds. |
| `colony phase built` | Also `tidy` (or null): `big_files[{file,lines}]` — code files this build changed that are now over 300 lines; `crowded[{folder,new_files}]` — folders that gained more than 10 new files; and the nudge `line`. Measured, a nudge only. |
| `colony guard` | `.colony/dreams/` and `.colony/swarm/` join the working folders a helper may write by hand without a question (the dream journal; the swarm's before-copies). |

- `colony savepoint make --job <id>` — keeps every file as it stands under a private git ref (`refs/aether/job-<id>`); changes no file, index, branch or stash. Returns `save_point`, `line`. Not a git project: `save_point: null`.
- `colony pref set stress_test on|off` is switched by `/aether-chaos on|off`; `colony brief` returns `stress_test`.
- `colony savepoint restore --job <id> --files <file> [--files <file> …] [--preview]` and `colony phase rollback N [--preview]` are ONE function (`rollBack` in `store.ts`) and do exactly two things. (a) Files that existed at the save point **and git tracks** are put back with `git restore --source=<save point> --worktree -- <files>` (names from a `-z` listing, `GIT_LITERAL_PATHSPECS`, every git answer checked). (b) Files created since the save point are **not moved or deleted**: they come back in `new_files_left[]` and `new_files_line` ("These new files were left in place: …"), and the instructions ask the owner once whether to remove them — an ordinary deletion he can see. Nothing is renamed, set aside or removed by the program. The save point is the git ref (`refs/aether/job-<id>`, `refs/aether/phase-<key>`); a record (`savepoint.json`, the plan's `save_point`) that disagrees with the ref is refused. Anything `protectedPath` (`util.ts`: real path by the system resolver and the name as written, capitals and accent forms folded) flags is skipped and listed in `skipped[]`: `.git`, `.colony`, `settings*.json` under any `.claude` folder at any depth, a `.claude` folder, any folder, anything outside the project. Untracked files that existed are not touched (`not_tracked[]`). Returns `restored[]`, `line`, `not_put_back_line`, `undo_ref` (the files as they were just before). `would_remove[]` / `removed[]` no longer exist.

## Upgrading: a project that still carries an older Aether

| Call | What changed |
|---|---|
| card `setup` | When something was set aside: one line, `📦 Older Aether set aside, nothing deleted: 63 commands, 56 helper files, 1 rules file, 1 list file, 15 old settings entries — to put any back see .colony/set-aside/<date>/RESTORE.md`. While the chat's own environment still names the old program (`AETHER_CLI` / `AETHER_CONFIG` are set: the chat was opened before the set-up), one more line: `🔁 This chat still has the older Aether loaded: start a new chat in this folder before the next command.` |
| `colony tunnels list [--here]`, cards `tunnels`, `chamber`, `compare`, `proposal` | This project's TypeScript-era store is found by any one of: the store's record names this folder; the project's `.aether/engine-owner.json` and the store's `state/engine-project.json` carry the same `project_id`; the store is named after the folder. The whole-machine list is this project's archives first (newest first), then the other projects' (newest first), so a number means the same archive on both lists and opens that archive. An older record's own outcome word is shown in plain words; one that was closed by force or left unfinished (`forced_incomplete`, `forced-unverified`) reads `not verified: closed before it was finished` and carries no milestone and no crown. |
| card `chamber` | A machine time on an old archive's finish page (`2026-12-25T19:50:31.896Z`) is drawn in the owner's own clock. The archive is not rewritten. |
| card `status` | When a closed project's extra line would push a line of facts off the screen, the empty spacing lines give way first. |
| card `proposal` | On the one-line "Earlier projects here:" form, goals that would be cut to the same words show their endings instead (and a number if even those match). |
| the working-folder fingerprint (`check run`, `phase`, `seal`, save points) | Leaves out what the installer itself writes: every earlier per-project copy that still hashes to the fingerprint on `.claude/aether/installed.json` (and that list), the `.claude/aether/` folder, `.claude/settings.json`, `.claude/settings.local.json` and the `…before-aether…` backups. Running the set-up again mid-project no longer makes a check read "files changed after the check ran". Any other file under `.claude/` still counts. |
| `install.mjs <project> --home <home>` | Settings: only an older Aether's own entries are taken out (hooks and a status line that run the old launcher, `AETHER_*` settings other than `AETHER_COLONY_HOME`, the old folder on `PATH`, the old plugin and its source); the file is backed up under a fresh name first, and only when it changes. The same for `.claude/settings.local.json`, which is otherwise never written. Then `colony setup --set-aside-old`, then `colony setup --update --force`. A second run changes nothing. Output adds `older_aether{settings_removed[], settings_backups[], files_set_aside, left_alone[], restore_note}` and `settings_changed`. |
| `install.mjs --personal <home> --update` | After a cutover: refreshes `bin/`, `assets/`, `install.mjs`, `package.json`, `settings.fragment.json` and the personal loader from the source. The first backup, `restore.sh` and every record are untouched. Refuses the real home without `--real`, and a home that was never cut over. |
| the personal `/aether-lay-eggs` loader | Runs its one script as the command is read (a `!` line), not as a tool call: a chat opened under an older Aether refuses every tool call that is not its own. The script always exits 0 and always prints a sentence. |

## Decisions about the finish and shared memory

- `colony spawn close <critic> --advice "<point>"` (repeatable; honoured only for a helper opened as a critic) keeps the Critic's advice as a lesson of category `critic advice`. `colony seal --dry` lists it in `candidates` with `critic: true`, `group: "tick one by one"`; it is shared only through `--also`. `suggest_universal[]` = shared lessons seen in 5 or more projects (counting this one); `--universal <ids>` is the owner's tick that marks one as for every kind of project.
- Helper voice: each agent file has `voice: "<one short line>"` and a `<voice>` block; `spawn open` prints that line once under the first spawn of a type in a phase. Display only.
- **Ruled out, by the owner's pick:** helpers rewriting their own job descriptions (a helper's mistake or a poisoned page could change later helpers for good); automatic promotion of a pattern after five projects (only a suggestion, the owner's tick decides); a memory that runs in the background all the time (nothing in this design runs unattended; the chat-opening card already brings back the project, plan, open flags and git changes); a reputation league table for notes (notes already strengthen and fade).

## Shared copy (global install) — one place, every folder

`node thin/install.mjs --personal <home> [--update]` lays Aether's commands (`~/.claude/commands/aether-*.md`), skills (`~/.claude/skills/colony-*`, and the two loader skills) and helper definitions (`~/.claude/agents/aether-colony/colony-*.md`, each also as `colony-*-leaf.md`) ONCE in the home `.claude` folder. It never writes `~/.claude/settings.json`. Every file it lays is recorded with its hash in `<Aether home>/global-manifest.json`; `--update` replaces and removes exactly those files, only while they are unchanged, and leaves (and names) a file he changed or one that is not on the list; the way-back script removes exactly those. The playbooks and technology guides stay in `<Aether home>/assets/` and are read with `colony playbook`. Helper types are named `colony-<caste>` (the old Go-era Aether's `aether-<caste>` helpers in `~/.claude/agents/ant/` are not touched and keep working). Every shared command begins with a one-line "not set up in this folder" check. A project's own part is its `.claude/settings.json` entries, written by `/aether-lay-eggs` or `/aether-update`; `colony card status` and the welcome card say, in one line, when the settings shipped with the installed Aether hold lines the project's lacks.
