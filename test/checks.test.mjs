// The project's own checks as one list: shown before it runs, run in one call. The program remembers no yes of any kind.
// Every list here is produced by the program from real files in a real git project.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { sandbox } from './helper.mjs';

const made = []; const fresh = (o) => { const s = sandbox(o); made.push(s); return s; }; after(() => made.forEach((s) => s.cleanup()));
// A project whose app lives in a subfolder, as many real projects do. Each script leaves a mark so a run can be seen.
function project() {
  const s = fresh();
  s.write('app/package.json', JSON.stringify({ scripts: { build: 'node -e "require(\'fs\').appendFileSync(\'ran.txt\',\'build\\n\')"', lint: 'node -e "require(\'fs\').appendFileSync(\'ran.txt\',\'lint\\n\')"',
    test: 'node mark.js' } }));
  s.write('app/mark.js', "require('fs').appendFileSync('ran.txt','tests ' + process.argv.slice(2).join(',') + '\\n'); console.log('# tests 2'); console.log('# pass 2'); console.log('# fail 0');\n");
  s.write('app/.gitignore', 'ran.txt\n'); s.sh('git add . && git commit -qm app'); s.run(['setup']);
  return s;
}
const ran = (s) => (fs.existsSync(path.join(s.root, 'app/ran.txt')) ? s.read('app/ran.txt').trim().split('\n') : []);
// What the hook really printed: '' (no opinion: Claude Code decides), or its decision.
const hook = (s, command, cwd = s.root, env) => { const r = s.raw(['guard'], { input: JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd }), env }); if (!r.stdout.trim()) return { decision: 'none' }; const o = JSON.parse(r.stdout).hookSpecificOutput; return { decision: o.permissionDecision, reason: o.permissionDecisionReason }; };

test('check plan lists the project\'s own commands in order and changes nothing', () => {
  const s = project(); const events = s.read('.colony/events.jsonl');
  const p = s.run(['check', 'plan']);
  assert.deepEqual(p.commands, [{ label: 'build', cwd: 'app', command: 'npm run build' }, { label: 'lint', cwd: 'app', command: 'npm run lint' }, { label: 'tests', cwd: 'app', command: 'npm test' }]);
  assert.equal(p.source, 'detected'); assert.equal(p.approved, undefined);
  assert.match(s.raw(['check', 'plan', '--text']).stdout, /1\. build \(in app\/\): npm run build\n\s+2\. lint \(in app\/\): npm run lint\n\s+3\. tests \(in app\/\): npm test\nRun them in one call with: colony check run --all/);
  assert.equal(s.read('.colony/events.jsonl'), events, 'no record was written'); assert.ok(!fs.existsSync(path.join(s.root, '.colony/checks.json'))); assert.deepEqual(ran(s), [], 'nothing was run');
});

test('check run --all runs the whole list once, in order, and stores evidence for each', () => {
  const s = project(); const r = s.run(['check', 'run', '--all']);
  assert.equal(r.ran, 3); assert.equal(r.all_passed, true); assert.deepEqual(r.results.map((x) => [x.label, x.exit_code]), [['build', 0], ['lint', 0], ['tests', 0]]);
  assert.deepEqual(ran(s), ['build', 'lint', 'tests']); assert.deepEqual(r.results[2].tests, { ran: 2, passed: 2, failed: 0 });
  assert.deepEqual(s.run(['check', 'list']).checks.map((c) => c.label).sort(), ['build', 'lint', 'tests']); assert.deepEqual(s.run(['evidence']).checks, s.run(['check', 'list']).checks, 'evidence is the same list, read-only');
  // A failing line is reported as failing, with its last lines, and the rest still run.
  { const pkg = JSON.parse(s.read('app/package.json')); pkg.scripts.lint = 'node -e "console.log(\'bad thing\');process.exit(3)"'; s.write('app/package.json', JSON.stringify(pkg)); }
  const f = s.run(['check', 'run', '--all']); assert.equal(f.all_passed, false); assert.equal(f.results[1].exit_code, 3); assert.match(f.results[1].last_lines.join(' '), /bad thing/); assert.equal(f.results[2].passed, true);
  // The list cannot be used to run something that is not on it.
  for (const extra of [['--', 'touch', 'x'], ['--cwd', 'app'], ['--label', 'x']]) assert.equal(s.run(['check', 'run', '--all', ...extra]).ok, false);
  assert.ok(!fs.existsSync(path.join(s.root, 'x')));
});

test('--only runs one line, narrowed to named files; odd file names are refused and nothing runs', () => {
  const s = project(); s.write('app/a.test.js', ''); s.write('app/b/c.test.js', ''); const r = s.run(['check', 'run', '--only', 'tests', '--files', 'a.test.js,b/c.test.js']);
  assert.equal(r.ran, 1); assert.equal(r.results[0].command, 'npm test -- a.test.js b/c.test.js'); assert.deepEqual(ran(s), ['tests a.test.js,b/c.test.js']);
  for (const bad of ['../outside.js', '-rf', 'a;touch x', '$(id)', '/etc/passwd', 'a b']) { const x = s.run(['check', 'run', '--only', 'tests', '--files', bad]); assert.equal(x.ok, false, bad); }
  assert.equal(s.run(['check', 'run', '--all', '--files', 'a.js']).ok, false, '--files needs --only'); assert.equal(s.run(['check', 'run', '--only', 'nope']).ok, false);
  assert.deepEqual(ran(s), ['tests a.test.js,b/c.test.js'], 'none of the refused calls ran anything');
});

// Every file under a folder, with a fingerprint of its contents.
const snapshot = (dir) => { const out = {}; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else out[path.relative(dir, p)] = fs.readFileSync(p, 'utf8'); } }; if (fs.existsSync(dir)) walk(dir); return out; };

test('no yes is remembered anywhere: a real run writes no approval record, and the guard never answers allow for a check run', () => {
  const s = project(); const homeBefore = snapshot(s.home);
  const forms = ['colony check run --all', 'colony check run --all --phase 1', 'colony check run --only tests --files a.test.js --phase 1', 'colony check plan'];
  const free = ['colony check run -- npm test', 'colony check run --cwd app -- npm test']; // the guard has no rule of its own about check runs
  for (const c of forms) assert.equal(hook(s, c).decision, 'none', `before any run: ${c}`); for (const c of free) assert.equal(hook(s, c).decision, 'none', c);
  s.run(['check', 'run', '--all']); s.run(['check', 'run', '--only', 'tests', '--files', 'a.test.js']); s.run(['check', 'run', '--only', 'tests']); s.run(['check', 'run', '--all']);
  // After real runs the guard still has no opinion (so Claude Code's own question, and the owner's own answer to it, decide every time).
  for (const c of forms) assert.equal(hook(s, c).decision, 'none', `after runs: ${c}`); for (const c of free) assert.equal(hook(s, c).decision, 'none', c);
  assert.equal(hook(s, 'colony check run --all', path.join(s.root, 'app')).decision, 'none');
  // Nothing in the machine-wide folder changed except the project list that setup already keeps there, and no file anywhere is an approval record.
  const homeAfter = snapshot(s.home); assert.deepEqual(Object.keys(homeAfter).sort(), Object.keys(homeBefore).sort(), 'no new machine-wide file');
  const names = [...Object.keys(homeAfter), ...Object.keys(snapshot(path.join(s.root, '.colony')))]; assert.ok(!names.some((f) => /approv|consent|allow|trust/i.test(f)), names.join(' '));
  const plan = s.run(['check', 'plan']); assert.ok(!('approved' in plan)); assert.ok(!/approv/i.test(JSON.stringify(plan)));
  for (const f of Object.keys(snapshot(path.join(s.root, '.colony'))).filter((f) => /^evidence\/.*\.json$/.test(f))) assert.ok(!/approv/i.test(s.read('.colony/' + f)), f);
});

test('a project with no check command gets no question and a plain answer', () => {
  const s = fresh(); s.run(['setup']); assert.deepEqual(s.run(['check', 'plan']).commands, []); assert.match(s.run(['check', 'plan']).text, /No check command was found/);
  assert.equal(s.run(['check', 'run', '--all']).ok, false);
});

test('the old command names an assistant reaches for are answered, not failed', () => {
  const s = project(); assert.deepEqual(s.run(['pheromones', 'list']).notes ?? [], s.run(['note', 'list']).notes ?? []); assert.equal(s.run(['pheromones', 'list']).ok, true); assert.equal(s.run(['flags', 'list']).ok, true);
  assert.equal(s.raw(['status']).stdout, s.card(['status']));
});
