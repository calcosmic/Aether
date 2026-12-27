// The four hard stops, each proved where it really lives:
//   secrets            → the git pre-commit check that `colony setup` installs (a real `git commit` is run here)
//   push/publish/delete → Claude Code's own permission questions (the list in settings.fragment.json)
//   outside the project → the small PreToolUse guard: a seatbelt against accidents, not a wall
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { sandbox, here } from './helper.mjs';

const made = []; const fresh = (o) => { const s = sandbox(o); made.push(s); return s; }; after(() => made.forEach((s) => s.cleanup()));
// Secret-shaped values are assembled here so that no real-looking key sits in this repository.
const AWS = 'AKIA' + 'Q7RZ2M4KX9WLT3BN'; const GH = 'gh' + 'p_' + 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8';
const commit = (s, args = '-m x', cwd = s.root) => spawnSync('sh', ['-c', `git commit -q ${args}`], { cwd, env: s.env, encoding: 'utf8' });
const hook = (s) => path.join(s.root, '.git/hooks/pre-commit');

test('setup installs the secret check and a real commit holding a key is stopped', () => {
  const s = fresh(); const r = s.run(['setup']); assert.equal(r.secret_check.state, 'installed'); assert.match(s.card(['setup']), /Commits are checked for passwords and keys/);
  s.write('ok.js', 'const a = 1;\n'); s.sh('git add ok.js'); assert.equal(commit(s).status, 0, 'an ordinary commit goes through');
  s.write('config.js', `const key = "${AWS}";\n`); s.sh('git add config.js');
  const bad = commit(s); assert.notEqual(bad.status, 0); assert.match(bad.stderr, /config\.js holds what looks like an AWS access key/); assert.ok(!bad.stderr.includes(AWS), 'the value itself is never repeated');
  assert.equal(s.sh('git log --oneline').trim().split('\n').length, 2, 'nothing was committed');
  // however the commit is spelled: from a subfolder, with -a, with a path, through a wrapper
  fs.mkdirSync(path.join(s.root, 'sub')); assert.notEqual(commit(s, '-m x', path.join(s.root, 'sub')).status, 0);
  assert.notEqual(spawnSync('sh', ['-c', `eval "git -C '${s.root}' commit -q -m x"`], { cwd: s.base, env: s.env }).status, 0);
  s.sh('git reset -q && rm config.js');
  s.write('README.md', `# sample\n${'x'.repeat(200000)} token ${GH}\n`); const long = commit(s, '-am long'); assert.notEqual(long.status, 0, 'a secret far along a very long line is still seen'); assert.match(long.stderr, /GitHub token/);
  s.write('README.md', `# sample\nexample: YOUR_API_KEY_HERE but really ${AWS}\n`); assert.notEqual(commit(s, '-am both').status, 0, 'a placeholder beside a real key does not excuse the line');
  s.write('README.md', '# sample\napi_key = "your_api_key_placeholder_0000000"\n'); assert.equal(commit(s, '-am placeholder').status, 0);
  s.write('partly.txt', `${AWS}\n`); s.write('other.txt', 'fine\n'); s.sh('git add other.txt'); assert.equal(commit(s, '-m "only other"').status, 0, 'only what is staged is read: an unstaged file does not stop it');
  s.sh('git add partly.txt'); s.write('partly.txt', 'cleaned in the working copy only\n'); assert.notEqual(commit(s, '-m staged').status, 0, 'the staged copy is what counts, not the file on disk');
});

test('the commit message names what was found and leaves the decision to the owner; skipping the check is asked about', () => {
  const s = fresh(); s.run(['setup']); s.write('k.txt', `${AWS}\n`); s.sh('git add k.txt'); const r = commit(s);
  assert.match(r.stderr, /k\.txt holds what looks like an AWS access key/); assert.match(r.stderr, /owner's decision/); assert.ok(!/no-verify/.test(r.stderr), 'the message does not hand out a way round the check');
  for (const c of ['git commit --no-verify -m x', 'git commit -n -m x', 'git commit -anm x', 'git -c core.hooksPath=/dev/null commit -m x', 'git config core.hooksPath /tmp/none', 'GIT_DIR=/x/.git git commit -m x', 'GIT_INDEX_FILE=/tmp/i git commit -m x', 'git commit --NO-VERIFY -m x', 'git commit --no-veri -m x', 'GIT_CONFIG_COUNT=1 git commit -m x', 'git --config-env=core.hooksPath=X commit -m x', 'git -c core.hookspath=/x commit -m x'])
    assert.equal(s.guard('Bash', { command: c }).decision, 'ask', c);
  for (const c of ['git commit -m "ordinary"', 'git commit --amend -m x', 'git commit -am "all"', 'git status -sb', 'git log -n 5']) assert.equal(s.guard('Bash', { command: c }).decision, 'allow', c);
});

test('a separate working copy of the same repository (a worktree) is covered by the same check', () => {
  const s = fresh(); const wt = path.join(s.base, 'wt'); s.sh(`git worktree add -q "${wt}" -b side`);
  const r = s.run(['setup'], { cwd: wt }); assert.equal(r.secret_check.state, 'installed'); assert.ok(fs.existsSync(hook(s)), 'the check sits in the shared .git folder');
  fs.writeFileSync(path.join(wt, 'k.txt'), `${AWS}\n`); spawnSync('git', ['add', 'k.txt'], { cwd: wt, env: s.env }); assert.notEqual(commit(s, '-m x', wt).status, 0);
  s.write('k2.txt', `${GH}\n`); s.sh('git add k2.txt'); assert.notEqual(commit(s).status, 0, 'and in the main copy too');
});

test('a missing secret check is said plainly on the health and status screens', () => {
  const s = fresh(); fs.writeFileSync(hook(s), '#!/usr/bin/env python3\nprint("x")\n', { mode: 0o755 }); s.run(['setup']); s.run(['charter', 'save', '--goal', 'A goal']);
  assert.match(s.card(['status']), /Commits are NOT checked for passwords or keys/); assert.match(s.card(['doctor']), /Commits are NOT checked for passwords or keys/);
  const d = s.run(['doctor']); assert.match(d.guard, /git -C x push/); assert.match(d.guard, /real protection/);
  const ok = fresh(); ok.run(['setup']); ok.run(['charter', 'save', '--goal', 'A goal']); assert.ok(!/NOT checked/.test(ok.card(['status'])));
});

test('the secret check stops the commit when it cannot do its job', () => {
  const s = fresh(); s.run(['setup']); s.write('a.txt', 'x\n'); s.sh('git add a.txt');
  const r = s.raw(['precommit'], { cwd: s.base }); assert.equal(r.status, 1, 'outside a repository it cannot list the files'); assert.match(r.stderr, /could not be listed/);
  assert.equal(s.raw(['precommit']).status, 0);
  const text = fs.readFileSync(hook(s), 'utf8'); fs.writeFileSync(hook(s), text.replaceAll('colony.mjs', 'gone.mjs'));
  const moved = commit(s); assert.equal(moved.status, 0, 'a program that is gone must never lock the owner out of committing'); assert.match(moved.stderr, /secret check is not installed here any more, so this commit was not checked/);
});

test('an existing shell hook is kept and chained; any other hook is left alone and flagged', () => {
  const s = fresh(); fs.writeFileSync(hook(s), '#!/bin/bash\necho "his own hook ran" >> hook.log\nexit 0\n', { mode: 0o755 });
  const r = s.run(['setup']); assert.equal(r.secret_check.state, 'chained'); assert.match(fs.readFileSync(hook(s), 'utf8'), /^#!\/bin\/bash\n# >>> aether secret check >>>/);
  s.write('a.txt', 'x\n'); s.sh('git add a.txt'); assert.equal(commit(s).status, 0); assert.match(s.read('hook.log'), /his own hook ran/);
  s.write('k.txt', `${AWS}\n`); s.sh('git add k.txt'); assert.notEqual(commit(s).status, 0, 'ours runs first, so his "exit 0" cannot skip it');
  const before = fs.readFileSync(hook(s), 'utf8'); s.run(['setup']); assert.equal(fs.readFileSync(hook(s), 'utf8'), before, 'setting up twice does not stack the check');

  const s2 = fresh(); const py = '#!/usr/bin/env python3\nprint("his python hook")\n'; fs.writeFileSync(hook(s2), py, { mode: 0o755 });
  const r2 = s2.run(['setup']); assert.equal(r2.secret_check.state, 'not installed'); assert.equal(fs.readFileSync(hook(s2), 'utf8'), py, 'left exactly as it was');
  const flags = s2.run(['flag', 'list']).flags; assert.equal(flags.length, 1); assert.match(flags[0].title, /Secret check not installed/);
  s2.run(['setup']); assert.equal(s2.run(['flag', 'list']).flags.length, 1, 'flagged once');
  assert.match(s2.card(['setup']), /Commits are NOT checked for passwords or keys/); assert.equal(s2.run(['doctor']).secret_check.state, 'not installed');

  const s3 = fresh({ git: false }); assert.equal(s3.run(['setup']).secret_check.state, 'no git'); assert.equal(s3.run(['flag', 'list']).flags.length, 0);
});

test('pushing, publishing, spending and unrecoverable deletion are asked about by Claude Code itself', () => {
  const frag = JSON.parse(fs.readFileSync(path.join(here, '..', 'settings.fragment.json'), 'utf8')); const ask = frag.permissions.ask;
  for (const want of ['git push', 'npm publish', 'gh release', 'gh pr merge', 'terraform apply', 'kubectl delete', 'rm -rf', 'git reset --hard', 'git clean', 'vercel', 'docker push']) assert.ok(ask.includes(`Bash(${want} *)`), want);
  for (const want of ['Bash(git push)', 'Bash(npm publish)', 'Bash(find * -delete)', 'Bash(find * -delete *)', 'Bash(find * -exec rm *)']) assert.ok(ask.includes(want), want);
  assert.ok(ask.every((e) => /^Bash\([^():]+\)$/.test(e)), 'every entry is a plain command pattern, with no ":" form');
  assert.ok(!ask.some((e) => /^Bash\((rm|git -C|git)( \*)?\)$/.test(e)), 'nothing that would nag on ordinary work');
  assert.equal(frag.permissions.deny, undefined, 'nothing is refused outright'); // Only the record-keeper's own verbs run without a question, and never `check`, which runs a command of the project's own.
  const s = fresh(); const help = JSON.parse(s.raw(['help', '--json']).stdout); const allow = frag.permissions.allow;
  assert.ok(help.verbs.includes('check') && help.verbs.length > 25);
  const colonyEntries = allow.filter((e) => e.startsWith('Bash(colony ')); const rest = allow.filter((e) => !e.startsWith('Bash(colony '));
  assert.deepEqual(colonyEntries, [...help.no_question, ...help.no_question_parts].flatMap((v) => [`Bash(colony ${v})`, `Bash(colony ${v} *)`]), 'the colony entries are exactly the program\'s own list');
  assert.ok(!help.no_question.includes('check'), 'check as a whole verb is absent'); assert.deepEqual(allow.filter((e) => /colony check/.test(e)), ['Bash(colony check plan)', 'Bash(colony check plan *)', 'Bash(colony check --help)', 'Bash(colony check --help *)', 'Bash(colony check run --help)', 'Bash(colony check run --help *)', 'Bash(colony check list --help)', 'Bash(colony check list --help *)'], 'of colony check, only the read-only plan and the usage look (--help, which runs nothing) are ever allowed: not list, not run');
  assert.ok(!allow.some((e) => /^Bash\(colony( \*)?\)$/.test(e)), 'no blanket entry');
  // The shell entries are the narrow read-only looks, and nothing else.
  assert.deepEqual(rest, ['git log', 'git status', 'git diff', 'git ls-files', 'ls'].flatMap((v) => [`Bash(${v})`, `Bash(${v} *)`]));
  // Asked of the program itself: with this whole list in a project's settings, nothing lets a check run go unasked.
  s.run(['setup']); s.write('.claude/settings.json', JSON.stringify({ permissions: { allow } }));
  assert.equal(s.run(['setup', '--settings-check']).blanket_allow, null);
  s.write('.claude/settings.json', JSON.stringify({ permissions: { allow: [...allow, 'Bash(colony check *)'] } }));
  assert.match(s.run(['setup', '--settings-check']).blanket_allow, /without asking/, 'the same question does catch a real blanket entry');
});

test('the guard asks before a write outside the project and is silent for ordinary work', () => {
  const s = fresh(); const out = path.join(s.env.HOME, 'elsewhere.txt'); const W = (file_path, tool = 'Write') => s.guard(tool, { file_path }).decision; const B = (command) => s.guard('Bash', { command }).decision;
  assert.equal(W(path.join(s.root, 'src/new.js')), 'allow'); assert.equal(W('src/a.js', 'Edit'), 'allow'); assert.equal(W(path.join(s.base, 'scratch/x.txt')), 'allow');
  assert.equal(W(path.join(s.env.HOME, '.claude/projects/-x-y/memory/note.md')), 'allow'); assert.equal(W(path.join(s.root, '.claude/commands/aether-x.md')), 'allow');
  assert.equal(W(out), 'ask'); assert.equal(W('../escaped.txt'), 'ask'); assert.equal(W('~/elsewhere.txt'), 'ask'); assert.equal(s.guard('NotebookEdit', { notebook_path: out }).decision, 'ask');
  assert.equal(W(path.join(s.env.HOME, '.claude/settings.json')), 'ask'); assert.equal(W(path.join(s.env.HOME, '.claude/agents/x.md')), 'ask');
  assert.equal(W(path.join(s.root, '.claude/settings.json'), 'Edit'), 'ask'); assert.equal(W(path.join(s.root, '.claude/settings.local.json'), 'Edit'), 'ask');
  fs.mkdirSync(path.join(s.base, 'outside')); fs.symlinkSync(path.join(s.base, 'outside'), path.join(s.root, 'linked')); assert.equal(W(path.join(s.root, 'linked/file.txt')), 'ask', 'a link leading out of the project is followed');
  for (const c of ['ls -la', 'npm test', 'node build.js 2>&1 | tail -5', 'echo hi > out.txt', 'echo hi >> notes/log.txt 2>/dev/null', 'rm -rf node_modules', 'git status && git diff', `cat ${out}`, `grep -r token ${s.env.HOME}`, `echo x > ${path.join(s.base, 'scratch/out.txt')}`, '/usr/bin/env node build.js > out.txt', 'curl -s https://example.com/a/b > page.html'])
    assert.equal(B(c), 'allow', c);
  for (const c of [`echo x > ${out}`, `echo x > "${out}"`, 'echo x > ~/elsewhere.txt', `cp README.md ${out}`, `mv README.md ${s.env.HOME}/`, `echo x | tee ${out}`, `rm -rf ${s.env.HOME}/Documents`, `sed -i '' s/a/b/ ${out}`, `ln -s README.md ${out}`])
    assert.equal(B(c), 'ask', c);
  const r = s.guard('Bash', { command: `cp a ${out}` }); assert.match(r.reason, /outside the project folder/);
  assert.equal(B(`echo "fetch('/no-such-top-folder-xyz/status')" > out.txt`), 'allow', 'a web address path is not a place on this machine');
  // seen in a real project, 27 December: the tail of a quoted sed script (/g' -e 's/…) was read on to the next quote and taken for a folder
  assert.equal(B(`sed -i '' -E -e 's/I couldn'"'"'t/I couldn’t/g' -e 's/"It'"'"'s free\\."/"It’s free."/g' -e 's/I don'"'"'t know/I don’t know/g' notes.txt`), 'allow', 'a sed script is not a place');
  assert.equal(B(`sed -i '' -e 's/"a"/"b"/g' -e 's/x/y/' /etc/aether-test-target.txt`), 'ask', 'the same script aimed at a file outside the project still asks');
  assert.equal(B(`echo x > "/etc/aether test/target.txt"`), 'ask', 'a real outside folder inside quotes still asks');
  // a system program folder is skipped only as the program being run, never as a place written to
  for (const c of ['cp tool /usr/local/bin/tool', 'echo x >| /usr/local/bin/aether-test', 'echo x >& /usr/local/bin/aether-test', 'mv build/env /usr/local/bin/env', 'install my-time /usr/local/bin/time', 'echo x > /usr/local/bin/aether-test', 'mv a /opt/homebrew/bin/b', 'tee /usr/local/bin/x < in.txt']) assert.equal(B(c), 'ask', c);
  for (const c of ['/usr/bin/env node build.js > out.txt', 'FOO=1 /usr/bin/python3 make.py > out.txt', 'ls && /opt/homebrew/bin/node gen.js > out.txt', '"/usr/bin/python3" make.py > out.txt']) assert.equal(B(c), 'allow', c);
  assert.equal(B(`cp ${out} src/copied.txt`), 'allow', 'copying INTO the project writes nothing outside'); assert.equal(B(`cp ${out} src/a.txt; rm ${out}`), 'ask'); assert.equal(B(`cp -t ${s.env.HOME} README.md`), 'ask');
  for (const c of [`cp README.md "${out}"`, `cp README.md ${out} # x`, `cp --target-directory=${s.env.HOME} README.md`, `cp --t=${s.env.HOME} README.md`, 'cp README.md .git/hooks/pre-commit', 'cp README.md .claude/settings.json', 'cp README.md ../escaped.txt', 'cp README.md linked/x.txt', `cp README.md ${s.env.HOME}`]) assert.equal(B(c), 'ask', c);
  for (const c of [`cp README.md ${out}\nrm src/a.txt`, 'cp README.md ~nobody/x', 'cp README.md ~-/x', `cp -R ${s.env.HOME}/stuff .`]) assert.equal(B(c), 'ask', c);
  assert.equal(B('cp -p README.md copy.md'), 'allow');
  assert.equal(B('\ncp README.md .git/hooks/pre-commit\n'), 'ask', 'a blank line round the command changes nothing');
  for (const c of ['rm -r /*', 'chmod -R 777 /*', 'echo x > /User?/me/f', 'cp a /{Users,x}/me/f', 'sudo cp a /no-such-top-folder-xyz/f']) assert.equal(B(c), 'ask', c);
});

test('a script typed into the shell is turned back to the edit tools without a question, and a commit message is not', () => {
  const s = fresh(); const D = (command) => s.guard('Bash', { command }).decision;
  assert.notEqual(D("python3 - <<'E'\nx\nE"), 'deny', 'a folder Aether is not set up in is left alone'); fs.mkdirSync(path.join(s.root, '.colony'), { recursive: true });
  for (const c of ["python3 - <<'E'\nopen('a','w').write('x')\nE", "node - <<EOF\nconsole.log(1)\nEOF", "cat > src/a.js <<'EOF'\nx\nEOF", "cat <<EOF > notes.txt\nhi\nEOF", "bash <<'X'\nls\nX"]) assert.equal(D(c), 'deny', c);
  for (const c of ["git commit -m \"$(cat <<'EOF'\nmsg\nEOF\n)\"", 'python3 build.py', 'node build.js', 'cat README.md']) assert.notEqual(D(c), 'deny', c);
  assert.match(s.guard('Bash', { command: "python3 - <<'E'\nx\nE" }).reason, /Edit or Write tool/);
});

test('the guard never refuses, never fails the tool call, and says plainly what it is', () => {
  const s = fresh(); const r = s.raw(['guard'], { input: 'not json at all' }); assert.equal(r.status, 0); assert.equal(r.stdout, '');
  for (const c of ['git push --force', `rm -rf ${s.env.HOME}`, 'git commit -m x']) assert.notEqual(s.guard('Bash', { command: c }).decision, 'deny');
  s.run(['setup']); assert.match(s.run(['doctor']).guard, /seatbelt against accidents, not a wall/); assert.match(s.card(['doctor']), /seatbelt against accidents, not a wall/);
  const t = Date.now(); for (let i = 0; i < 5; i++) s.guard('Bash', { command: 'ls' }); assert.ok((Date.now() - t) / 5 < 400);
});

test('a git look that could write a file or run another program is asked about, whatever the spelling', () => {
  const s = fresh(); const B = (command) => s.guard('Bash', { command });
  for (const c of ['git log --output=notes.txt', 'git diff --output notes.txt', 'git diff --OUTPUT=x', 'git log -1 --outpu=x', 'git diff --ext-diff', 'git log -p --ext-diff', 'git -c diff.external=x diff --ext-diff']) {
    const r = B(c); assert.equal(r.decision, 'ask', c); assert.match(r.reason, /not a plain look/);
  }
  // Ordinary looks stay silent (helper reports "allow" when the guard prints nothing).
  for (const c of ['git diff --no-index a b', 'git log --oneline -5', 'git diff --stat', 'git status --short', 'git ls-files', 'ls -la', 'npm run build --output=x']) { const r = s.raw(['guard'], { input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: c }, cwd: s.root }) }); assert.equal(r.stdout.trim(), '', c); }
});

test('a look is not mistaken for a write: thrown-away output, and paths with spaces in them', () => {
  const s = fresh(); const B = (command, cwd = s.root) => s.guard('Bash', { command }, cwd).decision;
  // Looks that only throw their errors away or join them are still looks, wherever they look.
  for (const c of ['ls -la ~/.local/bin /Applications 2>/dev/null | head', 'find /usr/share -maxdepth 1 -name x 2>&1 | head -3', 'ls /etc &>/dev/null', 'cat /etc/hosts >/dev/null 2>&1', "jq -c '.a // {}' package.json 2>/dev/null"]) assert.equal(B(c), 'allow', c);
  // A real write outside is still asked about, with or without the harmless part beside it.
  for (const c of ['ls /etc 2>/dev/null; echo x > /etc/aether-test-x', 'echo x 2>/dev/null >/etc/aether-test-x', 'echo x > /dev/null/../../etc/aether-test-x', 'rm /etc/aether-test-x 2>/dev/null']) assert.equal(B(c), 'ask', c);
  // The project's own folder may have a space in its name.
  const sp = path.join(s.root, 'Plugin Dev'); fs.mkdirSync(path.join(sp, '.colony'), { recursive: true }); fs.writeFileSync(path.join(sp, 'a.txt'), 'x');
  assert.equal(B(`sed -i '' 's/x/y/' "${sp}/a.txt"`, sp), 'allow', 'own folder, in quotes');
  assert.equal(B(`touch ${sp.replace(/ /g, '\\ ')}/b.txt`, sp), 'allow', 'own folder, space escaped');
  assert.equal(B(`touch "${s.root}/../outside dir/b.txt"`, sp), 'ask', 'a quoted place outside is still asked about');
  assert.equal(B(`touch "${sp}/../../outside/b.txt"`, sp), 'ask');
});
