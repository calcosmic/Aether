// The guard is a seatbelt, not a wall. It catches accidents by an assistant that is trying to
// do the right thing; it does not try to out-think one that is trying to get round it, because
// no reading of shell text can. The walls are elsewhere:
//   - secrets into git history      → the git pre-commit hook below (it reads what is really staged)
//   - push / publish / spend,       → Claude Code's own permission questions
//     unrecoverable deletion          (the permissions.ask list in settings.fragment.json)
// What is left for this hook is the fourth hard stop, writing outside the project:
//   - Write / Edit / NotebookEdit: the file's real location is checked exactly;
//   - Bash: one cheap look — a path outside the project next to a write-ish word → "ask".
// It also asks when a git command's text would step round the pre-commit check (--no-verify and the like).
// It never refuses the owner's own chat and never reads secrets.
// It never answers "allow" for anything.
// The project's checks: `colony check run` is never on Aether's no-question list, and this hook has no rule about it.
// Whether Claude Code asks is the owner's own "don't ask again" answer in Claude Code; Aether stores and grants nothing.
// A hand edit (Write/Edit tools) of anything under .colony/ is asked about: records are written only by `colony`. The three
// working folders instructions write into (.colony/inbox, .colony/reports, .colony/oracle, .colony/dreams, .colony/swarm) are the exception.
// Aether's own helpers (agent type "aether-…") are the one place it turns something back without a question: a raw shell
// search (grep, find, cat, git -C, git grep …) or a raw test command, each answered with the right way to do it
// (the Grep/Glob/Read tools; colony check run --only tests --files …).
//
// Known limits, accepted on purpose (a reader of shell text can never be complete, so this one does not try):
// the guard does not follow relative paths or "../" escapes, variables such as $HOME, or commands wrapped in
// sh -c "…", eval and the like, and it does not read the arguments of git or rm (so "git -C x push" is not
// matched by a "git push" permission entry). The pre-commit check and the owner's own permission settings
// are the real protection. The look for commands that skip the pre-commit check is the same kind of thing:
// plain text matching with no reading of shell grammar, so a determined spelling can get past it.
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { execFileSync } from 'node:child_process';
import { git, readJson, home, realPath } from './util.ts';
import { checkPlan } from './checks.ts';
import { askToRefuse, patchPaths, askListReason, CODEX_PROTECTED, CODEX_FOLDER_NAMED, CODEX_PROTECTED_WHY, CODEX_SHELL_PATCH } from '../adapters/codex-words.mjs';
import fragment from '../settings.fragment.json';

// ---- writes outside the project (PreToolUse hook) -------------------------------------------------
function projectRoot(cwd: string): string {
  let d = cwd; let gitTop: string | null = null;
  for (;;) { if (fs.existsSync(path.join(d, '.colony'))) return d; if (!gitTop && fs.existsSync(path.join(d, '.git'))) gitTop = d; const up = path.dirname(d); if (up === d) break; d = up; }
  return gitTop || cwd;
}
// Follows links as far as the path exists, so a link that leads out of the project is seen for what it is.
const real = (p: string): string => { let d = path.resolve(p); const tail: string[] = []; for (;;) { try { return path.join(fs.realpathSync(d), ...tail); } catch { tail.unshift(path.basename(d)); const up = path.dirname(d); if (up === d) return path.resolve(p); d = up; } } };
const within = (f: string, dir: string): boolean => f === dir || f.startsWith(dir.endsWith(path.sep) ? dir : dir + path.sep);
// Scratch space. COLONY_SCRATCH_DIRS replaces the list (the tests use it, because they themselves run inside the temporary folder).
const scratch = (): string[] => (process.env.COLONY_SCRATCH_DIRS !== undefined ? process.env.COLONY_SCRATCH_DIRS.split(':').filter(Boolean) : [os.tmpdir(), '/tmp', '/private/tmp', '/var/folders', '/private/var/folders']).map(real);
const tilde = (p: string): string => p.replace(/^~(?=\/|$)/, os.homedir());
// Why a write to this place needs a yes, or null when it is inside the project or scratch space.
function concern(file: string, root: string): string | null {
  const f = real(file); const r = real(root);
  if (within(f, r)) { const rel = path.relative(r, f); return /^(?:.+\/)?\.git(?:\/|$)/i.test(rel) ? `This writes inside git's own folder (${rel}), where hooks and settings live, which can run commands later.` : /^\.claude\/settings[^/]*\.json$/i.test(rel) ? `This changes the project's Claude settings file (${rel}).` : /^\.claude\/aether\/installed\.json$/i.test(rel) ? `This changes Aether's list of files an earlier set-up laid in the project (${rel}).` : /^\.colony\//i.test(rel) && !/^\.colony\/(inbox|reports|oracle|dreams|swarm)\//i.test(rel) ? `This edits one of Aether's own records by hand (${rel}). Records are written only by the colony program.` : null; }
  if (/^\/dev\//.test(f) || scratch().some((t) => within(f, t) && f !== t)) return null;
  if (/^projects\/[^/]+\/memory\//.test(path.relative(real(path.join(os.homedir(), '.claude')), f))) return null; // Claude's own memory notes for a project
  return `This writes outside the project folder: ${file}`;
}
const WRITE_WORD = />|\b(?:tee|cp|mv|rm|ln|install|rsync|dd|truncate|touch|mkdir|rmdir|chmod|chown|unlink)\b|\bsed\b[^|;&]*\s-[a-zA-Z]*i|--in-place/;
const PATH_IN_TEXT = /(?:^|[\s"'=<>(])((?:~|\/)[^\s"'`;|&()<>]*)/g;
const SKIPS_SECRET_CHECK = (cmd: string): boolean => /\bgit\b/i.test(cmd) && (/--no-veri|hookspath|GIT_DIR=|GIT_INDEX_FILE=|GIT_CONFIG_|--config-env/i.test(cmd) || /\bcommit\b[^|;&\n]*\s-[a-zA-Z]*n[a-zA-Z]*(?=\s|$)/i.test(cmd));
// The plain looks `git log` and `git diff` run without a question (settings.fragment.json), but these options turn them into something that
// writes a file or runs another program (comparing two files with --no-index only reads, like cat, so it is a plain look). Raw text, any letter case; "--outpu" also covers the shortened spelling.
const GIT_WRITES_OR_RUNS = (cmd: string): boolean => /\bgit\b/i.test(cmd) && /--outpu|--ext-diff/i.test(cmd);
const SYSTEM_PROGRAMS = /^\/(?:usr\/(?:local\/)?(?:s?bin|lib)|s?bin|opt\/homebrew\/bin)\//; // named to be run, not written to

const CHECK_RUN = /\bcolony\s+check\s+run\b/;

// ---- Aether's own helpers: look with tools, test through the record-keeper -------------------------------------------
// A helper (agent type "aether-…") that reaches for a raw shell search or a raw test command is turned back with the
// right way to do it. No question reaches the owner: he cannot judge a search command, and a raw test run leaves no
// evidence. The owner's own chat, and helpers that are not Aether's, are never turned back by this.
const LOOKS = /^(?:grep|egrep|fgrep|rg|ag|ack|find|fd|cat|head|tail|less|more|awk|sed|wc)$/;
const RUNNERS: RegExp[] = [/^(?:npx\s+|pnpm\s+(?:exec\s+|dlx\s+)?|yarn\s+(?:run\s+)?|bunx?\s+(?:x\s+)?)?(?:jest|vitest|mocha|ava|playwright|cypress)\b/, /^(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:test|t)\b/, /^(?:go|cargo|dotnet|mix|swift)\s+test\b/, /^(?:python3?\s+-m\s+)?(?:pytest|unittest)\b/, /^node\s+--test\b/];
const LOOK_SAY = 'Helpers look with tools, not the shell, so this was not run and the owner was not asked. Use the Grep tool to search (one folder per call), the Glob tool to find files, and the Read tool to read one. Plain `git status`, `git log`, `git diff` and `git ls-files`, run from the project folder with no -C, are fine.';
// looksOk: on Codex the shell is the only way to look (there is no Read, Grep or Glob tool), so a helper's plain look is not turned back there.
const CODEX_LOOKS = /^(?:cat|head|tail|wc|grep|egrep|fgrep|rg)$/;
const CODEX_LOOK_SAY = 'Helpers look with plain looks only, so this was not run and the owner was not asked. Use `rg --files <folder>` to find files, `rg <words> <folder>` to search, and `cat <file>` or `sed -n 1,80p <file>` to read. `find`, `awk`, `sed` scripts and `git -C` are not used for looking.';
function turnBack(cmd: string, root: string, looksOk = false): string | null {
  const pieces = cmd.split(/&&|\|\||[|;\n]|\$\(/).map((p) => p.trim().replace(/^(?:[A-Za-z_]\w*=\S*\s+)+/, '')).filter(Boolean);
  for (const p of pieces) {
    const w = p.split(/\s+/);
    if (looksOk) { // only the plain looks: nothing that can run another program or change a file. Quotes are taken off first, so a quoted option is still read.
      const u = p.replace(/['"\\]/g, '').split(/\s+/);
      const plain = CODEX_LOOKS.test(u[0]) && !u.some((t) => /^--(?:pre|hostname-bin)/.test(t)); const sedRead = u[0] === 'sed' && u[1] === '-n' && /^[0-9,$]+p$/.test(u[2] || '') && !u.slice(3).some((t) => t.startsWith('-'));
      if (LOOKS.test(u[0]) && !plain && !sedRead) return CODEX_LOOK_SAY;
      if (u[0] === 'git') for (let i = 1; i < u.length && u[i].startsWith('-'); i++) if (/^(?:-C|-c|--git-dir|--work-tree|--exec-path|--config-env)/.test(u[i])) return CODEX_LOOK_SAY;
      continue;
    }
    if (LOOKS.test(w[0])) return LOOK_SAY;
    if (w[0] === 'git' && (w[1] === '-C' || w.includes('grep') && w.indexOf('grep') <= 3 || w[1] === 'show' || w[1] === 'cat-file')) return LOOK_SAY;
  }
  let plan: { label: string; cwd: string; command: string }[] = []; try { plan = checkPlan(root).commands; } catch { /* no list: the general test below still applies */ }
  const tests = plan.find((x) => x.label === 'tests'); const where = tests?.cwd ? `the ${tests.cwd}/ folder` : 'the project folder';
  const say = (label: string) => (label === 'tests' ? `A helper runs tests only through the record-keeper, so this was not run and the owner was not asked. Use exactly: colony check run --only tests --files <your test file(s)> --phase <N>  (file paths written from ${where}).`
    : `A helper runs the project's ${label} check only through the record-keeper, so this was not run and the owner was not asked. Use exactly: colony check run --only ${label} --phase <N>`);
  for (const p of pieces) {
    if (RUNNERS.some((r) => r.test(p))) return say('tests');
    for (const x of plan) {
      if (p === x.command || p.startsWith(x.command + ' ')) return say(x.label);
      // a package-manager script: its own text, typed raw, is the same check
      const m = /^(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(\S+)/.exec(x.command); if (!m) continue;
      const script = String(readJson<any>(path.join(root, x.cwd, 'package.json'), {})?.scripts?.[m[1]] || '').trim(); if (script.length >= 4 && (p === script || p.startsWith(script + ' ') || p.startsWith('npx ' + script))) return say(x.label);
    }
  }
  return null;
}

export function judge(input: any, codex = false): { ask: string | null; deny?: string | null } {
  const tool = String(input.tool_name || ''); const ti = input.tool_input || {}; const cwd = path.resolve(String(input.cwd || process.cwd())); const root = projectRoot(cwd);
  if (tool !== 'Bash') { const file = ti.file_path || ti.notebook_path || ti.path; return { ask: typeof file === 'string' && file ? concern(path.resolve(cwd, tilde(file)), root) : null }; }
  const cmd = String(ti.command || '');
  if (typeof input.agent_type === 'string' && /^aether-/.test(input.agent_type) && !CHECK_RUN.test(cmd) && !/^\s*colony\s/.test(cmd)) { const back = turnBack(cmd, root, codex); if (back) return { ask: null, deny: back }; }
  // A script typed into the shell (python, node or a shell fed from pasted text, or a file written with `cat > … <<`) always stops the
  // owner with an approval box he cannot judge. It is turned back to the tools that need no box. A commit message is left alone.
  if (fs.existsSync(path.join(root, '.colony')) && !/\bgit\s+commit\b/.test(cmd) && (/\b(?:python3?|node|ruby|perl|bash|sh|zsh)\b[^\n|;&]*<<-?\s*['"]?\w/.test(cmd) || /\b(?:cat|tee)\b[^\n|;&]*>{1,2}[^\n|;&]*<<-?\s*['"]?\w/.test(cmd) || /\bcat\s*<<-?\s*['"]?\w+['"]?\s*>/.test(cmd)))
    return { ask: null, deny: 'This was not run and the owner was not asked: a script typed into the shell stops him with an approval box. To change or create a file use the Edit or Write tool. To look, use Read, Grep and Glob. When the shell is needed, give it ONE plain command per call, with no pasted text, `;`, `&&`, `|` or variables. If work needs trying out, send a Builder or the Fixer.' };
  if (SKIPS_SECRET_CHECK(cmd)) return { ask: 'This git command would skip or move the check that keeps passwords and keys out of git history.' };
  if (GIT_WRITES_OR_RUNS(cmd)) return { ask: 'This git command can write a file or run another program (--output or --ext-diff), so it is not a plain look.' };
  // Throwing output away (`2>/dev/null`, `>/dev/null`) or joining it (`2>&1`) writes nowhere: such a command is still only a look.
  if (!WRITE_WORD.test(cmd.replace(/(?:&|\d*)>>?[ \t]*\/dev\/null(?![\w\/.-])|\d*>&\d+(?!\w)/g, ' '))) return { ask: null };
  // A plain copy writes only to its last name: copying a file from elsewhere INTO the project changes nothing outside it.
  // Only a command that reads one way counts (bare names, a few known short options, no quotes, escapes, comments or long options);
  // its destination is checked wherever it is, relative or not, and anything less certain has every named path checked as before.
  const copy = /[\n\r]/.test(cmd.trim()) ? null : /^[ \t]*cp((?:[ \t]+-[pfnv]+)*)((?:[ \t]+[A-Za-z0-9_.\/~@:+,-]+){2,})[ \t]*$/.exec(cmd.trim()); // single files only: a recursive copy has every named path checked, as before
  if (copy) {
    const names = copy[2].trim().split(/[ \t]+/); if (names.some((n) => n.startsWith('-') || /^~(?!\/|$)/.test(n))) return { ask: 'This copy command could not be read with certainty, so it needs your yes.' };
    const dest = path.resolve(cwd, tilde(names[names.length - 1])); const targets = [dest]; let isDir = false; try { isDir = fs.statSync(dest).isDirectory(); } catch { /* not there yet: it is the file itself */ }
    if (isDir) for (const src of names.slice(0, -1)) targets.push(path.join(dest, path.basename(src)));
    for (const t of targets) { const why = concern(t, root); if (why) return { ask: why }; }
    return { ask: null };
  }
  for (const m of cmd.matchAll(PATH_IN_TEXT)) {
    // A path with a space in it is written inside quotes or with `\ `: read it whole, or the project's own folder (".../Plugin Dev/…") looks like somewhere else.
    let text = m[1]; const at = m.index + m[0].length - m[1].length; const q = cmd[at - 1];
    if (q === '"' || q === "'") { const end = cmd.indexOf(q, at); if (end > at) text = cmd.slice(at, end); }
    else { const more = /^(?:\\.|[^\s"'`;|&()<>\\])*/.exec(cmd.slice(at)); if (more && more[0].includes('\\')) text = more[0].replace(/\\(.)/g, '$1'); }
    const p = tilde(text); if (!path.isAbsolute(p) || /^\/+$/.test(p)) continue;
    // A system program is skipped only where it is the program being RUN (first word of a command); as something written to, it is checked like any other place.
    if (SYSTEM_PROGRAMS.test(p) && /(?:^|(?<!>)[|&]|[;(\n])\s*(?:(?:sudo|env|nice|time|exec|command|xargs|then|do|else)\s+|[A-Za-z_]\w*=\S*\s+)*$/.test(cmd.slice(0, at).replace(/["']$/, ''))) continue;
    { const top = p.split('/')[1] || ''; if (/^[\w.-]+$/.test(top) && !fs.existsSync('/' + top) && process.getuid?.() !== 0 && !/\bsudo\b/.test(cmd)) continue; } // a web address path such as /api/status: no such top folder on this machine, and one cannot be made without sudo
    // Read on to a closing quote, a sed script's tail (`…/g' -e 's/…`) looks like a path. Neither its first folder nor the unstretched one exists, so nothing can be written there.
    { const top = p.split('/')[1] || ''; const short = m[1].split('/')[1] || ''; if (text !== m[1] && m[1].startsWith('/') && !/[$*?[\]{}~]/.test(top) && !fs.existsSync('/' + top) && /^[\w.-]+$/.test(short) && !fs.existsSync('/' + short) && process.getuid?.() !== 0 && !/\bsudo\b/.test(cmd)) continue; }
    if (concern(p, root)) return { ask: `This command names a place outside the project folder (${m[1]}) and looks like it may write, move or delete there.` };
  }
  return { ask: null };
}
export function guard(raw: string, codex = false): string {
  let input: any; try { input = JSON.parse(raw || '{}'); } catch { return ''; }
  let ask: string | null; let deny: string | null | undefined = null; try { const j = judge(input, codex); ask = j.ask; deny = j.deny; } catch { ask = 'The safety check could not read this action, so it needs your yes.'; }
  if (deny) return JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: deny }, stop: 'helper' });
  return ask ? JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: ask }, stop: 'outside' }) : '';
}

// ---- Codex's copy of the hooks (`--for codex`) --------------------------------------------------------------------------------------
// Codex can allow or refuse but cannot ask, so an "ask" becomes a refusal with the same reason (askToRefuse, one small place). The hooks are
// wired once for the whole machine, so every one of them acts only inside a project Aether itself set up: the nearest folder holding
// .colony/project.json, whose real path is on this machine's own project list. Anywhere else (a downloaded repo that merely carries a
// .colony folder, a folder with no project) they print nothing and change nothing.
export function codexProject(cwd: string): string | null {
  const list = readJson<any>(path.join(home(), 'registry.json'), { projects: [] })?.projects; if (!Array.isArray(list)) return null;
  const known = new Set(list.filter((p: any) => p && typeof p.path === 'string').map((p: any) => realPath(p.path)));
  let d = realPath(cwd); // any folder above counts, so an unlisted folder inside a listed project cannot hide it
  for (;;) { if (known.has(d)) return d; const up = path.dirname(d); if (up === d) return null; d = up; }
}
// The pushing / publishing / spending / unrecoverable-deletion lines Claude Code asks about (settings.fragment.json permissions.ask).
const ASK_LIST: string[] = ((fragment as any).permissions?.ask || []).map((e: string) => /^Bash\((.*)\)$/.exec(e)?.[1]).filter(Boolean);
const askRe = (pat: string): RegExp => new RegExp('^' + pat.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
const ASK_RES: [string, RegExp][] = ASK_LIST.map((p) => [p, askRe(p)]);
function askListHit(cmd: string): string | null {
  const flat = cmd.replace(/\d*>&\d*|&>/g, ' '); // redirections (2>&1, &>) are not command separators
  for (const part of flat.split(/&|\||;|\n/)) { const t = part.replace(/\s+/g, ' ').trim().replace(/^[({!\s]+/, '').replace(/[)}\s]+$/, '').replace(/^(?:\w+=\S*\s+)+/, '').replace(/^git(?: (?:-[Cc] \S+|--(?:git-dir|work-tree|exec-path|namespace)(?:=\S+| \S+)|--no-pager|--bare|-p|-P))+ /, 'git '); if (!t) continue; /* git's own options before the sub-command do not hide it */ for (const [p, re] of ASK_RES) if (re.test(t)) return askListReason(t, p); }
  return null;
}
export function guardForCodex(raw: string): string {
  let input: any; try { input = JSON.parse(raw || '{}'); } catch { return ''; }
  const cwd = typeof input.cwd === 'string' && input.cwd ? input.cwd : process.cwd(); if (!codexProject(cwd)) return '';
  const refuse = (why: string) => askToRefuse(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: why } }));
  const tool = String(input.tool_name || '');
  if (tool === 'apply_patch') { // Codex's one edit tool: the patch text lists every file it adds, changes, deletes or moves
    const paths = patchPaths(String((input.tool_input || {}).command ?? ''));
    if (!paths) return refuse('The edit could not be read (it is not a patch the safety check understands), so it was not made.');
    for (const f of paths) { if (CODEX_PROTECTED.test(f.replace(/\\/g, '/')) || CODEX_PROTECTED.test(path.relative(codexProject(cwd) || cwd, path.resolve(cwd, f))) || CODEX_PROTECTED.test(path.relative(codexProject(cwd) || realPath(cwd), realPath(path.resolve(cwd, f))))) return refuse(CODEX_PROTECTED_WHY); let why: string | null = null; try { why = judge({ tool_name: 'Write', tool_input: { file_path: f }, cwd, agent_type: input.agent_type }).ask; } catch { why = 'The safety check could not read this edit.'; } if (why) return refuse(why); }
    return '';
  }
  if (tool === 'Bash') { const cmdText = String((input.tool_input || {}).command || ''); if (/apply_patch|\*\*\* Begin Patch/.test(cmdText)) return refuse(CODEX_SHELL_PATCH); if ((CODEX_PROTECTED.test(cmdText) || CODEX_FOLDER_NAMED.test(cmdText)) && WRITE_WORD.test(cmdText)) return refuse(CODEX_PROTECTED_WHY); const hit = askListHit(String((input.tool_input || {}).command || '')); if (hit) return refuse(hit); }
  return askToRefuse(guard(raw, true));
}

// ---- secrets (git pre-commit hook: reads the files exactly as they are about to be committed) ------
const SECRETS: [string, RegExp][] = [
  ['a private key', /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/g],
  ['an AWS access key', /\bAKIA[0-9A-Z]{16}\b/g],
  ['a GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})\b/g],
  ['an Anthropic key', /\bsk-ant-[A-Za-z0-9_-]{24,}\b/g],
  ['a Stripe live key', /\b[sr]k_live_[0-9A-Za-z]{20,}\b/g],
  ['an OpenAI-style key', /\bsk-(?:proj-)?[A-Za-z0-9_-]{40,}\b/g],
  ['a Slack token', /\bxox[baprs]-[0-9A-Za-z-]{20,}\b/g],
  ['a Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/g],
  ['a password or token written in plain text', /(?:api[_-]?key|secret|token|passw(?:or)?d)["']?\s*[:=]\s*["']([A-Za-z0-9/+_=.-]{24,})["']/gi],
];
const PLACEHOLDER = /example|placeholder|your[_-]|xxxx|changeme|dummy|0000000/i;
// The placeholder allowance applies to the matched value only, never to the rest of its line. Long text is read in overlapping pieces.
export function findSecret(text: string): string | null {
  for (let at = 0; at < text.length; at += 60000) {
    const chunk = text.slice(at, at + 64000);
    for (const [kind, re] of SECRETS) { re.lastIndex = 0; let m; while ((m = re.exec(chunk))) { const value = m[1] ?? m[0]; if (PLACEHOLDER.test(value)) continue; if (m[1] !== undefined && !(/\d/.test(value) && /[A-Za-z]/.test(value))) continue; return kind; } }
  }
  return null;
}
const SIZE_CAP = 100 * 1024 * 1024; const TIME_CAP_MS = 20000;
// Returns the exit code for the commit: 0 lets it through, 1 stops it. Anything it cannot read stops it.
export function precommit(cwd: string, say: (s: string) => void): number {
  const stop = (why: string): number => { say(`\nAether stopped this commit: ${why}\nNothing was committed. What happens next is the owner's decision.\n`); return 1; };
  const started = Date.now(); const run = (args: string[], input?: string): Buffer | null => { try { return execFileSync('git', args, { cwd, input, stdio: ['pipe', 'pipe', 'ignore'], maxBuffer: SIZE_CAP + 1024 * 1024, timeout: Math.max(1, TIME_CAP_MS - (Date.now() - started)) }); } catch { return null; } };
  const raw = run(['diff', '--cached', '--raw', '-z', '--no-renames', '--no-abbrev', '--diff-filter=ACMT']); if (raw === null) return stop('the files about to be committed could not be listed, so they could not be checked for secrets.');
  const parts = raw.toString('utf8').split('\0'); const staged: { sha: string; file: string }[] = [];
  for (let i = 0; i + 1 < parts.length; i += 2) { const f = parts[i].split(' '); if (f[1] === '160000') continue; /* a nested repository, not a file */ staged.push({ sha: f[3], file: parts[i + 1] }); }
  if (!staged.length) return 0;
  if (staged.some((s) => !/^[0-9a-f]{40,64}$/.test(s.sha))) return stop('the list of files about to be committed could not be understood, so they could not be checked for secrets.');
  const sizes = run(['cat-file', '--batch-check=%(objectsize)'], staged.map((s) => s.sha).join('\n') + '\n'); if (sizes === null) return stop('the files about to be committed could not be read, so they could not be checked for secrets.');
  const total = sizes.toString().trim().split('\n').reduce((n, s) => n + (Number(s) || 0), 0);
  if (total > SIZE_CAP) return stop(`this commit holds ${Math.round(total / 1048576)} MB of files, more than the secret check can read (${SIZE_CAP / 1048576} MB). Commit it in smaller pieces.`);
  for (const s of staged) {
    if (Date.now() - started > TIME_CAP_MS) return stop('checking these files for secrets took too long. Commit them in smaller pieces.');
    const body = run(['cat-file', 'blob', s.sha]); if (body === null) return stop(`${s.file} could not be read, so it could not be checked for secrets.`);
    const kind = findSecret(body.toString('latin1')); if (kind) return stop(`${s.file} holds what looks like ${kind}, and a commit would put it in git history for good.\nTake it out of the file (use an environment variable instead), then commit again.`);
  }
  return 0;
}

// ---- installing the pre-commit hook -----------------------------------------------------------------
const BEGIN = '# >>> aether secret check >>>'; const END = '# <<< aether secret check <<<';
const q = (s: string): string => `'${s.replace(/'/g, `'\\''`)}'`;
// The program the hook runs is the one running now (in a personal install that already is the stable copy). Running setup again refreshes it.
const programPath = (): string => fs.realpathSync(process.argv[1]);
export const MISSING_LINE = "Aether's secret check is not installed here any more, so this commit was not checked.";
function block(): string {
  const node = process.execPath; const program = programPath();
  // A moved or removed program must never lock the owner out of committing: say so once, in plain words, and let the commit through.
  return [BEGIN, '# Stops a commit that would put a password or key into git history. Added by Aether (colony setup).', `if [ -f ${q(program)} ]; then ${q(node)} ${q(program)} precommit || exit 1`, `else echo ${q(MISSING_LINE)} >&2; fi`, END].join('\n');
}
function hookFile(root: string): { file: string | null; reason?: string } {
  const inRepo = git(root, ['rev-parse', '--absolute-git-dir'])?.trim(); const common = inRepo ? git(root, ['rev-parse', '--git-common-dir'])?.trim() : ''; const gitDir = common ? path.resolve(root, common) : ''; /* the shared .git, so separate working copies (worktrees) are covered too */
  if (!gitDir) return { file: null, reason: 'this folder is not a git project, so there is no git history to protect' };
  const hooks = git(root, ['rev-parse', '--git-path', 'hooks'])?.trim(); if (!hooks) return { file: null, reason: 'git did not say where its hooks live' };
  const dir = path.resolve(root, hooks); if (!within(real(dir), real(gitDir))) return { file: null, reason: `this project keeps its git hooks outside its .git folder (${dir}), where Aether does not write` };
  return { file: path.join(dir, 'pre-commit') };
}
export interface HookState { state: 'installed' | 'chained' | 'not installed' | 'no git'; reason?: string; file?: string }
// What is true right now, read from the hook file itself.
export function secretHookState(root: string): HookState {
  const h = hookFile(root); if (!h.file) return { state: /not a git project/.test(h.reason || '') ? 'no git' : 'not installed', reason: h.reason };
  let text: string; try { text = fs.readFileSync(h.file, 'utf8'); } catch { return { state: 'not installed', reason: 'the secret check has not been added yet (run colony setup)', file: h.file }; }
  if (!text.includes(BEGIN)) return { state: 'not installed', reason: 'this project has its own pre-commit hook without the secret check', file: h.file };
  try { fs.accessSync(h.file, fs.constants.X_OK); } catch { return { state: 'not installed', reason: 'the pre-commit hook is not marked as runnable', file: h.file }; }
  { const m = /if \[ -f '((?:[^']|'\\'')*)' \]/.exec(text.slice(text.indexOf(BEGIN))); const prog = m ? m[1].replace(/'\\''/g, "'") : null; if (prog && !fs.existsSync(prog)) return { state: 'not installed', reason: 'its program is missing; run /aether-lay-eggs again', file: h.file }; }
  return { state: text.replace(/^#!.*\n/, '').trim().startsWith(BEGIN) && text.trim().endsWith(END) ? 'installed' : 'chained', file: h.file };
}
// Adds the check. An existing shell hook keeps running after ours; any other kind of hook is left exactly as it is.
export function installSecretHook(root: string): HookState {
  const h = hookFile(root); if (!h.file) return secretHookState(root);
  let old: string | null = null; try { old = fs.readFileSync(h.file, 'latin1'); } catch { /* none yet */ }
  if (old === null || !old.trim()) { fs.mkdirSync(path.dirname(h.file), { recursive: true }); fs.writeFileSync(h.file, `#!/bin/sh\n${block()}\n`, { mode: 0o755 }); fs.chmodSync(h.file, 0o755); return secretHookState(root); }
  const first = old.split('\n')[0];
  if (!/^#!\s*(\/usr\/bin\/env\s+)?(\/\S*\/)?(sh|bash|dash|zsh|ksh)\b/.test(first)) return { state: 'not installed', reason: 'this project already has a pre-commit hook that is not a shell script, so it was left exactly as it is', file: h.file };
  const rest = old.slice(first.length + 1); const b = rest.indexOf(BEGIN); const e = rest.indexOf(END);
  const without = b >= 0 && e > b ? rest.slice(0, b) + rest.slice(e + END.length).replace(/^\n/, '') : rest; // refresh our own lines, keep theirs
  fs.writeFileSync(h.file, `${first}\n${block()}\n${without}`, 'latin1'); fs.chmodSync(h.file, 0o755);
  return secretHookState(root);
}
export const HONEST = 'The safety check is a seatbelt against accidents, not a wall. Secrets are stopped by the git pre-commit check; pushing, publishing, spending and deleting are asked about by Claude Code\'s own permission questions. Not caught by the safety check itself: commands wrapped in sh -c or eval, paths written with $HOME or ../, and forms like "git -C x push". It reads command text only, with no understanding of shell grammar, so it can be got round on purpose. The pre-commit check and your own permission settings are the real protection. The look for git options that write a file or run another program (--output, --no-index, --ext-diff) is the same plain text match: it knows those spellings only, so a git alias, a config setting or another option with the same effect is not seen. The project\'s own checks: Aether never lets colony check run through by itself and keeps no record of any answer. Claude Code asks; if you choose its "don\'t ask again" answer, that is your own Claude setting, it covers the saved check list from then on, and colony doctor shows when such a line is in force. colony check run can only run the commands the project\'s own files declare (it takes no command of its own, and Aether keeps no list of its own that could be changed). Not covered: a change to the project\'s own package.json scripts changes what a listed command such as npm test does, exactly as it would with plain Claude. Hand edits of Aether\'s records under .colony/ are asked about. Aether\'s own helpers are turned back, without a question, from raw shell searches and raw test commands: they look with the Read, Grep and Glob tools and test through colony check run.';
