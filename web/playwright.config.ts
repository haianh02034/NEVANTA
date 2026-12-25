import { defineConfig, devices } from '@playwright/test';
import { loadEnv } from 'vite';

const BLOCKED_PROD_PROJECT_REF = 'cqhdivxbfupocoidmjqx';

const targetSupabaseUrl = loadEnv('production', process.cwd()).VITE_SUPABASE_URL?.trim() ?? '';
if (targetSupabaseUrl.toLowerCase().includes(BLOCKED_PROD_PROJECT_REF)) {
  throw new Error(
    '[SAFETY GUARD] Dừng Playwright E2E vì VITE_SUPABASE_URL trỏ tới Production.'
  );
}

// Environment Allowlist E2E Safety Check
const isRemoteAllowed = process.env.E2E_ALLOW_REMOTE === 'true';
let target: URL;
try {
  target = new URL(targetSupabaseUrl);
} catch {
  throw new Error('[SAFETY GUARD] Cần cấu hình VITE_SUPABASE_URL hợp lệ để chạy E2E.');
}
if (!['http:', 'https:'].includes(target.protocol) || target.username || target.password) {
  throw new Error('[SAFETY GUARD] URL Supabase phải dùng HTTP(S) và không chứa thông tin đăng nhập.');
}
const host = target.hostname.toLowerCase();
const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(host);
const isStaging = host.split('.').includes('staging');
if (!isLocal && !isStaging && !isRemoteAllowed) {
  throw new Error('[SAFETY GUARD] Supabase E2E phải thuộc allowlist local/staging hoặc được cho phép rõ ràng.');
}
process.env.VITE_SUPABASE_URL = targetSupabaseUrl;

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
    command: 'npm run build && npm run preview -- --port 4173 --host 127.0.0.1',
    env: { VITE_SUPABASE_URL: targetSupabaseUrl },
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    timeout: 60_000,
  },
});

