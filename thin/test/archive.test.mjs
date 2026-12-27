// Finishing: pause/resume, seal (always succeeds, labelled from evidence), entomb (copy, verify, clear),
// and the READ-ONLY readers for the three older record shapes, using small scrubbed copies of real ones.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { sandbox, withPlan, FULL, FIX } from './helper.mjs';

const made = []; const fresh = (o) => { const s = sandbox(o); made.push(s); return s; }; after(() => made.forEach((s) => s.cleanup()));
function finish(s, n, env) { const o = env ? { env } : undefined; s.run(['phase', 'start', String(n)], o); s.write(`file${n}.txt`, `${n} ${env ? env.COLONY_NOW : ''}\n`); s.run(['phase', 'built', String(n)], o); s.run(FULL, o); return s.run(['phase', 'advance', String(n)], o); }
const OLD = { AETHER_TS_HOME: path.join(FIX, 'ts-era'), AETHER_OLD_HUB: path.join(FIX, 'hub') };
const hashTree = (dir) => { const h = createHash('sha256'); const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else { h.update(p); h.update(fs.readFileSync(p)); } } }; walk(dir); return h.digest('hex'); };

test('pause writes a handoff; resume reports where things stand and what changed since', () => {
  const s = fresh(); withPlan(s); s.run(['phase', 'start', '1']);
  const p = s.run(['pause', '--note', 'half way through the form']); assert.equal(p.next.command, '/aether-build 1'); assert.match(s.read('.colony/HANDOFF.md'), /half way through the form/);
  let r = s.run(['resume']); assert.equal(r.source, 'pause note'); assert.equal(r.note, 'half way through the form'); assert.equal(r.drift.changed_since_pause, false); assert.equal(r.sentence, 'Phase 1 of 2: Scaffold — building.');
  s.run(['pause', '--note', 'second break']); s.write('sneaky.txt', 'changed while away\n'); assert.match(s.card(['resume']), /sneaky\.txt|changed/i); r = s.run(['resume']); assert.equal(r.drift.changed_since_pause, true); assert.deepEqual(r.drift.files, ['sneaky.txt']);
  s.run(['pause']); assert.match(s.card(["pause"]), /safe to \/clear/);
  s.write('.colony/plan.json', '{broken'); const d = s.run(['resume']); assert.equal(d.ok, true, 'resume never fails'); assert.equal(d.damaged, true); assert.deepEqual(d.hand_edits, ['plan.json']); assert.equal(d.next.command, '/aether-medic'); assert.equal(s.read('.colony/plan.json'), '{broken', 'the unreadable record is left for repair, not written over');
});

test('seal always succeeds and says verified only when every phase was really checked', () => {
  const s = fresh(); withPlan(s); finish(s, 1);
  const dry = s.run(['seal', '--dry']); assert.equal(dry.changed, false); assert.equal(dry.verified, false); assert.deepEqual(dry.unverified, [2]); assert.equal(dry.label, 'not verified: phase 2'); assert.equal(s.run(['next']).stage !== 'sealed', true, 'a dry run seals nothing');
  const bad = s.run(['seal', '--drry']); assert.equal(bad.ok, false); assert.equal(bad.changed, false); assert.equal(fs.existsSync(path.join(s.root, '.colony/CROWNED-ANTHILL.md')), false, 'a mistyped flag changes nothing');
  const unasked = s.run(['seal']); assert.equal(unasked.sealed, false); assert.equal(unasked.needs_owner_word, true, 'not verified: nothing is closed until the owner has answered');
  const sealed = s.run(['seal', '--word', 'good enough']); assert.equal(sealed.sealed, true); assert.equal(sealed.verified, false); assert.equal(sealed.label, 'not verified: phase 2');
  assert.match(s.read('.colony/CLOSED-NOT-VERIFIED.md'), /not verified: phase 2/); assert.equal(fs.existsSync(path.join(s.root, '.colony/CROWNED-ANTHILL.md')), false); assert.match(s.card(['seal']), /Outcome: not verified: phase 2/); assert.match(s.card(['status']), /not verified/);
  const s2 = fresh(); withPlan(s2); finish(s2, 1); finish(s2, 2); assert.equal(s2.run(['next']).stage, 'all phases done');
  const v = s2.run(['seal', '--achievement', 'It ships']); assert.equal(v.verified, true); assert.equal(v.label, 'verified'); assert.match(s2.read('.colony/CROWNED-ANTHILL.md'), /It ships/); assert.match(s2.card(['seal']), /✅ Outcome: verified/);
  assert.equal(s2.run(['next']).commands[0].command, '/aether-entomb');
  // "verified" cannot be reached by a helper's say-so: a built phase with no check stays unverified
  const s3 = fresh(); withPlan(s3); for (const n of [1, 2]) { s3.run(['phase', 'start', String(n)]); s3.write(`f${n}`, 'x'); s3.run(['phase', 'built', String(n), '--pass', '9', '--fail', '0']); s3.run(['phase', 'advance', String(n)]); }
  assert.equal(s3.run(['seal', '--dry']).verified, false); assert.equal(s3.run(['seal']).sealed, false);
});

test('entomb copies, verifies by hash, then clears, keeping lessons, open flags and pinned notes only', () => {
  const s = fresh(); withPlan(s); finish(s, 1); finish(s, 2); s.run(['lesson', 'add', 'Keep phases small']); s.run(['flag', 'add', 'Still open']); s.run(['note', 'add', 'focus', 'temporary']); s.run(['note', 'add', 'redirect', 'never x']); s.run(['note', 'add', 'feedback', 'pinned by him', '--pin']);
  assert.equal(s.run(['entomb', '--naem', 'x']).ok, false); assert.equal(s.run(['plan', 'show']).phases.length, 2, 'a mistyped flag files and clears nothing');
  s.run(['seal']); const e = s.run(['entomb']); assert.equal(e.verified, true); assert.equal(e.cleared, true); assert.ok(e.files > 5);
  const dir = path.join(s.root, e.path); const man = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')); assert.equal(man.verified, true); assert.equal(man.phases_done, 2);
  for (const en of man.entries) assert.equal(createHash('sha256').update(fs.readFileSync(path.join(dir, en.path))).digest('hex'), en.sha256, en.path);
  assert.equal(s.run(['plan', 'show']).phases.length, 0); assert.equal(s.run(['next']).stage, 'no goal'); assert.equal(s.run(['lesson', 'list']).lessons.length, 1); assert.equal(s.run(['flag', 'list']).flags.length, 1);
  assert.deepEqual(s.run(['note', 'list']).notes.map((n) => n.text), ['pinned by him']); assert.equal(s.run(['doctor']).healthy, true);
  const open = s.run(['tunnels', 'open', e.chamber]); assert.equal(open.integrity.ok, true); assert.match(open.page, /CROWNED ANTHILL/);
  fs.appendFileSync(path.join(dir, 'plan.json'), ' '); const t = s.run(['tunnels', 'open', e.chamber]); assert.equal(t.integrity.ok, false); assert.deepEqual(t.integrity.mismatched, ['plan.json']); assert.match(s.card(['chamber', e.chamber]), /1 of \d+ files differ/);
  const s2 = fresh(); withPlan(s2); const un = s2.run(['entomb']); assert.equal(un.ok, true); assert.match(un.label, /not verified/, 'an unsealed project is filed with its honest label');
});

test('the three older record shapes are listed and opened without changing a byte of them', () => {
  const s = fresh(); s.sh(`cp -R "${path.join(FIX, 'shell-era/.aether')}" .aether`); s.run(['setup']);
  const before = [hashTree(path.join(s.root, '.aether')), hashTree(path.join(FIX, 'ts-era')), hashTree(path.join(FIX, 'hub'))];
  const list = s.run(['tunnels', 'list'], { env: OLD }); assert.equal(list.total, 3); assert.deepEqual(list.chambers.map((c) => c.shape).sort(), ['shell', 'shell', 'ts']);
  const by = (re) => list.chambers.find((c) => re.test(c.id));
  const plain = by(/^2026-05-04/); assert.equal(plain.goal, 'build me a dashboard'); assert.equal(plain.phases_done, 5); assert.equal(plain.phases_total, 5);
  const p = s.run(['tunnels', 'open', plain.id], { env: OLD }); assert.equal(p.integrity.ok, null); assert.match(p.integrity.note, /recorded no file hashes/); assert.match(p.page, /build me a dashboard/);
  const life = by(/^chamber-project-make-sample/); assert.equal(life.outcome, 'verified'); assert.equal(life.date, '2026-09-14'); const l = s.run(['tunnels', 'open', life.id], { env: OLD }); assert.equal(l.integrity.ok, true); assert.equal(l.integrity.checked, 2);
  const ts = by(/^chamber-give-the-sample-shop/); assert.equal(ts.shape, 'ts'); assert.equal(ts.phases_done, 1); assert.equal(ts.phases_total, 4); assert.equal(ts.outcome, 'not verified: closed before it was finished'); /* the old record's own word, "forced-unverified", in plain words */ assert.equal(s.run(['tunnels', 'open', ts.id], { env: OLD }).integrity.ok, true);
  assert.equal(list.hub.queen, true); assert.equal(list.hub.lessons, 0);
  const cmp = s.run(['tunnels', 'compare', plain.id, ts.id], { env: OLD }); assert.equal(cmp.a.id, plain.id); assert.equal(cmp.b.shape, 'ts');
  assert.match(s.card(['tunnels'], { env: OLD }), /build me a dashboard/); assert.ok(s.card(['tunnels'], { env: OLD }).split('\n').length <= 25);
  const imp = s.run(['tunnels', 'import', ts.id, '--lessons', '--notes'], { env: OLD }); assert.equal(imp.ok, true); assert.equal(s.run(['lesson', 'list']).lessons.length, imp.lessons);
  assert.deepEqual([hashTree(path.join(s.root, '.aether')), hashTree(path.join(FIX, 'ts-era')), hashTree(path.join(FIX, 'hub'))], before, 'reading, comparing and importing left every old file as it was');
});

test('a tampered older archive is reported as not matching its own record', () => {
  const s = fresh(); s.sh(`cp -R "${path.join(FIX, 'shell-era/.aether')}" .aether`); const ts = path.join(s.base, 'ts'); s.sh(`cp -R "${path.join(FIX, 'ts-era')}" "${ts}"`); s.run(['setup']); const env = { AETHER_TS_HOME: ts };
  const list = s.run(['tunnels', 'list'], { env }).chambers; const life = list.find((c) => /^chamber-project/.test(c.id)); const t = list.find((c) => c.shape === 'ts');
  const man = JSON.parse(s.read(`${life.path}/manifest.json`)); const victim = man.entries.find((e) => e.archive_digest); fs.appendFileSync(path.join(s.root, life.path, victim.archive_path || victim.path), 'x');
  assert.equal(s.run(['tunnels', 'open', life.id], { env }).integrity.ok, false);
  fs.appendFileSync(path.join(t.path, 'state/project/project.json'), ' '); const o = s.run(['tunnels', 'open', t.id], { env }); assert.equal(o.integrity.ok, false); assert.equal(o.integrity.mismatched.length, 1);
});

test('adopt carries a live older project across by reading it, and says so when there is none', () => {
  const s = fresh(); s.run(['setup']); const none = s.run(['adopt'], { env: OLD }); assert.equal(none.adopted, false); assert.match(none.reason, /no live older project/);
});

test('a second project with the same goal, filed the same day, is the one the receipt and the list put first', () => {
  const s = fresh(); const ids = [];
  for (const round of [1, 2]) {
    withPlan(s); finish(s, 1); finish(s, 2); if (round === 2) s.write('extra.txt', 'second project only\n');
    s.run(['seal']); const e = s.run(['entomb']); assert.equal(e.verified, true); ids.push(e.id || e.chamber || path.basename(e.path || ''));
  }
  const list = s.run(['tunnels', 'list', '--here']).chambers || s.run(['tunnels', 'list', '--here']).items;
  assert.equal(list.length, 2); assert.notEqual(list[0].id, list[1].id); assert.match(list[0].id, /-2$/, 'the project filed second is listed first');
  // On the list screen the two can be told apart at a glance: here both were filed within the same minute, so each says which filing of the day it is.
  const heads = s.card(['tunnels', '--here']).split('\n').filter((l) => /^\d+\. \[/.test(l)).map((l) => /\[([^\]]+)\]/.exec(l)[1]);
  assert.equal(heads.length, 2); assert.notEqual(heads[0], heads[1], 'two same-goal same-day archives must not look alike'); // (when the clock's minute turns over between the two filings, each shows its own time instead: either way they differ)
  if (!/\d\d:\d\d$/.test(heads[0])) { assert.match(heads[0], /· 2 of 2$/); assert.match(heads[1], /· 1 of 2$/); }
});

test('same-goal archives filed at different times on one day show their filing time; a lone archive shows only its date', () => {
  const s = fresh(); const at = ['2026-12-25T09:05:00Z', '2026-12-25T14:40:00Z'];
  for (const now of at) { const env = { COLONY_NOW: now }; s.run(['setup'], { env }); s.run(['charter', 'save', '--goal', 'Build a tiny notes app'], { env }); s.run(['plan', 'save', '--file', '-', '--round', '1', '--confidence', '82', '--target', '80'], { env, input: JSON.stringify({ phases: [{ name: 'Only', tasks: ['do it'] }] }) }); s.run(['plan', 'accept'], { env }); finish(s, 1, env); s.run(['seal'], { env }); assert.equal(s.run(['entomb'], { env }).verified, true); }
  const heads = s.card(['tunnels', '--here']).split('\n').filter((l) => /^\d+\. \[/.test(l)).map((l) => /\[([^\]]+)\]/.exec(l)[1]);
  const hhmm = (iso) => new Date(iso).toTimeString().slice(0, 5);
  assert.deepEqual(heads, [`2026-12-25 ${hhmm(at[1])}`, `2026-12-25 ${hhmm(at[0])}`]);
  const t = fresh(); withPlan(t); finish(t, 1); finish(t, 2); t.run(['seal']); t.run(['entomb']); assert.match(t.card(['tunnels', '--here']), /^1\. \[\d{4}-\d\d-\d\d\] /m);
});
