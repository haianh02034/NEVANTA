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
    { duration: '2m', target: 50 },
    { duration: '30m', target: 50 },
    { duration: '2m', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<=500'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const headers = { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` };
  const res = http.get(`${BASE_URL}/rest/v1/web_publications?limit=20`, { headers });
  check(res, {
    'status is 200': (r) => r.status === 200,
  });
  sleep(1);
}
