#!/usr/bin/env node
/**
 * Signa — Native Vector PDF Generator (`scripts/generate-pdfs.mjs`)
 *
 * Serves ./public/ on an ephemeral localhost port and uses headless Chrome
 * to print crisp, 3-page A4 vector PDFs for all 4 commercial Radars:
 *   public/pdf/signa-raport-przemysl.pdf
 *   public/pdf/signa-raport-cyber.pdf
 *   public/pdf/signa-raport-esg.pdf
 *   public/pdf/signa-raport-finanse.pdf
 *
 * Zero external npm dependencies; works locally and in GitHub Actions (ubuntu-latest).
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUB = path.join(ROOT, 'public');
const PDF_DIR = path.join(PUB, 'pdf');

const RADARS = ['przemysl', 'cyber', 'esg', 'finanse'];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.json': 'application/json; charset=utf-8',
  '.pdf': 'application/pdf',
};

function findChrome() {
  const candidates = [
    process.env.CHROME_BIN,
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/snap/bin/chromium',
  ].filter(Boolean);
  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  for (const name of ['google-chrome', 'chromium', 'chromium-browser']) {
    try {
      const p = execFileSync('which', [name], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
      if (p && fs.existsSync(p)) return p;
    } catch {}
  }
  throw new Error('No Chrome/Chromium binary found (set CHROME_BIN or install google-chrome).');
}

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const cleanPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
      const full = path.resolve(rootDir, rel);
      if (!full.startsWith(rootDir) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function main() {
  if (!fs.existsSync(path.join(PUB, 'index.html'))) {
    throw new Error('public/index.html missing — run `node scripts/build.mjs` first.');
  }
  const chrome = findChrome();
  fs.mkdirSync(PDF_DIR, { recursive: true });
  const { server, port } = await startStaticServer(PUB);
  console.log(`Generating 4 Radar PDFs using ${chrome} (local server :${port})...`);

  try {
    for (const slug of RADARS) {
      const outPath = path.join(PDF_DIR, `signa-raport-${slug}.pdf`);
      const url = `http://127.0.0.1:${port}/index.html#/brief/${slug}`;
      await execFileAsync(chrome, [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
        '--run-all-compositor-stages-before-draw',
        '--virtual-time-budget=4000',
        '--no-pdf-header-footer',
        `--print-to-pdf=${outPath}`,
        url,
      ], { timeout: 45000, maxBuffer: 10 * 1024 * 1024 });

      const buf = fs.readFileSync(outPath);
      if (buf.length < 15000 || !buf.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
        throw new Error(`Invalid PDF output for ${slug}: ${buf.length} bytes`);
      }
      console.log(`  ✓ ${path.relative(ROOT, outPath)} (${(buf.length / 1024).toFixed(1)} KB)`);
    }
  } finally {
    server.close();
  }
}

main().catch(err => {
  console.error('PDF generation failed:', err);
  process.exit(1);
});
