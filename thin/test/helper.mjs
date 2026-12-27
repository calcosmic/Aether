// Shared by every test file: a throwaway project and a throwaway machine-wide folder.
// Nothing here ever touches the real ~/.local/share/aether-colony, ~/.aether or ~/.local/share/aether-ts.
import { spawnSync, execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

export const here = path.dirname(fileURLToPath(import.meta.url));
export const BIN = path.join(here, '..', 'bin', 'colony.mjs');
export const FIX = path.join(here, 'fixtures');

export function sandbox({ git = true } = {}) {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'colony-test-')));
  const root = path.join(base, 'project'); const home = path.join(base, 'home'); fs.mkdirSync(root); fs.mkdirSync(home);
  const env = { ...process.env, AETHER_COLONY_HOME: home, AETHER_TS_HOME: path.join(base, 'no-ts'), AETHER_OLD_HUB: path.join(base, 'no-hub'), HOME: path.join(base, 'fakehome'), COLONY_SCRATCH_DIRS: path.join(base, 'scratch'), GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' };
  delete env.COLONY_PROJECT; delete env.COLONY_NOW; fs.mkdirSync(env.HOME);
  const sh = (cmd, cwd = root) => execFileSync('sh', ['-c', cmd], { cwd, env, encoding: 'utf8' });
  if (git) { sh('git init -q && git config user.email t@example.com && git config user.name Test'); fs.writeFileSync(path.join(root, 'README.md'), '# sample\n'); sh('git add . && git commit -qm first'); }
  const raw = (args, opts = {}) => spawnSync('node', [BIN, ...args], { cwd: opts.cwd || root, env: { ...env, ...(opts.env || {}) }, input: opts.input ?? '', encoding: 'utf8' });
  const run = (args, opts) => { const r = raw(args, opts); try { return JSON.parse(r.stdout); } catch { throw new Error(`not JSON from colony ${args.join(' ')}: ${r.stdout}\n${r.stderr}`); } };
  const card = (args, opts) => raw(['card', ...args], opts).stdout;
  const guard = (tool_name, tool_input, cwd = root) => { const r = raw(['guard'], { input: JSON.stringify({ tool_name, tool_input, cwd }) }); if (!r.stdout.trim()) return { decision: 'allow', exit: r.status }; const o = JSON.parse(r.stdout); return { decision: o.hookSpecificOutput.permissionDecision, reason: o.hookSpecificOutput.permissionDecisionReason, stop: o.stop, exit: r.status }; };
  const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), text); };
  const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
  const cleanup = () => fs.rmSync(base, { recursive: true, force: true });
  return { base, root, home, env, sh, raw, run, card, guard, write, read, cleanup };
}
// A two-phase plan saved through the real verb.
export function withPlan(s, extra = []) {
  s.run(['setup']); s.run(['charter', 'save', '--goal', 'Build a tiny notes app']);
  // The project's own check (its package.json test script): only a run of the whole list can make a phase "checked".
  setChecks(s, PASSING);
  const plan = { phases: [{ name: 'Scaffold', description: 'files', tasks: ['make files', { description: 'add tests', depends_on: ['1.1'] }], criteria: ['it runs'] }, { name: 'Polish', tasks: ['tidy up'] }] };
  return s.run(['plan', 'save', '--file', '-', '--round', '1', '--confidence', '82', '--target', '80', ...extra], { input: JSON.stringify(plan) });
}
// The project's own checks are whatever its own package.json declares: the tests write that file, as a project would.
const SCRIPT = { build: 'build', lint: 'lint', tests: 'test', types: 'typecheck' };
export function script(s, label, command, cwd = '') {
  const file = path.join(cwd, 'package.json'); let pkg = { scripts: {} }; try { pkg = JSON.parse(s.read(file)); } catch { /* first */ }
  pkg.scripts = { ...(pkg.scripts || {}), [SCRIPT[label]]: command }; s.write(file, JSON.stringify(pkg)); try { s.sh(`git add ${JSON.stringify(file)}`); } catch { /* a folder without git: the file at its top is read as it is */ }
}
export const setChecks = (s, command) => script(s, 'tests', command);
export const FULL = ['check', 'run', '--all'];
export const PASSING = `node -e "console.log('# tests 3');console.log('# pass 3');console.log('# fail 0')"`;

// One command, made one of the project's own checks (a package.json script) and then run from the list (the only way a
// command is run). Returns the stored evidence for that run.
export function listed(s, command, { label = 'lint', cwd, phase, job, timeout } = {}) {
  script(s, label, command, cwd);
  const r = s.run(['check', 'run', '--only', label, ...(phase ? ['--phase', String(phase)] : []), ...(job ? ['--job', job] : []), ...(timeout ? ['--timeout', String(timeout)] : [])]);
  const one = r.results?.[0]; return one?.id ? { ...one, ...JSON.parse(s.read(`.colony/evidence/${one.id}.json`)) } : r;
}
