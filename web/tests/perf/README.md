# NEVANTA Performance Tests

Safety rule (RULE-TST-08): NEVER run against Production!
Run ONLY against local or explicitly authorized Staging.

## Usage

```bash
k6 run -e BASE_URL=http://127.0.0.1:54321 -e ANON_KEY=<key> web/tests/perf/load-test-level2-3.js
k6 run -e BASE_URL=http://127.0.0.1:54321 -e ANON_KEY=<key> web/tests/perf/stress-test-level4.js
k6 run -e BASE_URL=http://127.0.0.1:54321 -e ANON_KEY=<key> web/tests/perf/soak-test.js
```

## Scripts

- `load-test-level2-3.js`: 50-100 CCU load test.
- `stress-test-level4.js`: 200 CCU stress test with P95 thresholds for read/write.
- `soak-test.js`: Long-running test to check for resource leaks.
