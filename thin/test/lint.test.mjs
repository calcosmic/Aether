// The instruction files and the program must agree: every `colony …` call written in a command,
// playbook, helper definition or skill has to be one the program understands.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { lint, invocations, grants, grantOk, READ_ONLY_GRANTS } from '../lint.mjs';
import { here } from './helper.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'colony-lint-')); after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const root = path.join(here, '..');

test('every colony call in the shipped instruction files is understood by the program', () => {
  const r = lint(['commands', 'playbooks', 'agents', 'skills'].map((d) => path.join(root, d)));
  assert.ok(r.files >= 100, `read ${r.files} files`); assert.ok(r.calls >= 400, `found ${r.calls} calls, so the reader is really finding them`);
  assert.deepEqual(r.problems, []);
});

test('the check fails on a wrong verb, sub-verb, card or flag, and names the file and line', () => {
  fs.writeFileSync(path.join(tmp, 'bad.md'), ['Some prose about the colony state that is not a call.', '```bash', 'colony plan show --json', 'colony frobnicate now', 'colony plan explode', 'colony card not-a-card', 'colony spawn open --caste scout --tsk "x"', 'name=$(colony spawn name --caste builder --cuont 2)', 'colony check set --label tests -- npm test --weird-flag-of-npm', 'colony check run -- npm test', 'colony note add focus "text with --not-a-flag inside quotes"', '```', 'Inline `colony seal --dryy` here.'].join('\n'));
  const r = lint([tmp]); const text = r.problems.join('\n');
  assert.equal(r.problems.length, 8, text);
  for (const want of [/bad\.md:4 .*unknown verb "frobnicate"/, /bad\.md:5 .*unknown sub-verb "plan explode"/, /bad\.md:6 .*unknown card "not-a-card"/, /bad\.md:7 .*unknown flag --tsk/, /bad\.md:8 .*unknown flag --cuont/, /bad\.md:13 .*unknown flag --dryy/, /bad\.md:10 .*takes no command of its own/, /bad\.md:9 .*unknown sub-verb "check set"/]) assert.match(text, want);
  const cli = spawnSync('node', [path.join(root, 'lint.mjs'), tmp], { encoding: 'utf8' }); assert.equal(cli.status, 1); assert.match(cli.stdout, /8 not understood/);
});

test('the reader finds calls in code blocks, inline code and pipelines, and ignores plain sentences', () => {
  const found = invocations(['The colony program keeps records.', '`colony next --json`', '```', 'cat plan.json | colony plan save --file - --round 2', 'x=$(colony brief --text) && colony phase start 1', '```'].join('\n'));
  assert.deepEqual(found.map((f) => f.verb), ['next', 'plan', 'brief', 'phase']); assert.deepEqual(found[1].words, ['save', '--file', '-', '--round', '2']);
});

test('no command file may grant itself a shell command that the owner should be asked about', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'colony-lint-g-'));
  try {
    for (const [name, grant, bad] of [['a', 'Bash(colony:*)', true], ['b', 'Bash(colony check run:*)', true], ['c', 'Bash', true], ['d', 'Bash(git:*)', true], ['e', 'Bash(colony *)', true], ['f', 'Bash(colony card:*), Read, Bash(git log:*)', false], ['g', 'Bash(colony statusline:*)', false]]) {
      const dir = path.join(d, name); fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'x.md'), `---\ndescription: "x"\nallowed-tools: ${grant}\n---\n\nText.\n`);
      assert.equal(lint([dir]).problems.some((p) => /would let a command run/.test(p)), bad, grant);
    }
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('allowed-tools is read however it is written, and only the listed read-only looks may be granted to the shell', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'colony-lint-h-'));
  const flagged = (frontmatter) => { const dir = fs.mkdtempSync(path.join(d, 'c-')); fs.writeFileSync(path.join(dir, 'x.md'), frontmatter); return lint([dir]).problems.filter((p) => /would let a command run/.test(p)); };
  try {
    // Every way of writing the same grants is read the same.
    const want = ['Bash(git log:*)', 'Read', 'Bash(node:*)'];
    assert.deepEqual(grants('---\ndescription: x\nallowed-tools: Bash(git log:*), Read, Bash(node:*)\n---\nText'), want);
    assert.deepEqual(grants('---\r\ndescription: x\r\nallowed-tools: Bash(git log:*), Read, Bash(node:*)\r\n---\r\nText'), want, 'Windows line ends');
    assert.deepEqual(grants('---\nallowed-tools:\n  - Bash(git log:*)\n  - Read\n  - "Bash(node:*)"\nmodel: x\n---\n'), want, 'a list');
    assert.deepEqual(grants('---\r\nallowed-tools:\r\n- Bash(git log:*)\r\n- Read\r\n- Bash(node:*)\r\n---\r\n'), want, 'a list with Windows line ends');
    assert.deepEqual(grants('---\nallowed-tools: [Bash(git log:*), Read, "Bash(node:*)"]\n---\n'), want, 'an inline list');
    assert.deepEqual(grants('---\nallowed-tools: "Bash(git log:*), Read, Bash(node:*)"\n---\n'), want, 'a quoted line');
    assert.deepEqual(grants('---\nAllowed-Tools: Bash(git log:*), Read, Bash(node:*)\n---'), want, 'capital letters, no final line end');
    assert.deepEqual(grants('No front matter.\nallowed-tools: Bash\n'), []);
    for (const fm of ['---\nallowed-tools: Bash(node:*)\n---\n', '---\r\nallowed-tools: Bash(node:*)\r\n---\r\n', '---\nallowed-tools:\n  - Read\n  - Bash(node:*)\n---\n', '---\nallowed-tools: [Read, Bash(node:*)]\n---\n', '---\nallowed-tools: "Read, Bash(node:*)"\n---\n'])
      assert.equal(flagged(fm).length, 1, JSON.stringify(fm));
    // The list: each look passes in every spelling; nothing else does.
    for (const ok of READ_ONLY_GRANTS) for (const form of [`Bash(${ok})`, `Bash(${ok}:*)`, `Bash(${ok} *)`]) assert.equal(grantOk(form), true, form);
    assert.equal(grantOk('Bash(git status --short *)'), true, 'narrower than the list is fine');
    for (const bad of ['Bash', 'bash', 'Bash(*)', 'Bash()', 'Bash(bash -c:*)', 'Bash(bash -c *)', 'Bash(zsh:*)', 'Bash(zsh *)', 'Bash(sh -c:*)', 'Bash(node:*)', 'Bash(node *)', 'Bash(env:*)', 'Bash(env *)', 'Bash(git -c:*)', 'Bash(git -c core.pager=x log:*)',
      'Bash(git:*)', 'Bash(git *)', 'Bash(git -C:*)', 'Bash(git rev-parse:*)', 'Bash(git push:*)', 'Bash(colony:*)', 'Bash(colony *)', 'Bash(colony check run:*)', 'Bash(colony check:*)', 'Bash(colony c*)', 'Bash(grep:*)', 'Bash(find:*)', 'Bash(cat:*)', 'Bash(rm:*)',
      'Bash(ls* )', 'Bash(lsof:*)', 'Bash(git logx:*)', 'Bash(git log * && rm *)', 'Bash(git * log)', 'Bash(ls; rm:*)', 'Bash(git log:*', 'Bash git log'])
      assert.equal(grantOk(bad), false, bad);
    for (const bad of ['Bash(bash -c:*)', 'Bash(zsh:*)', 'Bash(node:*)', 'Bash(env:*)', 'Bash(git -c:*)']) assert.match(flagged(`---\nallowed-tools: Read, ${bad}\n---\n`)[0] || '', new RegExp('grant "' + bad.replace(/[()*]/g, '\\$&')), bad);
    assert.deepEqual(flagged('---\nallowed-tools: Bash(git log:*), Bash(colony card:*), Read\n---\n'), []);
    // Fails closed: entries run together with a space are still read one by one, and an unknown word is reported.
    assert.deepEqual(grants('---\nallowed-tools: Read Bash(node:*)\n---\n'), ['Read', 'Bash(node:*)']); assert.deepEqual(grants('---\nallowed-tools: Read Bash\n---\n'), ['Read', 'Bash']);
    assert.deepEqual(grants('---\nallowed-tools: Bash(git log --oneline *), Read\n---\n'), ['Bash(git log --oneline *)', 'Read'], 'a space inside brackets stays inside');
    for (const fm of ['Read Bash(node:*)', 'Read Bash', 'Read, Bash', 'ReadBash(node:*)', 'Read;Bash', 'Shell(node)', 'mcp__x__run', 'read', 'Bash(git log:*)Bash(node:*)', '*']) assert.ok(flagged(`---\nallowed-tools: ${fm}\n---\n`).length >= 1, fm);
    for (const t of ['Read', 'Glob', 'Grep', 'Agent', 'Task', 'Write', 'Edit', 'MultiEdit', 'NotebookEdit', 'AskUserQuestion', 'TodoWrite', 'WebSearch', 'WebFetch', 'Skill']) assert.equal(grantOk(t), true, t);
    for (const t of ['Bash', 'read', 'Shell', 'Computer', 'mcp__anything', 'Read Bash', 'Read Bash(node:*)', 'BashOutput', 'KillBash', '']) assert.equal(grantOk(t), false, t);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('two colony calls joined with ; in one shell command are flagged; one per line is not', () => {
  const j = invocations('```bash\ncolony note tune a --helped; colony note tune b --did-not\n```');
  assert.equal(j.length, 2); assert.ok(j.every((x) => x.joined));
  const ok = invocations('```bash\ncolony note tune a --helped\ncolony note tune b --did-not\n```');
  assert.equal(ok.length, 2); assert.ok(ok.every((x) => !x.joined));
});
