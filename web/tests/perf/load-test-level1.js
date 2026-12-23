/**
 * PLAN-QA-06: k6 Load Test Script — Level 1 (20 concurrent VUs)
 * Safety rule (RULE-TST-08): NEVER run against Production!
 * Run ONLY against local or explicitly authorized Staging:
 *   k6 run -e BASE_URL=http://127.0.0.1:54321 -e ANON_KEY=<local-anon-key> web/tests/perf/load-test-level1.js
 */
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:54321';
const ANON_KEY = __ENV.ANON_KEY || '';

if (BASE_URL.includes('cqhdivxbfupocoidmjqx') || BASE_URL.includes('nevanta.neciam.vn')) {
  throw new Error('[RULE-TST-08] Refusing to run load test against Production!');
}

export const options = {
  stages: [
    { duration: '30s', target: 10 },
    { duration: '60s', target: 20 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<=300'], // Target API Read P95 <= 300ms
    http_req_failed: ['rate<0.001'],   // Target Error Rate <= 0.1%
  },
};

export default function () {
  const headers = ANON_KEY ? { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` } : {};
  const url =
    `${BASE_URL}/rest/v1/web_publications` +
    `?select=publication_id,slug,title_vi,hub_name,status,valid_from,valid_to&limit=20`;

  const res = http.get(url, { headers, timeout: '5s' });
  check(res, {
    'status is 200': (r) => r.status === 200,
    'response is JSON array': (r) => r.body && r.body.startsWith('['),
  });
  sleep(1);
}
