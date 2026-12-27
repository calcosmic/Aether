// Plan and progress: confidence history and the stall rule, derived phase status, real checks.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { sandbox, withPlan, setChecks, PASSING, FULL, listed } from './helper.mjs';

const made = []; const fresh = (o) => { const s = sandbox(o); made.push(s); return s; }; after(() => made.forEach((s) => s.cleanup()));
const round = (s, n, conf, more = []) => s.run(['plan', 'save', '--round', String(n), '--confidence', String(conf), '--target', '95', ...more]);
const status = (s, n = 1) => s.run(['plan', 'show']).phases[n - 1];

test('plan save keeps the confidence history and prints the iteration line', () => {
  const s = fresh(); s.run(['setup']);
  const body = JSON.stringify({ phases: [{ name: 'One', tasks: [{ description: 'a', constraints: ['c'], hints: ['h'] }], criteria: ['works'] }], gaps: ['auth unknown'], delta: 'first draft' });
  const r1 = s.run(['plan', 'save', '--file', '-', '--round', '1', '--confidence', '55', '--target', '95', '--dimensions', 'knowledge=50,requirements=60,risks=40,dependencies=70,effort=55'], { input: body });
  assert.equal(r1.line, 'Iteration 1/8 · Confidence 55%'); assert.equal(r1.stop, false); assert.equal(r1.cap, 8);
  const r2 = round(s, 2, 72); assert.equal(r2.gain, 17); assert.equal(r2.line, 'Iteration 2/8 · Confidence 72%');
  const show = s.run(['plan', 'show']);
  assert.equal(show.rounds, 2); assert.deepEqual(show.history.map((h) => h.confidence), [55, 72]); assert.equal(show.history[0].dimensions.risks, 40);
  assert.equal(show.final, false); assert.deepEqual(show.gaps, ['auth unknown']); assert.equal(show.target, 95); assert.equal(show.cap, 8); assert.equal(show.phases[0].name, 'One', 'a round with no file keeps the plan');
  assert.deepEqual(JSON.parse(s.read('.colony/plan.json')).history.map((h) => h.round), [1, 2]);
});

test('the stop rule is worked out from the saved history: target, stall, cap, accept', () => {
  let s = fresh(); s.run(['setup']);
  assert.equal(round(s, 1, 60).stop, false); assert.equal(round(s, 2, 70).stop, false);
  assert.equal(round(s, 3, 69).stalled, false, 'a slow round below 70 is not a stall');
  const st = round(s, 4, 74); assert.equal(st.stalled, true, 'one slow round at 70 or more ends planning'); assert.equal(st.stop_reason, 'stall'); assert.equal(s.run(['plan', 'show']).stop_reason, 'stall');
  s = fresh(); s.run(['setup']); round(s, 1, 60); round(s, 2, 64); assert.equal(round(s, 3, 80).stalled, false, 'a slow round followed by a good one is not a stall');
  const hit = round(s, 4, 96); assert.equal(hit.stop_reason, 'target');
  { const f = fresh(); f.run(['setup']); f.run(['charter', 'save', '--goal', 'g']); const P = JSON.stringify({ phases: [{ name: 'One', tasks: ['t'] }] }); const r1 = f.run(['plan', 'save', '--file', '-', '--round', '1', '--confidence', '97', '--target', '90', '--cap', '6'], { input: P }); assert.equal(r1.stop_reason, null, 'a first-round score never ends planning by itself'); const r2 = f.run(['plan', 'save', '--file', '-', '--round', '2', '--confidence', '93', '--target', '90', '--cap', '6'], { input: P }); assert.equal(r2.stop_reason, 'target'); assert.equal(f.run(['plan', 'show']).rounds, 2); }
  s = fresh(); s.run(['setup']); let last; for (let i = 1; i <= 4; i++) last = s.run(['plan', 'save', '--round', String(i), '--confidence', String(20 + i * 10), '--target', '80']);
  assert.equal(last.cap, 4); assert.equal(last.stop_reason, 'cap');
  s = fresh(); withPlan(s, []); const p = JSON.parse(s.read('.colony/plan.json')); assert.equal(p.history.length, 1);
  s.run(['plan', 'save', '--round', '2', '--confidence', '40', '--target', '99']); assert.equal(s.run(['plan', 'show']).final, false);
  const acc = s.run(['plan', 'save', '--accept']); assert.equal(acc.stop_reason, 'accepted'); assert.equal(s.run(['plan', 'show']).final, true); assert.equal(s.run(['plan', 'show']).rounds, 2, 'accepting adds no round');
});

test('insert, skip and task boxes; later phases are renumbered and keep their records', () => {
  const s = fresh(); withPlan(s); s.run(['phase', 'start', '1']); s.write('a.txt', '1'); s.run(['phase', 'built', '1']);
  s.run(['check', 'run', '--only', 'tests', '--phase', '2']);
  const ins = s.run(['plan', 'insert', '--name', 'Fix the login bug', '--task', 'find it', '--task', 'fix it', '--criteria', 'login works']);
  assert.equal(ins.id, 2); const names = s.run(['plan', 'show']).phases.map((p) => p.name); assert.deepEqual(names, ['Scaffold', 'Fix the login bug', 'Polish']);
  assert.equal(s.run(['check', 'list', '--phase', '3']).checks.length, 1, 'the check follows Polish to its new number');
  assert.equal(s.run(['plan', 'skip', '2', '--reason', 'not needed']).status, 'skipped'); assert.equal(status(s, 2).status, 'skipped');
  s.run(['plan', 'task', '1.1', '--status', 'done']); s.run(['plan', 'task', '1.2', '--doing']);
  assert.deepEqual(status(s).tasks.map((t) => t.status), ['done', 'doing']); assert.match(s.card(['phase', '1']), /\[✓\] 1\.1: make files\n\s+\[~\] 1\.2: add tests/);
  assert.deepEqual(status(s).tasks[1].depends_on, ['1.1']);
});

test('phase status is derived from what was measured, step by step', () => {
  const s = fresh(); withPlan(s);
  assert.equal(status(s).status, 'pending');
  const st = s.run(['phase', 'start', '1', '--pattern', 'Scout→Plan→Build→Verify']); assert.equal(st.pattern, 'Scout→Plan→Build→Verify'); assert.equal(status(s).status, 'building');
  const empty = s.run(['phase', 'built', '1']); assert.equal(empty.changed_nothing, true); assert.equal(status(s).status, 'built, changed nothing'); assert.match(s.card(['build']), /this build changed nothing/);
  assert.match(s.raw(['card', 'next']).stdout, /changed nothing — build it again/);
  s.run(['phase', 'start', '1']); s.write('src/app.js', 'console.log(1)\n'); s.write('README.md', '# changed\n');
  const built = s.run(['phase', 'built', '1', '--pass', '2', '--fail', '0', '--tools', '14']);
  assert.deepEqual(built.changed_files, ['README.md', 'src/app.js']); assert.equal(built.changed_nothing, false); assert.equal(status(s).status, 'built, not checked');
  setChecks(s, 'echo boom; exit 3'); const fail = s.run(FULL).results[0]; assert.equal(fail.exit_code, 3); assert.equal(fail.passed, false); assert.equal(fail.status, 'check failed');
  assert.match(s.raw(['card', 'next']).stdout, /\/aether-swarm/);
  setChecks(s, `node -e "console.log('# tests 0');console.log('# pass 0');console.log('# fail 0')"`); const zero = s.run(FULL); assert.equal(zero.status, '0 tests ran');
  setChecks(s, PASSING); const pass = s.run(FULL); assert.equal(pass.status, 'checked'); assert.deepEqual(pass.results[0].tests, { ran: 3, passed: 3, failed: 0 });
  s.sh('git add -A && git commit -qm save'); assert.equal(status(s).status, 'checked', 'saving a commit does not make the check stale');
  s.write('src/app.js', 'console.log(2)\n'); assert.equal(status(s).status, 'checked on older code');
  const adv = s.run(['phase', 'advance', '1', '--lesson', 'Small steps work']);
  assert.equal(adv.completed.label, 'checked on older code'); assert.equal(adv.next.id, 2); assert.equal(status(s).label, 'done — checked on older code'); assert.equal(adv.lessons[0].line, '[0.5] general: Small steps work');
  s.write('src/app.js', 'console.log(3)\n'); assert.equal(status(s).label, 'done — checked on older code', 'a finished phase keeps the label it had');
  // …until the whole list passes for that phase on the code as it stands: the program's own measurement then says "checked".
  assert.equal(s.run(['seal', '--dry']).recheck.includes(1), true); const one = s.run(['check', 'run', '--only', 'tests', '--phase', '1']); assert.deepEqual(one.relabelled, [], 'one line of the list never re-labels');
  assert.equal(status(s).label, 'done — checked on older code');
  const again = s.run(['check', 'run', '--all', '--phase', '1']); assert.deepEqual(again.relabelled, [1]); assert.equal(status(s).label, 'done — checked');
  setChecks(s, 'echo boom; exit 3'); assert.deepEqual(s.run(['check', 'run', '--all', '--phase', '1']).relabelled, [], 'a failing run re-labels nothing'); assert.equal(status(s).label, 'done — checked', 'and never takes a label back');
});

test('check run really runs the command and stores what it measured', () => {
  const s = fresh(); withPlan(s); s.run(['phase', 'start', '1']); s.write('made-by-check.sh', 'echo "ran in $(basename $PWD)" > proof.txt\n');
  const r = listed(s, 'sh made-by-check.sh', { label: 'build' });
  assert.equal(s.read('proof.txt'), 'ran in project\n', 'the command ran, in the project folder'); assert.equal(r.exit_code, 0); assert.equal(r.tests, null); assert.equal(r.label, 'build');
  const ev = JSON.parse(s.read(`.colony/evidence/${r.id}.json`)); assert.equal(ev.command, 'npm run build', 'the stored command is the list\'s own line'); assert.match(ev.output_hash, /^[0-9a-f]{64}$/); assert.match(ev.tree, /^[0-9a-f]{24}$/); assert.ok(ev.duration_ms >= 0);
  const out = listed(s, 'printf "line1\\nlast line\\n"; exit 7'); assert.equal(out.exit_code, 7); assert.ok(out.last_lines.includes('line1') && out.last_lines.includes('last line')); assert.equal(s.raw(['check', 'run', '--only', 'lint']).status, 0, 'a failing check is data, not a colony error');
  const slow = listed(s, 'sleep 5', { label: 'types', timeout: 1 }); assert.equal(slow.timed_out, true); assert.equal(slow.passed, false);
  const job = listed(s, 'git diff --stat', { label: 'lint', job: 'fix a typo' }); assert.equal(job.phase, null); assert.equal(job.job, 'fix a typo');
  assert.equal(s.run(['check', 'list']).checks.length, 5); assert.equal(s.run(['check', 'run']).ok, false);
  for (const [text, want] of [['Tests:       1 failed, 11 passed, 12 total', { ran: 12, passed: 11, failed: 1 }], ['===== 3 passed, 1 failed in 0.12s =====', { ran: 4, passed: 3, failed: 1 }], ['test result: ok. 5 passed; 0 failed; 0 ignored', { ran: 5, passed: 5, failed: 0 }], ['--- PASS: TestA (0.00s)\n--- FAIL: TestB (0.00s)', { ran: 2, passed: 1, failed: 1 }], ['  7 passing (12ms)\n  2 failing', { ran: 9, passed: 7, failed: 2 }]]) {
    s.write('out.txt', text + '\n'); assert.deepEqual(listed(s, 'cat out.txt', { label: 'tests' }).tests, want, text);
  }
});

test('a phase with no start snapshot is labelled unmeasured rather than guessed; no-git folders are measured too', () => {
  const s = fresh({ git: false }); withPlan(s);
  const b = s.run(['phase', 'built', '1']); assert.equal(b.changed_nothing, false); assert.match(s.card(['build']), /change not measured/);
  s.run(['phase', 'start', '2']); assert.equal(s.run(['phase', 'built', '2']).changed_nothing, true);
  s.run(['phase', 'start', '2']); s.write('new.txt', 'x'); assert.deepEqual(s.run(['phase', 'built', '2']).changed_files, ['new.txt']);
  assert.equal(s.run(['phase', 'advance', '--anyway']).anyway, true);
});

test('a check can be run from a subfolder of the project, and never from outside it', () => {
  const s = fresh(); s.run(['setup']); fs.mkdirSync(path.join(s.root, 'app')); fs.writeFileSync(path.join(s.root, 'app/marker.txt'), 'x');
  const r = listed(s, 'ls marker.txt', { cwd: 'app' }); assert.equal(r.exit_code, 0, 'the command runs in the folder its package.json is in');
  for (const bad of ['..', '/', s.env.HOME]) assert.equal(s.run(['check', 'run', '--all', '--cwd', bad]).ok, false, bad);
});
