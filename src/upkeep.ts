// Upkeep: saving report files inside the event chain, repairing and cleaning the records (always
// behind a backup), and updating the project's installed Aether files with a restore point.
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { inputFile, realPath, InputRefused, Args, str, list, now, sha, exists, readJson, readFile, readPlain, writeJson, writeAtomic, walk, home, safeUnder, slug, cut, daysSince, local } from './util.ts';
import { Colony, checkChain, readEvents, appendEvent, savePoint, rollBack } from './store.ts';
import { ensure } from './core.ts';
import { spawnState } from './helpers.ts';
import { toCodexWords } from '../adapters/codex-words.mjs';

// ---- report save: plain report files, but inside the event chain ---------------------------
const KIND_DIR: Record<string, string> = { dream: 'dreams', dreams: 'dreams', oracle: 'oracle', research: 'oracle' };
export function report(c: Colony, a: Args): any {
  const sub = a.pos[0] || 'list';
  if (sub === 'save') {
    ensure(c); const kind = (a.pos[1] || 'report').toLowerCase(); const dir = KIND_DIR[kind] || 'reports';
    const body = a.flags.file ? bodyOf(str(a.flags.file)) : str(a.flags.text, a.pos.slice(2).join(' ')); const stamp = now().replace(/[-:]/g, '').slice(0, 13);
    const name = `${slug(str(a.flags.name, dir === 'reports' ? `${kind}-${stamp}` : stamp), 60)}.md`; const rel = `${dir}/${name}`;
    c.text(rel, body.endsWith('\n') ? body : body + '\n'); c.touched.push(rel); c.commit('report save', `${kind} report saved: ${rel} (${body.length} characters)`);
    return { kind, path: `.colony/${rel}`, chars: body.length };
  }
  const out: any[] = []; for (const d of ['reports', 'dreams', 'oracle']) for (const f of safeList(c.p(d))) out.push({ kind: d, name: f, path: `.colony/${d}/${f}`, age_days: Math.floor(daysSince(fs.statSync(c.p(d, f)).mtime.toISOString())) });
  return { reports: out };
}
const safeList = (d: string): string[] => { try { return fs.readdirSync(d).filter((f) => !f.startsWith('.')).sort(); } catch { return []; } };
// A body given as --file: the text itself when it came from stdin ("--file -"), else the file's contents.
export function bodyOf(v: string): string { return v.length < 1024 && !v.includes('\n') && exists(v) && fs.statSync(v).isFile() ? readFile(inputFile(v)) : v; }
export function latestReport(c: Colony, kind: string): string { const dir = KIND_DIR[kind] || 'reports'; const fs_ = safeList(c.p(dir)).filter((f) => dir !== 'reports' || f.startsWith(kind)); return fs_.length ? readPlain(c.p(dir, fs_[fs_.length - 1]), c.dir) : ''; }

// ---- backups ---------------------------------------------------------------------------
const RECORD = (rel: string): boolean => !/^(chambers|backups|restore|lastgood|evidence|snapshots|\.lock)(\/|$)/.test(rel) && /\.(json|jsonl)$/.test(rel);
function backup(c: Colony, why: string): string {
  const name = `${now().replace(/[-:.]/g, '').slice(0, 15)}-${why}`; const files = walk(c.dir, (rel) => /^(chambers|backups|restore|lastgood)(\/|$)/.test(rel)).filter(RECORD);
  for (const rel of files) { fs.mkdirSync(path.dirname(c.p('backups', name, rel)), { recursive: true }); fs.copyFileSync(c.p(rel), c.p('backups', name, rel)); }
  writeJson(c.p('backups', name, 'backup.json'), { why, at: now(), files }); return name;
}
function restoreBackup(c: Colony, why: string): any {
  const names = safeList(c.p('backups')).filter((n) => n.endsWith(`-${why}`)); const name = names[names.length - 1]; if (!name) return { undone: false, reason: 'there is no backup to put back' };
  const meta = readJson<any>(c.p('backups', name, 'backup.json'), { files: [] }); const rejected: string[] = []; let put = 0;
  for (const rel of Array.isArray(meta.files) ? meta.files : []) { const from = safeUnder(c.p('backups', name), rel); const to = safeUnder(c.dir, rel); if (!from || !to || !RECORD(String(rel)) || !exists(from)) { rejected.push(String(rel)); continue; } fs.copyFileSync(from, to); put++; }
  fs.renameSync(c.p('backups', name), c.p('backups', `${name}-restored`)); rechain(c, `Backup ${name} put back`);
  return { undone: true, backup: `.colony/backups/${name}-restored`, files: put, rejected };
}
// Rewrites the event log so the chain is whole again and matches the records as they now stand.
function rechain(c: Colony, summary: string): void {
  const old = readEvents(c).filter((e: any) => !e.broken); fs.rmSync(c.p('events.jsonl'), { force: true });
  for (const e of old) appendEvent(c, e.verb, e.summary, {});
  const writes: Record<string, string> = {}; for (const rel of walk(c.dir, (r) => /^(chambers|backups|restore|lastgood)(\/|$)/.test(r)).filter(RECORD)) if (rel !== 'events.jsonl' && rel !== 'live.json') writes[rel] = sha(fs.readFileSync(c.p(rel)));
  appendEvent(c, 'doctor', summary, writes);
}

// ---- doctor --fix and --clean ---------------------------------------------------------------
const DEFAULTS: Record<string, any> = { project: null, plan: { schema: 1, target: null, cap: null, history: [], accepted: false, phases: [], next_key: 1 }, notes: { notes: [] }, flags: { flags: [] }, lessons: { lessons: [] }, midden: { entries: [] }, graves: { graves: [] }, shelf: { ideas: [] } };
export function doctorFix(c: Colony, a: Args): any {
  if (a.flags.undo) return restoreBackup(c, 'fix');
  const name = backup(c, 'fix'); const fixed: string[] = [];
  for (const [rec, def] of Object.entries(DEFAULTS)) {
    const f = c.p(`${rec}.json`); if (!safeUnder(c.dir, `${rec}.json`)) { fixed.push(`${rec}.json is a link to somewhere else and was left alone: Aether does not read or copy through links`); continue; } if (!exists(f)) { if (def) { writeJson(f, def); fixed.push(`${rec}.json was missing: started an empty one`); } continue; }
    if (readJson(f, null) === null) { fs.copyFileSync(f, c.p('backups', name, `${rec}.json.unreadable`)); const good = safeUnder(c.dir, `lastgood/${rec}.json`); const kept = good ? readJson<any>(good, null) : null; if (good && safeUnder(c.dir, `${rec}.json`) && kept !== null && typeof kept === 'object') { writeAtomic(f, fs.readFileSync(good, 'utf8')); fixed.push(`${rec}.json could not be read: the last good copy Aether saved (from ${local(fs.statSync(good).mtime.toISOString(), true)}) was put back; the unreadable one is in the backup`); } else if (def) { writeJson(f, def); fixed.push(`${rec}.json could not be read: the unreadable copy is in the backup and an empty one was started`); } else fixed.push(`${rec}.json could not be read and was left alone (it holds the goal): see the backup`); }
  }
  const ch = checkChain(c); if (!ch.ok) fixed.push(`the event log was re-linked (it was changed outside Aether at line ${ch.broken_at})`); if (ch.hand_edits.length) fixed.push(`accepted hand edits as the present truth: ${ch.hand_edits.join(', ')}`);
  let stale = 0; if (exists(c.p('.lock'))) { try { fs.rmdirSync(c.p('.lock')); } catch { /* ours */ } }
  for (const s of spawnState(c)) if (!s.closed && daysSince(s.at) > 1) { fs.appendFileSync(c.p('spawns.jsonl'), JSON.stringify({ t: 'close', name: s.name, outcome: 'fail', reason: 'never handed back (closed by repair)', at: now() }) + '\n'); stale++; }
  if (stale) fixed.push(`${stale} helper(s) that never handed back were closed as "no hand-back"`);
  rechain(c, fixed.length ? `Repair: ${fixed.length} thing(s) fixed, backup ${name}` : `Repair looked and found nothing to fix (backup ${name})`);
  return { fixed, backup: `.colony/backups/${name}`, healthy: true, card: 'doctor' };
}
const JUNK = /^\s*$|^(test|testing|tmp|temp|foo|bar|baz|asdf|qwer|xxx+|dummy|sample|placeholder|todo|lorem ipsum)\b[\s\d.!-]*$|^test[- ](note|flag|lesson|entry|signal)/i;
export function doctorClean(c: Colony, a: Args): any {
  if (a.flags.undo) return restoreBackup(c, 'clean');
  const keep = new Set(list(a.flags.keep)); const sets: [string, string, string][] = [['notes', 'notes', 'text'], ['lessons', 'lessons', 'text'], ['flags', 'flags', 'title'], ['midden', 'entries', 'what']]; const items: any[] = []; const junk: Record<string, number> = {};
  for (const [rec, key, field] of sets) { const rows = (c.get(rec)[key] as any[]).filter((r) => JUNK.test(String(r[field] ?? '')) && !keep.has(r.id)); junk[rec] = rows.length; rows.forEach((r) => items.push({ record: rec, id: r.id, text: cut(String(r[field] ?? ''), 60) })); }
  const stale = spawnState(c).filter((s) => !s.closed && daysSince(s.at) > 1); junk.spawns = stale.length; stale.forEach((s) => items.push({ record: 'spawns', id: s.name, text: 'never handed back' }));
  const total = items.length; if (a.flags.preview || !total) return { preview: !!a.flags.preview, junk, total, items, changed: false };
  const name = backup(c, 'clean'); c.lock();
  for (const [rec, key, field] of sets) { const d = c.get(rec); d[key] = d[key].filter((r: any) => !(JUNK.test(String(r[field] ?? '')) && !keep.has(r.id))); c.set(rec); }
  for (const s of stale) fs.appendFileSync(c.p('spawns.jsonl'), JSON.stringify({ t: 'close', name: s.name, outcome: 'fail', reason: 'never handed back (closed by clean-up)', at: now() }) + '\n');
  c.touched.push('spawns.jsonl'); c.commit('doctor clean', `Cleaned ${total} leftover test item(s), backup ${name}`);
  return { removed: junk, total, items, backup: `.colony/backups/${name}`, changed: true };
}

// ---- the shipped instruction files, read by name ---------------------------------------------------------------
// The commands, helpers and skills live once, in the home .claude folder (laid by the installer). The playbooks, the technology
// guides and a plain copy of everything shipped stay in the Aether home (assets/), and are read from there, through the one
// checked path, by this verb: nothing is read from the project's own folders, so it works in any folder.
const SHIPPED_NAME = /^[a-z][a-z0-9-]{0,60}$/;
// Told to the main chat with every playbook it loads: scripted shell is what stops the owner with approval boxes.
const QUEEN_HANDS = "**Your own hands stay off the shell.** Every scripted or joined-up shell command stops the owner with an approval box, and that is the thing he most dislikes. So: change a file only with the Edit or Write tool, never with `python`, `node`, `sed`, `cat >` or pasted scripts in the shell; look around only with Read, Grep and Glob; give the shell ONE plain command per call (no `;`, `&&`, `|`, variables, `$(\u2026)` or loops). When a check fails or a fix needs trying out, do not experiment yourself: send a Builder or the Fixer with the failing output. Never write a throwaway script to prove a fix; a test in the project, run by `colony check run`, is the proof.";
export function playbook(c: Colony, a: Args): any {
  const assets = path.join(home(), 'assets'); const name = a.pos[0] || '';
  if (name === 'helpers') {
    // Which helper types ship, which model each asks for, and whether each is really laid in the home .claude folder (read-only).
    const dir = safeUnder(assets, 'agents'); if (!dir || !exists(dir)) return { ok: false, reason: 'No installed Aether files were found, so there is no list of helper types.' };
    const laid = path.join(os.homedir(), '.claude/agents/aether-colony'); const types: any[] = [];
    for (const f of safeList(dir).filter((x) => /^aether-[a-z-]+\.md$/.test(x))) { const head = readFile(path.join(dir, f)).split(/^---\s*$/m)[1] || ''; const t = f.replace(/\.md$/, ''); const model = /^model:\s*["']?([A-Za-z0-9._-]+)/m.exec(head)?.[1] || 'inherit';
      types.push({ name: t, model, installed: exists(path.join(laid, f)), leaf_installed: exists(path.join(laid, `${t}-leaf.md`)) }); }
    return { types, count: types.length, leaf_copies: types.filter((t) => t.leaf_installed).length, installed: types.filter((t) => t.installed).length };
  }
  if (!SHIPPED_NAME.test(name)) return { ok: false, reason: 'Name one playbook, command or guide, for example: colony playbook build-prep --text' };
  const where = name.startsWith('aether-') ? [`commands/${name}.md`] : [`playbooks/${name}.md`, `library/${name}/SKILL.md`];
  for (const rel of where) { const f = safeUnder(assets, rel); if (!f || !exists(f)) continue; try { if (!fs.statSync(f).isFile() || fs.statSync(f).size > 400000) continue; } catch { continue; } { const raw = rel.startsWith('playbooks/') ? `${QUEEN_HANDS}\n\n${readFile(f)}` : readFile(f); return { name, text: a.flags.for === 'codex' ? toCodexWords(raw) : raw }; } }
  return { ok: false, reason: `There is no shipped playbook, command or guide called "${name}".` };
}

// ---- save point for one job (the bug-hunting swarm) --------------------------------------------
// `make` keeps every file as it stands under a private git ref and touches nothing he can see. `restore`
// is the one shared roll-back (store.ts), narrowed to the files it is given by name: tracked files that
// existed are put back with git; files the fix created are left in place and listed. Nothing is moved.
export function savepoint(c: Colony, a: Args): any {
  const sub = a.pos[0] || ''; const job = str(a.flags.job) ? slug(str(a.flags.job), 60) : ''; if (!job) return { ok: false, reason: 'Give the job this save point belongs to: --job <id>.' };
  const ref = `refs/aether/job-${job}`;
  if (sub === 'make') {
    const sp = savePoint(c.root, ref, `Aether save point before ${job}`);
    if (!sp) return { save_point: null, changed: false, line: '💾 No save point: this folder is not a git project, so each file is copied aside before it is changed.', note: `Copy each file to .colony/swarm/${job}/before/ before editing it.` };
    c.lock(); writeJson(c.p('swarm', job, 'savepoint.json'), { job, save_point: sp, ref, at: now() }); c.touched.push(`swarm/${job}/savepoint.json`); c.commit('savepoint make', `Save point ${sp.slice(0, 7)} for ${job}`);
    return { save_point: sp, short: sp.slice(0, 7), ref, changed: false, line: `💾 Save point: ${sp.slice(0, 7)}`, note: 'None of his files were touched to make it.' };
  }
  if (sub === 'restore') {
    const names = [...list(a.flags.files), ...list(a.flags.file), ...a.pos.slice(1)]; if (!names.length) return { ok: false, changed: false, reason: 'Name the files the fix touched: --files <file> [--files <file> …]. Nothing was rolled back.' };
    const r = rollBack(c.root, ref, `refs/aether/before-undo-${job}`, { only: names, preview: !!a.flags.preview, noted: readJson(c.p('swarm', job, 'savepoint.json'), null)?.save_point });
    if (r.ok === false || !r.changed) return r;
    c.lock(); writeJson(c.p('swarm', job, 'restored.json'), { job, save_point: r.save_point, restored: r.restored, new_files_left: r.new_files_left, undo_ref: r.undo_ref, at: now() }); c.touched.push(`swarm/${job}/restored.json`);
    c.commit('savepoint restore', `Rolled back ${job}: ${r.restored.length} file(s) put back, ${r.new_files_left.length} new file(s) left in place`);
    return r;
  }
  return { ok: false, reason: 'savepoint make --job <id> | savepoint restore --job <id> --files <file> …' };
}
