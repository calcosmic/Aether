// The records: where they live, how they are read and written, the event chain,
// the working-tree fingerprint, and the derived (never set) status of each phase.
import { checkPlan } from './checks.ts';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { sha, now, readJson, readFile, writeJson, writeAtomic, lock, git, home, exists, walk, cut, daysSince, protectedPath, realPath, safeUnder } from './util.ts';

export function findProject(flag?: string, cwdOnly = false): string {
  if (flag) return realPath(flag); // a linked folder is a real project: it is always worked in by its real path
  if (!cwdOnly && process.env.COLONY_PROJECT) return realPath(process.env.COLONY_PROJECT);
  let d = process.cwd(); let gitTop: string | null = null;
  for (;;) {
    if (exists(path.join(d, '.colony', 'project.json'))) return d;
    if (!gitTop && exists(path.join(d, '.git'))) gitTop = d;
    const up = path.dirname(d); if (up === d) break; d = up;
  }
  return gitTop || process.cwd();
}

const FILES: Record<string, any> = {
  project: () => ({ schema: 1, name: '', kind: 'general', created_at: now(), goal: '', charter: null, decisions: [], settings: {} }),
  plan: () => ({ schema: 1, target: null, cap: null, history: [], accepted: false, phases: [], next_key: 1 }),
  notes: () => ({ notes: [] }), flags: () => ({ flags: [] }), lessons: () => ({ lessons: [] }),
  midden: () => ({ entries: [] }), graves: () => ({ graves: [] }), shelf: () => ({ ideas: [] }), live: () => ({ out: [] }),
};

export class Colony {
  root: string; dir: string; private cache: Record<string, any> = {}; private dirty = new Set<string>();
  private release: (() => void) | null = null; touched: string[] = [];
  constructor(root: string) { this.root = root; this.dir = path.join(root, '.colony'); }
  get isSetup(): boolean { return exists(path.join(this.dir, 'project.json')); }
  p(...parts: string[]): string { return path.join(this.dir, ...parts); }
  lock(): void { if (!this.release) { this.release = lock(this.dir); this.cache = {}; } }
  unlock(): void { if (this.release) { this.release(); this.release = null; } }
  get(name: string): any {
    if (!(name in this.cache)) this.cache[name] = readJson(this.p(`${name}.json`), null) ?? FILES[name]();
    return this.cache[name];
  }
  set(name: string, value?: any): void { if (value !== undefined) this.cache[name] = value; this.dirty.add(name); }
  text(rel: string, data: string): void { writeAtomic(this.p(rel), data); }
  // Writes every changed record, then appends one hash-chained line to events.jsonl.
  commit(verb: string, summary: string): void {
    const writes: Record<string, string> = {};
    for (const name of this.dirty) {
      const body = JSON.stringify(this.cache[name], null, 2) + '\n';
      writeAtomic(this.p(`${name}.json`), body); if (name !== 'live') { writes[`${name}.json`] = sha(body); try { writeAtomic(this.p('lastgood', `${name}.json`), body); } catch { /* a spare copy is only a convenience */ } }
    }
    this.dirty.clear();
    for (const rel of this.touched) if (exists(this.p(rel))) writes[rel] = sha(fs.readFileSync(this.p(rel)));
    this.touched = [];
    appendEvent(this, verb, summary, writes);
  }
}

export interface Event { n: number; ts: string; verb: string; summary: string; writes: Record<string, string>; prev: string; hash: string }
export function readEvents(c: Colony): Event[] {
  return readFile(c.p('events.jsonl')).split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return { broken: l } as any; } });
}
const eventHash = (e: Omit<Event, 'hash'>): string => sha(e.prev + JSON.stringify([e.n, e.ts, e.verb, e.summary, e.writes]));
export function appendEvent(c: Colony, verb: string, summary: string, writes: Record<string, string> = {}): void {
  const file = c.p('events.jsonl'); const text = readFile(file); const lines = text.split('\n').filter(Boolean);
  let prev = 'genesis'; let n = 1;
  if (lines.length) { try { const last = JSON.parse(lines[lines.length - 1]); prev = last.hash; n = last.n + 1; } catch { prev = sha(lines[lines.length - 1]); n = lines.length + 1; } }
  const e: any = { n, ts: now(), verb, summary: cut(summary, 160), writes, prev };
  e.hash = eventHash(e);
  fs.mkdirSync(c.dir, { recursive: true });
  fs.appendFileSync(file, JSON.stringify(e) + '\n');
}
// Walks the chain. Also compares each record with the hash written when Aether last saved it.
export function checkChain(c: Colony): { ok: boolean; events: number; broken_at: number | null; hand_edits: string[] } {
  const events = readEvents(c); let prev = 'genesis'; let broken: number | null = null; const last: Record<string, string> = {};
  events.forEach((e: any, i) => {
    if (broken !== null) return;
    if (e.broken || e.prev !== prev || e.hash !== eventHash(e) || e.n !== i + 1) { broken = i + 1; return; }
    prev = e.hash; Object.assign(last, e.writes || {});
  });
  const hand: string[] = [];
  for (const [rel, h] of Object.entries(last)) {
    if (!rel.endsWith('.json') && !rel.endsWith('.jsonl')) continue;
    const f = c.p(rel); if (exists(f) && sha(fs.readFileSync(f)) !== h) hand.push(rel);
  }
  return { ok: broken === null, events: events.length, broken_at: broken, hand_edits: hand };
}

// ---- machine-wide records -------------------------------------------------
export function homeGet(name: string, fallback: any): any { return readJson(path.join(home(), `${name}.json`), fallback); }
export function homeUpdate(name: string, fallback: any, fn: (v: any) => void): any {
  const release = lock(home());
  try { const v = readJson(path.join(home(), `${name}.json`), fallback); fn(v); writeJson(path.join(home(), `${name}.json`), v); return v; } finally { release(); }
}
export function register(c: Colony, patch: Record<string, any> = {}): void {
  const proj = c.get('project');
  homeUpdate('registry', { projects: [] }, (r) => {
    let e = r.projects.find((x: any) => x.path === c.root);
    if (!e) { e = { path: c.root, added: now() }; r.projects.push(e); }
    Object.assign(e, { name: proj.name, kind: proj.kind, goal: proj.goal || '', updated: now() }, patch);
  });
}

// ---- working-tree fingerprint ---------------------------------------------
// In a git project the fingerprint is the hash git would give the whole working folder if it were
// saved right now (worked out through a throwaway index, so nothing is staged or committed).
// It depends on file contents only: saving a commit does not change it.
export interface Tree { fingerprint: string; files: Record<string, string>; git: boolean }
// Anything read back from a file and handed to git as a revision must look like a hash and nothing else.
export const isHash = (s: any): s is string => typeof s === 'string' && /^[0-9a-f]{7,64}$/.test(s);
// A snapshot read back from disk: a tampered or damaged one counts as no snapshot at all.
export function readTree(file: string): Tree | null {
  const t = readJson<any>(file, null); if (!t || typeof t !== 'object' || typeof t.files !== 'object' || t.files === null) return null;
  if (t.git ? !isHash(t.fingerprint) : typeof t.fingerprint !== 'string') return null;
  return { fingerprint: t.fingerprint, files: t.files, git: !!t.git };
}
const SKIP = (rel: string): boolean => /(^|\/)(\.git|\.colony|node_modules)(\/|$)/.test(rel);
// Copies an earlier per-project install laid into a project (its commands, helpers, skills, playbooks and guides). They are
// recognised ONLY against the trusted record in the Aether home (shipped-hashes.json: every shipped file's hash, kept by the
// installer, never read from the project): a file at one of those places that hashes to something the installer shipped is the
// installer's own copy; anything else there is the project's (edited). Nothing in the project can vouch for itself. This is used
// once, to set the copies aside; it plays no part in the change fingerprint.
export function ownCopies(root: string): { list: string | null; files: string[]; edited: string[] } {
  const out: string[] = []; const edited: string[] = []; const t = readJson<any>(path.join(home(), 'shipped-hashes.json'), null);
  const ok = t && typeof t === 'object' && !Array.isArray(t) && t.files && typeof t.files === 'object' && !Array.isArray(t.files);
  const trusted: Record<string, string[]> = {}; if (ok) for (const [k, v] of Object.entries<any>(t.files)) if (/^\.claude\/(commands|agents|skills|aether\/playbooks|aether\/library)\/[^\0]+$/.test(k) && !k.split('/').includes('..') && Array.isArray(v) && v.every((x) => typeof x === 'string' && /^[0-9a-f]{64}$/.test(x))) trusted[k] = v;
  const m = readJson<any>(path.join(root, '.claude/aether/installed.json'), null); const named = m && typeof m === 'object' && m.files && typeof m.files === 'object' && !Array.isArray(m.files) ? Object.keys(m.files).filter((k) => /^\.claude\/(commands|agents|skills|aether\/playbooks|aether\/library)\/[^\0]+$/.test(k) && !k.split('/').includes('..')) : []; // only ever to NAME a file as "left", never to trust it
  for (const rel of new Set([...Object.keys(trusted), ...named])) { const f = safeUnder(root, rel); if (!f) continue; try { const st = fs.lstatSync(f); if (!st.isFile() || st.isSymbolicLink()) continue; if (trusted[rel]?.includes(sha(fs.readFileSync(f)))) out.push(rel); else if (named.includes(rel)) edited.push(rel); } catch { /* not there */ } } // a file the project's list names but whose bytes the installer never shipped is only ever KEPT (a claim in the project can protect a file, never expose one)
  let list: string | null = null; try { const st = fs.lstatSync(path.join(root, '.claude/aether/installed.json')); if (st.isFile() && !st.isSymbolicLink()) list = '.claude/aether/installed.json'; } catch { /* none */ }
  return { list, files: out.sort(), edited: edited.sort() };
}
export function tree(root: string, forSavePoint = false): Tree {
  const top = git(root, ['rev-parse', '--show-toplevel']);
  if (top !== null) {
    const tmp = path.join(os.tmpdir(), `colony-index-${process.pid}-${Date.now()}`);
    try {
      const idx = path.resolve(root, (git(root, ['rev-parse', '--git-path', 'index']) || '').trim());
      // The copy keeps the index's own time: git decides whether a same-size file edited in the same second "may have changed" by comparing
      // file times with the index's, and a copy stamped later would make it trust a stale entry and miss the edit.
      if (exists(idx)) { fs.copyFileSync(idx, tmp); try { const st = fs.statSync(idx); fs.utimesSync(tmp, st.atime, st.mtime); } catch { /* keep the copy as it is */ } }
      const env = { ...process.env, GIT_INDEX_FILE: tmp, GIT_LITERAL_PATHSPECS: '1' };
      // A save point is written into git's own objects, so anything settings-shaped is never hashed into it: tracked settings files stay as the
      // index has them, untracked or git-ignored ones (they may hold keys) and their backups never enter. (No owner text is in this call, so it
      // uses git's pattern pathspecs, not the literal ones.) A check's fingerprint keeps them.
      const stage = forSavePoint ? git(top.trim(), ['add', '-A', '--', '.', ':(exclude,glob,icase)**/.claude/settings*', ':(exclude,glob,icase).claude/settings*'], { ...process.env, GIT_INDEX_FILE: tmp }) : git(top.trim(), ['add', '-A', '--', '.'], env);
      if (stage !== null) {
        const h = git(top.trim(), ['write-tree'], env);
        if (h) return { fingerprint: h.trim().slice(0, 24), files: {}, git: true };
      }
    } finally { try { fs.rmSync(tmp, { force: true }); fs.rmSync(tmp + '.lock', { force: true }); } catch { /* nothing to tidy */ } }
  }
  const files: Record<string, string> = {};
  for (const rel of walk(root, (r) => SKIP(r))) { try { const st = fs.statSync(path.join(root, rel)); files[rel] = `${st.size}:${Math.round(st.mtimeMs)}`; } catch { /* vanished */ } }
  return { fingerprint: sha(Object.keys(files).sort().map((k) => `${k}=${files[k]}`).join('\n')).slice(0, 24), files, git: false };
}
// A save point git can restore from: a commit object holding every file as it stands (untracked ones
// too), kept under a private ref. The working folder, the index and the branch are not touched.
export function savePoint(root: string, ref: string, message: string): string | null {
  if (!/^refs\/aether\/[a-z0-9-]+$/.test(ref)) return null;
  const t = tree(root, true); if (!t.git || !isHash(t.fingerprint)) return null; const full = (git(root, ['rev-parse', '--verify', '-q', '--end-of-options', `${t.fingerprint}^{tree}`]) || '').trim(); if (!isHash(full)) return null;
  const head = (git(root, ['rev-parse', '--verify', '-q', 'HEAD']) || '').trim(); const id = ['-c', 'user.name=Aether', '-c', 'user.email=aether@localhost'];
  const commit = (git(root, [...id, 'commit-tree', full, ...(isHash(head) ? ['-p', head] : []), '-m', message]) || '').trim(); if (!isHash(commit)) return null;
  return git(root, ['update-ref', ref, commit]) !== null ? commit : null;
}
// THE one roll-back, for a phase and for a swarm fix alike. It does exactly two things:
//  (a) files that existed at the save point and that git tracks are put back with `git restore`;
//  (b) files created since are NOT moved or deleted: they are listed, and he is asked about them.
// The save point is whatever the private git ref holds, never what a record file says. `only` narrows it to
// named files (paths from the project folder). Nothing here renames, deletes or copies a file.
export function rollBack(root: string, ref: string, undoRef: string, opts: { only?: string[]; preview?: boolean; noted?: any } = {}): any {
  const cannot = (reason: string, more: any = {}) => ({ ok: false, changed: false, reason, ...more });
  if (!/^refs\/aether\/[a-z0-9-]+$/.test(ref) || !/^refs\/aether\/[a-z0-9-]+$/.test(undoRef)) return cannot('That is not a save point of Aether\'s, so nothing was rolled back.');
  const top = git(root, ['rev-parse', '--show-toplevel'])?.trim(); if (!top) return cannot('git could not say where this project starts, so nothing was rolled back.');
  const sp = (git(top, ['rev-parse', '--verify', '-q', '--end-of-options', `${ref}^{commit}`]) || '').trim(); if (!isHash(sp)) return cannot('There is no save point to go back to, so nothing was rolled back.');
  if (opts.noted !== undefined && opts.noted !== sp) return cannot('The note of the save point does not match the save point git holds, so nothing was rolled back.');
  const present = tree(root).fingerprint; if (!isHash(present)) return cannot('git could not read the present files, so nothing was rolled back.');
  // -z gives every file name exactly as it is (no quoting), one status and one name at a time.
  const diff = git(top, ['diff', '--name-status', '--no-renames', '-z', '--end-of-options', sp, present, '--']); if (diff === null) return cannot('git could not compare the files with the save point, so nothing was rolled back.');
  const parts = diff.split('\0'); let rows: string[][] = []; for (let i = 0; i + 1 < parts.length; i += 2) rows.push([parts[i], parts[i + 1]]);
  if (rows.some((r) => !/^[AMDT]$/.test(r[0]))) return cannot('git described a change this rollback does not understand, so nothing was rolled back.');
  if (opts.only) {
    const want = new Set<string>(); const strange: string[] = [];
    for (const f of opts.only) { const abs = typeof f === 'string' && f && !f.includes('\0') && !path.isAbsolute(f) && !f.split(/[\\/]/).includes('..') ? path.resolve(root, f) : ''; const rel = abs ? path.relative(fs.realpathSync.native(top), (() => { try { return path.join(fs.realpathSync.native(path.dirname(abs)), path.basename(abs)); } catch { return abs; } })()).split(path.sep).join('/') : ''; if (!rel || rel.startsWith('..')) strange.push(String(f)); else want.add(rel); }
    if (strange.length) return cannot(`These are not files of this project: ${strange.join(', ')}. Nothing was rolled back.`);
    rows = rows.filter((r) => want.has(r[1]));
  }
  const listed = git(top, ['ls-files', '-z']); if (listed === null) return cannot('git could not list the files it tracks, so nothing was rolled back.'); const tracked = new Set(listed.split('\0').filter(Boolean));
  const guarded = (f: string) => protectedPath(top, path.join(top, f));
  const existed = rows.filter((r) => r[0] !== 'A').map((r) => r[1]); const skipped = [...new Set(rows.map((r) => r[1]).filter(guarded))];
  const restore = existed.filter((f) => tracked.has(f) && !skipped.includes(f)); const untracked = existed.filter((f) => !tracked.has(f) && !skipped.includes(f));
  const fresh = rows.filter((r) => r[0] === 'A').map((r) => r[1]).filter((f) => !skipped.includes(f));
  const lines = (restored: string[]) => ({ line: `💾 Rolled back to the save point: ${restored.length} file${restored.length === 1 ? '' : 's'} put back.`,
    new_files_line: fresh.length ? `These new files were left in place: ${fresh.slice(0, 12).join(', ')}${fresh.length > 12 ? `, and ${fresh.length - 12} more` : ''}` : null,
    not_put_back_line: untracked.length || skipped.length ? `Not put back (git does not track them, or a roll-back never touches them): ${[...untracked, ...skipped].slice(0, 12).join(', ')}` : null });
  const base = { save_point: sp, new_files_left: fresh, not_tracked: untracked, skipped };
  if (opts.preview || !restore.length) return { ...base, preview: true, changed: false, would_restore: restore, ...lines([]), line: restore.length ? `Would put back ${restore.length} file${restore.length === 1 ? '' : 's'}.` : 'No file needs putting back: the tracked files already match the save point.', note: 'nothing was changed' };
  const before = savePoint(root, undoRef, 'Aether: files as they were before a roll-back'); if (!before) return cannot('Could not save the present files first, so nothing was rolled back.');
  // File names are passed to git as plain names, never as patterns. Every git answer is checked; a failure stops it there.
  const literal = { ...process.env, GIT_LITERAL_PATHSPECS: '1' }; const restored: string[] = [];
  for (let i = 0; i < restore.length; i += 100) { const chunk = restore.slice(i, i + 100).filter((f) => !guarded(f)); // asked again, right before the change
    if (chunk.length && git(top, ['restore', `--source=${sp}`, '--worktree', '--', ...chunk], literal) === null) return { ok: false, changed: restored.length > 0, restored, undo_ref: undoRef, reason: `git could not put back some files (${chunk.slice(0, 3).join(', ')}${chunk.length > 3 ? ', …' : ''}), so the rollback stopped there and nothing was deleted.` };
    restored.push(...chunk); }
  return { ...base, changed: true, restored, undo: before, undo_ref: undoRef, ...lines(restored), note: 'No file was moved or deleted. Saved commits were left alone. The files as they were just before this are kept under undo_ref.' };
}
export function changedBetween(root: string, a: Tree, b: Tree): string[] {
  if (a.git && b.git) {
    if (!isHash(a.fingerprint) || !isHash(b.fingerprint) || a.fingerprint === b.fingerprint) return [];
    return (git(root, ['diff', '--name-only', '--end-of-options', a.fingerprint, b.fingerprint, '--']) || '').split('\n').filter((f) => f && !SKIP(f)).sort();
  }
  const out: string[] = [];
  for (const k of new Set([...Object.keys(a.files), ...Object.keys(b.files)])) if (a.files[k] !== b.files[k]) out.push(k);
  return out.sort();
}

// ---- plan helpers and derived status --------------------------------------
export const phases = (c: Colony): any[] => c.get('plan').phases;
export const phaseNo = (c: Colony, ph: any): number => phases(c).indexOf(ph) + 1;
export function currentPhase(c: Colony): any | null { return phases(c).find((p) => !p.advanced && !p.skipped) || null; }
export function phaseAt(c: Colony, n?: number): any | null { return n ? phases(c)[n - 1] || null : currentPhase(c); }
export function evidenceFor(c: Colony, ph: any): any[] {
  let names: string[] = []; try { names = fs.readdirSync(c.p('evidence')); } catch { return []; }
  return names.filter((f) => f.endsWith('.json')).map((f) => readJson(c.p('evidence', f), null)).filter((e) => e && (!ph || e.phase_key === ph.key))
    .sort((x, y) => (x.at < y.at ? 1 : x.at > y.at ? -1 : y.id.localeCompare(x.id)));
}
// The label a phase carries is worked out from evidence each time. Nothing sets it.
// "checked" has exactly one source: the project's WHOLE check list (colony check run --all), every line exited 0, on the
// files as they are now. A builder's own narrowed run (--only) or a one-off command is kept as evidence and shown as
// what it is ("a builder ran its own tests"), and never earns the word.
export function measure(c: Colony, ph: any, current?: Tree | null): { status: string; detail: string; checks: any[] } {
  if (ph.skipped) return { status: 'skipped', detail: ph.skipped.reason || '', checks: [] };
  const since = ph.started?.at || ''; const ev = evidenceFor(c, ph).filter((e) => e.at >= since); // newest first
  const fullRows = ev.filter((e) => e.run?.kind === 'all'); const full = fullRows.length ? fullRows.filter((e) => e.run.id === fullRows[0].run.id) : [];
  const own = new Map<string, any>(); for (const e of ev) if (e.run?.kind !== 'all' && !own.has(e.label)) own.set(e.label, e);
  const ownRows = [...own.values()]; const checks = full.length ? full : ownRows;
  const ownSay = ownRows.length ? `a builder ran its own tests (${ownRows.map((e) => `${e.label}: ${e.exit_code === 0 ? (e.tests ? `${e.tests.passed} passed` : 'passed') : `exited ${e.exit_code}`}`).join(', ')}); the project's full checks have not run` : '';
  if (ph.carried && !ev.length) return { status: 'checks not re-measured', detail: 'carried over from the older program', checks };
  if (!ph.started && !ev.length) return { status: 'pending', detail: '', checks };
  if (!full.length) {
    if (!ph.built) return { status: 'building', detail: ownSay, checks };
    if (ph.built.changed_nothing) return { status: 'built, changed nothing', detail: 'no file differs from when the phase started', checks };
    return { status: 'built, not checked', detail: ownSay || (checkPlan(c.root).commands.length ? `${ph.built.changed_files.length} files changed` : 'no check command found in this project'), checks };
  }
  const failed = full.filter((e) => e.exit_code !== 0);
  if (failed.length) return { status: 'check failed', detail: failed.map((e) => `${e.label} exited ${e.exit_code}`).join(', '), checks };
  if (full.length < Number(full[0].run.of)) return { status: 'check failed', detail: `only ${full.length} of the ${full[0].run.of} checks on the list could be run`, checks };
  if (full.some((e) => e.tests && e.tests.ran === 0)) return { status: '0 tests ran', detail: 'the command passed but ran no tests', checks };
  if (current && full.some((e) => e.tree !== current.fingerprint)) return { status: 'checked on older code', detail: 'files changed after the check ran', checks };
  return { status: 'checked', detail: full.map((e) => (e.tests ? `${e.label}: ${e.tests.ran} tests` : e.label)).join(', '), checks };
}
export function phaseLabel(c: Colony, ph: any, current?: Tree | null): string {
  if (ph.advanced) return `done — ${ph.advanced.label}`;
  return measure(c, ph, current).status;
}
export const taskBox = (status: string): string => (status === 'done' ? '[✓]' : status === 'doing' ? '[~]' : '[ ]');
export const phaseBox = (ph: any): string => (ph.advanced ? '[✓]' : ph.skipped ? '[-]' : ph.started ? '[~]' : '[ ]');

export const MILESTONES: [number, string, string][] = [
  [0, 'First Mound', 'A small pile of earth. The colony has broken ground.'],
  [1, 'Open Chambers', 'Tunnels branch outward. Feature work is underway.'],
  [4, 'Brood Stable', 'The nursery hums. Tests are consistently green.'],
  [7, 'Ventilated Nest', 'Air flows freely. Performance and latency are acceptable.'],
  [11, 'Sealed Chambers', 'Walls are hardened. Interfaces are frozen.'],
  [15, 'Crowned Anthill', 'The spire rises. The colony is release-ready.'],
];
export function milestone(c: Colony): string {
  if (c.get('project').sealed?.verified) return 'Crowned Anthill'; // a close that was not verified earns no crown
  const done = phases(c).filter((p) => p.advanced).length; let name = MILESTONES[0][1];
  for (const [min, n] of MILESTONES.slice(0, 5)) if (done >= min) name = n;
  return name;
}

// ---- steering-note strength (fades with age; pinned never fades) ------------
const LIFE: Record<string, number> = { focus: 30, redirect: 90, feedback: 30 };
export function noteStrength(n: any): number {
  if (n.pinned) return n.strength;
  if (n.expires_at && n.expires_at < now()) return 0;
  return Math.max(0, Math.round(n.strength * (1 - daysSince(n.armed_at || n.created_at) / (LIFE[n.type] || 30))));
}
export const activeNotes = (c: Colony): any[] => c.get('notes').notes.filter((n: any) => !n.dropped && noteStrength(n) >= 5)
  .sort((a: any, b: any) => (a.type === 'redirect' ? 0 : 1) - (b.type === 'redirect' ? 0 : 1) || noteStrength(b) - noteStrength(a));
export const STRENGTH = ['guess', 'habit', 'proven'];
export const lessonStrength = (l: any): string => STRENGTH[Math.min(2, l.confirmations || 0)];
export const lessonScore = (l: any): number => [0.5, 0.7, 0.9][Math.min(2, l.confirmations || 0)];
// Trust, 0-100: what its confirmations earn (50 / 70 / 90), less a fade of one point a day once 60 days pass without a fresh confirmation (at most 40),
// less 20 for each lesson the records say contradicts it, plus 5 for each that supports it (at most 10). Computed from the records, never stored.
export const lessonTrust = (l: any): number => { const base = [50, 70, 90][Math.min(2, l.confirmations || 0)]; const age = daysSince(l.last_confirmed || l.created_at); const fade = age > 60 ? Math.min(40, Math.floor(age - 60)) : 0;
  return Math.max(10, Math.min(100, base - fade - 20 * (l.contradicted_by?.length || 0) + Math.min(10, 5 * (l.supported_by?.length || 0)))); };
export const lessonLine = (l: any): string => `[${lessonScore(l).toFixed(1)}] ${l.category || 'general'}: ${l.text}`;
export const topLessons = (c: Colony, n: number): any[] => [...c.get('lessons').lessons].sort((a, b) => (b.confirmations || 0) - (a.confirmations || 0) || (a.created_at < b.created_at ? 1 : -1)).slice(0, n);
// A flag raised by a condition (a setting, a missing hook) stops counting as open the moment the condition is gone;
// the next writing verb records it as resolved. The conditions themselves are registered by the code that raises them.
const CONDITIONS: Record<string, (c: Colony) => boolean> = {}; const condCache = new WeakMap<Colony, Map<string, boolean>>();
export const flagCondition = (name: string, stillTrue: (c: Colony) => boolean): void => { CONDITIONS[name] = stillTrue; };
export const conditionOf = (f: any): string | null => f.condition || (f.source === 'setup' && /run unasked/.test(f.title || '') ? 'unasked_checks' : f.source === 'setup' && /^Secret check not installed/.test(f.title || '') ? 'secret_check' : null);
export function flagOpen(c: Colony, f: any): boolean {
  if (f.resolved) return false; const k = conditionOf(f); if (!k || !CONDITIONS[k]) return true;
  let m = condCache.get(c); if (!m) condCache.set(c, (m = new Map())); if (!m.has(k)) { try { m.set(k, CONDITIONS[k](c)); } catch { m.set(k, true); } } return m.get(k)!;
}
export const flagsChanged = (c: Colony): void => { condCache.delete(c); };
export const openFlags = (c: Colony, type?: string): any[] => c.get('flags').flags.filter((f: any) => flagOpen(c, f) && (!type || f.type === type));

// ---- what to do next (computed from state, never remembered) ----------------
export interface NextCmd { command: string; emoji: string; reason: string }
export function computeNext(c: Colony, withTree = true): { stage: string; commands: NextCmd[]; sentence: string } {
  const cmds: NextCmd[] = []; const add = (command: string, emoji: string, reason: string) => cmds.push({ command, emoji, reason });
  if (!c.isSetup) { add('/aether-lay-eggs', '🥚', 'Set up Aether in this folder (one time, safe to repeat)'); add('/aether-help', '🐜', 'Every command, grouped'); return { stage: 'not set up', commands: cmds, sentence: 'Aether is not set up in this folder yet.' }; }
  const proj = c.get('project'); const all = phases(c);
  if (!proj.goal && proj.charter_draft) { add('/aether-init', '🥚', 'Show the charter again so you can approve it'); add('/aether-status', '📊', 'Where things stand'); return { stage: 'charter waiting for approval', commands: cmds, sentence: 'A charter is written and waiting for your approval.' }; }
  if (!proj.goal) { add('/aether-init "<your goal>"', '🥚', 'Start a project: say the goal, approve the charter'); add('/aether-quick "<small job>"', '⚡', 'One small job, one helper, no plan'); if (!exists(c.p('survey')) || !fs.readdirSync(c.p('survey')).length) add('/aether-colonize', '🗺️', 'Survey the existing code first'); add('/aether-council', '📜', 'Talk through what you want before deciding'); add('/aether-tunnels', '🕳️', 'Browse past projects'); add('/aether-help', '🐜', 'Every command, grouped'); return { stage: 'no goal', commands: cmds, sentence: 'Set up, with no goal yet.' }; }
  if (proj.sealed) {
    add('/aether-entomb', '⚰️', 'File this finished project in the archive'); add('/aether-tunnels', '🕳️', 'Browse past projects'); add('/aether-status', '📊', 'Review the finished project');
    return { stage: 'sealed', commands: cmds, sentence: `Finished and marked ${proj.sealed.label}.` };
  }
  if (!all.length) {
    add('/aether-plan', '📋', 'Draw up the phases'); if (!(proj.decisions || []).some((d: any) => d.area !== 'debate')) add('/aether-discuss', '💬', 'Settle direction first');
    if (!exists(c.p('survey')) || !fs.readdirSync(c.p('survey')).length) add('/aether-colonize', '🗺️', 'Survey the existing code');
    return { stage: 'no plan', commands: cmds, sentence: 'Goal set. No plan yet.' };
  }
  const blockers = openFlags(c, 'blocker'); const cur = currentPhase(c);
  if (!cur) {
    add('/aether-seal', '🏺', 'Mark the project finished'); add('/aether-status', '📊', 'Review before finishing');
    return { stage: 'all phases done', commands: cmds, sentence: 'Every phase is done.' };
  }
  const n = phaseNo(c, cur); const m = measure(c, cur, withTree ? tree(c.root) : null); let stage = m.status;
  if (m.status === 'pending') add(`/aether-build ${n}`, '🔨', `Build Phase ${n}: ${cut(cur.name, 40)}`);
  else if (m.status === 'building') add(`/aether-build ${n}`, '🔨', `Carry on building Phase ${n}`);
  else if (m.status === 'check failed' || m.status === '0 tests ran') {
    stage = 'problems';
    add(`/aether-swarm "${cut(m.detail, 40)}"`, '🔥', 'Send the bug-hunting swarm at what the check found'); add('/aether-continue', '➡️', 'Check again once it is fixed');
  } else if (m.status === 'built, changed nothing') { add(`/aether-build ${n}`, '🔨', `Phase ${n} changed nothing — build it again`); add('/aether-continue', '➡️', 'Or check and move on anyway'); }
  else if (m.status === 'checked on older code') add('/aether-continue', '➡️', `Check Phase ${n} again on the present code`);
  else add('/aether-continue', '➡️', m.status === 'checked' ? `Phase ${n} is checked — move on` : `Check Phase ${n} and move on`);
  if (blockers.length) add('/aether-flags', '🚩', `${blockers.length} open blocker${blockers.length === 1 ? '' : 's'} to look at`);
  add('/aether-status', '📊', 'Check progress');
  return { stage, commands: cmds, sentence: `Phase ${n} of ${all.length}: ${cur.name} — ${m.status}.` };
}

// A note the program left by itself from the failure log (here, or in the project it was imported from). It is shown
// under its own heading, never among the owner's notes.
// A note that came in from another project or an archive: shown under its own heading, never as the owner's own words here.
export const fromImport = (n: any): boolean => String(n?.source || '').startsWith('imported from');
export const fromLog = (n: any): boolean => n?.source === 'midden';
export const NOTICED = 'Noticed by Aether (from the failure log)';
// The source every imported note is given, whichever way it came in: a failure-log note stays marked as one.
export const importedSource = (from: string, n: any): string => `imported from ${from}`;
