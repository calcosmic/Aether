// Helpers (ants): names, caste emoji, who sent whom, and the 4 / 2 / none limits.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Args, str, num, list, csv, extra, now, readFile, readJson, writeJson, readStdin, cut, safeUnder, home } from './util.ts';
import { Colony, phaseAt, phaseNo, currentPhase, phases } from './store.ts';
import { ensure, brief } from './core.ts';
import { addLesson, phaseGraves } from './memory.ts';

export const CASTES: Record<string, [string, string[]]> = {
  queen: ['👑', ['Queen']],
  builder: ['🔨', ['Chip', 'Hammer', 'Forge', 'Mason', 'Brick', 'Anvil', 'Weld', 'Bolt']],
  watcher: ['👁️', ['Vigil', 'Sentinel', 'Guard', 'Keen', 'Sharp', 'Hawk', 'Watch', 'Alert']],
  scout: ['🔍', ['Swift', 'Dash', 'Ranger', 'Track', 'Seek', 'Path', 'Roam', 'Quest']],
  colonizer: ['🗺️', ['Pioneer', 'Map', 'Chart', 'Venture', 'Explore', 'Compass', 'Atlas', 'Trek']],
  surveyor: ['📊', ['Chart', 'Plot', 'Survey', 'Compass', 'Atlas', 'Sextant', 'Contour', 'Meridian']],
  architect: ['🏛️', ['Blueprint', 'Draft', 'Design', 'Plan', 'Schema', 'Frame', 'Sketch', 'Model']],
  chaos: ['🎲', ['Probe', 'Stress', 'Shake', 'Twist', 'Snap', 'Breach', 'Surge', 'Jolt']],
  archaeologist: ['🏺', ['Relic', 'Fossil', 'Dig', 'Shard', 'Epoch', 'Strata', 'Lore', 'Glyph']],
  oracle: ['🔮', ['Sage', 'Seer', 'Vision', 'Augur', 'Mystic', 'Sibyl', 'Delph', 'Pythia']],
  'route-setter': ['📋', ['Route', 'Trail', 'Waypoint', 'Course', 'Cairn', 'Marker', 'Stride', 'Beacon']],
  ambassador: ['🔌', ['Bridge', 'Connect', 'Link', 'Diplomat', 'Protocol', 'Network', 'Port', 'Socket']],
  auditor: ['👥', ['Review', 'Inspect', 'Exam', 'Scrutin', 'Verify', 'Check', 'Audit', 'Assess']],
  chronicler: ['📝', ['Record', 'Write', 'Document', 'Chronicle', 'Scribe', 'Archive', 'Script', 'Ledger']],
  gatekeeper: ['📦', ['Guard', 'Protect', 'Secure', 'Shield', 'Defend', 'Bar', 'Gate', 'Checkpoint']],
  includer: ['♿', ['Access', 'Include', 'Open', 'Welcome', 'Reach', 'Universal', 'Equal', 'A11y']],
  keeper: ['📚', ['Archive', 'Store', 'Curate', 'Preserve', 'Guard', 'Keep', 'Hold', 'Save']],
  measurer: ['⚡', ['Metric', 'Gauge', 'Scale', 'Measure', 'Benchmark', 'Track', 'Count', 'Meter']],
  probe: ['🧪', ['Test', 'Probe', 'Excavat', 'Uncover', 'Edge', 'Mutant', 'Trial', 'Check']],
  tracker: ['🐛', ['Track', 'Trace', 'Debug', 'Hunt', 'Follow', 'Trail', 'Find', 'Seek']],
  weaver: ['🔄', ['Weave', 'Knit', 'Spin', 'Twine', 'Transform', 'Mend', 'Loom', 'Thread']],
  dreamer: ['💭', ['Muse', 'Reverie', 'Drift', 'Wander', 'Haze', 'Lull', 'Moon', 'Dusk']],
  sage: ['📜', ['Elder', 'Wise', 'Trend', 'Ponder', 'Reckon', 'Lumen', 'Canon', 'Scroll']],
  porter: ['🚚', ['Carry', 'Haul', 'Cargo', 'Freight', 'Parcel', 'Crate', 'Ferry', 'Dock']],
  medic: ['🩹', ['Mend', 'Salve', 'Stitch', 'Tonic', 'Balm', 'Splint', 'Remedy', 'Pulse']],
  advocate: ['🗣️', ['Champion', 'Herald', 'Patron', 'Backer', 'Ally', 'Voice', 'Banner', 'Plea']],
  challenger: ['⚔️', ['Rival', 'Doubt', 'Counter', 'Thorn', 'Skeptic', 'Foil', 'Gadfly', 'Probe']],
  critic: ['🧐', ['Critique', 'Judge', 'Appraise', 'Rubric', 'Grade', 'Verdict', 'Marker', 'Tally']],
  fixer: ['🔧', ['Patch', 'Wrench', 'Rivet', 'Solder', 'Tinker', 'Shim', 'Splice', 'Clamp']],
};
const PLAIN = ['Ant', 'Worker', 'Drone', 'Toiler', 'Marcher', 'Runner', 'Carrier', 'Helper'];
export const casteKey = (s: string): string => { const k = String(s || 'builder').toLowerCase().replace(/^aether-/, '').replace(/-leaf$/, '').replace(/[_ ]/g, '-'); return k === 'routesetter' ? 'route-setter' : k.startsWith('surveyor') ? 'surveyor' : k.replace(/^council-/, ''); };
// The helper definition a caste is sent as: the three council roles live under a council- name.
export const agentFor = (raw: string, leaf: boolean): string => { const k = String(raw || 'builder').toLowerCase().replace(/^aether-/, '').replace(/-leaf$/, '').replace(/[_ ]/g, '-'); return `aether-${k === 'advocate' || k === 'challenger' ? 'council-' + k : k === 'routesetter' ? 'route-setter' : k}${leaf ? '-leaf' : ''}`; };
export const emoji = (caste: string): string => (CASTES[casteKey(caste)] ? CASTES[casteKey(caste)][0] + '🐜' : '🐜');
export const icon = (caste: string): string => CASTES[casteKey(caste)]?.[0] || '🐜';
// Queen is depth 1 and may have 4 out at once; her helpers (depth 2) may send 2 in total; theirs (depth 3) none.
export const LIMITS: Record<number, number> = { 1: 4, 2: 2, 3: 0 };
export const QUEEN = 'Queen';
export const NAME_OK = /^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/;

export interface Spawn { name: string; caste: string; label: string; parent: string; depth: number; task: string; task_id?: string; phase_key?: string; model?: string; at: string; closed?: any; children: string[] }
export function spawnState(c: Colony): Spawn[] {
  const map = new Map<string, Spawn>();
  for (const line of readFile(c.p('spawns.jsonl')).split('\n')) {
    if (!line) continue; let e: any; try { e = JSON.parse(line); } catch { continue; }
    if (e.t === 'open') map.set(e.name, { ...e, label: `${emoji(e.caste)} ${e.name}`, children: [] });
    else if (e.t === 'close' && map.has(e.name)) map.get(e.name)!.closed = e;
  }
  for (const s of map.values()) if (map.has(s.parent)) map.get(s.parent)!.children.push(s.name);
  return [...map.values()];
}
const isOut = (s: Spawn): boolean => !s.closed && Date.parse(now()) - Date.parse(s.at) < 3 * 3600 * 1000;
export const helpersOut = (c: Colony): Spawn[] => spawnState(c).filter(isOut);
function appendSpawn(c: Colony, e: any): void { fs.mkdirSync(c.dir, { recursive: true }); fs.appendFileSync(c.p('spawns.jsonl'), JSON.stringify(e) + '\n'); c.touched.push('spawns.jsonl'); }
export function makeName(caste: string, taken: Set<string>): string {
  const words = CASTES[casteKey(caste)]?.[1] || PLAIN;
  for (let i = 0; i < 400; i++) { const n = `${words[Math.floor(Math.random() * words.length)]}-${Math.floor(Math.random() * 99) + 1}`; if (!taken.has(n)) { taken.add(n); return n; } }
  const n = `${words[0]}-${taken.size + 100}`; taken.add(n); return n;
}
export const resultLine = (s: Spawn): string => {
  const cl = s.closed || {}; const what = cut(cl.summary || s.task || 'work', 60); const tools = cl.tools !== undefined && cl.tools !== null ? `${cl.tools} tools` : '';
  return cl.outcome === 'fail' ? `${icon(s.caste)} ${s.name}: ${what} ✗ (${[cl.reason && cut(cl.reason, 60), tools && `after ${tools}`].filter(Boolean).join(' ') || 'failed'})` : `${icon(s.caste)} ${s.name}: ${what}${tools ? ` (${tools})` : ''} ✓`;
};
// The helpers that belong to one phase's build: opened for that phase, and not before it started. (A helper
// sent while the phase was merely next in line, by a bug hunt or a research run, is not part of its build.)
export function phaseSpawns(c: Colony, phaseKey: string): Spawn[] {
  const started = phases(c).find((p: any) => p.key === phaseKey)?.started?.at; const from = started ? Date.parse(started) : NaN;
  return spawnState(c).filter((s) => s.phase_key === phaseKey && (Number.isNaN(from) || !(Date.parse(s.at) < from)));
}
export function treeText(c: Colony, phaseKey?: string | null): { lines: string[]; items: Spawn[] } {
  const all = phaseKey ? phaseSpawns(c, phaseKey) : spawnState(c); const names = new Set(all.map((s) => s.name)); const lines: string[] = ['👑🐜 Queen'];
  const draw = (s: Spawn, prefix: string, last: boolean) => {
    const mark = s.closed ? (s.closed.outcome === 'fail' ? '✗' : '✓') : '… out';
    lines.push(`${prefix}${last ? '└─' : '├─'} ${s.label}${s.model ? ` [${s.model}]` : ''}  ${cut(s.task || '', 38)} ${mark}`);
    const kids = all.filter((k) => k.parent === s.name); kids.forEach((k, i) => draw(k, prefix + (last ? '   ' : '│  '), i === kids.length - 1));
  };
  const roots = all.filter((s) => s.parent === QUEEN || !names.has(s.parent)); roots.forEach((s, i) => draw(s, '', i === roots.length - 1));
  return { lines, items: all };
}

export function spawn(c: Colony, a: Args): any {
  const sub = a.pos[0]; const caste = casteKey(str(a.flags.caste, a.pos[1] || 'builder'));
  if (sub === 'name') { const taken = new Set(spawnState(c).map((s) => s.name)); return { caste, emoji: emoji(caste), names: Array.from({ length: num(a.flags.count, 1)! }, () => makeName(caste, taken)) }; }
  if (sub === 'tree') {
    const ph = a.flags.all ? null : phaseAt(c, num(a.flags.phase)); const t = treeText(c, a.flags.all ? null : ph?.key ?? null); const closed = t.items.filter((s) => s.closed);
    return { tree: t.items.map((s) => ({ name: s.name, caste: s.caste, parent: s.parent, depth: s.depth, task: s.task, outcome: s.closed?.outcome || 'out' })), text: t.lines.join('\n'), total: t.items.length,
      passed: closed.filter((s) => s.closed.outcome !== 'fail').length, failed: closed.filter((s) => s.closed.outcome === 'fail').length, out: t.items.length - closed.length };
  }
  if (sub === 'hook') return spawnHook(c, a.pos[1]);
  ensure(c); const all = spawnState(c);
  if (sub === 'open') {
    if (a.flags.swarm) {
      // A wide sweep: many cheap read-only helpers at once. They are leaves and are counted apart from the 4 / 2 nesting budget.
      const n = Math.min(40, Math.max(1, num(a.flags.swarm, 1)!)); const taken = new Set(all.map((s) => s.name)); const swarm_id = `swarm-${Date.parse(now()).toString(36)}`; const ph = phaseAt(c, num(a.flags.phase)); const model = str(a.flags.model) || modelOf(c, agentFor(str(a.flags.caste, 'scout'), false)); const task = str(a.flags.task);
      const helpers = Array.from({ length: n }, () => { const name = makeName(caste, taken); appendSpawn(c, { t: 'open', name, caste, parent: QUEEN, depth: 2, swarm: swarm_id, task, phase_key: ph?.key, model, at: now() }); return { name, label: `${emoji(caste)} ${name}`, agent: agentFor(str(a.flags.caste, 'scout'), true), line: `${icon(caste)} ${name}${model ? ` [${model}]` : ''}: ${cut(task || 'sweep', 50)}` }; });
      c.commit('spawn open', `Queen sent a swarm of ${n} ${caste} helpers: ${task}`);
      return { granted: true, swarm_id, count: n, summary: `🐜 Swarm of ${n} ${caste}s sent`, caste, emoji: emoji(caste), leaf: true, helpers, line: `──── ${emoji(caste)} Spawning ${n} ${caste[0].toUpperCase() + caste.slice(1)}s in parallel ────` };
    }
    const parentName = str(a.flags.parent, QUEEN); const parent = all.find((s) => s.name === parentName); const parentDepth = parentName === QUEEN ? 1 : parent ? parent.depth : 2;
    const limit = (parent as any)?.swarm ? 0 : LIMITS[parentDepth] ?? 0; const used = parentName === QUEEN ? all.filter((s) => s.parent === QUEEN && isOut(s) && !(s as any).swarm).length : all.filter((s) => s.parent === parentName).length;
    if (used >= limit) {
      const reason = parentDepth === 1 ? 'four helpers are already out — wait for one to hand back' : 'do it yourself';
      c.commit('spawn open', `${parentName} asked for a ${caste}: not granted (${reason})`);
      return { granted: false, reason, parent: parentName, depth: parentDepth + 1, budget_left: 0, parent_budget_left: 0, line: `🐜 ${parentName}: no helper budget left — ${reason}` };
    }
    // A helper belongs to a phase only when one was named or the phase is being built: scouts and planners sent while the
    // plan is still being drawn up are not part of any phase's build (they once showed up in the build's family tree and totals).
    const phAt = phaseAt(c, num(a.flags.phase)); const planning = ['scout', 'route-setter', 'route_setter'].includes(caste) && parentName === QUEEN && a.flags.phase === undefined && !a.flags['task-id'] && !!phAt && !phAt.started; const ph = planning ? null : phAt; const taskId = str(a.flags['task-id']); const reserved = taskId && casteKey(ph?.castes?.[taskId] || 'builder') === casteKey(caste) && ph?.names?.[taskId]; // the plan's name is kept only when the helper sent is the type the plan drew: an Auditor is never called by a Builder's name
    // A name is only ever a name: it is shown on screen and becomes a file name, so anything but plain letters, digits, _ . - is replaced by a made one.
    const taken = new Set(all.map((s) => s.name)); const given = [str(a.flags.name), reserved && !taken.has(reserved) ? reserved : ''].find((n) => typeof n === 'string' && NAME_OK.test(n)); const name = given || makeName(caste, taken);
    const depth = parentDepth + 1; const task = str(a.flags.task, str(a.flags.reason)); const model = str(a.flags.model) || modelOf(c, agentFor(str(a.flags.caste, a.pos[1] || 'builder'), false));
    appendSpawn(c, { t: 'open', name, caste, parent: parentName, depth, task, task_id: taskId || undefined, phase_key: ph?.key, model, at: now(), extra: extra(a.flags, ['caste', 'parent', 'task', 'task-id', 'name', 'phase', 'model', 'reason']) });
    // What this helper is being handed, kept as it stands at this moment, so "what reached Hammer-42" can be answered later
    // from a record instead of from a packet drawn afresh (which would hold notes and lessons that arrived afterwards).
    try { const b = brief(c, { pos: [], flags: { for: name, ...(ph ? { phase: String(phaseNo(c, ph)) } : {}), ...(taskId ? { task: taskId } : {}) }, rest: [] }); const dest = NAME_OK.test(name) ? safeUnder(c.dir, `briefs/${name}.txt`) : null; if (dest) { fs.mkdirSync(path.dirname(dest), { recursive: true }); if (safeUnder(c.dir, `briefs/${name}.txt`) === dest) fs.writeFileSync(dest, `Sent: ${now()}\n\n${b.text}\n`); } } catch { /* the record is a convenience: sending the helper never waits on it */ }
    c.commit('spawn open', `${parentName} sent ${name} (${caste}): ${task}`);
    const label = `${emoji(caste)} ${name}`; const leaf = (LIMITS[depth] ?? 0) === 0;
    const line = parentName === QUEEN ? `──── ${emoji(caste)} Spawning ${name}${model ? ` [${model}]` : ''} — ${cut(task || caste + ' work', 50)} ────` : `🐜 Spawning ${name} for ${cut(str(a.flags.reason, task) || 'a sub-task', 60)}`;
    // A helper sent at a task where one failed before is named in a caution line, printed with its spawn line.
    const ti = ph && taskId ? Number(taskId.split('.')[1]) - 1 : -1; const gs = ph && ti >= 0 ? phaseGraves(c, ph, ti) : []; const caution = gs.length ? `⚰️ Graveyard caution for ${name}: ${gs.slice(0, 4).map((g: any) => `${cut(g.file, 80)} (${g.severity})`).join(', ')}` : null;
    // One quiet line in the helper type's own voice, under the first spawn line of that type in a phase (never repeated for each of four builders).
    const voice = parentName === QUEEN ? voiceOf(c, agentFor(str(a.flags.caste, a.pos[1] || 'builder'), leaf)) : undefined; const first = !all.some((x) => x.caste === caste && x.phase_key === ph?.key && x.parent === QUEEN);
    const said = voice && first ? `   ${name}: “${voice}”` : null; const spawnLine = said ? `${line}\n${said}` : line;
    return { granted: true, name, caste, emoji: emoji(caste), label, depth, parent: parentName, budget_left: LIMITS[depth] ?? 0, parent_budget_left: limit - used - 1, leaf, agent: agentFor(str(a.flags.caste, a.pos[1] || 'builder'), leaf), model: model || null, voice: voice || null, line: caution ? `${caution}\n${spawnLine}` : spawnLine, caution, graves: gs.map((g: any) => ({ file: g.file, severity: g.severity, what: g.what, why: g.why, helper: g.helper })) };
  }
  if (sub === 'close') {
    const name = a.pos[1] || str(a.flags.name); let s = all.find((x) => x.name === name);
    if (!s) { appendSpawn(c, { t: 'open', name, caste, parent: QUEEN, depth: 2, task: str(a.flags.summary), at: now(), unannounced: true }); s = { name, caste, label: `${emoji(caste)} ${name}`, parent: QUEEN, depth: 2, task: str(a.flags.summary), at: now(), children: [] }; }
    const cl = { t: 'close', name, outcome: a.flags.fail || /^(fail|block)/.test(str(a.flags.status)) ? 'fail' : 'ok', summary: str(a.flags.summary), tools: num(a.flags.tools) ?? null, reason: str(a.flags.reason) || (/^block/.test(str(a.flags.status)) ? 'blocked' : ''), files: csv(a.flags.files), handover: cut(str(a.flags.handover), 1500) || undefined, at: now(), extra: extra(a.flags, ['ok', 'fail', 'status', 'summary', 'tools', 'reason', 'learned', 'advice', 'files', 'handover', 'name', 'caste']) };
    appendSpawn(c, cl); s.closed = cl;
    const lessons = list(a.flags.learned).filter(Boolean).map((t) => addLesson(c, t, { source: `helper:${name}`, phase: s!.phase_key }).lesson);
    // The Critic's advice for the next phase is kept as a lesson of its own kind (never from any other helper), so the finish screen can offer it for the owner's tick.
    if (s.caste === 'critic') for (const t of list(a.flags.advice).filter(Boolean)) lessons.push(addLesson(c, cut(t, 300), { source: `helper:${name}`, phase: s.phase_key, category: 'critic advice' }).lesson);
    c.commit('spawn close', `${name} handed back: ${cl.outcome}${cl.summary ? ' — ' + cl.summary : ''}`);
    return { name, outcome: cl.outcome, line: resultLine(s), lessons: lessons.map((l: any) => ({ id: l.id, text: l.text })), says: 'this is the helper\'s own account, not a measurement' };
  }
  return { ok: false, reason: `unknown spawn verb: ${sub}` };
}

// The model tag shown beside a helper's name (display only): what that helper type's own definition file asks for.
// Claude Code does the routing from the same line; when the file names none ("inherit") no tag is shown.
// The short line in a helper type's own voice, from its definition file (display only: it changes nothing a helper does).
// A helper type's front matter, from the copy of the shipped definitions kept with the program (the helper files themselves live
// once in the home .claude folder, where this program does not look). A -leaf copy has the same voice and model as its type.
function agentHead(agent: string): string { const f = safeUnder(path.join(home(), 'assets'), `agents/${agent.replace(/-leaf$/, '')}.md`); return f ? readFile(f).split(/^---\s*$/m)[1] || '' : ''; }
function voiceOf(c: Colony, agent: string): string | undefined {
  const m = /^voice:\s*"([^"\n]{1,80})"\s*$/m.exec(agentHead(agent)); return m ? m[1].replace(/[\u0000-\u001f<>]/g, '') : undefined;
}
function modelOf(c: Colony, agent: string): string | undefined {
  const m = /^model:\s*["']?([A-Za-z0-9._-]+)/m.exec(agentHead(agent)); return m && m[1] !== 'inherit' ? m[1] : undefined;
}
// What a helper's work cost, MEASURED from the record Claude Code itself keeps of that helper (never the helper's say):
// tokens it read fresh, tokens it wrote, and how many tool calls it made. One line per helper in .colony/spend.jsonl.
// Read-only, and only ever the helper's own record under Claude Code's projects folder. Shown on request (card spend).
function measureSpend(c: Colony, input: any, id: string): void {
  const main = String(input.transcript_path || ''); const file = String(input.agent_transcript_path || (main && id ? path.join(path.dirname(main), String(input.session_id || path.basename(main, '.jsonl')), 'subagents', `agent-${id}.jsonl`) : ''));
  if (!file || !/[\\/]\.claude[\\/]projects[\\/]/.test(file) || !fs.existsSync(file) || fs.statSync(file).size > 50 * 1024 * 1024) return;
  const usage = new Map<string, any>(); let tools = 0; let name = ''; let n = 0;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) { if (!line) continue; let r: any; try { r = JSON.parse(line); } catch { continue; } const m = r.message || {};
    if (!name && r.type === 'user') { const text = typeof m.content === 'string' ? m.content : Array.isArray(m.content) ? m.content.map((b: any) => b?.text || '').join(' ') : ''; name = (/You are ([A-Z][A-Za-z]+-\d+)/.exec(text) || [])[1] || ''; }
    if (r.type === 'assistant') { if (m.usage) usage.set(String(m.id || `row${n++}`), m.usage); for (const b of Array.isArray(m.content) ? m.content : []) if (b?.type === 'tool_use') tools++; } }
  let tin = 0; let tout = 0; for (const u of usage.values()) { tin += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0); tout += u.output_tokens || 0; }
  fs.appendFileSync(c.p('spend.jsonl'), JSON.stringify({ name, agent: id, type: input.agent_type || input.subagent_type || 'helper', tokens_in: tin, tokens_out: tout, tools, at: now() }) + '\n');
}
// SubagentStart / SubagentStop hooks: record-only, never prints.
function spawnHook(c: Colony, which: string): any {
  if (!c.isSetup) return { silent: true };
  let input: any = {}; try { input = JSON.parse(readStdin() || '{}'); } catch { /* not JSON */ }
  const live: any = readJson(c.p('live.json'), { out: [] }); const id = input.agent_id || input.subagent_id || input.session_id || '';
  if (which === 'start') live.out.push({ id, type: input.agent_type || input.subagent_type || 'helper', at: now() });
  else { const i = live.out.findIndex((x: any) => id && x.id === id); live.out.splice(i >= 0 ? i : 0, 1); try { measureSpend(c, input, id); } catch { /* spend is a nicety: never in the way of a hand-back */ } }
  live.out = live.out.filter((x: any) => Date.parse(now()) - Date.parse(x.at) < 3 * 3600 * 1000); live.updated = now();
  writeJson(c.p('live.json'), live);
  return { silent: true };
}

// Waves for the spawn plan: a task waits for the tasks it depends on. Names are reserved so the
// helper that is later sent for a task carries the name the plan showed.
export function waves(c: Colony, ph: any, cast: Record<string, string> = {}): { wave: number; tasks: { id: string; name: string; caste: string; description: string }[] }[] {
  const n = phaseNo(c, ph); const done = new Set<number>(); const out: any[] = []; ph.names = ph.names || {};
  const taken = new Set(spawnState(c).map((s) => s.name)); Object.values(ph.names).forEach((x: any) => taken.add(x));
  let left = ph.tasks.map((_: any, i: number) => i + 1).filter((i: number) => ph.tasks[i - 1].status !== 'done');
  ph.tasks.forEach((t: any, i: number) => { if (t.status === 'done') done.add(i + 1); });
  while (left.length) {
    let ready = left.filter((i: number) => ph.tasks[i - 1].depends_on.every((d: number) => done.has(d) || !ph.tasks[d - 1]));
    if (!ready.length) ready = [left[0]];
    out.push({ wave: out.length + 1, tasks: ready.map((i: number) => { const id = `${n}.${i}`; ph.castes = ph.castes || {}; const caste = casteKey(cast[id] || ph.castes[id] || 'builder'); if (!ph.names[id] || ph.castes[id] !== caste) ph.names[id] = makeName(caste, taken); ph.castes[id] = caste; return { id, name: ph.names[id], caste, description: ph.tasks[i - 1].description }; }) });
    ready.forEach((i: number) => done.add(i)); left = left.filter((i: number) => !ready.includes(i));
  }
  return out;
}
export { currentPhase };
