// Helpers: names, the nesting limits (coordinator 4 at once, each helper 2, then none), swarms, the tree.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { sandbox, withPlan } from './helper.mjs';

const made = []; const fresh = (o) => { const s = sandbox(o); made.push(s); return s; }; after(() => made.forEach((s) => s.cleanup()));
const open = (s, caste, parent, more = []) => s.run(['spawn', 'open', '--caste', caste, '--task', `${caste} work`, ...(parent ? ['--parent', parent] : []), ...more]);

test('names come from the caste table and never repeat inside a project', () => {
  const s = fresh(); withPlan(s);
  const n = s.run(['spawn', 'name', '--caste', 'builder', '--count', '3']); assert.equal(n.emoji, '🔨🐜'); assert.equal(n.names.length, 3); for (const x of n.names) assert.match(x, /^[A-Z][a-z]+-\d+$/);
  const seen = new Set(); for (let i = 0; i < 4; i++) { const o = open(s, 'scout'); assert.ok(!seen.has(o.name)); seen.add(o.name); s.run(['spawn', 'close', o.name, '--ok']); }
  for (const [caste, emoji] of [['watcher', '👁️🐜'], ['scout', '🔍🐜'], ['council-advocate', null], ['critic', null], ['dreamer', null], ['sage', null], ['porter', null]]) { const r = s.run(['spawn', 'name', '--caste', caste]); assert.equal(r.names.length, 1, caste); assert.ok(r.emoji.includes('🐜') || r.emoji.length > 0, caste); if (emoji) assert.equal(r.emoji, emoji); }
});

test('the coordinator may have four helpers out at once; a fifth is declined until one comes back', () => {
  const s = fresh(); withPlan(s); const out = [];
  for (let i = 0; i < 4; i++) { const o = open(s, 'builder'); assert.equal(o.granted, true); assert.equal(o.depth, 2); assert.equal(o.agent, 'aether-builder'); out.push(o.name); }
  const fifth = open(s, 'builder'); assert.equal(fifth.granted, false); assert.equal(fifth.ok, true, 'a declined request is an answer, not an error'); assert.match(fifth.line, /do it yourself|wait/);
  s.run(['spawn', 'close', out[0], '--ok', '--summary', 'done']); assert.equal(open(s, 'builder').granted, true, 'a returned helper frees a place');
});

test('each helper may send two helpers in total; theirs may send none and get the no-spawning definition', () => {
  const s = fresh(); withPlan(s); const a = open(s, 'builder');
  const b1 = open(s, 'scout', a.name); assert.equal(b1.depth, 3); assert.equal(b1.leaf, true); assert.equal(b1.agent, 'aether-scout-leaf'); assert.equal(b1.parent_budget_left, 1);
  s.run(['spawn', 'close', b1.name, '--ok']);
  const b2 = open(s, 'watcher', a.name); assert.equal(b2.granted, true); assert.equal(b2.parent_budget_left, 0);
  const b3 = open(s, 'scout', a.name); assert.equal(b3.granted, false, 'two in total, even after one has come back'); assert.match(b3.line, /no helper budget left — do it yourself/);
  const c = open(s, 'scout', b2.name); assert.equal(c.granted, false, 'a third-level helper cannot send anyone'); assert.equal(c.reason, 'do it yourself');
  const tree = s.run(['spawn', 'tree']); assert.equal(tree.total, 3); assert.match(tree.text, new RegExp(`├─ 🔨🐜 ${a.name}|└─ 🔨🐜 ${a.name}`)); assert.match(tree.text, new RegExp(`│?\\s+[├└]─ 🔍🐜 ${b1.name}`));
});

test('a swarm is granted as one group, outside the nesting budget, and its members cannot send helpers', () => {
  const s = fresh(); withPlan(s); for (let i = 0; i < 4; i++) open(s, 'builder');
  const sw = s.run(['spawn', 'open', '--caste', 'scout', '--swarm', '4', '--model', 'haiku', '--task', 'find the bug']);
  assert.equal(sw.granted, true); assert.equal(sw.count, 4); assert.equal(sw.summary, '🐜 Swarm of 4 scouts sent'); assert.equal(new Set(sw.helpers.map((h) => h.name)).size, 4);
  for (const h of sw.helpers) { assert.equal(h.agent, 'aether-scout-leaf'); assert.match(h.line, /\[haiku\]: find the bug/); }
  assert.equal(open(s, 'scout', sw.helpers[0].name).granted, false);
});

test('closing records the helper\'s own account, labelled as such; lessons arrive as guesses', () => {
  const s = fresh(); withPlan(s); const a = open(s, 'builder', null, ['--task-id', '1.1']);
  const ok = s.run(['spawn', 'close', a.name, '--ok', '--summary', 'made the files', '--learned', 'Use fs.promises here', '--tools', '12']);
  assert.equal(ok.outcome, 'ok'); assert.match(ok.line, /made the files \(12 tools\) ✓/); assert.match(ok.says, /own account, not a measurement/); assert.equal(ok.lessons.length, 1);
  assert.equal(s.run(['lesson', 'list']).lessons[0].strength, 'guess');
  const b = open(s, 'watcher'); for (const [flag, want] of [[['--status', 'failed'], 'fail']]) assert.equal(s.run(['spawn', 'close', b.name, ...flag, '--summary', 'tests broke']).outcome, want);
  const c = open(s, 'scout', null, ['--phase', '1']); assert.equal(s.run(['spawn', 'close', c.name, '--status', 'completed']).outcome, 'ok');
  const pl = open(s, 'scout'); s.run(['spawn', 'close', pl.name, '--ok']); assert.doesNotMatch(s.run(['spawn', 'tree']).text, new RegExp(pl.name), 'a scout the Queen sent while the plan was still being drawn up is not part of the phase build');
  const t = s.run(['spawn', 'tree']); assert.equal(t.passed, 2); assert.equal(t.failed, 1); assert.equal(t.out, 0);
  assert.equal(s.run(['plan', 'show']).phases[0].status, 'pending', 'a helper saying it finished does not move the phase');
  assert.match(s.card(['tree']), new RegExp(a.name)); assert.equal(s.raw(['spawn', 'tree', '--text']).stdout.split('\n')[0], '👑🐜 Queen');
});

test('the spawn plan shows waves from task dependencies with each helper\'s real caste', () => {
  const s = fresh(); withPlan(s); const card = s.card(['spawn-plan', '--cast', '1.2=watcher']);
  assert.match(card, /Wave 1 {2}— Parallel\n {2}🔨🐜 \S+ {2}Task 1\.1 {2}make files/); assert.match(card, /Wave 2 {2}— After Wave 1\n {2}👁️🐜 \S+ {2}Task 1\.2 {2}add tests/);
  const name = /🔨🐜 (\S+) {2}Task 1\.1/.exec(card)[1]; s.run(['phase', 'start', '1']);
  assert.equal(s.run(['spawn', 'open', '--caste', 'builder', '--task', 'make files', '--task-id', '1.1']).name, name, 'the name shown on the plan is the name that is sent');
  assert.match(s.raw(['statusline'], { input: '{}' }).stdout, new RegExp(`Phase 1/2 Scaffold · 🔨🐜 ${name}`));
});
