#!/usr/bin/env node
/**
 * Syncs data/dataset.json with the strictly newest valid state across:
 *   1. Local git checkout (data/dataset.json)
 *   2. Restored cache / data-state branch (data/dataset-latest.json)
 *   3. Live production bundle (https://signaradar.pl/assets/data.js)
 *
 * Guarantees that an actions/cache miss or eviction can NEVER silently roll
 * production back to an older dataset from git history.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const DATASET_PATH = path.join(DATA_DIR, 'dataset.json');
const LATEST_PATH = path.join(DATA_DIR, 'dataset-latest.json');
const PROD_DATA_URL = process.env.SIGNA_PROD_DATA_URL || 'https://signaradar.pl/assets/data.js';

function isValidDataset(d) {
  return Boolean(
    d &&
    typeof d.generated === 'string' &&
    /^\d{4}-\d{2}-\d{2}T/.test(d.generated) &&
    Array.isArray(d.eu) && d.eu.length >= 2000 &&
    Array.isArray(d.sejm) && d.sejm.length >= 1500 &&
    Array.isArray(d.wplip) && d.wplip.length >= 1000
  );
}

function readLocalJson(p) {
  try {
    if (!fs.existsSync(p)) return null;
    const obj = JSON.parse(fs.readFileSync(p, 'utf8'));
    return isValidDataset(obj) ? obj : null;
  } catch {
    return null;
  }
}

async function fetchProdDataset() {
  try {
    const res = await fetch(PROD_DATA_URL, {
      headers: { 'User-Agent': 'Signa-StateSync/2.0', Accept: 'application/javascript, text/javascript, */*' },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) {
      console.error(`  [sync-prod-state] ${PROD_DATA_URL} returned HTTP ${res.status} — skipping prod fallback.`);
      return null;
    }
    const txt = await res.text();
    const prefix = 'window.__LAW_DATA__=';
    const start = txt.indexOf(prefix);
    if (start < 0) {
      console.error('  [sync-prod-state] Prod data.js missing window.__LAW_DATA__= marker.');
      return null;
    }
    // Extract the JSON object immediately following window.__LAW_DATA__=
    let raw = txt.slice(start + prefix.length).trim();
    const nextStmt = raw.indexOf(';\nwindow.');
    if (nextStmt > 0) raw = raw.slice(0, nextStmt);
    raw = raw.replace(/;\s*$/, '');
    const obj = JSON.parse(raw);
    if (!isValidDataset(obj)) {
      console.error('  [sync-prod-state] Prod dataset failed structural validity guard — ignoring.');
      return null;
    }
    return obj;
  } catch (e) {
    console.error(`  [sync-prod-state] Could not fetch prod data.js (${e.message}) — using local/cache state.`);
    return null;
  }
}

async function main() {
  const candidates = [];
  const localDs = readLocalJson(DATASET_PATH);
  if (localDs) candidates.push({ src: 'git:data/dataset.json', ds: localDs });

  const latestDs = readLocalJson(LATEST_PATH);
  if (latestDs) candidates.push({ src: 'cache/state:data/dataset-latest.json', ds: latestDs });

  if (!process.argv.includes('--no-prod')) {
    const prodDs = await fetchProdDataset();
    if (prodDs) candidates.push({ src: `prod:${PROD_DATA_URL}`, ds: prodDs });
  }

  if (!candidates.length) {
    console.error('[sync-prod-state] No valid candidate datasets found.');
    process.exit(0);
  }

  const prio = src => src.startsWith('prod:') ? 3 : src.startsWith('cache/state:') ? 2 : 1;
  candidates.sort((a, b) => String(b.ds.generated).localeCompare(String(a.ds.generated)) || (prio(b.src) - prio(a.src)));
  const winner = candidates[0];
  console.log('[sync-prod-state] Candidates:', candidates.map(c => `${c.src}=${c.ds.generated} (EU=${c.ds.eu.length})`).join(' | '));

  const dryRun = process.argv.includes('--dry-run');
  if (!localDs || winner.ds.generated > localDs.generated) {
    if (dryRun) {
      console.log(`[sync-prod-state] [dry-run] Would restore newer baseline from ${winner.src} (${winner.ds.generated} > ${localDs?.generated || 'none'})`);
    } else {
      fs.writeFileSync(DATASET_PATH, JSON.stringify(winner.ds), 'utf8');
      fs.copyFileSync(DATASET_PATH, LATEST_PATH);
      console.log(`[sync-prod-state] Restored newer baseline from ${winner.src} (${winner.ds.generated} > ${localDs?.generated || 'none'})`);
    }
  } else {
    console.log(`[sync-prod-state] Local data/dataset.json is already newest (${localDs.generated}).`);
  }
}

main().catch(err => {
  console.error('[sync-prod-state] non-fatal error:', err?.message || err);
  process.exit(0);
});
