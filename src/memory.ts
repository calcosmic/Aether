// Steering notes, flags, the idea shelf, lessons, shared lessons (hive), the failure log (midden),
// grave markers and preferences.
import * as path from 'node:path';
import { inputFile, confine, realPath, Args, str, num, list, csv, extra, now, exists, readJson, readFile, writeJson, cut, nextId, daysSince } from './util.ts';
import { Colony, homeGet, homeUpdate, noteStrength, activeNotes, importedSource, fromImport, fromLog, lessonStrength, lessonScore, lessonTrust, lessonLine, STRENGTH, openFlags, flagOpen, phaseAt, phaseNo, currentPhase } from './store.ts';
import { ensure } from './core.ts';
import { findChamber, chamberNotes, chamberLessons } from './archive.ts';

const TYPES = ['focus', 'redirect', 'feedback'];
const SHARE_OK = /^[A-Za-z0-9][A-Za-z0-9 ._-]*$/;
const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// ---- steering notes -------------------------------------------------------------
export function addNote(c: Colony, type: string, text: string, o: any = {}): any {
  // Two pools that never merge: "legacy" notes (imported, or from the failure log) and everything else. A call only ever
  // matches a note in its own pool, so an import never touches a note that is not legacy, and nothing is ever promoted.
  const notes = c.get('notes').notes; const key = norm(text); const legacyCall = String(o.source || '').startsWith('imported from') || o.source === 'midden';
  const same = key ? notes.find((n: any) => !n.dropped && n.type === type && norm(n.text) === key && (fromImport(n) || fromLog(n)) === legacyCall) : undefined;
  if (same) { same.armed_at = now(); same.strength = Math.max(same.strength, o.strength ?? 0); c.set('notes'); return same; }
  const n = { id: nextId(notes, 'n'), type, text, strength: Math.min(100, Math.max(1, o.strength ?? (type === 'redirect' ? 90 : type === 'focus' ? 80 : 60))), pinned: !!o.pinned, source: o.source || 'owner', phase: o.phase, created_at: now(), armed_at: now(), expires_at: o.expires, extra: o.extra };
  notes.push(n); c.set('notes'); return n;
}
// The one way a steering note from outside (another project's export, an archived project) enters this project.
// A pin makes a note permanent here, so it is kept only when he said so (--keep-pins); text is cut to 500; strength is a clamped number.
export function importNote(c: Colony, n: any, from: string, keepPins: boolean): { added: boolean; pinned_in_source: boolean } {
  if (!n || !TYPES.includes(n.type) || typeof n.text !== 'string' || !n.text.trim()) return { added: false, pinned_in_source: false };
  const before = c.get('notes').notes.length; const st = Number(n.strength); const strength = Number.isFinite(st) && st > 0 ? Math.min(100, Math.max(1, Math.round(st))) : undefined;
  addNote(c, n.type, cut(n.text, 500), { strength, pinned: keepPins && !!n.pinned, source: importedSource(from, n) });
  return { added: c.get('notes').notes.length > before, pinned_in_source: !!n.pinned };
}
const noteView = (n: any) => ({ id: n.id, type: n.type, text: n.text, strength: noteStrength(n), pinned: !!n.pinned, age_days: Math.floor(daysSince(n.created_at)), source: n.source, dropped: !!n.dropped });
export function note(c: Colony, a: Args): any {
  const sub = a.pos[0] || 'list'; const all = c.get('notes').notes;
  if (sub === 'list') {
    const shown = (a.flags.all ? all : activeNotes(c)).filter((n: any) => !a.flags.type || n.type === str(a.flags.type)); const act = activeNotes(c);
    return { setup: c.isSetup, notes: shown.map(noteView), counts: Object.fromEntries(TYPES.map((t) => [t, act.filter((n) => n.type === t).length])) };
  }
  if (sub === 'export') {
    const proj = c.get('project'); const name = String(proj.name || '').replace(/\s+/g, ' ').trim(); const body = { exported_at: now(), from: name, notes: activeNotes(c).map((n) => ({ type: n.type, text: n.text, strength: noteStrength(n), pinned: !!n.pinned, source: n.source || 'unknown' })) };
    const given = str(a.flags.file, a.pos[1] || ''); const file = given ? confine(given, 'write') : c.p('notes-export.json'); writeJson(file, body);
    // A second copy goes into Aether's own machine-wide records, so another project can take the notes without a path
    // crossing from one project's folder into another's. The entry is filed under this project's own folder (so no other
    // project can replace it); the name is only what he types. A project with no usable name shares nothing.
    // The name he types elsewhere is plain letters, digits, spaces and . _ - only; any other name is offered as a tidied one.
    const share = SHARE_OK.test(name) ? name : name.replace(/[^A-Za-z0-9 ._-]+/g, '-').replace(/^[^A-Za-z0-9]+/, '').replace(/[ ._-]+$/, '').slice(0, 60); const usable = SHARE_OK.test(share); const key = realPath(c.root);
    if (usable) homeUpdate('exchange', { exports: {} }, (x) => { x.exports = x.exports || {}; x.exports[key] = { ...body, name: share, root: key }; });
    return { count: body.notes.length, path: file, shared_as: usable ? share : null, tidied_name: usable && share !== name, import_with: usable ? `/aether-import-signals ${share}` : null };
  }
  ensure(c);
  if (sub === 'add') {
    let type = String(a.pos[1] || '').toLowerCase(); let text = a.pos.slice(2).join(' ');
    if (!TYPES.includes(type)) { type = TYPES.includes(str(a.flags.type)) ? str(a.flags.type) : 'focus'; text = a.pos.slice(1).join(' '); }
    const ph = a.flags.phase ? phaseAt(c, num(a.flags.phase)) : null;
    const ttl = /^(\d+)\s*([mhdw])/.exec(str(a.flags.ttl)); const expires = ttl ? new Date(Date.parse(now()) + Number(ttl[1]) * { m: 60000, h: 3600000, d: 86400000, w: 604800000 }[ttl[2] as 'm']).toISOString() : undefined;
    const n = addNote(c, type, text, { expires, strength: num(a.flags.strength), pinned: !!a.flags.pin, source: str(a.flags.source, 'owner'), phase: ph?.key, extra: extra(a.flags, ['strength', 'pin', 'source', 'phase', 'type', 'ttl']) });
    c.commit('note add', `${type} note: ${text}`);
    return { id: n.id, type, strength: noteStrength(n), pinned: n.pinned, expires: n.expires_at || null };
  }
  if (sub === 'import') {
    // The source is, in this order: another project's folder or exact name (it has run an export, so its notes are in
    // Aether's own machine-wide records), a notes file inside this project or the temp folder, or an archived project.
    const src = (a.pos.slice(1).join(' ') || str(a.flags.file)).trim(); let incoming: any[] | null = null; let from = path.basename(src || ''); let source_path: string | null = null;
    const shared: Record<string, any> = homeGet('exchange', { exports: {} }).exports || {}; const listed = Object.values(shared).map((e: any) => ({ name: cut(e.name, 60), path: e.root }));
    const same = (x: string) => String(x || '').replace(/\s+/g, ' ').trim().toLowerCase(); let entry: any = src ? shared[realPath(src)] : null;
    if (!entry && src && !exists(src) && SHARE_OK.test(src)) { const hits = Object.values(shared).filter((e: any) => SHARE_OK.test(String(e.name)) && same(e.name) === same(src)); if (hits.length > 1) return { ok: false, count: 0, reason: `More than one project has exported notes under the name "${cut(src, 60)}". Name the folder of the one you mean.`, matches: hits.map((e: any) => ({ name: cut(e.name, 60), path: e.root })) }; entry = hits[0] || null; }
    if (entry) { incoming = entry.notes || []; from = `project ${cut(entry.name, 60)}`; source_path = entry.root; }
    else if (src && exists(src)) incoming = readJson(inputFile(src), { notes: [] }).notes || [];
    else { const ch = src ? findChamber(c, src) : null; if (ch) incoming = chamberNotes(ch); }
    if (incoming === null) return { ok: false, count: 0, reason: `Nothing called "${cut(src, 60)}" was found: no project that has exported its notes under exactly that name, no notes file, and no archived project.`, exported_projects: listed };
    // A pin makes a note permanent here, so it is not carried over unless he says so (--keep-pins).
    const keep = !!a.flags['keep-pins']; let count = 0; let pinned_in_source = 0;
    for (const n of incoming) { const r = importNote(c, n, from, keep); if (r.pinned_in_source) pinned_in_source++; if (r.added) count++; }
    c.commit('note import', `${count} steering notes imported from ${from}`);
    return { source_path, from, count, read: incoming.length, already_here: incoming.length - count, pins_kept: keep, pinned_in_source };
  }
  const n = all.find((x: any) => x.id === a.pos[1]); if (!n) return { ok: false, reason: `no note ${a.pos[1]}` };
  if (sub === 'drop') n.dropped = now();
  else if (sub === 'pin') n.pinned = !a.flags.off;
  else if (sub === 'rearm') { n.armed_at = now(); n.dropped = undefined; }
  else if (sub === 'tune') { if (!n.pinned) n.strength = Math.min(100, Math.max(0, n.strength + (a.flags['did-not'] ? -15 : 10))); n.tuned = (n.tuned || 0) + 1; } // a pinned note is never moved
  else return { ok: false, reason: `unknown note verb: ${sub}` };
  c.set('notes'); c.commit(`note ${sub}`, `Note ${n.id} ${sub}: ${n.text}`);
  return { id: n.id, strength: noteStrength(n), pinned: !!n.pinned, dropped: !!n.dropped };
}

// ---- flags and the idea shelf ---------------------------------------------------
export function flag(c: Colony, a: Args): any {
  const sub = a.pos[0] || 'list'; const all = c.get('flags').flags;
  const counts = () => ({ blockers: openFlags(c, 'blocker').length, issues: openFlags(c, 'issue').length, notes: openFlags(c, 'note').length });
  if (sub === 'list') {
    const ph = a.flags.phase ? phaseAt(c, num(a.flags.phase)) : null; const type = a.flags.blockers ? 'blocker' : str(a.flags.type);
    return { setup: c.isSetup, flags: all.filter((f: any) => (a.flags.all || flagOpen(c, f)) && (!type || f.type === type) && (!ph || f.phase === ph.key || !f.phase)), counts: counts() };
  }
  ensure(c);
  if (sub === 'add') {
    const type = ['blocker', 'issue', 'note'].includes(str(a.flags.type)) ? str(a.flags.type) : 'issue'; const ph = a.flags.phase ? phaseAt(c, num(a.flags.phase)) : null;
    const f = { id: nextId(all, 'f'), type, title: a.pos.slice(1).join(' ') || str(a.flags.title), detail: str(a.flags.detail), phase: ph?.key, source: str(a.flags.source, 'owner'), at: now(), extra: extra(a.flags, ['type', 'phase', 'detail', 'source', 'title']) };
    all.push(f); c.set('flags'); c.commit('flag add', `${type} flagged: ${f.title}`);
    return { id: f.id, type, counts: counts() };
  }
  if (sub === 'resolve') {
    const f = all.find((x: any) => x.id === a.pos[1]); if (!f) return { ok: false, reason: `no flag ${a.pos[1]}` };
    f.resolved = { at: now(), note: str(a.flags.note, a.pos.slice(2).join(' ')) }; c.set('flags'); c.commit('flag resolve', `Flag ${f.id} resolved: ${f.title}`);
    return { id: f.id, resolved: true, counts: counts() };
  }
  return { ok: false, reason: `unknown flag verb: ${sub}` };
}
export function shelf(c: Colony, a: Args, insert: (c: Colony, a: Args) => any): any {
  const sub = a.pos[0] || 'list'; const ideas = c.get('shelf').ideas; const open = () => ideas.filter((i: any) => !i.dismissed && !i.promoted);
  if (sub === 'list') return { setup: c.isSetup, ideas: a.flags.all ? ideas : open() };
  ensure(c);
  if (sub === 'add') { const i = { id: nextId(ideas, 's'), text: a.pos.slice(1).join(' '), at: now(), extra: extra(a.flags, []) }; ideas.push(i); c.set('shelf'); c.commit('shelf add', `Idea parked: ${i.text}`); return { id: i.id, ideas: open().length }; }
  const i = ideas.find((x: any) => x.id === a.pos[1]); if (!i) return { ok: false, reason: `no idea ${a.pos[1]}` };
  if (sub === 'dismiss') { i.dismissed = now(); c.set('shelf'); c.commit('shelf dismiss', `Idea dismissed: ${i.text}`); return { id: i.id, dismissed: true }; }
  if (sub === 'promote') { i.promoted = now(); c.set('shelf'); const r = insert(c, { pos: ['insert'], flags: { name: i.text, ...(a.flags.after ? { after: a.flags.after } : {}) }, rest: [] }); return { id: i.id, phase: r.id, name: r.name }; }
  return { ok: false, reason: `unknown shelf verb: ${sub}` };
}

// ---- lessons and the hive ---------------------------------------------------------
export function addLesson(c: Colony, text: string, o: any = {}): { lesson: any; confirmed: boolean } {
  const all = c.get('lessons').lessons; const same = all.find((l: any) => norm(l.text) === norm(text)); c.set('lessons');
  if (same) { same.confirmations = Math.min(9, (same.confirmations || 0) + 1); same.last_confirmed = now(); if (o.source === 'owner') same.confirmed_by = 'owner'; return { lesson: same, confirmed: true }; }
  const l = { id: nextId(all, 'l'), text: text.trim(), category: o.category || guessCategory(text), source: o.source || 'unknown', phase: o.phase, file: o.file, confirmations: Math.max(0, STRENGTH.indexOf(o.strength || 'guess')), created_at: now(), origin: o.origin || 'project', extra: o.extra };
  all.push(l); return { lesson: l, confirmed: false };
}
function guessCategory(t: string): string {
  const s = t.toLowerCase(); if (/\btest|spec|assert/.test(s)) return 'testing'; if (/secur|secret|auth|token/.test(s)) return 'security'; if (/build|compile|bundl|deploy/.test(s)) return 'build';
  if (/style|css|layout|screen|ui\b/.test(s)) return 'interface'; if (/api|endpoint|request|service/.test(s)) return 'services'; return 'general';
}
const lessonView = (l: any) => ({ id: l.id, text: l.text, category: l.category, strength: lessonStrength(l), score: lessonScore(l), trust: lessonTrust(l), supports: l.supports || [], contradicts: l.contradicts || [], confirmations: l.confirmations || 0, source: l.source, file: l.file, shared: !!l.shared, line: lessonLine(l) });
export function lesson(c: Colony, a: Args): any {
  const sub = a.pos[0] || 'list'; const all = c.get('lessons').lessons;
  if (sub === 'list') { const min = Math.max(0, STRENGTH.indexOf(str(a.flags.min, 'guess'))); return { setup: c.isSetup, lessons: all.filter((l: any) => Math.min(2, l.confirmations || 0) >= min && (!a.flags.file || l.file === str(a.flags.file))).map(lessonView) }; }
  if (sub === 'search') { const words = norm(a.pos.slice(1).join(' ')).split(' ').filter(Boolean); return { lessons: all.filter((l: any) => words.every((w) => norm(`${l.text} ${l.category} ${l.file || ''}`).includes(w))).map(lessonView) }; }
  ensure(c);
  if (sub === 'add') {
    const ph = a.flags.phase ? phaseAt(c, num(a.flags.phase)) : currentPhase(c);
    const r = addLesson(c, a.pos.slice(1).join(' '), { category: str(a.flags.category) || undefined, source: str(a.flags.source, 'unknown'), phase: ph?.key, file: str(a.flags.file) || undefined, strength: str(a.flags.strength) || undefined, extra: extra(a.flags, ['category', 'source', 'phase', 'file', 'strength']) });
    c.commit('lesson add', `${r.confirmed ? 'Lesson confirmed' : 'Lesson learned'}: ${r.lesson.text}`);
    return { ...lessonView(r.lesson), confirmed: r.confirmed };
  }
  if (sub === 'promote') { const r = promoteLists(c, [...a.pos.slice(1).flatMap((x) => x.split(',')), ...csv(a.flags.ids)].map((x) => x.trim()).filter(Boolean), csv(a.flags.also)); c.commit('lesson promote', `${r.promoted} lessons shared across projects`); return { ...r }; }
  if (sub === 'link') { // which lesson backs up or argues with which: stored on both, so each shows it
    const from = all.find((l: any) => l.id === a.pos[1]); const kind = a.flags.supports ? 'supports' : a.flags.contradicts ? 'contradicts' : ''; const to = all.find((l: any) => l.id === str(a.flags.supports || a.flags.contradicts));
    if (!from || !to || !kind || from === to) return { ok: false, changed: false, reason: 'Use: lesson link <id> --supports <id>  or  lesson link <id> --contradicts <id> (two different lessons that exist).' };
    const [mine, theirs] = kind === 'supports' ? ['supports', 'supported_by'] : ['contradicts', 'contradicted_by'];
    from[mine] = [...new Set([...(from[mine] || []), to.id])]; to[theirs] = [...new Set([...(to[theirs] || []), from.id])]; c.set('lessons'); c.commit('lesson link', `Lesson ${from.id} ${kind} ${to.id}`);
    return { ok: true, changed: true, from: lessonView(from), to: lessonView(to) };
  }
  const picked = a.pos.slice(1).flatMap((x) => x.split(',')).map((id) => all.find((l: any) => l.id === id.trim())).filter(Boolean);
  if (!picked.length) return { ok: false, reason: `no lesson ${a.pos[1]}` };
  if (sub === 'confirm') { for (const l of picked) { l.confirmations = Math.min(9, (l.confirmations || 0) + 1); l.last_confirmed = now(); l.confirmed_by = 'owner'; } c.set('lessons'); c.commit('lesson confirm', `Confirmed: ${picked.map((l: any) => l.id).join(', ')}`); return { lessons: picked.map(lessonView), ...lessonView(picked[0]) }; }
  if (sub === 'promote') { const n = promote(c, picked); c.commit('lesson promote', `${n} lessons shared across projects`); return { promoted: n, lessons: picked.map(lessonView) }; }
  return { ok: false, reason: `unknown lesson verb: ${sub}` };
}
// The lessons the owner may tick at the seal, each with where it came from and how often it was confirmed, as information
// for him: the tick is the only gate. Lessons that arrived from elsewhere (the shared store, an import) are listed last.
const arrived = (l: any): boolean => (l.origin && l.origin !== 'project') || /^(imported from |shared lessons$|old shared lessons$)/.test(String(l.source || ''));
// "All" at the seal covers only the first group: lessons the owner gave himself, or that were confirmed again in this
// project after they were first written down. The rest — imported, or strong only on a helper's own say — are listed
// apart and shared only when ticked one by one (they arrive in --also, never in the main list).
// Who a lesson came from is whatever the assistant passed in --source; with nothing passed it is 'unknown', never the owner.
const unknown = (l: any): boolean => !l.source || l.source === 'unknown';
// Owner-grade means the source is the owner, or the owner-facing confirm path wrote confirmed_by: 'owner'. A repeat sighting by a helper or an import sets last_confirmed only, never this.
export const apart = (l: any): boolean => arrived(l) || unknown(l) || (l.source !== 'owner' && l.confirmed_by !== 'owner');
// What the Critic advised for the next phase: offered at the finish, shared only when ticked on its own.
const arrivedLesson = (l: any): boolean => arrived(l);
const isAdvice = (l: any): boolean => l.category === 'critic advice' && !arrived(l);
export const shareCandidates = (c: Colony): any[] => c.get('lessons').lessons.filter((l: any) => !l.shared && ((l.confirmations || 0) >= 1 || isAdvice(l)))
  .map((l: any) => ({ id: l.id, text: l.text, line: lessonLine(l), critic: isAdvice(l), from: isAdvice(l) ? `the Critic ${cut(String(l.source).replace(/^helper:/, ''), 30)} (an opinion)` : arrived(l) ? 'imported' : unknown(l) ? 'unknown' : l.source === 'owner' ? 'owner' : `helper ${cut(String(l.source).replace(/^helper:/, ''), 30)}`, imported: arrived(l), confirmed: l.confirmations || 0, group: isAdvice(l) || apart(l) ? 'tick one by one' : 'all' }))
  .sort((x: any, y: any) => Number(x.group !== 'all') - Number(y.group !== 'all') || Number(x.imported) - Number(y.imported) || y.confirmed - x.confirmed);
// A shared lesson seen in five or more different projects is SUGGESTED at the finish for every kind of project. Nothing is
// changed by the program: only an id the owner ticked (--universal) is moved, and only if it still meets the count.
export const UNIVERSAL_AT = 5;
export function universalSuggestions(c: Colony): any[] {
  const mine = c.get('project').name; const have = new Set(c.get('lessons').lessons.filter((l: any) => !arrivedLesson(l)).map((l: any) => norm(l.text)));
  return homeGet('hive', { lessons: [] }).lessons.filter((h: any) => h.kind !== 'general').map((h: any) => ({ h, n: new Set([...(h.projects || []), ...(have.has(norm(h.text)) ? [mine] : [])]).size }))
    .filter((x: any) => x.n >= UNIVERSAL_AT).map((x: any) => ({ id: x.h.id, text: x.h.text, projects: x.n, kind: x.h.kind, line: `seen in ${x.n} projects (${x.h.kind}) — share with every kind of project?` }));
}
export function makeUniversal(c: Colony, ids: string[]): { made: string[]; refused: { id: string; reason: string }[] } {
  const ok = new Set(universalSuggestions(c).map((x: any) => x.id)); const made: string[] = []; const refused: { id: string; reason: string }[] = [];
  homeUpdate('hive', { lessons: [] }, (h) => { for (const id of ids) { const l = h.lessons.find((x: any) => x.id === id); if (l && ok.has(id)) { l.kind = 'general'; made.push(id); } else refused.push({ id, reason: l ? `not yet seen in ${UNIVERSAL_AT} projects` : 'no such shared lesson' }); } });
  return { made, refused };
}
// Two id lists: `ids` (the main tick, or "All") and `also` (ticked one by one). An imported or helper-only lesson that
// arrives in `ids` is refused, not shared.
export function promoteLists(c: Colony, ids: string[], also: string[]): { promoted: number; refused: { id: string; reason: string }[] } {
  const all = c.get('lessons').lessons; const byId = (id: string) => all.find((l: any) => l.id === id); const refused: { id: string; reason: string }[] = []; const picked: any[] = [];
  for (const id of ids) { const l = byId(id); if (!l) continue; if (apart(l)) refused.push({ id, reason: arrived(l) ? 'imported: share it only by ticking it on its own' : 'only a helper called it strong: share it only by ticking it on its own' }); else picked.push(l); }
  for (const id of also) { const l = byId(id); if (l && !picked.includes(l)) picked.push(l); }
  return { promoted: picked.length ? promote(c, picked) : 0, refused };
}
export function promote(c: Colony, picked: any[]): number {
  const proj = c.get('project'); let n = 0;
  homeUpdate('hive', { lessons: [] }, (h) => {
    for (const l of picked) {
      const same = h.lessons.find((x: any) => norm(x.text) === norm(l.text));
      if (same) { same.confirmations = Math.max(same.confirmations || 0, l.confirmations || 0); same.projects = [...new Set([...(same.projects || []), proj.name])]; }
      else { h.lessons.push({ id: nextId(h.lessons, 'h'), text: l.text, category: l.category, kind: proj.kind, confirmations: l.confirmations || 0, projects: [proj.name], added_at: now() }); }
      l.shared = true; n++;
    }
  });
  c.set('lessons'); return n;
}
// Copies the best matching shared lessons into this project: no per-lesson yes, never the same one twice.
export function hiveSeed(c: Colony, limit: number): number {
  const kind = c.get('project').kind; const all = c.get('lessons').lessons; const have = new Set(all.map((l: any) => norm(l.text)));
  const fits = (h: any): boolean => h.kind === kind || h.kind === 'general'; // a lesson the owner ticked as for every kind of project fits all
  const pool = homeGet('hive', { lessons: [] }).lessons.filter((h: any) => !have.has(norm(h.text)))
    .sort((x: any, y: any) => Number(fits(y)) - Number(fits(x)) || (y.confirmations || 0) - (x.confirmations || 0)).slice(0, limit);
  for (const h of pool) all.push({ id: nextId(all, 'l'), text: h.text, category: h.category || 'general', source: 'shared lessons', confirmations: h.confirmations || 0, created_at: now(), origin: 'hive', shared: true });
  if (pool.length) c.set('lessons');
  return pool.length;
}
// Old records: the Go hub's hive/wisdom.json ({entries:[…]}) or a TypeScript-era lessons.json. Read-only.
export function oldLessons(file: string): { text: string; category: string; confirmations: number }[] {
  const d = readJson<any>(file, null); if (!d) return [];
  const rows: any[] = Array.isArray(d) ? d : d.entries || d.lessons || d.wisdom || d.instincts || [];
  return rows.map((r) => { const text = typeof r === 'string' ? r : r.text || r.wisdom || r.content || r.lesson || r.pattern || (r.trigger && r.action ? `${r.trigger} → ${r.action}` : r.action) || r.description || '';
    const conf = Number(r.confidence ?? r.trust ?? r.score ?? 0.5); return { text: String(text).trim(), category: String(r.category || r.domain || r.type || 'general'), confirmations: conf >= 0.85 ? 2 : conf >= 0.65 ? 1 : 0 }; }).filter((r) => r.text);
}
export function hive(c: Colony, a: Args): any {
  const sub = a.pos[0] || 'list';
  if (sub === 'list') { const ls = homeGet('hive', { lessons: [] }).lessons.filter((h: any) => !a.flags.kind || h.kind === str(a.flags.kind)); return { lessons: ls.map((h: any) => ({ ...h, strength: lessonStrength(h), line: lessonLine(h) })), total: ls.length }; }
  if (sub === 'add') {
    const text = a.pos.slice(1).join(' '); let id = '';
    homeUpdate('hive', { lessons: [] }, (h) => { const e = { id: nextId(h.lessons, 'h'), text, category: str(a.flags.category, guessCategory(text)), kind: str(a.flags.kind, c.isSetup ? c.get('project').kind : 'general'), confirmations: 0, projects: [], added_at: now(), origin: 'added by hand' }; /* always the weakest: a lesson earns strength by being confirmed in projects, never by the word of whoever adds it */ h.lessons.push(e); id = e.id; });
    return { id, text };
  }
  if (sub === 'import') {
    const given = str(a.flags.from, a.pos[1] || ''); /* a named file is confined; the built-in old hub is read as it always was */ const from = given ? confine(given, 'read') : path.join(process.env.AETHER_OLD_HUB || path.join(process.env.HOME || '', '.aether'), 'hive', 'wisdom.json'); const rows = oldLessons(from); let imported = 0;
    homeUpdate('hive', { lessons: [] }, (h) => { for (const r of rows) if (!h.lessons.some((x: any) => norm(x.text) === norm(r.text))) { h.lessons.push({ id: nextId(h.lessons, 'h'), ...r, kind: 'general', projects: [], added_at: now(), origin: from }); imported++; } });
    return { imported, read: rows.length, from, note: 'the old record was only read' };
  }
  if (sub === 'seed') { ensure(c); const seeded = hiveSeed(c, num(a.flags.limit, 5)!); c.commit('hive seed', `${seeded} shared lessons seeded`); return { seeded, lessons: c.get('lessons').lessons.filter((l: any) => l.origin === 'hive').map(lessonView) }; }
  return { ok: false, reason: `unknown hive verb: ${sub}` };
}

// ---- failure log and graveyard ------------------------------------------------------
export function midden(c: Colony, a: Args): any {
  const sub = a.pos[0] || 'list'; const all = c.get('midden').entries;
  if (sub === 'list') {
    const words = norm(str(a.flags.search)).split(' ').filter(Boolean);
    const rows = all.filter((e: any) => (!a.flags.category || e.category === str(a.flags.category)) && (!a.flags.open || !e.handled) && words.every((w) => norm(`${e.what} ${e.why} ${e.worked} ${e.file || ''}`).includes(w)));
    return { setup: c.isSetup, entries: rows.slice(-(num(a.flags.limit, 50)!)).reverse(), total: rows.length };
  }
  ensure(c);
  if (sub === 'add') {
    const ph = a.flags.phase ? phaseAt(c, num(a.flags.phase)) : currentPhase(c);
    const e = { id: nextId(all, 'm'), what: a.pos.slice(1).join(' ') || str(a.flags.what), why: str(a.flags.why), worked: str(a.flags.worked), category: str(a.flags.category, 'general'), file: str(a.flags.file) || undefined, helper: str(a.flags.helper) || undefined, phase: ph?.key, at: now(), extra: extra(a.flags, ['why', 'worked', 'category', 'file', 'helper', 'phase', 'what']) };
    all.push(e); c.set('midden'); const repeats = all.filter((x: any) => x.category === e.category && !x.handled).length;
    // Three unhandled failures of one kind: the program itself leaves one never-do note per kind. Its words come only
    // from values the program controls — the category (when it is a plain word), the count and the entry ids — never
    // from the free text of the entries.
    let note_added: any = null; const tag = `[repeating failure: ${e.category}]`;
    if (e.category !== 'general' && /^[a-z0-9-]{1,40}$/.test(e.category) && repeats >= 3 && !activeNotes(c).some((n: any) => n.type === 'redirect' && String(n.text).startsWith(tag))) {
      const ids = all.filter((x: any) => x.category === e.category && !x.handled).slice(-5).map((x: any) => x.id).join(', ');
      const n = addNote(c, 'redirect', `${tag} this kind of thing has gone wrong ${repeats} times — see failure log ${ids}`, { source: 'midden' }); note_added = { id: n.id, text: n.text };
    }
    c.commit('midden add', `Went wrong (${e.category}): ${e.what}`);
    return { id: e.id, repeats, suggest_redirect: e.category !== 'general' && repeats >= 3 && !note_added, note_added, ...(note_added ? { line: `🚫 Three failures of the same kind — saved as a never-do note (${note_added.id}): "${cut(note_added.text, 150)}"` } : {}) };
  }
  if (sub === 'handle') { const e = all.find((x: any) => x.id === a.pos[1]); if (!e) return { ok: false, reason: `no entry ${a.pos[1]}` }; e.handled = { at: now(), fix: str(a.flags.fix, a.pos.slice(2).join(' ')) }; c.set('midden'); c.commit('midden handle', `Handled: ${e.what}`); return { id: e.id, handled: true }; }
  return { ok: false, reason: `unknown midden verb: ${sub}` };
}
const rel = (c: Colony, f: string): string => (path.isAbsolute(f) ? path.relative(c.root, f) : f).replace(/^\.\//, '');
export function graveHits(c: Colony, files: string[], who?: string): { hits: any[]; text: string } {
  const graves = c.get('graves').graves; const hits: any[] = []; const seen = new Set<string>();
  for (const f0 of files) {
    const f = rel(c, f0);
    for (const g of graves) {
      const relation = g.file === f ? 'same' : path.dirname(g.file) === path.dirname(f) ? 'neighbour' : null; if (!relation || seen.has(g.id + f)) continue; seen.add(g.id + f);
      hits.push({ file: f, grave: g.file, relation, severity: g.severity, what: g.what, why: g.why, helper: g.helper, at: g.at, line: `⚰️ Graveyard caution${who ? ` for ${who}` : ''}: ${g.file} (${g.severity})` });
    }
  }
  hits.sort((x, y) => Number(y.relation === 'same') - Number(x.relation === 'same'));
  const text = hits.map((h) => `- ${h.grave}${h.relation === 'neighbour' ? ` (next to ${h.file})` : ''} [${h.severity}]: ${h.helper || 'a helper'} tried "${cut(h.what, 160)}" and it failed because ${cut(h.why, 200)}`).join('\n').slice(0, 2000);
  return { hits, text };
}
// The grave markers that matter to one phase (optionally one task of it): left while that phase was being built, or on a
// file the phase's own words name. Used to put the caution on the owner's screen at build start, before any helper is sent.
export function phaseGraves(c: Colony, ph: any, taskIndex?: number): any[] {
  if (!ph) return []; const no = phaseNo(c, ph); const tasks = taskIndex === undefined ? ph.tasks : [ph.tasks[taskIndex]].filter(Boolean);
  const words = JSON.stringify(taskIndex === undefined ? [ph.name, ph.description, ph.tasks, ph.criteria] : tasks);
  return c.get('graves').graves.filter((g: any) => (g.file && (words.includes(g.file) || words.includes(path.basename(g.file)))) || (g.phase === ph.key && (taskIndex === undefined || String(g.what || '').startsWith(`${no}.${taskIndex + 1}:`) || ph.tasks.length === 1)));
}
export const graveLine = (g: any, who?: string): string => `⚰️ Graveyard caution${who ? ` for ${who}` : ''}: ${cut(g.file, 80)} (${g.severity})`;
export function grave(c: Colony, a: Args): any {
  const sub = a.pos[0] || 'list'; const all = c.get('graves').graves;
  if (sub === 'list') return { setup: c.isSetup, graves: all };
  if (sub === 'check') { const g = graveHits(c, [...a.pos.slice(1).flatMap((x) => x.split(',')), ...csv(a.flags.files)].filter(Boolean), str(a.flags.for) || undefined); return { hits: g.hits, text: g.text, count: g.hits.length }; }
  ensure(c);
  if (sub === 'add') {
    const ph = a.flags.phase ? phaseAt(c, num(a.flags.phase)) : currentPhase(c);
    const g = { id: nextId(all, 'g'), file: rel(c, a.pos[1] || str(a.flags.file)), what: str(a.flags.what), why: str(a.flags.why), helper: str(a.flags.helper) || undefined, severity: ['high', 'medium', 'low'].includes(str(a.flags.severity)) ? str(a.flags.severity) : 'high', phase: ph?.key, at: now(), extra: extra(a.flags, ['what', 'why', 'helper', 'severity', 'phase', 'file']) };
    all.push(g); c.set('graves'); c.commit('grave add', `Grave marker on ${g.file}: ${g.why || g.what}`);
    return { id: g.id, file: g.file, severity: g.severity };
  }
  return { ok: false, reason: `unknown grave verb: ${sub}` };
}

export function pref(_c: Colony, a: Args): any {
  const sub = a.pos[0] || 'list';
  if (sub === 'add') { const v = homeUpdate('preferences', { prefs: [] }, (p) => p.prefs.push({ id: nextId(p.prefs, 'p'), text: a.pos.slice(1).join(' '), at: now() })); return { prefs: v.prefs }; }
  if (sub === 'drop') { const v = homeUpdate('preferences', { prefs: [] }, (p) => { p.prefs = p.prefs.filter((x: any) => x.id !== a.pos[1]); }); return { prefs: v.prefs }; }
  if (sub === 'set') { const v = homeUpdate('preferences', { prefs: [] }, (p) => { p.settings = p.settings || {}; p.settings[a.pos[1]] = a.pos[2] ?? 'on'; }); return { settings: v.settings }; }
  const all = homeGet('preferences', { prefs: [] }); if (sub === 'get') return { key: a.pos[1], value: (all.settings || {})[a.pos[1]] ?? null };
  return { prefs: all.prefs, settings: all.settings || {}, stress_test: (all.settings || {}).stress_test || 'off' };
}
export { readFile, phaseNo };
