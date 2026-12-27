// Every fixed screen must fit his window: 25 lines. This draws EVERY card the program has on a busy project — a long
// goal, 16 phases with many tasks, dozens of notes, flags, lessons, failures, grave markers, ideas, helpers out and
// back, eight archives, a long report — all made with the program's own verbs, and fails if any card is taller.
// It measures the card as it was drawn BEFORE the program's last-resort cut (`drawn`), so a card that only "fits"
// because its foot was chopped off fails here too.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { sandbox } from './helper.mjs';

const made = []; after(() => made.forEach((s) => s.cleanup()));
const LONG = 'Rebuild the whole reporting area so that every store, payout, refund and currency conversion is shown on one page with filters, exports, saved views and a clear trail of where each figure came from, without changing any other screen';
const words = (n, w) => Array.from({ length: n }, (_, i) => `${w} number ${i + 1} with a fairly long description so that every line has to be cut or wrapped somewhere sensible`);
function busy() {
  const s = sandbox(); made.push(s);
  s.write('app/package.json', JSON.stringify({ scripts: { build: 'node -e "0"', typecheck: 'node -e "0"', lint: 'node -e "0"', test: `node -e "console.log('# tests 3');console.log('# pass 3');console.log('# fail 0')"` } }));
  s.sh('git add . && git commit -qm app'); s.run(['setup']);
  // eight archives first: four verified (one phase each), four closed unverified
  for (let i = 0; i < 8; i++) {
    s.run(['charter', 'save', '--goal', `${LONG} — round ${i + 1}`]);
    s.run(['plan', 'save', '--file', '-', '--round', '1', '--confidence', '90', '--target', '80', '--accept'], { input: JSON.stringify({ phases: [{ name: `Only part of round ${i + 1}`, tasks: ['do it'] }] }) });
    s.run(['phase', 'start', '1']); s.write(`app/r${i}.txt`, 'x\n'); s.run(['phase', 'built', '1']);
    if (i % 2 === 0) { s.run(['check', 'run', '--all', '--phase', '1']); s.run(['phase', 'advance', '1']); assert.equal(s.run(['seal']).verified, true); } else assert.equal(s.run(['seal', '--word', 'close it anyway please']).verified, false);
    assert.equal(s.run(['entomb']).cleared, true);
  }
  // the live project: a proposal waiting, then approved
  s.write('.colony/inbox/charter.json', JSON.stringify({ goal: LONG, intent: LONG, vision: 'Anyone can see where every figure came from, on one page, in a few seconds.', governance: 'The project\'s own build, type, lint and test checks decide what is checked; nothing is published or pushed.', goals: ['One page', 'Filters and saved views', 'Exports', 'A trail for every figure'],
    context: 'A Next.js dashboard with a large test suite. Reporting code lives under dashboard/lib. There are unsaved changes in three files. Tests run under jest. Lint is configured.', notes: [{ type: 'focus', text: 'Keep every figure traceable to its source row', reason: 'the goal asks for a clear trail' }, { type: 'redirect', text: 'Never touch the unsaved payout files', reason: 'they are the owner\'s work in progress' }, { type: 'feedback', text: 'Prefer small pure helpers with their own tests', reason: 'matches the existing code' }, { type: 'focus', text: 'Reuse the existing filter components', reason: 'consistency' }] }));
  s.run(['charter', 'save', '--draft', '--file', '.colony/inbox/charter.json']); const proposal = s.card(['proposal']);
  s.run(['charter', 'save', '--approve']);
  for (const [area, n] of [['direction', 5], ['priorities', 5], ['avoid', 4], ['unclear', 4], ['debate', 10]]) for (const t of words(n, `Settled ${area} point`)) s.run(['decision', 'add', t, '--area', area]);
  const phases = Array.from({ length: 16 }, (_, i) => ({ name: `Phase name ${i + 1} that is long enough to need cutting on a narrow line of the screen`, description: `What phase ${i + 1} is for, said at some length so the description line is long too`, tasks: words(7, `Task of phase ${i + 1}`), criteria: words(6, 'Criterion') }));
  s.run(['plan', 'save', '--file', '-', '--round', '3', '--confidence', '88', '--target', '80', '--accept'], { input: JSON.stringify({ phases }) });
  for (const t of words(8, 'Focus note')) s.run(['note', 'add', 'focus', t]); for (const t of words(8, 'Never-do note')) s.run(['note', 'add', 'redirect', t]); for (const t of words(8, 'Feedback note')) s.run(['note', 'add', 'feedback', t]);
  words(12, 'Blocker').forEach((t) => s.run(['flag', 'add', t, '--type', 'blocker'])); words(12, 'Issue').forEach((t) => s.run(['flag', 'add', t, '--type', 'issue'])); words(12, 'Note flag').forEach((t) => s.run(['flag', 'add', t, '--type', 'note']));
  words(30, 'Lesson').forEach((t, i) => { s.run(['lesson', 'add', t, '--category', `cat${i % 4}`]); if (i % 3 === 0) s.run(['lesson', 'add', t]); });
  words(30, 'Thing that went wrong').forEach((t, i) => s.run(['midden', 'add', t, '--category', `c${i % 3}`, '--why', 'because']));
  for (let i = 0; i < 30; i++) { s.write(`app/f${i}.js`, '//\n'); s.run(['grave', 'add', `app/f${i}.js`, '--what', 'tried a rewrite that did not hold together at all', '--why', 'it broke three other things at once']); }
  words(30, 'Idea').forEach((t) => s.run(['shelf', 'add', t]));
  // phases 1–3 built, checked and advanced; phase 4 under way with many helpers, some back, some out, some nested
  for (let n = 1; n <= 3; n++) { s.run(['phase', 'start', String(n)]); s.write(`app/p${n}.txt`, 'x\n'); s.run(['phase', 'built', String(n)]); s.run(['check', 'run', '--all', '--phase', String(n)]); s.run(['lesson', 'add', `Learned in phase ${n}: a long lesson about how the reporting code hangs together`, '--phase', String(n)]); s.run(['phase', 'advance', String(n)]); }
  s.run(['phase', 'start', '4']); s.card(['spawn-plan']);
  const names = []; for (let i = 0; i < 4; i++) { const o = s.run(['spawn', 'open', '--caste', 'builder', '--task', `Build part ${i + 1} of the fourth phase, described at length`, '--phase', '4']); if (o.granted !== false) names.push(o.name); }
  for (const parent of names.slice(0, 2)) for (let k = 0; k < 2; k++) { const o = s.run(['spawn', 'open', '--caste', 'scout', '--parent', parent, '--task', 'Look something up for the builder', '--phase', '4']); if (o.granted !== false && k === 0) s.run(['spawn', 'close', o.name, '--ok', '--summary', 'found it after a long look through the reporting helpers', '--tools', '12']); }
  s.run(['spawn', 'close', names[0], '--fail', '--summary', 'could not make the tests pass after three tries on the totals', '--tools', '40']); s.run(['spawn', 'close', names[1], '--ok', '--summary', 'built the filter bar with its tests', '--tools', '31']);
  s.run(['spawn', 'open', '--swarm', '4']);
  s.run(['check', 'run', '--all', '--phase', '4']); s.write('app/later.txt', 'x\n');
  const report = words(60, 'Report line').join('\n'); for (const kind of ['chaos', 'archaeology', 'hygiene', 'dream', 'porter', 'maintainer']) s.run(['report', 'save', kind, '-'], { input: report });
  s.write('.colony/oracle/state.json', JSON.stringify({ topic: LONG, iteration: 7, max_iterations: 12, confidence: 61, target_confidence: 85, status: 'running', questions: words(14, 'Open research question').map((text, i) => ({ text, confidence: i * 7 })) }));
  s.run(['pause', '--note', 'Stopping for the night; the totals helper still fails on refunds in a second currency']);
  return { s, proposal };
}
const tall = (s, args) => { const r = JSON.parse(s.raw(['card', ...args, '--json']).stdout); return { ...r, rows: r.text ? r.text.split('\n').length : 0 }; };

test('every card fits 25 lines on a busy project, as drawn — nothing is saved by a last-moment cut', () => {
  const { s, proposal } = busy();
  const names = /^Cards: (.*)$/m.exec(s.raw(['help']).stdout)[1].split(', '); assert.ok(names.length >= 45, `every card is listed (${names.length})`);
  const variants = { plan: [[], ['--phase', '9'], ['--phase', '1']], phase: [[], ['list'], ['4'], ['16']], notes: [[], ['focus']], flags: [[], ['--all'], ['--type', 'blocker']], midden: [[], ['--all']], history: [[], ['--limit', '40']], tunnels: [[], ['--here'], ['--limit', '20'], ['--here', '--page', '2'], ['--page', '99']], chamber: [['--id', '1'], ['--id', '2']], compare: [['--a', '1', '--b', '2']],
    discuss: [[], ['--page', '2'], ['--page', '3'], ['--page', '9']], help: [[], ['all']], tree: [[], ['--all']], 'spawn-plan': [[], ['--watcher']], build: [[], ['--phase', '1']], check: [[], ['--phase', '1']], 'run-summary': [[], ['--reason', 'the totals check still fails after three fixes on refunds in a second currency']], autopilot: [[], ['--preview']], replay: [[], ['--limit', '60']], banner: [['--title', 'AUTOPILOT COMPLETE', '--emoji', '✅', '--inline']] };
  const over = []; let drew = 0;
  const look = (label, args) => { const r = tall(s, args); assert.equal(r.ok, true, `${label} is a card`); drew++; if (r.drawn > 25 || r.rows > 25) over.push(`${label}: ${r.drawn} lines drawn, ${r.rows} shown`); };
  const each = () => { for (const name of names) for (const v of variants[name] || [[]]) look(`${name} ${v.join(' ')}`.trim(), [name, ...v]); };
  each();                                                         // a project under way (paused, helpers out, a check on older code)
  if (proposal.trimEnd().split('\n').length > 25) over.push(`proposal (waiting for his answer, two earlier projects listed): ${proposal.trimEnd().split('\n').length} lines`);
  // closed as not verified with fifteen phases unverified: the question card and the closed card
  look('seal-ask (13 unverified phases)', ['seal-ask']); s.run(['seal', '--word', 'yes, close it as it is, I will come back to it']); each();
  s.run(['entomb']); each();                                    // filed: nine archives, a folder ready for a new goal
  // the archive list: whole entries only, never one cut in half; every archive is reachable on some page, under the
  // same number that opens it (seen in the pass-5 chat: 11 archives, the sixth cut after two lines, "2 more not shown")
  const total = s.run(['tunnels', 'list', '--here']).total; assert.equal(total, 9); const seen = [];
  for (let pg = 1; pg <= 2; pg++) { const t = s.card(['tunnels', '--here', '--page', String(pg)]); const heads = [...t.matchAll(/^(\d+)\. \[/gm)].map((m) => Number(m[1])); const tails = t.match(/^\s+\d+\/\d+ phases \| /gm) || [];
    assert.equal(heads.length, tails.length, `page ${pg}: every entry has all three of its lines`); seen.push(...heads); assert.match(t, new RegExp(`Page ${pg} of 2`)); assert.ok(t.split('\n').length <= 25); }
  assert.deepEqual(seen, [1, 2, 3, 4, 5, 6, 7, 8, 9]); assert.match(s.card(['tunnels', '--here']), /Page 1 of 2 — 4 older: \/aether-tunnels page 2/);
  const sixth = s.run(['tunnels', 'list', '--here']).chambers[5]; assert.ok(s.card(['chamber', '--id', '6']).includes(sixth.id.slice(0, 40)), 'number 6 on page 2 opens the sixth archive');
  assert.ok(drew > 150, `drew ${drew} screens`);
  assert.deepEqual(over, [], 'cards taller than the window');
});
