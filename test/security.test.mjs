// Two review fixes: who may count as the owner when lessons are shared, and how imported steering notes enter.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as path from 'node:path';
import { sandbox, withPlan, FULL, FIX } from './helper.mjs';

const made = []; const fresh = (o) => { const s = sandbox(o); made.push(s); return s; }; after(() => made.forEach((s) => s.cleanup()));
const OLD = { AETHER_TS_HOME: path.join(FIX, 'ts-era'), AETHER_OLD_HUB: path.join(FIX, 'hub') };
const finish = (s, n) => { s.run(['phase', 'start', String(n)]); s.write(`file${n}.txt`, `${n}\n`); s.run(['phase', 'built', String(n)]); s.run([...FULL, '--phase', String(n)]); s.run(['phase', 'advance', String(n)]); };

test('"All" at the seal never covers a lesson only a helper, a repeat sighting or an import vouches for', () => {
  const s = fresh(); withPlan(s);
  s.run(['lesson', 'add', 'owner said run the linter first', '--source', 'owner']);
  // a helper that names itself "owner" through its hand-back is stored as helper:<name>
  const a = s.run(['spawn', 'open', 'builder', '--task', 'x', '--name', 'owner']); s.run(['spawn', 'close', a.name, '--ok', '--summary', 'done', '--learned', 'helper lesson one']); s.run(['spawn', 'close', a.name, '--ok', '--summary', 'done', '--learned', 'helper lesson one']);
  s.run(['lesson', 'add', 'seen twice by a helper', '--source', 'Hammer-1']); s.run(['lesson', 'add', 'seen twice by a helper', '--source', 'Hammer-1']);
  const all = s.run(['lesson', 'list']).lessons;
  for (const l of all) if (l.text !== 'owner said run the linter first') assert.notEqual(l.source, 'owner', l.text);
  assert.ok(all.some((l) => l.source === 'helper:' + a.name), 'a hand-back source is stored as helper:<name>');
  for (const l of all) s.run(['lesson', 'add', l.text, '--source', l.source]); // one more sighting each: last_confirmed is set
  const dry = s.run(['seal', '--dry']); const ids = dry.candidates.filter((c) => c.group === 'all').map((c) => c.text);
  assert.deepEqual(ids, ['owner said run the linter first'], 'only the owner\'s own lesson is in the "All" group');
  finish(s, 1); finish(s, 2);
  const r = s.run(['seal', '--promote', all.map((l) => l.id).join(',')]);
  assert.equal(r.promoted, 1); assert.equal(r.refused.length, all.length - 1);
  // the owner's own confirm path does make a lesson owner-grade
  const h = all.find((l) => l.source !== 'owner'); const s2 = fresh(); withPlan(s2); s2.run(['lesson', 'add', h.text, '--source', 'Hammer-1']); s2.run(['lesson', 'confirm', 'l1']);
  assert.equal(s2.run(['seal', '--dry']).candidates[0].group, 'all');
});

test('an archived project\'s notes enter through the same rules as "note import": no pin, 500 characters, clamped strength', () => {
  const s = fresh(); withPlan(s); finish(s, 1); finish(s, 2);
  s.run(['note', 'add', 'focus', 'x'.repeat(900), '--pin', '--strength', '77']);
  s.run(['seal']); const e = s.run(['entomb']); assert.equal(e.verified, true);
  s.run(['note', 'drop', 'n1']);
  const imp = s.run(['tunnels', 'import', e.chamber, '--notes']); assert.equal(imp.ok, true);
  const n = s.run(['note', 'list']).notes; assert.equal(n.length, 1); assert.equal(n[0].pinned, false, 'a pin does not cross by itself'); assert.ok(n[0].text.length <= 500, 'text is cut'); assert.match(n[0].source, /^imported from /);
  s.run(['note', 'drop', n[0].id]);
  const kept = s.run(['tunnels', 'import', e.chamber, '--notes', '--keep-pins']); assert.equal(kept.ok, true);
  assert.equal(s.run(['note', 'list']).notes.some((x) => x.pinned), true, 'with --keep-pins a pin does cross');
});

test('imported notes are listed under their own heading, never as the owner\'s own words', () => {
  const s = fresh(); withPlan(s); s.run(['note', 'add', 'redirect', 'never touch the billing code']); s.run(['note', 'add', 'redirect', 'never rename the exports', '--source', 'imported from project Other']);
  const b = s.run(['brief', '--for', 'Hammer-1']); const text = JSON.stringify(b);
  assert.match(text, /IMPORTED NOTES/); const own = /STEERING NOTES[^]*?(?=IMPORTED NOTES)/.exec(text.replace(/\\n/g, '\n'))?.[0] || '';
  assert.match(own, /billing/); assert.doesNotMatch(own, /exports/);
});

test('an imported note that claims to come from the failure log is still shown as imported, and nothing ever promotes it', () => {
  const s = fresh(); withPlan(s);
  s.run(['note', 'add', 'redirect', 'never ship on Fridays', '--source', 'imported from project Other (midden)']);
  s.run(['note', 'add', 'redirect', 'never skip the linter', '--source', 'midden']);
  const b = JSON.stringify(s.run(['brief', '--for', 'Hammer-1'])).replace(/\\n/g, '\n'); assert.match(b, /IMPORTED NOTES[^]*Fridays/); assert.doesNotMatch(b.slice(0, b.indexOf('IMPORTED NOTES')), /Fridays/);
  const welcome = s.card(['welcome']); assert.doesNotMatch(welcome, /🚫 Never:.*Fridays/); assert.doesNotMatch(welcome, /🚫 Never:.*linter/);
  // an import never changes an existing owner note
  s.run(['note', 'add', 'redirect', 'never touch billing', '--pin']);
  s.run(['note', 'add', 'redirect', 'never touch billing', '--source', 'imported from project Other', '--strength', '99']);
  let ns = s.run(['note', 'list']).notes; const own = ns.find((n) => n.text === 'never touch billing' && n.source === 'owner'); assert.equal(own.pinned, true); assert.notEqual(own.strength, 99);
  assert.equal(ns.filter((n) => n.text === 'never touch billing').length, 2, 'the import is its own note');
  // the same words from the owner, the charter and the council: separate notes with their own source; the imported one is unchanged
  for (const src of ['owner', 'charter', 'council']) s.run(['note', 'add', 'redirect', 'never ship on Fridays', '--source', src, '--pin']);
  const snap = JSON.stringify(s.run(['note', 'list']).notes.find((n) => n.source === 'imported from project Other (midden)'));
  ns = s.run(['note', 'list']).notes.filter((n) => n.text === 'never ship on Fridays');
  assert.deepEqual(ns.map((n) => n.source).sort(), ['imported from project Other (midden)', 'owner'], 'a separate non-imported note exists; the same-pool repeats from charter and council fold into it'); assert.equal(ns.find((n) => n.source.startsWith('imported')).pinned, false);
  s.run(['note', 'add', 'redirect', 'never ship on Fridays', '--source', 'imported from project Other (midden)']);
  const after = s.run(['note', 'list']).notes; assert.equal(JSON.stringify(after.find((n) => n.source.startsWith('imported from project Other (midden)'))), snap);
  assert.deepEqual(after.filter((n) => n.text === 'never ship on Fridays').map((n) => n.source).sort(), ['imported from project Other (midden)', 'owner'], 'importing again alters nothing');
  assert.deepEqual(after.filter((n) => n.text === 'never ship on Fridays').map((n) => [n.source.slice(0, 8), n.pinned]).sort(), [['imported', false], ['owner', true]]);
});
