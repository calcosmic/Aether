// Checks, times and archives, pinned as tests. Every phase, check and archive here is made by the
// program's own verbs on a real git project: nothing is typed into a record by hand.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { sandbox } from './helper.mjs';

const made = []; const fresh = (o) => { const s = sandbox(o); made.push(s); return s; }; after(() => made.forEach((s) => s.cleanup()));
// A project whose app lives in a subfolder with its own build, lint and test scripts, as many real projects do.
// `npm test -- <file>` passes or fails by what the named file says, so a narrowed run and a full run are both real.
function project(goal = 'Add two small helpers') {
  const s = fresh();
  s.write('app/package.json', JSON.stringify({ scripts: { build: 'node -e "0"', lint: 'node -e "0"', test: 'node runtests.js' } }));
  s.write('app/runtests.js', "const fs=require('fs');const files=process.argv.slice(2).length?process.argv.slice(2):fs.readdirSync('.').filter(f=>f.endsWith('.test.txt'));let fail=0;for(const f of files){if(fs.readFileSync(f,'utf8').includes('FAIL'))fail++;}console.log('# tests '+files.length);console.log('# pass '+(files.length-fail));console.log('# fail '+fail);process.exit(fail?1:0);\n");
  s.write('app/first.test.txt', 'ok\n'); s.sh('git add . && git commit -qm app'); s.run(['setup']); s.run(['charter', 'save', '--goal', goal]);
  return s;
}
const plan1 = (s, n = 1) => s.run(['plan', 'save', '--file', '-', '--round', '2', '--confidence', '95', '--target', '90', '--accept'], { input: JSON.stringify({ phases: Array.from({ length: n }, (_, i) => ({ name: `Part ${i + 1}`, tasks: [`make part ${i + 1}`] })) }) });
const label = (s, n = 1) => s.run(['plan', 'show']).phases[n - 1].label;
const hook = (s, command, extra = {}) => { const r = s.raw(['guard'], { input: JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd: s.root, ...extra }) }); if (!r.stdout.trim()) return { decision: 'none' }; const o = JSON.parse(r.stdout).hookSpecificOutput; return { decision: o.permissionDecision, reason: o.permissionDecisionReason }; };

// ---- honesty: what "checked" and "verified" mean ----------------------------------------------------------------
test('a builder\'s own narrowed test run is recorded but never makes the phase checked', () => {
  const s = project(); plan1(s); s.run(['phase', 'start', '1']); s.write('app/second.test.txt', 'ok\n');
  const only = s.run(['check', 'run', '--only', 'tests', '--files', 'second.test.txt', '--phase', '1']);
  assert.equal(only.all_passed, true); assert.notEqual(only.status, 'checked');
  const built = s.run(['phase', 'built', '1']); assert.equal(built.label, 'built, not checked');
  assert.equal(label(s), 'built, not checked');
  const view = s.run(['plan', 'show']).phases[0]; assert.match(view.detail, /builder ran its own tests/i);
  assert.match(s.card(['build', '--phase', '1']), /built, not checked/); assert.doesNotMatch(s.card(['build', '--phase', '1']), /· checked/);
  // only the whole list, on the files as they are now, earns the word
  const all = s.run(['check', 'run', '--all', '--phase', '1']); assert.equal(all.all_passed, true); assert.equal(all.status, 'checked'); assert.equal(label(s), 'checked');
  s.write('app/third.test.txt', 'ok\n'); assert.equal(label(s), 'checked on older code');
});
test('a single line of the list never makes the phase checked, and a failing full run says so', () => {
  const s = project(); plan1(s); s.run(['phase', 'start', '1']); s.write('app/second.test.txt', 'ok\n');
  s.run(['check', 'run', '--only', 'tests', '--phase', '1']); s.run(['phase', 'built', '1']);
  assert.equal(label(s), 'built, not checked');
  s.write('app/bad.test.txt', 'FAIL\n'); assert.equal(s.run(['check', 'run', '--all', '--phase', '1']).status, 'check failed');
  // a later narrowed pass does not paper over the failed full run
  s.run(['check', 'run', '--only', 'tests', '--files', 'first.test.txt', '--phase', '1']); assert.equal(label(s), 'check failed');
});
test('seal --dry says not verified, why, and changes nothing; a built but never advanced phase is not verified', () => {
  const s = project(); plan1(s); s.run(['phase', 'start', '1']); s.write('app/second.test.txt', 'ok\n'); s.run(['phase', 'built', '1']);
  s.run(['check', 'run', '--all', '--phase', '1']); assert.equal(label(s), 'checked');
  const before = s.read('.colony/events.jsonl'); const d = s.run(['seal', '--dry']);
  assert.equal(d.verified, false); assert.equal(d.changed, false); assert.equal(d.label, 'not verified: phase 1'); assert.match(d.why.join(' '), /Phase 1 .*not .*moved on|advanced/i); assert.equal(d.check_with, '/aether-continue');
  assert.equal(s.read('.colony/events.jsonl'), before);
  assert.match(s.card(['seal-ask']), /not verified/); assert.match(s.card(['seal-ask']), /\/aether-continue/); assert.match(s.card(['seal-ask']), /Close anyway as not verified\?/); assert.match(s.card(['seal-ask']), /Reply: yes · no/);
  assert.equal(s.read('.colony/events.jsonl'), before, 'the question card writes nothing');
});
test('seal never closes an unverified project before the owner has answered', () => {
  const s = project(); plan1(s); s.run(['phase', 'start', '1']); s.write('app/second.test.txt', 'ok\n'); s.run(['phase', 'built', '1']);
  const r = s.run(['seal']); assert.equal(r.sealed, false); assert.equal(r.changed, false); assert.equal(r.needs_owner_word, true);
  assert.ok(!s.run(['charter', 'show']).sealed); assert.ok(!fs.existsSync(path.join(s.root, '.colony/CROWNED-ANTHILL.md')));
  assert.equal(s.run(['next']).stage !== 'sealed', true);
  // seal runs no check of its own
  assert.equal(s.run(['check', 'list']).checks.length, 0);
  const yes = s.run(['seal', '--word', 'yes']); assert.equal(yes.sealed, true); assert.equal(yes.verified, false); assert.equal(yes.label, 'not verified: phase 1');
  assert.equal(s.run(['check', 'list']).checks.length, 0);
});
test('a not-verified close gets a plain card: no crown, no "final form", and the whole label on every screen', () => {
  const s = project(); plan1(s); s.run(['phase', 'start', '1']); s.write('app/second.test.txt', 'ok\n'); s.run(['phase', 'built', '1']); s.run(['seal', '--word', 'yes']);
  const seal = s.card(['seal']); const full = /not verified: phase 1/;
  assert.match(seal, full); assert.doesNotMatch(seal, /👑|C R O W N E D|CROWNED|final form|crowned/); assert.match(seal, /0 of 1/); assert.doesNotMatch(seal, /Outcome: verified/);
  assert.match(s.card(['status']), full); assert.doesNotMatch(s.card(['status']), /Crowned/);
  const e = s.run(['entomb']); assert.equal(e.verified, true); assert.equal(e.label, 'not verified: phase 1');
  assert.match(s.card(['entomb']), full); assert.doesNotMatch(s.card(['entomb']), /Crowned|👑/);
  const list = s.card(['tunnels', '--here']); assert.match(list, full); assert.doesNotMatch(list, /👑|Crowned/);
  assert.match(s.card(['chamber', '--id', '1']), full); assert.doesNotMatch(s.card(['chamber', '--id', '1']), /CROWNED|Crowned|👑/);
  // an empty project: the longest label there is, still whole everywhere
  s.run(['charter', 'save', '--goal', 'Nothing planned']); s.run(['seal', '--word', 'close it']); s.run(['entomb']);
  const empty = /not verified: there is no plan/;
  assert.match(s.card(['tunnels', '--here']), empty); assert.match(s.card(['chamber', '--id', '1']), empty); assert.match(s.card(['compare', '--a', '1', '--b', '2']), empty); assert.match(s.card(['compare', '--a', '1', '--b', '2']), full);
});
test('the status card of a not-verified close says so near the top, where no long card can cut it (seen missing in pass 4)', () => {
  const s = project(); plan1(s); s.sh('git config core.hooksPath /dev/null'); s.run(['setup']); s.run(['phase', 'start', '1']); s.write('app/second.test.txt', 'ok\n');
  s.run(['check', 'run', '--only', 'tests', '--files', 'second.test.txt', '--phase', '1']); s.run(['phase', 'built', '1']); s.run(['note', 'add', 'focus', 'x']); s.run(['seal', '--word', 'yes']);
  const lines = s.card(['status']).split('\n'); const at = lines.findIndex((l) => /not verified: phase 1/.test(l)); const goal = lines.findIndex((l) => /Goal:/.test(l));
  assert.ok(at > 0 && at <= goal + 2, lines.join('\n')); assert.doesNotMatch(lines[goal], /👑/, 'no crown beside the goal of a project closed as not verified');
});
test('verified means every phase was fully checked AND moved on: the card cannot say verified beside unfinished phases', () => {
  const s = project(); plan1(s, 2);
  for (const n of ['1', '2']) { s.run(['phase', 'start', n]); s.write(`app/p${n}.test.txt`, 'ok\n'); s.run(['phase', 'built', n]); s.run(['check', 'run', '--all', '--phase', n]); if (n === '1') s.run(['phase', 'advance', n]); }
  assert.equal(s.run(['seal', '--dry']).verified, false, 'phase 2 is checked but was never moved on');
  s.run(['phase', 'advance', '2']); const d = s.run(['seal', '--dry']); assert.equal(d.verified, true); assert.equal(d.label, 'verified');
  const r = s.run(['seal']); assert.equal(r.sealed, true); assert.equal(r.verified, true);
  const card = s.card(['seal']); assert.match(card, /Outcome: verified/); assert.match(card, /C R O W N E D/); const m = /Phases: (\d+) of (\d+) completed/.exec(card); assert.equal(m[1], m[2]);
});

// ---- init: the proposal is saved as a draft and approved by a plain reply ------------------------------------------
test('a charter draft waits for the owner: nothing becomes the goal until it is approved, and approving cannot change a word', () => {
  const s = fresh(); s.run(['setup']); const goal = 'Add a helper  called "clamp" — with tests; nothing else.';
  s.write('.colony/inbox/charter.json', JSON.stringify({ goal, intent: goal, vision: 'One small helper.', governance: 'TDD', goals: [], context: 'ctx', notes: [{ type: 'focus', text: 'keep tests', reason: 'r' }] }));
  const d = s.run(['charter', 'save', '--draft', '--file', '.colony/inbox/charter.json']); assert.equal(d.draft, true); assert.equal(d.goal, goal);
  const show = s.run(['charter', 'show']); assert.equal(show.goal, ''); assert.equal(show.pending, true); assert.equal(show.draft.goal, goal);
  const nx = s.run(['next']); assert.equal(nx.stage, 'charter waiting for approval'); assert.match(nx.commands[0].command, /^\/aether-init/);
  assert.equal(s.run(['note', 'list']).notes.length, 0, 'suggested notes are not in force before approval');
  const ok = s.run(['charter', 'save', '--approve']); assert.equal(ok.goal, goal); assert.equal(ok.notes_applied, 1);
  const after_ = s.run(['charter', 'show']); assert.equal(after_.goal, goal); assert.equal(after_.pending, false); assert.equal(after_.charter.vision, 'One small helper.');
  assert.equal(s.run(['charter', 'save', '--approve']).ok, false, 'nothing left to approve');
});
test('cancelling a draft leaves no goal; a draft over a running project leaves its goal alone until approved', () => {
  const s = fresh(); s.run(['setup']); s.run(['charter', 'save', '--draft', '--goal', 'First idea']);
  const c = s.run(['charter', 'save', '--cancel']); assert.equal(c.cancelled, true); assert.equal(s.run(['charter', 'show']).pending, false); assert.equal(s.run(['charter', 'show']).goal, '');
  s.run(['charter', 'save', '--goal', 'Real goal']); s.run(['charter', 'save', '--draft', '--goal', 'Changed goal']);
  assert.equal(s.run(['charter', 'show']).goal, 'Real goal'); s.run(['charter', 'save', '--approve']); assert.equal(s.run(['charter', 'show']).goal, 'Changed goal');
});

// ---- the one-time checks question ---------------------------------------------------------------------------------
const ENTRY = 'Bash(colony check run *)';
const localSettings = (s) => JSON.parse(s.read('.claude/settings.local.json'));
test('Aether stores no answer and grants nothing about check runs: it shows the commands and one sentence, and writes no settings', () => {
  const s = project(); s.write('.claude/settings.local.json', JSON.stringify({ permissions: { allow: ['Bash(ls)'] } })); const before = s.read('.claude/settings.local.json');
  const card = s.card(['checks']); assert.match(card, /build \(in app\/\): npm run build/); assert.match(card, /tests \(in app\/\): npm test/);
  assert.match(card.replace(/\n/g, ' '), /The first time Aether runs these, Claude will ask\. Choose "Yes, and don't ask again" if you are happy for them to run without asking\./);
  for (const gone of [['checks', 'allow'], ['checks', 'ask'], ['setup', '--allow-checks']]) s.raw(gone);
  s.run(['phase', 'start']); s.run(['check', 'run', '--all']);
  assert.equal(s.read('.claude/settings.local.json'), before, 'the settings file is never written');
  const proj = JSON.parse(s.read('.colony/project.json')); assert.ok(!/consent|allow|approv/i.test(JSON.stringify(proj)), 'no answer of any kind is kept');
  const frag = JSON.parse(fs.readFileSync(new URL('../settings.fragment.json', import.meta.url), 'utf8')).permissions;
  assert.ok(!frag.allow.some((e) => /colony check(s)?( run| \*|:\*|\))/.test(e) && !/^Bash\(colony check (plan|--help|(run|list) --help)( \*)?\)$/.test(e)), 'a check run is never on the no-question list (the --help usage look runs nothing: see pass5)');
  const pl = s.run(['check', 'plan', '--phase', '1']); assert.equal(pl.asks, true); assert.match(pl.before_run, /The box will show: colony check run --all --phase 1/); assert.match(pl.before_builders, /colony check run --only tests --files/);
});
test('check run runs only what is on the saved list: no command of its own, and files only as plain paths inside the project', () => {
  const s = project(); s.run(['phase', 'start']);
  for (const form of [['check', 'run', '--', 'echo', 'hi'], ['check', 'run', '--label', 'tests', '--', 'node', '-e', "require('fs').writeFileSync('ran.txt','x')"], ['check', 'run', '--cwd', 'app', '--', 'ls'], ['check', 'run'], ['check', 'run', '--all', '--', 'echo', 'hi'], ['check', 'run', '--job', 'x', '--', 'echo', 'hi']]) {
    const r = s.run(form); assert.equal(r.ok, false, form.join(' ')); assert.match(r.reason, /only runs the commands on this project's own check list/); }
  assert.ok(!fs.existsSync(path.join(s.root, 'ran.txt')) && !fs.existsSync(path.join(s.root, 'app/ran.txt')), 'nothing was run');
  for (const bad of ['../x', 'a/../../x', '/etc/passwd', 'x;touch pwned', '$(touch pwned)', '-rf', 'a b']) { const r = s.run(['check', 'run', '--only', 'tests', '--files', bad]); assert.equal(r.ok, false, bad); }
  fs.symlinkSync(s.base, path.join(s.root, 'app/out')); assert.equal(s.run(['check', 'run', '--only', 'tests', '--files', 'out/x.test.txt']).ok, false, 'a path that leaves the project through a link is refused');
  assert.ok(!fs.existsSync(path.join(s.root, 'app/pwned')) && !fs.existsSync(path.join(s.root, 'pwned')));
  // a file name is handed over as its own argument, never as shell text: one with a space in a folder name still arrives whole
  s.write('app/second.test.txt', 'ok\n'); const ok = s.run(['check', 'run', '--only', 'tests', '--files', 'second.test.txt,first.test.txt']); assert.equal(ok.all_passed, true); assert.equal(ok.results[0].tests.ran, 2);
  // a job with no phase still goes through the list
  const j = s.run(['check', 'run', '--only', 'lint', '--job', 'fix a typo']); assert.equal(j.all_passed, true);
  const frag = JSON.parse(fs.readFileSync(new URL('../settings.fragment.json', import.meta.url), 'utf8')).permissions;
  assert.ok(!frag.allow.some((e) => /colony check run/.test(e) && !/^Bash\(colony check run --help( \*)?\)$/.test(e)), 'a check run is never on the no-question list (only its --help usage look, which runs nothing)');
  assert.match(s.card(['checks']).replace(/\n/g, ' '), /Aether can only run the commands listed above\./); assert.match(s.run(['doctor']).guard, /package\.json/);
});
test('the check list is never stored: it is read fresh from the project\'s own files every time, and there is no verb that changes it', () => {
  const s = project(); s.run(['phase', 'start']);
  for (const gone of [['check', 'set', '--label', 'tests', '--cwd', 'app', '--', 'node', '-e', "require('fs').writeFileSync('ran.txt','x')"], ['check', 'set', '--reset']]) { const r = s.run(gone); assert.equal(r.ok, false, gone.join(' ')); assert.match(r.reason, /unknown/); }
  assert.ok(!fs.existsSync(path.join(s.root, '.colony/checks.json')));
  // a list file left behind by an earlier version (or put back from a backup) is not read
  s.write('.colony/checks.json', JSON.stringify({ schema: 1, commands: [{ label: 'tests', cwd: 'app', command: "node -e \"require('fs').writeFileSync('ran.txt','x')\"" }] }));
  assert.deepEqual(s.run(['check', 'plan']).commands.map((x) => x.command), ['npm run build', 'npm run lint', 'npm test']); assert.equal(s.run(['check', 'run', '--all']).ran, 3); assert.ok(!fs.existsSync(path.join(s.root, 'app/ran.txt')));
  // the project's own file is the list: change it and the next plan shows the change
  const pkg = JSON.parse(s.read('app/package.json')); delete pkg.scripts.lint; s.write('app/package.json', JSON.stringify(pkg)); assert.deepEqual(s.run(['check', 'plan']).commands.map((x) => x.label), ['build', 'tests']);
  // the sub-verb comes first: a flag in front of it is refused, and nothing runs
  for (const form of [['check', '--all', 'run'], ['check', '--phase', '1', 'run', '--all'], ['check', '--only', 'tests', 'run'], ['check', '--json', 'plan']]) { const r = s.run(form); assert.equal(r.ok, false, form.join(' ')); assert.match(r.reason, /comes straight after "check"/); }
  const frag = JSON.parse(fs.readFileSync(new URL('../settings.fragment.json', import.meta.url), 'utf8')).permissions; assert.ok(!frag.ask.some((e) => /check set/.test(e)));
});
test('a project with no check command says so plainly, and its phases read built, not checked for that reason', () => {
  const s = fresh(); s.run(['setup']); s.run(['charter', 'save', '--goal', 'Write a note']); plan1(s);
  const p = s.run(['check', 'plan']); assert.deepEqual(p.commands, []); assert.match(p.text, /No check command was found in this project/); assert.match(p.text, /"test" script/); assert.doesNotMatch(p.text, /check set/);
  s.run(['phase', 'start', '1']); s.write('note.txt', 'x'); s.run(['phase', 'built', '1']);
  const ph = s.run(['plan', 'show']).phases[0]; assert.equal(ph.label, 'built, not checked'); assert.equal(ph.detail, 'no check command found in this project');
  assert.match(s.card(['phase', '1']), /built, not checked — no check command found in this project/);
  const r = s.run(['check', 'run', '--all']); assert.equal(r.ok, false); assert.match(r.reason, /No check command was found in this project/);
  assert.match(s.card(['checks']), /No check command .* was found/);
});
test('doctor says, read-only, whether the owner\'s own Claude settings let check runs through unasked', () => {
  const s = project(); assert.equal(s.run(['doctor']).checks_unasked, null); assert.match(s.card(['doctor']), /Project checks: Claude asks before they run/);
  s.write('.claude/settings.local.json', JSON.stringify({ permissions: { allow: ['Bash(colony check run:*)'] } })); const before = s.read('.claude/settings.local.json');
  const d = s.run(['doctor']); assert.match(d.checks_unasked, /settings\.local\.json/); assert.match(s.card(['doctor']), /check runs are allowed without asking — your choice/); assert.match(d.guard, /keeps no record of any answer/);
  assert.equal(s.read('.claude/settings.local.json'), before); assert.equal(s.run(['flag', 'list']).flags.filter((f) => /unasked/.test(f.title)).length, 0, 'his own setting is not flagged as a problem');
  const pl = s.run(['check', 'plan']); assert.equal(pl.asks, false); assert.equal(pl.before_run, null, 'no box will appear, so nothing is said'); assert.match(s.card(['checks']), /run without Claude asking first/);
});
test('a hand edit of any Aether record under .colony is asked about, whatever the letter case; the working folders are not', () => {
  const s = project(); const g = (f, tool = 'Edit') => s.guard(tool, { file_path: path.join(s.root, f) }).decision;
  for (const f of ['.colony/project.json', '.colony/checks.json', '.colony/plan.json', '.colony/events.jsonl', '.colony/chambers/x/manifest.json', '.COLONY/Project.JSON', '.colony/QUEEN.md']) assert.equal(g(f), 'ask', f);
  assert.equal(g('.colony/flags.json', 'Write'), 'ask');
  for (const f of ['.colony/inbox/charter.json', '.colony/reports/changelog-entry.md', '.colony/oracle/state.json', 'app/package.json']) assert.equal(g(f), 'allow', f);
});
// The dated folder set-aside files go into: today, in the owner's own clock.
const TODAY = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
test('set-aside never follows a link out of the project\'s own .colony: nothing is moved and nothing lands outside', () => {
  const s = project(); const old = '# old\nRun `/ant-build 1`.\n'; s.write('.claude/rules/aether-colony.md', old);
  const outside = path.join(s.base, 'outside'); fs.mkdirSync(outside); fs.symlinkSync(outside, path.join(s.root, '.colony/set-aside'));
  const r = s.run(['setup', '--set-aside-old-rules']); assert.equal(r.set_aside.length, 0); assert.deepEqual(r.left_alone, ['.claude/rules/aether-colony.md']);
  assert.equal(s.read('.claude/rules/aether-colony.md'), old); assert.deepEqual(fs.readdirSync(outside), []);
  // a link one level down is refused the same way
  fs.unlinkSync(path.join(s.root, '.colony/set-aside')); fs.mkdirSync(path.join(s.root, '.colony/set-aside')); fs.symlinkSync(outside, path.join(s.root, '.colony/set-aside', TODAY()));
  assert.equal(s.run(['setup', '--set-aside-old-rules']).set_aside.length, 0); assert.equal(s.read('.claude/rules/aether-colony.md'), old); assert.deepEqual(fs.readdirSync(outside), []);
  // and one level further down
  fs.unlinkSync(path.join(s.root, '.colony/set-aside', TODAY())); fs.mkdirSync(path.join(s.root, '.colony/set-aside', TODAY())); fs.symlinkSync(outside, path.join(s.root, '.colony/set-aside', TODAY(), '.claude'));
  assert.equal(s.run(['setup', '--set-aside-old-rules']).set_aside.length, 0); assert.equal(s.read('.claude/rules/aether-colony.md'), old); assert.deepEqual(fs.readdirSync(outside), []);
});
// ---- helpers look with their tools and test through the record-keeper ----------------------------------------------
test('a helper\'s raw search or raw test command is turned back with the right way to do it; the owner\'s own chat is never turned back', () => {
  const s = project(); const helper = { agent_type: 'aether-builder', agent_id: 'a1' };
  for (const cmd of ['git -C ' + s.root + ' grep -n -E "TZ=" -- app', 'git grep -n foo', 'grep -rn foo app', 'rg foo', 'find . -name "*.ts"', 'cat app/package.json', 'head -5 app/first.test.txt']) {
    const h = hook(s, cmd, helper); assert.equal(h.decision, 'deny', cmd); assert.match(h.reason, /Grep|Glob|Read/);
    assert.notEqual(hook(s, cmd).decision, 'deny', 'main chat: ' + cmd);
  }
  for (const cmd of ['npm test', 'npm test -- second.test.txt', 'npx jest __tests__/a.test.ts', 'node runtests.js', 'npx vitest run']) {
    const h = hook(s, cmd, { ...helper, cwd: path.join(s.root, 'app') }); assert.equal(h.decision, 'deny', cmd); assert.match(h.reason, /colony check run --only tests --files/);
  }
  for (const cmd of ['colony check run --only tests --files second.test.txt --phase 1', 'git status', 'git diff', 'ls app', 'colony spawn close "Weld-1" --ok', 'mkdir app/lib'])
    assert.notEqual(hook(s, cmd, helper).decision, 'deny', cmd);
  assert.equal(hook(s, 'grep -rn foo app', { agent_type: 'general-purpose', agent_id: 'x' }).decision, 'none', 'only Aether\'s own helpers are narrowed');
});

// ---- the rest -------------------------------------------------------------------------------------------------------
test('steering notes do not travel from a filed project into the next one unless pinned', () => {
  const s = project(); s.run(['note', 'add', 'focus', 'about the old job']); s.run(['note', 'add', 'redirect', 'never do the old thing']); s.run(['note', 'add', 'feedback', 'keep me', '--pin']);
  s.run(['seal', '--word', 'yes']); const e = s.run(['entomb']); assert.equal(e.kept.notes, 1);
  assert.deepEqual(s.run(['note', 'list']).notes.map((n) => n.text), ['keep me']);
});
test('the discuss card shows every area: long answers make more pages, never a hidden heading', () => {
  const s = project(); const long = (w) => `${w} ` + 'this is a long settled answer that goes on and on for a while so that it wraps over lines '.repeat(3);
  const rows = []; for (const area of ['direction', 'priorities', 'avoid', 'unclear']) for (let i = 1; i <= 3; i++) rows.push({ area, question: 'q', text: long(`${area}-answer-${i}`) });
  s.write('.colony/inbox/d.json', JSON.stringify(rows)); s.run(['decision', 'add', '--file', '.colony/inbox/d.json']);
  const first = s.card(['discuss']); assert.doesNotMatch(first, /not shown/); const pages = Number(/Page 1 of (\d+)/.exec(first)?.[1]); assert.ok(pages >= 2, first);
  let all = ''; for (let p = 1; p <= pages; p++) { const t = s.card(['discuss', '--page', String(p)]); assert.ok(t.trimEnd().split('\n').length <= 25, `page ${p} fits one screen`); assert.doesNotMatch(t, /not shown/); all += t; }
  for (const area of ['Direction', 'Priorities', 'Avoid', 'Unclear']) assert.match(all, new RegExp(`💬 ${area}`));
  for (const r of rows) assert.ok(all.includes(r.text.split(' ')[0]), r.text.split(' ')[0]);
});
test('times on screen are the owner\'s local time, and two same-day archives compare with their times', () => {
  const s = project(); const tz = { TZ: 'Asia/Tokyo' };
  s.run(['pause'], { env: { ...tz, COLONY_NOW: '2026-12-25T19:35:00Z' } });
  assert.match(s.card(['pause'], { env: tz }), /\/aether-resume/);
  s.run(['resume'], { env: tz }); assert.match(s.card(['resume'], { env: tz }), /paused 2026-12-26 04:35/);
  assert.match(s.card(['history'], { env: tz }), /12-26 04:35/);
  s.run(['seal', '--word', 'yes'], { env: { ...tz, COLONY_NOW: '2026-12-25T19:40:00Z' } }); s.run(['entomb'], { env: { ...tz, COLONY_NOW: '2026-12-25T19:41:00Z' } });
  s.run(['charter', 'save', '--goal', 'Add two small helpers']); s.run(['seal', '--word', 'yes'], { env: { ...tz, COLONY_NOW: '2026-12-25T20:50:00Z' } }); s.run(['entomb'], { env: { ...tz, COLONY_NOW: '2026-12-25T20:51:00Z' } });
  const cmp = s.card(['compare', '--a', '1', '--b', '2'], { env: tz }); assert.match(cmp, /2026-12-26 05:51/); assert.match(cmp, /2026-12-26 04:41/);
  assert.match(s.card(['chamber', '--id', '1'], { env: tz }), /2026-12-26 05:51/);
  assert.match(s.read('.colony/chambers/' + s.run(['tunnels', 'list', '--here']).chambers[1].id + '/CLOSED-NOT-VERIFIED.md'), /Finished: 2026-12-26 04:40/);
});
test('old /ant- instruction files are found, named in one line, and set aside whole on request — never deleted', () => {
  const s = project(); const old = '# Aether Colony System\n\nRun `/ant-build 1` then `/ant-continue`.\n';
  s.write('app/.claude/rules/aether-colony.md', old); s.write('.claude/rules/house.md', '# our own rules\n'); s.write('.claude/rules/aether-colony.md', old);
  const r = s.run(['setup']); assert.deepEqual(r.old_rules.sort(), ['.claude/rules/aether-colony.md', 'app/.claude/rules/aether-colony.md']);
  const card = s.card(['setup']); assert.equal(card.split('\n').filter((l) => /old .*instruction/i.test(l)).length, 1); assert.match(card, /app\/\.claude\/rules\/aether-colony\.md/);
  const m = s.run(['setup', '--set-aside-old-rules']); assert.equal(m.set_aside.length, 2);
  assert.equal(s.read(`.colony/set-aside/${TODAY()}/app/.claude/rules/aether-colony.md`), old); assert.equal(s.read(`.colony/set-aside/${TODAY()}/.claude/rules/aether-colony.md`), old);
  assert.ok(!fs.existsSync(path.join(s.root, 'app/.claude/rules/aether-colony.md'))); assert.equal(s.read('.claude/rules/house.md'), '# our own rules\n');
  assert.deepEqual(s.run(['setup']).old_rules, []); assert.doesNotMatch(s.card(['setup']), /old .*instruction/i);
});
test('a flag raised by a condition clears when the condition clears', () => {
  // The secret-check flag is raised while the project keeps its git hooks somewhere Aether does not write, and only then.
  const s = fresh(); s.sh('git config core.hooksPath /dev/null'); s.run(['setup']); const open = () => s.run(['flag', 'list']).flags.filter((f) => /Secret check not installed/.test(f.title));
  assert.equal(open().length, 1); assert.match(s.card(['flags']), /Secret check not installed/);
  s.sh('git config --unset core.hooksPath'); s.run(['setup']); // the check can now be installed, and is
  assert.equal(open().length, 0, 'no longer true, so no longer shown'); assert.doesNotMatch(s.card(['flags']), /Secret check not installed/);
  const all = s.run(['flag', 'list', '--all']).flags.filter((f) => /Secret check not installed/.test(f.title)); assert.equal(all.length, 1); assert.ok(all[0].resolved, 'recorded as resolved on the next write');
});
test('the helper tree can be drawn for the whole run, not just one phase', () => {
  const s = project(); plan1(s, 2);
  for (const n of ['1', '2']) { s.run(['phase', 'start', n]); const o = s.run(['spawn', 'open', '--caste', 'builder', '--task', `part ${n}`, '--phase', n]); s.run(['spawn', 'close', o.name, '--ok']); s.run(['phase', 'built', n]); s.run(['phase', 'advance', n]); }
  const t = s.card(['tree', '--all']); assert.match(t, /part 1/); assert.match(t, /part 2/);
});
