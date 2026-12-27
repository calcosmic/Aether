// Cards: every fixed screen stays within 25 lines in every state, Next Up is worked out from the records,
// and status words are derived, never typed in.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { sandbox, withPlan, setChecks, PASSING, FULL } from './helper.mjs';

const made = []; const fresh = (o) => { const s = sandbox(o); made.push(s); return s; }; after(() => made.forEach((s) => s.cleanup()));
const names = (s) => /^Cards: (.*)$/m.exec(s.raw(['help']).stdout)[1].split(', ');
const RULE = '━'.repeat(50);

function busy(s) { // a project with a lot in it, made only through the real verbs
  s.run(['setup']); s.run(['charter', 'save', '--goal', 'Build a very large thing with a very long goal sentence that keeps going on and on to test how the cards cut long text down to size']);
  s.run(['plan', 'save', '--file', '-', '--round', '1', '--confidence', '90', '--target', '80'], { input: JSON.stringify({ phases: Array.from({ length: 14 }, (_, i) => ({ name: `Phase number ${i + 1} with quite a long descriptive name`, tasks: Array.from({ length: 9 }, (_, t) => `task ${t + 1} of phase ${i + 1} described at some length`), criteria: ['one', 'two', 'three'] })) }) });
  for (let i = 0; i < 12; i++) { s.run(['note', 'add', i % 2 ? 'focus' : 'redirect', `steering note number ${i} with some length to it`]); s.run(['flag', 'add', `flag number ${i}`, '--type', i % 3 ? 'issue' : 'blocker']); s.run(['lesson', 'add', `lesson number ${i} learned the hard way`]); s.run(['midden', 'add', `failure number ${i}`, '--category', 'timeout']); s.run(['grave', 'add', `src/file${i}.js`, '--what', 'tried', '--why', 'failed']); s.run(['shelf', 'add', `idea ${i}`]); s.run(['decision', 'add', `decision ${i}`, '--area', 'direction']); }
  s.run(['phase', 'start', '1']); for (let i = 0; i < 4; i++) s.run(['spawn', 'open', '--caste', 'builder', '--task', `task ${i}`]);
  s.write('a.txt', 'x'); s.run(['phase', 'built', '1']); s.run(FULL);
}

test('no card is ever longer than 25 lines: empty folder, new project, busy project, finished project', () => {
  const empty = fresh(); const fresh1 = fresh(); fresh1.run(['setup']); const full = fresh(); busy(full);
  const done = fresh(); withPlan(done); for (const n of [1, 2]) { done.run(['phase', 'start', String(n)]); done.write(`f${n}`, 'x'); done.run(['phase', 'built', String(n)]); done.run(FULL); done.run(['phase', 'advance', String(n)]); } done.run(['seal']);
  const all = names(empty); assert.ok(all.length >= 45, `${all.length} cards`);
  for (const [label, s] of [['empty', empty], ['new', fresh1], ['busy', full], ['finished', done]]) for (const n of all) {
    const out = s.card([n]); const lines = out.replace(/\n$/, '').split('\n'); assert.ok(lines.length <= 25, `${n} in a ${label} project is ${lines.length} lines`);
    assert.ok(!/undefined|NaN|\[object Object\]/.test(out), `${n} in a ${label} project shows a raw value:\n${out}`);
  }
  for (const n of ['phase', 'plan', 'status', 'notes', 'flags', 'memory', 'history', 'midden', 'graves']) assert.ok(full.card([n]).split('\n').length > 5, `${n} has content`);
  assert.match(full.card(['plan']), /more|…/, 'a long list says that there is more rather than being cut silently');
});

test('an unknown card name is answered plainly, and words a card does not use are ignored', () => {
  const s = fresh(); withPlan(s); const r = JSON.parse(s.raw(['card', 'no-such-card', '--json']).stdout); assert.equal(r.ok, false);
  assert.match(s.card(['phase', '2']), /Polish/); assert.match(s.card(['phase', 'list']), /Scaffold[\s\S]*Polish/); assert.equal(s.card(['help', 'all', 'please']).split('\n').length <= 25, true);
  assert.equal(s.card(['history', 'archived', 'extra-word']).includes('undefined'), false);
  for (const [alias, real] of [['pheromones', 'notes'], ['dashboard', 'status'], ['lessons', 'memory'], ['projects', 'registry']]) assert.equal(s.card([alias]), s.card([real]), alias);
});

test('Next Up follows the records through a whole project', () => {
  const s = fresh(); const next = () => s.run(['next']); const top = () => next().commands[0].command;
  assert.equal(next().stage, 'not set up'); assert.match(top(), /aether-lay-eggs|aether-init/);
  s.run(['setup']); assert.equal(next().stage, 'no goal'); assert.match(top(), /^\/aether-init/);
  s.run(['charter', 'save', '--goal', 'Build a tiny notes app']); assert.equal(top(), '/aether-plan');
  withPlan(s); assert.equal(top(), '/aether-build 1'); assert.match(s.raw(['card', 'next']).stdout, /\/aether-build 1\s+🔨/);
  s.run(['phase', 'start', '1']); assert.equal(top(), '/aether-build 1');
  s.write('a.txt', 'x'); s.run(['phase', 'built', '1']); assert.equal(top(), '/aether-continue');
  setChecks(s, 'exit 1'); s.run(FULL); assert.match(JSON.stringify(next().commands), /aether-swarm/);
  setChecks(s, PASSING); s.run(FULL); assert.equal(top(), '/aether-continue');
  s.run(['phase', 'advance']); assert.equal(top(), '/aether-build 2');
  s.run(['plan', 'skip', '2', '--reason', 'not needed']); assert.equal(next().stage, 'all phases done'); assert.equal(top(), '/aether-seal');
  s.run(['seal']); assert.equal(top(), '/aether-entomb'); s.run(['entomb']); assert.match(top(), /^\/aether-init/);
});

test('the cards keep the fixed look: banner rules, spaced titles, real status words', () => {
  const s = fresh(); withPlan(s); const status = s.card(['status']);
  assert.match(s.card(['setup']), new RegExp(`^${RULE}\\n.*A E T H E R   R E A D Y\\n${RULE}`)); assert.match(s.card(['plan']), /Scaffold/); assert.match(status, /Build a tiny notes app/);
  s.run(['phase', 'start', '1']); assert.match(s.card(['phase', '1']), /building/); s.run(['phase', 'built', '1']); assert.match(s.card(['plan']), /built, changed nothing/);
  const plan = JSON.parse(s.read('.colony/plan.json')); assert.equal(JSON.stringify(plan).includes('"status":"built'), false, 'no status word is stored: it is worked out each time');
  const welcome = s.card(['welcome']); assert.ok(welcome.split('\n').length <= 12, 'the opening card is short'); assert.match(welcome, /Build a tiny notes app/);
  assert.equal(fresh().card(['welcome']), '', 'a folder with no project is not greeted at all');
  const line = s.raw(['statusline'], { input: '{}' }).stdout; assert.match(line, /^🐜 project · 📍 Phase 1\/2 Scaffold/); assert.equal(line.trimEnd().split('\n').length, 1);
});
