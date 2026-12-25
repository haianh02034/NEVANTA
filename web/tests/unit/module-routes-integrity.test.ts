import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC_DIR = path.resolve(__dirname, '../../src');
const APP_TSX = path.join(SRC_DIR, 'App.tsx');

describe('App.tsx lazy route loader integrity (GAP-05)', () => {
  const src = fs.readFileSync(APP_TSX, 'utf8');

  it('includes both ./pages/**/*.tsx and ./modules/*/pages/*.tsx globs', () => {
    expect(src).toContain("import.meta.glob<PageModule>('./pages/**/*.tsx')");
    expect(src).toContain("import.meta.glob<PageModule>('./modules/*/pages/*.tsx')");
  });

  it('every resolvePage path exists on disk and matches a registered glob pattern', () => {
    const matches = [...src.matchAll(/resolvePage\(\s*'(\.\/[^']+)'/g)].map((m) => m[1]);
    expect(matches.length).toBeGreaterThan(10);

    for (const rel of matches) {
      const full = path.resolve(SRC_DIR, rel);
      expect(fs.existsSync(full), `Missing page file for route: ${rel}`).toBe(true);
      const matchesGlob =
        rel.startsWith('./pages/') || /^\.\/modules\/[^/]+\/pages\/[^/]+\.tsx$/.test(rel);
      expect(matchesGlob, `Route path does not match App.tsx glob: ${rel}`).toBe(true);
    }
  });
});
