// Installer, status and archive behaviour, pinned as tests. Every project, check and archive here is made by
// the program's own verbs on a real git project; the one hand-made thing (an old archive's wrong label) is written in
// exactly the shape the earlier program left behind, and says so where it is made.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { sandbox, here, BIN } from './helper.mjs';

const made = []; const fresh = (o) => { const s = sandbox(o); made.push(s); return s; }; after(() => made.forEach((s) => s.cleanup()));
const T = path.join(here, '..'); const doc = (rel) => fs.readFileSync(path.join(T, rel), 'utf8');
function project(goal = 'Add two small helpers') {
  const s = fresh();
  s.write('app/package.json', JSON.stringify({ scripts: { build: 'node -e "0"', lint: 'node -e "0"', test: 'node runtests.js' } }));
  s.write('app/runtests.js', "const fs=require('fs');const files=process.argv.slice(2).length?process.argv.slice(2):fs.readdirSync('.').filter(f=>f.endsWith('.test.txt'));let fail=0;for(const f of files){if(fs.readFileSync(f,'utf8').includes('FAIL'))fail++;}console.log('# tests '+files.length);console.log('# pass '+(files.length-fail));console.log('# fail '+fail);process.exit(fail?1:0);\n");
  s.write('app/first.test.txt', 'ok\n'); s.sh('git add . && git commit -qm app'); s.run(['setup']); s.run(['charter', 'save', '--goal', goal]);
  return s;
}
const plan = (s, n = 1) => s.run(['plan', 'save', '--file', '-', '--round', '2', '--confidence', '95', '--target', '90', '--accept'], { input: JSON.stringify({ phases: Array.from({ length: n }, (_, i) => ({ name: `Part ${i + 1}`, tasks: [`make part ${i + 1}`] })) }) });
const OWNER_YES = JSON.stringify({ permissions: { allow: ['Bash(colony check *)'] } }); // what Claude Code itself writes on "Yes, and don't ask again"
// One phase built, checked by the whole list and moved on: verified work.
const verifiedProject = (goal) => { const s = project(goal); plan(s); s.run(['phase', 'start', '1']); s.write('app/second.test.txt', 'ok\n'); s.run(['phase', 'built', '1']); assert.equal(s.run(['check', 'run', '--all', '--phase', '1']).status, 'checked'); s.run(['phase', 'advance', '1']); return s; };

// ---- 2. the notice comes before the first box ---------------------------------------------------------------------
test('autopilot\'s opening card and the check-notice card name the exact check commands and say Claude will ask the first time', () => {
  const s = project(); plan(s);
  const cmds = s.run(['check', 'plan']).commands.map((x) => x.command); assert.equal(cmds.length, 3);
  for (const text of [s.card(['autopilot']), s.card(['check-notice'])]) {
    for (const c of cmds) assert.ok(text.includes(`"${c}"`), `the notice names ${c}`);
    assert.match(text.replace(/\n\s+/g, ' '), /Claude will ask the first time/); assert.match(text.replace(/\n\s+/g, ' '), /Yes, and don't ask again/);
  }
  assert.doesNotMatch(s.card(['autopilot', '--preview']), /Claude will ask/, 'a preview runs nothing, so it announces nothing');
  assert.ok(s.card(['autopilot']).split('\n').length <= 25);
});
test('no notice when no box will appear: the owner\'s own answer is already saved, or the project has no check command', () => {
  const s = project(); plan(s); s.write('.claude/settings.local.json', OWNER_YES);
  assert.equal(s.card(['check-notice']), ''); assert.doesNotMatch(s.card(['autopilot']), /Claude will ask|🧪/); assert.match(s.card(['autopilot']), /A U T O P I L O T/);
  const bare = fresh(); bare.run(['setup']); bare.run(['charter', 'save', '--goal', 'x']); assert.equal(bare.card(['check-notice']), '');
  assert.equal(JSON.parse(bare.raw(['card', 'check-notice', '--json']).stdout).ok, true, 'the card exists even when it has nothing to say');
});
test('the instructions print the notice BEFORE the first check run, in autopilot and in /aether-continue', () => {
  const loop = doc('playbooks/run-loop.md'); const card = loop.indexOf('colony card autopilot --phases'); assert.ok(card > 0);
  assert.ok(card < loop.indexOf('### Step 2: Build the phase') && card < loop.indexOf('### Step 3: Check and advance'), 'the card is printed in Step 0, before any build or check stage');
  assert.match(loop, /before the first helper is sent and before any `colony check run`/);
  const cont = doc('playbooks/continue-check.md'); const n = cont.indexOf('colony card check-notice'); const runAt = cont.indexOf('colony check run --all --phase {phase_id}\n```');
  assert.ok(n > 0 && runAt > 0 && n < runAt, 'check-notice comes before the run in continue-check');
  const prep = doc('playbooks/build-prep.md'); assert.ok(prep.includes('colony card check-notice'), 'and before builders are sent');
  assert.match(doc('commands/aether-continue.md'), /colony card check-notice/); assert.match(doc('commands/aether-run.md'), /colony card autopilot/);
});

test('the program itself puts the notice on the owner\'s screen the moment he sends /aether-run, /aether-continue or /aether-build (seen missing in the first pass-5 chat, where Claude drew the card and never printed it)', () => {
  const s = project(); plan(s); const cmds = s.run(['check', 'plan']).commands.map((x) => x.command);
  const hook = (prompt, t = s) => { const r = t.raw(['notice'], { input: JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt, cwd: t.root }) }); assert.equal(r.status, 0); return r.stdout.trim() ? JSON.parse(r.stdout) : null; };
  const before = s.read('.colony/events.jsonl');
  for (const typed of ['/aether-run', '/aether-run --phases 2', '/aether-continue', '/aether-build 1']) {
    const o = hook(typed); assert.ok(o, typed); for (const c of cmds) assert.ok(o.systemMessage.includes(`"${c}"`), `${typed}: names ${c}`);
    assert.match(o.systemMessage, /^🧪 /); assert.match(o.systemMessage, /Claude will ask the first time/); assert.match(o.systemMessage, /Yes, and don't ask again/); assert.equal(o.hookSpecificOutput.hookEventName, 'UserPromptSubmit'); assert.match(o.hookSpecificOutput.additionalContext, /Do not print that sentence again/);
  }
  for (const typed of ['/aether-status', '/aether-run --preview', '/aether-seal', 'please run the build', '/aether-runner', '']) assert.equal(hook(typed), null, `nothing for "${typed}"`);
  assert.equal(s.raw(['notice'], { input: 'not json' }).stdout, '', 'a call that is not a hook says nothing');
  assert.equal(s.read('.colony/events.jsonl'), before, 'it writes nothing');
  s.write('.claude/settings.local.json', OWNER_YES); assert.equal(hook('/aether-run'), null, 'no box will appear, so nothing is said');
  const done = verifiedProject('All finished'); assert.equal(hook('/aether-run', done), null, 'nothing is left to build or check');
  const noPlan = project(); assert.equal(hook('/aether-run', noPlan), null, 'no plan, so no check will run');
  // and the installed settings call it on every message he sends
  const frag = JSON.parse(doc('settings.fragment.json')); assert.equal(frag.hooks.UserPromptSubmit[0].hooks[0].command, '{{COLONY}} notice');
});

// ---- 3. a usage look runs nothing and raises no box ------------------------------------------------------------------
test('colony <verb> --help prints a short usage and runs nothing, whatever else is on the line', () => {
  const s = project(); plan(s); s.run(['phase', 'start', '1']); const before = s.read('.colony/events.jsonl');
  for (const args of [['check', '--help'], ['check', 'run', '--help'], ['check', 'run', '--all', '--phase', '1', '--help'], ['check', 'run', '--help', '--all'], ['check', '-h'], ['check', 'run', '--only', 'tests', '--', '--help']]) {
    const r = s.raw(args); assert.equal(r.status, 0, args.join(' ')); assert.match(r.stdout, /colony check run --all/); assert.match(r.stdout, /Nothing was run/); assert.match(r.stdout, /no faster or other way/);
    assert.ok(r.stdout.split('\n').length <= 10, 'short');
  }
  assert.equal(s.read('.colony/events.jsonl'), before, 'nothing was recorded'); assert.equal(s.run(['check', 'list']).checks.length, 0, 'no check ran');
  const other = s.raw(['seal', '--help']); assert.equal(other.status, 0); assert.match(other.stdout, /Nothing was run/); assert.ok(!s.run(['charter', 'show']).sealed);
  assert.equal(s.read('.colony/events.jsonl'), before);
  // and a real run still works and still records
  assert.equal(s.run(['check', 'run', '--only', 'lint', '--phase', '1']).ran, 1);
});
test('the usage look is on the no-question list, and that list still lets no check run through unasked', () => {
  const allow = JSON.parse(doc('settings.fragment.json')).permissions.allow;
  for (const e of ['Bash(colony check --help)', 'Bash(colony check run --help)', 'Bash(colony check --help *)']) assert.ok(allow.includes(e), e);
  const s = project(); s.write('.claude/settings.json', JSON.stringify({ permissions: { allow } })); assert.equal(s.run(['setup', '--settings-check']).blanket_allow, null);
  assert.match(s.card(['check-notice']), /Claude will ask the first time/, 'so the notice is still shown');
  for (const e of ['Bash(colony check run *)', 'Bash(colony check run --all)', 'Bash(colony check *)', 'Bash(colony check run --all --help-me)']) { s.write('.claude/settings.json', JSON.stringify({ permissions: { allow: [e] } })); assert.ok(s.run(['setup', '--settings-check']).blanket_allow, `${e} is still seen as letting runs through`); }
});
test('the instructions say the verbs are written out and never to probe', () => {
  for (const f of ['playbooks/run-loop.md', 'playbooks/continue-check.md']) assert.match(doc(f), /Never run `colony … --help`/, f);
  const s = project(); assert.match(s.card(['welcome']), /Never run `colony … --help`/);
  for (const dir of ['commands', 'playbooks']) for (const f of fs.readdirSync(path.join(T, dir))) assert.doesNotMatch(doc(`${dir}/${f}`).replace(/Never run `colony … --help`/g, ''), /colony [a-z ]*--help/, `${dir}/${f} never tells Claude to ask for help text`);
});

// ---- 4. an old archive with a wrong label ------------------------------------------------------------------------------
// The earlier program filed a project as "verified / Crowned Anthill" although its one phase was built and never checked
// or moved on (an archive: phases_done 0 of 1, label "verified"). The plan inside the
// archive is made here by today's verbs; only the three manifest fields are set to what that program wrote.
function wrongLabelArchive() {
  const s = project('Old project with a wrong label'); plan(s); s.run(['phase', 'start', '1']); s.write('app/second.test.txt', 'ok\n'); s.run(['phase', 'built', '1']); s.run(['seal', '--word', 'yes']);
  const e = s.run(['entomb']); const file = path.join(s.root, e.path, 'manifest.json'); const m = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(m.phases_done, 0); assert.equal(m.phases_total, 1);
  Object.assign(m, { label: 'verified', verified: true, milestone: 'Crowned Anthill' }); fs.writeFileSync(file, JSON.stringify(m, null, 2) + '\n');
  return { s, file, bytes: fs.readFileSync(file) };
}
test('an old archive labelled verified whose own records show an unchecked phase is shown as not verified, on every screen, and is never rewritten', () => {
  const { s, file, bytes } = wrongLabelArchive(); const full = /not verified: phase 1/;
  const list = s.card(['tunnels', '--here']); assert.match(list, /0\/1 phases \| not verified: phase 1/); assert.doesNotMatch(list, /👑|Crowned|\| verified/);
  const open = s.card(['chamber', '--id', '1']); assert.match(open, /Outcome: not verified: phase 1/); assert.match(open, /filed labelled "verified"/); assert.doesNotMatch(open, /👑/);
  const j = s.run(['tunnels', 'list', '--here']).chambers[0]; assert.match(j.outcome, full); assert.equal(j.milestone, ''); assert.equal(j.stored_outcome, 'verified'); assert.match(j.summary, full);
  assert.match(s.run(['tunnels', 'open', '1']).chamber.outcome, full);
  // the next project's proposal screen lists it under "earlier projects" with the honest label too
  s.write('.colony/inbox/charter.json', JSON.stringify({ goal: 'Next thing', intent: 'Next thing', vision: 'v', governance: 'g', goals: ['a'], notes: [] })); s.run(['charter', 'save', '--draft', '--file', '.colony/inbox/charter.json']);
  const prop = s.card(['proposal']); assert.match(prop, /Old project with a wrong label — not verified: phase 1 \(0\/1 phases\)/); assert.doesNotMatch(prop, /— verified/);
  s.run(['charter', 'save', '--approve']);
  // a truly verified archive beside it keeps its crown; compare shows both honestly
  plan(s); s.run(['phase', 'start', '1']); s.write('app/third.test.txt', 'ok\n'); s.run(['phase', 'built', '1']); s.run(['check', 'run', '--all', '--phase', '1']); s.run(['phase', 'advance', '1']); assert.equal(s.run(['seal']).verified, true); s.run(['entomb']);
  const both = s.card(['tunnels', '--here']); assert.match(both, /👑/); assert.match(both, /1\/1 phases \| Crowned Anthill \| verified/); assert.match(both, /0\/1 phases \| not verified: phase 1/);
  const cmp = s.card(['compare', '--a', '1', '--b', '2']); assert.match(cmp, /Outcome\s+│ verified\s+│ not verified: phase 1/); assert.match(cmp, /Milestone\s+│ Crowned Anthill\s+│ —/);
  assert.deepEqual(fs.readFileSync(file), bytes, 'the archive on disk is untouched');
});
test('evidence can only take "verified" away: an honest label is shown as filed, and an archive with no readable plan keeps its label', () => {
  const s = verifiedProject('Proper work'); s.run(['seal']); const e = s.run(['entomb']);
  assert.match(s.card(['tunnels', '--here']), /1\/1 phases \| Crowned Anthill \| verified/); assert.equal(s.run(['tunnels', 'list', '--here']).chambers[0].stored_outcome, undefined);
  fs.rmSync(path.join(s.root, e.path, 'plan.json')); assert.match(s.card(['tunnels', '--here']), /\| verified/);
});

// ---- 5. a not-verified close carries no crown wording and no trophy ----------------------------------------------------
test('a not-verified close: no trophy or milestone name on its archive receipt, and no "Crowning" caption in the instructions', () => {
  const s = project(); plan(s); s.run(['phase', 'start', '1']); s.write('app/second.test.txt', 'ok\n'); s.run(['phase', 'built', '1']); s.run(['seal', '--word', 'yes']); s.run(['entomb']);
  const card = s.card(['entomb']); assert.match(card, /Phases: 0 of 1$/m); assert.match(card, /Outcome: not verified: phase 1/); assert.doesNotMatch(card, /🏆|First Mound|Open Chambers|Crowned|👑/);
  assert.doesNotMatch(s.card(['tunnels', '--here']), /🏆|First Mound|Crowned|👑/);
  for (const f of ['commands/aether-seal.md', 'playbooks/seal-ceremony.md', 'commands/aether-entomb.md', 'playbooks/entomb-archive.md']) assert.doesNotMatch(doc(f), /description "[^"]*[Cc]rown/, `${f}: no tool caption speaks of crowning`);
  // verified work still gets its trophy
  const v = verifiedProject('Proper work'); v.run(['seal']); v.run(['entomb']); assert.match(v.card(['entomb']), /🏆 Crowned Anthill/); assert.match(v.card(['entomb']), /👑/);
});

// ---- 6. init: nothing above the proposal -------------------------------------------------------------------------------
test('the init instructions say the proposal screen is the whole message, with nothing above it', () => {
  const t = doc('commands/aether-init.md'); assert.match(t, /nothing above the screen/); assert.match(t, /first characters of that final message are\s+the opening fence/);
  const s = project(); s.write('.colony/inbox/charter.json', JSON.stringify({ goal: 'G', intent: 'G', vision: 'v', governance: 'g', goals: [], notes: [] })); s.run(['charter', 'save', '--draft', '--file', '.colony/inbox/charter.json']);
  assert.match(s.card(['proposal']).split('\n')[1], /A E T H E R   C O L O N Y   I N I T/); assert.match(s.card(['proposal']).trimEnd().split('\n').pop(), /^Reply: approve · edit <what to change> · cancel$/);
});

// ---- 7. the installer and the owner's own answer -------------------------------------------------------------------------
const inst = path.join(T, 'install.mjs');
const install = (s) => { const r = spawnSync('node', [inst, s.root, '--home', s.home], { encoding: 'utf8', env: { ...process.env, HOME: s.env.HOME } }); assert.equal(r.status, 0, r.stderr); return { res: JSON.parse(r.stdout), err: r.stderr }; };
test('the installer does not warn about the answer the checks card invites; doctor reports it neutrally', () => {
  const s = project(); s.write('.claude/settings.local.json', OWNER_YES); const local = s.read('.claude/settings.local.json');
  const { res, err } = install(s); assert.doesNotMatch(err, /Warning|Remove that line/i); assert.equal(err.trim(), '');
  assert.match(res.check_runs, /^check runs are allowed without asking — your choice \(\.claude\/settings\.local\.json: Bash\(colony check \*\)\)$/); assert.equal(res.blanket_allow_warning, undefined);
  assert.equal(s.read('.claude/settings.local.json'), local, 'his answer is left exactly as it is');
  const d = s.run(['doctor']); assert.match(d.checks_unasked, /check runs are allowed without asking — your choice/); assert.doesNotMatch(JSON.stringify(d.checks_unasked), /Remove|WITHOUT|[Ww]arning/);
  assert.match(s.card(['doctor']), /check runs are allowed without asking — your choice/); assert.doesNotMatch(s.card(['doctor']), /WITHOUT|⚠️.*check runs/);
  assert.equal(s.run(['flag', 'list']).flags.filter((f) => /check/i.test(f.title) && !f.resolved).length, 0, 'and nothing is flagged');
  const t = project(); const r2 = install(t); assert.equal(r2.res.check_runs, 'Claude asks before they run'); assert.match(t.card(['doctor']), /Project checks: Claude asks before they run/);
});
test('the installer takes out its own stale "always ask" lines and nobody else\'s', () => {
  const s = project(); const LEGACY = ['Bash(colony checks allow *)', 'Bash(colony checks allow)', 'Bash(colony check set)', 'Bash(colony check set *)'];
  // as the two replaced builds left it (no list of our own lines existed yet), plus two lines of the owner's own
  s.write('.claude/settings.json', JSON.stringify({ permissions: { ask: ['Bash(my-deploy *)', 'Bash(git push)', ...LEGACY, 'Bash(colony my-own-thing *)'] } }));
  let { res } = install(s); let ask = JSON.parse(s.read('.claude/settings.json')).permissions.ask;
  for (const e of LEGACY) assert.ok(!ask.includes(e), `${e} is pruned`); assert.deepEqual([...res.pruned_ask].sort(), [...LEGACY].sort());
  assert.ok(ask.includes('Bash(my-deploy *)') && ask.includes('Bash(colony my-own-thing *)') && ask.includes('Bash(git push)') && ask.includes('Bash(rm -rf *)'), 'his own lines and the shipped ones stay');
  const mark = JSON.parse(s.read('.claude/aether/settings-entries.json')); assert.ok(mark.ask.includes('Bash(rm -rf *)')); assert.ok(!mark.ask.includes('Bash(git push)'), 'a line he already had is not claimed as ours'); assert.ok(!mark.ask.includes('Bash(my-deploy *)'));
  // a later build stops shipping a line: only the one on our list goes
  const set = JSON.parse(s.read('.claude/settings.json')); set.permissions.ask.push('Bash(retired-by-aether *)', 'Bash(his-later-line *)'); s.write('.claude/settings.json', JSON.stringify(set));
  mark.ask.push('Bash(retired-by-aether *)', 'Bash(git push)'); s.write('.claude/aether/settings-entries.json', JSON.stringify(mark));
  ({ res } = install(s)); ask = JSON.parse(s.read('.claude/settings.json')).permissions.ask;
  assert.deepEqual(res.pruned_ask, ['Bash(retired-by-aether *)']); assert.ok(!ask.includes('Bash(retired-by-aether *)')); assert.ok(ask.includes('Bash(his-later-line *)') && ask.includes('Bash(git push)') && ask.includes('Bash(my-deploy *)'));
  ({ res } = install(s)); assert.deepEqual(res.pruned_ask, [], 'installing again prunes nothing more'); assert.deepEqual(JSON.parse(s.read('.claude/settings.json')).permissions.ask, ask);
});
