// The cutover for one home folder (install.mjs --personal), against a throwaway home: what it replaces, what it never
// touches, that a brand-new folder then starts the NEW build, and that the one restore script puts every byte back.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { here } from './helper.mjs';

const inst = path.join(here, '..', 'install.mjs'); const made = []; after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
// Every file and folder under a home, with contents, mode and modified time — what "exactly as it was" means.
function picture(dir) {
  const out = {}; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const p = path.join(d, e.name); const st = fs.lstatSync(p); const rel = path.relative(dir, p);
    if (e.isDirectory()) { out[rel + '/'] = 'dir'; walk(p); } else out[rel] = `${createHash('sha256').update(fs.readFileSync(p)).digest('hex')} ${(st.mode & 0o7777).toString(8)} ${Math.floor(st.mtimeMs / 1000)}`; } };
  walk(dir); return out;
}
function fakeHome() {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'colony-cutover-'))); made.push(base); const H = path.join(base, 'home'); const w = (rel, text, mode) => { const f = path.join(H, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); if (mode) fs.chmodSync(f, mode); fs.utimesSync(f, new Date('2026-11-01T10:00:00Z'), new Date('2026-11-01T10:00:00Z')); };
  w('.claude/commands/aether-lay-eggs.md', "---\ndescription: old\n---\nRun exactly: `'/old/aether-ts' lay-eggs --project \"$PWD\"`\n"); w('.claude/commands/aether-status.md', 'old status\n', 0o600); w('.claude/commands/my-own.md', 'his own command\n');
  w('.claude/agents/aether-builder.md', 'old builder\n'); w('.claude/agents/his-agent.md', 'his agent\n'); w('.claude/skills/aether-old/SKILL.md', 'old skill\n'); w('.claude/skills/aether-old/extra/notes.txt', 'n\n'); w('.claude/skills/his-skill/SKILL.md', 'his skill\n');
  w('.claude/settings.json', '{"his":"settings"}\n'); w('.local/bin/aether', '#!/bin/sh\necho old go binary\n', 0o755); w('.aether/hub.txt', 'old hub\n'); w('.local/share/aether-ts/shared/install.json', '{"old":true}\n');
  return { base, H };
}
const run = (args, opts = {}) => spawnSync('node', [inst, ...args], { encoding: 'utf8', ...opts });

test('the cutover replaces the old personal files with one loader, keeps everything else, and the restore script puts every byte back', () => {
  const { H } = fakeHome(); const before = picture(H);
  const r = run(['--personal', H]); assert.equal(r.status, 0, r.stderr); const res = JSON.parse(r.stdout);
  // (i) the old personal aether files are gone; one loader is in their place; his own files are as they were.
  { const cmds = fs.readdirSync(path.join(H, '.claude/commands')); assert.ok(cmds.includes('my-own.md') && cmds.includes('aether-lay-eggs.md') && cmds.includes('aether-build.md'), 'his own command stays; the shared copy of the commands is laid once'); assert.ok(!cmds.includes('aether-status.md') || fs.readFileSync(path.join(H, '.claude/commands/aether-status.md'), 'utf8') !== 'old status\n', 'the old personal status command is replaced'); }
  const loader = fs.readFileSync(path.join(H, '.claude/commands/aether-lay-eggs.md'), 'utf8'); assert.ok(!/aether-ts/.test(loader), 'the loader no longer names the old program'); assert.ok(loader.includes(path.join(H, '.local/share/aether-colony/bin/aether-lay-eggs')));
  assert.deepEqual(fs.readdirSync(path.join(H, '.claude/agents')).sort(), ['aether-colony', 'his-agent.md']); assert.ok(fs.readdirSync(path.join(H, '.claude/skills')).includes('his-skill') && fs.readdirSync(path.join(H, '.claude/skills')).includes('aether-lay-eggs') && !fs.readdirSync(path.join(H, '.claude/skills')).includes('aether-old'), 'the loader is also a personal skill: a skill outranks a project command of the same name'); assert.match(fs.readFileSync(path.join(H, '.claude/skills/aether-lay-eggs/SKILL.md'), 'utf8'), /^---\nname: aether-lay-eggs\n/); assert.match(fs.readFileSync(path.join(H, '.claude/skills/aether-lay-eggs/SKILL.md'), 'utf8'), /^!`/m);
  assert.deepEqual(res.replaced_or_removed.sort(), ['.claude/agents/aether-builder.md', '.claude/commands/aether-lay-eggs.md', '.claude/commands/aether-status.md', '.claude/skills/aether-old/SKILL.md', '.claude/skills/aether-old/extra/notes.txt']);
  // (ii) the launcher is where the brief says, and it is the new program.
  const colony = path.join(H, '.local/share/aether-colony/bin/colony'); assert.equal(res.launcher, colony); assert.match(spawnSync(colony, ['help'], { encoding: 'utf8' }).stdout, /the Aether record-keeper/);
  // (iv) the old program, the old hub and the TypeScript-era home are untouched; so are his settings and his own files.
  const during = picture(H); for (const k of Object.keys(before)) if (/^\.local\/bin\/|^\.aether\/|^\.local\/share\/aether-ts\/|settings\.json|my-own|his-/.test(k)) assert.equal(during[k], before[k], k);
  // (iii) one restore script; after it the home is exactly as it was: same files, same bytes, same modes, same times, nothing extra.
  assert.ok(fs.existsSync(res.restore)); const back = spawnSync('sh', [res.restore], { encoding: 'utf8' }); assert.equal(back.status, 0, back.stdout + back.stderr); assert.match(back.stdout, /Restored 5 file\(s\)/);
  assert.deepEqual(picture(H), before);
});

test('after the cutover, /aether-lay-eggs in a brand-new folder starts the new build', () => {
  const { base, H } = fakeHome(); const res = JSON.parse(run(['--personal', H]).stdout);
  const fresh = path.join(base, 'brand-new'); fs.mkdirSync(fresh); spawnSync('git', ['init', '-q'], { cwd: fresh });
  const eggs = /^!`(.*)`$/m.exec(fs.readFileSync(res.loader, 'utf8'))[1]; // the one command the loader runs, as the command is read (never a tool call an older Aether's hook could refuse)
  assert.match(fs.readFileSync(res.loader, 'utf8'), new RegExp('^allowed-tools: Bash\\(' + eggs.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\)$', 'm'), 'the loader grants exactly its own one command');
  const out = spawnSync('sh', ['-c', eggs], { cwd: fresh, encoding: 'utf8', env: { PATH: process.env.PATH, HOME: H } }); assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.match(out.stdout, /A E T H E R\s+R E A D Y/); assert.ok(fs.existsSync(path.join(fresh, '.colony/project.json')));
  assert.ok(!fs.existsSync(path.join(fresh, '.claude/commands')), 'the project holds no commands: they are shared'); assert.ok(fs.existsSync(path.join(H, '.claude/commands/aether-init.md')), 'the shared copy has them'); assert.ok(!/aether-ts/.test(fs.readFileSync(path.join(H, '.claude/commands/aether-lay-eggs.md'), 'utf8')));
  const set = JSON.parse(fs.readFileSync(path.join(fresh, '.claude/settings.json'), 'utf8')); assert.equal(set.env.AETHER_COLONY_HOME, path.join(H, '.local/share/aether-colony')); assert.match(set.hooks.SessionStart[0].hooks[0].command, /aether-colony\/bin\/colony card welcome$/);
  assert.ok(!fs.existsSync(path.join(H, '.local/share/aether-ts/projects')), 'nothing was written into the old program\'s home'); assert.equal(fs.readFileSync(path.join(H, '.local/bin/aether'), 'utf8'), '#!/bin/sh\necho old go binary\n');
  // Typed twice: nothing breaks, and the card says so.
  const again = spawnSync('sh', ['-c', eggs], { cwd: fresh, encoding: 'utf8', env: { PATH: process.env.PATH, HOME: H } }); assert.equal(again.status, 0); assert.match(again.stdout, /R E A D Y/);
  // The way back still works after use: old files return byte for byte; records made since are kept, not deleted.
  const back = spawnSync('sh', [res.restore], { encoding: 'utf8' }); assert.equal(back.status, 0, back.stdout + back.stderr);
  assert.match(fs.readFileSync(path.join(H, '.claude/commands/aether-lay-eggs.md'), 'utf8'), /old\/aether-ts/); assert.ok(fs.existsSync(path.join(H, '.local/share/aether-colony/registry.json')), 'the project list made since is kept');
  assert.ok(!fs.existsSync(path.join(H, '.local/share/aether-colony/bin')));
});

test('the cutover refuses the real home folder, a second run, and a link, and changes nothing when it refuses', () => {
  const { H } = fakeHome(); const before = picture(H);
  let r = run(['--personal', os.homedir()]); assert.equal(r.status, 1); assert.match(r.stderr, /real home folder/);
  r = run(['--personal', path.dirname(os.homedir())]); assert.equal(r.status, 1); assert.match(r.stderr, /real home folder/);
  r = run(['--personal', path.join(H, 'nope')]); assert.equal(r.status, 1);
  fs.symlinkSync(path.join(H, '.claude/commands/my-own.md'), path.join(H, '.claude/commands/aether-link.md')); r = run(['--personal', H]); assert.equal(r.status, 1); assert.match(r.stderr, /is a link/); fs.unlinkSync(path.join(H, '.claude/commands/aether-link.md'));
  assert.deepEqual(picture(H), before, 'refusals left the home alone');
  assert.equal(run(['--personal', H]).status, 0); r = run(['--personal', H]); assert.equal(r.status, 1); assert.match(r.stderr, /already cut over/);
});

// ---- the per-project install must never write through a link or outside the project ------------------------------
import { sandbox } from './helper.mjs';
const boxes = []; after(() => boxes.forEach((s) => s.cleanup()));
const sbk = (s) => path.join(s.home, 'settings-backups', createHash('sha256').update(fs.realpathSync(s.root)).digest('hex').slice(0, 12));
const projInstall = (s, extra = []) => spawnSync('node', [inst, s.root, '--home', s.home, ...extra], { encoding: 'utf8', env: { ...process.env, HOME: s.env.HOME } });

test('a linked .claude/settings.json is refused: the file it points at, outside the project, is not written and nothing is installed', () => {
  const s = sandbox(); boxes.push(s); const outside = path.join(s.base, 'outside-settings.json'); const original = '{"someone":"else\'s settings"}\n'; fs.writeFileSync(outside, original);
  fs.mkdirSync(path.join(s.root, '.claude')); fs.symlinkSync(outside, path.join(s.root, '.claude/settings.json'));
  const r = projInstall(s); assert.equal(r.status, 1, r.stdout); assert.match(r.stderr, /Not installed: .*settings\.json is a link/);
  assert.equal(fs.readFileSync(outside, 'utf8'), original, 'the file outside the project is untouched'); assert.deepEqual(fs.readdirSync(s.base).filter((f) => /before-aether/.test(f)), [], 'no backup was written beside it');
  assert.deepEqual(fs.readdirSync(path.join(s.root, '.claude')), ['settings.json'], 'nothing was laid into the project'); assert.ok(!fs.existsSync(path.join(s.home, 'bin')), 'nothing was installed at all');
});

test('a linked .claude folder, or a linked backup name, is refused the same way', () => {
  const a = sandbox(); boxes.push(a); const elsewhere = path.join(a.base, 'elsewhere'); fs.mkdirSync(elsewhere); fs.symlinkSync(elsewhere, path.join(a.root, '.claude'));
  let r = projInstall(a); assert.equal(r.status, 1); assert.match(r.stderr, /\.claude is a link/); assert.deepEqual(fs.readdirSync(elsewhere), []);
  const b = sandbox(); boxes.push(b); const victim = path.join(b.base, 'victim.txt'); fs.writeFileSync(victim, 'keep me\n'); b.write('.claude/settings.json', '{"permissions":{"allow":["Bash(ls:*)"]}}\n'); fs.symlinkSync(victim, path.join(b.root, '.claude/settings.json.before-aether'));
  r = projInstall(b); assert.equal(r.status, 1); assert.match(r.stderr, /before-aether is a link/); assert.equal(fs.readFileSync(victim, 'utf8'), 'keep me\n'); assert.equal(b.read('.claude/settings.json'), '{"permissions":{"allow":["Bash(ls:*)"]}}\n');
});

test('a settings backup is kept outside the project, readable only by him — it may hold keys; old ones beside the settings move there too', () => {
  const s = sandbox(); boxes.push(s); s.sh('git init -q'); const first = '{"env":{"MY_KEY":"secret-value"},"permissions":{"allow":["Bash(ls:*)"]}}\n'; s.write('.claude/settings.json', first); s.write('.claude/settings.local.json', JSON.stringify({ env: { LOCAL: 'also-secret' }, hooks: { Stop: [{ hooks: [{ type: 'command', command: 'aether-utils.sh old' }] }] } }) + '\n');
  s.write('.claude/settings.json.before-aether', 'left by an earlier installer\n');
  const r = projInstall(s); assert.equal(r.status, 0, r.stderr); const dir = sbk(s); const names = fs.readdirSync(dir).sort(); assert.deepEqual(names, ['settings.json.before-aether', 'settings.json.before-aether-2', 'settings.local.json.before-aether']);
  for (const n of names) assert.equal(fs.statSync(path.join(dir, n)).mode & 0o777, 0o600, `${n} is his alone`); assert.equal(fs.statSync(dir).mode & 0o777, 0o700);
  assert.equal(fs.readFileSync(path.join(dir, 'settings.json.before-aether'), 'utf8'), 'left by an earlier installer\n'); assert.equal(fs.readFileSync(path.join(dir, 'settings.json.before-aether-2'), 'utf8'), first);
  // nothing of it is anywhere under the project, so git cannot pick it up and an archive cannot copy it
  const all = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.name === '.git') continue; if (e.isDirectory()) walk(f); else all.push(f); } }; walk(s.root); assert.deepEqual(all.filter((f) => /before-aether/.test(f)), []);
  assert.doesNotMatch(s.sh('git status --porcelain --untracked-files=all'), /before-aether/); assert.ok(!all.some((f) => fs.readFileSync(f, 'utf8').includes('also-secret') && !/settings\.local\.json$/.test(f)), 'the secret is only in its own file');
});

test('an earlier settings backup is never overwritten: each install keeps its own', () => {
  const s = sandbox(); boxes.push(s); const first = '{"permissions":{"allow":["Bash(ls:*)"]}}\n'; s.write('.claude/settings.json', first);
  assert.equal(projInstall(s).status, 0); assert.equal(fs.readFileSync(path.join(sbk(s), 'settings.json.before-aether'), 'utf8'), first);
  // nothing to change: no second backup is made
  assert.equal(projInstall(s).status, 0); assert.deepEqual(fs.readdirSync(sbk(s)).filter((f) => f.startsWith('settings.json.before-aether')), ['settings.json.before-aether']);
  // the file changed since (he took the status line out by hand): the next install writes it again, and backs up what it found under a fresh name
  const edited = JSON.parse(s.read('.claude/settings.json')); delete edited.statusLine; const second = JSON.stringify(edited, null, 2) + '\n'; s.write('.claude/settings.json', second); assert.equal(projInstall(s).status, 0);
  assert.equal(fs.readFileSync(path.join(sbk(s), 'settings.json.before-aether'), 'utf8'), first, 'the first backup still holds his original file');
  const backups = fs.readdirSync(sbk(s)).filter((f) => f.startsWith('settings.json.before-aether')).sort(); assert.equal(backups.length, 2); assert.equal(fs.readFileSync(path.join(sbk(s), backups[1]), 'utf8'), second);
  assert.deepEqual(fs.readdirSync(path.join(s.root, '.claude')).filter((f) => /\.tmp/.test(f)), [], 'no half-written file is left');
});

test('the cutover refuses a linked .claude, commands folder or program folder under the home, changing nothing', () => {
  for (const linked of ['.claude', '.claude/commands', '.local/share']) {
    const { base, H } = fakeHome(); const target = path.join(base, 'real-' + path.basename(linked)); fs.renameSync(path.join(H, linked), target); fs.symlinkSync(target, path.join(H, linked));
    const before = picture(target); const r = run(['--personal', H]); assert.equal(r.status, 1, linked); assert.match(r.stderr, /is a link/, linked); assert.deepEqual(picture(target), before, linked);
    assert.ok(!fs.existsSync(path.join(target, 'aether-colony')) && !fs.existsSync(path.join(target, 'share/aether-colony')), linked);
  }
});
