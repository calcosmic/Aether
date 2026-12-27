// Pause and resume, seal (finish), entomb (file away), tunnels (browse every archive, old and new),
// adopting a live older project, and the record health check.
import { secretHookState, HONEST } from './guard.ts';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { Args, str, num, csv, now, sha, exists, readJson, readFile, readPlain, writeJson, cut, slug, walk, git, confine, local, home, safeUnder } from './util.ts';
import { importedSource, Colony, register, tree, readTree, changedBetween, phases, phaseNo, currentPhase, measure, activeNotes, noteStrength, computeNext, milestone, checkChain, openFlags, lessonLine, lessonTrust, topLessons, flagOpen } from './store.ts';
import { ensure, writeContext, unaskedChecks, settleFlags } from './core.ts';
import { addNote, importNote, addLesson, promoteLists, shareCandidates, universalSuggestions, makeUniversal, oldLessons } from './memory.ts';
import { helpersOut } from './helpers.ts';

// ---- pause / resume -------------------------------------------------------------
// While paused, memory is tidied: the same lesson written twice becomes one (keeping the stronger count), and the lessons that have
// faded below 40% trust and the notes nearly gone are counted so the owner can see them. Nothing is deleted except the exact duplicates.
export function tidyMemory(c: Colony): { merged: number; weak_lessons: number; fading_notes: number } {
  const book = c.get('lessons'); const seen = new Map<string, any>(); const keep: any[] = []; let merged = 0;
  for (const l of book.lessons) { const key = String(l.text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); const first = seen.get(key);
    if (first) { first.confirmations = Math.min(9, Math.max(first.confirmations || 0, l.confirmations || 0)); first.shared = !!(first.shared || l.shared); merged++; } else { seen.set(key, l); keep.push(l); } }
  if (merged) { book.lessons = keep; c.set('lessons'); }
  return { merged, weak_lessons: keep.filter((l) => lessonTrust(l) < 40).length, fading_notes: c.get('notes').notes.filter((n: any) => noteStrength(n) > 0 && noteStrength(n) < 0.25 * 100).length };
}
export function pause(c: Colony, a: Args): any {
  ensure(c); const proj = c.get('project'); const t = tree(c.root); const tidied = tidyMemory(c);
  proj.paused = { tidied, at: now(), note: str(a.flags.note, a.pos.join(' ')), tree: t.fingerprint, branch: (git(c.root, ['rev-parse', '--abbrev-ref', 'HEAD']) || '').trim(), head: (git(c.root, ['rev-parse', 'HEAD']) || '').trim() };
  writeJson(c.p('snapshots', 'pause.json'), t); c.set('project'); writeContext(c, proj.paused.note);
  c.commit('pause', `Paused${proj.paused.note ? ': ' + proj.paused.note : ''}`);
  return { path: '.colony/HANDOFF.md', next: computeNext(c).commands[0], card: 'pause' };
}
export function resumeInfo(c: Colony): any {
  const proj = c.get('project'); const p = proj.paused; const nx = computeNext(c);
  const fromNote = !!p && exists(c.p('HANDOFF.md')); const drift: any = { changed_since_pause: false, files: [], branch: (git(c.root, ['rev-parse', '--abbrev-ref', 'HEAD']) || '').trim(), head_moved: false, branch_changed: false };
  if (p) {
    const before = readTree(c.p('snapshots', 'pause.json')); const t = tree(c.root);
    // Aether's own installed files (an update between chats) are not his project drifting.
    if (before) { drift.files = changedBetween(c.root, before, t).filter((f) => !/^\.claude\/(aether\/|(commands|agents|skills)\/(aether-|colony-))/.test(f)).slice(0, 30); drift.changed_since_pause = drift.files.length > 0; }
    drift.head_moved = !!p.head && p.head !== (git(c.root, ['rev-parse', 'HEAD']) || '').trim(); drift.branch_changed = !!p.branch && p.branch !== drift.branch;
  }
  // No pause was written (the chat was closed, or crashed, mid-work): there is no pause snapshot, so the honest comparison is
  // with the files as they were when the unfinished phase started building — that is what the interrupted work left behind.
  const cur = currentPhase(c); let since_phase_start: any = null;
  if (!p && cur?.started && !cur.built) { const before = readTree(c.p('snapshots', `${cur.key}.json`)); if (before) { const files = changedBetween(c.root, before, tree(c.root)); since_phase_start = { phase: phaseNo(c, cur), files: files.slice(0, 30), count: files.length }; } }
  // Helpers that were sent and never handed back. After a chat was closed mid-build these are the ones cut off.
  const not_back = helpersOut(c).map((h) => ({ name: h.name, label: h.label, task: h.task, sent_at: h.at }));
  return { source: fromNote ? 'pause note' : 'rebuilt from records', paused_at: p?.at || null, note: p?.note || '', drift, since_phase_start, not_back, next: nx.commands[0], sentence: nx.sentence };
}
export function resume(c: Colony, _a: Args): any {
  if (!c.isSetup) return { setup: false, source: 'nothing to resume', card: 'next' };
  // A record that is there but cannot be read is reported as damaged; resume never guesses past it (and never writes over it).
  const unreadable = ['project', 'plan'].filter((f) => exists(c.p(`${f}.json`)) && readJson(c.p(`${f}.json`), null) === null).map((f) => `${f}.json`);
  if (unreadable.length) return { damaged: true, hand_edits: unreadable, source: 'records cannot be read', sentence: `${unreadable.join(' and ')} cannot be read, so nothing was changed.`, next: { command: '/aether-medic', emoji: '🩹', reason: 'Repair the records, with a backup first' }, card: 'doctor' };
  const info = resumeInfo(c); const chain = checkChain(c); info.damaged = !chain.ok; info.hand_edits = chain.hand_edits; const proj = c.get('project'); proj.last_resume = { at: now(), ...info, next: undefined }; proj.paused = null;
  c.set('project'); c.commit('resume', `Resumed (${info.source})${info.drift.changed_since_pause ? `; ${info.drift.files.length} files changed while away` : ''}`);
  return { ...info, card: 'resume' };
}

// ---- seal: says truthfully whether the work was verified, and never closes unverified work before the owner has said so ----
// Verified means: there is a plan, and every phase that was not skipped passed the project's WHOLE check list on its
// files and was then moved on (advanced) with that label. A phase that was built — even one whose checks passed — but
// never moved on is not verified. Seal runs no check of its own and never changes a label.
export const SEAL_PAGES = ['CROWNED-ANTHILL.md', 'CLOSED-NOT-VERIFIED.md'];
export function sealOutcome(c: Colony): { verified: boolean; label: string; unverified: number[]; why: string[]; check_with: string | null; recheck?: number[] } {
  const all = phases(c); const t = tree(c.root); const bad: number[] = []; const why: string[] = []; const recheck: number[] = [];
  if (!all.length) return { verified: false, label: 'not verified: there is no plan', unverified: [], why: ['Nothing was planned or built, so there is nothing that could have been checked.'], check_with: null };
  all.forEach((p, i) => {
    if (p.skipped) return; const n = i + 1; const name = `Phase ${n} (${cut(p.name, 40)})`;
    if (p.advanced) { if (p.advanced.label !== 'checked') { bad.push(n); recheck.push(n); why.push(`${name} was moved on as "${p.advanced.label}", not as checked.`); } return; }
    const m = measure(c, p, t).status; bad.push(n);
    why.push(m === 'checked' ? `${name} passed its checks but has not been moved on (advanced) yet.` : m === 'pending' ? `${name} has not been built.` : `${name} is "${m}" and has not been moved on (advanced).`);
  });
  if (!bad.length && !all.some((p) => p.advanced && !p.skipped)) return { verified: false, label: 'not verified: every phase was skipped', unverified: [], why: ['Every phase was skipped, so nothing was built or checked.'], check_with: null };
  const cur = currentPhase(c); const check_with = bad.length && cur ? computeNext(c).commands[0].command : null;
  return bad.length ? { verified: false, label: `not verified: phase${bad.length === 1 ? '' : 's'} ${bad.join(', ')}`, unverified: bad, why, check_with, recheck } : { verified: true, label: 'verified', unverified: [], why: [], check_with: null };
}
export function seal(c: Colony, a: Args): any {
  if (a.flags.dry || a.flags['dry-run'] || a.flags.preview) { const o = sealOutcome(c); return { dry: true, sealed: !!c.get('project').sealed, ...o, candidates: shareCandidates(c), suggest_universal: universalSuggestions(c), ask: o.verified ? null : 'Close anyway as not verified? yes / no', changed: false, card: o.verified ? 'seal' : 'seal-ask' }; }
  const odd = Object.keys(a.flags).filter((k) => !['word', 'promote', 'also', 'universal', 'achievement', 'json', 'project', 'force'].includes(k)); if (odd.length || a.pos.length) return { ok: false, changed: false, reason: `seal did not understand ${[...odd.map((k) => '--' + k), ...a.pos].join(', ')}, so nothing was changed. Use: colony seal [--dry] [--word "…"] [--promote ids] [--also ids] [--universal shared-lesson ids] [--achievement "…"]` };
  ensure(c); const proj = c.get('project'); const out = sealOutcome(c); const first = !proj.sealed;
  const word = str(a.flags.word) || proj.sealed?.owner_word || ''; const achievement = str(a.flags.achievement) || proj.sealed?.achievement || '';
  // Not verified, and the owner has not been asked yet: nothing is closed. The question comes first (card "seal-ask");
  // his own words then come back in --word.
  if (!out.verified && !word) return { sealed: !!proj.sealed, changed: false, needs_owner_word: true, ...out, ask: 'Close anyway as not verified? yes / no', reason: 'This project is not verified, so it is closed only on the owner\'s own word: show him the "seal-ask" card, and if he says yes run colony seal --word "<his words>".', card: 'seal-ask' };
  proj.sealed = { at: proj.sealed?.at || now(), ...out, owner_word: out.verified ? (str(a.flags.word) || '') : word, achievement, version: (proj.version || 0) + (first ? 1 : 0) }; if (first) proj.version = proj.sealed.version;
  let promoted = 0; const ids = csv(a.flags.promote);
  // Nothing reaches the shared lessons by itself: only the ids the owner ticked at the seal step (--promote) are shared.
  const shared = promoteLists(c, ids, csv(a.flags.also)); promoted = shared.promoted; const universal = makeUniversal(c, csv(a.flags.universal)); proj.sealed.promoted = (proj.sealed.promoted || 0) + promoted;
  c.set('project');
  const all = phases(c); const lessons = c.get('lessons').lessons; const file = out.verified ? SEAL_PAGES[0] : SEAL_PAGES[1];
  const page = [out.verified ? '# CROWNED ANTHILL' : '# CLOSED — NOT VERIFIED', '', `- Goal: ${proj.goal}`, `- Finished: ${local(proj.sealed.at)}`, `- Outcome: ${out.label}${word ? ` — the owner said: "${word}"` : ''}`, ...out.why.map((w) => `  - ${w}`), `- Phases done: ${all.filter((p) => p.advanced).length} of ${all.length}${all.some((p) => p.skipped) ? ` (${all.filter((p) => p.skipped).length} skipped)` : ''}`, ...(out.verified ? [`- Milestone: Crowned Anthill no. ${proj.sealed.version}`] : []), '',
    ...(achievement ? ['## The Achievement', achievement, ''] : []), '## Phase recap', ...all.map((p, i) => `- Phase ${i + 1}: ${p.name} [${p.skipped ? 'skipped' : p.advanced ? p.advanced.label : measure(c, p, null).status}]`), '',
    '## Lessons carried forward', ...(lessons.length ? topLessons(c, 12).map((l) => `- ${lessonLine(l)}`) : ['- none recorded']), '',
    '## Still open', ...(openFlags(c).length ? openFlags(c).map((f: any) => `- ${f.type}: ${f.title}`) : ['- nothing']), ''].join('\n');
  for (const f of SEAL_PAGES) if (f !== file) fs.rmSync(c.p(f), { force: true });
  c.text(file, page);
  writeContext(c); // also refreshes QUEEN.md and its machine-wide copy, now that lessons may have been shared
  c.commit('seal', `Marked finished — ${out.label}${word ? ` (owner: "${cut(word, 60)}")` : ''}`);
  register(c, { stage: 'sealed' });
  return { sealed: true, changed: true, ...out, owner_word: word, promoted, refused: [...shared.refused, ...universal.refused], universal: universal.made, candidates: shareCandidates(c), page: `.colony/${file}`, version: proj.sealed.version, card: 'seal' };
}

// ---- entomb: copy, verify by hash, then clear -----------------------------------------
const NOT_ARCHIVED = (rel: string): boolean => /^(chambers|settings-backups|\.lock|\.gitignore)(\/|$)/.test(rel) || /\.tmp-\d+$/.test(rel);
export function entomb(c: Colony, a: Args): any {
  const odd = Object.keys(a.flags).filter((k) => !['name', 'json', 'project'].includes(k)); if (odd.length || a.pos.length) return { ok: false, changed: false, reason: `entomb did not understand ${[...odd.map((k) => '--' + k), ...a.pos].join(', ')}, so nothing was filed or cleared. Use: colony entomb [--name "…"]` };
  if (!c.isSetup) return { setup: false, reason: 'nothing to file away' };
  settleFlags(c); const proj = c.get('project'); const all = phases(c); const date = local(now(), false); const out = proj.sealed || { ...sealOutcome(c), at: null };
  let name = `${date}-${slug(str(a.flags.name, proj.goal || proj.name))}`; for (let i = 2; exists(c.p('chambers', name)); i++) name = `${date}-${slug(str(a.flags.name, proj.goal || proj.name))}-${i}`;
  const dest = c.p('chambers', name); const files = walk(c.dir, NOT_ARCHIVED); const entries: any[] = [];
  for (const rel of files) { const data = fs.readFileSync(c.p(rel)); fs.mkdirSync(path.dirname(path.join(dest, rel)), { recursive: true }); fs.writeFileSync(path.join(dest, rel), data); entries.push({ path: rel, sha256: sha(data), bytes: data.length }); }
  const label = proj.sealed ? out.label : `not finished — filed away unsealed (${out.label})`;
  const manifest = { schema: 'colony-chamber/1', id: name, name: proj.name, goal: proj.goal, started_at: proj.created_at, sealed_at: out.at, entombed_at: now(), sealed: !!proj.sealed, verified: !!proj.sealed && out.verified, label, owner_word: proj.sealed?.owner_word || '',
    phases_done: all.filter((p) => p.advanced).length, phases_total: all.length, milestone: milestone(c), lessons: c.get('lessons').lessons.length, notes: activeNotes(c).length, decisions: proj.decisions.length, entries };
  writeJson(path.join(dest, 'manifest.json'), manifest);
  const bad = verifyEntries(dest, entries.map((e) => ({ path: e.path, hash: e.sha256 })));
  if (bad.length) { c.commit('entomb', `Archive copy did not verify (${bad.length} files differ) — nothing was cleared`); return { chamber: name, path: path.relative(c.root, dest), files: entries.length, verified: false, mismatched: bad, cleared: false, card: 'entomb' }; }
  // Verified: clear the working records. Lessons stay at full strength and open flags carry forward. Steering notes were
  // about the project just filed, so only the ones the owner pinned travel on; the rest stay readable in the archive.
  const notes = c.get('notes'); notes.notes = notes.notes.filter((n: any) => !n.dropped && n.pinned && noteStrength(n) >= 5); c.set('notes');
  const flags = c.get('flags'); flags.flags = flags.flags.filter((f: any) => flagOpen(c, f)).map((f: any) => ({ ...f, phase: undefined, carried_from: name })); c.set('flags');
  c.set('project', { schema: 1, name: proj.name, kind: proj.kind, created_at: now(), goal: '', charter: null, decisions: [], settings: proj.settings || {}, version: proj.version || 0, last_chamber: name });
  c.set('plan', { schema: 1, target: null, cap: null, history: [], accepted: false, phases: [], next_key: 1 }); c.set('midden', { entries: [] });
  for (const rel of ['evidence', 'snapshots', 'oracle', 'dreams', 'reports', 'briefs', 'spawns.jsonl', 'live.json', 'CONTEXT.md', 'HANDOFF.md', ...SEAL_PAGES]) fs.rmSync(c.p(rel), { recursive: true, force: true });
  c.commit('entomb', `Filed in chamber ${name} (${entries.length} files, copy verified)`);
  register(c, { stage: 'filed away', goal: '' });
  return { chamber: name, path: path.relative(c.root, dest), files: entries.length, verified: true, cleared: true, label, kept: { lessons: c.get('lessons').lessons.length, flags: flags.flags.length, notes: notes.notes.length }, card: 'entomb' };
}
function verifyEntries(dir: string, entries: { path: string; hash: string }[]): string[] {
  return entries.filter((e) => { try { return sha(fs.readFileSync(path.join(dir, e.path))) !== e.hash.replace(/^sha256:/, ''); } catch { return true; } }).map((e) => e.path);
}

// ---- tunnels: one view over four record shapes, three of them old and read-only --------------
export interface Chamber { id: string; shape: 'colony' | 'shell' | 'ts'; date: string; name: string; goal: string; phases_done: number; phases_total: number; milestone: string; outcome: string; path: string; store?: string; at?: string; stored_outcome?: string }
// What an archive's OWN records say, worked out each time it is shown (the archive is never rewritten). An archive
// labelled "verified" whose saved plan shows a phase that was never checked and moved on is shown as what it is.
// The same rule as sealOutcome, read from the plan saved inside the archive. It can only take the word "verified" away,
// never grant it; an archive without a readable plan keeps the label it was filed with.
export function archiveEvidence(dir: string, stored: string): string {
  if (!/^verified/.test(String(stored || ''))) return stored;
  const plan = readJson<any>(path.join(dir, 'plan.json'), null); if (!plan || !Array.isArray(plan.phases)) return stored;
  const all: any[] = plan.phases; if (!all.length) return 'not verified: there is no plan';
  const bad = all.map((p, i) => (p.skipped || (p.advanced && p.advanced.label === 'checked') ? 0 : i + 1)).filter(Boolean);
  if (bad.length) return `not verified: phase${bad.length === 1 ? '' : 's'} ${bad.join(', ')}`;
  return all.some((p) => p.advanced && !p.skipped) ? stored : 'not verified: every phase was skipped';
}
const oldHub = (): string => process.env.AETHER_OLD_HUB || path.join(os.homedir(), '.aether');
const tsHome = (): string => process.env.AETHER_TS_HOME || path.join(os.homedir(), '.local/share/aether-ts');
const dirs = (d: string): string[] => { try { return fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => path.join(d, e.name)); } catch { return []; } };

function readNew(dir: string): Chamber | null {
  const m = readJson<any>(path.join(dir, 'manifest.json'), null); if (!m || m.schema !== 'colony-chamber/1') return null;
  const outcome = archiveEvidence(dir, String(m.label || '')); const unproven = /^not /.test(outcome);
  // A milestone name (a trophy) belongs to verified work only: an archive that is not verified carries none.
  return { id: path.basename(dir), shape: 'colony', date: local(m.entombed_at, false), name: m.name, goal: m.goal, phases_done: m.phases_done, phases_total: m.phases_total, milestone: unproven ? '' : m.milestone, outcome, path: dir, at: String(m.entombed_at || ''), ...(outcome !== m.label ? { stored_outcome: String(m.label || '') } : {}) };
}
// An older Aether's own word for how a project ended, in the plain words this one uses. A project that was closed by
// force, or left unfinished, is not verified, and so never wears a crown or a milestone name, whatever its record says.
const oldOutcome = (raw: string): string => (/forced|incomplete|unverified|abandon/i.test(raw) ? 'not verified: closed before it was finished' : raw.replace(/[_-]+/g, ' '));
// Shell and Go era: <repo>/.aether/chambers/<name>/ with COLONY_STATE.json, CROWNED-ANTHILL.md and one of two manifest shapes.
function readShell(dir: string): Chamber | null {
  const m = readJson<any>(path.join(dir, 'manifest.json'), null); const hasState = exists(path.join(dir, 'COLONY_STATE.json')); if (!m && !hasState) return null;
  let st: any = null; const state = () => (st ??= readJson<any>(path.join(dir, 'COLONY_STATE.json'), {}));
  const ph = (): any[] => state().plan?.phases || [];
  const goal = m?.goal ?? state().goal ?? ''; const total = m?.total_phases ?? ph().length; const done = m?.phases_completed ?? ph().filter((p) => p.status === 'completed').length;
  const stamp = m?.entombed_at || state().milestone_updated_at || /^(\d{4}-\d{2}-\d{2})/.exec(path.basename(dir))?.[1] || fs.statSync(dir).mtime.toISOString();
  const outcome = oldOutcome(m?.seal_outcome?.disposition || (m?.state || state().state || '').toString().toLowerCase() || 'unknown');
  return { id: path.basename(dir), shape: 'shell', date: String(stamp).slice(0, 10), name: m?.name || state().colony_name || path.basename(dir), goal: String(goal), phases_done: done, phases_total: total, milestone: /^not /.test(outcome) ? '' : m?.milestone || state().milestone || '', outcome, path: dir };
}
// TypeScript era: <store>/state/chambers/chamber-*/ with manifest.json, receipt.json, state/project/project.json.
function readTs(dir: string, store: string): Chamber | null {
  const m = readJson<any>(path.join(dir, 'manifest.json'), null); if (!m) return null;
  const pj = readJson<any>(path.join(dir, 'state', 'project', 'project.json'), {}); const ph: any[] = pj.plan?.phases || [];
  return { id: path.basename(dir), shape: 'ts', date: String(m.created_at || pj.finish?.at || '').slice(0, 10), name: path.basename(store), goal: m.goal || pj.charter?.goal || '', phases_done: ph.filter((p) => ['verified', 'done', 'finished', 'complete'].includes(p.status)).length,
    phases_total: ph.length, milestone: '', outcome: oldOutcome(String(m.outcome || pj.finish?.outcome || 'unknown')), path: dir, store };
}
// Which TypeScript-era store belongs to THIS project. Three honest signs, any one is enough: the store's own record names
// this folder; the project still carries the older Aether's identity card (.aether/engine-owner.json) and the store's
// record carries the same project id; or the store is named after the folder.
function tsStores(c: Colony, here: boolean): string[] {
  const root = tsHome(); const stores = [...dirs(root).filter((d) => path.basename(d) !== 'projects'), ...dirs(path.join(root, 'projects'))].filter((d) => exists(path.join(d, 'state', 'chambers')));
  if (!here) return stores;
  const id = readJson<any>(path.join(c.root, '.aether', 'engine-owner.json'), {})?.project_id; const mine = typeof id === 'string' && /^[0-9a-f]{16,128}$/.test(id) ? id : null;
  return stores.filter((d) => { const rec = readJson<any>(path.join(d, 'state', 'engine-project.json'), {}) || {}; return path.basename(d) === path.basename(c.root).toLowerCase() || rec.project === c.root || (mine !== null && rec.project_id === mine); });
}
// Newest first by the exact filing time: two projects filed on one day (even with the same goal) must not swap places,
// or the archive receipt shows the earlier project's folder and file count.
const newestFirst = (out: Chamber[]): Chamber[] => { const key = (x: Chamber) => x.at || x.date; return out.sort((x, y) => (key(x) < key(y) ? 1 : key(x) > key(y) ? -1 : y.id.localeCompare(x.id))); };
// This project's archives come first (newest first), then every other project's on this machine (newest first). So the
// number beside an archive on this project's own list is the same number on the whole-machine list, and opens that archive.
export function listChambers(c: Colony, o: { here?: boolean } = {}): Chamber[] {
  const out: Chamber[] = [];
  for (const d of dirs(c.p('chambers'))) { const ch = readNew(d); if (ch) out.push(ch); }
  for (const d of dirs(path.join(c.root, '.aether', 'chambers'))) { const ch = readShell(d); if (ch) out.push(ch); }
  const mine = tsStores(c, true);
  for (const s of mine) for (const d of dirs(path.join(s, 'state', 'chambers'))) { const ch = readTs(d, s); if (ch) out.push(ch); }
  newestFirst(out); if (o.here) return out;
  const others: Chamber[] = []; for (const s of tsStores(c, false)) if (!mine.includes(s)) for (const d of dirs(path.join(s, 'state', 'chambers'))) { const ch = readTs(d, s); if (ch) others.push(ch); }
  return [...out, ...newestFirst(others)];
}
export function hubSummary(): { lessons: number; projects: number; queen: boolean; path: string } {
  const h = oldHub(); const reg = readJson<any>(path.join(h, 'registry.json'), {});
  return { lessons: oldLessons(path.join(h, 'hive', 'wisdom.json')).length, projects: (reg.repos || reg.projects || reg.colonies || []).length, queen: exists(path.join(h, 'QUEEN.md')), path: h };
}
export function findChamber(c: Colony, id?: string): Chamber | null {
  if (!id) return null; const all = listChambers(c); const n = Number(id);
  if (Number.isInteger(n) && n >= 1 && n <= all.length && !all.some((x) => x.id === id)) return all[n - 1];
  return all.find((x) => x.id === id) || (all.filter((x) => x.id.includes(id)).length === 1 ? all.find((x) => x.id.includes(id))! : null);
}
export function chamberNotes(ch: Chamber): { type: string; text: string; strength?: number; pinned?: boolean; source: string }[] {
  if (ch.shape === 'colony') return (readJson<any>(path.join(ch.path, 'notes.json'), { notes: [] }).notes || []).filter((n: any) => !n.dropped).map((n: any) => ({ type: n.type, text: n.text, strength: n.strength, pinned: n.pinned, source: String(n.source || 'unknown') }));
  if (ch.shape === 'shell') {
    const sig: any[] = readJson<any>(path.join(ch.path, 'pheromones.json'), null)?.signals || readJson<any>(path.join(ch.path, 'COLONY_STATE.json'), {}).signals || [];
    return sig.map((s) => ({ type: String(s.type || '').toLowerCase(), text: String(typeof s.content === 'string' ? s.content : s.content?.text || ''), strength: Math.round(Number(s.strength ?? 0.8) * 100), source: String(s.source || 'unknown') })).filter((n) => n.text);
  }
  return (readJson<any>(path.join(ch.store!, 'state', 'steering', 'notes.json'), { notes: [] }).notes || []).map((n: any) => ({ type: String(n.kind || 'feedback').replace('avoid', 'redirect'), text: String(n.text || ''), pinned: !!n.pinned, source: String(n.source || 'unknown') })).filter((n: any) => n.text);
}
export function chamberLessons(ch: Chamber): { text: string; category: string; confirmations: number }[] {
  if (ch.shape === 'colony') return (readJson<any>(path.join(ch.path, 'lessons.json'), { lessons: [] }).lessons || []).map((l: any) => ({ text: l.text, category: l.category, confirmations: l.confirmations || 0 }));
  if (ch.shape === 'shell') { const mem = readJson<any>(path.join(ch.path, 'COLONY_STATE.json'), {}).memory || {}; return [...oldLessons(path.join(ch.path, '.cache_instincts.json')), ...oldLessonsFrom(mem.instincts), ...oldLessonsFrom((mem.phase_learnings || []).flatMap((p: any) => p.learnings || [p]))]; }
  return oldLessons(path.join(ch.store!, 'state', 'lessons.json'));
}
function oldLessonsFrom(rows: any[] = []): any[] { const tmp = path.join(os.tmpdir(), `colony-old-${process.pid}.json`); try { fs.writeFileSync(tmp, JSON.stringify(rows || [])); return oldLessons(tmp); } finally { fs.rmSync(tmp, { force: true }); } }
export function chamberIntegrity(ch: Chamber): { ok: boolean | null; checked: number; mismatched: string[]; note: string } {
  const m = readJson<any>(path.join(ch.path, 'manifest.json'), {}); const entries = (m.entries || []).map((e: any) => ({ path: e.path, hash: String(e.sha256 || e.archive_digest || '') })).filter((e: any) => e.hash);
  if (!entries.length) return { ok: null, checked: 0, mismatched: [], note: 'this archive recorded no file hashes' };
  const bad = verifyEntries(ch.path, entries); return { ok: bad.length === 0, checked: entries.length, mismatched: bad, note: bad.length ? `${bad.length} of ${entries.length} files differ from when they were archived` : `all ${entries.length} files match` };
}
export function chamberPage(ch: Chamber): string {
  for (const f of [...SEAL_PAGES, 'completion-report.md']) { const t = readPlain(path.join(ch.path, f), ch.path); if (t) return t; }
  if (ch.shape === 'ts') { const pj = readJson<any>(path.join(ch.path, 'state', 'project', 'project.json'), {}); return [`Goal: ${ch.goal}`, `Outcome: ${ch.outcome}`, ...(pj.plan?.phases || []).map((p: any) => `- Phase ${p.number}: ${p.name} [${p.status}]`)].join('\n'); }
  return '';
}
const pub = (ch: Chamber, c: Colony) => ({ ...ch, summary: `${cut(ch.goal || ch.id, 70)} — ${ch.phases_done}/${ch.phases_total} phases, ${ch.outcome}`, path: ch.path.startsWith(c.root) ? path.relative(c.root, ch.path) : ch.path, store: undefined });
export function tunnels(c: Colony, a: Args): any {
  const sub = a.pos[0] || 'list';
  if (sub === 'list') { const all = listChambers(c, { here: !!a.flags.here }); return { chambers: all.slice(0, num(a.flags.limit, all.length)).map((ch) => pub(ch, c)), total: all.length, hub: a.flags.here ? undefined : hubSummary(), card: 'tunnels' }; }
  if (sub === 'open') { const ch = findChamber(c, a.pos[1]); if (!ch) return { ok: false, reason: `no archive matches "${a.pos[1] || ''}"`, card: 'tunnels' }; return { chamber: pub(ch, c), integrity: chamberIntegrity(ch), page: chamberPage(ch), notes: chamberNotes(ch).length, lessons: chamberLessons(ch).length, card: 'chamber' }; }
  if (sub === 'compare') {
    const x = findChamber(c, a.pos[1]); const y = findChamber(c, a.pos[2]); if (!x || !y) return { ok: false, reason: `no archive matches "${!x ? a.pos[1] : a.pos[2]}"`, card: 'tunnels' };
    const side = (ch: Chamber) => ({ ...pub(ch, c), notes: chamberNotes(ch).length, lessons: chamberLessons(ch).length, integrity: chamberIntegrity(ch).ok });
    return { a: side(x), b: side(y), card: 'compare' };
  }
  if (sub === 'import') {
    ensure(c); const both = !a.flags.notes && !a.flags.lessons; let notes = 0; let lessons = 0; let from = a.pos[1] || '';
    if (from === 'hub') { for (const l of oldLessons(path.join(oldHub(), 'hive', 'wisdom.json'))) { addLesson(c, l.text, { category: l.category, source: 'old shared lessons', strength: ['guess', 'habit', 'proven'][l.confirmations], origin: 'import' }); lessons++; } }
    else {
      const ch = findChamber(c, from); if (!ch) return { ok: false, reason: `no archive matches "${from}"` }; from = ch.id;
      if (both || a.flags.notes) for (const n of chamberNotes(ch)) { if (importNote(c, n, ch.id, !!a.flags['keep-pins']).added) notes++; }
      if (both || a.flags.lessons) for (const l of chamberLessons(ch)) { addLesson(c, l.text, { category: l.category, source: `imported from ${ch.id}`, strength: ['guess', 'habit', 'proven'][Math.min(2, l.confirmations)], origin: 'import' }); lessons++; }
    }
    c.commit('tunnels import', `Imported ${notes} notes and ${lessons} lessons from ${from}`);
    return { notes, lessons, from };
  }
  return { ok: false, reason: `unknown tunnels verb: ${sub}` };
}

// ---- adopt a live TypeScript-era project ---------------------------------------------------
export function adopt(c: Colony, a: Args): any {
  let from = str(a.flags.from); if (from) from = confine(from, 'read'); // a named file is confined; with none, only the built-in older-project home is searched
  if (!from) for (const s of [...dirs(tsHome()), ...dirs(path.join(tsHome(), 'projects'))]) { const f = path.join(s, 'state', 'project', 'project.json'); if (exists(f) && (path.basename(s) === path.basename(c.root).toLowerCase() || readJson<any>(path.join(s, 'state', 'engine-project.json'), {}).project === c.root)) { from = f; break; } }
  const pj = from ? readJson<any>(from, null) : null; if (!pj) return { adopted: false, reason: 'no live older project found for this folder', from: from || null };
  ensure(c); const proj = c.get('project'); const plan = c.get('plan');
  proj.goal = pj.charter?.goal || pj.owner_start_text || proj.goal; proj.charter = proj.charter || { intent: pj.owner_start_text || '', vision: '', governance: '', goals: (pj.charter?.steps || []).map((s: any) => (typeof s === 'string' ? s : s.text || s.name || '')), context: pj.charter?.found?.built_with || '' };
  proj.adopted = { from, at: now() };
  plan.phases = (pj.plan?.phases || []).map((p: any) => { const done = ['verified', 'done', 'finished', 'complete'].includes(p.status); return { key: `p${plan.next_key++}`, name: `${p.name}`, description: `Carried over (was phase ${p.number}, "${p.status}")`, criteria: [], carried: true,
    tasks: (p.tasks || []).map((t: any) => ({ description: typeof t === 'string' ? t : t.text || t.name || t.goal || '', depends_on: [], status: done ? 'done' : 'pending' })), started: done ? { at: now(), pattern: '' } : undefined, advanced: done ? { at: now(), label: 'checks not re-measured' } : undefined }; });
  c.set('project'); c.set('plan'); c.commit('adopt', `Adopted ${plan.phases.length} phases from the older program (read-only)`); register(c);
  return { adopted: true, from, goal: proj.goal, phases: plan.phases.length, done: plan.phases.filter((p: any) => p.advanced).length, label: 'checks not re-measured' };
}

// ---- doctor: notices, never blocks or repairs ------------------------------------------------
export function doctor(c: Colony, _a: Args): any {
  if (!c.isSetup) return { setup: false, summary: 'Aether is not set up in this folder.' };
  const chain = checkChain(c); const missing = ['project.json', 'plan.json', 'events.jsonl'].filter((f) => !exists(c.p(f))); const notes: string[] = [];
  for (const f of ['project', 'plan', 'notes', 'flags', 'lessons', 'midden', 'graves', 'shelf']) if (exists(c.p(`${f}.json`)) && readJson(c.p(`${f}.json`), null) === null) { const g = safeUnder(c.dir, `lastgood/${f}.json`) || ''; const ok = !!g && readJson(g, null) !== null; notes.push(`${f}.json cannot be read as JSON${ok ? `; the last good copy Aether saved is from ${local(fs.statSync(g).mtime.toISOString(), true)}` : ' and Aether has no good copy of it'}`); }
  if (!chain.ok) notes.push(`the event log was changed outside Aether (first seen at line ${chain.broken_at})`);
  if (chain.hand_edits.length) notes.push(`records were changed outside Aether: ${chain.hand_edits.join(', ')}`);
  const healthy = chain.ok && !chain.hand_edits.length && !missing.length && !notes.length;
  const sc = secretHookState(c.root);
  return { healthy, provenance: 'Where a lesson or note came from is only what the assistant reported; the owner\'s tick at the finish is the real gate.', version: readJson<any>(path.join(home(), 'assets', 'version.json'), {}).version || 'unknown', secret_check: sc, checks_unasked: unaskedChecks(c), guard: HONEST, chain: { ok: chain.ok, events: chain.events, broken_at: chain.broken_at }, hand_edits: chain.hand_edits, missing, notes, summary: healthy ? `Records are healthy (${chain.events} events, chain intact).` : `Records were changed outside Aether: ${notes.join('; ') || missing.join(', ')}.`, card: 'doctor' };
}
export { phaseNo, currentPhase };
