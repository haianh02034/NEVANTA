import fs from 'node:fs';
import path from 'node:path';

/**
 * PLAN-OPS-05 / RULE-SEC-01 / RULE-COD-01:
 * Zero-dependency static hygiene & security lint gate scanning
 * `web/src/` and `supabase/functions/` for forbidden patterns:
 *  - Hardcoded VITE_UAT_PASSWORD literal assignments
 *  - Hardcoded JWT-like strings (eyJ...) with service_role claims
 *  - dangerouslySetInnerHTML usage
 *  - eval( / new Function( dynamic code execution
 */

const WEB_ROOT = process.cwd();
const REPO_ROOT = path.resolve(WEB_ROOT, '..');
const TARGET_DIRS = [
  path.join(WEB_ROOT, 'src'),
  path.join(REPO_ROOT, 'supabase', 'functions'),
];
const SOURCE_EXT_RE = /\.(ts|tsx|js|jsx|mjs|cjs)$/;

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (SOURCE_EXT_RE.test(entry.name)) out.push(full);
  }
  return out;
}

function hasServiceRoleJwt(line) {
  const jwtRe = /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g;
  for (const m of line.matchAll(jwtRe)) {
    const parts = m[0].split('.');
    if (parts.length !== 3) continue;
    try {
      const payload = Buffer.from(parts[1], 'base64url').toString('utf8');
      if (/"role"\s*:\s*"service_role"/.test(payload)) return true;
    } catch {
      // Ignore non-decodable token segments
    }
  }
  return false;
}

const RULES = [
  {
    id: 'NO_UAT_PASSWORD_LITERAL',
    desc: 'Hardcoded VITE_UAT_PASSWORD literal value',
    test(line) {
      return /VITE_UAT_PASSWORD\s*[:=]\s*['"`][^'"`]+['"`]/.test(line);
    },
  },
  {
    id: 'NO_SERVICE_ROLE_JWT',
    desc: 'Hardcoded service_role JWT',
    test(line) {
      return hasServiceRoleJwt(line);
    },
  },
  {
    id: 'NO_DANGEROUS_HTML',
    desc: 'Use of dangerouslySetInnerHTML',
    test(line) {
      return /\bdangerouslySetInnerHTML\b/.test(line);
    },
  },
  {
    id: 'NO_EVAL',
    desc: 'Dynamic eval() invocation',
    test(line) {
      return /(?:^|[^.\w$])eval\s*\(/.test(line);
    },
  },
  {
    id: 'NO_NEW_FUNCTION',
    desc: 'Dynamic new Function() invocation',
    test(line) {
      return /\bnew\s+Function\s*\(/.test(line);
    },
  },
];

const files = TARGET_DIRS.flatMap((dir) => walk(dir));
const findings = [];

for (const file of files) {
  const rel = path.relative(REPO_ROOT, file).replace(/\\/g, '/');
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*')) continue;
    for (const rule of RULES) {
      if (rule.test(line)) {
        findings.push({ file: rel, line: i + 1, rule: rule.id, desc: rule.desc });
      }
    }
  }
}

console.log(`[check-static-hygiene] Scanned ${files.length} files across web/src and supabase/functions.`);
console.log(`[check-static-hygiene] Violations: ${findings.length}`);

if (findings.length > 0) {
  for (const f of findings) {
    console.error(`  [${f.rule}] ${f.file}:${f.line} — ${f.desc}`);
  }
  process.exit(1);
}

console.log('[PASS] Zero static hygiene/security violations.');
