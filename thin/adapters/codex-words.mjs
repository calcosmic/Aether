// The two small things about Codex that more than one place needs, kept in ONE file:
//   1. CODEX_WORDS — the Claude-only phrases in the shared command / helper / playbook text, and what Codex says instead.
//      Used by the installer (when it writes Codex's copy of each file) and by `colony playbook <name> --text --for codex`.
//      The shared files themselves are never rewritten, so what Claude Code reads does not change.
//   2. askToRefuse — Codex's before-a-tool hook can allow or refuse, but it cannot ask the owner (an "ask" answer is ignored there
//      and the command simply runs). So the guard's "ask" becomes a refusal that carries the same plain reason.
// Order matters: the longer phrase goes before the shorter one it contains.
const ASK = 'a numbered list in chat (ask it, then stop and wait for his reply)';
export const CODEX_WORDS = [
  // looking: on Codex the shell IS the way to look, so the "never the shell" rules written for Claude Code are said the other way round
  [/Look around with the Read, Grep and Glob tools, never the shell: Glob finds files, Grep searches \(ONE folder per call, given from the project folder\), Read reads\. Never use shell `find`, `grep`, `cat`, `head`, `tail`, `sed`, `wc` or `git -C <folder>` for looking\./g, 'Look around with plain shell looks, one per call: `rg --files <folder>` finds files, `rg <words> <folder>` searches (ONE folder per call, given from the project folder), `cat <file>` or `sed -n` reads. Never use `find` or `git -C <folder>` for looking.'],
  [/You have no shell\. Glob finds files, Grep searches, Read reads\. Give Grep and Glob ONE folder per call/g, 'Your shell is for looking only, one plain look per call: `rg --files <folder>` finds files, `rg <words> <folder>` searches, `cat <file>` reads. Give each look ONE folder'],
  [/You have no shell: explore with Read, Grep and Glob/g, 'Your shell is for looking only: explore with `rg --files`, `rg` and `cat`'],
  [/A raw shell search \(`grep`, `find`, `cat`, `git -C`, `git grep` …\) or a raw test command from a helper is turned back by the program without being run: use the tool or the `colony check run` form it names\./g, 'A raw test command from a helper is turned back by the program without being run: use the `colony check run` form it names.'],
  [/your shell is for `colony` commands, and nothing else by habit/g, 'your shell is for `colony` commands and plain looks, and nothing else by habit'],
  [/searching is the Grep tool's job/g, 'searching is the job of `rg`'],
  [/look around with the Read, Grep and Glob tools \(one folder per Grep call\) and `colony scan`, never with shell find, grep, cat or `git -C`/g, 'look around with plain shell looks (`rg --files`, `rg`, `cat`; one folder per call) and `colony scan`, never with `find` or `git -C`'],
  // the question box
  [/\bthe native AskUserQuestion tool\b/g, ASK],
  [/\bnative AskUserQuestion tool\b/g, ASK],
  [/\bOne AskUserQuestion call\b/g, 'One numbered list in chat (ask it, then stop and wait for his reply)'],
  [/\bone AskUserQuestion call\b/g, 'one numbered list in chat (ask it, then stop and wait for his reply)'],
  [/\bAskUserQuestion tick list\b/g, 'numbered tick list in chat (ask it, then stop and wait for his reply)'],
  [/\bAskUserQuestion (?:call|tool)\b/g, ASK],
  [/\bAskUserQuestion\b/g, ASK],
  // sending a helper
  [/`subagent_type`/g, '`agent_type`'],
  [/\bsubagent_type\b/g, 'agent_type'],
  [/`?run_in_background: true`?/g, 'without waiting (collect each hand-back with `wait_agent`)'],
  [/\b(?:the )?(?:Agent|Task)\s+tools?\b/g, 'the `spawn_agent` tool'],
  // looking and editing: Codex has no separate Read / Grep / Glob / Write / Edit tools
  [/\b(?:the )?(?:Read|Write|Edit|Glob|Grep)(?:,?\s+(?:(?:and|or)\s+)?(?:Read|Write|Edit|Glob|Grep))+\s+tools?\b/g, (m) => (!/Read|Glob|Grep/.test(m) ? '`apply_patch`' : /Write|Edit/.test(m) ? 'plain shell looks (`cat`, `rg`) and `apply_patch`' : 'plain shell looks (`cat`, `rg`, `rg --files`)')],
  [/\b(?:the |your )?(?:Write|Edit|MultiEdit|NotebookEdit)\s+tools?\b/g, '`apply_patch`'],
  [/\b(?:MultiEdit|NotebookEdit)\b/g, 'apply_patch'],
  [/\b(?:the )?Bash\s+tools?\b/g, 'the shell'],
  [/\b(?:the )?Read\s+tools?\b/g, 'a plain file read (`cat`, `sed -n`)'],
  [/\b(?:the )?Grep\s+tools?\b/g, '`rg`'],
  [/\b(?:the )?Glob\s+tools?\b/g, '`rg --files`'],
  // the same names said without the word "tool"
  [/\bRead, Grep and Glob\b/g, '`cat`, `rg` and `rg --files`'],
  [/\bGlob\b/g, '`rg --files`'],
  [/\bGrep\b/g, '`rg`'],
  // whose program this is
  [/\bClaude Code\b/g, 'Codex'],
  [/\bClaude\b/g, 'Codex'],
];
// A command is typed `/aether-x` in Claude Code; in Codex a skill is called `$aether-x`.
const TYPED = /(^|[\s`(“"'])\/(aether-[a-z][a-z0-9-]*)/gm;
export function toCodexWords(text) {
  let out = String(text);
  for (const [re, to] of CODEX_WORDS) out = out.replace(re, typeof to === 'function' ? to : () => to);
  // a screen the record-keeper draws is drawn in Codex's wording too
  out = out.replace(/(colony card [a-z][a-z0-9-]*)(?![\w-])(?! --for codex)/g, '$1 --for codex');
  // the one-next-step answer names a command to type, so it is asked for in Codex's wording too
  out = out.replace(/(colony next)(?![\w-])(?! --for codex)/g, '$1 --for codex');
  // a playbook this text tells the model to load is loaded in Codex's wording too
  out = out.replace(/(colony playbook [^\s`]+ --text)(?! --for codex)/g, '$1 --for codex');
  return out.replace(TYPED, (_m, pre, name) => `${pre}$${name}`);
}
// Said to the model when the guard would have asked the owner. Plain words, no repo vocabulary.
export const CODEX_NO_ASK = 'This was not run, because here the owner cannot be asked from inside the check. If he really wants it, tell him in one sentence what was stopped and why, and let him say yes in chat, or let him run it himself.';
export function askToRefuse(jsonText) {
  if (!jsonText) return jsonText;
  let j; try { j = JSON.parse(jsonText); } catch { return jsonText; }
  const o = j && j.hookSpecificOutput; if (!o) return jsonText;
  if (o.permissionDecision === 'ask') return JSON.stringify({ hookSpecificOutput: { hookEventName: o.hookEventName || 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `${toCodexWords(o.permissionDecisionReason || 'The safety check wants the owner to say yes first.')} ${CODEX_NO_ASK}` } });
  if (o.permissionDecision === 'deny') return JSON.stringify({ hookSpecificOutput: { ...o, permissionDecisionReason: toCodexWords(o.permissionDecisionReason || '') } }); // the same refusal, without the extra word Claude Code's copy carries
  return jsonText;
}
// The files an apply_patch patch touches: Add / Update / Delete lines and Move-to lines (each line trimmed first, so an indented header
// is read). null when it is not a patch we can read (no Begin/End lines, no file named, or any "*** " line that is not a marker we know),
// so the caller refuses.
const PATCH_MARKERS = /^\*\*\* (?:Begin Patch|End Patch|End of File|(?:Add File|Update File|Delete File|Move to): .+)$/;
export function patchPaths(text) {
  const lines = String(text).split(/\r?\n/).map((l) => l.trim()); const first = lines.find((l) => l !== ''); if (first !== '*** Begin Patch' || !lines.includes('*** End Patch')) return null;
  const out = []; for (const l of lines) { if (l.startsWith('*** ')) { if (!PATCH_MARKERS.test(l)) return null; const m = /^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/.exec(l); if (m) out.push(m[1].trim()); } }
  return out.length && out.every((p) => p) ? out : null;
}
// Codex's own settings and Aether's laid files inside a project: changing them changes what runs later, so a write there is refused.
export const CODEX_PROTECTED = /(?:^|[^A-Za-z0-9_.-])\.codex[\/](?:config\.toml|hooks\.json|agents[\/]|rules[\/])|(?:^|[^A-Za-z0-9_.-])\.agents[\/]skills[\/]/i; // any letter case: macOS folders are not case-sensitive
// A shell command that writes and names the .codex or .agents folder at all (with or without a child name) is refused too.
export const CODEX_FOLDER_NAMED = /(?:^|[^A-Za-z0-9_.-])\.(?:codex|agents)(?![A-Za-z0-9_.-])/i;
export const CODEX_PROTECTED_WHY = 'This would change Codex\'s own settings, helpers or skills (.codex or .agents/skills), which decide what runs later.';
// The one line of advice when a shell command carries a patch: the edit tool is the checked way.
export const CODEX_SHELL_PATCH = 'A patch must not be sent through the shell, because the safety check cannot read it there. Make the edit with the edit tool (apply_patch) directly.';
// The reason given when a command is on the shipped "ask first" list: on Codex it is refused, because it cannot be asked.
export function askListReason(command, pattern) {
  return `"${command.slice(0, 120)}" is one of the things that always needs the owner's yes first (pushing, publishing, spending money, or deleting for good; it matches "${pattern}").`;
}
