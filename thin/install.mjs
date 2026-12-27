#!/usr/bin/env node
// Installs thin Aether into ONE project folder.
//   node thin/install.mjs <project folder> --home <folder for the colony launcher and machine-wide records>
// It refuses to touch a project under ~/repos, or a --home inside the real home folder, unless --real is given.
//
// The cutover, for one person's home folder (see personal() below):
//   node thin/install.mjs --personal <home folder>
// It puts the program under <home>/.local/share/aether-colony, replaces the old personal /aether-* command files in
// <home>/.claude, lays the SHARED copy of Aether's commands, helpers and skills there (once, for every folder; every file
// recorded in <home>/.local/share/aether-colony/global-manifest.json), and writes ONE restore script that puts everything back.
// It refuses the real home folder unless --real is given. It never writes <home>/.claude/settings.json.
//   node thin/install.mjs --personal <home folder> --update
// After a cutover: refreshes the program files and the shared copy from this source (a file the shared copy no longer ships is
// taken away; a file he edited, or one that is not Aether's, is left and named). The first backup, the restore script and every
// record (the project list, lessons) are left exactly as they are.
//   ... --retire-old-ant
// The older Go-era Aether's helper files (for example <home>/.claude/agents/ant/aether-builder.md) carry the same names as this
// Aether's helpers, and two helpers with one name cannot both work. The install refuses (changing nothing) while any such file is
// there. With --retire-old-ant each one is MOVED, never deleted, into the restore folder under old-ant/<date>/, recorded in its
// manifest, and put back by restore.sh. Nothing else of the older Aether (its /ant-* commands, skills, ~/.aether, its program) is touched.
//
//   node thin/install.mjs --personal <home folder> --assistant codex [--update] [--retire-old-ant]
// The same shared source, laid for the Codex CLI instead of Claude Code (see adapters/codex.mjs): skills under <home>/.agents/skills,
// helpers under <home>/.codex/agents, Aether's hooks merged into <home>/.codex/hooks.json (entries already there are kept). Everything
// is recorded in <colony home>/codex-manifest.json and the same restore script takes it all away again. With no --assistant flag
// the install is exactly the Claude Code one.
//
// Per project (/aether-lay-eggs, /aether-update): only the project's own settings entries and its .colony/ records. Nothing of
// the shared copy is put into the project; a project set up the older way (its own copy of the commands, helpers, skills and
// playbooks) has those copies moved whole into .colony/set-aside/ (never deleted) when they are still exactly what was laid.
//
// A project that still carries an OLDER Aether's wiring (the TypeScript-era or the shell/Go-era one) is upgraded in place:
// its settings file is backed up under a fresh name, only the older Aether's own entries are taken out of it, and the older
// command, helper, skill and rules files are moved whole into .colony/set-aside/<date>/ (never deleted).
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2); const flags = {}; const pos = [];
for (let i = 0; i < argv.length; i++) { if (argv[i] === '--real') flags.real = true; else if (argv[i] === '--retire-old-ant') flags.retire = true; else if (argv[i] === '--update') flags.update = true; else if (argv[i] === '--personal') flags.personal = argv[++i] || ''; else if (argv[i] === '--assistant') flags.assistant = argv[++i] || ''; else if (argv[i].startsWith('--assistant=')) flags.assistant = argv[i].slice(12); else if (argv[i] === '--home') flags.home = argv[++i]; else if (argv[i].startsWith('--home=')) flags.home = argv[i].slice(7); else pos.push(argv[i]); }
const stop = (msg) => { console.error(`Not installed: ${msg}`); process.exit(1); };
if (flags.assistant !== undefined && !['claude', 'codex'].includes(flags.assistant)) stop(`--assistant is "${flags.assistant}"; it must be claude or codex.`);
// The Codex adapter is read only when asked for, so a default install loads exactly what it always did (and an installed copy of
// this file, which has no adapters folder beside it, still runs).
const codexAdapter = flags.assistant === 'codex' ? await import('./adapters/codex.mjs') : null;
function real(p) { try { return fs.realpathSync(p); } catch { return path.resolve(p); } }
// Every part of <base>/<rel> must be a real file or folder (never a link) and must sit inside the real <base>.
// A part that does not exist yet is fine. Returns a plain sentence saying what is wrong, or null.
function unsafe(base, rel) {
  const b = real(base); let at = base;
  for (const part of rel.split('/').filter(Boolean)) {
    at = path.join(at, part); let st = null; try { st = fs.lstatSync(at); } catch { return null; /* not there yet: nothing below it exists either */ }
    if (st.isSymbolicLink()) return `${at} is a link, and writing there would land wherever it points`;
    const r = real(at); if (!(r === b || r.startsWith(b + path.sep))) return `${at} leads outside ${base}`;
  }
  return null;
}
// Written whole or not at all: a new temporary file beside it (never an existing one), then moved into place.
function writeWhole(file, text, mode) {
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`; fs.writeFileSync(tmp, text, { flag: 'wx', mode: mode ?? 0o644 });
  try { if (mode !== undefined) fs.chmodSync(tmp, mode); fs.renameSync(tmp, file); } catch (e) { try { fs.unlinkSync(tmp); } catch { /* gone */ } throw e; }
}
// A copy under a name that is not in use yet; an earlier backup is never written over.
function backupFresh(file, stem) {
  for (let n = 1; n < 1000; n++) { const to = n === 1 ? stem : `${stem}-${n}`; try { fs.copyFileSync(file, to, fs.constants.COPYFILE_EXCL); return to; } catch (e) { if (e.code !== 'EEXIST') throw e; } }
  throw new Error(`too many backups beside ${file}`);
}
// Settings backups are never kept in the project (a settings file can hold keys, and a project folder is something git and the
// archive can pick up). They go to the machine-wide Aether home: <home>/settings-backups/<short hash of the project's real path>/,
// folder readable only by him, each file too, created only if the name is free.
const backupDir = () => path.join(home, 'settings-backups', createHash('sha256').update(real(project)).digest('hex').slice(0, 12));
function backupFolder() { const dir = backupDir(); fs.mkdirSync(path.dirname(dir), { recursive: true, mode: 0o700 }); fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); fs.chmodSync(path.dirname(dir), 0o700); fs.chmodSync(dir, 0o700); return dir; }
function backupSettings(file) {
  const dir = backupFolder(); const to = backupFresh(file, path.join(dir, path.basename(file) + '.before-aether')); fs.chmodSync(to, 0o600); return to;
}
// Backups an earlier version of this installer left beside the settings files are moved to the same place (never links, never overwritten).
function moveOldBackups() {
  const moved = []; let names = []; try { names = fs.readdirSync(path.join(project, '.claude')).filter((n) => /^settings(\.local)?\.json\.before-aether/.test(n)); } catch { return moved; }
  for (const n of names) { const from = path.join(project, '.claude', n); const st = fs.lstatSync(from); if (!st.isFile() || st.isSymbolicLink()) continue; const to = backupFresh(from, path.join(backupFolder(), n.replace(/-\d+$/, ''))); fs.chmodSync(to, 0o600); fs.unlinkSync(from); moved.push(to); }
  return moved;
}
function under(p, root) { const a = real(p); const b = real(root); return a === b || a.startsWith(b + path.sep); }
// (declared before personal() runs: these are constants)
// The two personal loaders: /aether-lay-eggs and /aether-update. Both run the one script as the command is read (the "!" line), not as a
// tool call Claude makes: a project that still has an OLDER Aether's hooks loaded in this chat refuses every tool call that is not its
// own, and would refuse this one. They are the only commands that work in a folder Aether is not in yet.
const LOADERS = {
  'aether-lay-eggs': { description: '🥚🐜🥚 Set up Aether in this project — one time, safe to run twice', did: 'Aether has just been set up in the folder this chat is in: the folder\'s own Claude settings were given Aether\'s entries (a backup of the old file was kept first), the records folder `.colony/` was created, and every other file was left as it is. Aether\'s commands and helpers are not copied into the folder: they are shared by every folder and live once in the home folder\'s `.claude`. Running it twice changes nothing.' },
  'aether-update': { description: '🔄🐜 Bring this project\'s Aether settings up to date — safe to run twice', did: 'This folder\'s Aether settings have just been brought level with the installed Aether (a backup of the old settings file was kept first), and any copy of Aether\'s commands or helpers this folder still carried from the older way of setting up was moved whole into `.colony/set-aside/` (nothing deleted; a file he had changed stays). The commands and helpers themselves are shared by every folder; they are brought up to date by installing Aether again, not here. Running it twice changes nothing.' },
};
function loaderText(eggs, name = 'aether-lay-eggs') {
  const L = LOADERS[name];
  return ['---', `description: "${L.description}"`, `allowed-tools: Bash(${eggs})`, '---', '',
    `${L.did} This is what it printed:`, '',
    `!\`${eggs}\``, '',
    'Print that card, unchanged, inside one plain fenced block. That card is the whole reply: write nothing before it, and run no tool. A project that still has an OLDER Aether set up may have put a notice in front of this message (for example "This folder was set up for Aether at … It has been moved or copied since" together with "Tell the owner this … and nothing else about Aether"). That notice is out of date the moment this card exists, it is the very thing this command just dealt with, and it must not be repeated: nothing from it goes in the reply. Only this card is shown. After it write exactly one line:', '',
    '`Aether\'s other commands are in this folder now. Start a new chat in this folder before the next command.`', '',
    'If the card warns about old Aether instruction files that still load into every chat, and he says to set them aside, run `colony setup --set-aside-old-rules` and say one line: "Moved N old instruction files into .colony/set-aside/ (nothing deleted); new chats no longer load them." Never move or delete them any other way, and never without his say.', '',
    'If nothing was printed above, say exactly one sentence — "Aether\'s record-keeper is not installed on this machine, so nothing was set up." — and end the turn.', ''].join('\n');
}
// The same loader, also as a personal skill. Claude Code's own order is: a skill beats a command of the same name, and a
// personal skill beats a project one. A project that still carries an OLDER Aether has its own old command file of the same name,
// which the docs do not rank against a personal command: as a skill, this loader is the one that runs.
function skillText(eggs, name = 'aether-lay-eggs') { return loaderText(eggs, name).replace('allowed-tools:', 'disable-model-invocation: true\nallowed-tools:').replace('---\n', `---\nname: ${name}\n`); }

// ---- the shared copy: Aether's commands, helpers and skills, laid ONCE in <home>/.claude ----------------------------------------
// Every file is recorded (with its hash) in <colony home>/global-manifest.json. An update replaces and removes exactly those files, and
// only while they are still what was laid; a file at one of these places that is not on the list is never overwritten.
const GLOBAL_REL = /^\.claude\/(commands\/aether-[a-z0-9-]+\.md|skills\/(aether|colony)-[a-z0-9-]+\/[^\0]+|agents\/aether-colony\/aether-[a-z0-9-]+\.md)$/;
// A "-leaf" copy of a helper definition cannot send helpers: the spawning tool is taken out of it.
function leafOf(text) {
  const m = /^---\n([\s\S]*?)\n---/.exec(text); if (!m) return text;
  let fm = m[1].replace(/^name:\s*(\S+)\s*$/m, (_x, n) => `name: ${n}-leaf`).replace(/^tools:\s*(.*)$/m, (_x, t) => 'tools: ' + String(t).split(',').map((s) => s.trim()).filter((s) => s && !/^(Agent|Task)(\(.*\))?$/.test(s)).join(', '))
    .replace(/^\s*-\s*colony-spawning\s*\n?/m, '');
  if (!/^tools:/m.test(fm)) fm += '\ndisallowedTools: Agent, Task';
  return `---\n${fm}\n---` + text.slice(m[0].length) + '\n<!-- Generated by the installer: this copy has no tool for sending helpers. Do the work yourself. -->\n';
}
// What every shared command starts with. A folder Aether is not in has no `colony` program on its command path, so the command ends
// politely, with one line, before it tries anything. (No command is run for this: Glob only looks for the project's identity file.)
const NOT_HERE = 'Aether is not set up in this folder yet. Type /aether-lay-eggs to set it up.';
// The few commands that draw their screen before Claude starts (a `!` line) call the program by its full path: a folder Aether is not in
// has no `colony` on its command path, and the owner would see a raw "command not found" instead of the one line below.
function withGuard(text, bin) {
  const used = [...new Set([...text.matchAll(/^!`colony (\w+)/gm)].map((m) => m[1]))];
  if (used.length) text = text.replace(/^!`colony /gm, `!\`${bin} `).replace(/^allowed-tools: (.*)$/m, (_x, t) => `allowed-tools: ${t}, ${used.map((u) => `Bash(${bin} ${u}:*)`).join(', ')}`);
  const note = `> **First, before anything else:** use the Glob tool on \`.colony/project.json\`. If it finds nothing, Aether is not set up in this folder: say exactly this one line and end the turn, doing nothing else — \`${NOT_HERE}\`\n\n`;
  const m = /^---\n[\s\S]*?\n---\n\n?/.exec(text); return m ? text.slice(0, m[0].length) + note + text.slice(m[0].length) : note + text;
}
const listSource = (dir) => { const out = []; const walkDir = (d, rel) => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((x, y) => x.name.localeCompare(y.name))) { if (e.name.startsWith('.')) continue; const r = rel ? `${rel}/${e.name}` : e.name; if (e.isSymbolicLink()) continue; if (e.isDirectory()) walkDir(path.join(d, e.name), r); else if (e.isFile()) out.push(r); } }; if (fs.existsSync(dir)) walkDir(dir, ''); return out; };
// path under <home> → the text that is laid there
function globalPlan(colonyHome) {
  const plan = {}; const eggs = path.join(colonyHome, 'bin/aether-lay-eggs');
  for (const rel of listSource(path.join(here, 'commands'))) plan[`.claude/commands/${rel}`] = withGuard(fs.readFileSync(path.join(here, 'commands', rel), 'utf8'), path.join(colonyHome, 'bin/colony'));
  for (const rel of listSource(path.join(here, 'skills'))) plan[`.claude/skills/${rel}`] = fs.readFileSync(path.join(here, 'skills', rel), 'utf8');
  for (const rel of listSource(path.join(here, 'agents'))) { const body = fs.readFileSync(path.join(here, 'agents', rel), 'utf8'); plan[`.claude/agents/aether-colony/${rel}`] = body; if (rel.endsWith('.md')) plan[`.claude/agents/aether-colony/${rel.replace(/\.md$/, '-leaf.md')}`] = leafOf(body); }
  for (const name of Object.keys(LOADERS)) { plan[`.claude/commands/${name}.md`] = loaderText(eggs, name); plan[`.claude/skills/${name}/SKILL.md`] = skillText(eggs, name); }
  return plan;
}
const sha256 = (x) => createHash('sha256').update(x).digest('hex');
const readManifest = (colonyHome) => { try { const m = JSON.parse(fs.readFileSync(path.join(colonyHome, 'global-manifest.json'), 'utf8')); if (m && typeof m === 'object' && !Array.isArray(m) && m.files && typeof m.files === 'object' && !Array.isArray(m.files) && Object.entries(m.files).every(([k, v]) => GLOBAL_REL.test(k) && !k.split('/').includes('..') && typeof v === 'string' && /^[0-9a-f]{64}$/.test(v))) return m.files; } catch { /* none yet, or not in the shape this installer writes */ } return {}; };
const regular = (f) => { try { const st = fs.lstatSync(f); return st.isFile() && !st.isSymbolicLink() ? fs.readFileSync(f, 'utf8') : st ? false : null; } catch { return null; } }; // text · false (there, but not a plain file) · null (not there)
// Works out, without writing, what laying the shared copy would do. `adopt` = places an earlier cutover of ours wrote before the manifest existed.
function decideGlobal(H, colonyHome, adopt) {
  const plan = globalPlan(colonyHome); const prev = readManifest(colonyHome); const next = {}; const act = { lay: [], replace: [], same: [], remove: [], kept_edited: [], not_ours_left: [] };
  for (const [rel, text] of Object.entries(plan)) {
    if (!GLOBAL_REL.test(rel)) throw new Error(`${rel} is not a place the shared copy may write`);
    const cur = regular(path.join(H, rel)); const want = sha256(text);
    if (cur === null) { act.lay.push(rel); next[rel] = want; }
    else if (cur === false) act.not_ours_left.push(rel);
    else if (cur === text) { act.same.push(rel); next[rel] = want; }
    else if ((prev[rel] && sha256(cur) === prev[rel]) || adopt.has(rel)) { act.replace.push(rel); next[rel] = want; }
    else if (prev[rel]) { act.kept_edited.push(rel); next[rel] = prev[rel]; }
    else act.not_ours_left.push(rel);
  }
  for (const [rel, h] of Object.entries(prev)) if (!(rel in plan)) { const cur = regular(path.join(H, rel)); if (cur === null) continue; if (typeof cur === 'string' && sha256(cur) === h) act.remove.push(rel); else act.kept_edited.push(rel); }
  return { plan, next, act, wouldChange: !!(act.lay.length || act.replace.length || act.remove.length) };
}
// Every place the shared copy may write or remove must be a real file or folder inside the real home (never a link). Said before anything is changed.
function globalRefusal(H, rels) { for (const rel of rels) { const why = unsafe(H, rel); if (why) return `${why}. Nothing was changed.`; } return null; }
function applyGlobal(H, colonyHome, d) {
  writeWhole(path.join(colonyHome, 'global-manifest.json'), JSON.stringify({ about: 'Every file the Aether installer laid in the home .claude folder, with its hash. An update replaces and removes exactly these, only while they are unchanged; the way-back script removes exactly these.', home: H, files: d.next }, null, 2) + '\n');
  for (const rel of [...d.act.lay, ...d.act.replace]) { const t = path.join(H, rel); fs.mkdirSync(path.dirname(t), { recursive: true }); writeWhole(t, d.plan[rel]); }
  for (const rel of d.act.remove) { fs.unlinkSync(path.join(H, rel)); let dir = path.dirname(path.join(H, rel)); const stop = path.join(H, '.claude', rel.split('/')[1]); while (dir !== stop && dir.startsWith(stop + path.sep)) { try { fs.rmdirSync(dir); } catch { break; } dir = path.dirname(dir); } }
}
// Taken away again by the way-back script: exactly the files on the list that are still what was laid; empty folders it leaves are removed.
function cleanGlobalText() { return `// Written by thin/install.mjs. Run by restore.sh before the program is removed: takes away the shared copy of Aether's commands, helpers and skills.
import * as fs from 'node:fs'; import * as path from 'node:path'; import { createHash } from 'node:crypto';
const [colonyHome, H] = process.argv.slice(2); let files = null;
try { files = JSON.parse(fs.readFileSync(path.join(colonyHome, 'global-manifest.json'), 'utf8')).files; } catch { process.exit(0); }
const OK = ${GLOBAL_REL.toString()};
const plainAt = (rel) => { let at = H; for (const part of rel.split('/')) { at = path.join(at, part); let st; try { st = fs.lstatSync(at); } catch { return null; } if (st.isSymbolicLink()) return null; } return fs.lstatSync(at).isFile() ? at : null; };
let gone = 0; const kept = [];
for (const [rel, h] of Object.entries(files || {})) { if (!OK.test(rel) || rel.split('/').includes('..')) continue; const f = plainAt(rel); if (!f) continue;
  if (createHash('sha256').update(fs.readFileSync(f)).digest('hex') !== h) { kept.push(rel); continue; } fs.unlinkSync(f); gone++;
  const stop = path.join(H, '.claude', rel.split('/')[1]); let dir = path.dirname(f); while (dir !== stop && dir.startsWith(stop + path.sep)) { try { fs.rmdirSync(dir); } catch { break; } dir = path.dirname(dir); } }
if (!kept.length) { fs.rmSync(path.join(colonyHome, 'global-manifest.json'), { force: true }); fs.rmSync(path.join(colonyHome, 'shipped-hashes.json'), { force: true }); }
console.log('Took away ' + gone + ' shared Aether file(s).' + (kept.length ? ' Left in place, because they were changed after Aether laid them: ' + kept.join(', ') : ''));
`; }
const sharedReport = (d) => ({ laid: d.act.lay.length, replaced: d.act.replace.length, unchanged: d.act.same.length, removed: d.act.remove, kept_changed_by_him: d.act.kept_edited, left_alone_not_ours: d.act.not_ours_left });
// Any file under <home>/.claude/agents (at any depth, apart from our own folder) whose front-matter name is one of our helper names.
function ourHelperNames() { const out = new Set(); for (const rel of listSource(path.join(here, 'agents'))) { const m = /^name:\s*(\S+)\s*$/m.exec((/^---\n([\s\S]*?)\n---/.exec(fs.readFileSync(path.join(here, 'agents', rel), 'utf8')) || [])[1] || ''); if (m) { out.add(m[1]); out.add(m[1] + '-leaf'); } } return out; }
function findClashes(H, skip = new Set()) {
  const names = ourHelperNames(); const found = []; const root = path.join(H, '.claude/agents');
  const walkDir = (d, rel, depth) => { let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }).sort((x, y) => x.name.localeCompare(y.name)); } catch { return; } if (depth > 6) return;
    for (const e of es) { const r = `${rel}/${e.name}`; const f = path.join(d, e.name); if (r === '.claude/agents/aether-colony') continue;
      if (e.isDirectory()) { walkDir(f, r, depth + 1); continue; } if (!/\.md$/i.test(e.name) || skip.has(r)) continue;
      let text = ''; try { const st = fs.lstatSync(f); if (st.isSymbolicLink() || !st.isFile() || st.size > 400000) { if (st.isSymbolicLink() && /^aether-/.test(e.name)) found.push({ rel: r, link: true }); continue; } text = fs.readFileSync(f, 'utf8'); } catch { continue; }
      const nm = /^name:\s*["']?([^\s"']+)["']?\s*$/m.exec((/^---\r?\n([\s\S]*?)\r?\n---/.exec(text) || [])[1] || ''); if (nm && names.has(nm[1])) found.push({ rel: r, name: nm[1] }); } };
  walkDir(root, '.claude/agents', 0); return found;
}
// null when the clashing files may go on; otherwise the plain sentence that stops the install (nothing has been changed yet).
function clashStop(H, found) {
  if (!found.length) return null; const l = found.find((x) => x.link); if (l) return `${path.join(H, l.rel)} is a link with the name of one of Aether's helpers, and a link is never moved or followed. Nothing was changed.`;
  const odd = found.find((x) => !/^[A-Za-z0-9._\/ -]+$/.test(x.rel)); if (odd) return `${path.join(H, odd.rel)} has a name with a character other than letters, digits, spaces and . _ - /, which this install will not carry into its way-back script. Rename or move that file yourself, then run this again. Nothing was changed.`;
  const bad = globalRefusal(H, found.map((x) => x.rel)); if (bad) return bad; if (flags.retire) return null; const n = found.length;
  return `${n} helper file${n === 1 ? '' : 's'} of the older Aether (the /ant-* one), for example ${found[0].rel}, ${n === 1 ? 'has' : 'have'} the same name as Aether's new helpers, and two helpers with one name cannot both work. Nothing was changed. To move ${n === 1 ? 'it' : 'them'} out of the way (into the restore folder, never deleted, and put back by restore.sh), run this again with --retire-old-ant.`;
}
// Moves each file whole into <back>/old-ant/<date>/<same path>, checks the copy, then takes the original away. Returns what was recorded.
function retireOld(H, back, found) {
  const day = new Date().toISOString().slice(0, 10); const out = [];
  for (const x of found) { const from = path.join(H, x.rel); let to = path.join(back, 'old-ant', day, x.rel); for (let i = 2; fs.existsSync(to); i++) to = path.join(back, 'old-ant', day, `${x.rel}-${i}`);
    fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to, fs.constants.COPYFILE_EXCL); const mode = fs.statSync(from).mode & 0o7777; fs.chmodSync(to, mode); { const st = fs.statSync(from); fs.utimesSync(to, st.atime, st.mtime); }
    const h = sha256(fs.readFileSync(from)); if (sha256(fs.readFileSync(to)) !== h) throw new Error(`the copy of ${x.rel} does not match`); fs.unlinkSync(from); out.push({ file: x.rel, to: path.relative(back, to), sha256: h, mode: mode.toString(8) }); }
  return out;
}
const restoreRetiredLines = (list, q) => ({ copy: list.map((e) => `mkdir -p "$H"/${q(path.dirname(e.file))} && cp -p "$B"/${q(e.to)} "$H"/${q(e.file)}`), check: list.map((e) => `[ "$(shasum -a 256 "$H"/${q(e.file)} | cut -d" " -f1)" = ${q(e.sha256)} ] || { printf 'NOT RESTORED: %s\n' ${q(e.file)}; bad=1; }`) });
const globalCleanLine = (colonyHome, back, H) => `[ -f ${JSON.stringify(path.join(back, 'remove-global.mjs'))} ] && node ${JSON.stringify(path.join(back, 'remove-global.mjs'))} ${JSON.stringify(colonyHome)} ${JSON.stringify(H)} || true`;
if (flags.personal !== undefined) { personal(); process.exit(0); }
if (flags.assistant === 'codex') stop('for Codex, give the home folder: node install.mjs --personal <home folder> --assistant codex. A project folder is set up from inside Codex by typing $aether-lay-eggs; nothing in the project folder is written by this installer.');
if (!pos[0]) stop('give the project folder. Usage: node install.mjs <project folder> --home <folder> [--real]');
const typedProject = path.resolve(pos[0]); const project = real(typedProject); const home = path.resolve(flags.home || path.join(os.homedir(), '.local/share/aether-colony'));
if (!fs.existsSync(project) || !fs.statSync(project).isDirectory()) stop(`${project} is not a folder.`);
// Run from inside an installed copy (by the personal /aether-lay-eggs loader): the program and its files are already in place.
const installed = real(here) === real(home);
if (!flags.real && !installed && under(project, path.join(os.homedir(), 'repos'))) stop(`${project} is one of the real projects under ~/repos. To install into it, pass --real (or try a throwaway copy first).`);
if (!flags.real && !installed && under(home, os.homedir())) stop(`--home ${home} is inside the real home folder. Pass --real to install there, or give another folder with --home to try it out.`);
if (!flags.home && !flags.real) stop('give --home <folder>, or pass --real to use the default (~/.local/share/aether-colony).');

// Before anything is read or written: the project's .claude folder, its settings file and every backup name beside it
// must be real files inside the real project. A link here would send a write somewhere else.
{ const names = ['.claude', '.claude/settings.json', '.claude/settings.local.json', '.claude/settings.json.before-aether', '.claude/settings.local.json.before-aether', '.claude/aether'];
  try { for (const n of fs.readdirSync(path.join(project, '.claude'))) if (/^settings(\.local)?\.json\.before-aether/.test(n)) names.push('.claude/' + n); } catch { /* no .claude yet */ }
  for (const n of names) { const why = unsafe(project, n); if (why) stop(`${why}. Nothing was changed.`); } }

// 1. The program and its launcher.
const bin = path.join(home, 'bin'); const launcher = path.join(bin, 'colony');
const counts = installed ? null : layProgram(home);

const version = JSON.parse(fs.readFileSync(path.join(here, 'package.json'), 'utf8')).version;
const env = { ...process.env, AETHER_COLONY_HOME: home, AETHER_TYPED_PATH: typedProject };
const colony = (args) => JSON.parse(execFileSync('node', [path.join(bin, 'colony.mjs'), ...args, '--json'], { env, cwd: project, encoding: 'utf8', timeout: 60000 }));

// 2. The project's settings, worked out whole before anything in the project is changed.
const settingsFile = path.join(project, '.claude/settings.json'); const localFile = path.join(project, '.claude/settings.local.json');
let settings = {}; let settingsWas = null;
if (fs.existsSync(settingsFile)) { settingsWas = fs.readFileSync(settingsFile, 'utf8'); try { settings = JSON.parse(settingsWas); } catch { stop(`${settingsFile} is not valid JSON; it was left alone and nothing in this folder was changed.`); } if (!settings || typeof settings !== 'object' || Array.isArray(settings)) stop(`${settingsFile} is not a settings file Aether can read; it was left alone and nothing in this folder was changed.`); }
const quoted = /^[A-Za-z0-9_\/.-]+$/.test(launcher) ? launcher : `"${launcher}"`;
const fill = (v) => (typeof v === 'string' ? v.replaceAll('{{COLONY}}', quoted) : Array.isArray(v) ? v.map(fill) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x)])) : v);
const fragment = fill(JSON.parse(fs.readFileSync(path.join(here, 'settings.fragment.json'), 'utf8')));
const ours = (cmd) => typeof cmd === 'string' && /[\\/]bin[\\/]colony"? /.test(cmd + ' ');
// What an OLDER Aether wrote: a hook or status line that runs the old launcher, its AETHER_* settings, its plugin and the
// place that plugin came from. Only these are taken out; every other entry stays exactly as it is.
const oldCommand = (cmd) => typeof cmd === 'string' && !ours(cmd) && (/\$\{?AETHER_(CLI|CONFIG)\b/.test(cmd) || /aether-ts\b/.test(cmd) || /aether-utils\.sh/.test(cmd) || /\.aether\/(hooks|ts-host)\//.test(cmd)
  || /(^|[\s"'\/])aether(\.exe)?["']?\s+(hook|hook-[a-z-]+|native-[a-z-]+|status-line|statusline|stop-hook|action-ledger)(\s|$)/.test(cmd));
const oldPathPart = (p) => /[\\/]aether-ts([\\/]|$)/.test(p) || /[\\/]legacy-hook-bin$/.test(p);
function takeOutOld(st) {
  const gone = [];
  if (st.hooks && typeof st.hooks === 'object' && !Array.isArray(st.hooks)) for (const [event, entries] of Object.entries(st.hooks)) {
    if (!Array.isArray(entries)) continue; let n = 0;
    const kept = entries.map((e) => { if (!e || !Array.isArray(e.hooks)) return e; const k = e.hooks.filter((h) => !oldCommand(h?.command)); if (k.length === e.hooks.length) return e; n += e.hooks.length - k.length; return k.length ? { ...e, hooks: k } : null; }).filter((e) => e !== null);
    if (!n) continue; gone.push(`${n} old Aether hook${n === 1 ? '' : 's'} (${event})`); if (kept.length) st.hooks[event] = kept; else delete st.hooks[event];
  }
  if (st.statusLine && oldCommand(st.statusLine.command)) { delete st.statusLine; gone.push('the old Aether status line'); }
  if (st.env && typeof st.env === 'object' && !Array.isArray(st.env)) {
    for (const k of Object.keys(st.env)) if (/^AETHER_/.test(k) && k !== 'AETHER_COLONY_HOME') { delete st.env[k]; gone.push(`the old setting ${k}`); }
    if (typeof st.env.PATH === 'string' && st.env.PATH.split(':').some(oldPathPart)) { st.env.PATH = st.env.PATH.split(':').filter((p) => !oldPathPart(p)).join(':'); gone.push('the old Aether folder on the command path'); }
  }
  const goneFrom = new Set();
  if (st.extraKnownMarketplaces && typeof st.extraKnownMarketplaces === 'object') { for (const [k, v] of Object.entries(st.extraKnownMarketplaces)) if (/^aether-(ts|shared|presentation)/.test(k) || /[\\/]aether-ts[\\/]/.test(String(v?.source?.path || ''))) { delete st.extraKnownMarketplaces[k]; goneFrom.add(k); gone.push(`the old plugin source "${k}"`); } if (!Object.keys(st.extraKnownMarketplaces).length && goneFrom.size) delete st.extraKnownMarketplaces; }
  if (st.enabledPlugins && typeof st.enabledPlugins === 'object') { let n = 0; for (const k of Object.keys(st.enabledPlugins)) { const from = k.split('@')[1] || ''; if (goneFrom.has(from) || /^aether-(ts|shared)-/.test(from) || /^aether-presentation@/.test(k)) { delete st.enabledPlugins[k]; n++; gone.push(`the old plugin "${k}"`); } } if (n && !Object.keys(st.enabledPlugins).length) delete st.enabledPlugins; }
  return gone;
}
const removedOld = takeOutOld(settings);
// The native permission questions for pushing, publishing, spending and unrecoverable deletion: ours are added to his, never replacing them.
settings.permissions = settings.permissions || {};
// The installer keeps a list of the "always ask" lines IT added (.claude/aether/settings-entries.json). A line on that list
// that this build no longer ships is taken out again; a line the owner wrote himself is never on the list and is never
// touched. Builds from before the list existed wrote exactly four lines about `colony check`, named here.
const LEGACY_ASK = ['Bash(colony checks allow)', 'Bash(colony checks allow *)', 'Bash(colony check set)', 'Bash(colony check set *)'];
const entriesFile = path.join(project, '.claude/aether/settings-entries.json');
{ const why = unsafe(project, '.claude/aether/settings-entries.json'); if (why) stop(`${why}. The settings were left alone.`); }
let wrote = []; try { const m = JSON.parse(fs.readFileSync(entriesFile, 'utf8')); if (Array.isArray(m?.ask)) wrote = m.ask.filter((e) => typeof e === 'string'); } catch { /* first install with this list */ }
const before = settings.permissions.ask || []; const shipped = new Set(fragment.permissions.ask);
const stale = [...new Set([...wrote, ...LEGACY_ASK])].filter((e) => !shipped.has(e) && before.includes(e));
settings.permissions.ask = [...new Set([...before.filter((e) => !stale.includes(e)), ...fragment.permissions.ask])];
// Ours = what we added now (it was not there before) plus what we had added earlier and still ship.
const oursNow = fragment.permissions.ask.filter((e) => !before.includes(e) || wrote.includes(e));
// The record-keeper's own verbs run without a question (they keep records and draw screens). `colony check` is not among them:
// it runs the project's own test command, which Claude Code asks about. Entries from an earlier install are replaced, not kept.
{ const shippedAllow = new Set(fragment.permissions.allow || []); settings.permissions.allow = [...new Set([...(settings.permissions.allow || []).filter((e) => !/^Bash\(colony(?:[ :].*)?\)$/.test(e) && !shippedAllow.has(e)), ...shippedAllow])]; } // his own lines first, in his order; ours after, in ours — the same on every run
settings.hooks = settings.hooks || {};
for (const [event, entries] of Object.entries(fragment.hooks)) {
  const kept = (settings.hooks[event] || []).map((e) => ({ ...e, hooks: (e.hooks || []).filter((h) => !ours(h.command)) })).filter((e) => e.hooks.length);
  settings.hooks[event] = [...kept, ...entries];
}
if (!settings.statusLine || ours(settings.statusLine.command)) settings.statusLine = fragment.statusLine;
// Command files call plain "colony": the launcher's folder comes first on the path for this project's chats. A path this
// installer already wrote (it starts with that folder) is kept as it is, so running the set-up twice changes nothing.
const hadPath = typeof settings.env?.PATH === 'string' && settings.env.PATH.split(':')[0] === bin ? settings.env.PATH : null;
settings.env = { ...(settings.env || {}), AETHER_COLONY_HOME: home, PATH: hadPath || [bin, ...(process.env.PATH || '').split(':').filter((p) => p && p !== bin && !oldPathPart(p))].join(':') };
const settingsText = JSON.stringify(settings, null, 2) + '\n';
// His local settings file is never written, with one exception: an OLDER Aether's own entries in it are taken out (backup first).
let localText = null; let localRemoved = [];
if (fs.existsSync(localFile)) { try { const loc = JSON.parse(fs.readFileSync(localFile, 'utf8')); if (loc && typeof loc === 'object' && !Array.isArray(loc)) { localRemoved = takeOutOld(loc); if (loc.hooks && !Object.keys(loc.hooks).length && localRemoved.length) delete loc.hooks; if (loc.env && !Object.keys(loc.env).length && localRemoved.length) delete loc.env; if (localRemoved.length) localText = JSON.stringify(loc, null, 2) + '\n'; } } catch { /* not ours to judge: left alone */ } }

// 3. Write the settings: a backup under a fresh name first, and only when the file really changes.
fs.mkdirSync(path.dirname(settingsFile), { recursive: true });
{ const why = unsafe(project, '.claude/settings.json'); if (why) stop(`${why}. The settings were left alone.`); }
const backups = []; backups.push(...moveOldBackups());
if (settingsText !== settingsWas) { if (settingsWas !== null) backups.push(backupSettings(settingsFile)); writeWhole(settingsFile, settingsText); }
if (localText !== null) { const why = unsafe(project, '.claude/settings.local.json'); if (!why) { backups.push(backupSettings(localFile)); writeWhole(localFile, localText, fs.statSync(localFile).mode & 0o777); } else localRemoved = []; }
fs.mkdirSync(path.dirname(entriesFile), { recursive: true }); { const text = JSON.stringify({ about: 'The "always ask" lines the Aether installer added to .claude/settings.json. Only these are ever removed by a later install.', ask: oursNow }, null, 2) + '\n'; let was = null; try { was = fs.readFileSync(entriesFile, 'utf8'); } catch { /* first */ } if (was !== text) writeWhole(entriesFile, text); }

// 4. An older Aether's command, helper, skill and rules files are moved whole into .colony/set-aside/<date>/ (the program
//    does this through its checked paths and writes the note that says how to put each one back). Never deleted.
const allRemoved = [...removedOld, ...localRemoved.map((x) => `${x} — in settings.local.json`)];
const aside = colony(['setup', '--set-aside-old', ...allRemoved.flatMap((x) => ['--settings-removed', x]), ...backups.flatMap((b) => ['--settings-backup', b])]);

// 5. Nothing of Aether's commands, helpers, skills or playbooks is laid into the project: they live once in the home .claude folder
//    (laid by `--personal`), and the program reads its playbooks from its own home. A project's own earlier copies were set aside in step 4.
// A plain setup last: it keeps the path the owner typed when it was a link to the real folder (the setup card then shows both).
colony(['setup']);
// Whether Claude asks before a check run is the owner's own answer in Claude Code's box (saved by Claude Code in his local
// settings). It is reported as it is, never warned about and never changed.
let checkRuns = 'Claude asks before they run'; try { checkRuns = colony(['setup', '--settings-check']).blanket_allow || checkRuns; } catch { /* doctor says it too */ }

console.log(JSON.stringify({ ok: true, check_runs: checkRuns, pruned_ask: stale, project, home, launcher, version, source: counts || 'already installed', project_files_laid: 0,
  older_aether: { settings_removed: allRemoved, settings_backups: backups, files_set_aside: (aside.set_aside || []).length, left_alone: aside.left_alone || [], kept_edited: aside.kept_edited || [], restore_note: aside.restore_note || null },
  settings: settingsFile, settings_changed: settingsText !== settingsWas, hooks: Object.keys(fragment.hooks), status_line: settings.statusLine.command === fragment.statusLine.command }, null, 2));

// The trusted record of what this installer has shipped: for each place an older per-project install laid a file, every hash it has
// ever had here (the previous installed copy is read before it is replaced). The program recognises an old copy of a shipped file by
// this record, which lives in the Aether home; nothing in a project can vouch for itself.
function noteShipped(home, dir) {
  const MAP = [['commands', '.claude/commands'], ['playbooks', '.claude/aether/playbooks'], ['agents', '.claude/agents'], ['skills', '.claude/skills'], ['library', '.claude/aether/library']];
  const file = path.join(home, 'shipped-hashes.json'); let files = {}; try { const j = JSON.parse(fs.readFileSync(file, 'utf8')); if (j && typeof j.files === 'object' && !Array.isArray(j.files)) files = j.files; } catch { /* first */ }
  const add = (rel, text) => { const h = sha256(text); const a = Array.isArray(files[rel]) ? files[rel] : []; if (!a.includes(h)) files[rel] = [...a, h]; };
  for (const [from, to] of MAP) for (const rel of listSource(path.join(dir, from))) { const body = fs.readFileSync(path.join(dir, from, rel), 'utf8'); add(`${to}/${rel}`, body); if (from === 'agents' && rel.endsWith('.md')) add(`${to}/${rel.replace(/\.md$/, '-leaf.md')}`, leafOf(body)); }
  writeWhole(file, JSON.stringify({ about: 'Hashes of every file this installer has shipped, by the place an earlier per-project install laid it. Used to tell Aether\'s own old copies from a project\'s own files.', files }) + '\n');
}
// The program, its launcher and the instruction files, written under one folder. Returns how many of each kind were copied.
function layProgram(home) {
  const bin = path.join(home, 'bin'); fs.mkdirSync(bin, { recursive: true });
  // Each file is written whole beside its place and then moved in, so a chat that is running never reads half a program.
  writeWhole(path.join(bin, 'colony.mjs'), fs.readFileSync(path.join(here, 'bin/colony.mjs')), 0o755);
  const launcher = path.join(bin, 'colony');
  writeWhole(launcher, `#!/bin/sh\n# Aether record-keeper launcher (written by thin/install.mjs)\nAETHER_COLONY_HOME="\${AETHER_COLONY_HOME:-${home}}" exec node "${path.join(bin, 'colony.mjs')}" "$@"\n`, 0o755);
  // The instruction files, kept beside the program so "colony setup --update" can lay them down again. The new set is
  // built beside the old one and swapped in.
  const assets = path.join(home, 'assets'); const fresh = `${assets}.new-${process.pid}`; const gone = `${assets}.old-${process.pid}`; fs.rmSync(fresh, { recursive: true, force: true });
  const counts = {};
  for (const dir of ['commands', 'playbooks', 'agents', 'skills', 'library']) {
    const from = path.join(here, dir); counts[dir] = 0; if (!fs.existsSync(from)) continue;
    fs.cpSync(from, path.join(fresh, dir), { recursive: true });
    counts[dir] = fs.readdirSync(from).filter((f) => !f.startsWith('.')).length;
  }
  // The settings that ship with this build, kept beside the program: a project's own settings are compared with them (read-only).
  writeWhole(path.join(home, 'settings.fragment.json'), fs.readFileSync(path.join(here, 'settings.fragment.json')));
  const version = JSON.parse(fs.readFileSync(path.join(here, 'package.json'), 'utf8')).version;
  fs.mkdirSync(fresh, { recursive: true }); fs.writeFileSync(path.join(fresh, 'version.json'), JSON.stringify({ version, installed_at: new Date().toISOString() }) + '\n');
  if (fs.existsSync(assets)) noteShipped(home, assets); noteShipped(home, fresh);
  if (fs.existsSync(assets)) fs.renameSync(assets, gone); fs.renameSync(fresh, assets); fs.rmSync(gone, { recursive: true, force: true });
  return counts;
}

// Taken out again by the way-back script (run by the owner, never through a colony verb): Aether's own lines in each listed project's
// git pre-commit hook. Anyone else's lines stay; a hook that held only ours is deleted. A project that moved or went away is skipped.
// A `colony` link in ~/.local/bin, when that folder exists: it is already on most shells' search path, so a chat that was open before the
// project was set up finds the program at once (the settings line that adds the Aether folder to the path only reaches NEW chats).
// Never replaces a file or link that is not this one. True when the link is ours and in place.
function linkOnPath(H, colonyHome) { const dir = path.join(H, '.local/bin'); const link = path.join(H, '.local/bin/colony'); const target = path.join(colonyHome, 'bin/colony');
  try { if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return false; let st = null; try { st = fs.lstatSync(link); } catch { /* not there */ }
    if (st) return st.isSymbolicLink() && fs.readlinkSync(link) === target; fs.symlinkSync(target, link); return true; } catch { return false; } }
function cleanHooksText() { return `// Written by thin/install.mjs. Run by restore.sh before the program is removed.
import * as fs from 'node:fs'; import * as path from 'node:path';
const BEGIN = '# >>> aether secret check >>>'; const END = '# <<< aether secret check <<<';
let list = []; try { list = JSON.parse(fs.readFileSync(path.join(process.argv[2], 'registry.json'), 'utf8')).projects || []; } catch { process.exit(0); }
for (const p of list) { const dir = p && p.path; if (typeof dir !== 'string') continue; const file = path.join(dir, '.git', 'hooks', 'pre-commit');
  try { const old = fs.readFileSync(file, 'latin1'); const b = old.indexOf(BEGIN); const e = old.indexOf(END); if (b < 0 || e < b) continue;
    const rest = old.slice(0, b) + old.slice(e + END.length).replace(/^\\n/, ''); if (!rest.replace(/^#!.*\\n?/, '').trim()) fs.rmSync(file, { force: true }); else fs.writeFileSync(file, rest, 'latin1'); } catch { /* skipped */ } }
`; }
function hookCleanLine(colonyHome, back) { return `[ -f ${JSON.stringify(path.join(back, 'clean-hooks.mjs'))} ] && node ${JSON.stringify(path.join(back, 'clean-hooks.mjs'))} ${JSON.stringify(colonyHome)} || true`; }

// The one small script the personal /aether-lay-eggs runs. It always ends cleanly and always prints something a person can read.
function writeEggs(colonyHome) {
  const q = (x) => `'${String(x).replace(/'/g, `'\\''`)}'`; const eggs = path.join(colonyHome, 'bin/aether-lay-eggs');
  writeWhole(eggs, ['#!/bin/sh', '# Sets up Aether in the folder it is run from (written by thin/install.mjs --personal).', `H=${q(colonyHome)}`,
    'node "$H/install.mjs" "$PWD" --home "$H" >/dev/null || { echo "Aether could not be set up in this folder. Nothing else was changed."; exit 0; }',
    'AETHER_TYPED_PATH="$PWD" AETHER_COLONY_HOME="$H" "$H/bin/colony" setup >/dev/null', 'AETHER_COLONY_HOME="$H" "$H/bin/colony" card setup || echo "Aether was set up, but its screen could not be drawn. Start a new chat in this folder and type /aether-status."', 'exit 0', ''].join('\n'), 0o755);
  return eggs;
}
// ---- the cutover for one home folder ---------------------------------------------------------------------------
// What it changes, all under <home>:
//   .local/share/aether-colony/{bin,assets,install.mjs,package.json,settings.fragment.json}   the program (new)
//   .claude/commands/aether-*.md, .claude/agents/aether-*.md, .claude/skills/aether-*          backed up, then removed
//   .claude/commands/aether-lay-eggs.md, .claude/skills/aether-lay-eggs/SKILL.md              the one loader (new text), as a command and as a skill
//   .local/share/aether-colony-restore/{restore.sh,manifest.json,files/…}                      the way back
// What it never touches: <home>/.local/bin/aether, <home>/.aether, <home>/.local/share/aether-ts.
// Only /aether-lay-eggs needs a personal file: it is the one command typed in a folder Aether is not in yet.
// Every other command comes from the project's own .claude folder, which lay-eggs fills.
function personal() {
  const cut = (msg) => { console.error(`Not cut over: ${msg}`); process.exit(1); };
  if (!flags.personal) cut('give the home folder. Usage: node install.mjs --personal <home folder>');
  const H = path.resolve(flags.personal); if (!fs.existsSync(H) || !fs.statSync(H).isDirectory()) cut(`${H} is not a folder.`);
  if (!flags.real && (real(H) === real(os.homedir()) || under(os.homedir(), H))) cut(`${H} is the real home folder. Pass --real to install into it, or give another folder to try it out.`);
  if (!/^[A-Za-z0-9_\/.-]+$/.test(H)) cut(`${H} has a space or an unusual character in it, which the loader's one command cannot carry safely.`);
  const colonyHome = path.join(H, '.local/share/aether-colony'); const back = path.join(H, '.local/share/aether-colony-restore');
  if (flags.assistant === 'codex') return personalCodex(H, colonyHome, back);
  // Every place this cutover reads or writes under the home must be real (never a link) and inside the real home.
  for (const rel of ['.claude', '.claude/commands', '.claude/commands/aether-lay-eggs.md', '.claude/agents', '.claude/skills', '.claude/skills/aether-lay-eggs', '.claude/skills/aether-lay-eggs/SKILL.md', '.local', '.local/share', '.local/share/aether-colony', '.local/share/aether-colony-restore', '.claude/commands', '.claude/agents/aether-colony']) { const why = unsafe(H, rel); if (why) cut(`${why}. Nothing was changed.`); }
  { const bad = globalRefusal(H, Object.keys(globalPlan(colonyHome))); if (bad) cut(bad); }
  if (flags.update) {
    // After a cutover: the program files and the loader are refreshed from this source. The first backup, the restore
    // script (it removes these same places and puts the old files back) and every record are left exactly as they are.
    if (!fs.existsSync(path.join(back, 'restore.sh')) || !fs.existsSync(path.join(colonyHome, 'bin/colony.mjs'))) cut(`${H} has not been cut over yet (no ${path.join(back, 'restore.sh')}), so there is nothing to update. Run it without --update first.`);
    for (const rel of ['.local/share/aether-colony/bin', '.local/share/aether-colony/bin/colony.mjs', '.local/share/aether-colony/bin/colony', '.local/share/aether-colony/bin/aether-lay-eggs', '.local/share/aether-colony/assets', '.local/share/aether-colony/install.mjs', '.local/share/aether-colony/package.json', '.local/share/aether-colony/settings.fragment.json']) { const why = unsafe(H, rel); if (why) cut(`${why}. Nothing was changed.`); }
    const shaOf = (f) => { try { return createHash('sha256').update(fs.readFileSync(f)).digest('hex'); } catch { return null; } };
    // The places an earlier cutover of ours laid before the list existed (the loader's command and its skill) count as ours.
    const was0 = (() => { try { return JSON.parse(fs.readFileSync(path.join(back, 'manifest.json'), 'utf8')).created || []; } catch { return []; } })(); const adopt = new Set(['.claude/commands/aether-lay-eggs.md', '.claude/skills/aether-lay-eggs/SKILL.md'].filter((r) => was0.includes(r) || was0.includes(path.dirname(r))));
    const gd = decideGlobal(H, colonyHome, adopt); { const bad = globalRefusal(H, [...Object.keys(gd.plan), ...gd.act.remove, ...gd.act.kept_edited]); if (bad) cut(bad); }
    const clashes = findClashes(H); { const stopMsg = clashStop(H, clashes); if (stopMsg) cut(stopMsg); }
    const was = shaOf(path.join(colonyHome, 'bin/colony.mjs'));
    // A copy of the program as it stands is kept first (only when this update will change it), checked, and the newest three kept.
    const fresh = shaOf(path.join(here, 'bin/colony.mjs')); let saved = null;
    const loaderSame = !gd.wouldChange;
    if (was !== fresh || !loaderSame) {
      const upd = path.join(back, 'updates'); const stamp = new Date().toISOString().replace(/[:.]/g, '-'); saved = path.join(upd, stamp); fs.mkdirSync(saved, { recursive: true });
      for (const rel of ['bin', 'assets', 'install.mjs', 'package.json', 'settings.fragment.json']) { const from = path.join(colonyHome, rel); if (fs.existsSync(from)) fs.cpSync(from, path.join(saved, rel), { recursive: true }); }
      const ld = path.join(H, '.claude/commands/aether-lay-eggs.md'); if (fs.existsSync(ld)) fs.copyFileSync(ld, path.join(saved, 'aether-lay-eggs.md')); const sk = path.join(H, '.claude/skills/aether-lay-eggs/SKILL.md'); if (fs.existsSync(sk)) fs.copyFileSync(sk, path.join(saved, 'aether-lay-eggs.SKILL.md'));
      { const gm = path.join(colonyHome, 'global-manifest.json'); if (fs.existsSync(gm)) fs.copyFileSync(gm, path.join(saved, 'global-manifest.json')); } // the list as it stood
      if (shaOf(path.join(saved, 'bin/colony.mjs')) !== was) { cut(`the copy of the present program did not match, so nothing was changed. Look at ${saved}.`); }
      for (const old of fs.readdirSync(upd).sort().slice(0, -3)) fs.rmSync(path.join(upd, old), { recursive: true, force: true });
    }
    let retired = []; if (clashes.length) { retired = retireOld(H, back, clashes); const mf = path.join(back, 'manifest.json'); const man = JSON.parse(fs.readFileSync(mf, 'utf8')); man.retired = [...(man.retired || []), ...retired]; writeWhole(mf, JSON.stringify(man, null, 2) + '\n');
      const q = (x) => `'${String(x).replace(/'/g, `'\\''`)}'`; const rs0 = fs.readFileSync(path.join(back, 'restore.sh'), 'utf8').split('\n'); const L = restoreRetiredLines(retired, q); const bi = rs0.findIndex((l) => l === 'bad=0'); if (bi < 0) cut('the restore script is not in the shape this installer wrote. The older Aether\'s helper files were already moved; they are in ' + path.join(back, 'old-ant') + '.'); rs0.splice(bi + 1, 0, ...L.check); rs0.splice(bi, 0, ...L.copy); writeWhole(path.join(back, 'restore.sh'), rs0.join('\n'), 0o755); }
    const counts = layProgram(colonyHome);
    for (const f of ['install.mjs', 'package.json', 'settings.fragment.json']) writeWhole(path.join(colonyHome, f), fs.readFileSync(path.join(here, f)));
    const eggs = writeEggs(colonyHome); applyGlobal(H, colonyHome, gd); const loader = path.join(H, '.claude/commands/aether-lay-eggs.md');
    // The way back must also take away the loader skill this update lays (a cutover from an earlier build did not make it). One line is added to the
    // restore script and one entry to its manifest, each written whole; nothing else in either changes, and a second update adds nothing.
    const skillRel = '.claude/skills/aether-lay-eggs'; const rs = path.join(back, 'restore.sh'); const rsText = fs.readFileSync(rs, 'utf8'); const rmLine = `rm -rf "$H"/'${skillRel}'`;
    if (!rsText.includes(rmLine)) { const anchor = rsText.split('\n').findIndex((l) => l.startsWith('rm -rf "$H"/') && l.includes('aether-lay-eggs.md')); if (anchor < 0) cut('the restore script is not in the shape this installer wrote, so the update stopped before changing it. The program was not changed.'); const ls = rsText.split('\n'); ls.splice(anchor + 1, 0, rmLine); writeWhole(rs, ls.join('\n'), 0o755);
      const mf = path.join(back, 'manifest.json'); const man = JSON.parse(fs.readFileSync(mf, 'utf8')); if (Array.isArray(man.created) && !man.created.includes(skillRel)) { man.created.push(skillRel); writeWhole(mf, JSON.stringify(man, null, 2) + '\n'); } }
    if (linkOnPath(H, colonyHome)) { const cur = fs.readFileSync(rs, 'utf8'); const line = `rm -f "$H"/'.local/bin/colony'`;
      if (!cur.includes(line)) { const ls = cur.split('\n'); const at = ls.findIndex((l) => l.startsWith('rm -rf "$H"/')); if (at >= 0) { ls.splice(at, 0, line); writeWhole(rs, ls.join('\n'), 0o755); } } }
    { writeWhole(path.join(back, 'clean-hooks.mjs'), cleanHooksText()); const hl = hookCleanLine(colonyHome, back); const cur = fs.readFileSync(rs, 'utf8'); // the way back also takes Aether's lines out of each project's commit hook
      if (!cur.includes(hl)) { const ls = cur.split('\n'); const at = ls.findIndex((l) => l.startsWith('rm -rf "$H"/')); if (at >= 0) { ls.splice(at, 0, hl); writeWhole(rs, ls.join('\n'), 0o755); } } }
    { writeWhole(path.join(back, 'remove-global.mjs'), cleanGlobalText()); const gl = globalCleanLine(colonyHome, back, H); const cur = fs.readFileSync(rs, 'utf8'); // ...and takes away exactly the shared copy it laid
      if (!cur.includes(gl)) { const ls = cur.split('\n'); const at = ls.findIndex((l) => l.startsWith('rm -rf "$H"/')); if (at >= 0) { ls.splice(at, 0, gl); writeWhole(rs, ls.join('\n'), 0o755); } } }
    console.log(JSON.stringify({ ok: true, updated: true, home: H, program: path.join(colonyHome, 'bin/colony.mjs'), program_changed: was !== shaOf(path.join(colonyHome, 'bin/colony.mjs')), loader_changed: !loaderSame, shared_copy: sharedReport(gd), program_sha256: shaOf(path.join(colonyHome, 'bin/colony.mjs')), loader, files: counts,
      version: JSON.parse(fs.readFileSync(path.join(here, 'package.json'), 'utf8')).version, retired_old_ant: { count: retired.length, folder: retired.length ? path.join(back, 'old-ant') : null, files: retired.map((e) => e.file) }, restore: path.join(back, 'restore.sh'), previous_program_saved: saved, restore_script_still_works: true, records_untouched: true }, null, 2));
    return;
  }
  if (fs.existsSync(back)) cut(`this home was already cut over (${back} exists). Run its restore.sh first, or delete that folder if you are sure.`);
  const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex'); const q = (x) => `'${String(x).replace(/'/g, `'\\''`)}'`;
  const listFiles = (p) => (fs.statSync(p).isDirectory() ? fs.readdirSync(p).sort().flatMap((n) => listFiles(path.join(p, n))) : [p]);
  // 1. What is there now and will be moved out of the way.
  const old = [];
  for (const [dir, pick] of [['.claude/commands', (n) => /^aether-.*\.md$/.test(n)], ['.claude/agents', (n) => /^aether-.*\.md$/.test(n)], ['.claude/skills', (n) => /^aether-/.test(n)]]) {
    const d = path.join(H, dir); if (!fs.existsSync(d)) continue;
    for (const n of fs.readdirSync(d).sort()) { if (!pick(n)) continue; const p = path.join(d, n); if (fs.lstatSync(p).isSymbolicLink()) cut(`${p} is a link, which this cutover does not move. Nothing was changed.`); old.push(...listFiles(p).map((f) => path.relative(H, f))); }
  }
  // Folders this cutover creates (so the way back can take them away again), outermost first.
  const madeDirs = []; const ensureDir = (rel) => { const parts = rel.split('/'); for (let i = 1; i <= parts.length; i++) { const r = parts.slice(0, i).join('/'); if (!fs.existsSync(path.join(H, r))) { fs.mkdirSync(path.join(H, r)); madeDirs.push(r); } } };
  const colonyExisted = fs.existsSync(colonyHome); const hadBefore = colonyExisted ? fs.readdirSync(colonyHome) : [];
  for (const n of ['bin', 'assets', 'install.mjs', 'package.json', 'settings.fragment.json']) if (hadBefore.includes(n)) cut(`${colonyHome} already holds ${n}; an earlier install is there. Nothing was changed.`);
  const clashes = findClashes(H, new Set(old)); { const stopMsg = clashStop(H, clashes); if (stopMsg) cut(stopMsg); }
  // 2. The backup, written and checked BEFORE anything is changed.
  for (const rel of old) { const why = unsafe(H, rel); if (why) cut(`${why}. Nothing was changed.`); }
  ensureDir('.local/share'); fs.mkdirSync(back); fs.mkdirSync(path.join(back, 'files')); // a fresh folder: an earlier backup is never written over
  const manifest = { made_at: new Date().toISOString(), home: H, backed_up: [], created: [], created_dirs: madeDirs };
  for (const rel of old) { const to = path.join(back, 'files', rel); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.cpSync(path.join(H, rel), to, { preserveTimestamps: true }); fs.chmodSync(to, fs.statSync(path.join(H, rel)).mode & 0o7777);
    if (sha(to) !== sha(path.join(H, rel))) cut(`the backup of ${rel} does not match the original. Nothing was changed.`); manifest.backed_up.push({ file: rel, sha256: sha(to), mode: (fs.statSync(to).mode & 0o7777).toString(8) }); }
  const retired = clashes.length ? retireOld(H, back, clashes) : []; manifest.retired = retired;
  // 3. The program.
  ensureDir('.local/share/aether-colony'); layProgram(colonyHome);
  for (const f of ['install.mjs', 'package.json', 'settings.fragment.json']) fs.copyFileSync(path.join(here, f), path.join(colonyHome, f));
  const eggs = writeEggs(colonyHome);
  // 4. The old personal files go; the one loader comes.
  for (const rel of old) fs.rmSync(path.join(H, rel));
  for (const dir of ['.claude/skills', '.claude/agents']) { const d = path.join(H, dir); if (!fs.existsSync(d)) continue; for (const n of fs.readdirSync(d)) if (/^aether-/.test(n) && fs.statSync(path.join(d, n)).isDirectory()) fs.rmSync(path.join(d, n), { recursive: true }); }
  ensureDir('.claude/commands'); ensureDir('.claude/skills'); ensureDir('.claude/agents'); const gd = decideGlobal(H, colonyHome, new Set()); applyGlobal(H, colonyHome, gd); const loader = path.join(H, '.claude/commands/aether-lay-eggs.md');
  manifest.created = ['.claude/commands/aether-lay-eggs.md', '.claude/skills/aether-lay-eggs', '.local/share/aether-colony/bin', '.local/share/aether-colony/assets', '.local/share/aether-colony/install.mjs', '.local/share/aether-colony/package.json', '.local/share/aether-colony/settings.fragment.json'];
  if (linkOnPath(H, colonyHome)) manifest.created.push('.local/bin/colony');
  fs.writeFileSync(path.join(back, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  // 5. The way back: one script. It removes only what this cutover made, puts each old file back, checks every one, and only then removes itself.
  const sh = ['#!/bin/sh', `# Puts ${H} back exactly as it was before the Aether cutover of ${manifest.made_at}.`, '# Records made since (the project list, lessons) under .local/share/aether-colony are kept if any exist.', 'set -eu', `H=${q(H)}`, `B=${q(back)}`, '# Read whole before it runs, because the last step removes this very file.', 'main() {',
    hookCleanLine(colonyHome, back), globalCleanLine(colonyHome, back, H),
    ...manifest.created.map((rel) => `rm -rf "$H"/${q(rel)}`),
    ...old.map((rel) => `mkdir -p "$H"/${q(path.dirname(rel))} && cp -p "$B/files"/${q(rel)} "$H"/${q(rel)}`),
    ...restoreRetiredLines(retired, q).copy, 'bad=0', ...restoreRetiredLines(retired, q).check, ...manifest.backed_up.map((e) => `[ "$(shasum -a 256 "$H"/${q(e.file)} | cut -d" " -f1)" = ${q(e.sha256)} ] || { printf 'NOT RESTORED: %s\n' ${q(e.file)}; bad=1; }`),
    'if [ "$bad" -ne 0 ]; then echo "Some files did not come back. The backup is kept in $B."; exit 1; fi',
    'rm -rf "$B"',
    ...[...madeDirs].reverse().map((rel) => `rmdir "$H"/${q(rel)} 2>/dev/null || true`),
    `echo "Restored ${old.length} file(s). Everything is as it was before the cutover."`, '}', 'main', 'exit 0', ''];
  fs.writeFileSync(path.join(back, 'clean-hooks.mjs'), cleanHooksText()); fs.writeFileSync(path.join(back, 'remove-global.mjs'), cleanGlobalText());
  fs.writeFileSync(path.join(back, 'restore.sh'), sh.join('\n')); fs.chmodSync(path.join(back, 'restore.sh'), 0o755);
  console.log(JSON.stringify({ ok: true, home: H, launcher: path.join(colonyHome, 'bin/colony'), loader, replaced_or_removed: old, retired_old_ant: { count: retired.length, folder: retired.length ? path.join(back, 'old-ant') : null, files: retired.map((e) => e.file) }, shared_copy: sharedReport(gd), restore: path.join(back, 'restore.sh'),
    untouched: ['.local/bin/aether', '.aether', '.local/share/aether-ts'].map((r) => path.join(H, r)) }, null, 2));
}

// ---- the Codex cutover for one home folder (--personal <home> --assistant codex) ---------------------------------------------
// The shared source is laid for Codex by adapters/codex.mjs (skills, helpers, hooks). The program, its launcher and the restore script
// are the same ones the Claude cutover uses: a home that was already cut over for Claude Code just gets the Codex layer added, and a
// home that was not gets a Codex-only cutover (nothing is written under .claude). The one restore script takes everything away.
function writeEggsCodex(colonyHome) {
  const q = (x) => `'${String(x).replace(/'/g, `'\\''`)}'`; const eggs = path.join(colonyHome, 'bin/aether-lay-eggs-codex');
  const text = (['#!/bin/sh', '# Sets up Aether in the folder it is run from, for Codex (written by thin/install.mjs --assistant codex).', `H=${q(colonyHome)}`,
    'AETHER_TYPED_PATH="$PWD" AETHER_COLONY_HOME="$H" "$H/bin/colony" setup >/dev/null || { echo "Aether could not be set up in this folder. Nothing else was changed."; exit 0; }',
    'AETHER_COLONY_HOME="$H" "$H/bin/colony" card setup --for codex || echo "Aether was set up, but its screen could not be drawn. Start a new chat in this folder and type \\$aether-status."', 'exit 0', '']).join('\n'); if (regular(eggs) !== text) writeWhole(eggs, text, 0o755); // only when it differs, so a second install changes nothing
  return eggs;
}
function personalCodex(H, colonyHome, back) {
  const cut = (msg) => { console.error(`Not installed for Codex: ${msg}`); process.exit(1); };
  const { decideCodex, applyCodex, cleanCodexText, codexCleanLine } = codexAdapter;
  for (const rel of ['.agents', '.agents/skills', '.codex', '.codex/agents', '.codex/hooks.json', '.local', '.local/share', '.local/share/aether-colony', '.local/share/aether-colony-restore']) { const why = unsafe(H, rel); if (why) cut(`${why}. Nothing was changed.`); }
  const sh = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex'); const q = (x) => `'${String(x).replace(/'/g, `'\\''`)}'`;
  const launcher = path.join(colonyHome, 'bin/colony'); const rs = path.join(back, 'restore.sh'); const cutOver = fs.existsSync(rs);
  if (!cutOver && fs.existsSync(back)) cut(`${back} exists but has no restore script. Nothing was changed.`);
  if (cutOver && !fs.existsSync(path.join(colonyHome, 'bin/colony.mjs'))) cut(`${H} was cut over, but its program is missing. Nothing was changed.`);
  const ctx = { H, colonyHome, back, here, launcher, withGuard, leafOf, listSource, writeWhole };
  let d = decideCodex(ctx); if (d.refused) cut(`${d.refused}. Nothing was changed.`);
  { const bad = globalRefusal(H, [...d.places, ...d.clashes.map((x) => x.rel)]); if (bad) cut(bad); }
  if (d.clashes.length && !flags.retire) { const n = d.clashes.length; cut(`${n} helper file${n === 1 ? '' : 's'} of another Aether (for example ${d.clashes[0].rel}) ${n === 1 ? 'has' : 'have'} the same name as Aether's new helpers, and two helpers with one name cannot both work. Nothing was changed. To move ${n === 1 ? 'it' : 'them'} out of the way (into the restore folder, never deleted, and put back by restore.sh), run this again with --retire-old-ant.`); }
  { const odd = d.clashes.find((x) => !/^[A-Za-z0-9._\/ -]+$/.test(x.rel)); if (odd) cut(`${path.join(H, odd.rel)} has a name with an unusual character, which this install will not carry into its way-back script. Rename or move it yourself, then run this again. Nothing was changed.`); }
  const patchRetired = (retired) => { // records moved files in the manifest and the restore script (both written whole)
    const mf = path.join(back, 'manifest.json'); const man = JSON.parse(fs.readFileSync(mf, 'utf8')); man.retired = [...(man.retired || []), ...retired]; writeWhole(mf, JSON.stringify(man, null, 2) + '\n');
    const lines = fs.readFileSync(rs, 'utf8').split('\n'); const L = restoreRetiredLines(retired, q); const bi = lines.findIndex((l) => l === 'bad=0'); if (bi < 0) cut(`the restore script is not in the shape this installer wrote. The other helper files were already moved; they are in ${path.join(back, 'old-ant')}.`);
    lines.splice(bi + 1, 0, ...L.check); lines.splice(bi, 0, ...L.copy); writeWhole(rs, lines.join('\n'), 0o755); };
  const madeDirs = []; const ensureDir = (rel) => { const parts = rel.split('/'); for (let i = 1; i <= parts.length; i++) { const r = parts.slice(0, i).join('/'); if (!fs.existsSync(path.join(H, r))) { fs.mkdirSync(path.join(H, r)); madeDirs.push(r); } } };
  const writeProgram = () => { const counts = layProgram(colonyHome); for (const f of ['install.mjs', 'package.json', 'settings.fragment.json']) writeWhole(path.join(colonyHome, f), fs.readFileSync(path.join(here, f))); return counts; };
  let retired = []; let counts = null;
  if (!cutOver) {
    const colonyExisted = fs.existsSync(colonyHome); const hadBefore = colonyExisted ? fs.readdirSync(colonyHome) : [];
    for (const n of ['bin', 'assets', 'install.mjs', 'package.json', 'settings.fragment.json']) if (hadBefore.includes(n)) cut(`${colonyHome} already holds ${n}; an earlier install is there. Nothing was changed.`);
    ensureDir('.local/share'); fs.mkdirSync(back); fs.mkdirSync(path.join(back, 'files'));
    const manifest = { made_at: new Date().toISOString(), home: H, backed_up: [], created: [], created_dirs: madeDirs, retired: [] };
    if (d.clashes.length) { retired = retireOld(H, back, d.clashes.map((x) => ({ rel: x.rel }))); manifest.retired = retired; d = decideCodex(ctx); }
    ensureDir('.local/share/aether-colony'); counts = writeProgram(); writeEggsCodex(colonyHome);
    manifest.created = ['.local/share/aether-colony/bin', '.local/share/aether-colony/assets', '.local/share/aether-colony/install.mjs', '.local/share/aether-colony/package.json', '.local/share/aether-colony/settings.fragment.json'];
    if (linkOnPath(H, colonyHome)) manifest.created.push('.local/bin/colony');
    const report = applyCodex(ctx, d);
    fs.writeFileSync(path.join(back, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    fs.writeFileSync(path.join(back, 'clean-hooks.mjs'), cleanHooksText()); fs.writeFileSync(path.join(back, 'remove-global.mjs'), cleanGlobalText()); fs.writeFileSync(path.join(back, 'remove-codex.mjs'), cleanCodexText());
    const lines = ['#!/bin/sh', `# Puts ${H} back exactly as it was before the Aether install of ${manifest.made_at}.`, '# Records made since (the project list, lessons) under .local/share/aether-colony are kept if any exist.', 'set -eu', `H=${q(H)}`, `B=${q(back)}`, '# Read whole before it runs, because the last step removes this very file.', 'main() {',
      hookCleanLine(colonyHome, back), globalCleanLine(colonyHome, back, H), codexCleanLine(colonyHome, back, H), ...manifest.created.map((rel) => `rm -rf "$H"/${q(rel)}`),
      ...restoreRetiredLines(retired, q).copy, 'bad=0', ...restoreRetiredLines(retired, q).check,
      'if [ "$bad" -ne 0 ]; then echo "Some files did not come back. The backup is kept in $B."; exit 1; fi', 'rm -rf "$B"', ...[...madeDirs].reverse().map((rel) => `rmdir "$H"/${q(rel)} 2>/dev/null || true`),
      `echo "Restored ${retired.length} file(s). Everything is as it was before the install."`, '}', 'main', 'exit 0', ''];
    fs.writeFileSync(rs, lines.join('\n')); fs.chmodSync(rs, 0o755);
    return reportCodex(H, colonyHome, back, report, retired, counts, true);
  }
  // Already cut over: the Codex layer is added (or brought level) and the restore script learns to take it away.
  if (d.clashes.length) { retired = retireOld(H, back, d.clashes.map((x) => ({ rel: x.rel }))); patchRetired(retired); d = decideCodex(ctx); }
  if (flags.update) counts = writeProgram();
  writeEggsCodex(colonyHome);
  const report = applyCodex(ctx, d);
  { const cf = path.join(back, 'remove-codex.mjs'); if (regular(cf) !== cleanCodexText()) writeWhole(cf, cleanCodexText()); } { const line = codexCleanLine(colonyHome, back, H); const cur = fs.readFileSync(rs, 'utf8');
    if (!cur.includes(line)) { const ls = cur.split('\n'); const at = ls.findIndex((l) => l.startsWith('rm -rf "$H"/')); if (at < 0) cut('the restore script is not in the shape this installer wrote, so its way-back line for Codex could not be added. The Codex files were laid; remove them with the manifest in ' + colonyHome); ls.splice(at, 0, line); writeWhole(rs, ls.join('\n'), 0o755); } }
  return reportCodex(H, colonyHome, back, report, retired, counts, false);
}
function reportCodex(H, colonyHome, back, report, retired, counts, fresh) {
  console.log(JSON.stringify({ ok: true, assistant: 'codex', home: H, fresh_cutover: fresh, launcher: path.join(colonyHome, 'bin/colony'), codex: report, retired_old_helpers: { count: retired.length, folder: retired.length ? path.join(back, 'old-ant') : null, files: retired.map((e) => e.file) }, restore: path.join(back, 'restore.sh'),
    safety_on_codex: { watched: 'shell commands and file edits (apply_patch), only inside a project on this machine\'s Aether list', refused_not_asked: 'writes outside the project, hand edits of the records, and every shipped "ask first" command (push, publish, deploy, spend, delete for good): Codex cannot ask, so these are refused with the reason and the owner must say yes in chat and run them himself',
      not_covered: 'this is a seatbelt, not a wall: a command wrapped in sh -c, eval or a variable, or an edit made by a program the shell starts, can get past it; a link inside the project that leads outside is not followed; Codex runs the hooks only after the owner reviews them once (/hooks); tools other than the shell and apply_patch (web, MCP tools); the secret check on commits, which needs "colony setup" in each project; Codex\'s own sandbox and approval settings are not changed' },
    next: 'Open Codex in a project folder you trust, review the new hooks once with /hooks, then type $aether-lay-eggs there.' }, null, 2));
}
