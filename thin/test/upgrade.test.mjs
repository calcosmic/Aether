// The upgrade path: setting up the present Aether in a project that still carries an OLDER Aether's wiring.
// The fixture (test/fixtures/old-dashboard) is the real wiring of a real project — its settings file as the
// TypeScript-era installer wrote it, that installer's own file list, its rules file, its identity card and its
// archive records — with only the home folder's name and the project's own goal texts changed.
// Nothing here touches the real home folder: every run uses a throwaway project and a throwaway --home.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync, execFileSync } from 'node:child_process';
import { here, sandbox, FIX, FULL } from './helper.mjs';

const inst = path.join(here, '..', 'install.mjs'); const OLD = path.join(FIX, 'old-dashboard'); const made = []; after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const sha256 = (t) => createHash('sha256').update(t).digest('hex');
const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const TODAY = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const files = (dir) => { const out = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else out.push(path.relative(dir, p)); } }; if (fs.existsSync(dir)) walk(dir); return out.sort(); };
const NAMES = JSON.parse(fs.readFileSync(path.join(OLD, 'old-file-names.json'), 'utf8'));

// A project folder (named like a practice copy, NOT like the store) holding the old wiring, plus things that are the owner's own.
function oldProject({ own = true } = {}) {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'colony-upgrade-'))); made.push(base); const root = path.join(base, 'dash2'); const home = path.join(base, 'colony-home'); const ts = path.join(base, 'aether-ts');
  fs.cpSync(path.join(OLD, 'project'), root, { recursive: true }); fs.cpSync(path.join(OLD, 'ts'), ts, { recursive: true }); fs.mkdirSync(home);
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), text); };
  // every file the old installer had laid, by its real name; four carry their real text, the rest a stand-in
  for (const kind of ['commands', 'agents']) for (const n of NAMES[kind]) if (!fs.existsSync(path.join(root, '.claude', kind, n))) w(`.claude/${kind}/${n}`, `old ${kind} file ${n}\n`);
  const was = {};
  if (own) {
    w('.claude/commands/my-own.md', 'his own command\n'); w('.claude/agents/my-helper.md', '---\nname: my-helper\n---\nhis own helper\n'); w('.claude/rules/house.md', '# our own rules\n'); w('.claude/skills/his-skill/SKILL.md', 'his skill\n');
    const st = JSON.parse(fs.readFileSync(path.join(root, '.claude/settings.json'), 'utf8'));
    st.hooks.PreToolUse[1].hooks.push({ type: 'command', command: 'my-linter --check', timeout: 5 }); // his own hook, in the same group as an old one
    st.hooks.Notification = [{ hooks: [{ type: 'command', command: 'say done' }] }];
    st.permissions = { allow: ['Bash(npm test)'], deny: ['Read(./.env)'] }; st.env.MY_OWN = 'kept'; st.enabledPlugins['his-plugin@his-market'] = true; st.extraKnownMarketplaces['his-market'] = { source: { source: 'github', repo: 'him/market' } }; st.model = 'opus';
    fs.writeFileSync(path.join(root, '.claude/settings.json'), JSON.stringify(st, null, 2) + '\n');
    Object.assign(was, { linter: st.hooks.PreToolUse[1].hooks.at(-1), matcher: st.hooks.PreToolUse[1].matcher, notification: st.hooks.Notification, permissions: st.permissions, market: st.extraKnownMarketplaces['his-market'] });
  }
  const sh = (cmd) => execFileSync('sh', ['-c', cmd], { cwd: root, encoding: 'utf8', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' } });
  w('README.md', '# the project\n'); sh('git init -q && git config user.email t@example.com && git config user.name Test && git add README.md .claude/settings.json .claude/rules && git commit -qm first');
  const env = { ...process.env, AETHER_COLONY_HOME: home, AETHER_TS_HOME: ts, AETHER_OLD_HUB: path.join(base, 'no-hub'), HOME: path.join(base, 'fakehome'), GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null',
    // the chat the owner types in was started with the OLD settings: its environment still names the old program and its folder
    AETHER_CLI: '/Users/alex/.local/share/aether-ts/sample-app/runtime/aether-ts', AETHER_CONFIG: '/Users/alex/.local/share/aether-ts/sample-app/state/native-config.json', PATH: `/Users/alex/.local/share/aether-ts/sample-app/state/legacy-hook-bin:${process.env.PATH}` };
  delete env.COLONY_PROJECT; delete env.COLONY_NOW; fs.mkdirSync(env.HOME);
  const install = () => { const r = spawnSync('node', [inst, root, '--home', home], { encoding: 'utf8', env }); assert.equal(r.status, 0, r.stdout + r.stderr); return JSON.parse(r.stdout); };
  const colony = (args) => spawnSync('node', [path.join(home, 'bin/colony.mjs'), ...args], { cwd: root, encoding: 'utf8', env }).stdout;
  return { base, root, home, ts, env, w, sh, install, colony, was, read: (rel) => fs.readFileSync(path.join(root, rel), 'utf8'), settings: () => JSON.parse(fs.readFileSync(path.join(root, '.claude/settings.json'), 'utf8')) };
}
const everyCommand = (st) => [...Object.values(st.hooks || {}).flatMap((entries) => entries.flatMap((e) => (e.hooks || []).map((h) => h.command))), st.statusLine?.command];

test('the fixture really is old wiring: every hook runs the old launcher (so a test below that finds none has something to find)', () => {
  const st = JSON.parse(fs.readFileSync(path.join(OLD, 'project/.claude/settings.json'), 'utf8')); const cmds = everyCommand(st);
  assert.equal(cmds.length, 13); assert.ok(cmds.every((c) => /\$AETHER_CLI/.test(c)), 'each command in the real file names the old launcher');
  assert.deepEqual(Object.keys(st.env).filter((k) => k.startsWith('AETHER_')).sort(), ['AETHER_CLI', 'AETHER_CONFIG', 'AETHER_PRESENTATION']); assert.match(st.env.PATH, /aether-ts\/sample-app\/state\/legacy-hook-bin/);
  assert.ok(st.enabledPlugins['aether-presentation@aether-ts-presentation']); assert.ok(st.extraKnownMarketplaces['aether-ts-presentation']);
  assert.equal(NAMES.commands.length, 63); assert.equal(NAMES.agents.length, 56); assert.ok(NAMES.agents.includes('scout.md'), 'the old helper files have plain names, found only through the old list');
});

test('setting up over TypeScript-era wiring: only the old Aether entries leave the settings, the old files move whole into .colony/set-aside/<date>/, and the card says so in one line', () => {
  const p = oldProject(); const before = fs.readFileSync(path.join(p.root, '.claude/settings.json')); const oldText = Object.fromEntries(['commands', 'agents'].flatMap((k) => NAMES[k].map((n) => [`.claude/${k}/${n}`, p.read(`.claude/${k}/${n}`)])));
  const rules = p.read('.claude/rules/aether-colony.md'); const list = p.read('.claude/aether-installed.json');
  const r = p.install(); const st = p.settings(); const day = TODAY(); const aside = path.join(p.root, '.colony/set-aside', day);
  // (i) settings: nothing of the old Aether is left
  const cmds = everyCommand(st); assert.ok(cmds.every((c) => !/AETHER_CLI|AETHER_CONFIG|aether-ts/.test(c)), 'no hook or status line runs the old launcher'); assert.match(st.statusLine.command, /bin\/colony statusline$/);
  assert.deepEqual(Object.keys(st.env).filter((k) => k.startsWith('AETHER_')), ['AETHER_COLONY_HOME']); assert.doesNotMatch(st.env.PATH, /aether-ts|legacy-hook-bin/); assert.equal(st.env.PATH.split(':')[0], path.join(p.home, 'bin'));
  assert.deepEqual(Object.keys(st.enabledPlugins), ['his-plugin@his-market']); assert.deepEqual(Object.keys(st.extraKnownMarketplaces), ['his-market']);
  for (const gone of ['Stop', 'PostToolUse', 'SessionEnd']) assert.equal(st.hooks[gone], undefined, `${gone} held only old hooks, so it is gone`);
  // (ii) settings: everything that was his is exactly as it was
  const group = st.hooks.PreToolUse.find((e) => e.hooks.some((h) => h.command === 'my-linter --check')); assert.ok(group, 'his hook survived in its own group'); assert.deepEqual(group, { matcher: p.was.matcher, hooks: [p.was.linter] });
  assert.deepEqual(st.hooks.Notification, p.was.notification); assert.deepEqual(st.permissions.deny, p.was.permissions.deny); assert.ok(st.permissions.allow.includes('Bash(npm test)')); assert.equal(st.env.MY_OWN, 'kept'); assert.equal(st.model, 'opus'); assert.deepEqual(st.extraKnownMarketplaces['his-market'], p.was.market);
  // (iii) the backup is the file as it was, under a name that was free
  assert.equal(r.older_aether.settings_backups.length, 1); const bk = r.older_aether.settings_backups[0]; assert.ok(path.isAbsolute(bk) && !bk.startsWith(p.root) && /settings-backups\/[0-9a-f]{12}\/settings\.json\.before-aether$/.test(bk), bk); assert.ok(fs.readFileSync(bk).equals(before));
  // (iv) every old file is whole under the dated folder, none is left in .claude, none was deleted
  for (const [rel, text] of Object.entries(oldText)) assert.equal(fs.readFileSync(path.join(aside, rel), 'utf8'), text, rel);
  assert.equal(fs.readFileSync(path.join(aside, '.claude/rules/aether-colony.md'), 'utf8'), rules); assert.equal(fs.readFileSync(path.join(aside, '.claude/aether-installed.json'), 'utf8'), list);
  assert.equal(r.older_aether.files_set_aside, 63 + 56 + 2); assert.deepEqual(r.older_aether.left_alone, []);
  assert.ok(!fs.existsSync(path.join(p.root, '.claude/aether-installed.json'))); assert.ok(!fs.existsSync(path.join(p.root, '.claude/rules/aether-colony.md')));
  for (const n of NAMES.agents) assert.ok(!fs.existsSync(path.join(p.root, '.claude/agents', n)), `old helper file ${n} no longer loads`);
  assert.deepEqual(fs.readdirSync(path.join(p.root, '.claude/commands')), ['my-own.md'], 'nothing of the present build is laid into the project: its commands are shared, in the home .claude folder');
  // (v) his own files are untouched
  assert.equal(p.read('.claude/commands/my-own.md'), 'his own command\n'); assert.equal(p.read('.claude/agents/my-helper.md'), '---\nname: my-helper\n---\nhis own helper\n'); assert.equal(p.read('.claude/rules/house.md'), '# our own rules\n'); assert.equal(p.read('.claude/skills/his-skill/SKILL.md'), 'his skill\n');
  // (vi) one note says how to put things back; one plain line on the card
  const note = fs.readFileSync(path.join(aside, 'RESTORE.md'), 'utf8'); assert.match(note, /`\.claude\/agents\/scout\.md` {2}← {2}`\.colony\/set-aside\/\d{4}-\d\d-\d\d\/\.claude\/agents\/scout\.md`/); assert.match(note, /settings\.json\.before-aether/); assert.match(note, /old Aether hooks? \(PreToolUse\)/);
  assert.deepEqual(fs.readdirSync(aside).filter((n) => /restore/i.test(n)), ['RESTORE.md']);
  const card = p.colony(['card', 'setup']); const lines = card.split('\n').filter((l) => /Older Aether set aside/.test(l)); assert.equal(lines.length, 1, card);
  assert.match(lines[0], /63 commands, 56 helper files, 1 rules file, 1 list file, \d+ old settings entries/); assert.match(lines[0], /nothing deleted/); assert.match(lines[0], new RegExp(`\\.colony/set-aside/${day}/RESTORE\\.md`));
  assert.doesNotMatch(card, /\/ant-|still loads? into every chat/);
});

test('typing the set-up twice changes nothing the second time: same settings bytes, no second backup, nothing more moved, same card', () => {
  const p = oldProject(); p.install(); const snap = () => Object.fromEntries([...files(path.join(p.root, '.claude')), ...files(path.join(p.root, '.colony/set-aside')).map((f) => `../.colony/set-aside/${f}`)].map((f) => [f, sha(path.join(p.root, '.claude', f))]));
  const one = snap(); const card = p.colony(['card', 'setup']);
  const r = p.install(); assert.equal(r.settings_changed, false); assert.equal(r.older_aether.files_set_aside, 0); assert.deepEqual(r.older_aether.settings_removed, []); assert.deepEqual(r.older_aether.settings_backups, []);
  assert.deepEqual(snap(), one); assert.equal(p.colony(['card', 'setup']), card);
  assert.ok(!fs.existsSync(path.join(p.root, '.colony/settings-backups'))); assert.equal(fs.readdirSync(path.join(p.home, 'settings-backups')).length, 1); assert.deepEqual(fs.readdirSync(path.join(p.root, '.claude')).filter((n) => n.includes('before-aether')), []);
  // and from a shell whose command path is different (a terminal instead of the chat): still nothing changes
  const r3 = spawnSync('node', [inst, p.root, '--home', p.home], { encoding: 'utf8', env: { ...p.env, PATH: `/somewhere/else:${process.env.PATH}` } }); assert.equal(r3.status, 0, r3.stderr); assert.equal(JSON.parse(r3.stdout).settings_changed, false); assert.deepEqual(snap(), one);
});

test('shell- and Go-era wiring: `aether hook-…` hooks, the old status line, commands/ant, ant-*.md and agents/ant are handled the same way; his own status line is never replaced', () => {
  const p = oldProject({ own: false }); fs.rmSync(path.join(p.root, '.claude'), { recursive: true }); fs.rmSync(path.join(p.root, '.aether'), { recursive: true });
  const go = { hooks: { PreToolUse: [{ matcher: 'Write|Edit', hooks: [{ type: 'command', command: 'aether hook-pre-tool-use', timeout: 10 }] }, { matcher: 'Bash', hooks: [{ type: 'command', command: 'echo his own' }] }], Stop: [{ hooks: [{ type: 'command', command: 'aether hook-stop', timeout: 10 }] }],
    SessionStart: [{ matcher: 'startup', hooks: [{ type: 'command', command: 'bash .aether/aether-utils.sh session-init' }] }] }, statusLine: { type: 'command', command: 'aether status-line', padding: 0 } };
  p.w('.claude/settings.json', JSON.stringify(go, null, 2) + '\n'); p.w('.claude/commands/ant/build.md', 'old /ant:build\n'); p.w('.claude/commands/ant-build.md', 'old /ant-build\n'); p.w('.claude/agents/ant/aether-builder.md', 'old builder\n'); p.w('.claude/agents/aether-old-only.md', 'an old helper the present build does not ship\n');
  p.w('.claude/rules/aether-colony.md', 'Use `/ant-build 1`.\n'); p.w('.claude/commands/deploy.md', 'his deploy command\n'); p.w('.claude/settings.local.json', JSON.stringify({ permissions: { allow: ['Bash(ls)'] }, hooks: { Stop: [{ hooks: [{ type: 'command', command: 'aether hook-stop' }] }] } }, null, 2) + '\n');
  const r = p.install(); const st = p.settings(); const aside = path.join(p.root, '.colony/set-aside', TODAY());
  assert.ok(everyCommand(st).every((c) => !/^aether |aether-utils/.test(c))); assert.deepEqual(st.hooks.PreToolUse[0], { matcher: 'Bash', hooks: [{ type: 'command', command: 'echo his own' }] }); assert.equal(st.hooks.Stop, undefined); assert.match(st.statusLine.command, /colony statusline$/);
  for (const rel of ['.claude/commands/ant/build.md', '.claude/commands/ant-build.md', '.claude/agents/ant/aether-builder.md', '.claude/agents/aether-old-only.md', '.claude/rules/aether-colony.md']) { assert.ok(!fs.existsSync(path.join(p.root, rel)), rel); assert.ok(fs.existsSync(path.join(aside, rel)), `${rel} is kept`); }
  assert.ok(!fs.existsSync(path.join(p.root, '.claude/commands/ant')), 'the emptied old folder is gone'); assert.equal(p.read('.claude/commands/deploy.md'), 'his deploy command\n');
  const loc = JSON.parse(p.read('.claude/settings.local.json')); assert.deepEqual(loc, { permissions: { allow: ['Bash(ls)'] } }); assert.ok(r.older_aether.settings_backups.some((b) => /settings\.local\.json\.before-aether$/.test(b) && fs.existsSync(b)));
  assert.ok(r.older_aether.settings_removed.some((x) => /settings\.local\.json/.test(x)));
  // a status line that is his own is kept
  const q = oldProject({ own: false }); fs.rmSync(path.join(q.root, '.claude'), { recursive: true }); q.w('.claude/settings.json', JSON.stringify({ statusLine: { type: 'command', command: 'my-status.sh' } }) + '\n'); q.install(); assert.equal(q.settings().statusLine.command, 'my-status.sh');
});

test('a folder with no older Aether in it: nothing is set aside, no line on the card, no backup on the second run', () => {
  const p = oldProject({ own: false }); fs.rmSync(path.join(p.root, '.claude'), { recursive: true }); fs.rmSync(path.join(p.root, '.aether'), { recursive: true }); p.w('.claude/commands/aether-mine.txt', 'not a command file\n');
  const r = p.install(); assert.equal(r.older_aether.files_set_aside, 0); assert.ok(!fs.existsSync(path.join(p.root, '.colony/set-aside'))); assert.doesNotMatch(p.colony(['card', 'setup']), /set aside/);
  p.install(); assert.ok(!fs.existsSync(path.join(p.home, 'settings-backups'))); assert.equal(p.read('.claude/commands/aether-mine.txt'), 'not a command file\n');
});

test('set-aside never follows a link and never writes outside the project', () => {
  const p = oldProject(); const outside = path.join(p.base, 'outside'); fs.mkdirSync(outside); fs.writeFileSync(path.join(outside, 'target.md'), 'elsewhere\n');
  fs.rmSync(path.join(p.root, '.claude/agents/scout.md')); fs.symlinkSync(path.join(outside, 'target.md'), path.join(p.root, '.claude/agents/scout.md'));
  p.install(); assert.equal(fs.readFileSync(path.join(outside, 'target.md'), 'utf8'), 'elsewhere\n'); assert.deepEqual(fs.readdirSync(outside), ['target.md']);
  assert.ok(fs.lstatSync(path.join(p.root, '.claude/agents/scout.md')).isSymbolicLink(), 'a link is left where it is'); assert.ok(!fs.existsSync(path.join(p.root, '.colony/set-aside', TODAY(), '.claude/agents/scout.md')));
});

test('the set-aside note and list are written through the checked path: a linked set-aside folder is not written through', () => {
  const p = oldProject({ own: false }); const away = path.join(path.dirname(p.root), 'elsewhere-set-aside'); fs.mkdirSync(away); fs.mkdirSync(path.join(p.root, '.colony'), { recursive: true }); fs.symlinkSync(away, path.join(p.root, '.colony/set-aside'));
  const r = p.install(); assert.ok(fs.existsSync(path.join(p.root, '.claude/agents/scout.md')), 'with the folder a link, no file was moved'); assert.deepEqual(fs.readdirSync(away), [], 'nothing was written through the link');
  assert.ok(r.older_aether.files_set_aside === 0);
  // the same when only the dated folder is a link
  const q = oldProject({ own: false }); const away2 = path.join(path.dirname(q.root), 'elsewhere-day'); fs.mkdirSync(away2); fs.mkdirSync(path.join(q.root, '.colony/set-aside'), { recursive: true }); fs.symlinkSync(away2, path.join(q.root, '.colony/set-aside', TODAY()));
  const r2 = q.install(); assert.deepEqual(fs.readdirSync(away2), [], 'no note or list was written through the link'); assert.ok(!r2.older_aether.restore_note || r2.older_aether.files_set_aside === 0);
});

test('the old archives of THIS project are listed — both eras — and found through the project\'s own identity card, not the folder name', () => {
  const p = oldProject(); p.install(); const list = JSON.parse(p.colony(['tunnels', 'list', '--here', '--json'])).chambers;
  assert.deepEqual(list.map((c) => c.shape), ['ts', 'shell', 'shell']); assert.ok(list.every((c) => !/other-project/.test(c.id)), 'another project\'s archive is not listed as this one\'s');
  // a project closed by force is not verified and wears no crown, whatever its old record says
  const ts = list[0]; assert.match(ts.outcome, /^not verified/); const forced = list.find((c) => /closed-by-force/.test(c.id)); assert.match(forced.outcome, /^not verified/); assert.equal(forced.milestone, '');
  const good = list.find((c) => /older-shell-era/.test(c.id)); assert.equal(good.outcome, 'completed'); assert.equal(good.milestone, 'Crowned Anthill');
  const card = p.colony(['card', 'tunnels', '--here']); assert.equal((card.match(/👑/g) || []).length, 1, card); assert.match(card, /3 colonies \(projects\) archived/); assert.doesNotMatch(card, /forced[-_]/);
  // one of each era opens, by the number shown beside it
  assert.match(p.colony(['card', 'chamber', '--id', '1']), new RegExp(ts.id.slice(0, 40))); assert.match(p.colony(['card', 'chamber', '--id', String(list.indexOf(good) + 1)]), /older-shell-era/);
  // the whole-machine list starts with this project's, in the same order, so a number means the same archive on both
  const all = JSON.parse(p.colony(['tunnels', 'list', '--json'])).chambers; assert.deepEqual(all.slice(0, 3).map((c) => c.id), list.map((c) => c.id)); assert.equal(all.length, 4); assert.match(all[3].id, /other-project/);
  // without the identity card (and with a folder name that is not the store's), the TypeScript-era store is not claimed
  fs.rmSync(path.join(p.root, '.aether/engine-owner.json')); assert.deepEqual(JSON.parse(p.colony(['tunnels', 'list', '--here', '--json'])).chambers.map((c) => c.shape), ['shell', 'shell']);
  // the old stores were only read
  assert.deepEqual(files(p.ts).map((f) => [f, sha(path.join(p.ts, f))]), files(path.join(OLD, 'ts')).map((f) => [f, sha(path.join(OLD, 'ts', f))]));
});

test('Aether\'s own installed files are not project changes: laying them again mid-project leaves a check current; a real change still makes it stale', () => {
  const p = oldProject({ own: false }); fs.rmSync(path.join(p.root, '.claude'), { recursive: true }); fs.rmSync(path.join(p.root, '.aether'), { recursive: true });
  p.w('package.json', JSON.stringify({ scripts: { test: `node -e "console.log('# tests 1');console.log('# pass 1');console.log('# fail 0')"` } })); p.sh('git add package.json && git commit -qm pkg'); p.install();
  const run = (args, input = '') => JSON.parse(spawnSync('node', [path.join(p.home, 'bin/colony.mjs'), ...args], { cwd: p.root, encoding: 'utf8', env: p.env, input }).stdout);
  run(['charter', 'save', '--goal', 'A small thing']); run(['plan', 'save', '--file', '-', '--round', '2', '--confidence', '95', '--target', '90', '--accept'], JSON.stringify({ phases: [{ name: 'Part 1', tasks: ['make it'] }] }));
  run(['phase', 'start', '1']); p.w('thing.txt', 'made\n'); run(['phase', 'built', '1']); run([...FULL, '--phase', '1']);
  const status = () => p.colony(['card', 'check']); assert.doesNotMatch(status(), /older code/);
  // the installer laying its files again mid-project (same bytes as the program ships) changes nothing the check sees
  p.install(); assert.doesNotMatch(status(), /older code/, 'the installer\'s own files do not make the check stale');
  // nothing in the project can vouch for a file: a list it carries (even one that names the right hashes) hides nothing from the check
  const lay = (rel, body) => { fs.mkdirSync(path.dirname(path.join(p.root, rel)), { recursive: true }); fs.writeFileSync(path.join(p.root, rel), body); return sha256(body); };
  const forged = { '.claude/commands/aether-init.md': lay('.claude/commands/aether-init.md', 'sneaked in by a helper\n') }; assert.match(status(), /older code/, 'a new file in .claude counts as a change');
  fs.mkdirSync(path.join(p.root, '.claude/aether'), { recursive: true }); fs.writeFileSync(path.join(p.root, '.claude/aether/installed.json'), JSON.stringify({ files: forged, version: 'forged' })); assert.match(status(), /older code/, 'a forged list does not hide the file, and the list is itself a change');
  fs.rmSync(path.join(p.root, '.claude/aether/installed.json')); fs.rmSync(path.join(p.root, '.claude/commands/aether-init.md')); assert.doesNotMatch(status(), /older code/);
  // the settings files are never left out
  const sf = path.join(p.root, '.claude/settings.json'); const sWas = fs.readFileSync(sf); const st = p.settings(); st.hooks.Extra = [{ hooks: [{ type: 'command', command: 'x' }] }]; fs.writeFileSync(sf, JSON.stringify(st, null, 2)); assert.match(status(), /older code/, 'a settings change counts'); fs.writeFileSync(sf, sWas); assert.doesNotMatch(status(), /older code/);
  // a file in .claude that is NOT the installer's still counts, and so does the project's own code
  p.w('.claude/commands/my-own.md', 'his\n'); assert.match(status(), /older code/); fs.rmSync(path.join(p.root, '.claude/commands/my-own.md')); assert.doesNotMatch(status(), /older code/);
  p.w('thing.txt', 'changed after the check\n'); assert.match(status(), /older code/);
});

// ---- install.mjs --personal <home> --update ------------------------------------------------------------------------
function cutOverHome() {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'colony-update-'))); made.push(base); const H = path.join(base, 'home'); const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(H, rel)), { recursive: true }); fs.writeFileSync(path.join(H, rel), text); };
  w('.claude/commands/aether-lay-eggs.md', 'the OLD personal loader\n'); w('.claude/commands/aether-status.md', 'old status\n'); w('.claude/commands/my-own.md', 'his own\n'); w('.claude/settings.json', '{"his":"settings"}\n');
  const run = (args) => spawnSync('node', [inst, ...args], { encoding: 'utf8' }); return { base, H, w, run };
}
test('--personal --update refreshes the program and the loader, and leaves the first backup, the restore script and every record exactly as they are', () => {
  const { H, w, run } = cutOverHome(); assert.equal(run(['--personal', H, '--update']).status, 1, 'nothing to update before a cutover');
  const cut = run(['--personal', H]); assert.equal(cut.status, 0, cut.stderr); const C = path.join(H, '.local/share/aether-colony'); const B = path.join(H, '.local/share/aether-colony-restore');
  // the cutover was made by an earlier build: no loader skill, and its restore script and manifest know nothing of one
  fs.rmSync(path.join(H, '.claude/skills/aether-lay-eggs'), { recursive: true }); fs.writeFileSync(path.join(B, 'restore.sh'), fs.readFileSync(path.join(B, 'restore.sh'), 'utf8').split('\n').filter((l) => !l.includes('skills/aether-lay-eggs')).join('\n'), { mode: 0o755 });
  { const m = JSON.parse(fs.readFileSync(path.join(B, 'manifest.json'), 'utf8')); m.created = m.created.filter((x) => !x.includes('skills/aether-lay-eggs')); fs.writeFileSync(path.join(B, 'manifest.json'), JSON.stringify(m, null, 2) + '\n'); }
  // an older build is installed, and records have been made since
  w('.local/share/aether-colony/bin/colony.mjs', '#!/usr/bin/env node\nconsole.log("an older build")\n'); w('.local/share/aether-colony/assets/commands/aether-gone.md', 'a command the newer build no longer ships\n'); w('.local/share/aether-colony/install.mjs', '// older installer\n');
  w('.claude/commands/aether-lay-eggs.md', 'the loader of the older build\n'); w('.local/share/aether-colony/registry.json', '{"projects":[{"path":"/p"}]}\n'); w('.local/share/aether-colony/hive.json', '{"lessons":[{"text":"kept"}]}\n');
  const keep = Object.fromEntries([...files(B).filter((f) => f.startsWith('files/')).map((f) => path.join(B, f)), path.join(C, 'registry.json'), path.join(C, 'hive.json'), path.join(H, '.claude/commands/my-own.md'), path.join(H, '.claude/settings.json')].map((f) => [f, sha(f)]));
  const up = run(['--personal', H, '--update']); assert.equal(up.status, 0, up.stderr); const res = JSON.parse(up.stdout); assert.equal(res.program_changed, true);
  // the program as it stood is kept first, whole, beside the restore script
  assert.ok(res.previous_program_saved && res.previous_program_saved.startsWith(B), 'a copy of the older program is reported'); assert.match(fs.readFileSync(path.join(res.previous_program_saved, 'bin/colony.mjs'), 'utf8'), /an older build/);
  assert.equal(fs.readFileSync(path.join(res.previous_program_saved, 'aether-lay-eggs.md'), 'utf8'), 'the loader of the older build\n'); assert.ok(fs.existsSync(path.join(res.previous_program_saved, 'assets/commands/aether-gone.md')));
  assert.equal(sha(path.join(C, 'bin/colony.mjs')), sha(path.join(here, '..', 'bin/colony.mjs'))); assert.equal(sha(path.join(C, 'install.mjs')), sha(inst)); assert.ok(!fs.existsSync(path.join(C, 'assets/commands/aether-gone.md'))); assert.ok(fs.existsSync(path.join(C, 'assets/commands/aether-init.md')));
  const loader = fs.readFileSync(path.join(H, '.claude/commands/aether-lay-eggs.md'), 'utf8'); assert.match(loader, new RegExp('^!`' + path.join(C, 'bin/aether-lay-eggs').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '`$', 'm'));
  assert.match(fs.readFileSync(path.join(H, '.claude/skills/aether-lay-eggs/SKILL.md'), 'utf8'), /^name: aether-lay-eggs$/m, 'the loader skill is laid too');
  assert.match(loader, /OLDER Aether set up may have put a notice[^]*must not be repeated/, 'the loader says an older start-up message does not decide what is shown');
  for (const [f, h] of Object.entries(keep)) assert.equal(sha(f), h, `${f} is exactly as it was`);
  assert.deepEqual(fs.readdirSync(C).sort(), ['assets', 'bin', 'global-manifest.json', 'hive.json', 'install.mjs', 'package.json', 'registry.json', 'settings.fragment.json', 'shipped-hashes.json'], 'nothing is left lying beside the program but the lists of what was laid and shipped');
  // the way back now also removes the skill, by one added line; a second update adds nothing
  assert.match(fs.readFileSync(path.join(B, 'restore.sh'), 'utf8'), /rm -rf "\$H"\/'\.claude\/skills\/aether-lay-eggs'/); assert.ok(JSON.parse(fs.readFileSync(path.join(B, 'manifest.json'), 'utf8')).created.includes('.claude/skills/aether-lay-eggs')); const rsHash = sha(path.join(B, 'restore.sh'));
  const again = JSON.parse(run(['--personal', H, '--update']).stdout); assert.equal(again.program_changed, false, 'a second update changes nothing'); assert.equal(again.previous_program_saved, null, 'and keeps no second copy'); assert.equal(again.loader_changed, false); assert.equal(sha(path.join(B, 'restore.sh')), rsHash);
  // only the loader's words differ: the older loader is kept first all the same
  fs.writeFileSync(path.join(H, '.claude/commands/aether-lay-eggs.md'), 'an older loader text\n'); const ld = JSON.parse(run(['--personal', H, '--update']).stdout); assert.equal(ld.loader_changed, true); assert.equal(fs.readFileSync(path.join(ld.previous_program_saved, 'aether-lay-eggs.md'), 'utf8'), 'an older loader text\n');
  // the way back still works after an update: the OLD personal files return, the records stay
  const back = spawnSync('sh', [path.join(B, 'restore.sh')], { encoding: 'utf8' }); assert.equal(back.status, 0, back.stdout + back.stderr);
  assert.equal(fs.readFileSync(path.join(H, '.claude/commands/aether-lay-eggs.md'), 'utf8'), 'the OLD personal loader\n'); assert.equal(fs.readFileSync(path.join(H, '.claude/commands/aether-status.md'), 'utf8'), 'old status\n');
  assert.ok(!fs.existsSync(path.join(C, 'bin'))); assert.ok(fs.existsSync(path.join(C, 'registry.json'))); assert.ok(!fs.existsSync(path.join(H, '.claude/skills/aether-lay-eggs')), 'the loader skill the update laid is taken away too');
  // the real home is refused without --real, with or without --update
  const real = run(['--personal', os.homedir(), '--update']); assert.equal(real.status, 1); assert.match(real.stderr, /real home folder/);
});

test('--personal --update works from any checkout, and refuses a home where a place it writes is a link, changing nothing', () => {
  const { base, H, run } = cutOverHome(); assert.equal(run(['--personal', H]).status, 0); const C = path.join(H, '.local/share/aether-colony');
  // a checkout somewhere else entirely (the program, its installer and the instruction files only)
  const other = path.join(base, 'elsewhere/thin'); fs.mkdirSync(path.dirname(other), { recursive: true }); for (const f of ['bin', 'commands', 'playbooks', 'agents', 'skills', 'library', 'install.mjs', 'package.json', 'settings.fragment.json']) { const from = path.join(here, '..', f); if (fs.existsSync(from)) fs.cpSync(from, path.join(other, f), { recursive: true }); }
  fs.writeFileSync(path.join(other, 'bin/colony.mjs'), fs.readFileSync(path.join(other, 'bin/colony.mjs'), 'utf8') + '\n// from elsewhere\n');
  const up = spawnSync('node', [path.join(other, 'install.mjs'), '--personal', H, '--update'], { encoding: 'utf8', cwd: base }); assert.equal(up.status, 0, up.stderr); assert.equal(sha(path.join(C, 'bin/colony.mjs')), sha(path.join(other, 'bin/colony.mjs')));
  // the loader is a link: refused, and the link's target is not written through
  const target = path.join(base, 'elsewhere/target.md'); fs.writeFileSync(target, 'not his loader\n'); const loader = path.join(H, '.claude/commands/aether-lay-eggs.md'); fs.rmSync(loader); fs.symlinkSync(target, loader);
  const before = sha(path.join(C, 'bin/colony.mjs')); const bad = run(['--personal', H, '--update']); assert.equal(bad.status, 1); assert.match(bad.stderr, /Nothing was changed/); assert.equal(fs.readFileSync(target, 'utf8'), 'not his loader\n'); assert.equal(sha(path.join(C, 'bin/colony.mjs')), before);
  // the program folder is a link: refused
  fs.rmSync(loader); fs.writeFileSync(loader, 'x\n'); const moved = path.join(base, 'moved-bin'); fs.renameSync(path.join(C, 'bin'), moved); fs.symlinkSync(moved, path.join(C, 'bin'));
  const bad2 = run(['--personal', H, '--update']); assert.equal(bad2.status, 1); assert.match(bad2.stderr, /Nothing was changed/);
});

test('the loader\'s one script sets up a project that carries old wiring, from a chat that still has the old environment, and always ends cleanly', () => {
  const { H, run } = cutOverHome(); assert.equal(run(['--personal', H]).status, 0); const p = oldProject(); const eggs = path.join(H, '.local/share/aether-colony/bin/aether-lay-eggs');
  const env = { ...p.env, HOME: H }; delete env.AETHER_COLONY_HOME; // the old chat knows nothing of the new program's folder
  const out = spawnSync(eggs, [], { cwd: p.root, encoding: 'utf8', env }); assert.equal(out.status, 0, out.stdout + out.stderr); assert.match(out.stdout, /A E T H E R\s+R E A D Y/); assert.match(out.stdout, /Older Aether set aside, nothing deleted: 63 commands, 56 helper files/);
  assert.match(out.stdout, /new chat/i, 'while the old environment is still loaded the card says a new chat is needed');
  const st = p.settings(); assert.equal(st.env.AETHER_COLONY_HOME, path.join(H, '.local/share/aether-colony')); assert.ok(everyCommand(st).every((c) => !/AETHER_CLI/.test(c)));
  // in the next chat (new settings, no old environment) the reminder is gone
  const next = { ...env }; delete next.AETHER_CLI; delete next.AETHER_CONFIG; assert.doesNotMatch(spawnSync(eggs, [], { cwd: p.root, encoding: 'utf8', env: next }).stdout, /this chat still/i);
  // a folder it cannot set up (a broken settings file): it says so plainly, exits cleanly, and the file is as it was
  const bad = oldProject({ own: false }); fs.writeFileSync(path.join(bad.root, '.claude/settings.json'), '{ not json'); const r = spawnSync(eggs, [], { cwd: bad.root, encoding: 'utf8', env: { ...env } });
  assert.equal(r.status, 0); assert.match(r.stdout, /could not be set up/); assert.equal(fs.readFileSync(path.join(bad.root, '.claude/settings.json'), 'utf8'), '{ not json'); assert.ok(fs.existsSync(path.join(bad.root, '.claude/agents/scout.md')), 'nothing was moved');
});

// ---- the smaller pass-5 defects -------------------------------------------------------------------------------------
test('a closed, not-verified project\'s status screen shows every line: nothing is hidden behind "more not shown"', () => {
  const s = sandbox(); made.push(s.base); s.write('package.json', JSON.stringify({ scripts: { test: 'node -e "0"' } })); s.sh('git add . && git commit -qm pkg'); s.run(['setup']); s.run(['charter', 'save', '--goal', 'Add a helper']);
  s.run(['plan', 'save', '--file', '-', '--round', '2', '--confidence', '95', '--target', '90', '--accept'], { input: JSON.stringify({ phases: [{ name: 'Part 1', tasks: ['make it'] }] }) });
  s.run(['phase', 'start', '1']); s.write('x.txt', 'x\n'); s.run(['phase', 'built', '1']); s.run(['note', 'add', 'redirect', 'never touch the database']); s.run(['seal', '--word', 'yes']);
  // one more line of facts than the window has room for with its usual spacing: a helper is still out
  s.run(['spawn', 'open', '--caste', 'scout', '--task', 'look around']); fs.mkdirSync(path.join(s.root, '.colony/dreams'), { recursive: true }); fs.writeFileSync(path.join(s.root, '.colony/dreams/one.md'), 'a dream\n');
  const card = s.card(['status']); assert.match(card, /Out now:/); assert.match(card, /Closed: not verified: phase 1/); assert.doesNotMatch(card, /not shown/, card); assert.match(card, /Milestone:/); assert.match(card, /Flags:/); assert.ok(card.trimEnd().split('\n').length <= 25);
});

test('two earlier projects whose goals begin with the same words can be told apart on the short proposal line', () => {
  const s = sandbox(); made.push(s.base); s.write('package.json', JSON.stringify({ scripts: { test: 'node -e "0"' } })); s.sh('git add . && git commit -qm pkg'); s.run(['setup']);
  for (const tail of ['isPositive in lib/is-positive.ts', 'isNegative in lib/is-negative.ts']) { s.run(['charter', 'save', '--goal', `Add a tiny pure helper dashboard function ${tail}`]); s.run(['seal', '--word', 'yes']); s.run(['entomb']); }
  const long = 'This sentence is here only to make the screen too tall for the window so that it gives way. '; s.run(['charter', 'save', '--draft', '--file', '-'], { input: JSON.stringify({ goal: 'A third helper', vision: long.repeat(3), governance: long.repeat(3), goals: [long, long], context: long.repeat(6), notes: [1, 2, 3, 4].map((i) => ({ type: 'focus', text: `${long} ${i}`, reason: long })) }) });
  const line = s.card(['proposal']).split('\n').find((l) => /^Earlier projects here:/.test(l)); assert.ok(line, 'the screen is tall enough to use its short form'); const parts = line.replace('Earlier projects here: ', '').split(' · ').map((x) => x.split(' — ')[0]);
  assert.equal(parts.length, 2); assert.notEqual(parts[0], parts[1], line); assert.match(line, /is-negative/); assert.match(line, /is-positive/);
});

test('an old archive\'s finish page shows its time in the owner\'s own clock, and the archive itself is not rewritten', () => {
  const p = oldProject(); p.install(); const dir = path.join(p.root, '.aether/chambers/2026-05-10-project-older-shell-era'); fs.writeFileSync(path.join(dir, 'CROWNED-ANTHILL.md'), '# Done\nFinished: 2026-12-25T19:50:31.896Z\n'); const bytes = sha(path.join(dir, 'CROWNED-ANTHILL.md'));
  const d = new Date('2026-12-25T19:50:31.896Z'); const two = (n) => String(n).padStart(2, '0'); const mine = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
  const card = p.colony(['card', 'chamber', '--id', 'older-shell-era']); assert.ok(card.includes(`Finished: ${mine}`), card); assert.doesNotMatch(card, /T19:50:31/); assert.equal(sha(path.join(dir, 'CROWNED-ANTHILL.md')), bytes);
});

test('a save point never writes an untracked settings file into git: its marker string is not reachable from the save-point ref', () => {
  const s = sandbox(); made.push(s.base); s.write('a.txt', 'a\n'); s.sh('git add . && git commit -qm one'); s.run(['setup']);
  s.write('.claude/settings.local.json', JSON.stringify({ env: { KEY: 'MARKER-SECRET-123' } }) + '\n'); s.write('.claude/settings.json', '{"tracked":"MARKER-TRACKED-456"}\n'); s.sh('git add -f .claude/settings.json && git commit -qm tracked-settings'); s.write('.claude/settings.json', '{"tracked":"MARKER-TRACKED-456","more":1}\n'); s.write('other/.claude/settings.local.json', '{"k":"MARKER-SECRET-123"}\n'); s.write('b.txt', 'b\n'); s.write('.claude/settings.json.before-aether', 'MARKER-SECRET-123\n'); s.write('.Claude/Settings.local.json', '{"k":"MARKER-SECRET-123"}\n');
  const m = s.run(['savepoint', 'make', '--job', 'j1']); assert.match(m.save_point, /^[0-9a-f]{40}$/);
  const files = s.sh('git ls-tree -r --name-only refs/aether/job-j1').toString(); assert.match(files, /b\.txt/, 'his other untracked work is in it'); assert.doesNotMatch(files, /settings\.local\.json|before-aether/i, 'the untracked settings files and their backups are not'); assert.match(files, /\.claude\/settings\.json/, 'a tracked settings file is');
  const hits = s.sh('git grep -c MARKER-SECRET-123 refs/aether/job-j1 || true').toString(); assert.equal(hits.trim(), '', 'the secret is in no object of the save point');
});
