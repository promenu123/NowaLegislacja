#!/usr/bin/env node
/**
 * Signa — Importer oficjalnych PDF-ów KPRP („Ustawy podpisane”, prezydent.pl)
 *
 * Użycie:
 *   node scripts/import-kprp-html.mjs <zapisana-strona.html> [kolejna.html ...]
 *
 * Jak używać (30 sekund raz w miesiącu):
 *   1. Otwórz w przeglądarce https://www.prezydent.pl/prawo/ustawy-podpisane i wejdź w bieżący miesiąc.
 *   2. Zapisz stronę jako HTML (Ctrl+S / Cmd+S).
 *   3. Uruchom: node scripts/import-kprp-html.mjs ~/Downloads/Ustawy_podpisane_*.html
 *   4. Skrypt automatycznie sparuje każdy "(nr druku sejmowego XXXX)" z linkiem PDF na prezydent.pl
 *      i zaktualizuje data/kprp-links.json.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_PATH = path.join(ROOT, 'data', 'kprp-links.json');

function normalizeKprpUrl(rawHref) {
  let u = String(rawHref || '').trim().replace(/&amp;/g, '&');
  if (!u) return '';
  if (u.startsWith('/storage/file/')) u = `https://www.prezydent.pl${u}`;
  else if (u.startsWith('//www.prezydent.pl/')) u = `https:${u}`;
  // Reject local browser-saved asset folders or non-prezydent URLs
  if (!/^https:\/\/(www\.)?prezydent\.pl\/storage\/file\/.+\.pdf(\?.*)?$/i.test(u)) return '';
  // Encode raw spaces if present in saved HTML
  u = u.replace(/ /g, '%20');
  return u;
}

export function extractKprpPairsFromHtml(html) {
  const found = new Map();
  const src = String(html || '');

  // Split into list items / paragraphs / table rows so each law's druk number pairs strictly with its own PDF link
  const blockRx = /<(li|p|tr|div)\b[^>]*>[\s\S]*?<\/\1>/gi;
  const blocks = [];
  let m;
  while ((m = blockRx.exec(src)) !== null) {
    const chunk = m[0];
    if (chunk.length < 40 || chunk.length > 6000) continue;
    if (!/\.pdf/i.test(chunk)) continue;
    if (!/druku/i.test(chunk)) continue;
    blocks.push(chunk);
  }

  // Prefer most specific (smallest) block per PDF link so outer wrapper <div> never steals a sibling's druk number
  blocks.sort((a, b) => a.length - b.length);

  for (const chunk of blocks) {
    const pdfMatch = chunk.match(/href\s*=\s*["']([^"']*\/storage\/file\/[^"']+\.pdf(?:\?[^"']*)?)["']/i);
    if (!pdfMatch) continue;
    const pdfUrl = normalizeKprpUrl(pdfMatch[1]);
    if (!pdfUrl) continue;

    // Extract Sejm print number(s) from Polish wording:
    // "(nr druku sejmowego 2869)", "(nr druku sejmowego 258 i 1387)", "(nr druków sejmowych 2007, 2010)"
    const plain = chunk.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ');
    const drukClauses = [...plain.matchAll(/(?:nr|numer(?:y)?)\s+druk(?:u|ów)(?:\s+sejmow(?:ego|ych))?\s*(?:nr\s*)?(\d{1,5}(?:-[A-Z])?(?:\s*(?:,|i|oraz|\/)\s*(?:nr\s*)?\d{1,5}(?:-[A-Z])?)*)/gi)];
    if (drukClauses.length !== 1) continue; // Require a single unambiguous clause in this block!
    const nums = [...drukClauses[0][1].matchAll(/\d{1,5}(?:-[A-Z])?/g)].map(x => x[0]);
    for (const druk of nums) {
      if (!found.has(druk)) found.set(druk, pdfUrl);
    }
  }

  // Fallback pass for PDFs that embed "druk 2869" directly in the filename (e.g. druk%202869%20Inf...)
  const allPdfs = [...src.matchAll(/href\s*=\s*["']([^"']*\/storage\/file\/[^"']+\.pdf(?:\?[^"']*)?)["']/gi)];
  for (const pm of allPdfs) {
    const pdfUrl = normalizeKprpUrl(pm[1]);
    if (!pdfUrl) continue;
    const decoded = decodeURIComponent(pdfUrl);
    const fnMatch = decoded.match(/\bdruk[\s._-]+(\d{1,5})\b/i);
    if (fnMatch && !found.has(fnMatch[1])) {
      found.set(fnMatch[1], pdfUrl);
    }
  }

  return found;
}

function main() {
  const files = process.argv.slice(2).filter(a => !a.startsWith('-'));
  if (!files.length) {
    console.error('Użycie: node scripts/import-kprp-html.mjs <plik1.html> [plik2.html ...]');
    process.exit(1);
  }

  let store = {
    _meta: {
      description: 'Oficjalne linki do Informacji o ustawach podpisanych (PDF) z prezydent.pl (KPRP), mapowane po numerze druku sejmowego X kadencji. Aktualizowane przez: node scripts/import-kprp-html.mjs <plik.html>',
      updatedAt: new Date().toISOString().slice(0, 10),
    },
    links: {},
  };
  if (fs.existsSync(OUT_PATH)) {
    try {
      const existing = JSON.parse(fs.readFileSync(OUT_PATH, 'utf8'));
      if (existing && typeof existing.links === 'object') store = existing;
    } catch {}
  }

  let added = 0;
  let updated = 0;
  let totalParsed = 0;

  for (const f of files) {
    const abs = path.resolve(process.cwd(), f);
    if (!fs.existsSync(abs)) {
      console.error(`Pominięto (nie znaleziono pliku): ${abs}`);
      continue;
    }
    const html = fs.readFileSync(abs, 'utf8');
    const pairs = extractKprpPairsFromHtml(html);
    totalParsed += pairs.size;
    console.log(`${path.basename(abs)}: znaleziono ${pairs.size} powiązań (nr druku -> PDF KPRP)`);
    for (const [druk, url] of pairs.entries()) {
      if (!store.links[druk]) {
        store.links[druk] = url;
        added++;
      } else if (store.links[druk] !== url) {
        store.links[druk] = url;
        updated++;
      }
    }
  }

  // Sort numerically by Sejm print number for clean git diffs
  const sortedLinks = {};
  for (const k of Object.keys(store.links).sort((a, b) => Number(a) - Number(b) || a.localeCompare(b))) {
    sortedLinks[k] = store.links[k];
  }
  store.links = sortedLinks;
  store._meta = {
    ...(store._meta || {}),
    updatedAt: new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Warsaw' }),
  };

  fs.writeFileSync(OUT_PATH, JSON.stringify(store, null, 2) + '\n', 'utf8');
  console.log(`Zapisano ${OUT_PATH}: +${added} nowych, ${updated} zaktualizowanych (łącznie ${Object.keys(sortedLinks).length} ustaw, wczytano ${totalParsed} z plików).`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
