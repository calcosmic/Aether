# Aether

<p align="center"><img src="assets/banner.jpg" alt="Aether" width="100%" /></p>

<p align="center">
  <a href="https://www.npmjs.com/package/aether-colony"><img src="https://img.shields.io/npm/v/aether-colony?style=flat-square&label=npm" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/aether-colony"><img src="https://img.shields.io/npm/d18m/aether-colony?style=flat-square&label=total%20downloads" alt="total npm downloads" /></a>
  <a href="https://www.npmjs.com/package/aether-colony"><img src="https://img.shields.io/npm/dm/aether-colony?style=flat-square&label=downloads" alt="npm downloads" /></a>
  <a href="https://github.com/calcosmic/Aether/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/calcosmic/Aether/ci.yml?branch=main&style=flat-square&label=checks" alt="checks" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-7B3FE4?style=flat-square" alt="License: Apache 2.0" /></a>
  <a href="https://github.com/calcosmic/Aether/stargazers"><img src="https://img.shields.io/github/stars/calcosmic/Aether?style=flat-square" alt="GitHub stars" /></a>
  <a href="https://github.com/sponsors/calcosmic"><img src="https://img.shields.io/badge/Sponsor-GitHub-%23ea4aaa?style=flat-square&logo=github" alt="Sponsor" /></a>
</p>
<p align="center">
  <img src="https://img.shields.io/badge/helpers-33-purple?style=flat-square" alt="33 helpers" />
  <img src="https://img.shields.io/badge/commands-57-orange?style=flat-square" alt="57 commands" />
  <img src="https://img.shields.io/badge/works%20with-Claude%20Code%20%C2%B7%20Codex-blue?style=flat-square" alt="Works with Claude Code and Codex" />
</p>

Aether turns [Claude Code](https://claude.com/claude-code) or the Codex CLI into a team. A coordinator plans the job, sends specialist AI helpers to build and check it in parallel, and remembers what it learned for next time.

You drive it with a handful of slash commands. A software project runs as a "colony": one helper plans, others build, others check, and a final step closes the project and files it away. Everything it learns is kept in plain files, so the memory survives clearing the chat or starting a new one. You do not need to remember the commands: `/aether-help` lists the everyday ones, and every screen ends with the one to run next.

<p align="center"><img src="assets/ants.jpg" alt="The colony: a coordinator at the centre, with builders, checkers, researchers, planners and other specialist helpers around it" width="640" /></p>

Status: new and lightly proven. It has been tried on a few projects and not by many people, so expect rough edges. Back up anything you care about, and try it on a copy of a project first.

## What it needs

- Claude Code (or the Codex CLI: see "Using it with Codex" below)
- Node.js 20 or newer
- git (the project should be a git repository; Aether sets up a commit check that stops secrets being committed)
- macOS or Linux. Windows is untested. The home folder path must use only letters, digits and `_ . - /` (no spaces).

## Install

```
npx aether-colony
```

(Or clone this repository and run `node install.mjs --personal "$HOME" --real`; it is the same installer.)

This copies the program to `~/.local/share/aether-colony` and the shared commands, helpers and skills into `~/.claude` (every file it lays is listed in `~/.local/share/aether-colony/global-manifest.json`). It writes one restore script and never touches `~/.claude/settings.json`.

To see what it does before pointing it at your real home, give it an empty folder instead:

```
mkdir /tmp/try-aether && AETHER_INSTALL_HOME=/tmp/try-aether npx aether-colony
```

If you also have the older, Go-era Aether installed (its helper files under `~/.claude/agents/ant/`), the installer stops, because two helpers cannot share a name. Add `--retire-old-ant` to move those files aside (they are moved, not deleted, and put back by the restore script). Most people do not need this.

## Update

Run the same command again; it sees the earlier install and updates it:

```
npx aether-colony
```

Then, in each project, run `/aether-update` once to bring its settings level.

## Uninstall

```
npx aether-colony uninstall
```

(That runs `sh ~/.local/share/aether-colony-restore/restore.sh`, the restore script the installer wrote.)

This removes everything the installer laid under your home and puts back any files it replaced. Projects keep their own `.colony/` folders and their entries in `.claude/settings.json`; delete those by hand if you want them gone.

<p align="center"><img src="assets/colony-art.jpg" alt="Helpers building, checking and recording work around the coordinator" width="80%" /></p>

## The first five commands

Open Claude Code in a project folder and type:

1. `/aether-lay-eggs` sets Aether up in this project (once; safe to run twice).
2. `/aether-init "what you want to build"` starts the colony. It scans the project, writes a short brief from your words, and asks you to approve it.
3. `/aether-plan` builds a phase-by-phase plan, in rounds, until it is good enough.
4. `/aether-build 1` builds the first phase with helpers. Or `/aether-run` to build, check and advance through every remaining phase by itself.
5. `/aether-status` shows where things stand and the one command to run next.

After a phase is built, `/aether-continue` checks it with the project's own tests and moves on. `/aether-seal` closes a finished project, and `/aether-help` lists every command.

## Using it with Codex

Aether also works in the Codex CLI. The same commands, helpers and skills are laid for Codex from the same source; nothing is kept as a second copy.

```
npx aether-colony codex
```

This lays skills under `~/.agents/skills`, helpers under `~/.codex/agents`, and adds Aether's hooks to `~/.codex/hooks.json` (entries already there are kept). Every file is listed in `~/.local/share/aether-colony/codex-manifest.json`, and the same restore script takes it all away again. Run it again to refresh it later. You can install for Claude Code, for Codex, or for both.

Then, once per project: open Codex in the project folder, trust the folder when asked, type `/hooks` and approve Aether's hooks (Codex does not run them until you have looked at them once), then type `$aether-lay-eggs` and start a new chat.

What is different from Claude Code:

- **Commands start with `$`, not `/`.** Type `$aether-init`, `$aether-plan`, `$aether-build 1` and so on.
- **Questions arrive as a numbered list in the chat.** Codex has no question box, so Aether asks in plain text and waits for your reply.
- **The safety check refuses where Claude Code would ask.** A Codex hook can allow or refuse but cannot ask you, so anything that would have raised a question (writing outside the project, pushing, publishing, spending money, deleting for good) is refused with the reason. Say yes in chat, or run it yourself.

What the safety check does not cover on Codex. It is a seatbelt, not a wall:

- A command wrapped in `sh -c`, `eval` or a variable, or an edit made by a program the shell starts, can get past it.
- A link inside the project that leads outside it is not followed.
- Only the shell and Codex's edit tool are checked. Web and MCP tools are not.
- A read-only helper is told in words not to change files; Codex cannot take the edit tool away from it.
- The hooks act only in projects Aether itself set up on this machine, and only after you approved them with `/hooks`.
- Codex's own sandbox and approval settings are left as you have them.

## What it writes, and where

- In each project: a `.colony/` folder (the goal, plan, notes, lessons, history, archives), and lines added to the project's `.claude/settings.json` (hooks, a status line, and permission questions for pushing, publishing and spending). A git pre-commit check is added to the repository's hooks. Aether keeps a backup of your settings file before it changes it, outside the project, under `~/.local/share/aether-colony/settings-backups/`.
- In your home folder: the commands, helpers and skills under `~/.claude/commands`, `~/.claude/agents` and `~/.claude/skills` (names start with `aether-` or `colony-`), and the program and cross-project records (project list, shared lessons, preferences) under `~/.local/share/aether-colony/`.

Aether never pushes, publishes or spends money on its own; those go through Claude Code's normal permission question.

## What is in this repository

- `commands/`, `playbooks/`, `agents/`, `skills/`, `library/`: the instruction files Claude reads.
- `src/`: the TypeScript source of `colony`, a small record-keeper program that keeps the files, draws the status screens, and never decides anything. It is built into `bin/colony.mjs`.
- `contract/VERBS.md`: the reference for every `colony` command.
- `install.mjs`: the installer. `test/`: the tests.

## Developing

```
node src/build.mjs          # rebuild bin/colony.mjs (needs esbuild; set ESBUILD=/path/to/esbuild)
node lint.mjs               # check the instruction files agree with the program
node typecheck.mjs          # type-check (needs tsc; set TSC and TYPE_ROOTS)
npm test                    # run the tests, one file at a time
```

## Licence

Apache-2.0. See `LICENSE`, and `DISCLAIMER.md` before you rely on it.

## The earlier Aether

Before version 6, Aether was a Go program (and, before that, a set of shell scripts) with `/ant-…` commands. That code is no longer on the main branch. It is kept whole in this repository's history: the tag `last-go-version` is its final state, and its published releases and the older `aether-colony` versions on npm (for example `npx aether-colony@1`) still work as they did. It gets no further updates.

<p align="center"><img src="assets/logo.jpg" alt="Aether logo" width="90" /></p>
