import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const BLOCKED_PROD_PROJECT_REF = 'cqhdivxbfupocoidmjqx';

function resolveTargetSupabaseUrl(): string {
  if (process.env.VITE_SUPABASE_URL) return process.env.VITE_SUPABASE_URL;
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (fs.existsSync(envPath)) {
    const match = fs.readFileSync(envPath, 'utf8').match(/^VITE_SUPABASE_URL\s*=\s*(.+)$/m);
    if (match) return match[1].trim().replace(/^['"]|['"]$/g, '');
  }
  return '';
}

const targetSupabaseUrl = resolveTargetSupabaseUrl();
if (targetSupabaseUrl.toLowerCase().includes(BLOCKED_PROD_PROJECT_REF)) {
  throw new Error(
    `[SAFETY GUARD] Dừng Playwright E2E! VITE_SUPABASE_URL đang trỏ tới production (${BLOCKED_PROD_PROJECT_REF}): ${targetSupabaseUrl}`
  );
}

// Environment Allowlist E2E Safety Check
const isRemoteAllowed = process.env.E2E_ALLOW_REMOTE === 'true';
if (targetSupabaseUrl) {
  try {
    const parsed = new URL(targetSupabaseUrl);
    const host = parsed.hostname.toLowerCase();
    const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1';
    const isStaging = host.includes('staging') || host.includes('test') || host.includes('dev');
    if (!isLocal && !isStaging && !isRemoteAllowed) {
      throw new Error(
        `[SAFETY GUARD] E2E Environment Blocked: URL "${targetSupabaseUrl}" không thuộc allowlist (localhost, 127.0.0.1, staging) và E2E_ALLOW_REMOTE chưa được bật.`
      );
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('[SAFETY GUARD]')) {
      throw err;
    }
  }
}

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: {
    timeout: 15_000,
  },
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    headless: true,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 5'] },
    },
  ],
  webServer: {
    command: 'npm run preview -- --port 4173 --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    timeout: 60_000,
  },
});

