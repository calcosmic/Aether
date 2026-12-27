#!/usr/bin/env node
// What `npx aether-colony` runs: the one-line way in. It calls the installer beside it (install.mjs) for this person's home
// folder, choosing a first install or an update by itself, and says in plain words what happened.
//   npx aether-colony                 install or update for Claude Code
//   npx aether-colony codex           install or update for the Codex CLI
//   npx aether-colony uninstall       take everything away again (runs the restore script the installer wrote)
// Extra flags (for example --retire-old-ant) are handed to the installer unchanged.
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const home = process.env.AETHER_INSTALL_HOME || os.homedir(); // AETHER_INSTALL_HOME: try it in an empty folder first
const colonyHome = path.join(home, '.local/share/aether-colony');
const restore = path.join(home, '.local/share/aether-colony-restore/restore.sh');
const HELP = `Aether — a colony of helper agents for Claude Code and the Codex CLI

  npx aether-colony              install (or update) for Claude Code
  npx aether-colony codex        install (or update) for the Codex CLI
  npx aether-colony uninstall    remove it and put back what it replaced

Then open your assistant in a project folder and type /aether-lay-eggs (Claude Code) or $aether-lay-eggs (Codex).
More: https://github.com/calcosmic/Aether#readme`;

if (args.includes('--help') || args.includes('-h') || args[0] === 'help') { console.log(HELP); process.exit(0); }
if (args[0] === 'uninstall') {
  if (!fs.existsSync(restore)) { console.log('Aether is not installed here, so there was nothing to remove.'); process.exit(0); }
  const r = spawnSync('sh', [restore], { stdio: 'inherit' }); process.exit(r.status ?? 1);
}
const codex = args[0] === 'codex' || (args.includes('--assistant') && args[args.indexOf('--assistant') + 1] === 'codex');
const rest = args.filter((a, i) => !(i === 0 && a === 'codex') && a !== '--assistant' && !(args[i - 1] === '--assistant'));
const already = fs.existsSync(path.join(colonyHome, codex ? 'codex-manifest.json' : 'global-manifest.json'));
const real = home === os.homedir();
const call = ['--personal', home, ...(real ? ['--real'] : []), ...(codex ? ['--assistant', 'codex'] : []), ...(already && !rest.includes('--update') ? ['--update'] : []), ...rest];
const r = spawnSync(process.execPath, [path.join(here, '..', 'install.mjs'), ...call], { encoding: 'utf8' });
if (r.status !== 0) {
  console.error((r.stderr || r.stdout || 'The installer stopped without saying why.').trim());
  console.error('\nNothing was left half-done: the installer changes nothing when it stops. Help: https://github.com/calcosmic/Aether/issues');
  process.exit(r.status ?? 1);
}
console.log(`Aether is ${already ? 'up to date' : 'installed'} for ${codex ? 'the Codex CLI' : 'Claude Code'}.`);
console.log(codex
  ? 'Next: open Codex in a project folder, trust the folder, type /hooks and approve Aether\'s hooks once, then type $aether-lay-eggs.'
  : 'Next: open Claude Code in a project folder and type /aether-lay-eggs.');
console.log(`To remove it again: npx aether-colony uninstall`);
