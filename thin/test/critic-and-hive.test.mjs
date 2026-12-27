// the Critic's advice is offered at the finish for the owner's tick; a lesson seen in five projects is only suggested;
// helper voice lines exist and change nothing else.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { sandbox, here, withPlan } from './helper.mjs';

const made = []; const fresh = (o) => { const s = sandbox(o); made.push(s); return s; }; after(() => made.forEach((s) => s.cleanup()));
const hivePath = (s) => path.join(s.home, 'hive.json');
const readHive = (s) => JSON.parse(fs.readFileSync(hivePath(s), 'utf8'));

test('the Critic\'s advice becomes a finish-screen candidate, offered only for a tick, never from another helper', () => {
  const s = fresh(); withPlan(s);
  const o = s.run(['spawn', 'open', '--caste', 'critic', '--task', 'Look back at Phase 1', '--phase', '1']); assert.equal(o.granted, true);
  s.run(['spawn', 'close', o.name, '--ok', '--advice', 'Run the checks after every task, not only at the end', '--advice', 'Keep tasks to one file each']);
  const b = s.run(['spawn', 'open', '--caste', 'builder', '--task', 'make files', '--phase', '1']);
  s.run(['spawn', 'close', b.name, '--ok', '--advice', 'A builder cannot offer advice this way']);
  const dry = s.run(['seal', '--dry']); const adv = dry.candidates.filter((c) => c.critic);
  assert.equal(adv.length, 2, 'both pieces of the Critic\'s advice are listed'); assert.ok(adv.every((c) => c.group === 'tick one by one' && /the Critic .* \(an opinion\)/.test(c.from)));
  assert.equal(dry.candidates.some((c) => /cannot offer advice/.test(c.text)), false, 'only a Critic\'s advice is kept this way');
  // "All" never carries it: it is refused in the main list and shared only when ticked on its own
  const refused = s.run(['seal', '--word', 'ok', '--promote', adv[0].id]); assert.equal(refused.promoted, 0); assert.equal(refused.refused.length, 1);
  const s2 = fresh(); withPlan(s2); const o2 = s2.run(['spawn', 'open', '--caste', 'critic', '--task', 'x', '--phase', '1']); s2.run(['spawn', 'close', o2.name, '--ok', '--advice', 'Keep tasks to one file each']);
  const id = s2.run(['seal', '--dry']).candidates[0].id; const kept = s2.run(['seal', '--word', 'ok', '--also', id]); assert.equal(kept.promoted, 1, 'ticked on its own, it is shared');
  assert.match(readHive(s2).lessons[0].text, /one file each/);
});

test('a lesson in five or more projects is suggested, and moves only when the owner ticks it', () => {
  const s = fresh(); withPlan(s); s.run(['hive', 'add', 'Run the slow suite before the fast one', '--kind', 'web']);
  const h = readHive(s); h.lessons[0].projects = ['a', 'b', 'c', 'd']; fs.writeFileSync(hivePath(s), JSON.stringify(h));
  assert.equal(s.run(['seal', '--dry']).suggest_universal.length, 0, 'four projects: nothing is suggested');
  s.run(['lesson', 'add', 'Run the slow suite before the fast one', '--source', 'owner']); // this project is the fifth
  const sug = s.run(['seal', '--dry']).suggest_universal; assert.equal(sug.length, 1); assert.equal(sug[0].projects, 5); assert.match(sug[0].line, /seen in 5 projects/);
  const none = s.run(['seal', '--word', 'ok']); assert.equal(readHive(s).lessons[0].kind, 'web', 'sealing without a tick changes nothing'); assert.deepEqual(none.universal, []);
  const s3 = fresh(); withPlan(s3); s3.run(['hive', 'add', 'Run the slow suite before the fast one', '--kind', 'web']);
  const h3 = readHive(s3); h3.lessons[0].projects = ['a', 'b', 'c', 'd']; fs.writeFileSync(hivePath(s3), JSON.stringify(h3)); s3.run(['lesson', 'add', 'Run the slow suite before the fast one', '--source', 'owner']);
  const r = s3.run(['seal', '--word', 'ok', '--universal', h3.lessons[0].id]); assert.deepEqual(r.universal, [h3.lessons[0].id]); assert.equal(readHive(s3).lessons[0].kind, 'general');
  const bad = s3.run(['seal', '--word', 'ok', '--universal', 'h99']); assert.equal(bad.refused.length, 1, 'an id that is not suggested is refused');
});

test('every helper type has a one-line voice trait that changes only its on-screen words', () => {
  const dir = path.join(here, '..', 'agents'); const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md'));
  for (const f of files) {
    const t = fs.readFileSync(path.join(dir, f), 'utf8'); const fm = t.split('---')[1]; const voice = /^voice:\s*"([^"\n]{10,140})"\s*$/m.exec(fm);
    assert.ok(voice, `${f} has a voice line in its front matter`); assert.match(t, /<voice>[\s\S]*?<\/voice>/, `${f} says where the voice is used`);
    const block = /<voice>([\s\S]*?)<\/voice>/.exec(t)[1]; assert.match(block, /never changes what you do|only the words/i);
  }
});

test('the voice line shows under the first spawn of a type only, and nothing about the helper changes', () => {
  const s = fresh(); withPlan(s); fs.mkdirSync(path.join(s.home, 'assets/agents'), { recursive: true });
  for (const f of ['aether-builder', 'aether-scout']) fs.copyFileSync(path.join(here, '..', 'agents', `${f}.md`), path.join(s.home, 'assets/agents', `${f}.md`));
  const a = s.run(['spawn', 'open', '--caste', 'builder', '--task', 'make files', '--phase', '1']); assert.match(a.line, /Spawning .*\n {3}\S+: “Small steps, tested first\.”$/);
  const b = s.run(['spawn', 'open', '--caste', 'builder', '--task', 'add tests', '--phase', '1']); assert.equal(b.line.includes('“'), false, 'a second builder in the same phase gets no second line');
  const c = s.run(['spawn', 'open', '--caste', 'scout', '--task', 'look', '--phase', '1']); assert.match(c.line, /“Let's see what's out there\.”/);
  assert.equal(a.agent, 'aether-builder'); assert.equal(a.granted, true);
  const nocolour = fresh(); withPlan(nocolour); assert.equal(nocolour.run(['spawn', 'open', '--caste', 'builder', '--task', 'x', '--phase', '1']).line.includes('“'), false, 'no definition file, no voice line');
  // the voice never reaches what a helper may do: no tool list or other front-matter key differs from what it had
  for (const f of fs.readdirSync(path.join(here, '..', 'agents'))) { const fm = fs.readFileSync(path.join(here, '..', 'agents', f), 'utf8').split('---')[1]; assert.match(fm, /^tools: /m); assert.ok(fm.indexOf('voice:') < fm.indexOf('tools:'), 'the voice line is its own line, apart from tools'); }
});

test('status says the commit check is not working even before the project has a goal', () => {
  const s = fresh(); s.run(['setup']); const hook = path.join(s.root, '.git/hooks/pre-commit');
  assert.doesNotMatch(s.card(['status']), /NOT checked/, 'working check: nothing said');
  fs.writeFileSync(hook, fs.readFileSync(hook, 'utf8').replaceAll('colony.mjs', 'gone.mjs'));
  assert.match(s.card(['status']), /This project has no goal yet\.[\s\S]*NOT checked for passwords or keys[\s\S]*program is missing/);
});

test('installing through a link keeps the typed path, and the setup card shows both paths', () => {
  const s = fresh(); const link = path.join(s.base, 'link'); fs.symlinkSync(s.root, link);
  const first = spawnSync('node', [path.join(here, '..', 'install.mjs'), s.root, '--home', s.home], { encoding: 'utf8', env: { ...process.env, HOME: s.env.HOME } }); assert.equal(first.status, 0, first.stderr); // already set up by its real path
  const r = spawnSync('node', [path.join(here, '..', 'install.mjs'), link, '--home', s.home], { encoding: 'utf8', env: { ...process.env, HOME: s.env.HOME } }); assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(s.read('.colony/project.json')).typed_path, link); const card = s.card(['setup']); assert.match(card, new RegExp(`Real folder: ${s.root}`)); assert.match(card, /you typed .*link/);
  const plain = fresh(); const r2 = spawnSync('node', [path.join(here, '..', 'install.mjs'), plain.root, '--home', plain.home], { encoding: 'utf8', env: { ...process.env, HOME: plain.env.HOME } }); assert.equal(r2.status, 0, r2.stderr);
  assert.doesNotMatch(plain.card(['setup']), /Real folder/, 'no link, no second path');
});
