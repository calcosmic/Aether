// Bundles src/main.ts into the one runnable file bin/colony.mjs (committed, so installing needs no build).
// esbuild is borrowed from any node_modules already on this machine: set ESBUILD=<path> to choose one.
import { execFileSync } from 'node:child_process';
import { existsSync, chmodSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
// Only an esbuild you name (ESBUILD=<path>) or one installed in this folder is used: nothing is picked up from shared temporary folders.
const candidates = [process.env.ESBUILD, join(root, 'node_modules/.bin/esbuild')];
const esbuild = candidates.find((p) => p && existsSync(p));
if (!esbuild) { console.error('No esbuild found. Run with ESBUILD=<path to an esbuild binary>, or npm install esbuild in this folder.'); process.exit(1); }
const out = join(root, 'bin/colony.mjs');
execFileSync(esbuild, [join(here, 'main.ts'), '--bundle', '--platform=node', '--format=esm', '--target=node20',
  '--banner:js=#!/usr/bin/env node', `--outfile=${out}`, '--log-level=warning'], { stdio: 'inherit' });
chmodSync(out, 0o755);
// The list of record-keeper verbs Claude Code may run without a question is written from the program's own verb table,
// so it cannot drift. `check` is never on it: it runs a command of the project's own, which the owner is asked about.
const frag = join(root, 'settings.fragment.json'); const settings = JSON.parse(readFileSync(frag, 'utf8'));
const help = JSON.parse(execFileSync('node', [out, 'help', '--json'], { encoding: 'utf8' }));
// Read-only looks a helper sometimes needs the shell for. Each is one narrow command; none is a blanket git or shell grant.
const READ_ONLY = ['git log', 'git status', 'git diff', 'git ls-files', 'ls'];
// Of `colony check`, only `check plan` is listed: it is read-only. `check set` writes shell text that runs later and `check run` runs it, so neither is.
settings.permissions.allow = [...help.no_question, ...help.no_question_parts].flatMap((v) => [`Bash(colony ${v})`, `Bash(colony ${v} *)`]).concat(READ_ONLY.flatMap((v) => [`Bash(${v})`, `Bash(${v} *)`]));
settings.permissions.ask = settings.permissions.ask.filter((e) => !/colony check(s)? /.test(e) && !/colony checks?\)/.test(e)); // nothing of ours about checks is on the ask list: check runs are simply not on the allow list
writeFileSync(frag, JSON.stringify(settings, null, 2) + '\n');
console.log('built ' + out);
