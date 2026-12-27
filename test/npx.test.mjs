// `npx aether-colony`: the one-line way in. It must install into an empty home, update on a second run, add Codex, and take
// everything away again, and the published package must carry every file the installer needs.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { here } from './helper.mjs';

const root = path.join(here, '..'); const made = []; after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = (n) => { const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), n))); made.push(d); return d; };
const listing = (dir) => { const out = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else out.push(path.relative(dir, p)); } }; walk(dir); return out.sort(); };

test('the package as published (only its "files") installs, updates, adds Codex and uninstalls, leaving the home as it was', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')); assert.equal(pkg.private, undefined, 'it can be published'); assert.deepEqual(pkg.bin, { 'aether-colony': 'bin/aether-colony.mjs' });
  // a copy holding ONLY what the package ships, so a file the installer needs but "files" leaves out fails here
  const shipped = tmp('colony-pkg-'); for (const f of [...pkg.files, 'package.json']) { assert.ok(fs.existsSync(path.join(root, f)), `${f} is listed and exists`); fs.cpSync(path.join(root, f), path.join(shipped, f), { recursive: true }); }
  const home = path.join(tmp('colony-npx-'), 'home'); fs.mkdirSync(path.join(home, '.claude'), { recursive: true }); fs.writeFileSync(path.join(home, '.claude/settings.json'), '{"his":"settings"}\n'); const before = listing(home);
  const run = (...args) => spawnSync('node', [path.join(shipped, 'bin/aether-colony.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, AETHER_INSTALL_HOME: home } });
  const first = run(); assert.equal(first.status, 0, first.stderr + first.stdout); assert.match(first.stdout, /Aether is installed for Claude Code\./); assert.match(first.stdout, /\/aether-lay-eggs/);
  assert.ok(fs.existsSync(path.join(home, '.claude/commands/aether-status.md'))); assert.ok(fs.existsSync(path.join(home, '.local/share/aether-colony/bin/colony.mjs'))); assert.equal(fs.readFileSync(path.join(home, '.claude/settings.json'), 'utf8'), '{"his":"settings"}\n', 'his settings file is not touched');
  const status = spawnSync('node', [path.join(home, '.local/share/aether-colony/bin/colony.mjs'), 'help'], { encoding: 'utf8', env: { ...process.env, AETHER_COLONY_HOME: path.join(home, '.local/share/aether-colony') } }); assert.match(status.stdout, /the Aether record-keeper/, 'the installed program runs');
  const second = run(); assert.equal(second.status, 0, second.stderr); assert.match(second.stdout, /Aether is up to date for Claude Code\./);
  const cx = run('codex'); assert.equal(cx.status, 0, cx.stderr + cx.stdout); assert.match(cx.stdout, /installed for the Codex CLI/); assert.match(cx.stdout, /\$aether-lay-eggs/); assert.ok(fs.existsSync(path.join(home, '.agents/skills/aether-status/SKILL.md')));
  assert.match(run('codex').stdout, /up to date for the Codex CLI/);
  const gone = run('uninstall'); assert.equal(gone.status, 0, gone.stderr + gone.stdout); assert.ok(!fs.existsSync(path.join(home, '.claude/commands/aether-status.md'))); assert.ok(!fs.existsSync(path.join(home, '.agents/skills/aether-status')));
  assert.deepEqual(listing(home).filter((f) => !f.startsWith('.local/share/aether-colony-restore/')), before, 'nothing of Aether is left but its own restore folder');
  assert.match(run('uninstall').stdout + run('--help').stdout, /npx aether-colony/);
});
