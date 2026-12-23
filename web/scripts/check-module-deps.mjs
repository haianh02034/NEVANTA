import fs from 'node:fs';
import path from 'node:path';

/**
 * PLAN-ARC-06 (RULE-ARC-05):
 * Lightweight static check ensuring:
 *  1. Zero circular dependencies among internal TS/TSX imports under web/src.
 *  2. core/ and shared/ never import from modules/.
 */

const SRC_DIR = path.resolve(process.cwd(), 'src');

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function resolveImport(fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  const base = path.resolve(path.dirname(fromFile), spec);
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  }
  return null;
}

const files = walk(SRC_DIR);
const graph = new Map();
const boundaryViolations = [];

for (const file of files) {
  const txt = fs.readFileSync(file, 'utf8');
  const rel = path.relative(SRC_DIR, file).replace(/\\/g, '/');
  const deps = [];
  const re = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?from\s+)?['"]([^'"]+)['"]/g;
  for (const m of txt.matchAll(re)) {
    const resolved = resolveImport(file, m[1]);
    if (!resolved) continue;
    const depRel = path.relative(SRC_DIR, resolved).replace(/\\/g, '/');
    deps.push(resolved);
    if ((rel.startsWith('core/') || rel.startsWith('shared/')) && depRel.startsWith('modules/')) {
      boundaryViolations.push(`${rel} -> ${depRel}`);
    }
  }
  graph.set(file, deps);
}

const visiting = new Set();
const visited = new Set();
const cycles = [];

function dfs(node, stack) {
  if (visiting.has(node)) {
    const idx = stack.indexOf(node);
    const cycle = stack.slice(idx).concat(node).map((p) => path.relative(SRC_DIR, p).replace(/\\/g, '/'));
    cycles.push(cycle.join(' -> '));
    return;
  }
  if (visited.has(node)) return;
  visiting.add(node);
  stack.push(node);
  for (const dep of graph.get(node) || []) {
    dfs(dep, stack);
  }
  stack.pop();
  visiting.delete(node);
  visited.add(node);
}

for (const f of files) dfs(f, []);

console.log(`[check-module-deps] Scanned ${files.length} files.`);
console.log(`[check-module-deps] Boundary violations (core/shared -> modules): ${boundaryViolations.length}`);
console.log(`[check-module-deps] Circular dependencies: ${cycles.length}`);

if (boundaryViolations.length > 0) {
  for (const v of boundaryViolations) console.error('  [BOUNDARY]', v);
}
if (cycles.length > 0) {
  for (const c of cycles.slice(0, 10)) console.error('  [CYCLE]', c);
}

if (boundaryViolations.length > 0 || cycles.length > 0) {
  process.exit(1);
}
console.log('[PASS] Zero boundary violations and zero circular dependencies.');
