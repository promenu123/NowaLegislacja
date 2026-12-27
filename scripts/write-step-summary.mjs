#!/usr/bin/env node
/**
 * Generates a Markdown telemetry report of dataset.sourceHealth and writes it
 * to $GITHUB_STEP_SUMMARY (or prints to stdout when run locally).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATASET_PATH = path.join(ROOT, 'data', 'dataset.json');

const SOURCE_META = [
  { key: 'cellar', label: 'EUR-Lex CELLAR (UE)', cloudCore: true },
  { key: 'regdel', label: 'RegDel (akty del. art. 290)', cloudCore: false },
  { key: 'comitology', label: 'Rejestr Komitologii (art. 291)', cloudCore: true },
  { key: 'hys', label: 'Have Your Say (konsultacje KE)', cloudCore: true },
  { key: 'sejm', label: 'API Sejmu RP + ELI', cloudCore: true },
  { key: 'wplip', label: 'Wykaz prac RM (www.gov.pl)', cloudCore: false },
  { key: 'rcl', label: 'RCL (legislacja.rcl.gov.pl)', cloudCore: false },
];

function fmtAge(iso) {
  if (!iso) return 'brak danych';
  const ms = Date.now() - Date.parse(iso);
  if (!Number.isFinite(ms) || ms < 0) return '0.0 h';
  const hrs = ms / 3600000;
  return hrs < 72 ? `${hrs.toFixed(1)} h` : `${(hrs / 24).toFixed(1)} d`;
}

function fmtUtc(iso) {
  if (!iso) return '—';
  return String(iso).replace('T', ' ').slice(0, 16) + ' UTC';
}

function main() {
  if (!fs.existsSync(DATASET_PATH)) {
    console.error('[step-summary] data/dataset.json not found.');
    return;
  }
  const ds = JSON.parse(fs.readFileSync(DATASET_PATH, 'utf8'));
  const sh = ds.sourceHealth || {};
  const st = ds.stats || {};

  const lines = [
    `## Signa — Telemetria świeżości źródeł (\`${ds.generated || 'n/a'}\`)`,
    '',
    `- **Wolumen danych:** UE: **${st.euTotal ?? (ds.eu || []).length}** · Akty L2: **${st.secTotal ?? (ds.secondaryActs || []).length}** · WPLiP: **${st.wplipTotal ?? (ds.wplip || []).length}** · Sejm X: **${st.sejmTotal ?? (ds.sejm || []).length}** · Komitologia: **${(ds.comitology || []).length}** · Otwarte HYS: **${(ds.openConsultations || []).length}**`,
    `- **PL Gov Proxy:** ${process.env.PL_GOV_PROXY_URL ? 'aktywny (`PL_GOV_PROXY_URL`)' : 'brak (tryb bezpośredni)'}`,
    '',
    '| Źródło | Status | Live count | Ostatnie żywe pobranie | Wiek | Uwagi |',
    '|---|---|---:|---|---:|---|',
  ];

  const staleCloud = [];
  for (const meta of SOURCE_META) {
    const h = sh[meta.key];
    if (!h) {
      lines.push(`| \`${meta.key}\` (${meta.label}) | ⚪ brak wpisu | — | — | — | brak danych z poprzedniego skanu |`);
      continue;
    }
    const ageH = h.lastLiveOk ? (Date.now() - Date.parse(h.lastLiveOk)) / 3600000 : Infinity;
    let badge = h.fallbackUsed ? '🟠 FALLBACK' : '🟢 LIVE';
    if (h.fallbackUsed && meta.cloudCore && ageH > 48) {
      badge = '🔴 STALE >48h';
      staleCloud.push(meta.key);
    } else if (h.fallbackUsed && !meta.cloudCore && ageH > 48) {
      badge = '🟡 FALLBACK >48h';
    }
    const note = String(h.note || '').replace(/\|/g, '/');
    lines.push(`| \`${meta.key}\` (${meta.label}) | ${badge} | ${Number(h.liveCount || 0).toLocaleString('en-US')} | \`${fmtUtc(h.lastLiveOk)}\` | ${fmtAge(h.lastLiveOk)} | ${note || '—'} |`);
  }

  if (staleCloud.length) {
    lines.push('', `> [!WARNING]`, `> Kluczowe źródła chmurowe na fallbacku > 48h: **${staleCloud.join(', ')}** — deploy zostanie zablokowany przez \`verify-invariants.mjs\`.`);
  }
  lines.push('');

  const md = lines.join('\n');
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (summaryPath) {
    fs.appendFileSync(summaryPath, md + '\n', 'utf8');
    console.log(`[step-summary] Wrote sourceHealth table to ${summaryPath}`);
  } else {
    console.log(md);
  }
}

main();
