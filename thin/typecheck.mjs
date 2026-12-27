// Type-checks thin/src without emitting anything. Needs a TypeScript compiler that already exists on the machine:
//   TSC=<path to tsc> TYPE_ROOTS=<a node_modules/@types folder holding node> node typecheck.mjs
import { spawnSync } from 'node:child_process';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const args = ['-p', path.join(here, 'tsconfig.json'), ...(process.env.TYPE_ROOTS ? ['--typeRoots', process.env.TYPE_ROOTS, '--types', 'node'] : [])];
const r = spawnSync(process.env.TSC || 'tsc', args, { stdio: 'inherit' }); if (r.error) { console.error('No TypeScript compiler found: set TSC=<path to tsc>.'); process.exit(2); }
process.exit(r.status ?? 1);
