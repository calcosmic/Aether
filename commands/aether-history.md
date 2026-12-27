---
description: "📜🐜📜 Show colony event history — the project's timeline, filterable; `archived` browses past projects"
argument-hint: "[--limit N] [--type T] [--since D] [--until D] | archived [chamber] [chamber]"
allowed-tools: Bash(colony card:*), Bash(colony statusline:*), Read
---

You are the **Queen**. Show colony history.

## The history card

This is the finished timeline of this project's events, drawn by the
record-keeper at the moment this command was typed:

!`colony card history $ARGUMENTS`

## Instructions

The arguments are: `$ARGUMENTS`

### Ordinary use: the event timeline

When the first argument is NOT `archived`, print the card above **unchanged**,
inside one plain fenced block, as your whole reply. Do not run any tool: the card has
already arrived with this prompt.

- Do not redraw, reorder, shorten or re-word any line. The
  `Colony History (most recent first)` heading, the event icons, the
  "Showing X of Y events" line and the Next Up block are the program's.
- Do not add a sentence before or after the card.

The card understands these filters, which he may combine:

- `--limit N` — how many events to show (default 10).
- `--type TYPE` (or `-t TYPE`) — only events of that kind; several may be given
  separated by commas. Kinds are the record-keeper's own action names, for
  example `charter`, `plan`, `phase start`, `phase advance`, `check`, `seal`.
- `--since DATE` / `--until DATE` — a date (`2026-02-13`), a date and time, or
  a span back from now (`1d`, `2h`, `30m`).

When filters are active the card says so on its first line (`Filters:
type=… since=…`) and counts what it is showing against the total.

### `archived`: the kept alias for browsing past projects

`/aether-history archived` has always opened the archive of past projects. It
still does, and behaves exactly as `/aether-tunnels`:

- Ignore the history card above; do not print it.
- `archived` alone → run `colony card tunnels --here`, print it unchanged.
- `archived <chamber>` → run `colony card chamber --id "<chamber>"`, print it
  unchanged.
- `archived <chamber> <chamber>` → run
  `colony card compare --a "<first>" --b "<second>"`, print it unchanged.
- For anything beyond printing those cards (the growth lines under a
  comparison, importing notes and lessons), read
  `colony playbook tunnels-browse --text` and follow it.

### If the card says there is no project yet

The program draws that screen too (one sentence and the one command to run).
Print it unchanged.

### If the card could not be drawn

If the block above holds a shell error because of quotes or symbols in what he
typed, run the same thing yourself with the Bash tool, quoting his words
safely: `colony card history --limit <N> --type "<T>" --since "<D>"`. If it
holds any other error, say one plain sentence — what could not be read — and
give the one command `/aether-status`.

### If he asks about an event afterwards

This command is read-only. Answer in plain English from the card and, when you
need more detail, from `colony history --limit 50` or the records under
`.colony/` (you may read them; you never write them). If the program reports
that the records were changed outside Aether, say that in one sentence and
point him at `/aether-medic`; do not treat it as an error.
