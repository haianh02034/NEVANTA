import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL;
const ANON_KEY = __ENV.ANON_KEY;

if (!BASE_URL || !ANON_KEY) {
  throw new Error('BASE_URL and ANON_KEY must be provided via __ENV');
}

if (BASE_URL.includes('nevanta.neciam.vn')) {
  throw new Error('[RULE-TST-08] Refusing to run load test against Production!');
}

export const options = {
  stages: [
    { duration: '2m', target: 200 },
    { duration: '5m', target: 200 },
    { duration: '2m', target: 0 },
  ],
  thresholds: {
    'http_req_duration{type:read}': ['p(95)<=300'],
    'http_req_duration{type:write}': ['p(95)<=800'],
    http_req_failed: ['rate<0.001'],
  },
};

export default function () {
  const headers = { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}`, 'Content-Type': 'application/json' };
  
  const resRead = http.get(`${BASE_URL}/rest/v1/web_publications?limit=10`, { 
    headers, 
    tags: { type: 'read' } 
  });
  check(resRead, { 'read status is 200': (r) => r.status === 200 });

  sleep(1);

  const resWrite = http.post(`${BASE_URL}/rest/v1/audit_logs`, JSON.stringify({
    event_type: 'perf_test',
    message: 'stress test level 4'
  }), { 
    headers,
    tags: { type: 'write' }
  });
  check(resWrite, { 'write status is 201': (r) => r.status === 201 });

  sleep(1);
}
