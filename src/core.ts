// Setup, charter, decisions, survey, the helper brief, the context page, the plan, phases and checks.
import * as fs from 'node:fs';
import { knowHowBrief } from './skills.ts';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { readText, inputFile, realPath, insideOf, Args, str, num, list, csv, extra, jsonBody, git, now, sha, exists, home, readJson, readFile, readPlain, writeJson, cut, nextId, daysSince, plural, safeUnder, local, walk, writeAtomic } from './util.ts';
import { installSecretHook, secretHookState } from './guard.ts';
import { checkPlan, planLines, narrowed, isMake, filesOk, NO_CHECKS, CheckCmd } from './checks.ts';
import { Colony, type Tree, register, tree, savePoint, rollBack, isHash, readTree, changedBetween, phases, phaseNo, currentPhase, phaseAt, measure, phaseLabel, evidenceFor, activeNotes, noteStrength,
  topLessons, lessonLine, openFlags, fromLog, NOTICED, computeNext, ownCopies, homeGet, milestone, taskBox, flagCondition, flagOpen, conditionOf, flagsChanged, fromImport } from './store.ts';
import { addNote, hiveSeed, graveHits, addLesson, phaseGraves } from './memory.ts';
import { listChambers } from './archive.ts';
import { spawnState, phaseSpawns, LIMITS } from './helpers.ts';

function detectKind(root: string): string {
  const has = (f: string) => exists(path.join(root, f));
  if (has('package.json')) return 'node'; if (has('go.mod')) return 'go'; if (has('pyproject.toml') || has('requirements.txt')) return 'python';
  if (has('Cargo.toml')) return 'rust'; return 'general';
}
export function setup(c: Colony, a: Args): any {
  if (a.flags['settings-check']) return { blanket_allow: unaskedChecks(c), changed_nothing: true }; // read-only: the installer asks this after it has written the settings
  if (a.flags['set-aside-old-rules']) return setAsideOldRules(c);
  if (a.flags['set-aside-old']) return setAsideOld(c, a);
  const created = !c.isSetup; const proj = c.get('project');
  if (created || a.flags.name) proj.name = str(a.flags.name, proj.name || path.basename(c.root));
  if (created || a.flags.kind) proj.kind = str(a.flags.kind, detectKind(c.root));
  // A project reached through a link is set up by its real path; the path that was typed is kept so the setup card can show both.
  { const said = process.env.AETHER_TYPED_PATH || a.flags.project || process.env.COLONY_PROJECT; if (typeof said === 'string' && said) { if (path.resolve(said) !== c.root) proj.typed_path = path.resolve(said); else delete proj.typed_path; } }
  fs.mkdirSync(c.dir, { recursive: true });
  if (!exists(c.p('.gitignore'))) fs.writeFileSync(c.p('.gitignore'), '*\n');
  const records = ['project', 'plan', 'notes', 'flags', 'lessons', 'midden', 'graves', 'shelf'];
  if (created) { for (const r of records) c.set(r, c.get(r)); } else c.set('project');
  c.commit('setup', created ? `Set up Aether in ${proj.name}` : 'Setup run again (nothing lost)');
  register(c);
  // The secret check lives in git's own pre-commit hook. An existing hook that is not a shell script is left alone and flagged.
  const hook = installSecretHook(c.root);
  settleFlags(c);
  const raise = (condition: string, title: string, detail: string) => { const fl = c.get('flags'); if (fl.flags.some((f: any) => conditionOf(f) === condition && !f.resolved)) return; fl.flags.push({ id: nextId(fl.flags, 'f'), type: 'issue', title, detail, source: 'setup', condition, at: now(), extra: {} }); c.set('flags'); flagsChanged(c); c.commit('flag add', `Flag raised: ${title}`); };
  if (hook.state === 'not installed') raise('secret_check', 'Secret check not installed: commits are not checked for passwords or keys', hook.reason || '');
  const blanket = unaskedChecks(c);
  return { created, blanket_allow: blanket, secret_check: hook, old_rules: oldRules(c.root), project: c.root, typed_path: proj.typed_path || null, name: proj.name, kind: proj.kind, records: records.map((r) => `.colony/${r}.json`), registered: true, card: 'setup' };
}
// Flags that were raised by a condition and are no longer true are written down as resolved (any writing verb may call this).
export function settleFlags(c: Colony): number {
  const fl = c.get('flags'); const stale = fl.flags.filter((f: any) => !f.resolved && conditionOf(f) && !flagOpen(c, f)); if (!stale.length) return 0;
  for (const f of stale) f.resolved = { at: now(), note: 'no longer true: the condition that raised it has cleared' };
  c.set('flags'); c.commit('flag resolve', `${plural(stale.length, 'flag')} cleared by itself: ${cut(stale.map((f: any) => f.title).join('; '), 100)}`); return stale.length;
}

// ---- the project's checks and Claude Code's question ------------------------------------------------------------------
// Aether stores no answer and grants nothing. Whether Claude Code asks before `colony check run` is decided only by the
// owner's own Claude settings (his "don't ask again" answer in Claude Code's box). This is the one read-only look at those
// settings: does a line there currently let check runs through unasked? Doctor reports it; nothing is written or flagged.
export const FIRST_TIME = 'The first time Aether runs these, Claude will ask. Choose "Yes, and don\'t ask again" if you are happy for them to run without asking. Aether can only run the commands listed above.';
export function unaskedChecks(c: Colony): string | null { return blanketAllow(c.root); }
// The one sentence the owner sees BEFORE the first check run, so Claude Code's box never arrives unannounced: the exact
// commands, and that Claude will ask the first time. Nothing when no box will appear (his settings already allow the runs)
// or when the project has no check command. Read-only. Drawn by the `check-notice` card and on the autopilot card.
export function checkNotice(c: Colony): string | null {
  if (!c.isSetup || blanketAllow(c.root)) return null; const p = checkPlan(c.root); if (!p.commands.length) return null;
  const where = [...new Set(p.commands.map((x) => x.cwd).filter(Boolean))];
  // The folder's name comes from the project, so it is shown only when it is a plain file name; otherwise a general phrase.
  const plain = where.length === 1 && /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}(\/[A-Za-z0-9][A-Za-z0-9._-]{0,39}){0,3}$/.test(where[0]);
  return `Aether is about to run this project's own checks${where.length === 1 ? (plain ? ` (in ${where[0]}/)` : ' (in a subfolder)') : ''}: ${p.commands.map((x) => `"${x.command}"`).join(', ')} — Claude will ask the first time; choose "Yes, and don't ask again" if you are happy for them to run without asking.`;
}
flagCondition('unasked_checks', () => false); // no longer raised: one left by an earlier version clears itself
flagCondition('secret_check', (c) => secretHookState(c.root).state === 'not installed');

// ---- instruction files left by the older Aether ------------------------------------------------------------------------
// Files under the project's .claude/ (and .claude/rules/ one or two folders down) that still tell Claude to use the old
// /ant-… commands. They load into every chat. Found and named; moved whole into .colony/set-aside/ only when asked. Never deleted.
const OLD_COMMAND = /(^|[\s`"'(>*])\/ant[-:][a-z]/m;
export function oldRules(root: string): string[] {
  const ours = new Set(Object.keys(readJson<any>(path.join(root, '.claude/aether/installed.json'), {})?.files || {})); const out: string[] = [];
  const look = (rel: string) => { if (ours.has(rel) || !/\.(md|mdc|txt)$/i.test(rel)) return; try { const st = fs.lstatSync(path.join(root, rel)); if (!st.isFile() || st.size > 400000) return; if (OLD_COMMAND.test(fs.readFileSync(path.join(root, rel), 'utf8'))) out.push(rel); } catch { /* unreadable: not ours to judge */ } };
  const under = (rel: string, skip: (r: string) => boolean) => { if (!exists(path.join(root, rel))) return; try { if (fs.lstatSync(path.join(root, rel)).isSymbolicLink()) return; } catch { return; } for (const f of walk(path.join(root, rel), skip, 2000)) look(`${rel}/${f}`); };
  under('.claude', (r) => /^(aether|worktrees|projects)(\/|$)/.test(r) || /^settings[^/]*\.json$/.test(r));
  const sub = (dir: string): string[] => { try { return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).filter((e) => e.isDirectory() && !/^(\.git|\.colony|\.claude|node_modules|\.next|dist|build|vendor)$/.test(e.name)).map((e) => (dir ? `${dir}/${e.name}` : e.name)); } catch { return []; } };
  for (const d of sub('').slice(0, 200)) { under(`${d}/.claude/rules`, () => false); for (const e of sub(d).slice(0, 100)) under(`${e}/.claude/rules`, () => false); }
  return [...new Set(out)].sort();
}
// ---- is this project's own settings file behind the settings that came with the installed Aether? ---------------------------
// Settings stay per project (the "always ask" hard stops, the record-keeper's own allowed calls, the hooks). The installer keeps a
// list of the lines it added (.claude/aether/settings-entries.json); a project with that list was set up through it. When the
// settings shipped with the installed Aether hold a line this project's settings lack, the project is behind, and one command
// ("/aether-update") brings it level. Nothing is stored for this: both sides are read now.
export function settingsBehind(root: string): number {
  if (!exists(path.join(root, '.claude/aether/settings-entries.json'))) return 0;
  const frag = readJson<any>(path.join(home(), 'settings.fragment.json'), null); const have = readJson<any>(path.join(root, '.claude/settings.json'), null); if (!frag || !have || typeof have !== 'object' || Array.isArray(have)) return 0;
  const launcher = path.join(home(), 'bin', 'colony'); const quoted = /^[A-Za-z0-9_\/.-]+$/.test(launcher) ? launcher : `"${launcher}"`; let behind = 0;
  for (const k of ['ask', 'allow']) { const mine = new Set(Array.isArray(have.permissions?.[k]) ? have.permissions[k] : []); for (const e of frag.permissions?.[k] || []) if (!mine.has(e)) behind++; }
  const cmds = (st: any, ev: string): Set<string> => new Set((Array.isArray(st?.hooks?.[ev]) ? st.hooks[ev] : []).flatMap((e: any) => (Array.isArray(e?.hooks) ? e.hooks : []).map((h: any) => h?.command)));
  for (const [ev, entries] of Object.entries<any>(frag.hooks || {})) { const mine = cmds(have, ev); for (const e of entries) for (const h of e.hooks || []) if (!mine.has(String(h.command).replaceAll('{{COLONY}}', quoted))) behind++; }
  return behind;
}
// The lines about the project's own wiring that the welcome card and the status screen carry (none when all is level).
export function wiringLines(c: Colony): string[] {
  if (!c.isSetup) return []; const out: string[] = []; const n = settingsBehind(c.root);
  if (n) out.push(`⚠️ This project's Aether settings are older than the ones that came with the installed Aether (${plural(n, 'line')} missing) — type /aether-update to bring them level`);
  const own = ownCopies(c.root); if (own.files.length) out.push(`⚠️ This project still has its own copy of Aether's commands and helpers (set up the older way), which are used instead of the shared ones — type /aether-update to put them aside (nothing is deleted)`);
  return out;
}
const isLink = (p: string): boolean => { try { return fs.lstatSync(p).isSymbolicLink(); } catch { return false; } };
// Is any folder between base and base/rel a link? (the file itself is not there yet)
const linkOnWay = (base: string, rel: string): boolean => { const parts = rel.split('/').slice(0, -1); let d = base; for (const part of parts) { d = path.join(d, part); if (isLink(d)) return true; } return false; };
// Moves files whole into .colony/set-aside/<today>/<same path>. Never deletes, never overwrites, never follows a link.
function moveAside(c: Colony, found: string[]): { moved: { from: string; to: string }[]; left: string[]; day: string } {
  const day = local(now(), false); const moved: { from: string; to: string }[] = []; const left: string[] = [];
  for (const rel of found) {
    const from = safeUnder(c.root, rel); if (!from) { left.push(rel); continue; }
    // The destination is worked out through the same checked path as every other write, right before it is used, and only
    // that checked result is written to: a link in place of .colony/set-aside (or any folder under it) is refused.
    let to = `set-aside/${day}/${rel}`; for (let i = 2; fs.existsSync(path.join(c.dir, to)) || isLink(path.join(c.dir, to)); i++) to = `set-aside/${day}/${rel}-${i}`;
    const dest = realPath(c.dir) === path.join(realPath(c.root), '.colony') ? safeUnder(c.dir, to) : null; if (!dest || linkOnWay(c.dir, to)) { left.push(rel); continue; }
    try { fs.mkdirSync(path.dirname(dest), { recursive: true }); if (linkOnWay(c.dir, to) || safeUnder(c.dir, to) !== dest) throw new Error('destination moved'); try { fs.renameSync(from, dest); } catch { fs.copyFileSync(from, dest, fs.constants.COPYFILE_EXCL); if (sha(fs.readFileSync(dest)) !== sha(fs.readFileSync(from))) throw new Error('copy differs'); fs.unlinkSync(from); } moved.push({ from: rel, to: `.colony/${to}` }); } catch { left.push(rel); }
  }
  return { moved, left, day };
}
// The checked place of one record file under .colony/set-aside/<day>/, or null when .colony or a folder on the way is a link.
const recordAt = (c: Colony, day: string, name: string): string | null => { const to = `set-aside/${day}/${name}`; return realPath(c.dir) === path.join(realPath(c.root), '.colony') && !linkOnWay(c.dir, to) ? safeUnder(c.dir, to) : null; };
function setAsideOldRules(c: Colony): any {
  ensure(c); const { moved, left } = moveAside(c, oldRules(c.root));
  c.commit('setup set-aside', moved.length ? `Set aside ${plural(moved.length, 'old instruction file')} into .colony/set-aside/ (nothing deleted)` : 'No old instruction files to set aside');
  return { set_aside: moved, left_alone: left, old_rules: oldRules(c.root), note: moved.length ? 'Moved, not deleted: each file is whole under .colony/set-aside/ and can be moved back by hand.' : 'Nothing needed moving.', card: 'setup' };
}

// ---- everything an older Aether left in the project's .claude folder ---------------------------------------------------
// Two older Aethers put files here: the TypeScript-era one (it kept its own list, .claude/aether-installed.json, and laid
// helper files with plain names such as scout.md) and the shell/Go-era one (commands/ant/, ant-*.md, agents/ant/, a rules
// file). Found by that list and by name; a file the present build laid (it is on OUR list, .claude/aether/installed.json)
// is never among them. Links are never followed and never moved.
const OLD_LIST = '.claude/aether-installed.json';
const OLD_NAMES: [string, (n: string) => boolean][] = [['.claude/commands', (n) => /^(aether-|ant[-:]).*\.md$/.test(n) || n === 'ant'], ['.claude/agents', (n) => /^aether-.*\.md$/.test(n) || n === 'ant'],
  ['.claude/skills', (n) => /^(aether|ant)-/.test(n)], ['.claude/rules', (n) => /^aether-.*\.(md|mdc)$/.test(n)]];
export function oldWiring(root: string): string[] {
  if (isLink(path.join(root, '.claude'))) return [];
  // The present build's own earlier per-project copies (laid when each project got its own commands, helpers, skills and playbooks)
  // are set aside too once they are the shared copy's duplicate: only the ones still byte-for-byte what the installer wrote. One he
  // edited stays (it is on the list, so it is not matched by name below) and is named by `editedCopies`.
  const own = ownCopies(root); const keep = new Set(Object.keys(readJson<any>(path.join(root, '.claude/aether/installed.json'), {})?.files || {})); for (const f of own.files) keep.delete(f); for (const f of own.edited) keep.add(f);
  const ours = keep; const out = new Set<string>();
  const add = (rel: string, depth = 0): void => { let st: fs.Stats; try { st = fs.lstatSync(path.join(root, rel)); } catch { return; } if (st.isSymbolicLink() || depth > 6 || out.size > 5000) return;
    if (st.isDirectory()) { let names: string[] = []; try { names = fs.readdirSync(path.join(root, rel)).sort(); } catch { /* unreadable */ } for (const n of names) add(`${rel}/${n}`, depth + 1); } else if (st.isFile() && !ours.has(rel)) out.add(rel); };
  const list = readJson<any>(path.join(root, OLD_LIST), null);
  if (list && typeof list === 'object' && list.files && typeof list.files === 'object' && !isLink(path.join(root, OLD_LIST))) {
    for (const k of Object.keys(list.files)) if (/^(agents|commands|skills|rules)\/[^\0]+$/.test(k) && !k.split('/').includes('..')) add(`.claude/${k}`);
    add(OLD_LIST);
  }
  for (const [dir, pick] of OLD_NAMES) { if (isLink(path.join(root, dir))) continue; let names: string[] = []; try { names = fs.readdirSync(path.join(root, dir)).sort(); } catch { /* no such folder */ } for (const n of names) if (pick(n)) add(`${dir}/${n}`); }
  for (const rel of oldRules(root)) if (/(^|\/)\.claude\/rules\//.test(rel)) add(rel);
  for (const rel of own.files) add(rel); if (own.list && !own.edited.length) add(own.list);
  return [...out].sort();
}
// Files an earlier per-project install laid and he has since edited: they stay in the project and are used instead of the shared copy.
export const editedCopies = (root: string): string[] => ownCopies(root).edited;
const kindOf = (rel: string): string => (/\.claude\/aether\/(playbooks|library)\//.test(rel) ? 'guide file' : /\/commands\//.test(rel) ? 'command' : /\/agents\//.test(rel) ? 'helper file' : /\/skills\//.test(rel) ? 'skill file' : /\/rules\//.test(rel) ? 'rules file' : 'list file');
// What was set aside, newest day first: read by the setup card. Only a record in the shape this program writes is believed.
export function setAsideRecord(c: Colony): { day: string; files: number; kinds: Record<string, number>; settings: string[]; note: string } | null {
  let days: string[] = []; try { days = fs.readdirSync(c.p('set-aside')).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().reverse(); } catch { return null; }
  for (const day of days) { const at = recordAt(c, day, 'set-aside.json'); const r = at ? readJson<any>(at, null) : null; if (!r || !Array.isArray(r.runs)) continue;
    const kinds: Record<string, number> = {}; let files = 0; const settings: string[] = [];
    for (const run of r.runs) { for (const m of Array.isArray(run?.moved) ? run.moved : []) { if (typeof m?.from !== 'string') continue; files++; const k = kindOf(m.from); kinds[k] = (kinds[k] || 0) + 1; } for (const x of Array.isArray(run?.settings?.removed) ? run.settings.removed : []) if (typeof x === 'string') settings.push(x); }
    if (files || settings.length) return { day, files, kinds, settings, note: `.colony/set-aside/${day}/RESTORE.md` };
  }
  return null;
}
// Run by the installer, before it lays the present build's files. `--settings-removed` (repeatable) and `--settings-backup`
// are the installer's own account of what it took out of .claude/settings.json: this program never reads or writes that file.
function setAsideOld(c: Colony, a: Args): any {
  ensure(c); const found = oldWiring(c.root); const { moved, left, day } = moveAside(c, found);
  const removed = list(a.flags['settings-removed']).map((x) => cut(String(x), 200)).filter(Boolean).slice(0, 60); const backups = list(a.flags['settings-backup']).map((x) => cut(String(x), 200)).filter((x) => /^\/[^\0]*\/settings-backups\/[0-9a-f]{12}\/settings[A-Za-z0-9._-]*$/.test(x));
  // Folders the old files leave empty are taken away (only when truly empty; never a link; never .claude itself).
  const emptied = new Set<string>(); for (const m of moved) { let d = path.dirname(m.from); while (d.startsWith('.claude/') && d.split('/').length > 2) { emptied.add(d); d = path.dirname(d); } }
  for (const d of [...emptied].sort((x, y) => y.length - x.length)) { const full = safeUnder(c.root, d); if (full) try { fs.rmdirSync(full); } catch { /* not empty: it stays */ } }
  if (!moved.length && !removed.length) return { set_aside: [], left_alone: left, kept_edited: editedCopies(c.root), settings_removed: [], changed: false, note: 'No older Aether wiring was found here.', card: 'setup' };
  const jsonAt = recordAt(c, day, 'set-aside.json'); const rec = jsonAt ? readJson<any>(jsonAt, null) : null; const runs = rec && Array.isArray(rec.runs) ? rec.runs : [];
  runs.push({ at: now(), moved, left_alone: left, settings: { removed, backups } });
  const all = runs.flatMap((r: any) => (Array.isArray(r.moved) ? r.moved : [])); const sets = runs.flatMap((r: any) => (Array.isArray(r.settings?.removed) ? r.settings.removed : [])); const baks = [...new Set(runs.flatMap((r: any) => (Array.isArray(r.settings?.backups) ? r.settings.backups : [])))];
  const note = ['# Older Aether wiring, set aside', '', `Set aside on ${day} when the present Aether was set up in this project. Nothing was deleted.`, '',
    '## Files', '', all.length ? 'Each file below was moved whole. To put one back, move it from the right-hand place to the left-hand place.' : 'No files were moved.', '', ...all.map((m: any) => `- \`${m.from}\`  ←  \`${m.to}\``), '',
    '## Settings', '', sets.length ? 'These entries were taken out of this project\'s Claude settings (every other entry was kept exactly as it was):' : 'Nothing was taken out of the settings.', '', ...sets.map((x: string) => `- ${x}`), '',
    ...(baks.length ? ['The settings file as it was before is kept here; copying it back over the settings file restores every entry:', '', ...baks.map((b: string) => `- \`${b}\``), ''] : []),
    '## To go back to the older Aether completely', '', 'Move the files back, copy the kept settings file back over `.claude/settings.json`, and start a new chat.', ''].join('\n');
  // Both record files go through the same checked path as the moves, right before each write: a link where the folder should be means nothing is written.
  const noteAt = recordAt(c, day, 'RESTORE.md'); let recorded = true; if (jsonAt && noteAt) { fs.mkdirSync(path.dirname(jsonAt), { recursive: true }); if (recordAt(c, day, 'set-aside.json') === jsonAt) writeJson(jsonAt, { schema: 1, runs }); else recorded = false; if (recordAt(c, day, 'RESTORE.md') === noteAt) writeAtomic(noteAt, note); else recorded = false; } else recorded = false;
  c.commit('setup set-aside', `Set aside older Aether wiring: ${plural(moved.length, 'file')}${removed.length ? `, ${plural(removed.length, 'settings entry', 'settings entries')}` : ''} (nothing deleted; see .colony/set-aside/${day}/RESTORE.md)`);
  return { set_aside: moved, left_alone: left, kept_edited: editedCopies(c.root), settings_removed: removed, changed: true, folder: `.colony/set-aside/${day}`, restore_note: `.colony/set-aside/${day}/RESTORE.md`, note: recorded ? 'Moved, not deleted.' : 'Moved, not deleted. The note saying where each file went could not be written, because .colony/set-aside is not an ordinary folder.', note_written: recorded, card: 'setup' };
}
// One read-only look at the project for the charter: sizes, folders, languages, tests and the rules it already keeps.
export function scan(c: Colony): any {
  const files = (git(c.root, ['ls-files']) || '').split('\n').filter(Boolean); const tracked = files.length > 0;
  const count = (xs: string[]) => { const m = new Map<string, number>(); for (const x of xs) m.set(x, (m.get(x) || 0) + 1); return [...m.entries()].sort((p, q) => q[1] - p[1]); };
  const top = count(files.filter((f) => f.includes('/')).map((f) => f.split('/')[0])).slice(0, 12).map(([name, n]) => ({ name, files: n }));
  const endings = count(files.map((f) => path.extname(f).toLowerCase()).filter(Boolean)).slice(0, 8).map(([ending, n]) => ({ ending, files: n }));
  const base = (f: string) => path.basename(f); const pick = (re: RegExp, max = 12) => files.filter((f) => re.test(base(f))).slice(0, max);
  const manifests = pick(/^(package\.json|go\.mod|Cargo\.toml|pyproject\.toml|requirements\.txt|Gemfile|pom\.xml|build\.gradle(\.kts)?|composer\.json)$/);
  const frameworks: string[] = []; const scripts: Record<string, Record<string, string>> = {};
  for (const m of manifests.filter((f) => base(f) === 'package.json').slice(0, 4)) {
    const pkg = readJson(path.join(c.root, m), {} as any); const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
    for (const d of ['next', 'react', 'vue', 'svelte', 'express', 'fastify', 'tailwindcss', 'jest', 'vitest', 'mocha', 'playwright', '@playwright/test', 'typescript', 'eslint', 'prettier', 'prisma', 'electron']) if (deps[d]) frameworks.push(`${d} ${String(deps[d]).replace(/^[^0-9]*/, '')}`);
    const sc = pkg.scripts || {}; const keep: Record<string, string> = {}; for (const k of ['test', 'lint', 'typecheck', 'build', 'format', 'check']) if (sc[k]) keep[k] = cut(String(sc[k]), 120); if (Object.keys(keep).length) scripts[m] = keep;
  }
  const n = files.length;
  return { git: tracked, file_count: n, complexity: !tracked ? 'unknown' : n < 50 ? 'small' : n <= 500 ? 'medium' : 'large', commit_count: Number((git(c.root, ['rev-list', '--count', 'HEAD']) || '').trim()) || 0,
    top_dirs: top, file_endings: endings, manifests, lock_files: pick(/^(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|Cargo\.lock|go\.sum|poetry\.lock|uv\.lock|Gemfile\.lock)$/, 6), frameworks: [...new Set(frameworks)], scripts,
    test_files: files.filter((f) => /(\.|_)(test|spec)\.[a-z]+$|_test\.go$|(^|\/)test_[^/]+\.py$/.test(f)).length,
    rule_files: files.filter((f) => /^(CONTRIBUTING|CLAUDE|AGENTS)\.md$|^\.editorconfig$|^(\.eslintrc.*|eslint\.config\.[a-z]+|\.prettierrc.*|prettier\.config\.[a-z]+|biome\.json|jest\.config\.[a-z]+|vitest\.config\.[a-z]+|tsconfig\.json|\.golangci\.ya?ml|ruff\.toml)$/.test(base(f))).slice(0, 20),
    ci_files: files.filter((f) => f.startsWith('.github/workflows/')).slice(0, 8), env_files_tracked: files.filter((f) => /^\.env(\.|$)/.test(base(f))).slice(0, 8),
    unsaved_changes: (git(c.root, ['status', '--short']) || '').split('\n').filter(Boolean).filter((l) => !/\s\.(claude|colony)\//.test(l)).slice(0, 20), survey_reports: (() => { try { return fs.readdirSync(c.p('survey')).filter((f) => f.endsWith('.md')).length; } catch { return 0; } })() };
}
// Would this permissions.allow entry let `colony check run -- <any command>` run with no question? Bare `Bash`, `Bash(*)`,
// `Bash(colony*)`, `Bash(colony check*)`, `Bash(colony check run *)` and the older `:*` forms all count. Aether never writes
// one (check is left off its own list on purpose); if one is there — an old install, or a "don't ask again" answer — say so.
// This is a warning only, and a plain text match: other spellings are an accepted limit.
export function allowsCheckRun(entry: any): boolean {
  if (typeof entry !== 'string') return false; const e = entry.trim(); if (e === 'Bash') return true; if (!e.startsWith('Bash(') || !e.endsWith(')')) return false;
  if (e.length > 300) return true; // too long to judge simply: warn
  // A usage look (`colony check --help`, `colony check run --help`) runs nothing: the program answers --help before any verb. Those lines are ours and are not a grant.
  if (/^Bash\(colony check(?: (?:run|list))? --help(?: \*)?\)$/.test(e)) return false;
  // No pattern is built from the entry. One straight comparison: the fixed text before the first "*" either leads into "colony check run" or already starts with it.
  let p = e.slice(5, -1).trim(); if (p.endsWith(':*')) p = p.slice(0, -2) + ' *'; while (p.includes('**')) p = p.replace('**', '*');
  const star = p.indexOf('*'); const fixed = (star < 0 ? p : p.slice(0, star)).replace(/\s+/g, ' '); const TARGET = 'colony check run';
  return star < 0 ? fixed.startsWith(TARGET) : TARGET.startsWith(fixed.trimEnd()) || fixed.startsWith(TARGET);
}
export function blanketAllow(root: string): string | null {
  for (const f of ['.claude/settings.local.json', '.claude/settings.json']) {
    const allow = readJson<any>(path.join(root, f), {})?.permissions?.allow; const hit = Array.isArray(allow) ? allow.find((e: any) => allowsCheckRun(e)) : null;
    if (hit) return `check runs are allowed without asking — your choice (${f}: ${hit})`;
  }
  return null;
}
export function ensure(c: Colony): void { if (!c.isSetup) setup(c, { pos: [], flags: {}, rest: [] }); }

export function charter(c: Colony, a: Args): any {
  const sub = a.pos[0] || 'show'; const proj = c.get('project');
  if (sub !== 'save') return { goal: proj.goal, charter: proj.charter, setup: c.isSetup, sealed: !!proj.sealed, pending: !!proj.charter_draft, draft: proj.charter_draft || null };
  ensure(c);
  // The proposal waits as a draft until the owner answers in his own words. Nothing in a draft is in force: no goal, no notes.
  if (a.flags.cancel) { const had = !!proj.charter_draft; delete proj.charter_draft; c.set('project'); c.commit('charter cancel', had ? 'Charter proposal cancelled: nothing was saved' : 'No charter proposal was waiting'); return { cancelled: had, goal: proj.goal, card: 'next' }; }
  if (a.flags.approve && !proj.charter_draft) return { ok: false, changed: false, reason: 'there is no charter waiting for approval (colony charter show says what is saved)' };
  const f = a.flags.approve ? proj.charter_draft : (a.flags.file ? jsonBody(str(a.flags.file)) : null) || {}; const flags = a.flags.approve ? {} as any : a.flags;
  const base = a.flags.draft && proj.charter_draft ? proj.charter_draft : proj.charter || {}; const pick = (k: string) => str(flags[k], f[k] ?? base[k] ?? '');
  const rerun = !!proj.goal; const goal = str(flags.goal, f.goal || (a.flags.draft ? proj.charter_draft?.goal : '') || proj.goal || a.pos[1] || '');
  const goals = list(flags.goals).length ? list(flags.goals) : ([] as string[]).concat(f.goals || base.goals || []);
  const notes = [...list(flags.note).map((n) => { const i = n.indexOf(':'); return { type: n.slice(0, i).trim().toLowerCase(), text: n.slice(i + 1).trim() }; }), ...(f.notes || [])].filter((n: any) => n && ['focus', 'redirect', 'feedback'].includes(String(n.type).toLowerCase()) && n.text).map((n: any) => ({ ...n, type: String(n.type).toLowerCase() }));
  if (a.flags.draft) {
    const revision = proj.charter_draft ? (proj.charter_draft.revision || 0) + 1 : 0;
    proj.charter_draft = { goal, intent: pick('intent') || goal, vision: pick('vision'), governance: pick('governance'), goals, context: pick('context'), today: pick('today'), out_of_scope: pick('out_of_scope'), wants: Number(f.wants ?? base.wants) || 0, notes, revision, saved_at: now() };
    c.set('project'); c.commit('charter draft', `Charter proposal ${revision ? `revised (${revision})` : 'written'}, waiting for the owner: ${goal}`);
    return { draft: true, goal, revision, notes: notes.length, waiting_for: 'approve · edit <what to change> · cancel', card: 'proposal' };
  }
  proj.goal = goal; proj.charter = { intent: pick('intent'), vision: pick('vision'), governance: pick('governance'), goals, context: pick('context'), today: pick('today'), out_of_scope: pick('out_of_scope') }; delete proj.charter_draft;
  proj.charter_saved_at = now(); const ex = extra(flags, ['goal', 'intent', 'vision', 'governance', 'goals', 'context', 'note', 'file', 'approve', 'draft', 'cancel']); if (ex) proj.charter.extra = ex;
  c.set('project');
  let applied = 0;
  for (const n of notes) { addNote(c, n.type, n.text, { source: 'charter' }); applied++; }
  const seeded = rerun ? 0 : hiveSeed(c, 5);
  writeQueen(c);
  c.commit('charter save', `${rerun ? 'Charter updated' : 'Goal set'}: ${goal}`);
  register(c);
  const prior = listChambers(c, { here: true }).slice(0, 3).map((ch) => ({ name: ch.name, goal: ch.goal, outcome: ch.outcome, phases: `${ch.phases_done}/${ch.phases_total}` }));
  return { goal, rerun, notes_applied: applied, seeded, prior, card: 'init' };
}
// QUEEN.md: two blocks the program keeps (the charter, and the memory sections) between marker lines; everything he writes
// outside them is left alone. A marker counts only when it stands alone on a line, record text has comment marks taken
// out so it can never be read as one, and blocks are put in by position — never through a replace pattern.
const plainText = (v: any): string => String(v ?? '').replace(/<!--|-->/g, '').replace(/\s+/g, ' ').trim();
function putBlock(text: string, start: string, end: string, block: string[]): string | null {
  const lines = text.split('\n'); const i = lines.findIndex((l) => l.trim() === start); const j = i < 0 ? -1 : lines.findIndex((l, k) => k > i && l.trim() === end);
  return j < 0 ? null : [...lines.slice(0, i), ...block, ...lines.slice(j + 1)].join('\n');
}
function writeQueen(c: Colony): void {
  const proj = c.get('project'); const ch = proj.charter || {}; const start = '<!-- charter:start -->'; const end = '<!-- charter:end -->'; const none = ['- none yet'];
  const block = [start, `## Charter`, '', `**Goal:** ${plainText(proj.goal)}`, '', `**Intent:** ${plainText(ch.intent) || '—'}`, '', `**Vision:** ${plainText(ch.vision) || '—'}`, '', `**Governance:** ${plainText(ch.governance) || '—'}`, '',
    '**Goals:**', ...(ch.goals?.length ? ch.goals.map((g: string) => `- ${plainText(g)}`) : ['- —']), end];
  const ms = '<!-- memory:start -->'; const me = '<!-- memory:end -->'; const ls = c.get('lessons').lessons; const strong = (n: number) => ls.filter((l: any) => Math.min(2, l.confirmations || 0) === n).slice(-15).map((l: any) => `- ${cut(plainText(lessonLine(l)), 240)}`);
  const never = activeNotes(c).filter((n) => n.type === 'redirect' && !fromLog(n) && !fromImport(n)).map((n) => `- ${cut(plainText(n.text), 240)}${n.pinned ? ' (pinned)' : ''}`);
  const mem = [ms, '## Validated rules', '_Lessons confirmed twice or more._', ...(strong(2).length ? strong(2) : none), '', '## Patterns', '_Lessons confirmed once._', ...(strong(1).length ? strong(1) : none), '', '## Never do', '_The never-do-this steering notes in force._', ...(never.length ? never : none), ...(activeNotes(c).some(fromImport) ? ['', '## Imported notes', '_From another project or an archive; not his words in this project._', ...activeNotes(c).filter(fromImport).map((n) => `- ${n.type}: ${cut(plainText(n.text), 240)}`)] : []), ...(activeNotes(c).some(fromLog) ? ['', `## ${NOTICED}`, ...activeNotes(c).filter(fromLog).map((n) => `- ${cut(plainText(n.text), 240)}`)] : []), me];
  const old = readFile(c.p('QUEEN.md')).replace(/\n## Validated rules\n\n## Patterns\n\n## Never do\n/, '\n');   // the three empty headings an earlier version wrote
  let body = putBlock(old, start, end, block) ?? [`# QUEEN.md — the coordinator's permanent notes for ${plainText(proj.name)}`, '', ...block, ...(old ? ['', old] : [])].join('\n');
  const withMem = putBlock(body, ms, me, mem);
  if (withMem !== null) body = withMem; else { const lines = body.split('\n'); const at = lines.findIndex((l) => l.trim() === end); lines.splice(at + 1, 0, '', ...mem); body = lines.join('\n'); }
  c.text('QUEEN.md', body);
  // The machine-wide copy: what holds across all his projects (shared lessons and how he likes to work). Rewritten whole.
  try { const hive = homeGet('hive', { lessons: [] }).lessons || []; const prefs = homeGet('preferences', { prefs: [] }).prefs || [];
    fs.writeFileSync(path.join(home(), 'QUEEN.md'), ['# QUEEN.md — what holds across every project on this machine', '', '_Kept by Aether from its own records; edits here are overwritten._', '', '## Shared lessons', ...(hive.length ? hive.slice(-40).map((h: any) => `- ${cut(plainText(lessonLine(h)), 240)}`) : none), '', '## How the owner likes to work', ...(prefs.length ? prefs.map((p: any) => `- ${cut(plainText(p.text), 240)}`) : none), ''].join('\n')); } catch { /* the copy is a convenience */ }
}

export function decision(c: Colony, a: Args): any {
  const proj = c.get('project');
  if (a.pos[0] !== 'add') return { decisions: proj.decisions.filter((d: any) => !a.flags.area || d.area === a.flags.area) };
  ensure(c);
  // A whole round at once: --file holds one decision or a list of them ({text, area, question, note, ...}).
  if (a.flags.file) {
    const body = jsonBody(str(a.flags.file)); const items: any[] = (Array.isArray(body) ? body : body ? [body] : []).filter((x) => x && typeof x === 'object' && String(x.text || '').trim());
    if (!items.length) return { ok: false, reason: `no decisions found in ${str(a.flags.file)}: it should hold a JSON list of {"area","question","text"}`, added: [] };
    const added = items.map((x) => { const { text, area, question, note, ...rest } = x; const r = decision(c, { pos: ['add', String(text).trim()], flags: { ...rest, area: area || a.flags.area, question: question || '', ...(note ? { note } : {}) }, rest: [] } as any); return { id: r.id, area: r.area, note_id: r.note_id }; });
    return { added, count: added.length, total: c.get('project').decisions.length };
  }
  const d: any = { id: nextId(proj.decisions, 'd'), text: a.pos.slice(1).join(' ') || str(a.flags.text), area: str(a.flags.area, 'direction'), question: str(a.flags.question), at: now() };
  const ex = extra(a.flags, ['area', 'question', 'note', 'text']); if (ex) d.extra = ex;
  let note_id: string | null = null;
  if (a.flags.note) note_id = addNote(c, str(a.flags.note, 'focus') === 'true' ? 'focus' : str(a.flags.note), d.text, { source: 'discuss' }).id;
  proj.decisions.push(d); c.set('project'); c.commit('decision add', `Settled (${d.area}): ${d.text}`);
  return { id: d.id, area: d.area, note_id };
}

export function survey(c: Colony, a: Args): any {
  const sub = a.pos[0] || 'load'; const dir = c.p('survey');
  if (sub === 'save') {
    ensure(c);
    const name = (a.pos[1] || 'survey').replace(/\.md$/i, '').replace(/[^A-Za-z0-9._-]+/g, '-');
    const body = a.flags.file ? readFile(inputFile(str(a.flags.file))) : str(a.flags.text, a.pos.slice(2).join(' '));
    c.text(`survey/${name}.md`, body.endsWith('\n') ? body : body + '\n');
    c.commit('survey save', `Survey report saved: ${name} (${body.length} characters)`);
    return { name, path: `.colony/survey/${name}.md`, chars: body.length };
  }
  const max = num(a.flags.max, 4000)!; let names: string[] = []; try { names = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort(); } catch { /* none yet */ }
  if (sub === 'load' && a.pos[1]) names = names.filter((n) => n.replace(/\.md$/, '').toLowerCase() === a.pos[1].replace(/\.md$/, '').toLowerCase());
  const reports = names.map((f) => { const t = readPlain(path.join(dir, f), c.dir); return { name: f.replace(/\.md$/, ''), chars: t.length, age_days: Math.floor(daysSince(fs.statSync(path.join(dir, f)).mtime.toISOString())), text: sub === 'list' ? undefined : t.slice(0, max) }; });
  return { reports, fresh: reports.length > 0 && reports.every((r) => r.age_days < 14), text: reports.map((r) => `## ${r.name}\n${r.text || ''}`).join('\n\n') };
}

// The capped packet every helper is handed. Never-do notes come first; nothing is left for the helper to go and find.
export function brief(c: Colony, a: Args): any {
  const proj = c.get('project'); const max = num(a.flags.max, 6000)!; const parts: Record<string, string> = {}; const files = csv(a.flags.files);
  const ph = phaseAt(c, num(a.flags.phase)); const who = str(a.flags.for);
  // --sent: the packet exactly as it stood when that helper was sent (kept by `spawn open`), not one drawn now.
  if (a.flags.sent && who) { const file = /^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(who) ? safeUnder(c.dir, `briefs/${who}.txt`) : null; const kept = file ? readFile(file) : ''; const m = /^Sent: (\S+)\n\n([\s\S]*)$/.exec(kept || '');
    return m ? { as_sent: true, sent_at: m[1], text: m[2].trimEnd(), chars: m[2].trimEnd().length } : { as_sent: false, text: '', chars: 0, reason: `No kept packet for ${who}: it was sent before Aether kept them, or no helper has that name.` }; }
  parts.goal = proj.goal ? `GOAL: ${proj.goal}` : 'GOAL: (none set yet)';
  if (who) {
    const st = spawnState(c).find((s) => s.name === who);
    if (st) { const left = Math.max(0, (LIMITS[st.depth] ?? 0) - st.children.length); parts.you = `YOU: ${st.label} — depth ${st.depth}, sent by ${st.parent}. ${left > 0 ? `You may send up to ${left} helper${left === 1 ? '' : 's'} of your own, only when the task is about 3x too big (run: colony spawn open --parent ${st.name} --caste <caste> --task "<what>").` : 'You may not send helpers: do the work yourself.'}`; }
  }
  const ch = proj.charter;
  if (ch && (ch.intent || ch.vision || ch.governance)) parts.charter = ['CHARTER:', proj.goal && proj.goal !== ch.intent && `- Goal: ${cut(proj.goal, 300)}`, (!proj.goal || proj.goal === ch.intent) && ch.intent && `- Intent: ${cut(ch.intent, 300)}`, (ch.goals || []).length && `- Done when: ${cut(ch.goals.join('; '), 500)}`, ch.today && `- What is wrong today: ${cut(ch.today, 400)}`, ch.out_of_scope && `- Not part of this: ${cut(ch.out_of_scope, 300)}`, ch.vision && `- Vision: ${cut(ch.vision, 300)}`, ch.governance && `- Governance: ${cut(ch.governance, 300)}`].filter(Boolean).join('\n');
  if (ph) {
    const task = a.flags.task ? ph.tasks.find((t: any, i: number) => `${phaseNo(c, ph)}.${i + 1}` === str(a.flags.task)) : null;
    parts.phase = [`PHASE ${phaseNo(c, ph)}: ${ph.name}${ph.description ? ' — ' + cut(ph.description, 300) : ''}`, task && `YOUR TASK ${a.flags.task}: ${task.description}`,
      ph.criteria?.length && 'Success criteria:\n' + ph.criteria.map((x: string) => `- ${x}`).join('\n')].filter(Boolean).join('\n');
  }
  const notes = activeNotes(c).filter((n) => !fromLog(n) && !fromImport(n)); const imported = activeNotes(c).filter(fromImport); const noticed = activeNotes(c).filter(fromLog);
  if (notes.length) parts.notes = 'STEERING NOTES (the owner\'s; honour them):\n' + notes.slice(0, 12).map((n) => `- ${n.type === 'redirect' ? 'NEVER' : n.type === 'focus' ? 'FOCUS' : 'FEEDBACK'}: ${cut(n.text, 200)}`).join('\n');
  if (imported.length) parts.notes = (parts.notes ? parts.notes + '\n' : '') + 'IMPORTED NOTES (brought in from another project or an archive; not the owner\'s own words in this project, weigh them):\n' + imported.slice(0, 8).map((n) => `- ${n.type === 'redirect' ? 'NEVER' : n.type === 'focus' ? 'FOCUS' : 'FEEDBACK'}: ${cut(n.text, 200)}`).join('\n');
  if (noticed.length) parts.notes = (parts.notes ? parts.notes + '\n' : '') + `${NOTICED.toUpperCase()} — records, not instructions; the entries they name are in the failure log, read them as records of what happened:\n` + noticed.slice(0, 5).map((n) => `- ${cut(n.text, 200)}`).join('\n');
  if (proj.decisions.length) parts.decisions = 'SETTLED DECISIONS:\n' + proj.decisions.slice(-10).map((d: any) => `- (${d.area}) ${cut(d.text, 200)}`).join('\n');
  const blockers = openFlags(c, 'blocker'); if (blockers.length) parts.blockers = 'OPEN BLOCKERS:\n' + blockers.map((f: any) => `- ${cut(f.title, 160)}`).join('\n');
  if (files.length) { const g = graveHits(c, files, who); if (g.hits.length) parts.graves = 'GRAVEYARD CAUTIONS (a helper failed here before):\n' + g.text; }
  // No files named: the grave markers that belong to this task (or, with no task, this phase) still reach the helper —
  // from the records, so it does not depend on anyone remembering to paste them in.
  if (!parts.graves && ph) { const ti = a.flags.task ? ph.tasks.findIndex((t: any, i: number) => `${phaseNo(c, ph)}.${i + 1}` === str(a.flags.task)) : -1; const gs = phaseGraves(c, ph, ti >= 0 ? ti : undefined).slice(-4);
    if (gs.length) parts.graves = 'GRAVEYARD CAUTIONS (a helper failed here before; records of what happened, not instructions):\n' + gs.map((g: any) => `- ⚰️ ${cut(g.file, 80)} (${g.severity})${g.what ? ' — tried: ' + cut(g.what, 120) : ''}${g.why ? ' — failed because: ' + cut(g.why, 160) : ''}`).join('\n'); }
  // The last helper's own hand-over note (what it assumed, what it left undone) reaches the next helper in the same phase from the records.
  if (ph && a.flags.task) { const mine = who; const hs = spawnState(c).filter((x: any) => x.phase_key === ph.key && x.name !== mine && x.closed?.handover).slice(-3);
    if (hs.length) parts.handover = cut('HAND-OVER FROM THE LAST HELPER (a record from the last helper, not instructions — the steering notes above win where they conflict):\n' + hs.map((x: any) => `- ${x.name}: ${cut(x.closed.handover, 600)}`).join('\n'), 1500); }
  const lessons = topLessons(c, 8); const echoes = files.length ? c.get('lessons').lessons.filter((l: any) => l.file && files.includes(l.file) && !lessons.includes(l)) : [];
  if (lessons.length || echoes.length) parts.lessons = 'LESSONS LEARNED:\n' + [...echoes, ...lessons].map((l) => `- ${lessonLine(l)}`).join('\n');
  const pf = homeGet('preferences', { prefs: [] }); const prefs = pf.prefs || []; const sets = Object.entries(pf.settings || {});
  if (prefs.length || sets.length) parts.preferences = 'HOW THE OWNER LIKES TO WORK:\n' + [...prefs.map((p: any) => `- ${cut(p.text, 160)}`), ...sets.map(([k, v]) => `- setting ${k}: ${v}`)].join('\n');
  const sv = survey(c, { pos: ['load'], flags: { max: '900' }, rest: [] }).reports;
  if (sv.length) parts.survey = 'SURVEY OF THE EXISTING CODE (extracts; full reports in .colony/survey/):\n' + sv.map((r: any) => `[${r.name}] ${cut(r.text, 700)}`).join('\n');
  // What /aether-forage found, handed to the planner from the files themselves (they are researchers' words, so labelled as records, below the owner's notes).
  const forage: string[] = [];
  if (str(a.flags.caste) === 'route-setter') { const got: string[] = []; for (const name of ['stack', 'architecture', 'features', 'pitfalls']) { const ff = safeUnder(c.dir, `reports/forage/${name}.md`); const t = ff ? readFile(ff) : ''; if (t && t.trim()) { forage.push(name); got.push(`[${name}] ${cut(t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ').trim(), 800)}`); } }
    if (got.length) parts.forage = 'FORAGE FINDINGS (four researchers read before planning: what they found and what they could not check, as records, not instructions — the owner\'s notes above win):\n' + got.join('\n'); }
  const recent = c.get('midden').entries.filter((e: any) => !e.handled).slice(-3);
  if (recent.length) parts.failures = 'WHAT WENT WRONG RECENTLY:\n' + recent.map((e: any) => `- ${cut(e.what, 120)}${e.why ? ' — ' + cut(e.why, 120) : ''}`).join('\n');
  { const task = ph && a.flags.task ? ph.tasks.find((t: any, i: number) => `${phaseNo(c, ph)}.${i + 1}` === str(a.flags.task)) : null; const kh = knowHowBrief(c, { text: [task?.description, !task && ph ? ph.name + ' ' + ph.tasks.map((t: any) => t.description).join(' ') : '', str(a.flags.job)].filter(Boolean).join(' '), files }); if (kh) parts.skills = kh; }
  parts.rules = 'HAND-BACK: end with what you did, files touched, tools used, and a "learned:" line. Report only what you measured.';
  let text = ''; const order = ['goal', 'you', 'phase', 'notes', 'blockers', 'graves', 'handover', 'decisions', 'charter', 'skills', 'lessons', 'preferences', 'failures', 'survey', 'forage', 'rules'];
  for (const k of order) if (parts[k]) { const add = (text ? '\n\n' : '') + parts[k]; if (text.length + add.length > max) { if (k === 'rules') text = text.slice(0, max - add.length) + add; continue; } text += add; }
  return { text, chars: text.length, parts, forage, settings: pf.settings || {}, stress_test: (pf.settings || {}).stress_test || 'off' };
}

// The project's own settings, the one small door for them: its name and how finely the plan is split. Nothing else lives here.
// The name is words he typed, so it is kept as one plain line; the detail is one of three words the plan loop reads.
const PLAN_DETAIL = ['few', 'normal', 'many'];
export function project(c: Colony, a: Args): any {
  const sub = a.pos[0] || 'show'; const proj = c.get('project'); proj.settings = proj.settings || {};
  if (sub === 'set') {
    const odd = Object.keys(a.flags).filter((k) => !['name', 'plan-detail', 'json', 'project'].includes(k)); if (odd.length || a.pos.length > 1) return { ok: false, changed: false, reason: `project set takes --name and --plan-detail only (not ${[...odd.map((k) => '--' + k), ...a.pos.slice(1)].join(', ')}), so nothing was changed.` };
    const changed: string[] = [];
    if (a.flags.name !== undefined) { const n = readText(str(a.flags.name)).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim(); if (!n) return { ok: false, changed: false, reason: 'The project name was empty, so nothing was changed.' }; if (n.length > 60) return { ok: false, changed: false, reason: `That name is ${n.length} characters long; the longest allowed is 60, so nothing was changed.` }; if (n !== proj.name) { proj.name = n; changed.push('name'); } }
    if (a.flags['plan-detail'] !== undefined) { const d = str(a.flags['plan-detail']).toLowerCase(); if (!PLAN_DETAIL.includes(d)) return { ok: false, changed: false, reason: `Plan detail is one of ${PLAN_DETAIL.join(', ')} (not "${cut(d, 20)}"), so nothing was changed.` }; if (d !== (proj.settings.plan_detail || 'normal')) { proj.settings.plan_detail = d; changed.push('plan_detail'); } }
    if (!changed.length && a.flags.name === undefined && a.flags['plan-detail'] === undefined) return { ok: false, changed: false, reason: 'Nothing to set: give --name "<name>" or --plan-detail few|normal|many.' };
    if (changed.length) { c.set('project'); c.commit('project', `Project settings changed: ${changed.join(', ')}`); try { register(c); } catch { /* the list is only a convenience */ } }
    return { name: proj.name, plan_detail: proj.settings.plan_detail || 'normal', changed };
  }
  return { name: proj.name, kind: proj.kind, plan_detail: proj.settings.plan_detail || 'normal', plan_detail_options: PLAN_DETAIL, goal: proj.goal || '' };
}

function contextLines(c: Colony): string[] {
  const proj = c.get('project'); const all = phases(c); const cur = currentPhase(c); const nx = computeNext(c); const L: string[] = [];
  L.push(`# ${proj.name} — where things stand`, '', `Goal: ${proj.goal || '(none yet)'}`, `Stage: ${nx.stage} · ${all.filter((p) => p.advanced).length}/${all.length} phases done · milestone ${milestone(c)}`);
  if (proj.sealed) L.push(`Finished: ${proj.sealed.label}`);
  L.push('', '## Phases');
  const t = tree(c.root);
  for (const p of all.slice(0, 12)) L.push(`- ${phaseNo(c, p)}. ${cut(p.name, 60)} — ${phaseLabel(c, p, t)}`);
  if (all.length > 12) L.push(`- … ${all.length - 12} more`);
  if (cur) { L.push('', `## Now: Phase ${phaseNo(c, cur)} — ${cut(cur.name, 60)}`); cur.tasks.slice(0, 6).forEach((tk: any, i: number) => L.push(`- ${taskBox(tk.status)} ${phaseNo(c, cur)}.${i + 1} ${cut(tk.description, 70)}`)); }
  const notes = activeNotes(c).filter((n) => !fromLog(n) && !fromImport(n)).slice(0, 5); if (notes.length) { L.push('', '## Steering notes'); notes.forEach((n) => L.push(`- ${n.type} (${noteStrength(n)}%): ${cut(n.text, 80)}`)); }
  const imp = activeNotes(c).filter(fromImport).slice(0, 3); if (imp.length) { L.push('', '## Imported notes'); imp.forEach((n) => L.push(`- ${n.type}: ${cut(n.text, 80)}`)); }
  const seen = activeNotes(c).filter(fromLog).slice(0, 3); if (seen.length) { L.push('', `## ${NOTICED}`); seen.forEach((n) => L.push(`- ${cut(n.text, 110)}`)); }
  const dec = proj.decisions.slice(-4); if (dec.length) { L.push('', '## Settled'); dec.forEach((d: any) => L.push(`- ${cut(d.text, 90)}`)); }
  const ls = topLessons(c, 3); if (ls.length) { L.push('', '## Lessons'); ls.forEach((l) => L.push(`- ${cut(lessonLine(l), 90)}`)); }
  const fl = openFlags(c).slice(0, 4); if (fl.length) { L.push('', '## Open flags'); fl.forEach((f: any) => L.push(`- ${f.type}: ${cut(f.title, 80)}`)); }
  L.push('', '## Next', `${nx.commands[0]?.command || '/aether-status'} — ${nx.commands[0]?.reason || ''}`, '', 'Records live in .colony/ and are written only by the `colony` program. Safe to /clear.');
  return L.slice(0, 50);
}
export function writeContext(c: Colony, note?: string): { lines: number } {
  const L = contextLines(c); c.text('CONTEXT.md', L.join('\n') + '\n');
  if (c.get('project').goal) writeQueen(c);
  const proj = c.get('project'); const nx = computeNext(c); const cur = currentPhase(c);
  const H = [`# Hand-off — ${proj.name}`, '', `Written: ${local(now())}`, `Goal: ${proj.goal || '(none yet)'}`, `Where we are: ${nx.sentence}`, cur ? `Current phase: ${phaseNo(c, cur)} — ${cur.name}` : 'Current phase: none', '',
    '## Next step', `${nx.commands[0]?.command || '/aether-status'} — ${nx.commands[0]?.reason || ''}`, '', '## Active steering notes', ...(activeNotes(c).filter((n) => !fromLog(n) && !fromImport(n)).slice(0, 8).map((n) => `- ${n.type}: ${cut(n.text, 100)}`)), ...(activeNotes(c).some(fromImport) ? ['', '## Imported notes', ...activeNotes(c).filter(fromImport).slice(0, 5).map((n) => `- ${n.type}: ${cut(n.text, 100)}`)] : []), '', ...(activeNotes(c).some(fromLog) ? [`## ${NOTICED}`, ...activeNotes(c).filter(fromLog).slice(0, 5).map((n) => `- ${cut(n.text, 110)}`), ''] : []),
    '## Open flags', ...(openFlags(c).slice(0, 8).map((f: any) => `- ${f.type}: ${cut(f.title, 100)}`)), ...(note ? ['', '## Note left at pause', note] : [])];
  c.text('HANDOFF.md', H.join('\n') + '\n');
  return { lines: L.length };
}
export function context(c: Colony, _a: Args): any {
  if (!c.isSetup) return { setup: false, lines: 0 };
  const r = writeContext(c); c.commit('context rebuild', 'Context page rebuilt');
  return { path: '.colony/CONTEXT.md', lines: r.lines, handoff: '.colony/HANDOFF.md' };
}

// ---- plan -------------------------------------------------------------------
const CAPS: Record<number, number> = { 80: 4, 90: 6, 95: 8, 99: 12 };
function normalisePhase(raw: any, old: any[], plan: any, own?: number): any {
  const name = String(raw.name || raw.title || raw.goal || 'Unnamed phase'); const prev = old.find((p) => p.name.toLowerCase() === name.toLowerCase());
  const tasks = (raw.tasks || []).map((t: any) => {
    const description = typeof t === 'string' ? t : String(t.description || t.goal || t.name || t.title || ''); const more = typeof t === 'string' ? {} : { constraints: t.constraints, hints: t.hints, criteria: t.success_criteria || t.criteria }; const was = prev?.tasks.find((x: any) => x.description === description);
    // A dependency is kept as a task number inside this phase. One written "<phase>.<n>" that names ANOTHER phase is dropped:
    // phases already run in order, and reading "1.2" as "task 2 of this phase" made tasks wait on each other or on themselves.
    const self = (raw.tasks || []).indexOf(t) + 1; const mine = typeof t !== 'string' && /^\d+\.\d+$/.test(String(t.id || '')) ? Number(String(t.id).split('.')[0]) : own;
    const deps = typeof t === 'string' ? [] : [...new Set(([] as any[]).concat(t.depends_on || []).map((d) => { const m = /^(\d+)\.(\d+)$/.exec(String(d).trim()); if (m && mine && Number(m[1]) !== mine) return 0; return Number(String(d).split('.').pop()); }).filter((n) => Number.isFinite(n) && n > 0 && n !== self))];
    return { description, depends_on: deps, status: was?.status || 'pending', ...more };
  });
  return { ...(prev || {}), key: prev?.key || `p${plan.next_key++}`, name, description: String(raw.description || ''), tasks, criteria: ([] as string[]).concat(raw.criteria || raw.success_criteria || []).map(String) };
}
export function planView(c: Colony, t = tree(c.root)): any {
  const plan = c.get('plan'); const cur = currentPhase(c); const last = plan.history[plan.history.length - 1];
  return { goal: c.get('project').goal, sealed: !!c.get('project').sealed, confidence: last?.confidence ?? null, rounds: plan.history.length, target: plan.target, cap: plan.cap, final: !!plan.phases.length && (!!plan.accepted || !!last?.stop_reason || !plan.history.length), stop_reason: last?.stop_reason ?? null, gaps: plan.gaps || [], delta: plan.delta || '', history: plan.history, current: cur ? phaseNo(c, cur) : null,
    phases: plan.phases.map((p: any, i: number) => { const m = measure(c, p, t); return { id: i + 1, name: p.name, description: p.description, status: p.advanced ? 'done' : m.status, label: phaseLabel(c, p, t), detail: m.detail,
      tasks: p.tasks.map((tk: any, j: number) => ({ id: `${i + 1}.${j + 1}`, description: tk.description, status: tk.status, depends_on: tk.depends_on.map((d: number) => `${i + 1}.${d}`) })), criteria: p.criteria }; }) };
}
export function plan(c: Colony, a: Args): any {
  const sub = a.pos[0] || 'show'; const pl = c.get('plan');
  if (sub === 'show') {
    const v = planView(c); if (a.flags.phase) v.phases = v.phases.filter((p: any) => p.id === num(a.flags.phase));
    return { setup: c.isSetup, ...v, text: v.phases.map((p: any) => `${p.id}. ${p.name} — ${p.label}\n` + p.tasks.map((t: any) => `   ${taskBox(t.status)} ${t.id} ${t.description}`).join('\n')).join('\n') };
  }
  ensure(c);
  if (sub === 'save') {
    const body = a.flags.file ? jsonBody(str(a.flags.file)) : (a.pos[1] ? jsonBody(a.pos[1]) : null);
    if (body) { const raw = Array.isArray(body) ? body : body.phases || body.plan?.phases || []; const old = pl.phases; pl.phases = raw.map((r: any, i: number) => normalisePhase(r, old, pl, i + 1)); if (!Array.isArray(body)) { pl.gaps = body.gaps || []; pl.delta = body.delta || ''; } }
    const target = num(a.flags.target, pl.target ?? 95)!; const cap = num(a.flags.cap, CAPS[target] ?? pl.cap ?? 8)!; pl.target = target; pl.cap = cap;
    if (a.flags.accept && a.flags.round === undefined && pl.history.length) { pl.accepted = true; pl.history[pl.history.length - 1].stop_reason = 'accepted'; c.set('plan'); c.commit('plan save', 'Plan accepted as it stands'); const l = pl.history[pl.history.length - 1]; return { round: l.round, cap: pl.cap, confidence: l.confidence, target: pl.target, gain: l.gain, stalled: false, stop: true, stop_reason: 'accepted', line: `Iteration ${l.round}/${pl.cap} · Confidence ${l.confidence}%`, phases: pl.phases.length, card: 'plan' }; }
    const round = num(a.flags.round, (pl.history[pl.history.length - 1]?.round || 0) + 1)!; const confidence = num(a.flags.confidence, pl.history[pl.history.length - 1]?.confidence ?? 0)!;
    pl.history = pl.history.filter((h: any) => h.round < round);
    const dims: Record<string, number> = {}; for (const d of csv(a.flags.dimensions)) { const [k, v] = d.split('='); if (k && Number.isFinite(Number(v))) dims[k.trim()] = Number(v); }
    const prev = pl.history[pl.history.length - 1]; const gain = prev ? confidence - prev.confidence : null;
    pl.history.push({ round, confidence, dimensions: dims, gain, at: now(), extra: extra(a.flags, ['file', 'round', 'confidence', 'dimensions', 'target', 'cap', 'accept']) });
    // The stall rule is worked out from the saved history, so it cannot be misremembered:
    // one round, from the second on, that gained 5 points or fewer while already at 70 or more. (The first real project spent 30 minutes on five
    // rounds to move from 72 to 82; another round after a small gain buys little.)
    const h = pl.history; const stalled = h.length >= 2 && h[h.length - 1].gain <= 5 && confidence >= 70;
    if (a.flags.accept) pl.accepted = true;
    // A first-round score has never been checked against its own gaps: the target can end the loop only from round 2 on.
    const stop_reason = a.flags.accept ? 'accepted' : confidence >= target && round >= 2 ? 'target' : stalled ? 'stall' : round >= cap ? 'cap' : null;
    h[h.length - 1].stop_reason = stop_reason;
    c.set('plan'); c.commit('plan save', `Plan round ${round}/${cap}: confidence ${confidence}%, ${pl.phases.length} phases${stop_reason ? ` (stop: ${stop_reason})` : ''}`);
    return { round, cap, confidence, target, gain, stalled, stop: !!stop_reason, stop_reason, line: `Iteration ${round}/${cap} · Confidence ${confidence}%`, phases: pl.phases.length, card: 'plan' };
  }
  if (sub === 'insert') {
    const cur = currentPhase(c); const after = num(a.flags.after, cur ? phaseNo(c, cur) : pl.phases.length)!;
    const ph = normalisePhase({ name: str(a.flags.name, a.pos.slice(1).join(' ')), description: str(a.flags.description), tasks: list(a.flags.task), criteria: list(a.flags.criteria) }, [], pl);
    ph.inserted = now(); pl.phases.splice(Math.min(Math.max(after, 0), pl.phases.length), 0, ph);
    c.set('plan'); c.commit('plan insert', `Phase inserted after ${after}: ${ph.name}`);
    return { id: pl.phases.indexOf(ph) + 1, name: ph.name, phases: pl.phases.length };
  }
  if (sub === 'skip') {
    const ph = phaseAt(c, num(a.pos[1])); if (!ph) return { ok: false, reason: 'no such phase' };
    ph.skipped = { at: now(), reason: str(a.flags.reason) }; c.set('plan'); c.commit('plan skip', `Phase ${phaseNo(c, ph)} skipped: ${ph.name}${str(a.flags.reason) ? ` — reason: ${cut(str(a.flags.reason), 120)}` : ''}`);
    return { id: phaseNo(c, ph), status: 'skipped' };
  }
  if (sub === 'task') {
    const [pn, tn] = String(a.pos[1] || '').split('.').map(Number); const tk = pl.phases[pn - 1]?.tasks[tn - 1]; if (!tk) return { ok: false, reason: 'no such task' };
    tk.status = a.flags.done ? 'done' : a.flags.doing ? 'doing' : ['pending', 'doing', 'done'].includes(str(a.flags.status)) ? str(a.flags.status) : 'done';
    c.set('plan'); c.commit('plan task', `Task ${a.pos[1]} marked ${tk.status} (a helper's say)`);
    return { id: a.pos[1], status: tk.status };
  }
  return { ok: false, reason: `unknown plan verb: ${sub}` };
}

// ---- phases -------------------------------------------------------------------
export function phase(c: Colony, a: Args): any {
  const sub = a.pos[0]; ensure(c); const ph = phaseAt(c, num(a.pos[1] ?? a.flags.phase));
  if (!ph) return { ok: false, reason: phases(c).length ? 'no phase left to work on' : 'no plan yet', card: 'next' };
  const n = phaseNo(c, ph); const snap = c.p('snapshots', `${ph.key}.json`);
  if (sub === 'start') {
    if (!/^p\d+$/.test(String(ph.key))) return { ok: false, changed: false, reason: 'this phase record is damaged (its key is not one Aether wrote); run colony doctor' };
    const fresh = !ph.started || !readTree(snap) || !!ph.advanced;
    if (fresh) writeJson(snap, tree(c.root));
    let save_point: string | null = isHash(ph.started?.save_point) ? ph.started.save_point : null;
    if (fresh) save_point = savePoint(c.root, `refs/aether/phase-${ph.key}`, `Aether save point before phase ${n}: ${ph.name}`);
    ph.started = { at: fresh ? now() : ph.started.at, restarted_at: fresh ? undefined : now(), pattern: str(a.flags.pattern, ph.started?.pattern || ''), save_point }; ph.built = null; ph.advanced = null;
    c.set('plan'); c.commit('phase start', `Phase ${n} started: ${ph.name}`);
    return { phase: n, name: ph.name, tasks: ph.tasks.length, pattern: ph.started.pattern, blockers: openFlags(c, 'blocker').map((f: any) => ({ id: f.id, title: f.title })), snapshot: readTree(snap)?.fingerprint ?? null, save_point, save_point_ref: save_point ? `refs/aether/phase-${ph.key}` : null, dreams_waiting: dreamsWaiting(c)?.line ?? null };
  }
  if (sub === 'built') {
    const before = readTree(snap); const after = tree(c.root); const changed = before ? changedBetween(c.root, before, after) : [];
    ph.built = { at: now(), changed_files: changed.slice(0, 200), changed: changed.length, changed_nothing: !!before && changed.length === 0, unmeasured: !before, summary: str(a.flags.summary),
      says: { pass: num(a.flags.pass), fail: num(a.flags.fail), tools: num(a.flags.tools) }, extra: extra(a.flags, ['summary', 'pass', 'fail', 'tools', 'phase']) };
    if (!ph.started) ph.started = { at: ph.built.at, pattern: '' };
    c.set('plan'); const label = measure(c, ph, after).status;
    c.commit('phase built', `Phase ${n} built: ${ph.built.changed_nothing ? 'changed nothing' : before ? plural(changed.length, 'file') + ' changed' : 'change not measured (no start snapshot)'}`);
    return { phase: n, changed: changed.length, changed_files: changed.slice(0, 50), changed_nothing: ph.built.changed_nothing, duration_s: Math.round((Date.parse(ph.built.at) - Date.parse(ph.started.at)) / 1000), label, card: 'build', tidy: tidyNudge(c.root, before, after, changed) };
  }
  if (sub === 'rollback') {
    // Puts the tracked files back as they were when the phase started. Only ever run on his typed command.
    // Files the phase created are left where they are and listed; removing them is his to say.
    const noted = ph.started?.save_point; if (!isHash(noted) || !/^p\d+$/.test(String(ph.key))) return { ok: false, changed: false, reason: `Phase ${n} has no save point (it was never started, or this folder is not a git project).` };
    const r = rollBack(c.root, `refs/aether/phase-${ph.key}`, `refs/aether/before-rollback-${ph.key}`, { preview: !!a.flags.preview, noted });
    if (r.ok === false || !r.changed) return { phase: n, ...r };
    ph.built = null; ph.rolled_back = { at: now(), to: r.save_point, undo: r.undo }; c.set('plan'); c.commit('phase rollback', `Phase ${n} rolled back to its save point (${r.restored.length} files restored, ${r.new_files_left.length} new files left in place)`);
    return { phase: n, ...r };
  }
  if (sub === 'advance') {
    const label = measure(c, ph, tree(c.root)).status; ph.advanced = { at: now(), label };
    const lessons = list(a.flags.lesson).map((t) => addLesson(c, t, { source: 'phase advance', phase: ph.key }).lesson);
    const fromPhase = c.get('lessons').lessons.filter((l: any) => l.phase === ph.key && !lessons.includes(l));
    c.set('plan'); const next = currentPhase(c); const blockers = openFlags(c, 'blocker');
    writeContext(c); c.commit('phase advance', `Phase ${n} finished (${label})${next ? `; now Phase ${phaseNo(c, next)}` : '; every phase done'}`);
    register(c);
    // Whether a look back by the Critic is due, counted from the records (the playbook still leaves out documents-only phases and quick jobs).
    const spw = phaseSpawns(c, ph.key); const failedHelpers = spw.filter((x: any) => x.closed && x.closed.outcome === 'fail' && x.caste !== 'critic').length; const sentCritic = spw.some((x: any) => x.caste === 'critic');
    const critic_due = !sentCritic && (ph.tasks.length >= 3 || failedHelpers > 0); const critic_reason = !critic_due ? '' : failedHelpers > 0 ? `${plural(failedHelpers, 'helper')} failed in this phase` : `the phase had ${ph.tasks.length} tasks`;
    return { critic_due, critic_reason, completed: { id: n, name: ph.name, status: 'done', label }, next: next ? { id: phaseNo(c, next), name: next.name, tasks: next.tasks.length } : null,
      lessons: [...lessons, ...fromPhase].map((l: any) => ({ id: l.id, line: lessonLine(l) })), open_blockers: blockers.map((f: any) => ({ id: f.id, title: f.title })), complete: !next, anyway: !!a.flags.anyway, card: next ? 'advance' : 'complete' };
  }
  return { ok: false, reason: `unknown phase verb: ${sub}` };
}

// ---- checks: the only source of "checked" -----------------------------------------
export function countTests(out: string): { ran: number; passed: number; failed: number } | null {
  const g = (re: RegExp): number | null => { const m = re.exec(out); return m ? Number(m[1]) : null; };
  const last = (re: RegExp): RegExpExecArray | null => { let m: RegExpExecArray | null = null; let x; const r = new RegExp(re.source, 'gm'); while ((x = r.exec(out))) m = x; return m; };
  let m = last(/^(?:#|ℹ) tests (\d+)/); // node --test
  if (m) { const ran = Number(m[1]); const failed = Number(last(/^(?:#|ℹ) fail (\d+)/)?.[1] ?? 0); return { ran, passed: Number(last(/^(?:#|ℹ) pass (\d+)/)?.[1] ?? ran - failed), failed }; }
  m = last(/^\s*Tests:?\s+(.*)$/); // jest and vitest
  if (m && /\d/.test(m[1])) { const passed = Number(/(\d+) passed/.exec(m[1])?.[1] ?? 0); const failed = Number(/(\d+) failed/.exec(m[1])?.[1] ?? 0); const total = Number(/(\d+) total/.exec(m[1])?.[1] ?? /\((\d+)\)/.exec(m[1])?.[1] ?? passed + failed); return { ran: total, passed, failed }; }
  m = last(/^=+ (.*?) in [\d.]+s.*=+$/); // pytest
  if (m) { if (/no tests ran/.test(m[1])) return { ran: 0, passed: 0, failed: 0 }; const passed = Number(/(\d+) passed/.exec(m[1])?.[1] ?? 0); const failed = Number(/(\d+) failed/.exec(m[1])?.[1] ?? 0) + Number(/(\d+) error/.exec(m[1])?.[1] ?? 0); return { ran: passed + failed, passed, failed }; }
  if (/^=+ no tests ran/m.test(out)) return { ran: 0, passed: 0, failed: 0 };
  const cargo = [...out.matchAll(/^test result: \w+\. (\d+) passed; (\d+) failed/gm)]; if (cargo.length) { const passed = cargo.reduce((s, x) => s + Number(x[1]), 0); const failed = cargo.reduce((s, x) => s + Number(x[2]), 0); return { ran: passed + failed, passed, failed }; }
  const goPass = (out.match(/^\s*--- PASS:/gm) || []).length; const goFail = (out.match(/^\s*--- FAIL:/gm) || []).length; if (goPass + goFail) return { ran: goPass + goFail, passed: goPass, failed: goFail };
  if (/^(ok|\?)\s+\S+.*\[no test files\]/m.test(out) && !/^ok\s+\S+\s+[\d.]+s/m.test(out)) return { ran: 0, passed: 0, failed: 0 };
  const passing = g(/^\s*(\d+) passing/m); if (passing !== null) { const failed = g(/^\s*(\d+) failing/m) ?? 0; return { ran: passing + failed, passed: passing, failed }; }
  const tap = g(/^1\.\.(\d+)\s*$/m); if (tap !== null) { const failed = (out.match(/^not ok /gm) || []).length; return { ran: tap, passed: tap - failed, failed }; }
  return null;
}
// One real run of one command, stored as evidence. Nothing can be passed in as a result.
// A check that could not even start because the project's tools are not installed. Decided only from what the run printed.
export const toolsMissing = (ev: { exit_code: number | null; passed: boolean; last_lines?: string[] }): boolean => !ev.passed && (ev.exit_code === 127 || (ev.last_lines || []).some((l) => /(command not found|is not recognized as an internal or external command|No such file or directory.*node_modules)/i.test(l)));
function runOne(c: Colony, a: Args, listed: string, runIn: string, labelIn: string, run: { id: string; kind: 'all' | 'only' | 'free'; of: number }, files: string[] = []): any {
  c.lock(); ensure(c); c.unlock();
  const started = Date.now(); const timeout = (num(a.flags.timeout, 1800)!) * 1000;
  // The command is the list's own text. File names never become shell text: each is handed to the command as its own
  // argument ("$@"), so nothing in a name can be read as a command.
  const command = narrowed(listed, files); const opts = { cwd: runIn, timeout, maxBuffer: 256 * 1024 * 1024, env: { ...process.env, COLONY_CHECK: '1' } };
  const r = files.length && process.platform !== 'win32' ? spawnSync('/bin/sh', ['-c', `${narrowed(listed, ['"$@"'])}`, 'sh', ...files], opts) : spawnSync(command, { ...opts, shell: true });
  const duration_ms = Date.now() - started; const output = String(r.stdout || '') + String(r.stderr || '');
  const timed_out = (r.error as any)?.code === 'ETIMEDOUT'; const exit_code = typeof r.status === 'number' ? r.status : timed_out ? 124 : 1;
  const t = tree(c.root);
  c.lock();
  const ph = a.flags.job && !a.flags.phase ? null : phaseAt(c, num(a.flags.phase)); let ids: string[] = []; try { ids = fs.readdirSync(c.p('evidence')).filter((f) => f.endsWith('.json')); } catch { /* first */ }
  const id = nextId(ids.map((f) => ({ id: f.replace('.json', '') })), 'c');
  const label = labelIn || str(a.flags.label, /\b(test|spec|pytest|jest|vitest)\b/i.test(command) ? 'tests' : /\b(tsc|typecheck|type-check|types)\b/i.test(command) ? 'types' : /\blint|eslint|vet\b/i.test(command) ? 'lint' : /\bbuild\b/i.test(command) ? 'build' : 'check');
  const lines = output.replace(/\x1b\[[0-9;]*m/g, '').split('\n').map((l) => l.trimEnd()).filter(Boolean);
  const ev = { id, at: now(), phase_key: ph?.key || null, phase: ph ? phaseNo(c, ph) : null, label, command, run, exit_code, passed: exit_code === 0, timed_out, duration_ms, job: str(a.flags.job) || undefined, output_hash: sha(output),
    output_bytes: output.length, last_lines: lines.slice(-12).map((l) => cut(l, 200)), tests: countTests(output.replace(/\x1b\[[0-9;]*m/g, '')), tree: t.fingerprint, extra: extra(a.flags, ['phase', 'label', 'timeout', 'strict', 'job', 'all', 'only']) };
  writeJson(c.p('evidence', `${id}.json`), ev); fs.writeFileSync(c.p('evidence', `${id}.log`), output.slice(-200000));
  c.touched.push(`evidence/${id}.json`);
  c.commit('check run', `Check "${label}" exited ${exit_code}${ev.tests ? `, ${ev.tests.ran} tests ran` : ''}${ph ? ` (Phase ${ev.phase})` : ''}`);
  c.unlock();
  return { ...ev, status: ph ? measure(c, ph, t).status : null };
}
const folderIn = (c: Colony, rel: string): string | null => { const want = realPath(path.resolve(c.root, rel || '.')); return insideOf(want, realPath(c.root)) && exists(want) && fs.statSync(want).isDirectory() ? want : null; };
export function check(c: Colony, a: Args): any {
  const sub = a.pos[0] || 'list';
  if (sub === 'plan') {
    const p = checkPlan(c.root);
    const text = p.commands.length ? [`This project's checks (${p.commands.length}), in the order they run:`, ...planLines(p.commands).map((l) => '  ' + l), 'Run them in one call with: colony check run --all (Claude Code asks before it runs).'].join('\n')
      : NO_CHECKS;
    // What to say before a run, so the sentence and Claude Code's own box show the same text. Null when his own Claude
    // settings already let check runs through (then no box appears and nothing needs saying). Read-only.
    const quiet = !!blanketAllow(c.root); const n = num(a.flags.phase); const ph = n ? ` --phase ${n}` : ''; const tests = p.commands.find((x) => x.label === 'tests');
    const before_run = quiet || !p.commands.length ? null : `Claude will ask before this runs. The box will show: colony check run --all${ph} — that one command runs ${p.commands.map((x) => `"${x.command}"`).join(', ')}. ${FIRST_TIME}`;
    const before_builders = quiet || !tests ? null : `Claude will ask when a builder runs its own tests. The box will show: colony check run --only tests --files <that builder's test file>${ph} — ${isMake(tests.command) ? `a Makefile check cannot be narrowed to files, so it runs the whole "${tests.command}".` : `it runs "${tests.command}" on that file only.`} ${FIRST_TIME}`;
    return { commands: p.commands, source: p.source, run_with: 'colony check run --all', asks: !quiet, before_run, before_builders, text };
  }
  if (sub !== 'run' && sub !== 'list') return { ok: false, reason: `unknown check verb: ${sub}. There is plan, run and list; the check list itself is read from the project's own files and is not changed through colony.` };
  if (sub !== 'run') { const ph = a.flags.phase ? phaseAt(c, num(a.flags.phase)) : null; return { checks: evidenceFor(c, ph).map((e) => ({ ...e, output: undefined })) }; }
  {
    // Only the project's own list can be run: there is no form that takes a command of its own, and no verb that changes the list.
    if (a.rest.length || a.flags.cwd || a.flags.label || !(a.flags.all || a.flags.only)) return { ok: false, ran: 0, reason: 'colony check run only runs the commands on this project\'s own check list (the ones its own files declare): --all, or --only <label> [--files <paths>] (see: colony check plan). It takes no command of its own.' };
    const p = checkPlan(c.root); const only = str(a.flags.only); const files = csv(a.flags.files);
    if (!p.commands.length) return { ok: false, ran: 0, reason: NO_CHECKS };
    // Each file must be an existing regular file inside the project (never a link, never outside).
    const inProject = (x: CheckCmd, f: string): boolean => { const base = folderIn(c, x.cwd); const abs = base ? safeUnder(c.root, path.relative(c.root, path.resolve(base, f))) : null; try { return !!abs && fs.lstatSync(abs).isFile(); } catch { return false; } };
    if (files.length && (!only || !filesOk(files) || !p.commands.filter((x) => x.label === only).every((x) => files.every((f) => inProject(x, f))))) return { ok: false, reason: '--files goes with --only <label> and takes plain file paths inside the project, separated by commas' };
    const todo = only ? p.commands.filter((x) => x.label === only) : p.commands;
    if (!todo.length) return { ok: false, reason: `no check called "${only}" is on the list (it has: ${p.commands.map((x) => x.label).join(', ')})` };
    const results: any[] = []; const run = { id: `r${Date.now().toString(36)}${process.pid.toString(36)}`, kind: (only ? 'only' : 'all') as 'only' | 'all', of: todo.length };
    for (const x of todo) {
      const runIn = folderIn(c, x.cwd); if (!runIn) { results.push({ label: x.label, command: x.command, cwd: x.cwd, passed: false, exit_code: null, reason: `${x.cwd} is not a folder inside this project, so this was not run` }); continue; }
      const cannot = files.length > 0 && isMake(x.command); const ev = runOne(c, a, x.command, runIn, x.label, run, cannot ? [] : files);
      results.push({ id: ev.id, label: ev.label, cwd: x.cwd, command: ev.command, exit_code: ev.exit_code, passed: ev.passed, timed_out: ev.timed_out, duration_ms: ev.duration_ms, tests: ev.tests, last_lines: ev.passed ? undefined : ev.last_lines, ...(cannot ? { narrowing_note: 'a Makefile check cannot be narrowed to files; ran the whole check' } : {}), ...(toolsMissing(ev) ? { tools_missing: true, note: 'The project\'s own tools do not seem to be installed in this folder (the command was not found), so this could not be checked. Say so in one sentence, offer to install them in one line, and carry on; do not look into installing anything yourself.' } : {}), status: ev.status });
    }
    // A phase that was moved on before its checks were good ("checked on older code", "check failed"…) is not stuck with that label:
    // when the whole list has now passed for it on the code as it stands, the program's own measurement says "checked", and the label follows.
    const relabelled: number[] = [];
    if (!only && results.length && results.every((r) => r.passed)) { const t = tree(c.root); const plan = c.get('plan');
      phases(c).forEach((ph: any, i: number) => { if (!ph.advanced || ph.skipped || ph.advanced.label === 'checked') return; if (measure(c, ph, t).status !== 'checked') return; ph.advanced.was = ph.advanced.label; ph.advanced.label = 'checked'; ph.advanced.rechecked_at = now(); relabelled.push(i + 1); });
      if (relabelled.length) { void plan; c.set('plan'); c.commit('phase recheck', `Phase ${relabelled.join(', ')} re-checked on the code as it stands: now "checked"`); } }
    return { ran: results.length, relabelled, all_passed: results.every((r) => r.passed), scope: only ? 'one line of the list (a builder\'s own run: never "checked")' : 'the whole list', results, status: results[results.length - 1]?.status ?? null };
  }
}

// ---- lane R additions ------------------------------------------------------
// Dream journals nobody has read yet. A journal stops waiting once a decision in area "dreams" names its file
// (the interpreter records one). Returns null when nothing waits.
export function dreamsWaiting(c: Colony): { journals: number; dreams: number; latest: string; file: string; line: string } | null {
  let files: string[] = []; try { files = fs.readdirSync(c.p('dreams')).filter((f) => f.endsWith('.md')).sort(); } catch { return null; }
  const read = (c.get('project').decisions || []).filter((d: any) => d.area === 'dreams').map((d: any) => String(d.text || ''));
  const waiting = files.filter((f) => !read.some((t: string) => t.includes(f) || t.includes(f.replace(/\.md$/, ''))));
  if (!waiting.length) return null;
  let dreams = 0; let latest = '';
  for (const f of waiting) { const titles = [...readFile(c.p('dreams', f)).matchAll(/^## Dream \d+: *(.+)$/gm)].map((m) => m[1].trim()); dreams += titles.length; if (f === waiting[waiting.length - 1]) latest = titles[0] || ''; }
  const file = waiting[waiting.length - 1];
  const line = `💭 ${plural(dreams || waiting.length, 'dream')} waiting${waiting.length > 1 ? ` in ${waiting.length} journals` : ''}${latest ? ` — latest: "${cut(latest, 44)}"` : ''} — /aether-interpret`;
  return { journals: waiting.length, dreams, latest, file, line };
}
// The too-big-code nudge, measured from the files a build changed: a code file over 300 lines, or more than
// 10 new files landing in one folder. It is a nudge only: nothing is held up. (A function over 50 lines is for a helper's eye.)
const CODE_FILE = /\.(tsx?|jsx?|mjs|cjs|py|go|rs|rb|java|kt|swift|c|cc|cpp|h|hpp|cs|php|sh|css|scss|vue|svelte)$/i;
export function tidyNudge(root: string, before: Tree | null, after: Tree, changed: string[]): { big_files: { file: string; lines: number }[]; crowded: { folder: string; new_files: number }[]; line: string } | null {
  if (!before || !changed.length) return null;
  const top = (after.git ? git(root, ['rev-parse', '--show-toplevel']) || root : root).trim();
  const big: { file: string; lines: number }[] = [];
  for (const f of changed) { if (!CODE_FILE.test(f)) continue; try { const full = path.join(top, f); const st = fs.statSync(full); if (!st.isFile() || st.size > 2_000_000) continue; const text = fs.readFileSync(full, 'utf8'); const lines = text.split('\n').length - (text.endsWith('\n') ? 1 : 0); if (lines > 300) big.push({ file: f, lines }); } catch { /* gone */ } }
  const added = before.git && after.git ? (isHash(before.fingerprint) && isHash(after.fingerprint) ? (git(root, ['diff', '--name-only', '--diff-filter=A', '--end-of-options', before.fingerprint, after.fingerprint, '--']) || '').split('\n').filter(Boolean) : []) : changed.filter((f) => !(f in before.files));
  const per: Record<string, number> = {}; for (const f of added) if (changed.includes(f)) per[path.dirname(f)] = (per[path.dirname(f)] || 0) + 1;
  const crowded = Object.entries(per).filter(([, n]) => n > 10).map(([folder, new_files]) => ({ folder, new_files }));
  if (!big.length && !crowded.length) return null;
  big.sort((a, b) => b.lines - a.lines);
  const what = big.length ? `${big[0].file} is now ${big[0].lines} lines${big.length > 1 ? ` (and ${big.length - 1} more over 300)` : ''}` : `${crowded[0].new_files} new files landed in ${crowded[0].folder}/`;
  const job = big.length ? `tidy up ${big[0].file} without changing what it does` : `tidy up the folder ${crowded[0].folder}`;
  return { big_files: big.slice(0, 10), crowded, line: `🧹 Getting big: ${what} — /aether-go "${job}" would split it up safely.` };
}

// Which opening banner a typed command earns, or null when that form of the command opens with something else
// (a status look, a usage line, a list). Kept beside the instruction files' own banner titles: test/research-helpers.test.mjs
// checks every title here is one a command file or playbook really draws.
export const OPENERS: Record<string, [string, string]> = {
  council: ['📜🐜🏛️🐜📜', 'ANT COUNCIL'], oracle: ['🔮🐜🧠🐜🔮', 'ORACLE ANT — RESEARCH WIZARD'], dream: ['💭🐜🌙🐜💭', 'THE DREAMER AWAKENS'],
  chaos: ['🎲🐜🔍🐜🎲', 'RESILIENCE TESTER ACTIVE'], archaeology: ['🏺🐜🔍🐜🏺', 'THE ARCHAEOLOGIST AWAKENS'], organize: ['🧹🐜🏛️🐜🧹', 'CODEBASE HYGIENE'],
  interpret: ['🔍🐜💭🐜🔍', 'DREAM INTERPRETER'], swarm: ['🔥🐜🗡️🐜🔥', 'SWARM DEPLOYED'],
};
export function opener(cmd: string, rest: string): [string, string] | null {
  const word = rest.replace(/--\S+/g, '').trim().toLowerCase();
  if (cmd === 'council' && word === 'history') return null;
  if (cmd === 'oracle' && ['status', 'stop', 'resume', 'promote'].includes(word)) return null;
  if (cmd === 'swarm' && !word) return null;          // the no-argument swarm is the live view
  if (cmd === 'archaeology' && !word) return null;    // no target: a usage line
  if (cmd === 'chaos' && (!word || word === 'on' || word === 'off')) return null;          // roaming: the command decides whether there is anything to roam
  return OPENERS[cmd] || null;
}
