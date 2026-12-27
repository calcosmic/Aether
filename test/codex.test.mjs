// The Codex adapter: the same shared commands, helpers and skills laid for the Codex CLI (skills in .agents/skills, helpers in
// .codex/agents, hooks merged into .codex/hooks.json), recorded in one manifest and taken away again by the one restore script.
// Every test builds its own throwaway home; nothing real is touched and the real `codex` program is never run.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { here } from './helper.mjs';
import { toCodexWords, askToRefuse } from '../adapters/codex-words.mjs';

const thin = path.join(here, '..'); const made = []; after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const sha = (x) => createHash('sha256').update(x).digest('hex');
function picture(dir) {
  const out = {}; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const p = path.join(d, e.name); const st = fs.lstatSync(p); const rel = path.relative(dir, p);
    if (st.isSymbolicLink()) out[rel] = `link ${fs.readlinkSync(p)}`; else if (e.isDirectory()) { out[rel + '/'] = 'dir'; walk(p); } else out[rel] = `${sha(fs.readFileSync(p))} ${(st.mode & 0o7777).toString(8)} ${Math.floor(st.mtimeMs / 1000)}`; } };
  walk(dir); return out;
}
const HIS_HOOKS = '{\n  "hooks": {\n    "PreToolUse": [\n      { "matcher": "Bash", "hooks": [ { "type": "command", "command": "/usr/bin/true", "timeout": 5 } ] }\n    ],\n    "Stop": [ { "hooks": [ { "type": "command", "command": "echo his-stop" } ] } ]\n  },\n  "his_other_key": 7\n}\n';
function fakeHome({ hooks = HIS_HOOKS } = {}) {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'colony-codex-'))); made.push(base); const H = path.join(base, 'home');
  const w = (rel, text) => { const f = path.join(H, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); fs.utimesSync(f, new Date('2026-11-01T10:00:00Z'), new Date('2026-11-01T10:00:00Z')); };
  w('.codex/config.toml', '# his own codex settings\n'); w('.codex/agents/his-helper.toml', 'name = "his-helper"\ndescription = "his"\ndeveloper_instructions = "x"\n'); w('.agents/skills/his-skill/SKILL.md', '---\nname: his-skill\ndescription: "his"\n---\nhis\n'); w('.claude/settings.json', '{"his":"claude settings"}\n'); w('.local/bin/other', '#!/bin/sh\n');
  if (hooks !== null) w('.codex/hooks.json', hooks);
  return { base, H, colonyHome: path.join(H, '.local/share/aether-colony'), back: path.join(H, '.local/share/aether-colony-restore') };
}
const run = (args, opts = {}) => spawnSync('node', [path.join(thin, 'install.mjs'), ...args], { encoding: 'utf8', ...opts });
const installed = (h, extra = []) => { const r = run(['--personal', h.H, '--assistant', 'codex', ...extra]); assert.equal(r.status, 0, r.stderr + r.stdout); return JSON.parse(r.stdout); };
const names = (sub, ext) => fs.readdirSync(path.join(thin, sub)).filter((f) => f.endsWith(ext));
const manifest = (h) => JSON.parse(fs.readFileSync(path.join(h.colonyHome, 'codex-manifest.json'), 'utf8'));
const BANNED = /AskUserQuestion|subagent_type|run_in_background|\b(?:Agent|Task|Write|Edit|MultiEdit|NotebookEdit|Read|Grep|Glob|Bash)\s+tools?\b|\b(?:MultiEdit|NotebookEdit)\b/;

test('every shared command becomes a Codex skill, every helper a Codex helper file (and its -leaf copy), laid under the home and nowhere in .claude', () => {
  const h = fakeHome(); const res = installed(h); assert.equal(res.assistant, 'codex'); assert.equal(res.codex.left_alone_not_ours.length, 0);
  const commands = names('commands', '.md'); assert.ok(commands.length > 40);
  for (const c of commands) { const n = c.replace(/\.md$/, ''); const t = fs.readFileSync(path.join(h.H, '.agents/skills', n, 'SKILL.md'), 'utf8');
    assert.match(t, new RegExp(`^---\\nname: ${n}\\ndescription: ".+"\\n---\\n`), `${n} has the two front-matter lines a skill needs`); assert.ok(!/^allowed-tools:|^argument-hint:/m.test(t), `${n} carries no Claude-only front matter`);
    assert.match(fs.readFileSync(path.join(h.H, '.agents/skills', n, 'agents/openai.yaml'), 'utf8'), /allow_implicit_invocation: false/, `${n} only runs when typed`); }
  assert.ok(fs.existsSync(path.join(h.H, '.agents/skills/aether-lay-eggs/SKILL.md')), 'the one command that works in a folder Aether is not in yet');
  for (const s of fs.readdirSync(path.join(thin, 'skills'))) assert.ok(fs.existsSync(path.join(h.H, '.agents/skills', s, 'SKILL.md')), `${s} skill laid`);
  const helpers = names('agents', '.md'); const laid = fs.readdirSync(path.join(h.H, '.codex/agents')).filter((f) => f.startsWith('aether-')).sort();
  assert.deepEqual(laid, helpers.flatMap((f) => [f.replace(/\.md$/, '.toml'), f.replace(/\.md$/, '-leaf.toml')]).sort());
  const builder = fs.readFileSync(path.join(h.H, '.codex/agents/aether-builder.toml'), 'utf8'); assert.match(builder, /^name = "aether-builder"\ndescription = ".+"\ndeveloper_instructions = '''\n/); assert.match(builder, /\$colony-briefing/); assert.ok(!/^model\s*=|^tools\s*=|^color\s*=/m.test(builder), 'no Claude-only keys');
  const leaf = fs.readFileSync(path.join(h.H, '.codex/agents/aether-builder-leaf.toml'), 'utf8'); assert.match(leaf, /^name = "aether-builder-leaf"/); assert.match(leaf, /no tool for sending helpers/); assert.ok(!/\$colony-spawning/.test(leaf), 'a leaf copy is not told to send helpers');
  assert.match(fs.readFileSync(path.join(h.H, '.codex/agents/aether-scout.toml'), 'utf8'), /read-only helper: do not create, change or delete any file/, 'a helper without a write tool is told in words');
  assert.ok(!fs.existsSync(path.join(h.H, '.claude/commands')) && !fs.existsSync(path.join(h.H, '.claude/agents')), 'nothing written for Claude Code');
  for (const f of [...fs.readdirSync(path.join(h.H, '.codex/agents')).filter((x) => x.startsWith('aether-')).map((x) => `.codex/agents/${x}`), '.agents/skills/aether-build/SKILL.md', '.agents/skills/colony-briefing/SKILL.md']) assert.ok(!BANNED.test(fs.readFileSync(path.join(h.H, f), 'utf8')), `${f} has no Claude-only tool names`);
  assert.match(fs.readFileSync(path.join(h.H, '.agents/skills/aether-build/SKILL.md'), 'utf8'), /colony playbook build-prep --text --for codex/, 'a playbook it loads is loaded in Codex\'s wording');
  // every file laid is on the list, and every file on the list was laid
  const onList = Object.keys(manifest(h).files).sort(); const onDisk = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else onDisk.push(path.relative(h.H, p)); } };
  walk(path.join(h.H, '.agents')); walk(path.join(h.H, '.codex')); assert.deepEqual(onDisk.filter((f) => !/his-skill|his-helper|config\.toml|hooks\.json/.test(f)).sort(), onList);
});

test('the hooks are merged into .codex/hooks.json: his own entries and keys survive, ours are added once, in the shape Codex reads', () => {
  const h = fakeHome(); installed(h); const j = JSON.parse(fs.readFileSync(path.join(h.H, '.codex/hooks.json'), 'utf8')); const colony = path.join(h.colonyHome, 'bin/colony');
  assert.equal(j.his_other_key, 7); assert.deepEqual(j.hooks.Stop, [{ hooks: [{ type: 'command', command: 'echo his-stop' }] }]);
  assert.deepEqual(j.hooks.PreToolUse[0], { matcher: 'Bash', hooks: [{ type: 'command', command: '/usr/bin/true', timeout: 5 }] }, 'his entry is first and untouched');
  assert.deepEqual(j.hooks.PreToolUse[1], { matcher: 'Bash|apply_patch', hooks: [{ type: 'command', command: `${colony} guard --for codex`, timeout: 10 }] });
  assert.deepEqual(j.hooks.SessionStart, [{ hooks: [{ type: 'command', command: `${colony} card welcome --for codex` }] }]);
  assert.deepEqual(j.hooks.SubagentStart, [{ hooks: [{ type: 'command', command: `${colony} spawn hook start --for codex` }] }]); assert.deepEqual(j.hooks.SubagentStop, [{ hooks: [{ type: 'command', command: `${colony} spawn hook stop --for codex` }] }]);
  const again = picture(h.H); const second = installed(h); assert.equal(second.codex.laid, 0); assert.equal(second.codex.hooks_changed, false); assert.deepEqual(picture(h.H), again, 'a second install changes nothing');
  assert.equal(fs.readFileSync(path.join(h.H, '.codex/hooks.json'), 'utf8').split('guard --for codex').length, 2, 'ours is there exactly once');
});

test('with no hooks file there is none to disturb: one is made, and the way back removes it again', () => {
  const h = fakeHome({ hooks: null }); const before = picture(h.H); installed(h); assert.ok(fs.existsSync(path.join(h.H, '.codex/hooks.json')));
  const b = spawnSync('sh', [path.join(h.back, 'restore.sh')], { encoding: 'utf8' }); assert.equal(b.status, 0, b.stdout + b.stderr); assert.deepEqual(picture(h.H), before);
});

test('restore.sh leaves the home byte for byte as it was, including his hooks file and its time', () => {
  const h = fakeHome(); const before = picture(h.H); installed(h); assert.notDeepEqual(picture(h.H), before);
  const b = spawnSync('sh', [path.join(h.back, 'restore.sh')], { encoding: 'utf8' }); assert.equal(b.status, 0, b.stdout + b.stderr); assert.match(b.stdout, /Took away \d+ Codex Aether file/);
  assert.deepEqual(picture(h.H), before, 'the home is exactly as it was'); assert.equal(fs.readFileSync(path.join(h.H, '.codex/hooks.json'), 'utf8'), HIS_HOOKS);
});

test('a file he edited, and an entry he added to the hooks file since, are kept by an update and by the way back', () => {
  const h = fakeHome(); installed(h); const skill = path.join(h.H, '.agents/skills/aether-status/SKILL.md'); fs.appendFileSync(skill, '\nhis own line\n');
  const hf = path.join(h.H, '.codex/hooks.json'); const j = JSON.parse(fs.readFileSync(hf, 'utf8')); j.hooks.UserPromptSubmit = [{ hooks: [{ type: 'command', command: 'echo his-prompt' }] }]; fs.writeFileSync(hf, JSON.stringify(j, null, 2) + '\n');
  const up = installed(h, ['--update']); assert.deepEqual(up.codex.kept_changed_by_him, ['.agents/skills/aether-status/SKILL.md']); assert.match(fs.readFileSync(skill, 'utf8'), /his own line/);
  assert.equal(JSON.parse(fs.readFileSync(hf, 'utf8')).hooks.UserPromptSubmit[0].hooks[0].command, 'echo his-prompt');
  const b = spawnSync('sh', [path.join(h.back, 'restore.sh')], { encoding: 'utf8' }); assert.equal(b.status, 0, b.stdout + b.stderr); assert.match(b.stdout, /Left in place: .*aether-status/);
  const left = JSON.parse(fs.readFileSync(hf, 'utf8')); assert.ok(!JSON.stringify(left).includes('/bin/colony'), 'every Aether entry came out'); assert.equal(left.his_other_key, 7); assert.equal(left.hooks.UserPromptSubmit[0].hooks[0].command, 'echo his-prompt'); assert.deepEqual(left.hooks.Stop, [{ hooks: [{ type: 'command', command: 'echo his-stop' }] }]);
  assert.match(fs.readFileSync(skill, 'utf8'), /his own line/, 'his edit is still there'); assert.ok(!fs.existsSync(path.join(h.H, '.agents/skills/aether-build')), 'untouched ones are gone');
});

test('a helper file of another Aether with the same name stops the install, unchanged; --retire-old-ant moves it and restore.sh puts it back', () => {
  const h = fakeHome(); const old = 'name = "aether-builder"\ndescription = "older"\ndeveloper_instructions = "old builder"\n'; fs.writeFileSync(path.join(h.H, '.codex/agents/aether-builder.toml'), old);
  const before = picture(h.H); const r = run(['--personal', h.H, '--assistant', 'codex']); assert.equal(r.status, 1); assert.match(r.stderr, /same name as Aether's new helpers/); assert.match(r.stderr, /--retire-old-ant/); assert.deepEqual(picture(h.H), before, 'not a byte changed');
  const ok = installed(h, ['--retire-old-ant']); assert.deepEqual(ok.retired_old_helpers.files, ['.codex/agents/aether-builder.toml']); assert.match(fs.readFileSync(path.join(h.H, '.codex/agents/aether-builder.toml'), 'utf8'), /developer_instructions = '''/);
  const b = spawnSync('sh', [path.join(h.back, 'restore.sh')], { encoding: 'utf8' }); assert.equal(b.status, 0, b.stdout + b.stderr); assert.deepEqual(picture(h.H), before, 'the older file is back, byte for byte, and everything else as it was');
});

test('a home already cut over for Claude Code gets the Codex layer added, and the one restore script takes both away', () => {
  const h = fakeHome(); const before = picture(h.H); const c = run(['--personal', h.H]); assert.equal(c.status, 0, c.stderr); assert.ok(fs.existsSync(path.join(h.H, '.claude/commands/aether-status.md')));
  installed(h); assert.ok(fs.existsSync(path.join(h.H, '.agents/skills/aether-status/SKILL.md'))); assert.ok(fs.existsSync(path.join(h.H, '.claude/agents/aether-colony/aether-builder.md')));
  const b = spawnSync('sh', [path.join(h.back, 'restore.sh')], { encoding: 'utf8' }); assert.equal(b.status, 0, b.stdout + b.stderr); assert.deepEqual(picture(h.H), before, 'both layers gone, the home as it was');
});

test('with no --assistant flag the install is the Claude Code one, exactly: nothing for Codex is written; "claude" is the same; anything else is refused', () => {
  const a = fakeHome(); const b = fakeHome(); const ra = run(['--personal', a.H]); const rb = run(['--personal', b.H, '--assistant', 'claude']); assert.equal(ra.status, 0, ra.stderr); assert.equal(rb.status, 0, rb.stderr);
  for (const h of [a, b]) { assert.ok(!fs.existsSync(path.join(h.H, '.agents/skills/aether-status')), 'no Codex skills'); assert.ok(!fs.existsSync(path.join(h.H, '.codex/agents/aether-builder.toml'))); assert.ok(!fs.existsSync(path.join(h.colonyHome, 'codex-manifest.json'))); assert.equal(fs.readFileSync(path.join(h.H, '.codex/hooks.json'), 'utf8'), HIS_HOOKS); assert.ok(!fs.existsSync(path.join(h.back, 'remove-codex.mjs'))); assert.ok(!/remove-codex|codex-manifest/.test(fs.readFileSync(path.join(h.back, 'restore.sh'), 'utf8'))); }
  const tree = (h) => Object.fromEntries(Object.entries(picture(h.H)).filter(([k]) => /^\.claude\/(agents|commands|skills)\//.test(k) && !/lay-eggs|aether-update/.test(k)).map(([k, v]) => [k, /^\.claude\/commands\//.test(k) ? 'file' : v.split(' ').slice(0, 2).join(' ')])); // a command names the home's own launcher, so only its place is compared
  assert.deepEqual(tree(a), tree(b), 'the same shared copy either way'); assert.ok(Object.keys(tree(a)).length > 100);
  const bad = run(['--personal', fakeHome().H, '--assistant', 'opencode']); assert.equal(bad.status, 1); assert.match(bad.stderr, /must be claude or codex/);
  const proj = run([fakeHome().H, '--home', path.join(fakeHome().base, 'colony'), '--assistant', 'codex']); assert.equal(proj.status, 1); assert.match(proj.stderr, /aether-lay-eggs/);
});

// ---- the words ---------------------------------------------------------------------------------------------------------
test('the one word table: the question box, sending a helper and the edit tools are said the Codex way; shared files are not rewritten', () => {
  const t = toCodexWords('Ask them in one AskUserQuestion call. Send it (Agent tool, `subagent_type="aether-scout"`, `run_in_background: true`) and use the Read, Glob and Grep tools, or the Write tool. See /aether-go.');
  assert.ok(!BANNED.test(t), t); assert.match(t, /numbered list in chat/); assert.match(t, /`spawn_agent` tool/); assert.match(t, /agent_type="aether-scout"/); assert.match(t, /wait_agent/); assert.match(t, /`apply_patch`/); assert.match(t, /\$aether-go/);
  const claude = names('playbooks', '.md').map((f) => fs.readFileSync(path.join(thin, 'playbooks', f), 'utf8')).join('\n'); assert.match(claude, /AskUserQuestion/); assert.match(claude, /subagent_type/); assert.match(claude, /Agent tool/, 'what Claude Code reads still has its own words');
});

test('colony playbook <name> --text --for codex has no Claude-only tool names, for every playbook and every command; without the flag nothing changes', () => {
  const h = fakeHome(); installed(h); const env = { ...process.env, AETHER_COLONY_HOME: h.colonyHome, HOME: path.join(h.base, 'fakehome') }; fs.mkdirSync(env.HOME, { recursive: true }); const bin = path.join(h.colonyHome, 'bin/colony.mjs'); const cwd = h.base;
  const call = (n, extra) => ({ text: spawnSync('node', [bin, 'playbook', n, '--text', ...extra], { env, cwd, encoding: 'utf8' }).stdout });
  const all = [...names('playbooks', '.md').map((f) => f.replace(/\.md$/, '')), ...names('commands', '.md').map((f) => f.replace(/\.md$/, ''))]; let sawClaude = 0;
  for (const n of all) { const c = call(n, ['--for', 'codex']); assert.ok(typeof c.text === 'string' && c.text.length > 50, `${n} read`); assert.ok(!BANNED.test(c.text), `${n} still has a Claude-only tool name: ${(BANNED.exec(c.text) || [])[0]}`); const plain = call(n, []); if (BANNED.test(plain.text)) sawClaude++; }
  assert.ok(sawClaude > 10, 'without --for codex the text is the shared one, Claude words and all');
  const b = call('build-prep', ['--for', 'codex']); assert.match(b.text, /--for codex/); assert.ok(call('build-prep', []).text.trimEnd().endsWith(fs.readFileSync(path.join(thin, 'playbooks/build-prep.md'), 'utf8').trimEnd()), 'without the flag it is the shared file, unchanged');
});

// ---- the guard ---------------------------------------------------------------------------------------------------------
test('the guard on Codex can only allow or refuse: an "ask" becomes a refusal with the same reason, in one small place', () => {
  const ask = JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: 'This writes outside the project.' }, stop: 'outside' });
  const out = JSON.parse(askToRefuse(ask)); assert.equal(out.hookSpecificOutput.permissionDecision, 'deny'); assert.match(out.hookSpecificOutput.permissionDecisionReason, /^This writes outside the project\. /); assert.ok(!('stop' in out)); assert.equal(askToRefuse(''), '');
  const h = fakeHome(); installed(h); const env = { ...process.env, AETHER_COLONY_HOME: h.colonyHome, HOME: path.join(h.base, 'fakehome') }; fs.mkdirSync(env.HOME, { recursive: true }); const bin = path.join(h.colonyHome, 'bin/colony.mjs');
  const project = path.join(h.base, 'proj'); fs.mkdirSync(path.join(project, '.colony'), { recursive: true }); fs.writeFileSync(path.join(project, '.colony/project.json'), '{}\n'); fs.writeFileSync(path.join(h.colonyHome, 'registry.json'), JSON.stringify({ projects: [{ path: fs.realpathSync(project) }] })); const plain = path.join(h.base, 'plain'); fs.mkdirSync(plain);
  const input = (cwd, command) => JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd }); const call = (args, cwd, command) => spawnSync('node', [bin, ...args], { env: { ...env, COLONY_SCRATCH_DIRS: '' }, cwd, input: input(cwd, command), encoding: 'utf8' }).stdout.trim();
  const cmd = 'cp notes.txt /etc/aether-test-target.txt';
  const claude = JSON.parse(call(['guard'], project, cmd)); assert.equal(claude.hookSpecificOutput.permissionDecision, 'ask', 'Claude Code still gets its question');
  const codex = JSON.parse(call(['guard', '--for', 'codex'], project, cmd)); assert.equal(codex.hookSpecificOutput.permissionDecision, 'deny'); assert.match(codex.hookSpecificOutput.permissionDecisionReason, /outside the project/); assert.ok(!/"ask"/.test(JSON.stringify(codex)));
  assert.equal(call(['guard', '--for', 'codex'], project, 'ls'), '', 'an ordinary command is simply allowed');
  assert.equal(call(['guard', '--for', 'codex'], plain, cmd), '', 'a folder with no Aether project in it is left alone (the hook is wired for the whole machine)');
});

// ---- the three gaps found by the real run --------------------------------------------------------------------------------------------
function guardRig() {
  const h = fakeHome(); installed(h); const env = { ...process.env, AETHER_COLONY_HOME: h.colonyHome, HOME: path.join(h.base, 'fakehome'), COLONY_SCRATCH_DIRS: '' }; fs.mkdirSync(env.HOME, { recursive: true }); const bin = path.join(h.colonyHome, 'bin/colony.mjs');
  const mk = (name, registered) => { const d = fs.realpathSync(fs.mkdirSync(path.join(h.base, name), { recursive: true }) || path.join(h.base, name)); fs.mkdirSync(path.join(d, '.colony'), { recursive: true }); fs.writeFileSync(path.join(d, '.colony/project.json'), '{}\n'); return { d, registered }; };
  const mine = mk('mine'); const stranger = mk('stranger'); fs.writeFileSync(path.join(h.colonyHome, 'registry.json'), JSON.stringify({ projects: [{ path: mine.d }] }));
  const call = (args, cwd, input) => spawnSync('node', [bin, ...args], { env, cwd, input: typeof input === 'string' ? input : JSON.stringify({ cwd, ...input }), encoding: 'utf8' }).stdout.trim();
  return { h, mine: mine.d, stranger: stranger.d, call, bin, env };
}
const patch = (...lines) => ['*** Begin Patch', ...lines, '*** End Patch'].join('\n');
test('gap 1: an edit through apply_patch is checked like Claude\'s Edit/Write: outside the project and a hand edit of the records are refused, an unreadable patch is refused', () => {
  const { mine, call } = guardRig(); const g = (command) => call(['guard', '--for', 'codex'], mine, { tool_name: 'apply_patch', tool_input: { command } });
  assert.equal(g(patch('*** Add File: src/new.js', '+x')), '', 'inside the project: allowed');
  assert.equal(g(patch('*** Add File: .colony/inbox/task.txt', '+x')), '', 'the working folders instructions write into are allowed');
  for (const p of [patch('*** Update File: /etc/aether-test.txt', '@@', '-a', '+b'), patch('*** Add File: ../escape.txt', '+x'), patch('*** Update File: a.js', '*** Move to: /etc/moved.js'), patch('*** Add File: ok.js', '+x', '*** Delete File: /etc/gone.txt'), patch('*** Add File: .colony/events.jsonl', '+x'), patch('*** Add File: .git/hooks/pre-commit', '+x')]) { const out = JSON.parse(g(p)); assert.equal(out.hookSpecificOutput.permissionDecision, 'deny', p); assert.ok(out.hookSpecificOutput.permissionDecisionReason.length > 30); }
  for (const p of ['', 'not a patch', '*** Begin Patch\n*** End Patch', '*** Begin Patch\n*** Add File: a.js\n+x']) assert.equal(JSON.parse(g(p)).hookSpecificOutput.permissionDecision, 'deny', `unreadable: ${JSON.stringify(p)}`);
});
test('gap 2: on Codex the hooks act only inside a project on Aether\'s own list: a folder that merely has a .colony folder gets nothing', () => {
  const { mine, stranger, call } = guardRig(); const cmd = 'cp a.txt /etc/aether-test-target.txt'; const hook = (cwd) => ({ hook_event_name: 'SessionStart', source: 'startup', agent_type: 'aether-builder', agent_id: 'x1' });
  assert.match(call(['guard', '--for', 'codex'], mine, { tool_name: 'Bash', tool_input: { command: cmd } }), /"deny"/);
  assert.equal(call(['guard', '--for', 'codex'], stranger, { tool_name: 'Bash', tool_input: { command: cmd } }), '', 'a folder with a .colony but not on the list: nothing');
  assert.equal(call(['guard', '--for', 'codex'], stranger, { tool_name: 'apply_patch', tool_input: { command: patch('*** Add File: /etc/x', '+x') } }), '');
  assert.match(call(['card', 'welcome', '--for', 'codex'], mine, hook(mine)) + 'x', /x$/); // runs (prints its card or nothing for a bare project) without failing
  assert.equal(call(['card', 'welcome', '--for', 'codex'], stranger, hook(stranger)), '');
  call(['spawn', 'hook', 'start', '--for', 'codex'], stranger, { hook_event_name: 'SubagentStart', agent_type: 'aether-builder', agent_id: 'zz' }); assert.ok(!fs.existsSync(path.join(stranger, '.colony/events.jsonl')) && !fs.existsSync(path.join(stranger, '.colony/spawns.json')), 'no record is written there');
});
test('gap 3: a shell command on the shipped "ask first" list (push, publish, deploy, spend, delete for good) is refused on Codex with a plain reason; ordinary commands are not', () => {
  const { mine, stranger, call } = guardRig(); const g = (command, cwd = mine) => call(['guard', '--for', 'codex'], cwd, { tool_name: 'Bash', tool_input: { command } });
  for (const c of ['git push', 'git push origin main', 'npm publish', 'rm -rf build', 'sudo ls', 'cd x && git push --force', 'ls; gh release create v1', 'FOO=1 terraform apply', 'aws s3 rm s3://b', 'stripe charges create']) { const out = JSON.parse(g(c)); assert.equal(out.hookSpecificOutput.permissionDecision, 'deny', c); assert.match(out.hookSpecificOutput.permissionDecisionReason, /needs the owner's yes first/); }
  for (const c of ['git status', 'git log --oneline', 'git commit -m "push the button"', 'npm test', 'colony card status', 'echo git push', 'ls -la']) assert.equal(g(c), '', c);
  assert.equal(g('git push', stranger), '', 'not an Aether project: left alone');
});
test('the words: a card or playbook under --for codex names commands $aether-x, and a helper file says which tool names are Claude\'s', () => {
  assert.equal(toCodexWords('Run colony card status 2 and /aether-go'), 'Run colony card status --for codex 2 and $aether-go');
  const h = fakeHome(); installed(h); assert.match(fs.readFileSync(path.join(h.H, '.codex/agents/aether-scout.toml'), 'utf8'), /Here you look with the shell: plain `rg`, `rg --files`, `cat` and `sed -n` are allowed and expected/);
});

// ---- found in the real Codex run of 27 December: helpers said they could not read files --------------------------------------------
// Two causes. The laid text still told them "never the shell" and "you have no shell" (true in Claude Code, where there are Read, Grep
// and Glob tools; on Codex the shell is the only way to look), and the safety check itself turned a helper's `rg` and `cat` back.
const CLAUDE_ONLY = /You have no shell|never the shell|Never use shell|\bGlob\b|\bGrep\b|Read reads|\bClaude\b|(?:^|[\s`(“"'])\/aether-[a-z]/m;
const laidFiles = (h) => { const out = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/aether-|colony-/.test(path.relative(h.H, p))) out.push(p); } }; walk(path.join(h.H, '.agents/skills')); walk(path.join(h.H, '.codex/agents')); return out; };
test('no laid Codex file tells a helper to keep off the shell, names a Claude-only way of looking, or names a /aether- command', () => {
  const h = fakeHome(); installed(h); const files = laidFiles(h); assert.ok(files.length > 150, `${files.length} laid files read`);
  for (const f of files) { const t = fs.readFileSync(f, 'utf8'); const m = CLAUDE_ONLY.exec(t); assert.ok(!m, `${path.relative(h.H, f)}: "${m && t.slice(Math.max(0, m.index - 60), m.index + 60).replace(/\n/g, ' ')}"`); assert.ok(!BANNED.test(t), `${path.relative(h.H, f)}: ${(BANNED.exec(t) || [])[0]}`); }
  const shared = names('agents', '.md').map((f) => fs.readFileSync(path.join(thin, 'agents', f), 'utf8')).join('\n'); assert.match(shared, /never the shell/); assert.match(shared, /You have no shell/, 'what Claude Code reads still says its own rule');
  const scout = fs.readFileSync(path.join(h.H, '.codex/agents/aether-scout.toml'), 'utf8'); assert.match(scout, /Your shell is for looking only/); assert.match(scout, /read-only helper/);
  assert.match(fs.readFileSync(path.join(h.H, '.codex/agents/aether-builder.toml'), 'utf8'), /`rg --files <folder>` finds files, `rg <words> <folder>` searches/);
});
test('on Codex a helper\'s plain look in the shell is allowed (it has no other way to read); a raw test run is still turned back; Claude Code is unchanged', () => {
  const { mine, call } = guardRig(); const as = (flags, command, agent_type = 'aether-scout') => call(['guard', ...flags], mine, { tool_name: 'Bash', tool_input: { command }, agent_type });
  for (const c of ['cat add.js', 'rg subtract src', 'rg --files src', 'sed -n 1,40p add.js', 'rg ^ README.md', 'head -20 add.js', 'wc -l add.js', 'git show HEAD:add.js']) { assert.equal(as(['--for', 'codex'], c), '', `Codex helper: ${c}`); assert.match(as([], c), /Helpers look with tools, not the shell/, `Claude Code helper is still turned back: ${c}`); }
  for (const c of ['find . -name x -exec touch {} +', 'fd x -x touch', "awk 'BEGIN{system(\"id\")}'", 'sed -i s/a/b/ add.js', "sed -n '1e id' add.js", 'sed s/a/b/ add.js', 'rg --pre ./run.sh x', "rg '--pre' ./run.sh x", 'rg "--pre=./run.sh" x', 'sed -n 1p -f s.sed add.js', 'git --no-pager -C /elsewhere log', 'git -C /elsewhere log', 'git -c core.pager=id log', 'git --git-dir=/x status']) { const out = JSON.parse(as(['--for', 'codex'], c)); assert.equal(out.hookSpecificOutput.permissionDecision, 'deny', c); assert.match(out.hookSpecificOutput.permissionDecisionReason, /plain looks only/, c); }
  assert.equal(call(['guard', '--for', 'codex'], mine, { tool_name: 'Bash', tool_input: { command: 'find . -name x' } }), '', 'the owner\'s own chat (no helper type) is not turned back');
  for (const c of ['git -C sub push', 'git -c a=b push origin main', 'git --git-dir=.git push', 'git --no-pager -C x push --force']) assert.match(call(['guard', '--for', 'codex'], mine, { tool_name: 'Bash', tool_input: { command: c } }), /needs the owner's yes first/, c);
  for (const c of ['git -C sub status', 'git --no-pager log']) assert.equal(call(['guard', '--for', 'codex'], mine, { tool_name: 'Bash', tool_input: { command: c } }), '', c);
  for (const c of ['npm test', 'node --test add.test.js']) { const out = JSON.parse(as(['--for', 'codex'], c, 'aether-builder')); assert.equal(out.hookSpecificOutput.permissionDecision, 'deny', c); assert.match(out.hookSpecificOutput.permissionDecisionReason, /colony check run --only tests/); }
  const typed = JSON.parse(as(['--for', 'codex'], "python3 - <<'EOF'\nprint(1)\nEOF")); assert.equal(typed.hookSpecificOutput.permissionDecision, 'deny'); assert.ok(!CLAUDE_ONLY.test(typed.hookSpecificOutput.permissionDecisionReason) && !BANNED.test(typed.hookSpecificOutput.permissionDecisionReason), typed.hookSpecificOutput.permissionDecisionReason);
  assert.match(as(['--for', 'codex'], 'cat notes.txt > /etc/aether-test-target.txt'), /"deny"/, 'a look that also writes outside is still refused');
});
test('the Codex set-up script draws its screen in Codex\'s words, and its fallback line really prints $aether-status', () => {
  const { h, env } = guardRig(); const eggs = path.join(h.colonyHome, 'bin/aether-lay-eggs-codex'); const fresh = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'colony-eggs-'))); made.push(fresh);
  const r = spawnSync('sh', [eggs], { env, cwd: fresh, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /Aether is set up here/); assert.match(r.stdout, /\$aether-init/); assert.ok(!CLAUDE_ONLY.test(r.stdout), r.stdout);
  const line = fs.readFileSync(eggs, 'utf8').split('\n').find((l) => l.includes('could not be drawn')); const said = spawnSync('sh', ['-c', line.slice(line.indexOf('echo "'))], { encoding: 'utf8' }).stdout; assert.match(said, /type \$aether-status\./, said);
});
test('every screen drawn with --for codex, and the next-step answer, names $aether- commands and never Claude', () => {
  const { h, mine, bin, env } = guardRig(); const out = (args, cwd = mine) => spawnSync('node', [bin, ...args], { env, cwd, encoding: 'utf8' }).stdout;
  const cards = /Cards: (.+)/.exec(out(['help']))[1].split(', ').filter((n) => n !== 'welcome'); assert.ok(cards.length > 30, `${cards.length} cards`); let slashSeen = 0;
  for (const n of cards) { const t = out(['card', n, '--for', 'codex']); const m = CLAUDE_ONLY.exec(t); assert.ok(!m, `card ${n}: "${m && t.slice(Math.max(0, m.index - 50), m.index + 50).replace(/\n/g, ' ')}"`); if (/(?:^|[\s`(“"'])\/aether-[a-z]/m.test(out(['card', n]))) slashSeen++; }
  assert.ok(slashSeen > 5, 'without the flag the same cards name /aether- commands, so the check above can fail');
  const next = out(['next', '--for', 'codex']); assert.ok(next.length > 20 && JSON.parse(next)); assert.ok(!CLAUDE_ONLY.test(next), next); assert.match(out(['next']), /\/aether-/);
  assert.equal(toCodexWords('run `colony card status` then `colony next`.'), 'run `colony card status --for codex` then `colony next --for codex`.');
});

// ---- tightening ----------------------------------------------------------------------------------------------------------------------
test('tightening: indented patch headers are read; an unknown "*** " line refuses the patch; Codex\'s own settings and laid skills are protected', () => {
  const { mine, call } = guardRig(); const g = (command) => call(['guard', '--for', 'codex'], mine, { tool_name: 'apply_patch', tool_input: { command } }); const denied = (command) => JSON.parse(g(command)).hookSpecificOutput.permissionDecision === 'deny';
  assert.ok(denied('*** Begin Patch\n   *** Update File: /etc/hosts\n@@\n-a\n+b\n*** End Patch'), 'an indented header is still read, and the outside path refused');
  assert.ok(denied('  *** Begin Patch\n  *** Add File: ok.js\n+x\n  *** Rename File: a -> /etc/b\n  *** End Patch'), 'a "*** " line that is not a known marker refuses the whole patch');
  assert.equal(g('*** Begin Patch\n  *** Add File: fine.js\n+x\n*** End of File\n*** End Patch'), '');
  for (const f of ['.codex/config.toml', '.codex/hooks.json', '.codex/agents/aether-builder.toml', '.agents/skills/aether-build/SKILL.md', 'sub/.codex/hooks.json']) assert.ok(denied(patch(`*** Add File: ${f}`, '+x')), f);
  const b = (command) => call(['guard', '--for', 'codex'], mine, { tool_name: 'Bash', tool_input: { command } });
  assert.match(b('echo hi >> .codex/hooks.json'), /"deny"/); assert.match(b('cp x .agents/skills/a/SKILL.md'), /"deny"/); assert.equal(b('cat .codex/hooks.json'), '', 'only a write is refused');
});
test('tightening: a project is recognised from any folder above it, even inside an unlisted folder that has its own .colony', () => {
  const { mine, call } = guardRig(); const inner = path.join(mine, 'vendor/pkg'); fs.mkdirSync(path.join(inner, '.colony'), { recursive: true }); fs.writeFileSync(path.join(inner, '.colony/project.json'), '{}\n');
  assert.match(call(['guard', '--for', 'codex'], inner, { tool_name: 'Bash', tool_input: { command: 'git push' } }), /"deny"/, 'the listed parent is not hidden by the nested folder');
});
test('tightening: the ask-first list sees through "&", doubled spaces, brackets and "!"; redirections are not separators; a shell command carrying a patch is refused', () => {
  const { mine, call } = guardRig(); const b = (command) => call(['guard', '--for', 'codex'], mine, { tool_name: 'Bash', tool_input: { command } });
  for (const c of ['ls & git push', 'git   push', '(git push)', '{ git push; }', '! git push', 'echo a &&git push origin', 'true&git push', 'ls 2>&1 | git push']) assert.match(b(c), /needs the owner's yes first/, c);
  for (const c of ['ls 2>&1', 'npm test &> out.log', 'git status 2>&1 | head']) assert.equal(b(c), '', c);
  for (const c of ['apply_patch <<EOF\n*** Begin Patch\n*** End Patch\nEOF', "echo '*** Begin Patch' > p.txt"]) assert.match(b(c), /edit tool \(apply_patch\) directly/, c);
});

test('tightening: the protected settings are matched in any letter case and through a link; a write that names the .codex or .agents folder is refused', () => {
  const { mine, call } = guardRig(); const g = (command) => JSON.parse(call(['guard', '--for', 'codex'], mine, { tool_name: 'apply_patch', tool_input: { command } }) || '{"hookSpecificOutput":{"permissionDecision":"allow"}}').hookSpecificOutput.permissionDecision;
  for (const f of ['.Codex/hooks.json', '.CODEX/Config.TOML', '.Agents/Skills/x/SKILL.md', '.codex/AGENTS/a.toml']) assert.equal(g(patch(`*** Add File: ${f}`, '+x')), 'deny', f);
  fs.symlinkSync(path.join(mine, '.codex'), path.join(mine, 'innocent'), 'dir'); fs.mkdirSync(path.join(mine, '.codex'), { recursive: true });
  assert.equal(g(patch('*** Add File: innocent/hooks.json', '+x')), 'deny', 'a link that leads into .codex is followed');
  const b = (command) => call(['guard', '--for', 'codex'], mine, { tool_name: 'Bash', tool_input: { command } });
  for (const c of ['touch .codex', 'mkdir -p .agents/x', 'echo x > .Codex/anything', 'rm -r .agents', 'mv .codex/ elsewhere']) assert.match(b(c), /Codex's own settings/, c);
  for (const c of ['ls .codex', 'cat .agents/skills/a/SKILL.md', 'touch notes.codex.txt']) assert.equal(b(c), '', c);
});
