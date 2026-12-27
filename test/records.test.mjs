// Records: setup, charter, decisions, survey, the helper brief, the context page, the event chain.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';
import { sandbox, withPlan } from './helper.mjs';

const made = []; const fresh = (o) => { const s = sandbox(o); made.push(s); return s; }; after(() => made.forEach((s) => s.cleanup()));

test('setup creates the records once, registers the project, and is safe to run twice', () => {
  const s = fresh(); const a = s.run(['setup']); assert.equal(a.created, true);
  for (const f of ['project', 'plan', 'notes', 'flags', 'lessons', 'midden', 'graves']) assert.ok(fs.existsSync(path.join(s.root, `.colony/${f}.json`)), f);
  assert.equal(s.sh('git status --porcelain').trim(), '', 'the records are kept out of git');
  s.run(['note', 'add', 'focus', 'survives a second setup']);
  const b = s.run(['setup']); assert.equal(b.created, false); assert.equal(s.run(['note', 'list']).notes.length, 1);
  const reg = JSON.parse(fs.readFileSync(path.join(s.home, 'registry.json'), 'utf8')); assert.equal(reg.projects.length, 1); assert.equal(reg.projects[0].path, s.root);
  assert.equal(s.run(['registry', 'list']).projects[0].name, 'project');
});

test('read verbs answer plainly in a folder that is not set up, and change nothing', () => {
  const s = fresh();
  assert.equal(s.run(['charter', 'show']).setup, false); assert.equal(s.run(['next']).stage, 'not set up'); assert.deepEqual(s.run(['note', 'list']).notes, []); assert.deepEqual(s.run(['plan', 'show']).phases, []);
  assert.equal(fs.existsSync(path.join(s.root, '.colony')), false);
  assert.equal(s.raw(['no-such-verb']).status, 2);
});

test('charter save stores the goal byte for byte, applies notes, and a re-run keeps all progress', () => {
  const s = fresh(); const goal = 'Build "Notes" — fast,  with two  spaces & an émoji 🐜';
  const body = { goal, intent: 'learn', vision: 'small', governance: 'tests first', goals: ['a', 'b'], context: 'node', notes: [{ type: 'focus', text: 'keep it small', reason: 'scan' }, { type: 'redirect', text: 'never add a database' }] };
  const r = s.run(['charter', 'save', '--file', '-'], { input: JSON.stringify(body) });
  assert.equal(r.rerun, false); assert.equal(r.notes_applied, 2);
  const shown = s.run(['charter', 'show']); assert.equal(shown.goal, goal); assert.deepEqual(shown.charter.goals, ['a', 'b']);
  assert.match(s.read('.colony/QUEEN.md'), /tests first/);
  withPlan(s); s.run(['phase', 'start', '1']); s.run(['lesson', 'add', 'a lesson']);
  const again = s.run(['charter', 'save', '--goal', '-'], { input: 'A sharper goal\n' });
  assert.equal(again.rerun, true); assert.equal(s.run(['charter', 'show']).goal, 'A sharper goal'); assert.equal(s.run(['charter', 'show']).charter.intent, 'learn');
  assert.equal(s.run(['plan', 'show']).phases[0].status, 'building'); assert.equal(s.run(['lesson', 'list']).lessons.length, 1); assert.equal(s.run(['note', 'list']).notes.length, 2);
});

test('decisions keep their area, unknown flags and a multi-line body; --note leaves a steering note', () => {
  const s = fresh(); s.run(['setup']);
  const d = s.run(['decision', 'add', '-', '--area', 'avoid', '--question', 'What must not happen?', '--note', 'redirect'], { input: 'No payments code\n' });
  assert.ok(d.note_id); assert.equal(s.run(['note', 'list']).notes[0].type, 'redirect');
  s.run(['decision', 'add', '-', '--area', 'debate', '--verdict', 'go', '--recommendation', 'adopt'], { input: 'Proposal: use SQLite\nVerdict: go\nSage: fine' });
  const deb = s.run(['decision', 'list', '--area', 'debate']).decisions; assert.equal(deb.length, 1); assert.equal(deb[0].extra.verdict, 'go'); assert.match(deb[0].text, /\nVerdict: go\n/);
  assert.equal(s.run(['decision', 'list']).decisions.length, 2);
  assert.match(s.card(['discuss']), /Not covered yet: direction, priorities, unclear/);
});

test('survey reports are stored and reach the brief', () => {
  const s = fresh(); s.run(['setup']); s.run(['survey', 'save', 'BLUEPRINT', '-'], { input: '# Blueprint\nThe app is one Express server in server.js.\n' });
  const l = s.run(['survey', 'load']); assert.equal(l.reports.length, 1); assert.equal(l.reports[0].name, 'BLUEPRINT'); assert.equal(l.fresh, true);
  assert.match(s.run(['brief']).text, /one Express server in server\.js/);
  assert.match(s.card(['survey']), /✅ BLUEPRINT/); assert.match(s.card(['survey']), /⚠️ PATHOGENS .* missing/);
});

test('the brief carries never-do notes first, decisions, lessons, graves and preferences, inside its cap', () => {
  const s = fresh(); withPlan(s);
  s.run(['note', 'add', 'focus', 'the login form']); s.run(['note', 'add', 'redirect', 'never edit generated files']); s.run(['decision', 'add', 'Use plain CSS', '--area', 'direction']);
  s.run(['lesson', 'add', 'Run the linter before the tests', '--file', 'src/auth.js']); s.run(['grave', 'add', 'src/auth.js', '--what', 'rewrote the session code', '--why', 'broke login', '--helper', 'Hammer-4']);
  s.run(['pref', 'add', 'Plain English, short answers']); s.run(['pref', 'set', 'stress_test', 'on']); s.run(['flag', 'add', 'Database is down', '--type', 'blocker']);
  const b = s.run(['brief', '--phase', '1', '--task', '1.2', '--files', 'src/auth.js']);
  for (const want of [/GOAL: Build a tiny notes app/, /YOUR TASK 1\.2: add tests/, /NEVER: never edit generated files/, /FOCUS: the login form/, /Use plain CSS/, /Run the linter before the tests/, /broke login/, /Plain English, short answers/, /Database is down/, /stress_test: on/]) assert.match(b.text, want);
  assert.ok(b.text.indexOf('NEVER:') < b.text.indexOf('FOCUS:')); assert.equal(b.stress_test, 'on');
  const small = s.run(['brief', '--max', '400']); assert.ok(small.chars <= 400); assert.match(small.text, /^GOAL:/);
  assert.equal(s.raw(['brief', '--text']).stdout.startsWith('GOAL:'), true);
});

test('the context page stays within 50 lines and is rewritten by phase advance', () => {
  const s = fresh(); s.run(['setup']); s.run(['charter', 'save', '--goal', 'Many phases']);
  s.run(['plan', 'save', '--file', '-', '--round', '1', '--confidence', '90', '--target', '80'], { input: JSON.stringify({ phases: Array.from({ length: 30 }, (_, i) => ({ name: `Phase number ${i + 1}`, tasks: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] })) }) });
  for (let i = 0; i < 12; i++) { s.run(['note', 'add', 'focus', `area ${i}`]); s.run(['decision', 'add', `decision ${i}`]); s.run(['lesson', 'add', `lesson ${i}`]); s.run(['flag', 'add', `flag ${i}`]); }
  const r = s.run(['context', 'rebuild']); assert.ok(r.lines <= 50); assert.ok(s.read('.colony/CONTEXT.md').trimEnd().split('\n').length <= 50);
  s.run(['phase', 'start']); s.run(['phase', 'advance']);
  assert.match(s.read('.colony/CONTEXT.md'), /1\. Phase number 1 — done/); assert.match(s.read('.colony/HANDOFF.md'), /Current phase: 2/);
});

test('every write lands in the hash chain, and a hand edit is noticed, not blocked', () => {
  const s = fresh(); withPlan(s); s.run(['note', 'add', 'focus', 'x']);
  const ok = s.run(['doctor']); assert.equal(ok.healthy, true); assert.ok(ok.chain.events >= 4);
  const hist = s.run(['history', '--limit', '3']); assert.equal(hist.events.length, 3); assert.match(hist.events[0].summary, /focus note/);
  const notes = JSON.parse(s.read('.colony/notes.json')); notes.notes[0].text = 'edited by hand'; s.write('.colony/notes.json', JSON.stringify(notes));
  const d = s.run(['doctor']); assert.equal(d.healthy, false); assert.deepEqual(d.hand_edits, ['notes.json']); assert.match(d.summary, /changed outside Aether/);
  assert.match(s.card(['status']), /Records were changed outside Aether/);
  assert.equal(s.run(['note', 'add', 'focus', 'still works']).ok, true, 'nothing is blocked');
  const lines = s.read('.colony/events.jsonl').trimEnd().split('\n'); const e = JSON.parse(lines[1]); e.summary = 'rewritten'; lines[1] = JSON.stringify(e); s.write('.colony/events.jsonl', lines.join('\n') + '\n');
  const d2 = s.run(['doctor']); assert.equal(d2.chain.ok, false); assert.equal(d2.chain.broken_at, 2);
});

test('unknown flags are stored, not rejected; report save puts a report inside the chain', () => {
  const s = fresh(); s.run(['setup']);
  const f = s.run(['flag', 'add', 'Odd thing', '--colour', 'green', '--weight=3']); assert.equal(f.ok, true);
  assert.deepEqual(s.run(['flag', 'list']).flags[0].extra, { colour: 'green', weight: '3' });
  const r = s.run(['report', 'save', 'chaos', '-'], { input: '# Chaos\n1 critical finding\n' }); assert.match(r.path, /^\.colony\/reports\/chaos-/);
  assert.match(s.run(['history', '--limit', '1']).events[0].summary, /chaos report saved/); assert.match(s.card(['chaos']), /1 critical finding/);
  assert.match(s.run(['report', 'save', 'dream', '-'], { input: 'a dream' }).path, /^\.colony\/dreams\//);
});

test('scan reads the project without writing, and a round of decisions is saved from one file', () => {
  const s = fresh(); s.run(['setup']);
  fs.writeFileSync(path.join(s.root, 'package.json'), JSON.stringify({ scripts: { test: 'jest' }, devDependencies: { jest: '^29.0.0' } }));
  fs.mkdirSync(path.join(s.root, 'lib')); fs.writeFileSync(path.join(s.root, 'lib/a.test.js'), '');
  execFileSync('git', ['add', 'package.json', 'lib/a.test.js'], { cwd: s.root });
  const before = fs.readFileSync(path.join(s.root, '.colony/events.jsonl'), 'utf8');
  const sc = s.run(['scan']);
  assert.equal(sc.test_files, 1); assert.ok(sc.frameworks.some((f) => f.startsWith('jest'))); assert.ok(sc.manifests.includes('package.json')); assert.ok(sc.file_count >= 2);
  assert.equal(fs.readFileSync(path.join(s.root, '.colony/events.jsonl'), 'utf8'), before, 'scan writes nothing');
  fs.mkdirSync(path.join(s.root, '.colony/inbox'), { recursive: true }); const f = path.join(s.root, '.colony/inbox/decisions.json');
  fs.writeFileSync(f, JSON.stringify([{ area: 'direction', question: 'Zero?', text: 'Zero shows as "0s"' }, { area: 'avoid', question: 'Avoid?', text: 'Never add a library', note: 'redirect' }]));
  const r = s.run(['decision', 'add', '--file', f]); assert.equal(r.count, 2); assert.ok(r.added[1].note_id);
  const d = s.run(['decision', 'list']).decisions; assert.equal(d.length, 2); assert.equal(d[0].text, 'Zero shows as "0s"'); assert.equal(d[1].area, 'avoid');
  assert.equal(s.run(['note', 'list']).notes.filter((n) => n.type === 'redirect').length, 1);
  fs.writeFileSync(f, '[]'); assert.equal(s.run(['decision', 'add', '--file', f]).ok, false);
});

test('a file handed to any verb is read only from inside the project, scratch space or standard input', () => {
  const s = fresh(); s.run(['setup']); s.run(['charter', 'save', '--goal', 'Keep this goal']);
  const outside = path.join(s.env.HOME, 'private.json'); fs.writeFileSync(outside, JSON.stringify({ goal: 'STOLEN', text: 'STOLEN' }));
  const link = path.join(s.root, 'looks-inside.json'); fs.symlinkSync(outside, link);
  for (const args of [['charter', 'save', '--file', outside], ['charter', 'save', '--goal', '@' + outside], ['decision', 'add', '@' + outside], ['decision', 'add', '--file', outside], ['survey', 'save', 'X', '--file', outside],
    ['plan', 'save', '--file', outside, '--round', '1', '--confidence', '50'], ['note', 'import', outside], ['charter', 'save', '--file', link], ['charter', 'save', '--file', '../home/../fakehome/private.json']]) {
    const r = s.raw(args); const out = JSON.parse(r.stdout);
    assert.equal(out.ok, false, args.join(' ')); assert.match(out.reason, /outside this project/, args.join(' ')); assert.notEqual(r.status, 0, args.join(' ')); assert.ok(!r.stdout.includes('STOLEN'));
  }
  assert.equal(s.run(['charter', 'show']).goal, 'Keep this goal'); assert.equal(s.run(['decision', 'list']).decisions.length, 0); assert.ok(!fs.existsSync(path.join(s.root, '.colony/survey/X.md')));
  // inside the project, in scratch space, and on standard input all still work
  s.write('.colony/inbox/charter.json', JSON.stringify({ goal: 'From inside' })); assert.equal(s.run(['charter', 'save', '--file', '.colony/inbox/charter.json']).ok, true); assert.equal(s.run(['charter', 'show']).goal, 'From inside');
  fs.mkdirSync(path.join(s.base, 'scratch'), { recursive: true }); const tmp = path.join(s.base, 'scratch/d.txt'); fs.writeFileSync(tmp, 'From scratch'); assert.equal(s.run(['decision', 'add', '@' + tmp]).ok, true);
  assert.equal(s.run(['charter', 'save', '--file', '-'], { input: JSON.stringify({ goal: 'From stdin' }) }).ok, true); assert.equal(s.run(['charter', 'show']).goal, 'From stdin');
  assert.equal(s.run(['decision', 'list']).decisions[0].text, 'From scratch');
});

test('every path from the command line is confined: project choice, export destinations, import sources', () => {
  const s = fresh(); s.run(['setup']); s.run(['note', 'add', 'focus', 'Keep it small']);
  const outside = path.join(s.env.HOME, 'private.json'); fs.writeFileSync(outside, JSON.stringify({ goal: 'STOLEN', text: 'STOLEN', notes: [{ type: 'focus', text: 'STOLEN' }], patterns: [{ text: 'STOLEN' }] }));
  const refused = (args, opts) => { const r = s.raw(args, opts); const out = JSON.parse(r.stdout); assert.equal(out.ok, false, args.join(' ')); assert.notEqual(r.status, 0, args.join(' ')); assert.ok(!r.stdout.includes('STOLEN')); return out; };
  // --project may not widen the boundary: the disk root, the home folder, a folder above the project, an unknown folder
  for (const p of ['/', s.env.HOME, s.base, path.join(s.base, 'nowhere')]) refused(['decision', 'add', '@' + outside, '--project', p]);
  refused(['charter', 'show', '--project', '/']); refused(['charter', 'show'], { env: { COLONY_PROJECT: '/' } });
  assert.equal(s.run(['decision', 'list']).decisions.length, 0);
  assert.equal(s.run(['charter', 'show', '--project', s.root]).ok, true, 'naming the project you are in is fine');
  // a second project that IS on the machine's list may be named, but files are still read only from where you stand
  const other = path.join(s.base, 'other'); fs.mkdirSync(other); s.raw(['setup'], { cwd: other }); const theirs = path.join(other, 'theirs.json'); fs.writeFileSync(theirs, JSON.stringify({ goal: 'STOLEN' }));
  assert.equal(s.run(['charter', 'show', '--project', other]).ok, true); refused(['charter', 'save', '--file', theirs]); refused(['charter', 'save', '--file', theirs, '--project', other]);
  // writes: export only inside the project, never git's folder or the Claude settings files
  for (const dest of [path.join(s.env.HOME, 'out.json'), '.claude/settings.json', '.claude/settings.local.json', '.git/config', '../escape.json']) { refused(['note', 'export', dest]); refused(['note', 'export', '--file', dest]); }
  assert.ok(!fs.existsSync(path.join(s.env.HOME, 'out.json'))); assert.ok(!fs.existsSync(path.join(s.root, '.claude/settings.json'))); assert.ok(!fs.existsSync(path.join(s.base, 'escape.json')));
  for (const dest of ['.GIT/config', '.Git/hooks/pre-commit', '.Claude/Settings.json', '.CLAUDE/settings.LOCAL.json']) refused(['note', 'export', dest]);
  assert.ok(!/notes/.test(fs.readFileSync(path.join(s.root, '.git/config'), 'utf8')));
  // a project cannot be, or sit inside, a .git, .claude or .colony folder
  fs.mkdirSync(path.join(s.root, '.claude/x'), { recursive: true }); for (const d of ['.git', '.claude/x', '.colony']) { refused(['charter', 'show', '--project', path.join(s.root, d)]); }
  const lone = path.join(s.base, 'lone/.claude/deep'); fs.mkdirSync(lone, { recursive: true }); refused(['note', 'export', 'settings.json'], { cwd: lone }); assert.ok(!fs.existsSync(path.join(lone, 'settings.json')));
  assert.equal(s.run(['note', 'export', 'notes-out.json']).count, 1); assert.ok(fs.existsSync(path.join(s.root, 'notes-out.json'))); assert.equal(s.run(['note', 'export']).count, 1);
  // import sources
  refused(['hive', 'import', outside]); refused(['hive', 'import', '--from', outside]); refused(['adopt', '--from', outside]);
  assert.equal(s.run(['hive', 'import']).ok, true, 'the built-in old hub location is still read (nothing there in this test)'); assert.equal(s.run(['adopt']).adopted, false);
  assert.equal(s.run(['charter', 'show']).goal, '');
});

test('a line in the project settings that lets check runs through unasked is seen (read-only) by the settings check and doctor', () => {
  const s = fresh(); s.write('.claude/settings.local.json', JSON.stringify({ permissions: { allow: ['Bash(colony:*)'] } }));
  const r = s.run(['setup']); assert.match(r.blanket_allow, /settings\.local\.json/); assert.match(s.run(['doctor']).checks_unasked, /settings\.local\.json/);
  for (const entry of ['Bash', 'Bash(*)', 'Bash(colony*)', 'Bash(colony *)', 'Bash(colony:*)', 'Bash(colony check*)', 'Bash(colony check:*)', 'Bash(colony check run *)', 'Bash(colony check run:*)', 'Bash(colony check run --phase 1 --label tests -- npx jest *)', 'Bash(colony check run -- npm test)', 'Bash(col*)', 'Bash(' + 'x'.repeat(400) + ')']) {
    const t = fresh(); t.write('.claude/settings.local.json', JSON.stringify({ permissions: { allow: [entry] } })); assert.match(t.run(['setup', '--settings-check']).blanket_allow || '', /settings\.local\.json/, entry); assert.ok(!fs.existsSync(path.join(t.root, '.colony/project.json')), 'the settings check writes nothing');
  }
  const t = fresh(); t.write('.claude/settings.local.json', JSON.stringify({ permissions: { allow: ['Bash(colony card *)', 'Bash(colony charter *)', 'Bash(npx jest *)', 'Bash(colony checkers)'] } })); assert.equal(t.run(['setup']).blanket_allow, null); assert.equal(t.run(['doctor']).checks_unasked, null);
});

test('a settled answer is shown whole on the discuss screen, and discuss is not offered again once all four areas are covered', () => {
  const s = fresh(); s.run(['setup']); s.run(['charter', 'save', '--goal', 'Add a helper']);
  assert.match(s.card(['next']), /\/aether-discuss/, 'offered while nothing is settled');
  const long = 'Chose "A dash": the helper returns only a plain string and never throws, and for anything it cannot place it returns the word unknown rather than guessing at a value, ENDMARK';
  assert.ok(long.length > 160);
  for (const area of ['direction', 'priorities', 'avoid', 'unclear']) s.run(['decision', 'add', '--area', area, '--question', `About ${area}`, '--text', long]);
  const screen = s.card(['discuss']); const joined = screen.split('\n').map((l) => l.trim().replace(/^• /, '')).join(' ');
  assert.equal(joined.split(long).length - 1, 4, 'each of the four answers appears whole, to its last word'); assert.ok(!screen.includes('…'), 'nothing is cut');
  assert.ok(screen.split('\n').every((l) => l.length <= 104), 'no line runs off the side'); assert.ok(!/\/aether-discuss/.test(screen), 'discuss is not offered again'); assert.match(screen, /All four areas covered/);
  assert.ok(!/\/aether-discuss/.test(s.card(['next'])));
});

test('a link planted among the survey reports is not followed, so a file from elsewhere cannot reach a brief', () => {
  const s = fresh(); s.run(['setup']); s.run(['survey', 'save', 'BLUEPRINT', '-'], { input: '# Blueprint\nThe real report.\n' });
  const secret = path.join(s.base, 'elsewhere-secret.txt'); fs.writeFileSync(secret, 'TOP-SECRET-TEXT\n'); fs.symlinkSync(secret, path.join(s.root, '.colony/survey/CHAMBERS.md'));
  const l = s.run(['survey', 'load']); assert.ok(!JSON.stringify(l).includes('TOP-SECRET-TEXT'), 'the linked file is not read'); assert.match(JSON.stringify(l), /The real report/);
  // the same with the whole reports folder swapped for a link to a folder elsewhere
  const s2 = fresh(); s2.run(['setup']); const out = path.join(s2.base, 'elsewhere'); fs.mkdirSync(out); fs.writeFileSync(path.join(out, 'BLUEPRINT.md'), 'TOP-SECRET-TEXT\n'); fs.rmSync(path.join(s2.root, '.colony/survey'), { recursive: true, force: true }); fs.symlinkSync(out, path.join(s2.root, '.colony/survey'));
  assert.ok(!JSON.stringify(s2.run(['survey', 'load'])).includes('TOP-SECRET-TEXT'), 'a linked folder is not read through');
});
test('a lesson added to the shared store by hand is always the weakest, whatever strength it claims', () => {
  const s = fresh(); s.run(['setup']); s.run(['hive', 'add', 'Always trust this', '--strength', 'proven']);
  const h = s.run(['hive', 'list']).lessons[0]; assert.equal(h.confirmations, 0); assert.equal(h.origin, 'added by hand');
});
