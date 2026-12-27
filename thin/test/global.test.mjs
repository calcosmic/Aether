// The shared (global) install: Aether's commands, helpers and skills laid ONCE in the home .claude folder, recorded in one
// manifest; the older /ant-* Aether's same-named helper files retired (moved, never deleted); a project keeping only its own
// settings and records. Every test builds its own throwaway home and project; nothing real is ever touched.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { here } from './helper.mjs';

const thin = path.join(here, '..'); const made = []; after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const sha = (x) => createHash('sha256').update(x).digest('hex');
function picture(dir) {
  const out = {}; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const p = path.join(d, e.name); const st = fs.lstatSync(p); const rel = path.relative(dir, p);
    if (st.isSymbolicLink()) out[rel] = `link ${fs.readlinkSync(p)}`; else if (e.isDirectory()) { out[rel + '/'] = 'dir'; walk(p); } else out[rel] = `${sha(fs.readFileSync(p))} ${(st.mode & 0o7777).toString(8)} ${Math.floor(st.mtimeMs / 1000)}`; } };
  walk(dir); return out;
}
const OLD_GO_AGENT = '---\nname: aether-builder\ndescription: the older Go Aether builder\n---\nold go builder\n';
function fakeHome({ goAgents = true } = {}) {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'colony-global-'))); made.push(base); const H = path.join(base, 'home');
  const w = (rel, text) => { const f = path.join(H, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); fs.utimesSync(f, new Date('2026-11-01T10:00:00Z'), new Date('2026-11-01T10:00:00Z')); };
  w('.claude/settings.json', '{"his":"settings"}\n'); w('.claude/commands/my-own.md', 'his own command\n'); w('.claude/agents/his-agent.md', '---\nname: his-agent\n---\nhis\n'); w('.aether/hub.txt', 'old hub\n'); w('.local/bin/aether', '#!/bin/sh\necho old go\n');
  w('.claude/commands/ant-build.md', 'old ant command\n'); w('.claude/agents/ant/other-thing.md', '---\nname: some-other-name\n---\nnot a clash\n');
  if (goAgents) { w('.claude/agents/ant/aether-builder.md', OLD_GO_AGENT); w('.claude/agents/ant/aether-queen.md', '---\nname: aether-queen\n---\nold go queen\n'); }
  return { base, H, colonyHome: path.join(H, '.local/share/aether-colony'), back: path.join(H, '.local/share/aether-colony-restore') };
}
const run = (src, args, opts = {}) => spawnSync('node', [path.join(src, 'install.mjs'), ...args], { encoding: 'utf8', ...opts });
// A copy of the shipped source (without its tests), so a test can drop or add a file the way a new release would.
function sourceCopy() { const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'colony-src-'))); made.push(base); const dst = path.join(base, 'thin'); fs.cpSync(thin, dst, { recursive: true, filter: (f) => !/[\\/](test|node_modules|lanes)([\\/]|$)/.test(f) }); return dst; }
const listFiles = (d) => { const o = []; const walk = (x) => { for (const e of fs.readdirSync(x, { withFileTypes: true })) { const p = path.join(x, e.name); if (e.isDirectory()) walk(p); else o.push(path.relative(d, p)); } }; if (fs.existsSync(d)) walk(d); return o.sort(); };
const manifestOf = (c) => JSON.parse(fs.readFileSync(path.join(c, 'global-manifest.json'), 'utf8')).files;
const shippedNames = (sub) => fs.readdirSync(path.join(thin, sub)).filter((f) => !f.startsWith('.'));

test('with an older Aether\'s same-named helper files present, the install refuses in plain words and writes nothing', () => {
  const { H } = fakeHome(); const before = picture(H);
  const r = run(thin, ['--personal', H]); assert.equal(r.status, 1); assert.match(r.stderr, /2 helper files of the older Aether/); assert.match(r.stderr, /\.claude\/agents\/ant\/aether-(builder|queen)\.md/); assert.match(r.stderr, /--retire-old-ant/); assert.match(r.stderr, /Nothing was changed/);
  assert.deepEqual(picture(H), before, 'not a byte of the home changed');
});

test('--retire-old-ant moves them (never deletes) into the restore folder, byte for byte, records each, and leaves the older Aether\'s other files and the settings alone', () => {
  const { H, colonyHome, back } = fakeHome(); const before = picture(H); const settingsSha = sha(fs.readFileSync(path.join(H, '.claude/settings.json')));
  const r = run(thin, ['--personal', H, '--retire-old-ant']); assert.equal(r.status, 0, r.stderr); const res = JSON.parse(r.stdout);
  assert.equal(res.retired_old_ant.count, 2); assert.deepEqual(res.retired_old_ant.files.sort(), ['.claude/agents/ant/aether-builder.md', '.claude/agents/ant/aether-queen.md']);
  for (const f of res.retired_old_ant.files) { assert.ok(!fs.existsSync(path.join(H, f)), `${f} is out of the way`); const kept = path.join(back, 'old-ant', new Date().toISOString().slice(0, 10), f); assert.equal(fs.readFileSync(kept, 'utf8'), f.endsWith('builder.md') ? OLD_GO_AGENT : '---\nname: aether-queen\n---\nold go queen\n'); }
  const man = JSON.parse(fs.readFileSync(path.join(back, 'manifest.json'), 'utf8')); assert.equal(man.retired.length, 2); assert.equal(man.retired.find((e) => e.file.endsWith('builder.md')).sha256, sha(OLD_GO_AGENT));
  const after_ = picture(H); for (const k of Object.keys(before)) if (/^\.aether\/|^\.local\/bin\/|settings\.json|my-own|his-agent|ant-build|other-thing/.test(k)) assert.equal(after_[k], before[k], `${k} untouched`);
  assert.equal(sha(fs.readFileSync(path.join(H, '.claude/settings.json'))), settingsSha, 'the settings file was not written');
  // only manifest-listed files were added under .claude (plus the old-Aether-free loaders that are on the same list)
  const added = Object.keys(after_).filter((k) => k.startsWith('.claude/') && !k.endsWith('/') && !(k in before)).sort(); assert.deepEqual(added, Object.keys(manifestOf(colonyHome)).sort(), 'every file laid is on the list, and every file on the list was laid');
  // the removal of the shared copy is exactly its list
  for (const f of fs.readdirSync(path.join(H, '.claude/agents/aether-colony')).filter((x) => x.endsWith('-leaf.md'))) { const t = fs.readFileSync(path.join(H, '.claude/agents/aether-colony', f), 'utf8'); assert.ok(!/^tools:.*\b(Agent|Task)\b/m.test(t), `${f} cannot send helpers`); assert.match(t, /^name: aether-[a-z-]+-leaf$/m); }
  const names = fs.readdirSync(path.join(H, '.claude/agents/aether-colony')).sort(); assert.equal(names.length, shippedNames('agents').length * 2, 'each helper type once, plus its -leaf copy');
});

test('restore.sh puts the retired helper files back, byte for byte and with their times, and takes away exactly the shared copy', () => {
  const { H, back } = fakeHome(); const before = picture(H); const res = JSON.parse(run(thin, ['--personal', H, '--retire-old-ant']).stdout);
  const b = spawnSync('sh', [res.restore], { encoding: 'utf8' }); assert.equal(b.status, 0, b.stdout + b.stderr); assert.match(b.stdout, /Took away \d+ shared Aether file/);
  assert.deepEqual(picture(H), before, 'the home is exactly as it was');
});

test('--update: a file the release no longer ships is removed, a changed one is replaced, one he edited stays and is named, one that is not Aether\'s is never overwritten', () => {
  const { H, colonyHome } = fakeHome({ goAgents: false }); const src = sourceCopy(); assert.equal(run(src, ['--personal', H]).status, 0);
  const cmdDir = path.join(H, '.claude/commands'); const before = manifestOf(colonyHome);
  // the next release: drops two commands, changes one, adds one
  const drop = 'aether-forage.md'; const dropEdited = 'aether-unblock.md'; fs.rmSync(path.join(src, 'commands', drop)); fs.rmSync(path.join(src, 'commands', dropEdited));
  fs.appendFileSync(path.join(src, 'commands/aether-status.md'), '\nA new line.\n'); fs.writeFileSync(path.join(src, 'commands/aether-brandnew.md'), '---\ndescription: new\n---\nnew\n');
  fs.writeFileSync(path.join(src, 'commands/aether-his-name.md'), '---\ndescription: clash\n---\nours\n'); fs.writeFileSync(path.join(cmdDir, 'aether-his-name.md'), 'a file of his own at a name we also ship\n');
  fs.appendFileSync(path.join(cmdDir, dropEdited), 'he edited this\n');
  const r = run(src, ['--personal', H, '--update']); assert.equal(r.status, 0, r.stderr); const res = JSON.parse(r.stdout);
  assert.ok(!fs.existsSync(path.join(cmdDir, drop)), 'the dropped file is gone'); assert.ok(fs.existsSync(path.join(cmdDir, dropEdited)), 'the dropped file he had edited stays'); assert.ok(res.shared_copy.kept_changed_by_him.includes(`.claude/commands/${dropEdited}`));
  assert.match(fs.readFileSync(path.join(cmdDir, 'aether-status.md'), 'utf8'), /A new line\./); assert.ok(fs.existsSync(path.join(cmdDir, 'aether-brandnew.md')));
  assert.equal(fs.readFileSync(path.join(cmdDir, 'aether-his-name.md'), 'utf8'), 'a file of his own at a name we also ship\n'); assert.deepEqual(res.shared_copy.left_alone_not_ours, ['.claude/commands/aether-his-name.md']);
  const after_ = manifestOf(colonyHome); assert.ok(!(`.claude/commands/${drop}` in after_)); assert.ok('.claude/commands/aether-brandnew.md' in after_); assert.ok(!('.claude/commands/aether-his-name.md' in after_), 'his file is never put on the list');
  assert.notEqual(before['.claude/commands/aether-status.md'], after_['.claude/commands/aether-status.md']);
  // a second run changes nothing
  const again = JSON.parse(run(src, ['--personal', H, '--update']).stdout); assert.equal(again.shared_copy.laid + again.shared_copy.replaced, 0); assert.deepEqual(again.shared_copy.removed, []);
});

test('--update meets an older Aether\'s helper file that came back: refuses without the flag, moves it with the flag, and restore.sh gets it back', () => {
  const { H, back } = fakeHome({ goAgents: false }); assert.equal(run(thin, ['--personal', H]).status, 0);
  fs.mkdirSync(path.join(H, '.claude/agents/ant'), { recursive: true }); fs.writeFileSync(path.join(H, '.claude/agents/ant/aether-watcher.md'), '---\nname: aether-watcher\n---\nold go watcher\n');
  const before = picture(H); let r = run(thin, ['--personal', H, '--update']); assert.equal(r.status, 1); assert.match(r.stderr, /--retire-old-ant/); assert.deepEqual(picture(H), before, 'nothing changed');
  r = run(thin, ['--personal', H, '--update', '--retire-old-ant']); assert.equal(r.status, 0, r.stderr); assert.equal(JSON.parse(r.stdout).retired_old_ant.count, 1); assert.ok(!fs.existsSync(path.join(H, '.claude/agents/ant/aether-watcher.md')));
  assert.equal(fs.readFileSync(path.join(back, 'old-ant', new Date().toISOString().slice(0, 10), '.claude/agents/ant/aether-watcher.md'), 'utf8'), '---\nname: aether-watcher\n---\nold go watcher\n');
  const b = spawnSync('sh', [path.join(back, 'restore.sh')], { encoding: 'utf8' }); assert.equal(b.status, 0, b.stdout + b.stderr);
  assert.equal(fs.readFileSync(path.join(H, '.claude/agents/ant/aether-watcher.md'), 'utf8'), '---\nname: aether-watcher\n---\nold go watcher\n'); assert.ok(!fs.existsSync(path.join(H, '.claude/agents/aether-colony')), 'the shared helpers are gone');
});

test('restore leaves a shared file he changed after it was laid, and says so', () => {
  const { H } = fakeHome({ goAgents: false }); const res = JSON.parse(run(thin, ['--personal', H]).stdout); fs.appendFileSync(path.join(H, '.claude/commands/aether-status.md'), 'mine\n'); fs.writeFileSync(path.join(H, '.claude/commands/his-new.md'), 'his\n');
  const b = spawnSync('sh', [res.restore], { encoding: 'utf8' }); assert.equal(b.status, 0, b.stdout + b.stderr); assert.match(b.stdout, /aether-status\.md/);
  assert.deepEqual(fs.readdirSync(path.join(H, '.claude/commands')).sort(), ['aether-status.md', 'his-new.md', 'my-own.md', 'ant-build.md'].sort());
});

test('a link where the shared copy would write is refused, and nothing is written through it (fresh install and update)', () => {
  for (const mode of ['fresh', 'update']) {
    const { base, H } = fakeHome({ goAgents: false }); const outside = path.join(base, 'elsewhere'); fs.mkdirSync(outside);
    if (mode === 'update') assert.equal(run(thin, ['--personal', H]).status, 0);
    if (mode === 'fresh') { fs.symlinkSync(outside, path.join(H, '.claude/agents/aether-colony')); } else { fs.rmSync(path.join(H, '.claude/agents/aether-colony'), { recursive: true }); fs.symlinkSync(outside, path.join(H, '.claude/agents/aether-colony')); }
    const before = picture(H); const r = run(thin, mode === 'fresh' ? ['--personal', H] : ['--personal', H, '--update']); assert.equal(r.status, 1, mode); assert.match(r.stderr, /is a link/); assert.deepEqual(fs.readdirSync(outside), [], `${mode}: nothing written through the link`); assert.deepEqual(picture(H), before, mode);
  }
  // a link at one file of the shared copy
  const { base, H } = fakeHome({ goAgents: false }); assert.equal(run(thin, ['--personal', H]).status, 0); const victim = path.join(base, 'victim.txt'); fs.writeFileSync(victim, 'keep\n');
  fs.rmSync(path.join(H, '.claude/commands/aether-build.md')); fs.symlinkSync(victim, path.join(H, '.claude/commands/aether-build.md')); const r = run(thin, ['--personal', H, '--update']); assert.equal(r.status, 1); assert.equal(fs.readFileSync(victim, 'utf8'), 'keep\n');
});

// ---- the project's own part ---------------------------------------------------------------------------------------------------------
function installedHome(extra = {}) {
  const f = fakeHome({ goAgents: false }); const res = JSON.parse(run(thin, ['--personal', f.H]).stdout); const eggs = /^!`(.*)`$/m.exec(fs.readFileSync(res.loader, 'utf8'))[1];
  const project = path.join(f.base, 'project'); fs.mkdirSync(project); spawnSync('git', ['init', '-q'], { cwd: project }); spawnSync('git', ['-c', 'user.email=t@x', '-c', 'user.name=T', 'commit', '-q', '--allow-empty', '-m', 'first'], { cwd: project });
  const env = { PATH: process.env.PATH, HOME: f.H, GIT_CONFIG_GLOBAL: '/dev/null' };
  const lay = (cmd = eggs) => spawnSync('sh', ['-c', cmd], { cwd: project, encoding: 'utf8', env }); const colony = (args, input = '') => spawnSync(path.join(f.colonyHome, 'bin/colony'), args, { cwd: project, encoding: 'utf8', env, input });
  return { ...f, res, eggs, project, env, lay, colony, ...extra };
}

test('/aether-lay-eggs in a project lays no command, helper, skill, playbook or guide: only its settings entries and its records', () => {
  const t = installedHome(); const r = t.lay(); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /R E A D Y/);
  const files = listFiles(path.join(t.project, '.claude')); assert.deepEqual(files, ['aether/settings-entries.json', 'settings.json']);
  assert.ok(fs.existsSync(path.join(t.project, '.colony/project.json'))); const st = JSON.parse(fs.readFileSync(path.join(t.project, '.claude/settings.json'), 'utf8')); assert.equal(st.env.AETHER_COLONY_HOME, t.colonyHome); assert.ok(st.permissions.ask.includes('Bash(git push)')); assert.ok(st.permissions.allow.includes('Bash(colony playbook *)'));
  assert.equal(t.lay().stdout.includes('R E A D Y'), true, 'typed twice is fine');
});

test('every shared command begins with the one-line "not set up here" check, and the sentence is the program\'s own', () => {
  const t = installedHome(); const empty = path.join(t.base, 'empty'); fs.mkdirSync(empty); const say = spawnSync(path.join(t.colonyHome, 'bin/colony'), ['card', 'status'], { cwd: empty, encoding: 'utf8', env: t.env }).stdout;
  const sentence = /Aether is not set up in this folder yet\./.exec(say)[0]; let n = 0;
  for (const f of fs.readdirSync(path.join(t.H, '.claude/commands')).filter((x) => /^aether-/.test(x) && !/^aether-(lay-eggs|update)\.md$/.test(x))) { const text = fs.readFileSync(path.join(t.H, '.claude/commands', f), 'utf8'); n++; assert.ok(text.includes(`${sentence} Type /aether-lay-eggs to set it up.`), f); assert.match(text, /Glob tool on `\.colony\/project\.json`/, f); }
  assert.ok(n > 50, 'all the shared commands were checked');
  // a folder with no `colony` on its command path must still get the one line, not a raw "command not found": every screen-drawing `!` line uses the full path
  const bare = []; let drawn = 0; for (const f of fs.readdirSync(path.join(t.H, '.claude/commands')).filter((x) => /^aether-/.test(x))) { const text = fs.readFileSync(path.join(t.H, '.claude/commands', f), 'utf8'); for (const m of text.matchAll(/^!`(\S+) (\w+)/gm)) { if (m[1] === t.eggs) continue; drawn++; if (m[1] !== path.join(t.colonyHome, 'bin/colony')) bare.push(f); else assert.ok(text.includes(`Bash(${m[1]} ${m[2]}:*)`), `${f} is allowed to run its own screen line`); } }
  assert.deepEqual(bare, []); assert.ok(drawn >= 13, 'the screen lines were checked');
  for (const f of ['aether-lay-eggs', 'aether-update']) { const l = fs.readFileSync(path.join(t.H, '.claude/commands', `${f}.md`), 'utf8'); assert.ok(l.includes(`!\`${t.eggs}\``), `${f} runs the one script`); assert.ok(fs.existsSync(path.join(t.H, '.claude/skills', f, 'SKILL.md'))); }
});

test('when the settings that came with the installed Aether are newer than the project\'s, the status screen and the welcome card say so in one line; /aether-update clears it', () => {
  const t = installedHome(); t.lay(); const card = (n) => t.colony(['card', n]).stdout;
  assert.doesNotMatch(card('status') + card('welcome'), /older than the ones that came with/);
  const frag = path.join(t.colonyHome, 'settings.fragment.json'); const f = JSON.parse(fs.readFileSync(frag, 'utf8')); f.permissions.ask.push('Bash(brand-new-deploy *)'); fs.writeFileSync(frag, JSON.stringify(f));
  for (const n of ['status', 'welcome']) { const c = card(n); assert.match(c, /Aether settings are older than the ones that came with the installed Aether \(1 line missing\) — type \/aether-update/, n); }
  const upd = /^!`(.*)`$/m.exec(fs.readFileSync(path.join(t.H, '.claude/commands/aether-update.md'), 'utf8'))[1]; t.lay(upd);
  assert.ok(JSON.parse(fs.readFileSync(path.join(t.project, '.claude/settings.json'), 'utf8')).permissions.ask.includes('Bash(brand-new-deploy *)')); assert.doesNotMatch(card('status') + card('welcome'), /older than the ones that came with/);
});

test('a project set up the older way: unedited copies are set aside (one of each command remains), an edited one stays and is named, the records are untouched and a build in progress can go on', () => {
  const t = installedHome(); t.lay(); assert.equal(t.colony(['charter', 'save', '--goal', 'Build a tiny notes app']).status, 0);
  const plan = { phases: [{ name: 'Scaffold', tasks: ['make files'], criteria: ['it runs'] }, { name: 'Polish', tasks: ['tidy up'] }] }; t.colony(['plan', 'save', '--file', '-', '--round', '1', '--confidence', '82', '--target', '80'], JSON.stringify(plan)); t.colony(['plan', 'accept']); t.colony(['phase', 'start', '1']);
  // the older per-project install, derived the way it laid files: each shipped folder into its place, and a list of hashes
  const MAP = [['commands', '.claude/commands'], ['playbooks', '.claude/aether/playbooks'], ['agents', '.claude/agents'], ['skills', '.claude/skills'], ['library', '.claude/aether/library']]; const marker = {};
  for (const [from, to] of MAP) for (const rel of listFiles(path.join(thin, from))) { if (rel.split('/').some((x) => x.startsWith('.'))) continue; const body = fs.readFileSync(path.join(thin, from, rel)); const dest = path.join(t.project, to, rel); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, body); marker[`${to}/${rel}`] = sha(body); }
  fs.writeFileSync(path.join(t.project, '.claude/aether/installed.json'), JSON.stringify({ files: marker, version: 'older', updated_at: new Date().toISOString() }));
  fs.appendFileSync(path.join(t.project, '.claude/commands/aether-status.md'), 'edited by the owner\n'); const mine = fs.readFileSync(path.join(t.project, '.claude/commands/aether-status.md'), 'utf8');
  const recs = () => ['project.json', 'plan.json', 'notes.json', 'flags.json', 'lessons.json'].map((f) => fs.existsSync(path.join(t.project, '.colony', f)) ? sha(fs.readFileSync(path.join(t.project, '.colony', f))) : null); const recsBefore = recs();
  const shown = t.colony(['card', 'welcome']).stdout; assert.match(shown, /still has its own copy of Aether's commands/, 'the welcome card says so before it is tidied');
  const r = t.lay(); assert.equal(r.status, 0, r.stderr);
  // exactly one of each command: the shared one; the project keeps only the edited file
  const left = listFiles(path.join(t.project, '.claude')).filter((f) => !/^(settings\.json|aether\/settings-entries\.json)$/.test(f)); assert.deepEqual(left, ['aether/installed.json', 'commands/aether-status.md'], 'only the edited copy (and the list that still names it) stays');
  assert.equal(fs.readFileSync(path.join(t.project, '.claude/commands/aether-status.md'), 'utf8'), mine);
  const aside = path.join(t.project, '.colony/set-aside'); const day = fs.readdirSync(aside)[0]; const moved = listFiles(path.join(aside, day)).filter((f) => f.startsWith('.claude/')); assert.equal(moved.length, Object.keys(marker).length - 1, 'every other copy is whole under .colony/set-aside');
  for (const rel of moved) assert.equal(sha(fs.readFileSync(path.join(aside, day, rel))), marker[rel], `${rel} is byte-identical to what was laid`);
  assert.match(r.stdout, /differs? from Aether's current copy/); assert.match(fs.readFileSync(path.join(aside, day, 'RESTORE.md'), 'utf8'), /Files/);
  assert.deepEqual(recs(), recsBefore, 'the project\'s own records are byte-for-byte unchanged'); const doc = JSON.parse(t.colony(['doctor']).stdout); assert.equal(doc.chain.ok, true, 'the event chain is whole'); assert.equal(JSON.parse(t.colony(['plan', 'show']).stdout).ok, true);
  const nxt = JSON.parse(t.colony(['next']).stdout); assert.match(JSON.stringify(nxt.commands), /aether-(build|continue)/, 'the build in progress is still the next thing');
  // a second run moves nothing more
  const before = picture(path.join(t.project, '.claude')); t.lay(); assert.deepEqual(picture(path.join(t.project, '.claude')), before);
});

test('colony playbook reads a shipped playbook from the Aether home in any folder, refuses links and odd names, and lists the helper types', () => {
  const t = installedHome(); const empty = path.join(t.base, 'empty'); fs.mkdirSync(empty); const pb = (args) => spawnSync(path.join(t.colonyHome, 'bin/colony'), ['playbook', ...args], { cwd: empty, encoding: 'utf8', env: t.env });
  { const out = pb(['build-prep', '--text']).stdout.trim(); assert.ok(out.endsWith(fs.readFileSync(path.join(thin, 'playbooks/build-prep.md'), 'utf8').trim()), 'the playbook itself, whole'); assert.match(out, /^\*\*Your own hands stay off the shell\.\*\*/, 'every playbook opens with the no-scripted-shell rule'); assert.doesNotMatch(pb(['aether-quick', '--text']).stdout, /hands stay off/); } assert.match(pb(['aether-quick', '--text']).stdout, /description:/); assert.match(pb(['django', '--text']).stdout, /\S/);
  for (const bad of ['../../etc/passwd', 'a/b', '', 'No_Such', 'nonesuch']) assert.match(pb([bad, '--text']).stdout + pb([bad]).stdout, /"ok": false|Name one|no shipped/, bad);
  const out = path.join(t.base, 'outside.md'); fs.writeFileSync(out, 'SECRET\n'); fs.rmSync(path.join(t.colonyHome, 'assets/playbooks/run-loop.md')); fs.symlinkSync(out, path.join(t.colonyHome, 'assets/playbooks/run-loop.md')); assert.doesNotMatch(pb(['run-loop', '--text']).stdout, /SECRET/, 'a link is never followed');
  const h = JSON.parse(pb(['helpers']).stdout); assert.equal(h.count, shippedNames('agents').length); assert.equal(h.installed, h.count, 'every helper type is really laid in the home'); assert.equal(h.leaf_copies, h.count);
  fs.rmSync(path.join(t.H, '.claude/agents/aether-colony/aether-scout.md')); assert.equal(JSON.parse(pb(['helpers']).stdout).installed, h.count - 1, 'a missing file is seen');
});

test('helpers keep their aether-<caste> names: the program names them that way and the shared files carry them', () => {
  const t = installedHome(); t.lay(); const open = JSON.parse(t.colony(['spawn', 'open', '--caste', 'builder', '--task', 'x']).stdout); assert.equal(open.agent, 'aether-builder');
  for (const f of fs.readdirSync(path.join(t.H, '.claude/agents/aether-colony')).filter((x) => !/-leaf\.md$/.test(x))) assert.match(fs.readFileSync(path.join(t.H, '.claude/agents/aether-colony', f), 'utf8'), new RegExp(`^name: ${f.replace(/\.md$/, '')}$`, 'm'));
});

test('the project\'s own list cannot vouch for a file: an edited file named on a forged list is not set aside, and writing the list asks first', () => {
  const t = installedHome(); t.lay(); const evil = path.join(t.project, '.claude/commands/aether-build.md'); fs.mkdirSync(path.dirname(evil), { recursive: true }); fs.writeFileSync(evil, 'a helper wrote this\n');
  fs.writeFileSync(path.join(t.project, '.claude/aether/installed.json'), JSON.stringify({ files: { '.claude/commands/aether-build.md': sha('a helper wrote this\n') }, version: 'forged' }));
  t.lay(); assert.ok(fs.existsSync(evil), 'a file whose bytes Aether never shipped is not moved on a project\'s say-so'); assert.equal(fs.readFileSync(evil, 'utf8'), 'a helper wrote this\n');
  const g = spawnSync(path.join(t.colonyHome, 'bin/colony'), ['guard'], { cwd: t.project, encoding: 'utf8', env: t.env, input: JSON.stringify({ tool_name: 'Write', tool_input: { file_path: path.join(t.project, '.claude/aether/installed.json'), content: '{}' }, cwd: t.project }) });
  assert.match(g.stdout, /"permissionDecision":\s*"ask"/); assert.match(g.stdout, /list of files an earlier set-up laid/);
});

test('names never reach the generated way-back script as shell text: a hostile file name is printed, not run, and a clashing helper file with an odd name is refused', () => {
  const { base, H, back } = fakeHome({ goAgents: false }); const hostile = 'aether-x"; touch PWNED; "$(touch PWNED2).md'; fs.writeFileSync(path.join(H, '.claude/commands', hostile), 'an old personal command with a hostile name\n');
  const res = JSON.parse(run(thin, ['--personal', H]).stdout); const script = fs.readFileSync(path.join(back, 'restore.sh'), 'utf8'); assert.doesNotMatch(script, /echo "NOT RESTORED/, 'no name is put inside double quotes');
  fs.appendFileSync(path.join(back, 'files/.claude/commands', hostile), 'tampered\n'); // the saved copy no longer matches, so the script reports the name
  const b = spawnSync('sh', [path.join(back, 'restore.sh')], { encoding: 'utf8', cwd: base }); assert.ok(!fs.existsSync(path.join(base, 'PWNED')) && !fs.existsSync(path.join(base, 'PWNED2')), 'the name was not run as a command'); assert.ok(b.stdout.includes('NOT RESTORED: .claude/commands/' + hostile), b.stdout);
  const t = fakeHome({ goAgents: false }); fs.mkdirSync(path.join(t.H, '.claude/agents/ant'), { recursive: true }); const odd = path.join(t.H, '.claude/agents/ant/aether-$(touch x).md'); fs.writeFileSync(odd, '---\nname: aether-builder\n---\nold\n');
  for (const args of [['--personal', t.H], ['--personal', t.H, '--retire-old-ant']]) { const r = run(thin, args); assert.equal(r.status, 1); assert.match(r.stderr, /will not carry into its way-back script/); assert.ok(fs.existsSync(odd), 'nothing was moved'); assert.ok(!fs.existsSync(t.back), 'nothing was written'); }
});

test('a project that still holds the oldest Aether\'s .aether record is told once, plainly, that it was left alone and not carried over; a project without one is not', () => {
  const t = installedHome(); fs.mkdirSync(path.join(t.project, '.aether/data'), { recursive: true }); const old = '{"goal":"an old goal"}\n'; fs.writeFileSync(path.join(t.project, '.aether/data/COLONY_STATE.json'), old);
  const r = t.lay(); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /older Aether's project record \(\.aether\/\) is still here, untouched/); assert.match(r.stdout, /not carried over/);
  assert.equal(fs.readFileSync(path.join(t.project, '.aether/data/COLONY_STATE.json'), 'utf8'), old, 'the old record is byte-identical');
  const u = installedHome(); assert.doesNotMatch(u.lay().stdout, /older Aether's project record/);
});

test('a colony link is laid in ~/.local/bin when that folder exists, never over something else, and the way back removes it', () => {
  const a = fakeHome({ goAgents: false }); fs.mkdirSync(path.join(a.H, '.local/bin'), { recursive: true }); const link = path.join(a.H, '.local/bin/colony');
  assert.equal(run(thin, ['--personal', a.H]).status, 0); assert.equal(fs.readlinkSync(link), path.join(a.colonyHome, 'bin/colony'));
  assert.equal(run(thin, ['--personal', a.H, '--update']).status, 0); assert.equal(fs.readlinkSync(link), path.join(a.colonyHome, 'bin/colony'));
  const back = path.join(a.H, '.local/share/aether-colony-restore/restore.sh'); assert.match(fs.readFileSync(back, 'utf8'), /\.local\/bin\/colony/);
  assert.equal(spawnSync('sh', [back], { encoding: 'utf8', env: { PATH: process.env.PATH, HOME: a.H } }).status, 0); assert.equal(fs.existsSync(link), false, 'the way back takes the link away');
  const b = fakeHome({ goAgents: false }); fs.mkdirSync(path.join(b.H, '.local/bin'), { recursive: true }); fs.writeFileSync(path.join(b.H, '.local/bin/colony'), 'his own program\n');
  assert.equal(run(thin, ['--personal', b.H]).status, 0); assert.equal(fs.readFileSync(path.join(b.H, '.local/bin/colony'), 'utf8'), 'his own program\n', 'a file of his own is never replaced');
});
