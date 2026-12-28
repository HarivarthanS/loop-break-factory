import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST_DIR = path.resolve('dist');
const BUDGET_BYTES = 19.5 * 1024 * 1024;

if (!fs.existsSync(DIST_DIR)) {
  console.error('dist/ directory not found. Run vite build first.');
  process.exit(1);
}

function walk(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walk(full));
    else results.push(full);
  }
  return results;
}

const files = walk(DIST_DIR);
let totalRaw = 0;
let totalGzip = 0;
let totalBrotli = 0;

console.log('\n=== LOOP//BREAK Production Bundle Size Report ===');
console.log(`File count: ${files.length} (CrazyGames limit: 1500)`);
console.log('');

const rows = files.map((file) => {
  const buf = fs.readFileSync(file);
  const gz = zlib.gzipSync(buf, { level: 9 });
  const br = zlib.brotliCompressSync(buf);
  totalRaw += buf.length;
  totalGzip += gz.length;
  totalBrotli += br.length;
  return {
    rel: path.relative(DIST_DIR, file),
    raw: buf.length,
    gzip: gz.length,
    brotli: br.length,
  };
}).sort((a, b) => b.raw - a.raw);

for (const row of rows) {
  console.log(
    `${row.rel.padEnd(42)} | Raw: ${(row.raw / 1024).toFixed(2).padStart(8)} KB | Gzip: ${(row.gzip / 1024).toFixed(2).padStart(8)} KB | Brotli: ${(row.brotli / 1024).toFixed(2).padStart(8)} KB`
  );
}

console.log('-'.repeat(98));
console.log(
  `${'TOTAL'.padEnd(42)} | Raw: ${(totalRaw / 1024).toFixed(2).padStart(8)} KB | Gzip: ${(totalGzip / 1024).toFixed(2).padStart(8)} KB | Brotli: ${(totalBrotli / 1024).toFixed(2).padStart(8)} KB`
);
console.log('');
console.log(`Raw Total:    ${(totalRaw / (1024 * 1024)).toFixed(3)} MB / 19.500 MB`);
console.log(`Gzip Total:   ${(totalGzip / (1024 * 1024)).toFixed(3)} MB / 19.500 MB`);
console.log(`Brotli Total: ${(totalBrotli / (1024 * 1024)).toFixed(3)} MB / 19.500 MB`);

if (totalRaw > BUDGET_BYTES) {
  console.error('ERROR: Raw bundle exceeds 19.5 MB budget!');
  process.exit(1);
}
console.log('STATUS: PASS (Well within 19.5 MB CrazyGames mobile download budget)\n');
