import { chromium } from '@playwright/test';

const BASE_URL = process.env.PERF_BASE_URL || 'http://127.0.0.1:4173';
const ROUTES = (process.env.PERF_ROUTES || '/careers,/ops').split(',');

const browser = await chromium.launch();
const results = [];

try {
  for (const route of ROUTES) {
    const context = await browser.newContext();
    const page = await context.newPage();

    const requests = [];
    page.on('response', (res) => {
      requests.push({
        url: res.url(),
        status: res.status(),
        type: res.request().resourceType(),
        bytes: Number(res.headers()['content-length'] || 0),
      });
    });

    await page.addInitScript(() => {
      window.__PERF__ = { lcp: 0, cls: 0, fcp: 0 };
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (e.entryType === 'largest-contentful-paint') {
            window.__PERF__.lcp = Math.round(e.startTime);
          } else if (e.entryType === 'layout-shift' && !e.hadRecentInput) {
            window.__PERF__.cls = Math.round((window.__PERF__.cls + e.value) * 1000) / 1000;
          } else if (e.entryType === 'paint' && e.name === 'first-contentful-paint') {
            window.__PERF__.fcp = Math.round(e.startTime);
          }
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (!e.hadRecentInput) {
            window.__PERF__.cls = Math.round((window.__PERF__.cls + e.value) * 1000) / 1000;
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (e.name === 'first-contentful-paint') {
            window.__PERF__.fcp = Math.round(e.startTime);
          }
        }
      }).observe({ type: 'paint', buffered: true });
    });

    await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle', timeout: 30_000 }).catch(() => {});
    await page.waitForTimeout(1000);

    const metrics = await page.evaluate(() => window.__PERF__ || {});
    const supabaseReqs = requests.filter((r) => r.url.includes('supabase.co'));

    results.push({
      route,
      fcp_ms: metrics.fcp ?? 0,
      lcp_ms: metrics.lcp ?? 0,
      cls: metrics.cls ?? 0,
      total_requests: requests.length,
      supabase_requests: supabaseReqs.length,
    });

    await context.close();
  }
} finally {
  await browser.close();
}

console.table(results);
