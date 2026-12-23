import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const ASSETS_DIR = path.join(DIST_DIR, 'assets');
const OPT_IMAGES_DIR = path.join(DIST_DIR, 'images', 'opt');

const BUDGETS = {
  entryJsGzipKB: 170,
  entryJsBrotliKB: 140,
  lazyChunkGzipKB: 60,
  cssGzipKB: 20,
  optImageKB: 180,
};

function fmtKB(bytes) {
  return (bytes / 1024).toFixed(1) + ' KB';
}

function measureFile(filePath) {
  const buf = fs.readFileSync(filePath);
  return {
    raw: buf.length,
    gzip: zlib.gzipSync(buf).length,
    br: zlib.brotliCompressSync(buf).length,
  };
}

let failed = false;

if (!fs.existsSync(DIST_DIR)) {
  console.error('[perf:budget] dist/ not found. Run npm run build first.');
  process.exit(1);
}

// 1. Static guard against eager page glob
const appTsx = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
if (/import\.meta\.glob\([^)]*eager\s*:\s*true/.test(appTsx)) {
  console.error('[FAIL] src/App.tsx still uses eager import.meta.glob on pages!');
  failed = true;
}

// 1b. PLAN-SEC-04: Static guard ensuring no UAT credential variable leaked into dist/assets/*.js
if (fs.existsSync(ASSETS_DIR)) {
  for (const f of fs.readdirSync(ASSETS_DIR)) {
    if (!f.endsWith('.js')) continue;
    const content = fs.readFileSync(path.join(ASSETS_DIR, f), 'utf8');
    if (content.includes('VITE_UAT_PASSWORD') || content.includes('VITE_ENABLE_UAT_SWITCHER')) {
      console.error(`[FAIL][PLAN-SEC-04] UAT env reference leaked into production bundle: ${f}`);
      failed = true;
    }
  }
}

// 2. Check index.html initial JS/CSS (entry + modulepreload)
const indexHtml = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8');
const initialJsFiles = new Set();
for (const m of indexHtml.matchAll(/(?:src|href)="\/assets\/([^"]+\.js)"/g)) {
  initialJsFiles.add(m[1]);
}
const initialCssFiles = new Set();
for (const m of indexHtml.matchAll(/href="\/assets\/([^"]+\.css)"/g)) {
  initialCssFiles.add(m[1]);
}

let totalEntryJsGzip = 0;
let totalEntryJsBr = 0;
for (const f of initialJsFiles) {
  const p = path.join(ASSETS_DIR, f);
  if (!fs.existsSync(p)) continue;
  const s = measureFile(p);
  totalEntryJsGzip += s.gzip;
  totalEntryJsBr += s.br;
  console.log(`[entry-js] ${f}: raw=${fmtKB(s.raw)} gzip=${fmtKB(s.gzip)} br=${fmtKB(s.br)}`);
}

if (totalEntryJsGzip > BUDGETS.entryJsGzipKB * 1024) {
  console.error(`[FAIL] Total initial JS gzip ${fmtKB(totalEntryJsGzip)} > ${BUDGETS.entryJsGzipKB} KB`);
  failed = true;
}
if (totalEntryJsBr > BUDGETS.entryJsBrotliKB * 1024) {
  console.error(`[FAIL] Total initial JS brotli ${fmtKB(totalEntryJsBr)} > ${BUDGETS.entryJsBrotliKB} KB`);
  failed = true;
}

let totalCssGzip = 0;
for (const f of initialCssFiles) {
  const p = path.join(ASSETS_DIR, f);
  if (!fs.existsSync(p)) continue;
  const s = measureFile(p);
  totalCssGzip += s.gzip;
  console.log(`[entry-css] ${f}: raw=${fmtKB(s.raw)} gzip=${fmtKB(s.gzip)} br=${fmtKB(s.br)}`);
}
if (totalCssGzip > BUDGETS.cssGzipKB * 1024) {
  console.error(`[FAIL] Total initial CSS gzip ${fmtKB(totalCssGzip)} > ${BUDGETS.cssGzipKB} KB`);
  failed = true;
}

// 3. Check lazy chunks
if (fs.existsSync(ASSETS_DIR)) {
  for (const f of fs.readdirSync(ASSETS_DIR)) {
    if (!f.endsWith('.js') || initialJsFiles.has(f)) continue;
    const s = measureFile(path.join(ASSETS_DIR, f));
    if (s.gzip > BUDGETS.lazyChunkGzipKB * 1024) {
      console.error(`[FAIL] Lazy chunk ${f} gzip ${fmtKB(s.gzip)} > ${BUDGETS.lazyChunkGzipKB} KB`);
      failed = true;
    }
  }
}

// 4. Check optimized images
if (fs.existsSync(OPT_IMAGES_DIR)) {
  for (const f of fs.readdirSync(OPT_IMAGES_DIR)) {
    const p = path.join(OPT_IMAGES_DIR, f);
    const stat = fs.statSync(p);
    if (stat.size > BUDGETS.optImageKB * 1024) {
      console.error(`[FAIL] Optimized image ${f} ${fmtKB(stat.size)} > ${BUDGETS.optImageKB} KB`);
      failed = true;
    }
  }
}

console.log(
  `\nSummary: initialJS gzip=${fmtKB(totalEntryJsGzip)} (budget ${BUDGETS.entryJsGzipKB} KB), ` +
  `brotli=${fmtKB(totalEntryJsBr)} (budget ${BUDGETS.entryJsBrotliKB} KB), ` +
  `initialCSS gzip=${fmtKB(totalCssGzip)} (budget ${BUDGETS.cssGzipKB} KB)`
);

if (failed) {
  process.exit(1);
}
console.log('[PASS] All performance budgets satisfied.');
