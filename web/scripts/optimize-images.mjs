import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const INPUT_DIR = path.resolve(process.cwd(), 'public/images');
const OUTPUT_DIR = path.join(INPUT_DIR, 'opt');

const TARGET_FILES = ['hero-factory-vn.jpg', 'about-team-vn.jpg', 'process-onsite-vn.jpg'];
const WIDTHS = [640, 1024, 1600];

fs.mkdirSync(OUTPUT_DIR, { recursive: true });

for (const file of TARGET_FILES) {
  const inputPath = path.join(INPUT_DIR, file);
  if (!fs.existsSync(inputPath)) {
    console.warn(`[skip] Missing ${inputPath}`);
    continue;
  }
  const baseName = file.replace(/\.[^.]+$/, '');
  const meta = await sharp(inputPath).metadata();
  for (const w of WIDTHS) {
    if (meta.width && w > meta.width) continue;
    const webpOut = path.join(OUTPUT_DIR, `${baseName}-${w}.webp`);
    const avifOut = path.join(OUTPUT_DIR, `${baseName}-${w}.avif`);
    await sharp(inputPath).resize({ width: w, withoutEnlargement: true }).webp({ quality: 76 }).toFile(webpOut);
    await sharp(inputPath).resize({ width: w, withoutEnlargement: true }).avif({ quality: 55 }).toFile(avifOut);
    const ws = (fs.statSync(webpOut).size / 1024).toFixed(1);
    const as = (fs.statSync(avifOut).size / 1024).toFixed(1);
    console.log(`[opt] ${baseName}-${w}: webp=${ws}KB avif=${as}KB`);
  }
}
