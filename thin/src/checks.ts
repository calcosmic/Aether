// The project's own checks (build, types, lint, tests) as ONE list, so they can be shown first and run in one call.
//   colony check plan              read-only: the exact commands, in the order they will run
//   colony check run --all         runs the whole list; --only <label> [--files a,b] runs one line of it
// The list is never stored: it is read fresh from the project's own files (package.json scripts, go.mod, Cargo.toml,
// pytest, a Makefile's build / lint / test targets) every time. There is no verb that changes it; a project changes its checks by changing its own files.
// Nothing here remembers a yes either: whether Claude Code asks before a run is the owner's own setting.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { git, exists, readJson } from './util.ts';

export interface CheckCmd { label: string; cwd: string; command: string }
export interface CheckPlan { commands: CheckCmd[]; source: 'detected' }
const ORDER = ['build', 'types', 'lint', 'tests'];
const rank = (l: string): number => { const i = ORDER.indexOf(l); return i < 0 ? ORDER.length : i; };

// What the project itself says its checks are. Only manifests git knows about (or one at the top of a folder without git).
export function detectChecks(root: string): CheckCmd[] {
  const tracked = (git(root, ['ls-files']) || '').split('\n').filter((f) => f && !/(^|\/)node_modules\//.test(f));
  const nearest = (name: string): string | null => {
    const hit = tracked.filter((f) => path.basename(f) === name).map((f) => path.dirname(f)).sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b));
    if (hit.length) return hit[0] === '.' ? '' : hit[0]; return !tracked.length && exists(path.join(root, name)) ? '' : null;
  };
  const out: CheckCmd[] = []; const add = (label: string, cwd: string, command: string) => { if (!out.some((x) => x.label === label)) out.push({ label, cwd, command }); };
  const js = nearest('package.json');
  if (js !== null) {
    const dir = path.join(root, js); const pkg = readJson<any>(path.join(dir, 'package.json'), {}); const sc = pkg.scripts || {}; const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
    const pm = exists(path.join(dir, 'pnpm-lock.yaml')) ? 'pnpm' : exists(path.join(dir, 'yarn.lock')) ? 'yarn' : exists(path.join(dir, 'bun.lockb')) || exists(path.join(dir, 'bun.lock')) ? 'bun' : 'npm';
    if (sc.build) add('build', js, `${pm} run build`);
    const types = ['typecheck', 'type-check', 'types'].find((k) => sc[k]); if (types) add('types', js, `${pm} run ${types}`); else if (deps.typescript && exists(path.join(dir, 'tsconfig.json'))) add('types', js, 'npx tsc --noEmit');
    if (sc.lint) add('lint', js, `${pm} run lint`);
    if (sc.test && !/no test specified/.test(String(sc.test))) add('tests', js, `${pm} test`);
  }
  const go = nearest('go.mod'); if (go !== null) { add('build', go, 'go build ./...'); add('lint', go, 'go vet ./...'); add('tests', go, 'go test ./...'); }
  const rust = nearest('Cargo.toml'); if (rust !== null) { add('build', rust, 'cargo build'); add('tests', rust, 'cargo test'); }
  const py = nearest('pyproject.toml') ?? nearest('pytest.ini'); if (py !== null && tracked.some((f) => /(^|\/)(test_[^/]+|[^/]+_test)\.py$/.test(f))) add('tests', py, 'python -m pytest');
  // A Makefile that names its own build / lint / test targets (the usual way for a project with no manifest of the above kinds).
  const mk = nearest('Makefile') ?? nearest('makefile'); if (mk !== null) {
    const file = exists(path.join(root, mk, 'Makefile')) ? 'Makefile' : 'makefile'; let text = ''; try { text = fs.readFileSync(path.join(root, mk, file), 'utf8'); } catch { /* unreadable: no targets */ }
    const has = (t: string): boolean => new RegExp(`^${t}\\s*:(?!=)`, 'm').test(text);
    if (has('build')) add('build', mk, 'make build'); if (has('lint')) add('lint', mk, 'make lint');
    const t = ['test', 'tests'].find(has); if (t) add('tests', mk, `make ${t}`);
  }
  return out.sort((a, b) => rank(a.label) - rank(b.label));
}
export function checkPlan(root: string): CheckPlan { return { commands: detectChecks(root), source: 'detected' }; }
export const NO_CHECKS = 'No check command was found in this project, so nothing can be run and its phases read "built, not checked". To give it one, add a "test" script to the project\'s package.json (or the usual test setup for its language).';

// ---- narrowing one line to named files -------------------------------------------------------------------------
export const FILE_OK = /^[A-Za-z0-9_@+][A-Za-z0-9_@+.\/\[\]-]*$/;
export const filesOk = (files: string[]): boolean => files.every((f) => FILE_OK.test(f) && !f.split('/').includes('..'));
export const planLines = (commands: CheckCmd[]): string[] => commands.map((x, i) => `${i + 1}. ${x.label}${x.cwd ? ` (in ${x.cwd}/)` : ''}: ${x.command}`);
// Files are added to the one command they narrow. Package-manager scripts take them after "--".
// A make check is never narrowed: a name handed to make would be read as a target (`deploy`), not a file.
export const isMake = (command: string): boolean => /^make(\s|$)/.test(command);
export function narrowed(command: string, files: string[]): string {
  if (!files.length || isMake(command)) return command; const viaScript = /^(npm|pnpm|yarn|bun)\s+(run\s+\S+|test)\b/.test(command) && !/\s--(\s|$)/.test(command);
  return `${command}${viaScript || /^python3? -m pytest\b/.test(command) ? ' --' : ''} ${files.join(' ')}`;
}
