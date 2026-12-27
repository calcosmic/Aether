// things that broke only because of the shape of a real repo. Each test fails on the code before its fix.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { sandbox } from './helper.mjs';

const made = []; const fresh = (o) => { const s = sandbox(o); made.push(s); return s; }; after(() => made.forEach((s) => s.cleanup()));
const plan1 = (s) => s.run(['plan', 'save', '--file', '-', '--round', '2', '--confidence', '95', '--target', '90', '--accept'], { input: JSON.stringify({ phases: [{ name: 'Part 1', tasks: ['make part 1'] }] }) });

test('a repo with no checks: the seal question does not claim nothing was built when something was', () => {
  const s = fresh(); s.run(['setup']); s.run(['charter', 'save', '--goal', 'Write a note']); plan1(s);
  s.run(['phase', 'start', '1']); s.write('note.txt', 'x'); s.run(['phase', 'built', '1']); s.run(['phase', 'advance', '1']);
  const ask = s.card(['seal-ask']);
  assert.match(ask, /N O T   V E R I F I E D/); assert.doesNotMatch(ask, /nothing was built/); assert.match(ask, /already moved on/);
});
test('a repo with no plan at all still says nothing was built', () => {
  const s = fresh(); s.run(['setup']); s.run(['charter', 'save', '--goal', 'Write a note']);
  assert.match(s.card(['seal-ask']), /Nothing was planned or built|nothing was built/);
});

test('a check that cannot start because the project\'s tools are missing says so; a real test failure does not', () => {
  const s = fresh(); s.run(['setup']); s.run(['charter', 'save', '--goal', 'Add a helper']); plan1(s);
  s.write('package.json', JSON.stringify({ scripts: { test: 'definitely-not-installed-tool --run' } })); s.sh('git add . && git commit -qm pkg'); s.run(['phase', 'start', '1']);
  const r = s.run(['check', 'run', '--all', '--phase', '1']); assert.equal(r.all_passed, false); assert.equal(r.results[0].exit_code, 127);
  assert.equal(r.results[0].tools_missing, true); assert.match(r.results[0].note, /not seem to be installed/);
  s.write('package.json', JSON.stringify({ scripts: { test: 'node -e "process.exit(1)"' } })); s.sh('git add . && git commit -qm pkg2');
  const f = s.run(['check', 'run', '--all', '--phase', '1']); assert.equal(f.results[0].exit_code, 1); assert.equal(f.results[0].tools_missing, undefined);
});
test('the playbooks tell Claude not to go looking into an install when tools are missing', () => {
  const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'playbooks');
  for (const f of ['continue-check.md', 'build-wave.md']) assert.match(fs.readFileSync(path.join(root, f), 'utf8'), /tools_missing/, f);
});

test('the all-phases-done screen does not celebrate work nobody checked', () => {
  const s = fresh(); s.run(['setup']); s.run(['charter', 'save', '--goal', 'Write a note']); plan1(s);
  s.run(['phase', 'start', '1']); s.write('note.txt', 'x'); s.run(['phase', 'built', '1']); s.run(['phase', 'advance', '1']);
  const c = s.card(['complete']); assert.doesNotMatch(c, /PROJECT COMPLETE/); assert.match(c, /N O T   V E R I F I E D/);
});

test('a project whose only manifest is a Makefile gets its own build / lint / test targets as its checks', () => {
  const s = fresh(); s.write('Makefile', 'VERSION := 1\n\nbuild:\n\t@echo built\n\ntest: test-a\n\t@echo ok\n\ntest-a:\n\t@echo a\n'); s.sh('git add . && git commit -qm mk');
  const p = s.run(['check', 'plan']); assert.deepEqual(p.commands.map((x) => [x.label, x.command]), [['build', 'make build'], ['tests', 'make test']]);
  s.write('Makefile', 'VERSION := 1\nnotatarget:\n\t@echo hi\n'); s.sh('git add . && git commit -qm mk2');
  assert.deepEqual(s.run(['check', 'plan']).commands, [], 'a variable or a target with another name is not a check');
  s.write('Makefile', 'lint:\n\t@echo fine\ntests:\n\t@echo ok\n'); s.sh('git add . && git commit -qm mk3');
  assert.deepEqual(s.run(['check', 'plan']).commands.map((x) => x.command), ['make lint', 'make tests']);
});

test('a Makefile check is never narrowed: --files deploy does not run the deploy target; every file must be a real file in the project', () => {
  const s = fresh(); s.write('Makefile', 'test:\n\t@echo whole-test > ran.txt\n\ndeploy:\n\t@echo DEPLOYED > deployed.txt\n'); s.write('t.txt', 'x'); s.sh('git add . && git commit -qm mk');
  s.run(['setup']); s.run(['charter', 'save', '--goal', 'x']); plan1(s); s.run(['phase', 'start', '1']);
  assert.match(s.run(['check', 'plan']).before_builders, /cannot be narrowed to files/);
  const bad = s.run(['check', 'run', '--only', 'tests', '--files', 'deploy', '--phase', '1']); assert.equal(bad.ok, false); assert.equal(fs.existsSync(path.join(s.root, 'deployed.txt')), false);
  const r = s.run(['check', 'run', '--only', 'tests', '--files', 't.txt', '--phase', '1']);
  assert.equal(r.results[0].command, 'make test'); assert.match(r.results[0].narrowing_note, /cannot be narrowed to files; ran the whole check/); assert.equal(fs.existsSync(path.join(s.root, 'deployed.txt')), false);
  assert.equal(s.run(['check', 'run', '--only', 'tests', '--files', 'nope.txt', '--phase', '1']).ok, false, 'a file that does not exist is refused');
  fs.symlinkSync('/etc/hosts', path.join(s.root, 'link.txt')); assert.equal(s.run(['check', 'run', '--only', 'tests', '--files', 'link.txt', '--phase', '1']).ok, false, 'a link is refused');
});
