// Upkeep: stored values never steer git or file writes somewhere they should not go;
// repair, clean-up and update all work behind a backup or restore point.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';
import { sandbox, withPlan, here } from './helper.mjs';

const made = []; const fresh = (o) => { const s = sandbox(o); made.push(s); return s; }; after(() => made.forEach((s) => s.cleanup()));
test('a tampered snapshot cannot pass options to git: it counts as no snapshot', () => {
  const s = fresh(); withPlan(s); s.run(['phase', 'start', '1']);
  const snap = path.join(s.root, '.colony/snapshots/p1.json'); const target = path.join(s.base, 'written-by-git.txt');
  fs.writeFileSync(snap, JSON.stringify({ fingerprint: `--output=${target}`, files: {}, git: true }));
  s.write('new.txt', 'x\n'); const built = s.run(['phase', 'built', '1']);
  assert.equal(fs.existsSync(target), false, 'git was not handed the stored text as an option');
  assert.equal(built.changed_nothing, false); assert.match(s.card(['build']), /change not measured/);
  const plan = JSON.parse(s.read('.colony/plan.json')); plan.phases[0].started.save_point = `--output=${target}`; s.write('.colony/plan.json', JSON.stringify(plan));
  const rb = s.run(['phase', 'rollback', '1']);
  assert.equal(rb.ok, false); assert.equal(rb.changed, false); assert.equal(fs.existsSync(target), false);
});

test('phase rollback puts the files back, only when asked, and keeps a way to undo it', () => {
  const s = fresh(); withPlan(s); s.write('keep.txt', 'original\n'); s.sh('git add . && git commit -qm keep');
  const st = s.run(['phase', 'start', '1']); assert.match(st.save_point, /^[0-9a-f]{40}$/);
  s.write('keep.txt', 'changed by the build\n'); s.write('added.txt', 'new\n');
  const pre = s.run(['phase', 'rollback', '1', '--preview']);
  assert.deepEqual(pre.would_restore, ['keep.txt']); assert.deepEqual(pre.new_files_left, ['added.txt']); assert.equal(pre.would_remove, undefined, 'a roll-back removes nothing'); assert.equal(s.read('keep.txt'), 'changed by the build\n', 'a preview changes nothing');
  const rb = s.run(['phase', 'rollback', '1']);
  assert.equal(rb.changed, true); assert.equal(s.read('keep.txt'), 'original\n');
  assert.equal(s.read('added.txt'), 'new\n', 'a file the phase created is left in place, not deleted'); assert.deepEqual(rb.new_files_left, ['added.txt']); assert.match(rb.new_files_line, /These new files were left in place: added\.txt/);
  assert.equal(s.sh(`git show ${rb.undo_ref}:keep.txt`), 'changed by the build\n', 'what was rolled away is still kept by git');
});

test('rollback takes file names exactly as they are and stops, deleting nothing, if a file cannot be put back', () => {
  const s = fresh(); withPlan(s); s.write(':odd name.txt', 'original\n'); s.write('café.txt', 'original\n'); s.write('locked/keep.txt', 'original\n'); s.sh('git add -A && git commit -qm base');
  s.run(['phase', 'start', '1']); s.write(':odd name.txt', 'changed\n'); s.write('café.txt', 'changed\n'); s.write('added.txt', 'new\n');
  const pre = s.run(['phase', 'rollback', '1', '--preview']); assert.deepEqual(pre.would_restore.sort(), [':odd name.txt', 'café.txt'].sort());
  s.write('locked/keep.txt', 'changed\n'); fs.chmodSync(path.join(s.root, 'locked'), 0o555);
  let rb; try { rb = s.run(['phase', 'rollback', '1']); } finally { fs.chmodSync(path.join(s.root, 'locked'), 0o755); }
  assert.equal(rb.ok, false); assert.match(rb.reason, /nothing was deleted/); assert.equal(s.read('added.txt'), 'new\n', 'the added file is still there');
  const ok = s.run(['phase', 'rollback', '1']); assert.equal(ok.changed, true);
  assert.equal(s.read(':odd name.txt'), 'original\n'); assert.equal(s.read('café.txt'), 'original\n'); assert.equal(s.read('locked/keep.txt'), 'original\n'); assert.equal(s.read('added.txt'), 'new\n', 'still there after the roll-back too');
});

test('a folder swapped for a link is never written or deleted through (rollback)', () => {
  const s = fresh(); withPlan(s); const outside = path.join(s.base, 'outside'); fs.mkdirSync(path.join(outside, 'deep'), { recursive: true }); fs.writeFileSync(path.join(outside, 'deep/victim.txt'), 'mine\n');
  s.run(['phase', 'start', '1']); s.write('a/deep/victim.txt', 'made by the build\n'); s.write('a/other.txt', 'x\n');
  // after the build, the folder is swapped for a link whose target holds a file of the same name
  const pre = s.run(['phase', 'rollback', '1', '--preview']); assert.ok(pre.new_files_left.includes('a/deep/victim.txt'));
  fs.rmSync(path.join(s.root, 'a'), { recursive: true }); fs.symlinkSync(outside, path.join(s.root, 'a'));
  s.run(['phase', 'rollback', '1']);
  assert.equal(fs.readFileSync(path.join(outside, 'deep/victim.txt'), 'utf8'), 'mine\n', 'the file outside the project was not deleted');
});

test('doctor --fix repairs behind a backup and --undo puts it back', () => {
  const s = fresh(); withPlan(s); s.run(['note', 'add', 'focus', 'keep it small']);
  s.write('.colony/notes.json', '{ this is not json'); assert.equal(s.run(['doctor']).healthy, false);
  const fix = s.run(['doctor', '--fix']);
  assert.ok(fix.fixed.some((f) => /notes\.json could not be read/.test(f))); assert.ok(fs.existsSync(path.join(s.root, fix.backup, 'notes.json.unreadable')));
  assert.equal(s.run(['doctor']).healthy, true); assert.equal(s.run(['note', 'list']).notes.length, 1, 'the note comes back from the last good copy Aether saved');
  const undo = s.run(['doctor', '--fix', '--undo']); assert.equal(undo.undone, true); assert.equal(s.read('.colony/notes.json'), '{ this is not json');
});

test('doctor --clean previews, removes only leftover test items, and can be undone', () => {
  const s = fresh(); withPlan(s); s.run(['note', 'add', 'focus', 'test']); s.run(['note', 'add', 'focus', 'keep the login tests fast']); s.run(['lesson', 'add', 'asdf']); s.run(['flag', 'add', 'foo']);
  const pre = s.run(['doctor', '--clean', '--preview']); assert.equal(pre.total, 3); assert.equal(pre.changed, false); assert.equal(s.run(['note', 'list']).notes.length, 2);
  const done = s.run(['doctor', '--clean', '--keep', pre.items.find((i) => i.record === 'flags').id]); assert.equal(done.total, 2);
  assert.deepEqual(s.run(['note', 'list']).notes.map((n) => n.text), ['keep the login tests fast']); assert.equal(s.run(['flag', 'list']).flags.length, 1);
  assert.equal(s.run(['doctor']).healthy, true);
  s.run(['doctor', '--clean', '--undo']); assert.equal(s.run(['note', 'list']).notes.length, 2);
});

test('a backup that names files outside the records is not followed', () => {
  const s = fresh(); withPlan(s); s.run(['doctor', '--fix']);
  const dir = path.join(s.root, '.colony/backups'); const name = fs.readdirSync(dir)[0]; const victim = path.join(s.base, 'victim.txt'); fs.writeFileSync(victim, 'mine\n');
  fs.writeFileSync(path.join(dir, name, 'evil.json'), '{"overwritten":true}');
  const meta = JSON.parse(fs.readFileSync(path.join(dir, name, 'backup.json'), 'utf8')); meta.files = ['project.json', '../../../victim.txt', victim, 'evil.json/../../../../victim.txt'];
  fs.writeFileSync(path.join(dir, name, 'backup.json'), JSON.stringify(meta));
  const undo = s.run(['doctor', '--fix', '--undo']);
  assert.equal(fs.readFileSync(victim, 'utf8'), 'mine\n'); assert.equal(undo.rejected.length, 3);
});

test('putting a backup back never writes through a record that was swapped for a link', () => {
  const s = fresh(); withPlan(s); s.run(['note', 'add', 'focus', 'x']); s.run(['doctor', '--fix']);
  const victim = path.join(s.base, 'victim.json'); fs.writeFileSync(victim, 'mine\n'); fs.rmSync(path.join(s.root, '.colony/notes.json')); fs.symlinkSync(victim, path.join(s.root, '.colony/notes.json'));
  const undo = s.run(['doctor', '--fix', '--undo']); assert.equal(fs.readFileSync(victim, 'utf8'), 'mine\n', 'the file the link points at is untouched'); assert.ok(undo.rejected.includes('notes.json'));
});

test('the installer refuses real folders and installs into a practice one', () => {
  const s = fresh(); const inst = path.join(here, '..', 'install.mjs'); const run = (args) => { try { return { out: execFileSync('node', [inst, ...args], { encoding: 'utf8', env: { ...process.env, HOME: s.env.HOME }, stdio: ['ignore', 'pipe', 'pipe'] }), code: 0 }; } catch (e) { return { out: String(e.stderr), code: e.status }; } };
  fs.mkdirSync(path.join(s.env.HOME, 'repos/Real'), { recursive: true });
  let r = run([path.join(s.env.HOME, 'repos/Real'), '--home', s.home]); assert.equal(r.code, 1); assert.match(r.out, /real projects under ~\/repos/);
  r = run([s.root, '--home', path.join(s.env.HOME, '.local/share/aether-colony')]); assert.equal(r.code, 1); assert.match(r.out, /inside the real home folder/);
  r = run([s.root]); assert.equal(r.code, 1);
  assert.equal(fs.existsSync(path.join(s.root, '.claude')), false, 'a refused install leaves nothing behind');
  s.write('.claude/settings.json', JSON.stringify({ permissions: { allow: ['Bash(ls:*)'] }, hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'echo his-own-hook' }] }] } }));
  r = run([s.root, '--home', s.home]); assert.equal(r.code, 0, r.out); const res = JSON.parse(r.out);
  const set = JSON.parse(s.read('.claude/settings.json'));
  assert.deepEqual(Object.keys(set.hooks).sort(), ['PreCompact', 'PreToolUse', 'SessionStart', 'SubagentStart', 'SubagentStop', 'UserPromptSubmit']);
  assert.equal(set.hooks.PreToolUse.length, 2, 'his own hook is kept beside ours'); assert.ok(set.permissions.ask.includes('Bash(git push *)')); assert.equal(set.permissions.allow[0], 'Bash(ls:*)', 'his own allow entry is kept'); assert.ok(set.permissions.allow.includes('Bash(colony card *)')); assert.ok(!set.permissions.allow.some((e) => (/colony check/.test(e) && !/^Bash\(colony check (plan|--help|(run|plan|list) --help)( \*)?\)$/.test(e)) || /^Bash\(colony( \*|:\*)?\)$/.test(e)), 'of colony check only the read-only plan is added, and no blanket entry'); assert.match(set.statusLine.command, /colony statusline$/);
  run([s.root, '--home', s.home]); assert.equal(JSON.parse(s.read('.claude/settings.json')).hooks.PreToolUse.length, 2, 'installing twice does not double the hooks');
  assert.deepEqual(fs.readdirSync(path.join(s.root, '.claude')).sort(), ['aether', 'settings.json'], 'no command, helper or skill is laid into the project: they are shared');
  const out = execFileSync(res.launcher, ['setup', '--json'], { encoding: 'utf8', cwd: s.root, env: { ...process.env, HOME: s.env.HOME, AETHER_COLONY_HOME: '' } });
  assert.equal(JSON.parse(out).ok, true); assert.ok(fs.existsSync(path.join(s.home, 'registry.json')), 'the launcher keeps machine-wide records in the practice home');
});
