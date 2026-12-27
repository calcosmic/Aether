// The Codex adapter: lays Aether down for the Codex CLI from the SAME shared source the Claude install uses
// (thin/commands, thin/agents, thin/skills). Nothing here is a hand-kept second copy: every file is generated at install time.
//
//   thin/commands/aether-*.md  ->  <home>/.agents/skills/aether-*/SKILL.md   (+ agents/openai.yaml: only runs when typed as $aether-*)
//   thin/skills/colony-*       ->  <home>/.agents/skills/colony-*/SKILL.md
//   thin/agents/aether-*.md    ->  <home>/.codex/agents/aether-*.toml        (+ a "-leaf" copy that must not send helpers)
//   hooks                      ->  merged into <home>/.codex/hooks.json      (entries already there are kept)
//
// Everything laid is recorded, with its hash, in <colony home>/codex-manifest.json. An update replaces and removes exactly those files,
// and only while they are still what was laid (a file he edited is left and named). The way back is remove-codex.mjs (written beside
// the restore script): it takes away exactly the recorded files, puts the hooks file back byte for byte (or, if he changed it since,
// takes only Aether's own entries out of it), and removes the folders this install made once they are empty. Nothing is ever deleted
// that was not laid by this install.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { toCodexWords } from './codex-words.mjs';

export const CODEX_REL = /^(\.agents\/skills\/(?:aether|colony)-[a-z0-9-]+\/[^\0]+|\.codex\/agents\/aether-[a-z0-9-]+\.toml)$/;
export const HOOKS_REL = '.codex/hooks.json';
const MADE_DIR = /^(?:\.agents|\.codex)(?:\/[A-Za-z0-9._-]+)*$/;
const sha256 = (x) => createHash('sha256').update(x).digest('hex');
// Aether's own launcher in a hook command: <something>/bin/colony followed by a space.
const OURS_SOURCE = '[\\\\/]bin[\\\\/]colony"? ';
const ours = (cmd) => typeof cmd === 'string' && new RegExp(OURS_SOURCE).test(cmd + ' ');

// ---- reading the shared source ---------------------------------------------------------------------------------
function unquote(v) { v = v.trim(); if (v.startsWith('"')) { try { return JSON.parse(v); } catch { return v.slice(1, -1); } } if (v.startsWith("'")) return v.slice(1, -1).replace(/''/g, "'"); return v; }
export function front(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text); if (!m) return { fm: {}, skills: [], body: text };
  const fm = {}; const skills = []; let inSkills = false;
  for (const line of m[1].split(/\r?\n/)) {
    const li = /^\s+-\s*(\S+)\s*$/.exec(line); if (inSkills && li) { skills.push(li[1]); continue; }
    const kv = /^([A-Za-z_-]+):\s*(.*)$/.exec(line); if (!kv) continue; inSkills = kv[1] === 'skills' && kv[2].trim() === ''; fm[kv[1]] = unquote(kv[2]);
  }
  return { fm, skills, body: text.slice(m[0].length) };
}
const skillText = (name, description, body) => `---\nname: ${name}\ndescription: ${JSON.stringify(toCodexWords(description))}\n---\n\n${body}`;
const explicitOnly = 'policy:\n  allow_implicit_invocation: false\n';
const PATH_NOTE = (launcher) => `The Aether record-keeper is the \`colony\` program. If \`colony\` is not found on the command path, use its full path instead: \`${launcher}\`.\n\n`;

// A command file becomes a skill. Claude Code fills a command in before the model sees it (the "!" lines and $ARGUMENTS);
// a Codex skill is just text the model follows, so those two are turned into plain sentences.
function commandSkill(name, text, ctx) {
  const guarded = ctx.withGuard(text, ctx.launcher); const f = front(guarded);
  let body = f.body.replace(/^!`([^`\n]*)`[ \t]*$/gm, (_m, cmd) => `Run this exact command now and print what it prints, unchanged, inside one plain fenced block: \`${cmd}\``);
  body = body.replace(/\$ARGUMENTS/g, () => '<what the owner typed after the skill name>');
  body = toCodexWords(PATH_NOTE(ctx.launcher) + body);
  return skillText(name, f.fm.description || name, body);
}
function plainSkill(text, ctx) { const f = front(text); return skillText(f.fm.name, f.fm.description || f.fm.name, toCodexWords(PATH_NOTE(ctx.launcher) + f.body)); }

function tomlString(s) { return JSON.stringify(s); }
function tomlBlock(key, s) { return !s.includes("'''") && !/[\u0000-\u0008\u000b-\u001f\u007f]/.test(s) ? `${key} = '''\n${s.endsWith('\n') ? s : s + '\n'}'''\n` : `${key} = ${JSON.stringify(s)}\n`; }
// A helper file becomes Codex's helper definition. Codex cannot limit a helper's tools, so a read-only helper is told in words.
function helperToml(text) {
  const f = front(text); const name = f.fm.name; const tools = f.fm.tools || '';
  const pre = [];
  if (f.skills.length) pre.push(`Before you start, load and follow these skills: ${f.skills.map((s) => `$${s}`).join(', ')}.`);
  if (tools && !/\b(?:Write|Edit)\b/.test(tools)) pre.push('You are a read-only helper: do not create, change or delete any file, and do not run a command that does.');
  pre.push('Here you look with the shell: plain `rg`, `rg --files`, `cat` and `sed -n` are allowed and expected, one per call. You change files only with `apply_patch`. Hand back in the fixed format the skills describe, as your final message.');
  if (f.fm.voice) pre.push(`Your voice: ${f.fm.voice}`);
  const instr = toCodexWords(`${pre.length ? pre.join('\n') + '\n\n' : ''}${f.body.replace(/^\s+/, '')}`);
  return { name, text: `name = ${tomlString(name)}\ndescription = ${tomlString(toCodexWords(f.fm.description || name))}\n${tomlBlock('developer_instructions', instr)}` };
}

// The text of the personal /aether-lay-eggs for Codex: runs one script, prints what it prints.
function layEggsSkill(eggs) {
  return skillText('aether-lay-eggs', '🥚🐜🥚 Set up Aether in this project — one time, safe to run twice',
    `Aether is being set up in the folder this chat is in. Run exactly this one command, and print everything it prints, unchanged, inside one plain fenced block (write nothing before it):\n\n\`${eggs}\`\n\nThen write exactly one line: \`Aether's other commands are ready. Start a new chat in this folder before the next one.\`\n\nIf the command is not found, say exactly one sentence — "Aether's record-keeper is not installed on this machine, so nothing was set up." — and end the turn.\n`);
}

// path under <home> -> the text that is laid there. ctx: { here, colonyHome, launcher, withGuard, leafOf, listSource }
export function codexPlan(ctx) {
  const plan = {};
  const put = (rel, text) => { if (!CODEX_REL.test(rel)) throw new Error(`${rel} is not a place the Codex copy may write`); plan[rel] = text; };
  for (const rel of ctx.listSource(path.join(ctx.here, 'commands'))) {
    if (!/^aether-[a-z0-9-]+\.md$/.test(rel)) continue; const name = rel.replace(/\.md$/, '');
    put(`.agents/skills/${name}/SKILL.md`, commandSkill(name, fs.readFileSync(path.join(ctx.here, 'commands', rel), 'utf8'), ctx)); put(`.agents/skills/${name}/agents/openai.yaml`, explicitOnly);
  }
  for (const rel of ctx.listSource(path.join(ctx.here, 'skills'))) {
    const text = fs.readFileSync(path.join(ctx.here, 'skills', rel), 'utf8');
    put(`.agents/skills/${rel}`, rel.endsWith('/SKILL.md') ? plainSkill(text, ctx) : toCodexWords(text));
  }
  put('.agents/skills/aether-lay-eggs/SKILL.md', layEggsSkill(path.join(ctx.colonyHome, 'bin/aether-lay-eggs-codex'))); put('.agents/skills/aether-lay-eggs/agents/openai.yaml', explicitOnly);
  for (const rel of ctx.listSource(path.join(ctx.here, 'agents'))) {
    if (!rel.endsWith('.md')) continue; const body = fs.readFileSync(path.join(ctx.here, 'agents', rel), 'utf8');
    for (const src of [body, ctx.leafOf(body)]) { const h = helperToml(src); put(`.codex/agents/${h.name}.toml`, h.text); }
  }
  return plan;
}

// ---- hooks -------------------------------------------------------------------------------------------------------
const quoteLauncher = (l) => (/^[A-Za-z0-9_\/.-]+$/.test(l) ? l : `"${l}"`);
export function hookEntries(launcher) {
  const q = quoteLauncher(launcher); const cmd = (c, extra = {}) => ({ type: 'command', command: `${q} ${c}`, ...extra });
  return {
    SessionStart: [{ hooks: [cmd('card welcome --for codex')] }],
    PreToolUse: [{ matcher: 'Bash|apply_patch', hooks: [cmd('guard --for codex', { timeout: 10 })] }],
    SubagentStart: [{ hooks: [cmd('spawn hook start --for codex')] }],
    SubagentStop: [{ hooks: [cmd('spawn hook stop --for codex')] }],
  };
}
// Takes Aether's own hook entries out of a parsed hooks file (every event); anything else is untouched.
export function stripOurs(obj) {
  const h = obj && obj.hooks; if (!h || typeof h !== 'object' || Array.isArray(h)) return obj;
  for (const [event, entries] of Object.entries(h)) {
    if (!Array.isArray(entries)) continue;
    const kept = entries.map((e) => (e && Array.isArray(e.hooks) ? { ...e, hooks: e.hooks.filter((x) => !ours(x && x.command)) } : e)).filter((e) => !(e && Array.isArray(e.hooks) && e.hooks.length === 0));
    if (kept.length) h[event] = kept; else delete h[event];
  }
  return obj;
}
// existing text (or null) -> { text } or { refused: sentence }
export function mergeHooks(existing, launcher) {
  let obj = {}; if (existing !== null) { try { obj = JSON.parse(existing); } catch { return { refused: 'is not valid JSON' }; } if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { refused: 'is not a hooks file Aether can read' }; }
  if (obj.hooks !== undefined && (!obj.hooks || typeof obj.hooks !== 'object' || Array.isArray(obj.hooks))) return { refused: 'has a "hooks" entry that is not in the shape Codex reads' };
  stripOurs(obj); obj.hooks = obj.hooks || {};
  for (const [event, entries] of Object.entries(hookEntries(launcher))) obj.hooks[event] = [...(obj.hooks[event] || []), ...entries];
  return { text: JSON.stringify(obj, null, 2) + '\n' };
}

// ---- the record of what was laid ------------------------------------------------------------------------------
const manifestFile = (colonyHome) => path.join(colonyHome, 'codex-manifest.json');
export function readManifest(colonyHome) {
  try {
    const m = JSON.parse(fs.readFileSync(manifestFile(colonyHome), 'utf8'));
    if (m && typeof m === 'object' && m.files && typeof m.files === 'object' && !Array.isArray(m.files) && Object.entries(m.files).every(([k, v]) => CODEX_REL.test(k) && !k.split('/').includes('..') && typeof v === 'string' && /^[0-9a-f]{64}$/.test(v))) {
      const dirs = Array.isArray(m.made_dirs) ? m.made_dirs.filter((d) => typeof d === 'string' && MADE_DIR.test(d) && !d.split('/').includes('..')) : [];
      const hk = m.hooks && typeof m.hooks === 'object' && typeof m.hooks.written_sha === 'string' ? m.hooks : null;
      return { files: m.files, made_dirs: dirs, hooks: hk };
    }
  } catch { /* none yet */ }
  return { files: {}, made_dirs: [], hooks: null };
}
const regular = (f) => { try { const st = fs.lstatSync(f); return st.isFile() && !st.isSymbolicLink() ? fs.readFileSync(f, 'utf8') : st ? false : null; } catch { return null; } }; // text · false (there, not a plain file) · null (not there)
const tomlName = (text) => (/^name\s*=\s*"([^"]+)"/m.exec(text) || [])[1];

// Works out, without writing, what laying the Codex copy would do. `refused` is a plain sentence when nothing may be written.
export function decideCodex(ctx) {
  const { H, colonyHome } = ctx; const plan = codexPlan(ctx); const prev = readManifest(colonyHome); const next = {};
  const act = { lay: [], replace: [], same: [], remove: [], kept_edited: [], not_ours_left: [] }; const clashes = [];
  for (const [rel, text] of Object.entries(plan)) {
    const cur = regular(path.join(H, rel)); const want = sha256(text);
    if (cur === null) { act.lay.push(rel); next[rel] = want; }
    else if (cur === false) act.not_ours_left.push(rel);
    else if (cur === text) { act.same.push(rel); next[rel] = want; }
    else if (prev.files[rel] && sha256(cur) === prev.files[rel]) { act.replace.push(rel); next[rel] = want; }
    else if (prev.files[rel]) { act.kept_edited.push(rel); next[rel] = prev.files[rel]; }
    else { act.not_ours_left.push(rel); if (rel.startsWith('.codex/agents/')) clashes.push({ rel, name: tomlName(cur) || rel }); }
  }
  for (const [rel, h] of Object.entries(prev.files)) if (!(rel in plan)) { const cur = regular(path.join(H, rel)); if (cur === null) continue; if (typeof cur === 'string' && sha256(cur) === h) act.remove.push(rel); else act.kept_edited.push(rel); }
  // A helper file of someone else's (the older Go-era Aether's, for one) with the name of one of ours: two helpers with one name cannot both work.
  const ourNames = new Set(Object.entries(plan).filter(([r]) => r.startsWith('.codex/agents/')).map(([, t]) => tomlName(t))); const dir = path.join(H, '.codex/agents'); let names = []; try { names = fs.readdirSync(dir).sort(); } catch { /* none */ }
  for (const n of names) { const rel = `.codex/agents/${n}`; if (!n.endsWith('.toml') || rel in plan || rel in prev.files) continue; const cur = regular(path.join(dir, n)); if (typeof cur === 'string' && ourNames.has(tomlName(cur))) clashes.push({ rel, name: tomlName(cur) }); }
  const hooksCur = regular(path.join(H, HOOKS_REL)); let hooks = null; let refused = null;
  if (hooksCur === false) refused = `${path.join(H, HOOKS_REL)} is not a plain file, so Aether's hooks were not added`;
  else { const merged = mergeHooks(hooksCur, ctx.launcher); if (merged.refused) refused = `${path.join(H, HOOKS_REL)} ${merged.refused}, so it was left alone and nothing was changed`; else hooks = { cur: hooksCur, text: merged.text, changed: merged.text !== hooksCur }; }
  const places = [...Object.keys(plan), ...act.remove, ...act.kept_edited, HOOKS_REL];
  return { plan, prev, next, act, clashes, hooks, refused, places, wouldChange: !!(act.lay.length || act.replace.length || act.remove.length || (hooks && hooks.changed)) };
}

// Writes it. `back` is the restore folder (the hooks file's first original is kept there). Returns what was done.
export function applyCodex(ctx, d) {
  const { H, colonyHome, back } = ctx; const hooksFile = path.join(H, HOOKS_REL);
  const made = [...d.prev.made_dirs]; const mk = (dir) => { const parts = path.relative(H, dir).split(path.sep).filter(Boolean); for (let i = 1; i <= parts.length; i++) { const r = parts.slice(0, i).join('/'); if (!fs.existsSync(path.join(H, r))) { fs.mkdirSync(path.join(H, r)); if (!made.includes(r)) made.push(r); } } };
  let hk = d.prev.hooks;
  if (!hk) { // the first time: keep the hooks file as it was, byte for byte
    if (d.hooks.cur !== null) { const keep = path.join(back, 'codex-originals'); fs.mkdirSync(keep, { recursive: true }); const to = path.join(keep, 'hooks.json'); try { fs.copyFileSync(hooksFile, to, fs.constants.COPYFILE_EXCL); } catch (e) { if (e.code !== 'EEXIST') throw e; }
      hk = { existed: true, original_sha: sha256(d.hooks.cur), mode: (fs.statSync(hooksFile).mode & 0o777).toString(8), mtime: fs.statSync(hooksFile).mtimeMs }; } else hk = { existed: false };
  }
  const written = d.hooks.text; const edited = !!hk.edited || !!(d.prev.hooks && d.hooks.cur !== null && sha256(d.hooks.cur) !== d.prev.hooks.written_sha); // once he has changed the file, "put the original back" would lose his change: only our entries come out
  hk = { ...hk, written_sha: sha256(written), ...(edited ? { edited: true } : {}) };
  // folders first (each recorded when this install makes it), then the record, then the files
  for (const rel of [...d.act.lay, ...d.act.replace]) mk(path.dirname(path.join(H, rel))); if (d.hooks.changed) mk(path.dirname(hooksFile));
  const mtext = JSON.stringify({ about: 'Every file the Aether installer laid for Codex in the home folder, with its hash. An update replaces and removes exactly these, only while they are unchanged; the way-back script removes exactly these.', home: H, files: d.next, made_dirs: made, hooks: hk }, null, 2) + '\n'; if (regular(manifestFile(colonyHome)) !== mtext) ctx.writeWhole(manifestFile(colonyHome), mtext);
  for (const rel of [...d.act.lay, ...d.act.replace]) ctx.writeWhole(path.join(H, rel), d.plan[rel]);
  for (const rel of d.act.remove) { fs.unlinkSync(path.join(H, rel)); let dir = path.dirname(path.join(H, rel)); while (made.includes(path.relative(H, dir))) { try { fs.rmdirSync(dir); } catch { break; } dir = path.dirname(dir); } }
  if (d.hooks.changed) ctx.writeWhole(hooksFile, written, d.hooks.cur !== null ? fs.statSync(hooksFile).mode & 0o777 : 0o644);
  return { laid: d.act.lay.length, replaced: d.act.replace.length, unchanged: d.act.same.length, removed: d.act.remove, kept_changed_by_him: d.act.kept_edited, left_alone_not_ours: d.act.not_ours_left, hooks_file: hooksFile, hooks_changed: d.hooks.changed };
}

// Written beside the restore script and run by it. Self-contained (no import of this file).
export function cleanCodexText() { return `// Written by thin/install.mjs. Run by restore.sh before the program is removed: takes away the Codex copy of Aether's commands, helpers and hooks.
import * as fs from 'node:fs'; import * as path from 'node:path'; import { createHash } from 'node:crypto';
const [colonyHome, H, back] = process.argv.slice(2); let m = null;
try { m = JSON.parse(fs.readFileSync(path.join(colonyHome, 'codex-manifest.json'), 'utf8')); } catch { process.exit(0); }
const OK = ${CODEX_REL.toString()}; const OURS = new RegExp(${JSON.stringify(OURS_SOURCE)});
const sha = (x) => createHash('sha256').update(x).digest('hex');
const plainAt = (rel) => { let at = H; for (const part of rel.split('/')) { at = path.join(at, part); let st; try { st = fs.lstatSync(at); } catch { return null; } if (st.isSymbolicLink()) return null; } return fs.lstatSync(at).isFile() ? at : null; };
let gone = 0; const kept = [];
for (const [rel, h] of Object.entries(m.files || {})) { if (!OK.test(rel) || rel.split('/').includes('..')) continue; const f = plainAt(rel); if (!f) continue; if (sha(fs.readFileSync(f)) !== h) { kept.push(rel); continue; } fs.unlinkSync(f); gone++; }
// the hooks file: exactly as it was when nothing has changed it since; otherwise only Aether's own entries come out
const hk = m.hooks; const hf = plainAt('.codex/hooks.json');
if (hk && hf) {
  const cur = fs.readFileSync(hf);
  if (sha(cur) === hk.written_sha && !hk.edited) {
    if (!hk.existed) fs.unlinkSync(hf);
    else { const orig = path.join(back || '', 'codex-originals', 'hooks.json'); let ok = false; try { const bytes = fs.readFileSync(orig); if (sha(bytes) === hk.original_sha) { fs.writeFileSync(hf, bytes); if (hk.mode) fs.chmodSync(hf, parseInt(hk.mode, 8)); if (typeof hk.mtime === 'number') fs.utimesSync(hf, new Date(), new Date(hk.mtime)); ok = true; } } catch { /* fall through */ } if (!ok) kept.push('.codex/hooks.json (not put back exactly: the saved copy was missing)'); }
  } else {
    try { const obj = JSON.parse(cur.toString('utf8')); const h = obj && obj.hooks;
      if (h && typeof h === 'object' && !Array.isArray(h)) { for (const [ev, entries] of Object.entries(h)) { if (!Array.isArray(entries)) continue; const k = entries.map((e) => (e && Array.isArray(e.hooks) ? { ...e, hooks: e.hooks.filter((x) => !(typeof (x && x.command) === 'string' && OURS.test(x.command + ' '))) } : e)).filter((e) => !(e && Array.isArray(e.hooks) && e.hooks.length === 0)); if (k.length) h[ev] = k; else delete h[ev]; } if (!Object.keys(h).length) delete obj.hooks; }
      if (!Object.keys(obj).length && !hk.existed) fs.unlinkSync(hf); else fs.writeFileSync(hf, JSON.stringify(obj, null, 2) + '\\n');
    } catch { kept.push('.codex/hooks.json (changed by him and not readable, so left as it is)'); }
  }
}
for (const rel of [...(m.made_dirs || [])].reverse()) { if (typeof rel !== 'string' || rel.split('/').includes('..') || !/^(?:\\.agents|\\.codex)(?:\\/[A-Za-z0-9._-]+)*$/.test(rel)) continue; try { fs.rmdirSync(path.join(H, rel)); } catch { /* not empty (something of his is in it), or already gone */ } }
if (!kept.length) { fs.rmSync(path.join(colonyHome, 'codex-manifest.json'), { force: true }); if (!fs.existsSync(path.join(colonyHome, 'global-manifest.json'))) fs.rmSync(path.join(colonyHome, 'shipped-hashes.json'), { force: true }); }
console.log('Took away ' + gone + ' Codex Aether file(s).' + (kept.length ? ' Left in place: ' + kept.join(', ') : ''));
`; }
export const codexCleanLine = (colonyHome, back, H) => `[ -f ${JSON.stringify(path.join(back, 'remove-codex.mjs'))} ] && node ${JSON.stringify(path.join(back, 'remove-codex.mjs'))} ${JSON.stringify(colonyHome)} ${JSON.stringify(H)} ${JSON.stringify(back)} || true`;
