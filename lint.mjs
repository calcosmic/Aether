#!/usr/bin/env node
// Reads every `colony …` call written in the instruction files (commands, playbooks, agents, skills) and
// fails if one names a verb, a sub-verb, a card or a flag the program does not know. An unknown flag is
// never rejected by the program itself (it is stored), so without this check a mistyped flag would be
// silently ignored for ever.
// What "known" means: verbs and cards are asked of the built program; sub-verbs and flags are the ones
// the program's source actually reads (checked across the whole program, not verb by verb).
import * as fs from 'node:fs';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const BIN = path.join(here, 'bin', 'colony.mjs');

export function known() {
  const help = spawnSync('node', [BIN, 'help'], { encoding: 'utf8' }).stdout;
  const verbs = new Set(/^Verbs: (.*)$/m.exec(help)[1].split(', ')); verbs.add('precommit'); verbs.add('help');
  const src = fs.readdirSync(path.join(here, 'src')).filter((f) => f.endsWith('.ts')).map((f) => fs.readFileSync(path.join(here, 'src', f), 'utf8')).join('\n');
  const flags = new Set(['json', 'project']); const subs = new Set();
  for (const m of src.matchAll(/flags\.([A-Za-z_]\w*)/g)) flags.add(m[1]);
  for (const m of src.matchAll(/flags\[['"]([^'"]+)['"]\]/g)) flags.add(m[1]);
  for (const m of src.matchAll(/\bsub === '([a-z-]+)'/g)) subs.add(m[1]);
  const bool = /const BOOL[^=]*= new Set\(\[([\s\S]*?)\]\)/.exec(src); if (bool) for (const m of bool[1].matchAll(/'([^']+)'/g)) flags.add(m[1]); // yes/no flags the program declares
  subs.add('rebuild'); // `context rebuild`: the one verb whose fixed word the source does not compare
  for (const m of src.matchAll(/\[((?:'[a-z-]+',?\s*)+)\]\.includes\(sub\)/g)) for (const x of m[1].matchAll(/'([a-z-]+)'/g)) subs.add(x[1]);
  const reads = /const READS[^=]*= \{([\s\S]*?)\};/.exec(src); if (reads) for (const m of reads[1].matchAll(/'([a-z-]+)'/g)) subs.add(m[1]);
  const cardCache = new Map();
  const card = (name) => { if (!cardCache.has(name)) { const r = spawnSync('node', [BIN, 'card', name, '--json'], { encoding: 'utf8', cwd: path.join(here, 'test', 'fixtures', 'hub') }); let ok = false; try { ok = JSON.parse(r.stdout).ok === true; } catch { /* unknown */ } cardCache.set(name, ok); } return cardCache.get(name); };
  return { verbs, flags, subs, card };
}
// Verbs whose first word is data, not a sub-verb.
const NO_SUB = new Set(['setup', 'playbook', 'brief', 'pause', 'resume', 'seal', 'entomb', 'adopt', 'doctor', 'next', 'history', 'statusline', 'guard', 'precommit', 'help']);
// A debate or decision is recorded with whatever labelled fields its playbook gives it; by contract those extra flags are kept as data.
const FREE_FORM = new Set(['decision add']);
const SHORT = new Set(['a', 't', 'p']);

export function invocations(text) {
  const found = [];
  const scan = (chunk, line) => {
    // Quoted text is blanked first (it is data, not commands); then the line is cut wherever a new command can
    // start (| && || ; $( and brackets), and a piece counts only if it begins with the word colony — so a
    // sentence that merely contains the word is not read as a call.
    const bare = chunk.replace(/"(?:[^"\\$]|\\.)*"|'[^']*'/g, ' Q ');
    const before = found.length; const joined = /;/.test(bare);
    for (const piece of bare.split(/&&|\|\||[|;()]|\$\(/)) {
      const m = /^\s*(?:\$ )?(?:[A-Za-z_]\w*=\S*\s+)*colony[ \t]+([a-z][a-z-]*)(.*)$/.exec(piece); if (!m) continue;
      let rest = m[2]; if (m[1] === 'check') rest = rest.replace(/\s--\s.*$/, ' ');
      rest = rest.replace(/<<-?\s*\S+.*$/, ' ').split(/\s(?:>|2>)/)[0].replace(/[\]}.,:]+\s*$/, '');
      found.push({ verb: m[1], words: rest.trim().split(/\s+/).filter(Boolean), line, raw: `colony ${m[1]}${m[2]}`.trim() });
    }
    if (joined && found.length - before > 1) for (const f of found.slice(before)) f.joined = true; // two colony calls glued with ; in one shell command
  };
  let inFence = false;
  text.split('\n').forEach((l, i) => {
    if (/^\s*(```|~~~)/.test(l)) { inFence = !inFence; return; }
    if (inFence) scan(l, i + 1); else for (const m of l.matchAll(/`([^`]*\bcolony [^`]*)`/g)) scan(m[1], i + 1);
  });
  return found;
}
// The only shell grants a command file may carry: narrow looks that change nothing.
export const READ_ONLY_GRANTS = ['colony card', 'colony statusline', 'colony scan', 'git log', 'git ls-files', 'git diff', 'git status', 'ls'];
// Every entry of a file's "allowed-tools" front matter, whichever way it is written: one line with commas, an inline
// [a, b] list, or a "- item" list on the lines below; quoted or not; Unix or Windows line ends.
export function grants(text) {
  const t = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'); const fm = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(t); if (!fm) return [];
  const lines = fm[1].split('\n'); const out = [];
  const unquote = (x) => { const v = x.trim(); return (v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")) ? v.slice(1, -1).trim() : v; };
  // Entries are separated by commas or spaces; either one inside brackets belongs to the entry, as in Bash(git log:*).
  const split = (v) => { const parts = []; let depth = 0; let cur = ''; for (const ch of v) { if (ch === '(') depth++; else if (ch === ')') depth = Math.max(0, depth - 1); if ((ch === ',' || /\s/.test(ch)) && depth === 0) { parts.push(cur); cur = ''; } else cur += ch; } parts.push(cur); return parts.map(unquote).filter(Boolean); };
  for (let i = 0; i < lines.length; i++) {
    const m = /^(?:allowed-tools|allowed_tools|allowedTools)[ \t]*:(.*)$/i.exec(lines[i]); if (!m) continue;
    let v = unquote(m[1]); if (v.startsWith('[') && v.endsWith(']')) v = v.slice(1, -1);
    if (v) out.push(...split(v));
    else for (let j = i + 1; j < lines.length && /^\s*(-\s+.*)?$/.test(lines[j]); j++) { const item = /^\s*-\s+(.*)$/.exec(lines[j]); if (item) out.push(...split(unquote(item[1]))); }
  }
  return out;
}
// Fails closed. An entry passes only if it is exactly a known tool name, or a shell grant whose fixed text is one of
// the looks on the list (optionally followed by more fixed words). Anything else — and anything that mentions Bash
// without being such a grant — is reported.
export const KNOWN_TOOLS = ['Read', 'Glob', 'Grep', 'Agent', 'Task', 'Write', 'Edit', 'MultiEdit', 'NotebookEdit', 'AskUserQuestion', 'TodoWrite', 'WebSearch', 'WebFetch', 'Skill'];
export function grantOk(g) {
  const e = String(g).trim(); if (!/bash/i.test(e)) return KNOWN_TOOLS.includes(e);
  const inner = /^Bash\(([^()]*)\)$/.exec(e); if (!inner) return false; // bare Bash, Bash glued to something else, or a form this check cannot read
  let p = inner[1].replace(/\s+/g, ' ').trim(); if (p.endsWith(':*')) p = p.slice(0, -2) + ' *';
  const star = p.indexOf('*'); const fixed = (star < 0 ? p : p.slice(0, star)).trim();
  if (star >= 0 && star < p.length - 1) return false; // a "*" in the middle could stand for anything
  if (star > 0 && p[star - 1] !== ' ') return false; // "ls*" would also cover lsof and the like
  return READ_ONLY_GRANTS.some((ok) => fixed === ok || (fixed.startsWith(ok + ' ') && !/[;&|`$<>(){}\n]/.test(fixed)));
}
// Free text (the owner's words, a helper's words, anything read from a record) is never typed into a command line:
// it is written to a file under .colony/inbox/ with the Write tool and passed as @file. So a `colony …` call shown
// with a quoted <placeholder> is reported, unless the placeholder only stands for a name, an id or a number.
const ID_WORDS = /^(?:(?:(?:your|ant|scout|watcher|oracle|child|sage|chronicler)[ _-])?name|child|ids?|chamber|first|second|name or number|n|number|count|tools|type|caste|emoji|phase|date|lens|swarm[ _]id|limit|since|T|D|N)$/i;
export function freeText(text) {
  const found = []; let inFence = false;
  const scan = (chunk, line) => {
    if (!/(^|[^\w.\/-])colony [a-z]/.test(chunk)) return;
    for (const q of chunk.matchAll(/"([^"\n]*)"|'([^'\n]*)'/g)) for (const m of (q[1] ?? q[2]).matchAll(/<([^<>]{1,120})>|\{([^{}]{1,120})\}/g)) { const w = (m[1] ?? m[2]).trim(); if (!ID_WORDS.test(w)) found.push({ line, placeholder: w }); }
  };
  text.split('\n').forEach((l, i) => { if (/^\s*(```|~~~)/.test(l)) { inFence = !inFence; return; } if (inFence) scan(l, i + 1); else for (const m of l.matchAll(/`([^`]*\bcolony [^`]*)`/g)) scan(m[1], i + 1); });
  return found;
}
// Files allowed to show free text typed into a command, with how many places each. Empty since the merge: every
// instruction file passes the words as @file, and any new place is reported. The list may only shrink.
export const FREE_TEXT_WAITING = {};
export function lint(dirs) {
  const k = known(); const problems = []; let calls = 0; let files = 0;
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(md|json|txt)$/.test(e.name)) { files++; check(p); } } };
  const check = (file) => {
    // A command file's own "allowed-tools" is a permission grant for that turn. Only the narrow read-only looks on
    // READ_ONLY_GRANTS may be granted to the shell; every other shell grant is reported.
    for (const g of grants(fs.readFileSync(file, 'utf8'))) if (!grantOk(g)) problems.push(`${path.relative(here, file)}:frontmatter  grant "${g}" would let a command run without the owner being asked`);
    { const rel = path.relative(here, file); const ft = freeText(fs.readFileSync(file, 'utf8')); const allowed = FREE_TEXT_WAITING[rel] || 0;
      if (ft.length > allowed) for (const x of ft) problems.push(`${rel}:${x.line}  free text "<${x.placeholder}>" is typed into a command: write it to .colony/inbox/<name>.txt and pass @.colony/inbox/<name>.txt`);
      else if (ft.length < allowed) problems.push(`${rel}:waiting-list  has ${ft.length} such place(s) now, not ${allowed}: lower its number in FREE_TEXT_WAITING`); }
    for (const inv of invocations(fs.readFileSync(file, 'utf8'))) {
      calls++; const where = `${path.relative(here, file)}:${inv.line}`; const bad = (why) => problems.push(`${where}  ${why}  ←  ${inv.raw.slice(0, 110)}`);
      if (inv.joined) bad('every colony call is its own command: never join two with ;');
      if (!k.verbs.has(inv.verb)) { bad(`unknown verb "${inv.verb}"`); continue; }
      const first = inv.words[0]; const plain = first && /^[a-z][a-z-]*$/.test(first);
      if (inv.verb === 'card') { if (plain && !k.card(first)) bad(`unknown card "${first}"`); }
      else if (!NO_SUB.has(inv.verb) && plain && !k.subs.has(first)) bad(`unknown sub-verb "${inv.verb} ${first}"`);
      if (inv.verb === 'check' && plain && !['plan', 'run', 'list'].includes(first)) bad(`unknown sub-verb "check ${first}"`);
      if (inv.verb === 'check' && first && first.startsWith('-')) bad('the word plan, run or list comes straight after "check"');
      if (inv.verb === 'check' && first === 'run' && (/\s--(\s|$)/.test(inv.raw) || inv.words.some((w) => w === '--' || w === '--cwd' || w === '--label'))) bad('colony check run takes no command of its own: use --all or --only <label>');
      for (const w of inv.words) {
        if (FREE_FORM.has(`${inv.verb} ${first}`)) continue;
        const long = /^--([a-z][a-z0-9-]*)(?:=.*)?$/.exec(w); if (long && !k.flags.has(long[1]) && !k.flags.has(long[1].replace(/-/g, '_'))) bad(`unknown flag --${long[1]}`);
        const short = /^-([a-zA-Z])$/.exec(w); if (short && !SHORT.has(short[1])) bad(`unknown short flag -${short[1]}`);
      }
    }
  };
  for (const d of dirs) if (fs.existsSync(d)) walk(d);
  return { files, calls, problems };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dirs = process.argv.slice(2).length ? process.argv.slice(2).map((d) => path.resolve(d)) : ['commands', 'playbooks', 'agents', 'skills'].map((d) => path.join(here, d));
  const r = lint(dirs); for (const p of r.problems) console.log(p);
  console.log(`${r.problems.length ? '✖' : '✔'} ${r.calls} colony calls in ${r.files} files, ${r.problems.length} not understood by the program`);
  process.exit(r.problems.length ? 1 : 0);
}
