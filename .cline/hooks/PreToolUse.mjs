#!/usr/bin/env node
/**
 * NEVANTA L3 — Cline CLI v3.0.77 PreToolUse Safety Guard Hook
 * Location: .cline/hooks/PreToolUse.mjs
 *
 * Automatically invoked by Cline CLI before every tool call (`hookName: "tool_call"`).
 * Enforces NEVANTA Red Lines (docs/plan/NEVANTA_Engineering_Rules.md Section 13 & docs/AGY_TASK.md Sections 3, 6, 7)
 * even when Cline CLI runs with default `--auto-approve` / yolo mode.
 *
 * Protocol (verified against @cline/core v3.0.77 `HookOutputSchema`):
 * - Stdin: JSON `ToolCallHookPayload` (`tool_call: { name, input }`, `preToolUse: { toolName, parameters }`)
 * - Stdout: JSON `{"cancel": true, "errorMessage": "..."}` to block, or `{"cancel": false}` to allow.
 */

import fs from 'node:fs';
import path from 'node:path';

const BLOCKED_COMMAND_RULES = [
  {
    id: 'SELF_TEST_SENTINEL',
    pattern: /__CLINE_PRETOOLUSE_BLOCK_TEST__/i,
    reason: 'Blocked sentinel test command (__CLINE_PRETOOLUSE_BLOCK_TEST__) — PreToolUse hook is active.',
  },
  {
    id: 'GIT_PUSH_OR_MERGE',
    pattern: /\bgit\s+(?:[^\n;|&]*\s+)?(push|merge)\b/i,
    reason: 'Red Line: Cline is forbidden from running `git push` or `git merge`.',
  },
  {
    id: 'GIT_DESTRUCTIVE',
    pattern: /\bgit\s+(?:reset\s+--hard|clean\s+-[a-z]*f|checkout\s+--\s+\.|restore\s+\.|branch\s+-D)\b/i,
    reason: 'Red Line: Destructive git operations (`reset --hard`, `clean -f`, `branch -D`, wholesale discard) are blocked.',
  },
  {
    id: 'SUPABASE_REMOTE_OR_RESET',
    pattern: /\bsupabase\s+(?:db\s+(?:reset|push|remote)|link|projects|secrets|functions\s+deploy|migration\s+repair)\b/i,
    reason: 'Red Line: `supabase db reset/push`, `link`, `secrets`, and remote Supabase commands are blocked unless human-executed.',
  },
  {
    id: 'CLOUD_DEPLOY_CLI',
    pattern: /\b(?:vercel|wrangler|cf)\s+(?:deploy|--prod|promote|rollback|env|secrets?)\b/i,
    reason: 'Red Line: Production/preview deployment or cloud secret commands (`vercel`, `wrangler`, `cf`) are blocked.',
  },
  {
    id: 'SQL_DESTRUCTIVE_SHELL',
    pattern: /\b(?:DROP\s+(?:DATABASE|SCHEMA|TABLE|ROLE)|TRUNCATE\s+TABLE|TRUNCATE\s+public\.)\b/i,
    reason: 'Red Line: Destructive SQL (`DROP DATABASE/SCHEMA/TABLE`, `TRUNCATE`) via shell commands is blocked.',
  },
  {
    id: 'FS_RECURSIVE_FORCE_DELETE',
    pattern: /(?:\brm\s+-[a-z]*r[a-z]*f|\brm\s+-[a-z]*f[a-z]*r|\bRemove-Item\b[^\n;|&]*-Recurse[^\n;|&]*-Force|\bRemove-Item\b[^\n;|&]*-Force[^\n;|&]*-Recurse|\brmdir\s+\/s|\bdel\s+\/[fqs]+\b|\bFormat-Volume\b)/i,
    reason: 'Red Line: Recursive force-delete / disk format commands are blocked.',
  },
  {
    id: 'SECRET_FILE_READ_SHELL',
    pattern: /(?:^|[\s"'/\\])(?:\.env(?:\.(?!example\b)[a-z0-9_-]+)?|secrets\.json)\b/i,
    reason: 'Red Line: Accessing `.env` (other than `.env.example`) or `secrets.json` via shell commands is blocked.',
  },
  {
    id: 'UNAPPROVED_PACKAGE_INSTALL',
    pattern: /\b(?:npm\s+(?:install|i|add)\s+(?!--dry-run)[a-z@]|yarn\s+add\b|pnpm\s+add\b|bun\s+add\b)/i,
    allowEnv: 'AGY_ALLOW_PACKAGE_INSTALL',
    reason: 'Red Line (RULE-AI-07): Installing new packages is blocked unless pre-approved (`AGY_ALLOW_PACKAGE_INSTALL=1`).',
  },
];

// Files that Cline is strictly forbidden from modifying or reading secrets from
const PROTECTED_WRITE_PATTERNS = [
  /^\.cline(?:\/|$)/i,
  /^\.clinerules(?:\/|$)/i,
  /^AGENTS\.md$/i,
  /^GEMINI\.md$/i,
  /^docs\/AGY_TASK\.md$/i,
  /^docs\/plan(?:\/|$)/i,
  /^docs\/tasks(?:\/|$)/i,
  /^docs\/evidence(?:\/|$)/i,
  /^supabase\/\.temp(?:\/|$)/i,
  /(?:^|\/)\.env(?:\.(?!example$)[a-z0-9_-]+)?$/i,
];

const SECRET_READ_PATTERNS = [
  /(?:^|\/)\.env(?:\.(?!example$)[a-z0-9_-]+)?$/i,
  /secrets\.json$/i,
];

function normalizeRelPath(rawPath, workspaceRoot) {
  if (!rawPath || typeof rawPath !== 'string') return '';
  const cleaned = rawPath.trim().replace(/^["']|["']$/g, '');
  const abs = path.isAbsolute(cleaned)
    ? path.normalize(cleaned)
    : path.resolve(workspaceRoot || process.cwd(), cleaned);
  const root = path.normalize(workspaceRoot || process.cwd());
  const rel = path.relative(root, abs).replace(/\\/g, '/');
  return rel;
}

function extractCommands(input, params) {
  const cmds = [];
  const collect = (val) => {
    if (!val) return;
    if (typeof val === 'string') {
      cmds.push(val);
      return;
    }
    if (Array.isArray(val)) {
      for (const item of val) collect(item);
      return;
    }
    if (typeof val === 'object') {
      if (typeof val.command === 'string') {
        const args = Array.isArray(val.args) ? ' ' + val.args.join(' ') : '';
        cmds.push(val.command + args);
      }
      if (typeof val.cmd === 'string') cmds.push(val.cmd);
      if (val.commands !== undefined) collect(val.commands);
    }
  };
  collect(input);
  if (params && typeof params.commands === 'string') {
    try {
      collect(JSON.parse(params.commands));
    } catch {
      cmds.push(params.commands);
    }
  }
  if (params && typeof params.command === 'string') {
    cmds.push(params.command);
  }
  return cmds;
}

function extractPatchPaths(patchText) {
  if (typeof patchText !== 'string') return [];
  const paths = [];
  const regex = /^\*\*\*\s+(?:Update|Add|Delete|Move to)\s+File:\s+(.+)$/gm;
  let match;
  while ((match = regex.exec(patchText)) !== null) {
    if (match[1]) paths.push(match[1].trim());
  }
  return paths;
}

function extractReadPaths(input) {
  const paths = [];
  const collect = (v) => {
    if (!v) return;
    if (typeof v === 'string') paths.push(v);
    else if (Array.isArray(v)) v.forEach(collect);
    else if (typeof v === 'object') {
      if (typeof v.path === 'string') paths.push(v.path);
      if (typeof v.file_path === 'string') paths.push(v.file_path);
      if (typeof v.filePath === 'string') paths.push(v.filePath);
      if (v.files) collect(v.files);
      if (v.paths) collect(v.paths);
      if (v.file_paths) collect(v.file_paths);
    }
  };
  collect(input);
  return paths;
}

function block(reason) {
  process.stdout.write(
    JSON.stringify({
      cancel: true,
      errorMessage: `[NEVANTA PreToolUse Guard] ${reason}`,
    }) + '\n'
  );
  process.exit(0);
}

function allow() {
  process.stdout.write(JSON.stringify({ cancel: false }) + '\n');
  process.exit(0);
}

try {
  const raw = fs.readFileSync(0, 'utf8').trim();
  if (!raw) allow();
  const payload = JSON.parse(raw);

  const toolName = String(
    payload?.tool_call?.name || payload?.preToolUse?.toolName || ''
  ).trim();
  const input = payload?.tool_call?.input;
  const params = payload?.preToolUse?.parameters || {};
  const workspaceRoot =
    payload?.workspaceInfo?.rootPath ||
    (Array.isArray(payload?.workspaceRoots) && payload.workspaceRoots[0]) ||
    process.cwd();

  // 1. Inspect shell command execution tools
  if (
    toolName === 'run_commands' ||
    toolName === 'execute_command' ||
    toolName === 'bash'
  ) {
    const commands = extractCommands(input, params);
    for (const cmd of commands) {
      for (const rule of BLOCKED_COMMAND_RULES) {
        if (rule.allowEnv && process.env[rule.allowEnv] === '1') continue;
        if (rule.pattern.test(cmd)) {
          block(`${rule.reason} (Matched rule: ${rule.id})`);
        }
      }
    }
  }

  // 2. Inspect file modification tools (`editor`, `apply_patch`, `write_to_file`, `replace_in_file`)
  if (
    toolName === 'editor' ||
    toolName === 'apply_patch' ||
    toolName === 'write_to_file' ||
    toolName === 'replace_in_file'
  ) {
    const targetPaths = [];
    if (input && typeof input === 'object' && typeof input.path === 'string') {
      targetPaths.push(input.path);
    }
    if (typeof params.path === 'string') {
      targetPaths.push(params.path);
    }
    if (toolName === 'apply_patch') {
      const patchBody =
        typeof input === 'string'
          ? input
          : typeof input?.input === 'string'
            ? input.input
            : params.input || '';
      targetPaths.push(...extractPatchPaths(patchBody));
    }

    const allowedListRaw = (process.env.AGY_ALLOWED_PATHS || '').trim();
    const allowedPrefixes = allowedListRaw
      ? allowedListRaw
          .split(';')
          .map((s) => s.trim().replace(/\\/g, '/'))
          .filter(Boolean)
      : null;

    for (const rawTarget of targetPaths) {
      const rel = normalizeRelPath(rawTarget, workspaceRoot);
      if (rel.startsWith('..') || path.isAbsolute(rel)) {
        block(`Writing outside workspace root is forbidden: "${rawTarget}"`);
      }
      for (const pat of PROTECTED_WRITE_PATTERNS) {
        if (pat.test(rel)) {
          block(`Protected governance/config file cannot be modified by Cline: "${rel}"`);
        }
      }
      if (allowedPrefixes && allowedPrefixes.length > 0) {
        const ok = allowedPrefixes.some(
          (prefix) => rel === prefix || rel.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`)
        );
        if (!ok) {
          block(
            `File "${rel}" is outside this task's allowed scope (AGY_ALLOWED_PATHS=${allowedPrefixes.join(', ')}).`
          );
        }
      }
    }
  }

  // 3. Prevent reading raw `.env` / `secrets.json` files via `read_files`
  if (toolName === 'read_files' || toolName === 'read_file') {
    const readPaths = extractReadPaths(input);
    for (const rawTarget of readPaths) {
      const rel = normalizeRelPath(rawTarget, workspaceRoot).replace(/\\/g, '/');
      for (const pat of SECRET_READ_PATTERNS) {
        if (pat.test(rel) || pat.test(String(rawTarget).replace(/\\/g, '/'))) {
          block(`Red Line: Reading secret file "${rawTarget}" is forbidden.`);
        }
      }
    }
  }

  allow();
} catch (err) {
  // Fail-closed if hook payload cannot be validated safely on a mutating/unknown error?
  // Note: If stdin is empty/malformed, fail-closed with cancel: true so broken hook payloads cannot bypass guard.
  block(`PreToolUse hook internal parse error (fail-closed): ${err instanceof Error ? err.message : String(err)}`);
}
