// Oracle, swarm, council, dream, chaos, archaeology, organize, helper types): pinned as tests.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { sandbox } from './helper.mjs';

const made = []; const fresh = (o) => { const s = sandbox(o); made.push(s); return s; }; after(() => made.forEach((s) => s.cleanup()));
function project(goal = 'Add two small helpers') { const s = fresh(); s.write('a.txt', 'a\n'); s.sh('git add . && git commit -qm first'); s.run(['setup']); s.run(['charter', 'save', '--goal', goal]); return s; }

test('the Dreamer writing its journal and the swarm keeping a before-copy raise no box; a record still does', () => {
  const s = project(); const g = (f, tool = 'Write') => s.guard(tool, { file_path: path.join(s.root, f) }).decision;
  for (const f of ['.colony/dreams/2026-12-25-2347.md', '.colony/swarm/swarm-1/before/a.ts', '.colony/oracle/synthesis.md', '.colony/reports/chaos-x.md']) assert.equal(g(f), 'allow', f);
  for (const f of ['.colony/lessons.json', '.colony/notes.json', '.colony/dreams.json', '.colony/swarmy.json']) assert.equal(g(f), 'ask', f);
});

const plan1 = (s) => s.run(['plan', 'save', '--file', '-', '--round', '2', '--confidence', '95', '--target', '90', '--accept'], { input: JSON.stringify({ phases: [{ name: 'Part 1', tasks: ['make part 1'] }] }) });

test('dreams nobody has read are counted with the latest title on the welcome and status screens and before a build; once interpreted they stop', () => {
  const s = project(); plan1(s);
  assert.ok(!/💭/.test(s.card(['welcome'])), 'no dream, no line'); assert.ok(!/💭/.test(s.card(['status'])));
  s.write('.colony/dreams/2026-12-25-2347.md', '# Dream journal\n\n## Dream 1: Twenty is not everyone\nx\n\n## Dream 2: Side doors\ny\n\n## Closing reflection\nz\n');
  for (const card of ['welcome', 'status']) assert.match(s.card([card]), /💭 2 dreams waiting — latest: "Twenty is not everyone" — \/aether-interpret/, card);
  const st = s.run(['phase', 'start', '1']); assert.match(st.dreams_waiting, /2 dreams waiting/);
  s.write('.colony/dreams/2026-12-26-0101.md', '## Dream 1: A later thought\nx\n');
  assert.match(s.card(['welcome']), /💭 3 dreams waiting in 2 journals — latest: "A later thought"/);
  s.run(['decision', 'add', 'Interpreted 2026-12-25-2347.md: two notes kept', '--area', 'dreams']);
  assert.match(s.card(['status']), /💭 1 dream waiting — latest: "A later thought"/);
  s.run(['decision', 'add', 'Interpreted 2026-12-26-0101: nothing taken up', '--area', 'dreams']);
  assert.ok(!/💭/.test(s.card(['welcome']))); assert.ok(!/💭/.test(s.card(['status']))); assert.equal(s.run(['phase', 'start', '1']).dreams_waiting, null);
});

test('a build that pushes a code file past 300 lines, or lands more than 10 new files in one folder, earns a tidy-up nudge; a small build earns none', () => {
  const s = project(); plan1(s); const lines = (n) => Array.from({ length: n }, (_, i) => `export const v${i} = ${i};`).join('\n') + '\n';
  s.write('src/big.ts', lines(290)); s.write('src/notes.md', lines(900)); s.sh('git add . && git commit -qm base');
  s.run(['phase', 'start', '1']); s.write('src/small.ts', lines(20));
  assert.equal(s.run(['phase', 'built', '1']).tidy, null, 'a small change earns no nudge');
  s.write('src/big.ts', lines(320)); s.write('src/notes.md', lines(950));
  const b = s.run(['phase', 'built', '1']); assert.deepEqual(b.tidy.big_files.map((x) => x.file), ['src/big.ts'], 'only the code file this build changed, never a document');
  assert.equal(b.tidy.big_files[0].lines, 320); assert.match(b.tidy.line, /^🧹 Getting big: src\/big\.ts is now 320 lines — \/aether-go "tidy up src\/big\.ts without changing what it does"/);
  const s2 = project(); plan1(s2); s2.run(['phase', 'start', '1']); for (let i = 0; i < 11; i++) s2.write(`pile/f${i}.ts`, 'export {};\n'); for (let i = 0; i < 10; i++) s2.write(`fine/f${i}.ts`, 'export {};\n');
  const c = s2.run(['phase', 'built', '1']); assert.deepEqual(c.tidy.crowded, [{ folder: 'pile', new_files: 11 }]); assert.match(c.tidy.line, /11 new files landed in pile\//);
});

test('the program shows the opening banner itself when a command opens with a question or a background helper; never for the look-only forms', () => {
  const s = project(); const say = (prompt) => { const r = s.raw(['notice'], { input: JSON.stringify({ prompt, cwd: s.root }) }); return r.stdout.trim() ? JSON.parse(r.stdout) : null; };
  const docs = ['commands', 'playbooks'].flatMap((d) => fs.readdirSync(new URL(`../${d}/`, import.meta.url)).map((f) => fs.readFileSync(new URL(`../${d}/${f}`, import.meta.url), 'utf8'))).join('\n');
  const want = { '/aether-council': 'A N T   C O U N C I L', '/aether-council "Should we split money.ts?"': 'A N T   C O U N C I L', '/aether-oracle': 'R E S E A R C H   W I Z A R D', '/aether-oracle how do dates work': 'R E S E A R C H   W I Z A R D',
    '/aether-dream': 'T H E   D R E A M E R   A W A K E N S', '/aether-chaos lib/money.ts': 'R E S I L I E N C E   T E S T E R   A C T I V E', '/aether-archaeology lib/money.ts': 'T H E   A R C H A E O L O G I S T   A W A K E N S',
    '/aether-organize': 'C O D E B A S E   H Y G I E N E', '/aether-interpret': 'D R E A M   I N T E R P R E T E R', '/aether-swarm "tests fail in money"': 'S W A R M   D E P L O Y E D' };
  for (const [prompt, title] of Object.entries(want)) { const o = say(prompt); assert.ok(o, prompt); assert.ok(o.systemMessage.includes(title), `${prompt}: ${o.systemMessage}`); assert.equal(o.systemMessage.split('\n').length, 3, 'a three-line banner');
    assert.match(o.hookSpecificOutput.additionalContext, /Do not draw or print that banner again/);
    const plain = { 'R E S E A R C H   W I Z A R D': 'ORACLE ANT — RESEARCH WIZARD' }[title] || title.replace(/   /g, '\u0000').replace(/ /g, '').replace(/\u0000/g, ' '); assert.ok(docs.includes(`--title "${plain}"`), `an instruction file really draws "${plain}"`);
    assert.equal(o.systemMessage, s.raw(['card', 'banner', '--title', plain, '--emoji', o.systemMessage.split('\n')[1].split(' ')[0]]).stdout.trimEnd(), 'the same banner the card verb draws'); }
  for (const prompt of ['/aether-swarm', '/aether-oracle status', '/aether-oracle stop', '/aether-oracle resume', '/aether-oracle promote --force', '/aether-council history', '/aether-archaeology', '/aether-chaos', '/aether-chaos on', '/aether-chaos off', '/aether-status', 'please organize my files', '/aether-dreamer']) assert.equal(say(prompt), null, prompt);
  const bare = fresh(); assert.equal(bare.raw(['notice'], { input: JSON.stringify({ prompt: '/aether-dream', cwd: bare.root }) }).stdout.trim(), '', 'nothing in a folder Aether is not set up in');
});

test('the research wizard banner is spaced out on both sides of its dash; an ordinary-case subtitle is left as written', () => {
  const s = project(); const b = (t) => s.raw(['card', 'banner', '--title', t, '--emoji', '🔮']).stdout.split('\n')[1];
  assert.equal(b('ORACLE ANT — RESEARCH WIZARD'), '🔮 O R A C L E   A N T — R E S E A R C H   W I Z A R D');
  assert.equal(b('CHAOS ANT — Resilience Tester'), '🔮 C H A O S   A N T — Resilience Tester');
});

test('the stress test after builds is off until he switches it on, and his switch reaches every brief', () => {
  const s = project(); assert.equal(s.run(['brief']).stress_test, 'off');
  s.run(['pref', 'set', 'stress_test', 'on']); assert.equal(s.run(['brief']).stress_test, 'on'); assert.equal(s.run(['pref', 'get', 'stress_test']).value, 'on');
  s.run(['pref', 'set', 'stress_test', 'off']); assert.equal(s.run(['brief']).stress_test, 'off');
});

test('a job save point touches nothing; roll-back puts back only the named tracked files and leaves every new file in place, listed', () => {
  const s = project(); const read = (f) => fs.readFileSync(path.join(s.root, f), 'utf8');
  s.write('lib/money.ts', 'good\n'); s.write('lib/other.ts', 'saved\n'); s.write('lib/gone.ts', 'will be deleted by the fix\n'); s.sh('git add . && git commit -qm two');
  s.write('lib/other.ts', 'his unsaved edit\n'); s.write('notes.txt', 'his untracked note\n');
  const status = s.sh('git status --porcelain').toString(); const stashes = s.sh('git stash list').toString();
  const m = s.run(['savepoint', 'make', '--job', 'swarm-77']); assert.match(m.save_point, /^[0-9a-f]{40}$/); assert.equal(m.line, `💾 Save point: ${m.save_point.slice(0, 7)}`);
  assert.equal(s.sh('git status --porcelain').toString(), status, 'making it changes no file'); assert.equal(s.sh('git stash list').toString(), stashes, 'and leaves his stash list alone');
  // the fix: one file changed, one deleted, one created, his untracked note edited; meanwhile he keeps typing in another file
  s.write('lib/money.ts', 'the fix\n'); fs.rmSync(path.join(s.root, 'lib/gone.ts')); s.write('lib/new-helper.ts', 'made by the fix\n'); s.write('notes.txt', 'the fix wrote here\n'); s.write('lib/other.ts', 'his unsaved edit, continued\n');
  assert.equal(s.run(['savepoint', 'restore', '--job', 'swarm-77']).changed, false, 'no file named, nothing put back');
  assert.equal(s.run(['savepoint', 'restore', '--job', 'swarm-78', '--files', 'lib/money.ts']).changed, false, 'no save point for that job');
  for (const bad of ['../outside.txt', '/etc/hosts']) assert.equal(s.run(['savepoint', 'restore', '--job', 'swarm-77', '--files', bad]).changed, false, bad);
  const pre = s.run(['savepoint', 'restore', '--job', 'swarm-77', '--preview', '--files', 'lib/money.ts', '--files', 'lib/new-helper.ts']); assert.deepEqual(pre.would_restore, ['lib/money.ts']); assert.equal(read('lib/money.ts'), 'the fix\n', 'a preview changes nothing');
  const r = s.run(['savepoint', 'restore', '--job', 'swarm-77', '--files', 'lib/money.ts', '--files', 'lib/gone.ts', '--files', 'lib/new-helper.ts', '--files', 'notes.txt']);
  assert.deepEqual(r.restored.sort(), ['lib/gone.ts', 'lib/money.ts']); assert.deepEqual(r.new_files_left, ['lib/new-helper.ts']); assert.deepEqual(r.not_tracked, ['notes.txt']);
  assert.equal(read('lib/money.ts'), 'good\n'); assert.equal(read('lib/gone.ts'), 'will be deleted by the fix\n');
  assert.equal(read('lib/new-helper.ts'), 'made by the fix\n', 'a file the fix created is neither moved nor deleted'); assert.equal(read('notes.txt'), 'the fix wrote here\n', 'a file git does not track is not touched');
  assert.equal(read('lib/other.ts'), 'his unsaved edit, continued\n', 'a file that was not named is left exactly as he has it');
  assert.match(r.line, /Rolled back to the save point: 2 files put back\./); assert.equal(r.new_files_line, 'These new files were left in place: lib/new-helper.ts'); assert.match(r.not_put_back_line, /notes\.txt/);
  assert.ok(!fs.existsSync(path.join(s.root, '.colony/swarm/swarm-77/set-aside')), 'there is no set-aside folder: nothing is moved');
  assert.equal(s.sh(`git show ${r.undo_ref}:lib/money.ts`).toString(), 'the fix\n', 'the undone fix can still be got back');
  for (const cmd of ['colony savepoint make --job swarm-77', 'colony savepoint restore --job swarm-77 --files lib/money.ts']) assert.equal(s.guard('Bash', { command: cmd }).decision, 'allow', cmd);
});

test('roll-back never changes git\'s folder, the records or Claude Code\'s settings at any depth, however the name is spelled or linked', () => {
  const s = project(); const read = (f) => fs.readFileSync(path.join(s.root, f), 'utf8');
  // his settings are tracked here, top level and nested, so a naive roll-back WOULD restore them
  s.write('.claude/settings.json', '{"v":1}\n'); s.write('app/.claude/settings.local.json', '{"v":1}\n'); s.write('app/.claude/notes.md', 'v1\n'); s.write('.claude/kits/.claude/settings.json', '{"v":1}\n'); s.write('lib/a.ts', 'a1\n'); s.sh('git add -f . ":!.colony" && git commit -qm base');
  s.run(['savepoint', 'make', '--job', 'swarm-9']); s.write('.claude/kits/.claude/settings.json', '{"v":2}\n');
  s.write('.claude/settings.json', '{"v":2}\n'); s.write('app/.claude/settings.local.json', '{"v":2}\n'); s.write('app/.claude/notes.md', 'v2\n'); s.write('lib/a.ts', 'a2\n');
  const insensitive = fs.existsSync(path.join(s.root, '.CLAUDE')); // this disk treats .CLAUDE as .claude (macOS)
  const names = ['.claude/settings.json', 'app/.claude/settings.local.json', '.claude/kits/.claude/settings.json', '.git/config', '.colony/notes.json', '.claude', 'app/.claude', 'app', ...(insensitive ? ['.CLAUDE/Settings.json', 'app/.Claude/SETTINGS.local.json', '.GIT/config', '.Colony/notes.json'] : [])];
  const notes = read('.colony/notes.json'); const config = read('.git/config');
  assert.equal(s.run(['savepoint', 'restore', '--job', 'swarm-9', '--files', '.', '--files', 'lib/a.ts']).changed, false, 'the project folder itself is not a file to put back'); assert.equal(read('lib/a.ts'), 'a2\n');
  const r = s.run(['savepoint', 'restore', '--job', 'swarm-9', ...names.flatMap((f) => ['--files', f]), '--files', 'lib/a.ts', '--files', 'app/.claude/notes.md']);
  assert.deepEqual(r.restored.sort(), ['app/.claude/notes.md', 'lib/a.ts'], 'only the ordinary files are put back'); assert.equal(read('lib/a.ts'), 'a1\n'); assert.equal(read('app/.claude/notes.md'), 'v1\n');
  assert.equal(read('.claude/settings.json'), '{"v":2}\n', 'his settings are as he has them now'); assert.equal(read('app/.claude/settings.local.json'), '{"v":2}\n', 'the nested settings too');
  assert.deepEqual(r.skipped.sort(), ['.claude/kits/.claude/settings.json', '.claude/settings.json', 'app/.claude/settings.local.json']); assert.equal(read('.claude/kits/.claude/settings.json'), '{"v":2}\n', 'a settings file under a second .claude folder too'); assert.equal(read('.colony/notes.json').length > 0, true); assert.equal(read('.git/config'), config); assert.ok(notes);
  // the same holds for a whole-phase roll-back, which names no files at all
  const p = project(); plan1(p); p.write('.claude/settings.json', '{"v":1}\n'); p.write('sub/.claude/settings.json', '{"v":1}\n'); p.write('lib/a.ts', 'a1\n'); p.sh('git add -f . ":!.colony" && git commit -qm base');
  p.run(['phase', 'start', '1']); p.write('.claude/settings.json', '{"v":2}\n'); p.write('sub/.claude/settings.json', '{"v":2}\n'); p.write('lib/a.ts', 'a2\n');
  const rb = p.run(['phase', 'rollback', '1']); assert.deepEqual(rb.restored, ['lib/a.ts']); assert.equal(p.read('.claude/settings.json'), '{"v":2}\n'); assert.equal(p.read('sub/.claude/settings.json'), '{"v":2}\n');
});

test('the save point is what git holds, not what a note says: a rewritten or ref-less note rolls nothing back', () => {
  const s = project(); const read = (f) => fs.readFileSync(path.join(s.root, f), 'utf8');
  s.write('lib/money.ts', 'older\n'); s.sh('git add . && git commit -qm older'); const older = s.sh('git rev-parse HEAD').toString().trim();
  s.write('lib/money.ts', 'good\n'); s.sh('git add . && git commit -qm good'); const m = s.run(['savepoint', 'make', '--job', 'swarm-5']); s.write('lib/money.ts', 'the fix\n');
  s.write('.colony/swarm/swarm-5/savepoint.json', JSON.stringify({ job: 'swarm-5', save_point: older }));
  const forged = s.run(['savepoint', 'restore', '--job', 'swarm-5', '--files', 'lib/money.ts']); assert.equal(forged.changed, false); assert.match(forged.reason, /does not match/); assert.equal(read('lib/money.ts'), 'the fix\n');
  s.write('.colony/swarm/swarm-6/savepoint.json', JSON.stringify({ job: 'swarm-6', save_point: older })); assert.equal(s.run(['savepoint', 'restore', '--job', 'swarm-6', '--files', 'lib/money.ts']).changed, false); assert.equal(read('lib/money.ts'), 'the fix\n');
  s.write('.colony/swarm/swarm-5/savepoint.json', JSON.stringify({ job: 'swarm-5', save_point: m.save_point }));
  assert.deepEqual(s.run(['savepoint', 'restore', '--job', 'swarm-5', '--files', 'lib/money.ts']).restored, ['lib/money.ts']); assert.equal(read('lib/money.ts'), 'good\n');
  // and a phase: the ref decides, a plan record pointing elsewhere is refused
  const p = project(); plan1(p); p.write('k.txt', 'older\n'); p.sh('git add . && git commit -qm k'); const old2 = p.sh('git rev-parse HEAD').toString().trim(); p.write('k.txt', 'start\n'); p.sh('git add . && git commit -qm k2');
  p.run(['phase', 'start', '1']); p.write('k.txt', 'built\n'); const plan = JSON.parse(p.read('.colony/plan.json')); plan.phases[0].started.save_point = old2; p.write('.colony/plan.json', JSON.stringify(plan));
  const rb = p.run(['phase', 'rollback', '1']); assert.equal(rb.changed, false); assert.match(rb.reason, /does not match/); assert.equal(p.read('k.txt'), 'built\n');
});

test('a phase\'s family tree and build summary count only the helpers of its build, not ones sent before it started', () => {
  const s = project(); plan1(s); const at = (t) => ({ env: { COLONY_NOW: t } });
  // a bug hunt before the phase is built: its helpers are filed under the phase that is next in line
  const hunter = s.run(['spawn', 'open', '--caste', 'tracker', '--task', 'Error analyst: an earlier bug'], at('2026-12-26T01:00:00Z')).name; s.run(['spawn', 'close', hunter, '--ok', '--tools', '40', '--summary', 'found it'], at('2026-12-26T01:05:00Z'));
  s.run(['phase', 'start', '1'], at('2026-12-26T02:00:00Z'));
  const builder = s.run(['spawn', 'open', '--caste', 'builder', '--task', 'make part 1', '--phase', '1'], at('2026-12-26T02:01:00Z')).name; s.run(['spawn', 'close', builder, '--ok', '--tools', '5', '--summary', 'made'], at('2026-12-26T02:03:00Z'));
  s.write('part1.txt', 'x\n'); s.run(['phase', 'built', '1'], at('2026-12-26T02:04:00Z'));
  const t = s.run(['spawn', 'tree', '--phase', '1']); assert.deepEqual(t.tree.map((x) => x.name), [builder]); assert.ok(!t.text.includes(hunter));
  const card = s.card(['build']); assert.match(card, /Workers:  1 passed  0 failed  \(1 total\)/); assert.match(card, /Tools:    5 calls/);
  assert.ok(s.run(['spawn', 'tree', '--all']).tree.some((x) => x.name === hunter), 'the whole-project tree still has everyone');
});

test('a helper sent as a different type than the spawn plan drew gets a name from its own type\'s list', () => {
  const s = project(); s.run(['plan', 'save', '--file', '-', '--round', '2', '--confidence', '95', '--target', '90', '--accept'], { input: JSON.stringify({ phases: [{ name: 'Reviews', tasks: ['review the code quality', 'review the dependencies', 'build the thing'] }] }) });
  s.run(['phase', 'start', '1']); s.card(['spawn-plan', '--phase', '1']); // drawn before anyone was cast: every task is pencilled in as a Builder
  const words = (caste) => new RegExp(`^(${{ auditor: 'Review|Inspect|Exam|Scrutin|Verify|Check|Audit|Assess', gatekeeper: 'Guard|Protect|Secure|Shield|Defend|Bar|Gate|Checkpoint' }[caste]})-\\d+$`);
  const aud = s.run(['spawn', 'open', '--caste', 'auditor', '--task-id', '1.1', '--task', 'review the code quality', '--phase', '1']); assert.match(aud.name, words('auditor'), aud.name);
  const gate = s.run(['spawn', 'open', '--caste', 'gatekeeper', '--task-id', '1.2', '--task', 'review the dependencies', '--phase', '1']); assert.match(gate.name, words('gatekeeper'), gate.name);
  const planned = JSON.parse(s.read('.colony/plan.json')).phases[0].names['1.3']; assert.equal(s.run(['spawn', 'open', '--caste', 'builder', '--task-id', '1.3', '--task', 'build the thing', '--phase', '1']).name, planned, 'a Builder sent as planned keeps the plan\'s name');
});

test('a same-size edit made in the same second as the last save is still seen as a change', () => {
  for (let i = 0; i < 6; i++) { // the miss needed the copy of git's index to be stamped a second later than the edit: several tries cross a second boundary
    const s = project(); s.write('k.ts', 'a1\n'); s.sh('git add . && git commit -qm k'); const before = s.run(['savepoint', 'make', '--job', `j${i}`]).save_point;
    s.write('k.ts', 'a2\n'); const wait = 1000 - (Date.now() % 1000) + 30; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, i % 2 ? wait : 0);
    const r = s.run(['savepoint', 'restore', '--job', `j${i}`, '--files', 'k.ts']); assert.deepEqual(r.restored, ['k.ts'], `try ${i}: the edit was seen and put back (save point ${before.slice(0, 7)})`); assert.equal(s.read('k.ts'), 'a1\n');
  }
});
