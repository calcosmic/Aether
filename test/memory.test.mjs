// Memory: steering notes, flags, parked ideas, lessons, shared lessons, the failure log, graves, preferences.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { sandbox, withPlan, FIX } from './helper.mjs';

const made = []; const fresh = (o) => { const s = sandbox(o); made.push(s); return s; }; after(() => made.forEach((s) => s.cleanup()));
const later = (days) => ({ env: { COLONY_NOW: new Date(Date.now() + days * 86400000).toISOString() } });

test('notes start at their own strength, fade with age, and pinned ones never fade', () => {
  const s = fresh(); s.run(['setup']);
  assert.equal(s.run(['note', 'add', 'focus', 'the login form']).strength, 80); assert.equal(s.run(['note', 'add', 'redirect', 'never touch billing']).strength, 90); assert.equal(s.run(['note', 'add', 'feedback', 'shorter answers']).strength, 60);
  s.run(['note', 'add', 'focus', 'pinned area', '--pin']);
  const mid = s.run(['note', 'list'], later(15)).notes; const focus = mid.find((n) => n.id === 'n1'); assert.ok(focus.strength < 80 && focus.strength > 0, 'half way through its life it is weaker'); assert.equal(mid.find((n) => n.id === 'n4').strength, 80);
  const old = s.run(['note', 'list'], later(46)).notes.map((n) => n.id); assert.deepEqual(old.sort(), ['n2', 'n4'], 'focus and feedback have faded after 46 days; the redirect (90 days) and the pinned note remain');
  assert.deepEqual(s.run(['note', 'list'], later(120)).notes.map((n) => n.id), ['n4']);
  const ttl = s.run(['note', 'add', 'focus', 'short lived', '--ttl', '2d']); assert.ok(ttl.expires); assert.ok(!s.run(['note', 'list'], later(3)).notes.some((n) => n.id === ttl.id));
});

test('notes can be tuned, dropped, pinned, exported and imported', () => {
  const s = fresh(); s.run(['setup']); s.run(['note', 'add', 'focus', 'area one']); s.run(['note', 'add', 'redirect', 'never x']);
  assert.equal(s.run(['note', 'tune', 'n1', '--helped']).strength, 90); assert.ok(s.run(['note', 'tune', 'n1', '--did-not']).strength < 90);
  s.run(['note', 'pin', 'n1']); const pinned = s.run(['note', 'tune', 'n1', '--did-not']); assert.equal(pinned.pinned, true); assert.equal(s.run(['note', 'list'], later(400)).notes.some((n) => n.id === 'n1'), true, 'a pinned note is never moved off the list by age');
  assert.equal(s.run(['note', 'drop', 'n2']).dropped, true); assert.equal(s.run(['note', 'list']).notes.length, 1); assert.equal(s.run(['note', 'list', '--all']).notes.length, 2);
  const ex = s.run(['note', 'export']); assert.equal(ex.count, 1);
  const s2 = fresh(); s2.run(['setup']); assert.equal(JSON.parse(s2.raw(['note', 'import', ex.path]).stdout).ok, false, 'a file in another project is not read'); s2.write('notes-in.json', fs.readFileSync(ex.path, 'utf8')); const im = s2.run(['note', 'import', 'notes-in.json']); assert.equal(im.ok, true); assert.deepEqual(s2.run(['note', 'list']).notes.map((n) => n.text), ['area one']);
  assert.match(s.card(['notes']), /area one/);
});

test('flags are counted by type; a blocker shows on status until resolved', () => {
  const s = fresh(); withPlan(s); s.run(['flag', 'add', 'API key missing', '--type', 'blocker']); s.run(['flag', 'add', 'Slow test']); s.run(['flag', 'add', 'FYI', '--type', 'note']);
  assert.deepEqual(s.run(['flag', 'list']).counts, { blockers: 1, issues: 1, notes: 1 }); assert.match(s.card(['status']), /1 blocker/i);
  assert.equal(s.run(['flag', 'resolve', 'f1', '--how', 'key added']).resolved, true); assert.deepEqual(s.run(['flag', 'list']).counts, { blockers: 0, issues: 1, notes: 1 });
  assert.equal(s.run(['flag', 'list']).flags.length, 2); assert.equal(s.run(['flag', 'list', '--all']).flags.length, 3); assert.match(s.card(['flags']), /Slow test/);
});

test('parked ideas are listed, promoted into the plan, or dismissed', () => {
  const s = fresh(); withPlan(s); s.run(['shelf', 'add', 'Dark mode']); s.run(['shelf', 'add', 'Offline support']);
  assert.equal(s.run(['shelf', 'list']).ideas.length, 2);
  const p = s.run(['shelf', 'promote', 's1']); assert.equal(p.ok, true); assert.ok(s.run(['plan', 'show']).phases.some((ph) => /Dark mode/.test(ph.name)));
  s.run(['shelf', 'dismiss', 's2']); assert.equal(s.run(['shelf', 'list']).ideas.length, 0);
});

test('a lesson grows from guess to habit to proven only by being confirmed, and is shared only when promoted', () => {
  const s = fresh(); s.run(['setup']); const l = s.run(['lesson', 'add', 'Run the linter first', '--category', 'testing', '--source', 'owner']);
  assert.equal(l.strength, 'guess'); assert.equal(l.score, 0.5); assert.equal(l.line, '[0.5] testing: Run the linter first');
  assert.equal(s.run(['hive', 'list']).total, 0, 'recording a lesson does not share it across projects');
  assert.equal(s.run(['lesson', 'confirm', l.id]).strength, 'habit'); const proven = s.run(['lesson', 'confirm', l.id]); assert.equal(proven.strength, 'proven'); assert.equal(proven.score, 0.9);
  assert.equal(s.run(['lesson', 'promote', l.id]).promoted, 1); const hive = s.run(['hive', 'list']); assert.equal(hive.total, 1); assert.equal(hive.lessons[0].text, 'Run the linter first');
  assert.ok(fs.existsSync(path.join(s.home, 'hive.json')), 'shared lessons live in the practice machine-wide folder');
  s.run(['lesson', 'add', 'Unrelated thing']); assert.deepEqual(s.run(['lesson', 'search', 'linter']).lessons.map((x) => x.id), [l.id]);
  // a second project on the same machine is seeded from the shared lessons
  const s2 = sandbox(); made.push(s2); const env = { AETHER_COLONY_HOME: s.home }; s2.run(['setup'], { env }); const seeded = s2.run(['hive', 'seed'], { env }); assert.equal(seeded.seeded, 1); assert.equal(seeded.lessons[0].source, 'shared lessons');
  assert.match(s.card(['memory']), /Run the linter first/);
});

test('old shared lessons are imported by reading only; the old file is not changed', () => {
  const s = fresh(); s.run(['setup']); const hub = path.join(s.base, 'oldhub'); fs.mkdirSync(path.join(hub, 'hive'), { recursive: true });
  fs.writeFileSync(path.join(hub, 'hive/wisdom.json'), JSON.stringify({ entries: [{ text: 'Check the lockfile into git', category: 'deps', confidence: 0.8 }, { text: 'Check the lockfile into git' }, { text: '' }] }));
  const before = fs.readFileSync(path.join(hub, 'hive/wisdom.json'), 'utf8'); const r = s.run(['hive', 'import'], { env: { AETHER_OLD_HUB: hub } });
  assert.equal(r.read, 2); assert.equal(r.imported, 1, 'duplicates are merged'); assert.equal(fs.readFileSync(path.join(hub, 'hive/wisdom.json'), 'utf8'), before);
  assert.equal(s.run(['hive', 'import'], { env: { AETHER_OLD_HUB: hub } }).imported, 0, 'importing twice adds nothing');
  const real = s.run(['hive', 'import'], { env: { AETHER_OLD_HUB: path.join(FIX, 'hub') } }); assert.equal(real.read, 0, 'the copied real sample holds no lessons');
});

test('the failure log counts repeats and suggests a never-do note at three', () => {
  const s = fresh(); withPlan(s); s.run(['phase', 'start', '1']);
  assert.equal(s.run(['midden', 'add', 'tests timed out', '--category', 'timeout', '--why', 'slow db']).suggest_redirect, false); s.run(['midden', 'add', 'timed out again', '--category', 'timeout']);
  const third = s.run(['midden', 'add', 'and again', '--category', 'timeout']); assert.equal(third.repeats, 3); assert.equal(third.suggest_redirect, false); assert.equal(third.note_added.text, '[repeating failure: timeout] this kind of thing has gone wrong 3 times — see failure log m1, m2, m3'); assert.match(third.line, /never-do note/);
  assert.equal(s.run(['note', 'list']).notes.filter((n) => n.type === 'redirect' && n.source === 'midden').length, 1); assert.equal(s.run(['midden', 'add', 'typo', '--category', 'lint']).note_added, null);
  assert.equal(s.run(['midden', 'add', 'typo', '--category', 'lint']).repeats, 2);
  const list = s.run(['midden', 'list']); assert.equal(list.total, 5); assert.equal(list.entries[0].what, 'typo'); assert.equal(s.run(['midden', 'handle', 'm1']).ok, true); assert.match(s.card(['midden']), /timeout/);
  s.run(['midden', 'add', 'a fourth', '--category', 'timeout']); s.run(['midden', 'add', 'a fifth', '--category', 'timeout']); assert.equal(s.run(['note', 'list']).notes.filter((n) => n.source === 'midden').length, 1, 'one note per kind, not one per failure');
});

test('graves warn about the same file and its neighbours, and stay silent elsewhere', () => {
  const s = fresh(); s.run(['setup']); s.run(['grave', 'add', 'src/auth/session.js', '--what', 'rewrote the cookie code', '--why', 'logged everyone out']);
  const hits = s.run(['grave', 'check', 'src/auth/session.js', 'src/auth/login.js', 'docs/readme.md']).hits;
  assert.deepEqual(hits.map((h) => [h.file, h.relation]), [['src/auth/session.js', 'same'], ['src/auth/login.js', 'neighbour']]); assert.match(hits[0].line, /⚰️ Graveyard caution/);
  assert.equal(s.run(['grave', 'check', 'docs/readme.md']).count, 0); assert.match(s.card(['graves']), /session\.js/);
});

test('preferences are kept machine-wide in the practice folder and reach the brief', () => {
  const s = fresh(); s.run(['setup']); s.run(['pref', 'add', 'British spelling']); assert.equal(s.run(['pref', 'list']).stress_test, 'off');
  s.run(['pref', 'set', 'stress_test', 'on']); assert.equal(s.run(['pref', 'get', 'stress_test']).value, 'on'); assert.equal(s.run(['pref', 'list']).stress_test, 'on');
  assert.ok(fs.existsSync(path.join(s.home, 'preferences.json'))); assert.match(s.run(['brief']).text, /British spelling/);
  s.run(['pref', 'drop', 'p1']); assert.equal(s.run(['pref', 'list']).prefs.length, 0);
});
