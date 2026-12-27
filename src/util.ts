// Small shared tools: arguments, files (lock + atomic write), hashing, text.
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

export type Flags = Record<string, any>;
export interface Args { pos: string[]; flags: Flags; rest: string[] }

// Flags that never take a value. Anything else takes the next word unless it starts with "--".
const BOOL = new Set(['json', 'text', 'pin', 'off', 'all', 'here', 'accept', 'ok', 'fail', 'helped', 'did-not',
  'notes', 'lessons', 'watcher', 'preview', 'inline', 'open', 'real', 'force', 'blockers', 'hub', 'strict', 'done', 'doing', 'dry', 'dry-run', 'undo', 'update', 'fix', 'clean', 'list', 'anyway', 'verbose', 'stopped', 'draft', 'approve', 'cancel', 'set-aside-old-rules', 'set-aside-old']);

export function parseArgs(argv: string[]): Args {
  const pos: string[] = []; const flags: Flags = {}; let rest: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') { rest = argv.slice(i + 1); break; }
    if (a.startsWith('--') && a.length > 2) {
      let key = a.slice(2); let val: any = true;
      const eq = key.indexOf('=');
      if (eq > 0) { val = key.slice(eq + 1); key = key.slice(0, eq); }
      else if (!BOOL.has(key) && i + 1 < argv.length && !(argv[i + 1].startsWith('--') && argv[i + 1].length > 2)) val = argv[++i];
      if (typeof val === 'string') val = readText(val);
      if (key in flags) flags[key] = ([] as any[]).concat(flags[key], val); else flags[key] = val;
    } else pos.push(readText(a));
  }
  return { pos, flags, rest };
}

let stdinCache: string | null = null;
export function readStdin(): string {
  if (stdinCache !== null) return stdinCache;
  try { stdinCache = process.stdin.isTTY ? '' : fs.readFileSync(0, 'utf8'); } catch { stdinCache = ''; }
  return stdinCache;
}
// ONE rule for every path a verb takes from the command line (--file, --from, @path, a positional file, an export
// destination, an import source): it goes through confine() before anything is read or written.
//   reads:  inside the project found from the WORKING DIRECTORY, or the system's temporary folders;
//   writes: the same, and never git's own folder or the project's Claude settings files.
// Links are followed first. The record-keeper's verbs run without a permission question, so they must not be a way to
// read or write the rest of the machine. Built-in default locations (the old hub, the TypeScript-era home) are not
// command-line paths: the importers read them, read-only, without passing through here.
export class InputRefused extends Error {}
let inputRoot = process.cwd();
export const setInputRoot = (root: string): void => { inputRoot = root; };
export const realPath = (p: string): string => { let d = path.resolve(p); const tail: string[] = []; for (;;) { try { return path.join(fs.realpathSync.native(d), ...tail); } catch { tail.unshift(path.basename(d)); const up = path.dirname(d); if (up === d) return path.resolve(p); d = up; } } };
export const insideOf = (f: string, dir: string): boolean => f === dir || f.startsWith(dir.endsWith(path.sep) ? dir : dir + path.sep);
const scratchDirs = (): string[] => (process.env.COLONY_SCRATCH_DIRS !== undefined ? process.env.COLONY_SCRATCH_DIRS.split(':').filter(Boolean) : [os.tmpdir(), '/tmp', '/private/tmp', '/var/folders', '/private/var/folders']).map(realPath);
// A root that is the whole disk or the whole home folder is no boundary at all.
export const tooWide = (root: string): boolean => { const r = realPath(root); return r === path.parse(r).root || r === realPath(os.homedir()); };
const PROTECTED = (abs: string): boolean => /(^|[\\/])\.git([\\/]|$)/i.test(abs) || /[\\/]\.claude[\\/]settings[^\\/]*\.json$/i.test(abs);
// A project cannot be, or sit inside, one of the folders that hold git's, Claude's or Aether's own files.
export const insideOwnFolder = (root: string): boolean => /(^|[\\/])\.(git|claude|colony)([\\/]|$)/i.test(realPath(root));
export function confine(file: string, mode: 'read' | 'write' = 'read'): string {
  const f = realPath(file); const root = realPath(inputRoot); const inRoot = !tooWide(root) && insideOf(f, root); const inTemp = scratchDirs().some((t) => insideOf(f, t) && f !== t);
  if (!inRoot && !inTemp) throw new InputRefused(mode === 'read' ? `${file} is outside this project, so it was not read. Put the file inside the project (for example under .colony/inbox/) and name it again.` : `${file} is outside this project, so nothing was written there. Name a place inside the project instead.`);
  // Protected places are tested on the fully resolved path, whatever the letter case (this disk does not tell .GIT from .git).
  if (mode === 'write' && PROTECTED(f)) throw new InputRefused(`${file} is one of the places Aether never writes to (git's own folder and the Claude settings files), so nothing was written.`);
  return f;
}
export const inputFile = (file: string): string => confine(file, 'read');
// "-" reads stdin; "@path" reads that file when it exists.
export function readText(v: string): string {
  if (v === '-') return readStdin().trim();
  if (v.startsWith('@') && v.length > 1 && fs.existsSync(v.slice(1)) && fs.statSync(v.slice(1)).isFile()) return fs.readFileSync(inputFile(v.slice(1)), 'utf8').trim();
  return v;
}
export const list = (v: any): string[] => v === undefined || v === true || v === false ? [] : ([] as any[]).concat(v).map(String);
export const csv = (v: any): string[] => list(v).flatMap((s) => s.split(',')).map((s) => s.trim()).filter(Boolean);
export const str = (v: any, d = ''): string => (v === undefined || v === true || v === false ? d : String(Array.isArray(v) ? v[v.length - 1] : v));
export const num = (v: any, d?: number): number | undefined => { const n = Number(str(v, '')); return str(v, '') !== '' && Number.isFinite(n) ? n : d; };
// Unknown flags are kept on the record rather than rejected.
export function extra(flags: Flags, known: string[]): Flags | undefined {
  const out: Flags = {}; const k = new Set([...known, 'json', 'project', 'text']);
  for (const [key, v] of Object.entries(flags)) if (!k.has(key)) out[key] = v;
  return Object.keys(out).length ? out : undefined;
}

// A JSON body: the text itself (it came from stdin or was typed inline) or the path of a file holding it.
export function jsonBody(v: string): any {
  const t = v.trim(); if (t.startsWith('{') || t.startsWith('[')) { try { return JSON.parse(t); } catch { return null; } }
  return readJson(inputFile(v), null);
}
export const sha = (data: string | Buffer): string => createHash('sha256').update(data).digest('hex');
export const now = (): string => new Date(process.env.COLONY_NOW ? Date.parse(process.env.COLONY_NOW) : Date.now()).toISOString();
// A time as the owner's own clock shows it (the machine's local time), never UTC: "2026-12-25 20:35", or the day alone.
export const local = (iso: any, time = true): string => { const d = new Date(String(iso || '')); if (!iso || Number.isNaN(d.getTime())) return String(iso || '').slice(0, time ? 16 : 10).replace('T', ' '); const p = (n: number) => String(n).padStart(2, '0'); const day = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; return time ? `${day} ${p(d.getHours())}:${p(d.getMinutes())}` : day; };
export const nowMs = (): number => Date.parse(now());
export const daysSince = (iso?: string): number => (iso ? Math.max(0, (nowMs() - Date.parse(iso)) / 86400000) : 0);
export const exists = (p: string): boolean => fs.existsSync(p);

export function readJson<T = any>(file: string, fallback: T): T {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
export function readFile(file: string, fallback = ''): string {
  try { return fs.readFileSync(file, 'utf8'); } catch { return fallback; }
}
// For a file whose text is handed on to a helper or drawn on a screen (a report, an archived page): a link is not followed,
// so a link planted among the records cannot pull a file from somewhere else into a brief.
export function readPlain(file: string, base: string, fallback = ''): string {
  try {
    if (!fs.lstatSync(file).isFile()) return fallback; // the file itself is a link (or not a file)
    const real = fs.realpathSync(file); const root = fs.realpathSync(base); // a folder on the way that is a link leading out of the base
    return real.startsWith(root + path.sep) ? fs.readFileSync(real, 'utf8') : fallback;
  } catch { return fallback; }
}
// Write to a temporary file beside the target, then rename: a crash never leaves half a record.
export function writeAtomic(file: string, data: string): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);
}
export const writeJson = (file: string, value: any): void => writeAtomic(file, JSON.stringify(value, null, 2) + '\n');

// A folder as a lock: making a folder is atomic. A lock older than 30 seconds is taken over,
// because every locked step here is short.
export function lock(dir: string): () => void {
  fs.mkdirSync(dir, { recursive: true });
  const l = path.join(dir, '.lock'); const start = Date.now();
  for (;;) {
    try { fs.mkdirSync(l); break; } catch {
      let age = 0; try { age = Date.now() - fs.statSync(l).mtimeMs; } catch { continue; }
      if (age > 30000 || Date.now() - start > 8000) { try { fs.rmdirSync(l); } catch { /* another process took it */ } continue; }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
    }
  }
  let held = true;
  const release = () => { if (held) { held = false; try { fs.rmdirSync(l); } catch { /* already gone */ } } };
  process.on('exit', release);
  return release;
}

export function git(cwd: string, args: string[], env?: NodeJS.ProcessEnv): string | null {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', env: env || process.env, stdio: ['pipe', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 });
  } catch { return null; }
}

export const home = (): string => process.env.AETHER_COLONY_HOME || path.join(os.homedir(), '.local/share/aether-colony');
export const slug = (s: string, max = 40): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max).replace(/-+$/, '') || 'project';
export const cut = (s: string, n: number): string => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, Math.max(0, n - 1)).trimEnd() + '…' : t; };
export const plural = (n: number, one: string, many = one + 's'): string => `${n} ${n === 1 ? one : many}`;
export function nextId(items: any[], prefix: string): string {
  let max = 0;
  for (const it of items) { const m = new RegExp(`^${prefix}(\\d+)$`).exec(String(it.id)); if (m) max = Math.max(max, Number(m[1])); }
  return `${prefix}${max + 1}`;
}
export function walk(dir: string, skip: (rel: string) => boolean, limit = 20000, base = dir, out: string[] = []): string[] {
  let entries: fs.Dirent[] = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    if (out.length >= limit) break;
    const full = path.join(dir, e.name); const rel = path.relative(base, full);
    if (skip(rel)) continue;
    if (e.isDirectory()) walk(full, skip, limit, base, out); else if (e.isFile()) out.push(rel);
  }
  return out;
}

// THE one gate for any file path that came from a record, a manifest or git output. It answers with the
// full path to act on, or null: never absolute, never "..", optionally only under known destinations, and
// the real location (every folder on the way resolved, links followed) must still be inside the base.
// Call it immediately before the write, copy or delete, and act only on what it returns.
const realOf = (p: string): string => { let d = path.resolve(p); const tail: string[] = []; for (;;) { try { return path.join(fs.realpathSync(d), ...tail); } catch { tail.unshift(path.basename(d)); const up = path.dirname(d); if (up === d) return path.resolve(p); d = up; } } };
export function safeUnder(base: string, rel: any, allowed?: RegExp, opts: { allowLinkForDelete?: boolean } = {}): string | null {
  if (typeof rel !== 'string' || !rel || rel.includes('\0') || path.isAbsolute(rel) || rel.split(/[\\/]/).includes('..') || (allowed && !allowed.test(rel))) return null;
  const abs = path.resolve(base, rel); const b = realOf(base);
  let link = false; try { link = fs.lstatSync(abs).isSymbolicLink(); } catch { /* not there yet */ }
  // A link is refused: copying or writing "to" it would land wherever it points. The single exception is asked for
  // by name, for deleting the link itself where it sits (its folder must still really be inside the base).
  if (link) { if (!opts.allowLinkForDelete) return null; const parent = realOf(path.dirname(abs)); return parent === b || parent.startsWith(b + path.sep) ? abs : null; }
  return realOf(abs).startsWith(b + path.sep) ? abs : null;
}

// THE one answer to "is this a place a roll-back must never change": git's own folder, the records, Claude
// Code's settings (in any .claude folder, at any depth), a folder, or anything outside the project. Asked
// of the real location (links followed by the system's own resolver) and of the name as written, both
// without regard to capitals or the way accents are stored (.GIT is .git on this disk).
const nativeReal = (p: string): string => { let d = path.resolve(p); const tail: string[] = []; for (;;) { try { return path.join(fs.realpathSync.native(d), ...tail); } catch { tail.unshift(path.basename(d)); const up = path.dirname(d); if (up === d) return path.resolve(p); d = up; } } };
const fold = (x: string): string => x.normalize('NFKC').toLowerCase().normalize('NFKC');
export function protectedPath(top: string, abs: string): boolean {
  const flagged = (full: string, root: string): boolean | null => {
    if (full === root) return true; if (!full.startsWith(root + path.sep)) return null; // null: not under this spelling of the root
    const seg = full.slice(root.length).split(path.sep).filter(Boolean);
    if (seg.includes('.git') || seg.includes('.colony')) return true;
    for (let i = 0; i < seg.length; i++) if (seg[i] === '.claude' && (i === seg.length - 1 || /^settings.*\.json$/.test(seg[i + 1]))) return true; // every .claude on the way, not only the first
    return false;
  };
  const real = flagged(fold(nativeReal(abs)), fold(nativeReal(top))); if (real !== false) return true; // outside the project counts as protected
  const lex = fold(path.resolve(abs)); const asWritten = flagged(lex, fold(path.resolve(top))) ?? flagged(lex, fold(nativeReal(top))); if (asWritten !== false) return true;
  try { if (fs.lstatSync(abs).isDirectory()) return true; } catch { /* not there: a file to put back */ }
  return false;
}
