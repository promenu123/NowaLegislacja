#!/usr/bin/env node
/**
 * NowaLegislacja — COMPLETE real-data collector (v5).
 * Pulls official open data from EU & Polish registries:
 * 1. ALL EU legislative procedures 2021–2026:
 *    - Official FINAL PL & EN titles from adopted act (?aw) when enacted (never stale "Wniosek"!),
 *      or clean PL & EN titles from proposal (?pw) when pending
 *    - Full CELLAR stage milestones (Council, EP, Trilogue/Sign, OJ) + official Council ST document refs
 * 2. ALL ~1,025 adopted EU delegated & implementing acts (32021..32026) linked to parent base acts via CELLAR
 * 3. Deterministic Have Your Say COM(YYYY)NNN -> initiative ID, DG, FULL PL summary (no mid-sentence truncation!),
 *    PL + EN titles, feedback counts
 * 4. EU directive transposition deadlines, Polish NIM counts & CJEU actions vs Poland
 * 5. ALL Polish Wykaz prac legislacyjnych RM entries (full clean goal text) + EU/Sejm cross-links
 * 6. ALL Polish Sejm X kadencja processes + ELI links + pre-hydrated snapshot for 2026 & UE bills (0ms load, zero stuck spinners)
 * 7. Open Have Your Say consultations (with RODO-safe Polish org voices) & recent Comitology drafts
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const UA = 'NowaLegislacja/5.0 (open-data-collector)';
const BROWSER_HTML_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'pl-PL,pl;q=0.9,en-US;q=0.8,en;q=0.7',
};
const PL_GOV_PROXY_URL = (process.env.PL_GOV_PROXY_URL || '').trim();
const PL_GOV_PROXY_TOKEN = (process.env.PL_GOV_PROXY_TOKEN || '').trim();
const P = `PREFIX cdm: <http://publications.europa.eu/ontology/cdm#>\nPREFIX xsd: <http://www.w3.org/2001/XMLSchema#>\n`;
const TODAY = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Warsaw' });
const REFRESH_HYS = process.argv.includes('--refresh-hys');

function isPlGovDomain(url) {
  try { return /(^|\.)gov\.pl$/i.test(new URL(url).hostname); } catch { return false; }
}
function isPlGovProxyTarget(url) {
  try {
    const h = new URL(url).hostname.toLowerCase();
    return h === 'www.gov.pl' || h === 'gov.pl' || h === 'legislacja.rcl.gov.pl';
  } catch { return false; }
}
function resolveFetchTarget(url, headers = {}) {
  const outHeaders = { ...headers };
  let targetUrl = url;
  if (PL_GOV_PROXY_URL && isPlGovProxyTarget(url)) {
    if (PL_GOV_PROXY_URL.includes('{url}')) {
      targetUrl = PL_GOV_PROXY_URL.replace(/\{url\}/g, encodeURIComponent(url));
    } else if (PL_GOV_PROXY_URL.endsWith('=')) {
      targetUrl = `${PL_GOV_PROXY_URL}${encodeURIComponent(url)}`;
    } else if (PL_GOV_PROXY_URL.includes('?')) {
      targetUrl = `${PL_GOV_PROXY_URL}&url=${encodeURIComponent(url)}`;
    } else {
      targetUrl = `${PL_GOV_PROXY_URL}?url=${encodeURIComponent(url)}`;
    }
    if (PL_GOV_PROXY_TOKEN) outHeaders['X-Proxy-Token'] = PL_GOV_PROXY_TOKEN;
  }
  return { targetUrl, headers: outHeaders };
}

function synthesizeComCelex(r) {
  if (r?.com && /^5\d{4}[A-Z]{2}\d{4}/i.test(String(r.com).trim())) return String(r.com).trim();
  const dType = String(r?.dType || '').trim().toUpperCase();
  const dYr = String(r?.dYr || '').trim();
  const dNum = String(r?.dNum || '').trim();
  if (/^\d{4}$/.test(dYr) && /^\d+$/.test(dNum)) {
    const pad = dNum.padStart(4, '0');
    if (dType === 'COM') return `5${dYr}PC${pad}`;
    if (dType === 'JOIN') return `5${dYr}JC${pad}`;
    if (dType === 'SEC' || dType === 'SWD') return `5${dYr}SC${pad}`;
  }
  return String(r?.com || '').trim();
}

function buildSourceHealthEntry(prevDataset, key, { liveOk, liveCount = 0, fallbackUsed = false, note = '' }) {
  const nowIso = new Date().toISOString();
  const prevH = prevDataset?.sourceHealth?.[key] || {};
  const inheritedLiveOk = prevH.lastLiveOk || (!prevH.fallbackUsed && prevDataset?.generated ? prevDataset.generated : '');
  return {
    lastLiveOk: liveOk ? nowIso : inheritedLiveOk,
    liveCount: Number(liveCount || 0),
    fallbackUsed: Boolean(fallbackUsed),
    ...(note ? { note } : {}),
  };
}

async function fetchText(url, accept = 'application/json', tries = 3, timeoutMs = 60000) {
  let err;
  const baseHeaders = isPlGovDomain(url)
    ? { ...BROWSER_HTML_HEADERS, Accept: accept === 'text/html' ? BROWSER_HTML_HEADERS.Accept : `${accept}, ${BROWSER_HTML_HEADERS.Accept}` }
    : { 'User-Agent': UA, Accept: accept };
  const { targetUrl, headers } = resolveFetchTarget(url, baseHeaders);
  for (let i = 0; i < tries; i++) {
    try {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), timeoutMs);
      const res = await fetch(targetUrl, { headers, signal: ac.signal });
      clearTimeout(t);
      if (res.status === 204) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      err = e;
      await new Promise(r => setTimeout(r, 800 * (i + 1)));
    }
  }
  console.error('FAIL', url, err?.message || err);
  return null;
}

async function fetchJSON(url, accept = 'application/json', tries = 3, timeoutMs = 45000) {
  const s = await fetchText(url, accept, tries, timeoutMs);
  if (!s) return null;
  try { return JSON.parse(s); } catch { return null; }
}

async function mapPool(items, concurrency, fn) {
  const out = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const i = idx++;
      out[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length || 1) }, worker));
  return out;
}

async function sparql(q) {
  const endpoint = 'https://publications.europa.eu/webapi/rdf/sparql';
  if (q.length > 1800) {
    let err;
    for (let i = 0; i < 3; i++) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/sparql-results+json' },
          body: new URLSearchParams({ query: q }).toString(),
          signal: AbortSignal.timeout(60000),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const d = await res.json();
        if (!d?.results?.bindings) return [];
        return d.results.bindings.map(b => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])));
      } catch (e) {
        err = e;
        await new Promise(r => setTimeout(r, 800 * (i + 1)));
      }
    }
    console.error('FAIL SPARQL POST', err?.message || err);
    return [];
  }
  const u = endpoint + '?' + new URLSearchParams({ query: q });
  const d = await fetchJSON(u, 'application/sparql-results+json');
  if (!d?.results?.bindings) return [];
  return d.results.bindings.map(b => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])));
}

function clean(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;|&#34;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\u00a0/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
function truncWord(s, n) {
  const str = clean(s);
  if (str.length <= n) return str;
  return str.slice(0, n - 1).replace(/\s+\S*$/, '').replace(/[,;:\-–(]+$/, '').trimEnd() + '…';
}
function safeIso(v) {
  const s = String(v || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && s >= '1990-01-01' ? s : '';
}

function cleanProposalTitlePl(raw, signed) {
  let t = clean(raw);
  if (signed) {
    t = t
      .replace(/^Wniosek\s+ROZPORZĄDZENIE\s+PARLAMENTU\s+EUROPEJSKIEGO\s+I\s+RADY\b/i, 'Rozporządzenie Parlamentu Europejskiego i Rady (przyjęte)')
      .replace(/^Wniosek\s+DYREKTYWA\s+PARLAMENTU\s+EUROPEJSKIEGO\s+I\s+RADY\b/i, 'Dyrektywa Parlamentu Europejskiego i Rady (przyjęta)')
      .replace(/^Wniosek\s+DECYZJA\s+PARLAMENTU\s+EUROPEJSKIEGO\s+I\s+RADY\b/i, 'Decyzja Parlamentu Europejskiego i Rady (przyjęta)')
      .replace(/^Wniosek\s+ROZPORZĄDZENIE\s+RADY\b/i, 'Rozporządzenie Rady (przyjęte)')
      .replace(/^Wniosek\s+DYREKTYWA\s+RADY\b/i, 'Dyrektywa Rady (przyjęta)')
      .replace(/^Wniosek\s+DECYZJA\s+RADY\b/i, 'Decyzja Rady (przyjęta)');
  } else {
    t = t
      .replace(/^Wniosek\s+ROZPORZĄDZENIE\s+PARLAMENTU\s+EUROPEJSKIEGO\s+I\s+RADY\b/i, 'Projekt rozporządzenia Parlamentu Europejskiego i Rady')
      .replace(/^Wniosek\s+DYREKTYWA\s+PARLAMENTU\s+EUROPEJSKIEGO\s+I\s+RADY\b/i, 'Projekt dyrektywy Parlamentu Europejskiego i Rady')
      .replace(/^Wniosek\s+DECYZJA\s+PARLAMENTU\s+EUROPEJSKIEGO\s+I\s+RADY\b/i, 'Projekt decyzji Parlamentu Europejskiego i Rady')
      .replace(/^Wniosek\s+ROZPORZĄDZENIE\s+RADY\b/i, 'Projekt rozporządzenia Rady')
      .replace(/^Wniosek\s+DYREKTYWA\s+RADY\b/i, 'Projekt dyrektywy Rady')
      .replace(/^Wniosek\s+DECYZJA\s+RADY\b/i, 'Projekt decyzji Rady')
      .replace(/^Wniosek\s+dotyczący\s+rozporządzenia\b/i, 'Projekt rozporządzenia')
      .replace(/^Wniosek\s+dotyczący\s+dyrektywy\b/i, 'Projekt dyrektywy')
      .replace(/^Wniosek\s+dotyczący\s+decyzji\b/i, 'Projekt decyzji');
  }
  return t;
}

function cleanProposalTitleEn(raw, isSigned) {
  let t = clean(raw)
    .replace(/^Proposal for a\s+REGULATION OF THE EUROPEAN PARLIAMENT AND OF THE COUNCIL\b/i, 'Proposal for a Regulation of the European Parliament and of the Council')
    .replace(/^Proposal for a\s+DIRECTIVE OF THE EUROPEAN PARLIAMENT AND OF THE COUNCIL\b/i, 'Proposal for a Directive of the European Parliament and of the Council')
    .replace(/^Proposal for a\s+DECISION OF THE EUROPEAN PARLIAMENT AND OF THE COUNCIL\b/i, 'Proposal for a Decision of the European Parliament and of the Council')
    .replace(/^Proposal for a\s+COUNCIL REGULATION\b/i, 'Proposal for a Council Regulation')
    .replace(/^Proposal for a\s+COUNCIL DIRECTIVE\b/i, 'Proposal for a Council Directive')
    .replace(/^Proposal for a\s+COUNCIL DECISION\b/i, 'Proposal for a Council Decision');
  if (isSigned) {
    t = t
      .replace(/^Proposal for a\s+Regulation of the European Parliament and of the Council\b/i, 'Regulation of the European Parliament and of the Council (adopted)')
      .replace(/^Proposal for a\s+Directive of the European Parliament and of the Council\b/i, 'Directive of the European Parliament and of the Council (adopted)')
      .replace(/^Proposal for a\s+Decision of the European Parliament and of the Council\b/i, 'Decision of the European Parliament and of the Council (adopted)')
      .replace(/^Proposal for a\s+Council Regulation\b/i, 'Council Regulation (adopted)')
      .replace(/^Proposal for a\s+Council Directive\b/i, 'Council Directive (adopted)')
      .replace(/^Proposal for a\s+Council Decision\b/i, 'Council Decision (adopted)');
  }
  return t;
}

function normKey(s) {
  return clean(s).toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l')
    .replace(/^(rzadowy|poselski|senacki|obywatelski|prezydencki|komisyjny)\s+projekt\s+ustawy\s+/, '')
    .replace(/^projekt\s+ustawy\s+/, '')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

function parseSemicolonCSV(text) {
  const rows = [];
  let row = [], field = '', inQ = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQ) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; }
        else inQ = false;
      } else field += ch;
    } else {
      if (ch === '"') inQ = true;
      else if (ch === ';') { row.push(field); field = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && src[i + 1] === '\n') i++;
        row.push(field); field = '';
        if (row.length > 1 || row[0] !== '') rows.push(row);
        row = [];
      } else field += ch;
    }
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  if (!rows.length) return [];
  const head = rows[0];
  return rows.slice(1).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

function diffDays(a, b) { return Math.round((new Date(b) - new Date(a)) / 86400000); }
function medianStats(arr) {
  const a = [...arr].sort((x, y) => x - y);
  if (!a.length) return null;
  const n = a.length;
  const q = p => a[Math.min(n - 1, Math.floor(n * p))];
  const median = n % 2 ? a[(n - 1) / 2] : Math.round((a[n / 2 - 1] + a[n / 2]) / 2);
  return { n, median, p25: q(0.25), p75: q(0.75) };
}

function celexToActNum(celex) {
  const m = (celex || '').match(/^3(\d{4})([LRD])(\d{4})$/);
  return m ? `${m[1]}/${parseInt(m[3], 10)}` : null;
}

function comRefToCelex(ref) {
  const m = String(ref || '').match(/COM\((\d{4})\)\s*(\d{1,4})/i);
  if (!m) return null;
  return `5${m[1]}PC${m[2].padStart(4, '0')}`;
}

function isoSlashDate(s) {
  const m = String(s || '').match(/(\d{4})[\/-](\d{2})[\/-](\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : '';
}

function detectSejmInitiator(title, typ) {
  const tl = clean(title).toLowerCase();
  if (tl.startsWith('rządowy projekt')) return 'r';
  if (tl.startsWith('senacki projekt')) return 's';
  if (tl.startsWith('poselski projekt')) return 'p';
  if (tl.startsWith('obywatelski projekt')) return 'o';
  if (tl.startsWith('prezydencki projekt') || tl.startsWith('przedstawiony przez prezydenta')) return 'pr';
  if (tl.startsWith('komisyjny projekt')) return 'k';
  if (typ && typ.toLowerCase().includes('uchwał')) return 'u';
  return 'i';
}

/* ---------- Have Your Say COM(2021..2026) -> exact Initiative Map (FULL PL summary + EN title) ---------- */
async function buildHysComMap() {
  const cachePath = path.join(DATA_DIR, 'hys-com-cache-v5.json');
  if (!REFRESH_HYS && fs.existsSync(cachePath)) {
    const stat = fs.statSync(cachePath);
    if (Date.now() - stat.mtimeMs < 24 * 3600 * 1000) {
      const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      console.error('  Using cached v5 HYS COM map:', Object.keys(cached).length, 'COM refs');
      return cached;
    }
  }
  // Reuse known HYS IDs from v3 cache if present to skip slow searchInitiatives pagination on unchanged runs
  const oldCachePath = path.join(DATA_DIR, 'hys-com-cache.json');
  const ids = new Set();
  if (!REFRESH_HYS && fs.existsSync(oldCachePath)) {
    const old = JSON.parse(fs.readFileSync(oldCachePath, 'utf8'));
    for (const v of Object.values(old)) if (v?.id) ids.add(Math.round(v.id));
    console.error(`  Seeded ${ids.size} HYS IDs from prior cache; fetching full v5 details (PL+EN+full summary)...`);
  }
  if (ids.size < 200) {
    console.error('  Querying Have Your Say searchInitiatives for COM(2020..2026) in parallel...');
    const years = [2020, 2021, 2022, 2023, 2024, 2025, 2026];
    await mapPool(years, 6, async yr => {
      for (let page = 0; page < 4; page++) {
        const u = 'https://ec.europa.eu/info/law/better-regulation/brpapi/searchInitiatives?' +
          new URLSearchParams({ text: `COM(${yr})`, page: String(page), size: '100', language: 'EN' });
        const d = await fetchJSON(u, 'application/json', 2, 35000);
        const pg = d?.initiativeResultDtoPage;
        if (!pg?.content?.length) break;
        for (const x of pg.content) ids.add(Math.round(x.id));
        if (pg.last) break;
      }
    });
  }
  const idList = [...ids];
  console.error(`  Fetching groupInitiatives details for ${idList.length} HYS initiatives...`);

  const comMap = {};
  await mapPool(idList, 20, async id => {
    const det = await fetchJSON(`https://ec.europa.eu/info/law/better-regulation/brpapi/groupInitiatives/${id}`, 'application/json', 2, 25000);
    if (!det) return;
    const pubs = det.publications || [];
    const comCelexes = new Set();
    for (const p of pubs) {
      const c = comRefToCelex(p.reference);
      if (c) comCelexes.add(c);
    }
    const topC = comRefToCelex(det.reference);
    if (topC) comCelexes.add(topC);
    if (!comCelexes.size) return;

    const tr = det.initiativeTranslations || [];
    const plTitle = clean(tr.find(t => t.language === 'PL' && t.field === 'SHORT_TITLE')?.value || det.shortTitle);
    const enTitle = clean(det.shortTitle || '');
    // FULL official PL summary (NEVER chop mid-sentence with ellipsis!)
    const plSum = clean(tr.find(t => t.language === 'PL' && t.field === 'SUMMARY')?.value || det.dossierSummary || '');
    let totalFb = 0;
    let consultStart = '';
    let consultEnd = '';
    let isOpen = det.receivingFeedbackStatus === 'OPEN';
    const consultTypes = new Set(['CALL_FOR_EVIDENCE', 'OPC_LAUNCHED', 'IIA', 'ROADMAP', 'PROP_REG', 'PROP_DIR', 'PROP_DEC', 'COMMUNIC']);
    for (const p of pubs) {
      totalFb += Number(p.totalFeedback || 0);
      if (p.feedbackStatus === 'OPEN') isOpen = true;
      if (consultTypes.has(p.type)) {
        const sd = isoSlashDate(p.startDate || p.publishedDate);
        const ed = isoSlashDate(p.endDate);
        if (sd && (!consultStart || sd < consultStart)) consultStart = sd;
        if (ed && (!consultEnd || ed > consultEnd)) consultEnd = ed;
      }
    }
    const entry = {
      id: Math.round(det.id),
      t: plTitle,
      te: enTitle !== plTitle ? enTitle : '',
      dg: det.dg || '',
      st: isOpen ? 'OPEN' : 'CLOSED',
      cd: consultStart,
      ce: consultEnd,
      fb: totalFb,
      sum: plSum,
    };
    for (const celex of comCelexes) {
      if (!comMap[celex] || (entry.fb > comMap[celex].fb)) comMap[celex] = entry;
    }
  });

  fs.writeFileSync(cachePath, JSON.stringify(comMap), 'utf8');
  console.error('  Mapped COM refs -> exact Have Your Say IDs (full summaries):', Object.keys(comMap).length);
  return comMap;
}

/* ---------- Batch fetch PL & EN titles from CELLAR for a list of CELEX codes ---------- */
async function fetchCelexTitles(celexList, langUri) {
  const map = new Map();
  const unique = [...new Set(celexList.filter(Boolean))];
  for (let i = 0; i < unique.length; i += 60) {
    const vals = unique.slice(i, i + 60).map(c => `"${c}"^^xsd:string`).join(' ');
    const rows = await sparql(P + `SELECT ?c ?t WHERE {
      VALUES ?c { ${vals} } ?w cdm:resource_legal_id_celex ?c .
      ?e cdm:expression_belongs_to_work ?w ; cdm:expression_uses_language <${langUri}> ; cdm:expression_title ?t .
    }`);
    for (const r of rows) if (!map.has(r.c)) map.set(r.c, clean(r.t));
  }
  return map;
}

async function collectComitology(procByActNum) {
  /* 8. Comitology Register substantive draft implementing acts (2025–2026):
        100% retention for priority compliance committees/base acts (Track 1: PPWR/ESPR/CBAM/EUDR/REACH/Batteries/ETS;
        Track 2: AI Act/CRA/NIS2/CSA/eIDAS/Data Act/DORA) + up to 180 latest general drafts across other DGs.
        Preserves FULL revision history (`revs`: D.../01, /02, /03) and linked Annexes (`annexes`) without overwriting! */
  console.error('8/9 Loading Comitology Register draft implementing acts (full revision history + annexes)...');
  const dmCacheFresh = fs.existsSync('/tmp/dm.csv') && (Date.now() - fs.statSync('/tmp/dm.csv').mtimeMs < 12 * 3600 * 1000);
  let comitText = dmCacheFresh
    ? fs.readFileSync('/tmp/dm.csv', 'utf8')
    : await fetchText('https://ec.europa.eu/transparency/comitology-register/core/api/front/datasets/draftMeasures?lang=en', 'text/csv', 2, 90000);
  if (comitText && !dmCacheFresh) {
    try { fs.writeFileSync('/tmp/dm.csv', comitText, 'utf8'); } catch {}
  }
  const comitology = [];
  const SKIP_MAIN_ONLY = /^(product information|corrigendum)$/i;
  const PRIORITY_CM = new Set([
    'C37000', 'C130300', 'C127000', 'C128600', 'C34200', 'C13600', 'C07900', // Track 1: Packaging/Waste/Batteries, ESPR, CBAM, EUDR, REACH, ETS, Ecodesign
    'C129100', 'C130100', 'C106400', 'C47300', // Track 2: AI Act, CRA, Cybersecurity Act, eIDAS 2.0
  ]);
  const PRIORITY_BA_RX = /\b((?:regulation|directive)[^;\n]{0,40}(?:2025\/40|2024\/1781|2023\/956|2023\/1115|2023\/1542|1907\/2006|1272\/2008|2003\/87|2008\/98|2024\/1689|2024\/2847|2022\/2555|2019\/881|2024\/1183|2023\/2854|2022\/2554)|packaging and packaging waste|ecodesign for sustainable|carbon border adjustment|deforestation|batteries and waste batteries|artificial intelligence|cyber resilience|high common level of cybersecurity)\b/i;
  const isAnnexTitle = t => /^(draft\s+)?annex(es)?\b|^załącznik\b/i.test(String(t || '').trim());
  if (comitText) {
    const lines = comitText.split(/\r?\n/);
    const header = lines[0];
    const byBase = new Map();
    const pendingAnnexes = new Map(); // baseDoc -> Annex rows (even if Annex row appears before main row!)
    const allRevsByBase = new Map();  // baseDoc -> Map<doc+annex, revObj>
    for (let i = 1; i < lines.length; i++) {
      const ln = lines[i];
      if (!ln || (!ln.includes(';2026-') && !ln.includes(';2025-'))) continue;
      const r = parseSemicolonCSV(header + '\n' + ln)[0];
      if (!r || !r.Document) continue;
      const fullTitle = cleanWorkTitle(clean(r['Document title']));
      const title = fullTitle;
      if (!title || SKIP_MAIN_ONLY.test(title)) continue;
      let dt = clean(r['Status Date'] || '');
      if (!dt || dt > TODAY) {
        const endD = clean(r['Dossier end date'] || '');
        const startD = clean(r['Dossier start date'] || '');
        dt = (endD && endD <= TODAY) ? endD : ((startD && startD <= TODAY) ? startD : '');
      }
      if (!dt || dt < '2025-01-01') continue;
      const cm = clean(r['Committee Code'] || '');
      const ba = clean(r['Basic legal act']).slice(0, 200);
      const isPrio = PRIORITY_CM.has(cm) || PRIORITY_BA_RX.test(`${fullTitle} | ${ba}`);
      if (!isPrio && dt < '2025-06-01') continue;
      const baseDoc = r.Document.replace(/\/\d+$/, '');
      const rev = parseInt((r.Document.match(/\/(\d+)$/) || [0, 0])[1], 10);
      const annex = isAnnexTitle(title);

      if (annex) {
        if (!pendingAnnexes.has(baseDoc)) pendingAnnexes.set(baseDoc, []);
        pendingAnnexes.get(baseDoc).push({
          doc: r.Document,
          rev,
          d: dt,
          t: title,
          u: r['URL'] || '',
        });
        continue;
      }
      if (title.length < 18) continue;

      if (!allRevsByBase.has(baseDoc)) allRevsByBase.set(baseDoc, new Map());
      const revMap = allRevsByBase.get(baseDoc);
      const revKey = r.Document;
      const existingRev = revMap.get(revKey);
      if (!existingRev || dt >= (existingRev.d || '')) {
        revMap.set(revKey, {
          doc: r.Document,
          rev,
          d: dt,
          op: r['Opinion'] || r['Status'] || '',
          stTxt: clean(r['Status'] || ''),
          t: title,
          u: r['URL'] || '',
        });
      }

      const prev = byBase.get(baseDoc);
      if (!prev || rev > prev.rev || (rev === prev.rev && dt > prev.dt)) {
        const bm = ba.match(/(202\d\/\d{1,4})/);
        byBase.set(baseDoc, {
          baseDoc,
          rev,
          isPrio,
          dt,
          item: {
            id: 'comit-' + r.Document.replace(/[^A-Za-z0-9]+/g, '-'),
            baseDoc,
            doc: r.Document,
            t: title,
            cm,
            cmName: clean(r['Committee Name'] || r['Committee'] || ''),
            d: dt,
            op: r['Opinion'] || r['Status'] || '',
            pt: clean(r['Procedure'] || r['Procedure type'] || ''),
            stTxt: clean(r['Status'] || ''),
            srv: clean(r['Service'] || r['DG'] || ''),
            ba,
            proc: bm ? (procByActNum.get(bm[1]) || '') : '',
            u: r['URL'] || '',
          },
        });
      }
    }
    for (const entry of byBase.values()) {
      const revs = [...(allRevsByBase.get(entry.baseDoc)?.values() || [])]
        .sort((a, b) => (a.rev - b.rev) || (a.d || '').localeCompare(b.d || ''));
      const seenA = new Set();
      const annexes = (pendingAnnexes.get(entry.baseDoc) || [])
        .filter(a => { const k = `${a.doc}|${a.t}`; return !seenA.has(k) && seenA.add(k); })
        .sort((a, b) => (a.rev - b.rev) || (a.d || '').localeCompare(b.d || ''));
      if (revs.length) entry.item.revs = revs;
      if (annexes.length) entry.item.annexes = annexes;
    }
    const allSorted = [...byBase.values()].sort((a, b) => (b.dt || '').localeCompare(a.dt || ''));
    const prioItems = allSorted.filter(x => x.isPrio).map(x => x.item);
    const genItems = allSorted.filter(x => !x.isPrio).slice(0, 180).map(x => x.item);
    comitology.push(...prioItems, ...genItems);
    comitology.sort((a, b) => (b.d || '').localeCompare(a.d || ''));
    const multiRev = comitology.filter(c => (c.revs || []).length > 1).length;
    const withAnnex = comitology.filter(c => (c.annexes || []).length > 0).length;
    console.error(`  Comitology kept: ${comitology.length} unique measures (priority: ${prioItems.length}, general: ${genItems.length}, multi-revision: ${multiRev}, with annexes: ${withAnnex})`);
  }
  return comitology;
}

/* ---------- Sector Connectors: Polish Ministerial Ordinances (MKiŚ / MC) + EU Technical Guidance (ENISA / AI Office / CRA) ---------- */
async function collectMinisterialAndGuidance() {
  console.error('8b/9 Loading sector sources (MKiŚ & MC ministerial ordinances + ENISA & EC CRA/AI Office guidance)...');
  const ministerial = [];
  const guidance = [];
  const seenMin = new Set();
  const seenGuid = new Set();

  // 1. Sejm ELI API: published 2025–2026 ministerial ordinances for all 4 Radars (MKiŚ, MC, MF)
  const IND_RX = /opakowan|odpad|bdo|kaucyjn|kaucj|recykling|produktow|bateri|akumulator|emisj.*(?:gaz|co2|przemysł)|cbam|chemikal|ekoprojekt|surowc|tworzyw|sprzęt.*elektr|zsee|wylesian|gospodark.*obiegu/i;
  const IND_EXCL = /rezerwat|parku narodow|ochrony przyrody|łowieck|gatunk.*roślin|gatunk.*zwierząt|pomnik.*przyrody|obszar.*natura 2000|leśn.*kompleks|biopaliw|paliw ciekł|drewn.*energetyczn|efektywnoś.*energetyczn|podziemn.*składowisk|ciepł|wodociąg/i;
  const CYB_RX = /cyber|ksc|incydent|bezpieczeństw.*system|sztuczn.*inteligen|(?<![\p{L}\p{N}])dora(?![\p{L}\p{N}])|eidas|tożsamoś.*cyfrow|usług.*zaufan|infrastruktur.*krytyczn|krajow.*ram.*interoperacyj/iu;
  const CYB_EXCL = /legitymacj.*uke|rachunkowoś.*regulacyjn|numeracj|zasilani.*obiekt|niepełnosprawn|upadłoś|utrwalani.*danych|profil.*zaufan|mobywatel|abonament.*rtv|pocztow|taryf.*telekom/i;
  const ESG_RX = /odnawialn.*źród|biopaliw|biokomponent|efektywnoś.*energetyczn|charakterystyk.*energetyczn|handl.*uprawnien.*emisj|system.*energetyczn|taryf.*energi|prosument|biometan|wodor|f-gaz|fluorowan.*gaz|sprawozdawczoś.*zrównoważon|rachunkowoś.*zrównoważon/i;
  const ESG_EXCL = /rezerwat|parku narodow|ochrony przyrody|łowieck|gatunk|pomnik.*przyrody|natura 2000|kombatant|leśn.*kompleks/i;
  const FIN_RX = /bankow|kryptoaktyw|praniu pieniędzy|przeciwdziałani.*praniu|usług.*płatnicz|płatnoś.*natychmiast|rynku kapitałow|obrocie instrumentami|fundusz.*inwestycyjn|nadzor.*finansow|biegłych rewident|ubezpieczeniow.*kapitał|operacyjn.*odpornoś.*cyfrow/i;
  const FIN_EXCL = /akcyz|celn|banderol|hazard|alkohol|tytoni|kas.*rejestruj|podatk.*dochodow|podatk.*roln|loteri|spółdzielni mieszkaniow|egzekucj.*administracyjn/i;

  const eliQueries = [
    { sector: 'industry', org: 'MKiŚ', rx: IND_RX, excl: IND_EXCL, yr: 2026, q: 'Ministra%20Klimatu' },
    { sector: 'industry', org: 'MKiŚ', rx: IND_RX, excl: IND_EXCL, yr: 2025, q: 'Ministra%20Klimatu' },
    { sector: 'cyber', org: 'MC', rx: CYB_RX, excl: CYB_EXCL, yr: 2026, q: 'Ministra%20Cyfryzacji' },
    { sector: 'cyber', org: 'MC', rx: CYB_RX, excl: CYB_EXCL, yr: 2025, q: 'Ministra%20Cyfryzacji' },
    { sector: 'esg', org: 'MKiŚ', rx: ESG_RX, excl: ESG_EXCL, yr: 2026, q: 'Ministra%20Klimatu' },
    { sector: 'esg', org: 'MKiŚ', rx: ESG_RX, excl: ESG_EXCL, yr: 2025, q: 'Ministra%20Klimatu' },
    { sector: 'finance', org: 'MF', rx: FIN_RX, excl: FIN_EXCL, yr: 2026, q: 'Ministra%20Finans%C3%B3w' },
    { sector: 'finance', org: 'MF', rx: FIN_RX, excl: FIN_EXCL, yr: 2025, q: 'Ministra%20Finans%C3%B3w' },
  ];

  for (const cfg of eliQueries) {
    try {
      const data = await fetchJSON(
        `https://api.sejm.gov.pl/eli/acts/search?publisher=DU&year=${cfg.yr}&type=Rozporz%C4%85dzenie&title=${cfg.q}&limit=200`,
        'application/json', 2, 20000
      );
      for (const it of data?.items || []) {
        const title = clean(it.title || '');
        if (!title || !cfg.rx.test(title)) continue;
        if (cfg.excl && cfg.excl.test(title)) continue;
        if (cfg.org === 'MKiŚ' && !/Klimatu i Środowiska/i.test(title)) continue;
        if (cfg.org === 'MC' && !/Cyfryzacji/i.test(title)) continue;
        if (cfg.org === 'MF' && !/Finansów/i.test(title)) continue;
        const eli = clean(it.ELI || '');
        const dedupKey = `${cfg.sector}:${eli}`;
        if (!/^DU\/\d{4}\/\d+$/i.test(eli) || seenMin.has(dedupKey)) continue;
        seenMin.add(dedupKey);
        const [, y, p] = eli.split('/');
        ministerial.push({
          id: `min-${cfg.sector === 'industry' || cfg.sector === 'cyber' ? '' : cfg.sector + '-'}${eli.replace(/\//g, '-')}`,
          sector: cfg.sector,
          org: cfg.org,
          kind: 'ordinance',
          code: `Dz.U. ${y} poz. ${p}`,
          eli,
          t: title,
          d: safeIso(it.promulgation),
          eif: safeIso(it.entryIntoForce),
          st: it.status === 'obowiązujący' || !it.status ? 'Obowiązuje (Dz.U.)' : clean(it.status),
          u: `https://dziennikustaw.gov.pl/DU/${y}/${p}`,
        });
      }
    } catch (e) {
      console.error(`  ELI ${cfg.org} ${cfg.yr} warn:`, e.message);
    }
  }

  // 2. Gov.pl Ministerstwo Cyfryzacji: in-progress draft ordinances (deduplicated & excluding already-enacted statutory bills like KSC/AI Act)
  const seenMcNorm = new Set();
  const MC_ENACTED_BILLS = /projekt ustawy o systemach sztucznej inteligencji|projekt ustawy o zmianie ustawy o krajowym systemie cyberbezpieczeństwa/i;
  try {
    const mcHtml = await fetchText('https://www.gov.pl/web/cyfryzacja/projekty-aktow-prawnych', 'text/html', 2, 20000);
    if (mcHtml) {
      const linkRx = /<a[^>]+href="(\/web\/cyfryzacja\/(?:projekt-[^"]+|zarzadzenia-pelnomocnika[^"]+))"[^>]*>([\s\S]*?)<\/a>/gi;
      let m;
      while ((m = linkRx.exec(mcHtml)) !== null) {
        const rel = m[1].trim();
        const title = clean(m[2].replace(/<[^>]+>/g, ' '));
        if (!title || title.length < 22 || !CYB_RX.test(title)) continue;
        if (CYB_EXCL.test(title) || MC_ENACTED_BILLS.test(title)) continue;
        const url = `https://www.gov.pl${rel}`;
        const normKey = title.toLowerCase().replace(/\s*\([a-z]{1,4}\d+\)\s*$/i, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
        if (seenMin.has(url) || seenMcNorm.has(normKey)) continue;
        seenMin.add(url);
        seenMcNorm.add(normKey);
        const slugTail = rel.split('/').pop() || '';
        const symMatch = title.match(/\(([A-Z]{1,4}\d+)\)\s*$/);
        const slugHash = crypto.createHash('sha1').update(rel).digest('hex').slice(0, 8);
        const uniqId = symMatch ? `mc-draft-${symMatch[1].toLowerCase()}-${slugHash}` : `mc-draft-${slugTail.slice(0, 20)}-${slugHash}`;
        ministerial.push({
          id: uniqId,
          sector: 'cyber',
          org: 'MC',
          kind: 'draft',
          code: symMatch ? `Projekt MC (${symMatch[1]})` : 'Projekt MC',
          eli: '',
          t: title,
          d: '',
          eif: '',
          st: 'Prace w resorcie (MC)',
          u: url,
        });
      }
    }
  } catch (e) {
    console.error('  Gov.pl MC drafts warn:', e.message);
  }
  if (!ministerial.some(m => m.org === 'MC' && m.kind === 'draft')) {
    try {
      const dsP = path.join(DATA_DIR, 'dataset.json');
      if (fs.existsSync(dsP)) {
        const prev = JSON.parse(fs.readFileSync(dsP, 'utf8')).ministerial || [];
        for (const m of prev) {
          if (m.org === 'MC' && m.kind === 'draft' && !seenMin.has(m.u)) {
            seenMin.add(m.u);
            ministerial.push(m);
          }
        }
      }
    } catch {}
  }

  // 3. Current gov.pl MKiŚ legislative page (replaces deprecated archival bip.mos.gov.pl)
  ministerial.push({
    id: 'mkis-prawo-govpl',
    sector: 'industry',
    org: 'MKiŚ',
    kind: 'schedule',
    code: 'BIP MKiŚ',
    eli: '',
    t: 'Akty prawne i projekty rozporządzeń Ministra Klimatu i Środowiska (aktualny serwis gov.pl/web/klimat)',
    d: '',
    eif: '',
    st: 'Oficjalny wykaz resortowy',
    u: 'https://www.gov.pl/web/klimat/prawo',
  });

  ministerial.sort((a, b) => (b.d || '').localeCompare(a.d || ''));

  // 4. ENISA Publications (live scrape of official CRA / NIS2 / SBOM / AI advisories)
  try {
    const enisaHtml = await fetchText('https://www.enisa.europa.eu/publications', 'text/html', 2, 20000);
    if (enisaHtml) {
      const pubRx = /<a[^>]+href="(\/publications\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
      let m;
      while ((m = pubRx.exec(enisaHtml)) !== null) {
        const slug = m[1].trim();
        const title = clean(m[2].replace(/<[^>]+>/g, ' '));
        if (!title || title.length < 18 || /^(read more|download|publications|view all)/i.test(title)) continue;
        if (!/\b(cra|nis2|nis 2|cyber|sbom|software bill|secure update|ai|eucc|certification|vulnerability|dora|resilience)\b/i.test(title)) continue;
        const url = `https://www.enisa.europa.eu${slug}`;
        if (seenGuid.has(url)) continue;
        seenGuid.add(url);
        const tag = /\bcra\b|sbom|secure update|software bill/i.test(title) ? 'CRA'
          : (/\bnis\s?2\b/i.test(title) ? 'NIS2 / KSC' : (/\bai\b|frontier ai/i.test(title) ? 'AI Act' : 'Cyber UE'));
        guidance.push({
          id: 'enisa-' + slug.split('/').pop().slice(0, 48),
          sector: 'cyber',
          org: 'ENISA',
          tag,
          t: title.slice(0, 220),
          d: /2026/.test(title) ? '2026-12-01' : '',
          u: url,
        });
      }
    }
  } catch (e) {
    console.error('  ENISA pubs warn:', e.message);
  }

  // 5. Verified HTTP-200 official EU guidance portals across all 4 Radars
  const ecGuidanceChecks = [
    { sector: 'cyber', org: 'Komisja UE', tag: 'CRA', t: 'Cyber Resilience Act — wytyczne wdrożeniowe KE dla producentów sprzętu i oprogramowania', u: 'https://digital-strategy.ec.europa.eu/en/policies/cra-manufacturers' },
    { sector: 'cyber', org: 'Komisja UE', tag: 'CRA', t: 'CRA: nowe wytyczne Komisji Europejskiej wspierające terminowe wdrożenie aktu o cyberodporności', u: 'https://digital-strategy.ec.europa.eu/en/library/commission-publishes-new-guidance-support-timely-cyber-resilience-act-implementation' },
    { sector: 'cyber', org: 'EU AI Office', tag: 'AI Act', t: 'EU AI Office — wytyczne dotyczące zakresu obowiązków dostawców modeli AI ogólnego przeznaczenia (GPAI)', u: 'https://digital-strategy.ec.europa.eu/en/policies/guidelines-gpai-providers' },
    { sector: 'cyber', org: 'EU AI Office', tag: 'AI Act', t: 'Kodeks postępowania dla modeli AI ogólnego przeznaczenia (General-Purpose AI Code of Practice)', u: 'https://digital-strategy.ec.europa.eu/en/policies/contents-code-gpai' },
    { sector: 'cyber', org: 'EU AI Office', tag: 'AI Act', t: 'European AI Office — centralna strona nadzoru i wdrożenia AI Act', u: 'https://digital-strategy.ec.europa.eu/en/policies/ai-office' },
    { sector: 'industry', org: 'Komisja UE', tag: 'CBAM', t: 'CBAM — oficjalny portal KE (okres docelowy 2026+, rejestr, wzory, wartości domyślne)', u: 'https://taxation-customs.ec.europa.eu/carbon-border-adjustment-mechanism_en' },
    { sector: 'industry', org: 'Komisja UE', tag: 'PPWR', t: 'PPWR — oficjalna strona KE ds. opakowań i odpadów opakowaniowych (akty wtórne i FAQ)', u: 'https://environment.ec.europa.eu/topics/waste-and-recycling/packaging-waste_en' },
    { sector: 'industry', org: 'Komisja UE', tag: 'ESPR', t: 'ESPR — oficjalny portal wdrożeniowy KE (plan prac 2025–2030, Forum Ekoprojektu i paszport produktu DPP)', u: 'https://green-forum.ec.europa.eu/implementing-ecodesign-sustainable-products-regulation_en' },
    { sector: 'industry', org: 'Komisja UE', tag: 'EUDR', t: 'EUDR — oficjalny portal wdrożeniowy KE (wytyczne, FAQ, system informacyjny i harmonogram)', u: 'https://green-forum.ec.europa.eu/nature-and-biodiversity/deforestation-regulation-implementation_en' },
    // ESG & Energia (all verified HTTP 200)
    { sector: 'esg', org: 'Komisja UE', tag: 'CSRD / Omnibus', t: 'CSRD — oficjalny portal KE ds. sprawozdawczości zrównoważonego rozwoju i uproszczeń Omnibus', u: 'https://finance.ec.europa.eu/capital-markets-union-and-financial-markets/company-reporting-and-auditing/company-reporting/corporate-sustainability-reporting_en' },
    { sector: 'esg', org: 'Komisja UE', tag: 'CSDDD', t: 'CSDDD — wytyczne KE dotyczące należytej staranności przedsiębiorstw w łańcuchu wartości', u: 'https://commission.europa.eu/business-economy-euro/doing-business-eu/sustainability-due-diligence-responsible-business/corporate-sustainability-due-diligence_en' },
    { sector: 'esg', org: 'Komisja UE', tag: 'ETS / ETS2', t: 'EU ETS i ETS2 — oficjalny portal KE ds. systemu handlu uprawnieniami do emisji CO2', u: 'https://climate.ec.europa.eu/eu-action/eu-emissions-trading-system-eu-ets_en' },
    { sector: 'esg', org: 'Komisja UE', tag: 'RED III / OZE', t: 'RED III — oficjalny portal KE ds. dyrektywy o odnawialnych źródłach energii i paliwach RFNBO', u: 'https://energy.ec.europa.eu/topics/renewable-energy/renewable-energy-directive-targets-and-rules/renewable-energy-directive_en' },
    { sector: 'esg', org: 'Komisja UE', tag: 'EPBD / EED', t: 'EPBD — portal KE ds. charakterystyki energetycznej budynków (dyrektywa 2024/1275)', u: 'https://energy.ec.europa.eu/topics/energy-efficiency/energy-performance-buildings/energy-performance-buildings-directive_en' },
    { sector: 'esg', org: 'Komisja UE', tag: 'EPBD / EED', t: 'EED — portal KE ds. dyrektywy o efektywności energetycznej (2023/1791)', u: 'https://energy.ec.europa.eu/topics/energy-efficiency/energy-efficiency-targets-directive-and-rules/energy-efficiency-directive_en' },
    { sector: 'esg', org: 'Komisja UE', tag: 'F-gazy', t: 'F-gazy — portal KE ds. fluorowanych gazów cieplarnianych (rozp. 2024/573 i akty wtórne)', u: 'https://climate.ec.europa.eu/eu-action/fluorinated-greenhouse-gases_en' },
    // Finanse & Płatności (all verified HTTP 200)
    { sector: 'finance', org: 'ESMA', tag: 'MiCA', t: 'ESMA — Markets in Crypto-Assets (MiCA): standardy techniczne RTS/ITS, wytyczne i rejestr CASP', u: 'https://www.esma.europa.eu/esmas-activities/digital-finance-and-innovation/markets-crypto-assets-regulation-mica' },
    { sector: 'finance', org: 'EBA', tag: 'MiCA', t: 'EBA — regulacje wykonawcze i standardy RTS/ITS dla tokenów ART i EMT w ramach MiCAR', u: 'https://www.eba.europa.eu/activities/single-rulebook/regulatory-activities/asset-referenced-and-e-money-tokens-micar' },
    { sector: 'finance', org: 'AMLA', tag: 'AML / AMLA', t: 'AMLA — oficjalny portal Urzędu UE ds. Przeciwdziałania Praniu Pieniędzy i Finansowaniu Terroryzmu', u: 'https://www.amla.europa.eu/' },
    { sector: 'finance', org: 'Komisja UE', tag: 'AML / AMLA', t: 'Pakiet AML UE (AMLR / AMLD6 / AMLA) — strona wdrożeniowa Komisji Europejskiej', u: 'https://finance.ec.europa.eu/financial-crime/anti-money-laundering-and-countering-financing-terrorism-eu-level_en' },
    { sector: 'finance', org: 'Komisja UE', tag: 'PSD3 / PSR', t: 'Usługi płatnicze UE (PSD3, PSR, Instant Payments) — oficjalny portal Komisji Europejskiej', u: 'https://finance.ec.europa.eu/consumer-finance-and-payments/payment-services/payment-services_en' },
    { sector: 'finance', org: 'Komisja UE', tag: 'CRR3 / CRD6', t: 'CRR3 / Bazylea III — akty delegowane i wykonawcze KE do rozporządzenia o wymogach kapitałowych', u: 'https://finance.ec.europa.eu/regulation-and-supervision/financial-services-legislation/implementing-and-delegated-acts/capital-requirements-regulation_en' },
    { sector: 'finance', org: 'EBA', tag: 'DORA', t: 'EBA — Digital Operational Resilience Act (DORA): nadzór nad kluczowymi dostawcami ICT i RTS/ITS', u: 'https://www.eba.europa.eu/activities/direct-supervision-and-oversight/digital-operational-resilience-act' },
  ];
  for (const g of ecGuidanceChecks) {
    const gKey = `${g.sector}:${g.u}`;
    if (!seenGuid.has(gKey)) {
      seenGuid.add(gKey);
      guidance.push({ id: `ec-${g.sector}-${seenGuid.size}`, ...g, d: '' });
    }
  }

  console.error(`  Sector sources loaded: ministerial=${ministerial.length} (MKiŚ=${ministerial.filter(x => x.org === 'MKiŚ').length}, MC=${ministerial.filter(x => x.org === 'MC').length}, MF=${ministerial.filter(x => x.org === 'MF').length}) | guidance=${guidance.length}`);
  return { ministerial, guidance };
}

/* ---------- Snapshot Diff & Sector Changelog Engine ---------- */
function humanEuEvPl(code) {
  const c = String(code || '');
  if (c === 'PUB_OJ') return 'Publikacja w Dzienniku Urzędowym UE';
  if (/^SIGN_/.test(c)) return 'Podpis przewodniczących PE i Rady UE';
  if (/^WDW_/.test(c)) return 'Wycofanie wniosku przez Komisję UE';
  if (/^APR_R1_byCONSIL|^ADP_FRM_byCONSIL|^APR_DEC_byCONSIL/.test(c)) return 'Formalne przyjęcie przez Radę UE';
  if (/^ADP_R1_POS_byEP|^VOTE_byEP/.test(c)) return 'Głosowanie w Parlamencie Europejskim';
  if (/^APR_AGRPROV/.test(c)) return 'Zatwierdzenie porozumienia w komisji PE';
  if (/^ENDORSE_AGRPROV/.test(c)) return 'Zatwierdzenie porozumienia w COREPER / Radzie';
  if (/^NGT_INST/.test(c)) return 'Rozpoczęcie / runda trilogów (PE · Rada · KE)';
  if (/^ADP_MAND|^ADP_APPRGEN|^ADP_NEGMAN/.test(c)) return 'Przyjęcie mandatu negocjacyjnego Rady UE';
  if (/^DELIB_COREPER/.test(c)) return 'Obrady COREPER (Rada UE)';
  if (/^DELIB_|^DIS_byCONSIL/.test(c)) return 'Prace w Radzie UE';
  if (/^REF_OF_byEP|^REP_R1|^TABLAMEND|^ADP_REP/.test(c)) return 'Prace w komisji Parlamentu Europejskiego';
  if (/^ADP_PROPLEG|^ADP_byCOM/.test(c)) return 'Nowy wniosek Komisji Europejskiej';
  if (/^OPI_by/.test(c)) return 'Opinia organu doradczego UE';
  return 'Aktualizacja procedury w instytucjach UE';
}

function cleanWorkTitle(raw) {
  let s = String(raw || '').trim();
  if (!s) return '';
  s = s.replace(/^[A-Z]\s*[-–—]\s*Launch\s+of\s+the\s+Written\s+Procedure\s+on\s+(?:a\s+|the\s+)?(?:draft\s+)?/i, '');
  s = s.replace(/^[A-Z]\s*[-–—]\s*Launch\s+o(?=Commission\b)/i, '');
  s = s.replace(/^Launch\s+of\s+the\s+Written\s+Procedure\s+on\s+(?:a\s+|the\s+)?(?:draft\s+)?/i, '');
  s = s.replace(/\s*\((?:EU|EC|UE|WE)\)\s*(?:No\s*)?(?:…|\.{2,3}|X{2,4})\/(?:…|\.{2,3}|X{2,4})\s+of\s+(?:XXX|\[[^\]]+\])/gi, '');
  s = s.replace(/\s*\((?:EU|EC|UE|WE)\)\s*(?:No\s*)?(?:…|\.{2,3}|X{2,4})\/(?:…|\.{2,3}|X{2,4})/gi, '');
  s = s.replace(/(?:\s+|(?<=REGULATION|DECISION))of\s+XXX\b/gi, '');
  s = s.replace(/\s+z\s+dnia\s+XXX\b/gi, '');
  s = s.replace(/^(?:Draft\s+)?COMMISSION\s+IMPLEMENTING\s+REGULATION\b/, 'Commission Implementing Regulation');
  s = s.replace(/^(?:Draft\s+)?COMMISSION\s+IMPLEMENTING\s+DECISION\b/, 'Commission Implementing Decision');
  s = s.replace(/^(?:Draft\s+)?COMMISSION\s+DELEGATED\s+REGULATION\b/, 'Commission Delegated Regulation');
  s = s.replace(/^(?:Draft\s+)?COMMISSION\s+DELEGATED\s+DECISION\b/, 'Commission Delegated Decision');
  s = s.replace(/^(?:Draft\s+)?COMMISSION\s+REGULATION\b/, 'Commission Regulation');
  s = s.replace(/^(?:Draft\s+)?COMMISSION\s+DECISION\b/, 'Commission Decision');
  return s.replace(/\s{2,}/g, ' ').trim();
}

function comitOpPlNode(op, stTxt = '') {
  const s = String(op || '').trim();
  const st = String(stTxt || '').trim();
  if (/adopted\s+by\s+commission/i.test(st)) {
    if (/favourable|positive/i.test(s)) return 'Przyjęty przez KE (po pozytywnej opinii)';
    if (/no\s+opinion/i.test(s)) return 'Przyjęty przez KE (brak opinii komitetu)';
    return 'Przyjęty przez KE';
  }
  if (/rejected|withdrawn/i.test(st)) return /withdrawn/i.test(st) ? 'Wycofany' : 'Odrzucony';
  if (!s) return 'W komitecie (komitologia)';
  if (/favourable|positive opinion/i.test(s)) return 'Pozytywna opinia';
  if (/unfavourable|negative/i.test(s)) return 'Negatywna opinia';
  if (/no opinion/i.test(s)) return 'Brak opinii';
  if (/no opposition/i.test(s)) return 'Brak sprzeciwu PE i Rady';
  if (/adoption|adopted/i.test(s)) return 'Przyjęty przez KE';
  if (/postponed/i.test(s)) return 'Odłożone';
  if (/submitted|sent to committee/i.test(s)) return 'Skierowano do komitetu';
  if (/withdrawn/i.test(s)) return 'Wycofany';
  return s;
}

function isIndividualNoise(text, code) {
  const s = String(text || '');
  const c = String(code || '');
  // 1) Individual REACH Art. 60 company authorisations, compliance checks, review extensions, Art. 129 provisional measures
  if (/(?:1907\/2006|\breach\b|\bC34200\b)/i.test(s + ' ' + c)) {
    if (/(?:partially\s+)?granting\s+an?\s+authorisation|refusing\s+an?\s+authorisation|authorising\s+a\s+provisional\s+measure|compliance\s+check\s+of\s+a\s+registration|amending\s+Implementing\s+Decisions?\s+C\(\d{4}\)|zezwoleni[ae]\s+na\s+stosowanie.*(?:1907\/2006|spółce|przedsiębiorstwu)/i.test(s)) {
      return true;
    }
  }
  // 2) Council EEA Agreement Joint Committee incorporation decisions (e.g. CBAM EEA 2026/0223/NLE, 2026/0179/NLE)
  if (/^(?:2026\/0223\/NLE|2026\/0179\/NLE)$/i.test(c)) return true;
  if (/\/NLE$/i.test(c) && /(?:Wspólnego Komitetu EOG|EEA Joint Committee|Porozumienia EOG|EEA Agreement)/i.test(s)) return true;
  return false;
}

const PL_SECTOR_EXCL = /\b(?:UD416|UD147|UD276|UD213|UC13|UD85|UC22|UPRO5|RD171|RD35|UD22|UD83|UD210|UD39|UD249|Druk\s+3078)\b|wyrob[óo]w tytoniow|papieros|alkohol|trzeźwoś|narkomani|przychod.*nfz|kodeks.*pracy|instytut.*ideas|system.*informacji w ochronie zdrowia|e-zdrowi|przydomow.*ukry|usuwani.*skutk.*powodzi|pomocy obywatelom Ukrainy|świadczeni.*osobist.*obron/i;

function classifySectorTags(text, opts = {}) {
  const s = String(text || '');
  // Exclude horizontal Public Procurement Act (2026/0265/COD) and Polish non-sector bills (tobacco/alcohol/narcotics/NFZ/doraźne)
  if (/\b2026\/0265\/COD\b|Public Procurement Act|on public contracts and concessions/i.test(s)) return [];
  if (opts.isPl && PL_SECTOR_EXCL.test(s)) return [];
  const isEhds = /2025\/327|32025R0327|2022\/0140\/COD|\bC131500\b|HealthData@EU|MyHealth@EU|European Health Data Space|europejskiej przestrzeni danych dotyczących zdrowia/i.test(s);
  const tags = [];
  if (/(?<![\p{L}\p{N}])ppwr(?![\p{L}\p{N}])|2025\/40|2022\/0396|32025R0040|2026\/429|32026D0429|2026\/0399|52026PC1162|circular economy|gospodarce o obiegu zamkniętym|(?<![\p{L}\p{N}])uc100(?![\p{L}\p{N}])|opakowan|packaging and packaging waste|kaucyjn|rozszerzon.*odpowiedzialnoś.*producent/iu.test(s)) tags.push({ sector: 'industry', tag: 'PPWR / ROP' });
  if (/(?<![\p{L}\p{N}])espr(?![\p{L}\p{N}])|2024\/1781|32024R1781|ecodesign for sustainable|ekoprojekt/iu.test(s)) tags.push({ sector: 'industry', tag: 'ESPR' });
  if (/(?<![\p{L}\p{N}])cbam(?![\p{L}\p{N}])|2023\/956|32023R0956|2025\/2083|dostosowywania cen na granicach/iu.test(s)) tags.push({ sector: 'industry', tag: 'CBAM' });
  if (/(?<![\p{L}\p{N}])eudr(?![\p{L}\p{N}])|2023\/1115|32023R1115|deforestation|wylesian/iu.test(s)) tags.push({ sector: 'industry', tag: 'EUDR' });
  if (/2023\/1542|32023R1542|2020\/0353|batteries and waste batteries|baterii i zużytych baterii|(?<![\p{L}\p{N}])uc107(?![\p{L}\p{N}])/iu.test(s)) tags.push({ sector: 'industry', tag: 'Baterie' });
  if (/(?<![\p{L}\p{N}])reach(?![\p{L}\p{N}])|1907\/2006|32006R1907|1272\/2008|32008R1272|(?<![\p{L}\p{N}])clp(?![\p{L}\p{N}])|chemikali|substancj.*chemiczn/iu.test(s)) tags.push({ sector: 'industry', tag: 'REACH / CLP' });
  if (!isEhds && /cyber resilience|2024\/2847|32024R2847|odporności cybernetyczn|(?<![\p{L}\p{N}])cra(?![\p{L}\p{N}]).*(?:product|cyber|module|sbom)/iu.test(s)) tags.push({ sector: 'cyber', tag: 'CRA' });
  if (/2022\/2555|32022L2555|2020\/0359|(?<![\p{L}\p{N}])nis\s?2(?![\p{L}\p{N}])|krajow.*system.*cyberbezpieczeństw|(?<![\p{L}\p{N}])uc32(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])ksc(?![\p{L}\p{N}])/iu.test(s)) tags.push({ sector: 'cyber', tag: 'NIS2 / KSC' });
  if (/2024\/1689|32024R1689|artificial intelligence|sztucznej inteligencji|(?<![\p{L}\p{N}])uc71(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])gpai(?![\p{L}\p{N}])/iu.test(s)) tags.push({ sector: 'cyber', tag: 'AI Act' });
  if (/(?<![\p{L}\p{N}])dora(?![\p{L}\p{N}])|2022\/2554|32022R2554|2020\/0266|operacyjnej odporności cyfrowej/iu.test(s)) {
    tags.push({ sector: 'cyber', tag: 'DORA' });
    tags.push({ sector: 'finance', tag: 'DORA' });
  }
  // ESG & Energia
  if (/(?<![\p{L}\p{N}])csrd(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])esrs(?![\p{L}\p{N}])|2021\/0104|32022L2464|2022\/2464|2025\/0045|32026L0470|2026\/470|2025\/0044|sprawozdawczości.*zrównoważonego rozwoju|sustainability reporting|(?<![\p{L}\p{N}])(?:UC14|UC93|UC136|UC155)(?![\p{L}\p{N}])/iu.test(s)) tags.push({ sector: 'esg', tag: 'CSRD / Omnibus' });
  if (/(?<![\p{L}\p{N}])(?:csddd|cs3d)(?![\p{L}\p{N}])|2022\/0051|32024L1760|2024\/1760|należytej staranności.*zrównoważonego rozwoju|sustainability due diligence/iu.test(s)) tags.push({ sector: 'esg', tag: 'CSDDD' });
  if (/(?<![\p{L}\p{N}])ets\s?2?(?![\p{L}\p{N}])|2021\/0211|32023L0959|2023\/959|handlu uprawnieniami do emisji|emissions trading system|(?<![\p{L}\p{N}])UC39(?![\p{L}\p{N}])/iu.test(s)) tags.push({ sector: 'esg', tag: 'ETS / ETS2' });
  if (/(?<![\p{L}\p{N}])red\s?iii(?![\p{L}\p{N}])|2021\/0218|32023L2413|2023\/2413|2023\/0077|32024L1711|2024\/1711|odnawialnych źródeł energii|renewable energy|paliwa odnawialne|(?<![\p{L}\p{N}])(?:UC106|UC118|UC84)(?![\p{L}\p{N}])/iu.test(s)) tags.push({ sector: 'esg', tag: 'RED III / OZE' });
  if (/(?<![\p{L}\p{N}])(?:epbd|eed)(?![\p{L}\p{N}])|2021\/0426|32024L1275|2024\/1275|2021\/0203|32023L1791|2023\/1791|2021\/0425|32024L1788|charakterystyki energetycznej budynków|energy performance of buildings|efektywności energetycznej|energy efficiency|(?<![\p{L}\p{N}])(?:UC178|UC174|UC77|UC121)(?![\p{L}\p{N}])/iu.test(s)) tags.push({ sector: 'esg', tag: 'EPBD / EED' });
  if (/2022\/0099|32024R0573|2024\/573|fluorowanych gazów cieplarnianych|fluorinated greenhouse gases|f-gaz/iu.test(s)) tags.push({ sector: 'esg', tag: 'F-gazy' });
  // Finanse & Płatności
  if (/(?<![\p{L}\p{N}])micar?(?![\p{L}\p{N}])|2020\/0265|32023R1114|2023\/1114|kryptoaktyw|markets in crypto-assets|(?<![\p{L}\p{N}])(?:UC2|UC131|UC152)(?![\p{L}\p{N}])/iu.test(s)) tags.push({ sector: 'finance', tag: 'MiCA' });
  if (/(?<![\p{L}\p{N}])(?:amlr|amla|amld6|6amld)(?![\p{L}\p{N}])|2021\/0239|2021\/0240|2021\/0250|32024R1624|32024R1620|32024L1640|2024\/1624|2024\/1620|2024\/1640|przeciwdziałani.*praniu pieniędzy|anti-money laundering|(?<![\p{L}\p{N}])UC75(?![\p{L}\p{N}])/iu.test(s)) tags.push({ sector: 'finance', tag: 'AML / AMLA' });
  if (/(?<![\p{L}\p{N}])(?:psd3|psr)(?![\p{L}\p{N}])|2023\/0209|2023\/0210|2022\/0341|32024R0886|2024\/886|usług płatniczych|payment services|płatności natychmiastowych|instant credit transfers|(?<![\p{L}\p{N}])UC65(?![\p{L}\p{N}])/iu.test(s)) tags.push({ sector: 'finance', tag: 'PSD3 / PSR' });
  if (/(?<![\p{L}\p{N}])(?:crr3|crd6|basel iii)(?![\p{L}\p{N}])|2021\/0342|2021\/0341|32024R1623|32024L1619|2024\/1623|2024\/1619|(?<![\p{L}\p{N}])UC96(?![\p{L}\p{N}])/iu.test(s)) tags.push({ sector: 'finance', tag: 'CRR3 / CRD6' });
  if (/(?<![\p{L}\p{N}])fida(?![\p{L}\p{N}])|2023\/0205|2023\/0167|open finance|dostępu do danych finansowych|financial data access|retail investment/iu.test(s)) tags.push({ sector: 'finance', tag: 'FiDA / RIS' });
  return tags;
}

function groupTagsBySector(tags) {
  const map = new Map();
  for (const t of tags || []) {
    if (!map.has(t.sector)) map.set(t.sector, []);
    const arr = map.get(t.sector);
    if (!arr.includes(t.tag)) arr.push(t.tag);
  }
  return [...map.entries()]; // [[sector, [tag1, tag2, ...]], ...]
}

function buildSnapshotAndChangelog(dataset) {
  const snapPath = path.join(DATA_DIR, 'snapshot-prev.json');
  const prevSnap = fs.existsSync(snapPath) ? JSON.parse(fs.readFileSync(snapPath, 'utf8')) : null;
  const nextSnap = { generated: dataset.generated, items: {} };
  const liveDiffs = [];

  const register = (uid, meta) => {
    nextSnap.items[uid] = { st: meta.st || '', d: meta.d || '', n: meta.n || 0, rev: meta.rev || '' };
    if (!prevSnap?.items) return;
    const old = prevSnap.items[uid];
    if (!old) {
      liveDiffs.push({ ...meta, uid, changeType: 'new', changeLabel: 'Nowa sprawa w rejestrze', detected: TODAY });
    } else if (meta.rev && old.rev && meta.rev !== old.rev) {
      liveDiffs.push({ ...meta, uid, changeType: 'revision', changeLabel: `Nowa rewizja: ${old.rev} → ${meta.rev}`, detected: TODAY });
    } else if (meta.st && old.st && meta.st !== old.st) {
      liveDiffs.push({ ...meta, uid, changeType: 'stage', changeLabel: `Zmiana statusu: ${old.st} → ${meta.st}`, detected: TODAY });
    } else if ((meta.n || 0) > (old.n || 0)) {
      liveDiffs.push({ ...meta, uid, changeType: 'event', changeLabel: `Nowe zdarzenie w procedurze (${old.n} → ${meta.n})`, detected: TODAY });
    }
  };

  const recentMoves = [];
  const cutoff90 = new Date(new Date(TODAY + 'T00:00:00Z').getTime() - 90 * 86400000).toISOString().slice(0, 10);

  for (const x of dataset.eu || []) {
    const blob = `${x.id} ${x.com || ''} ${x.act || ''} ${x.t || ''} ${x.te || ''}`;
    const tags = classifySectorTags(blob);
    const bySec = groupTagsBySector(tags);
    const lastEv = (x.ev || []).slice().sort((a, b) => (b[0] || '').localeCompare(a[0] || ''))[0];
    const dt = (lastEv?.[0] || x.ld || x.d || '').slice(0, 10);
    const noise = isIndividualNoise(blob, x.id);
    const primarySec = bySec[0]?.[0] || 'other';
    const primaryTags = bySec[0]?.[1] || ['UE'];
    const baseMeta = {
      sector: primarySec,
      tag: primaryTags[0],
      tags: primaryTags,
      code: x.id,
      t: cleanWorkTitle(x.t || x.te || ''),
      d: dt,
      st: x.act ? 'Opublikowany' : (x.st || 'pending'),
      n: (x.ev || []).length,
      href: `#/eu/${encodeURIComponent(x.id)}`,
      ...(noise ? { noise: true } : {}),
    };
    register('eu:' + x.id, baseMeta);
    if (bySec.length && dt && dt >= cutoff90 && dt <= TODAY) {
      for (const [sec, sTags] of bySec) {
        recentMoves.push({
          ...baseMeta,
          sector: sec,
          tag: sTags[0],
          tags: sTags,
          uid: 'eu:' + x.id,
          changeType: x.act ? 'published' : 'event',
          changeLabel: lastEv ? humanEuEvPl(lastEv[1]) : 'Aktualizacja procedury UE',
        });
      }
    }
  }

  for (const c of dataset.comitology || []) {
    c.t = cleanWorkTitle(c.t || '');
    const blob = `${c.doc} ${c.cm} ${c.t || ''} ${c.ba || ''}`;
    const tags = classifySectorTags(blob);
    const bySec = groupTagsBySector(tags);
    const revCount = (c.revs || []).length;
    const opPl = comitOpPlNode(c.op || '', c.stTxt || '');
    const noise = isIndividualNoise(blob, c.doc);
    const primarySec = bySec[0]?.[0] || 'other';
    const primaryTags = bySec[0]?.[1] || ['Komitologia'];
    const baseMeta = {
      sector: primarySec,
      tag: primaryTags[0],
      tags: primaryTags,
      code: c.doc,
      t: c.t,
      d: (c.d || '').slice(0, 10),
      st: opPl,
      n: revCount,
      rev: c.doc,
      href: `#/akt/${encodeURIComponent(c.id)}`,
      ...(noise ? { noise: true } : {}),
    };
    register('sec:' + c.id, baseMeta);
    if (bySec.length && baseMeta.d && baseMeta.d >= cutoff90 && baseMeta.d <= TODAY) {
      const revPl = revCount === 1 ? 'wersja' : (revCount >= 2 && revCount <= 4 ? 'wersje' : 'wersji');
      const lbl = revCount > 1
        ? `Rewizja ${c.doc} (${revCount} ${revPl} w historii) · ${opPl}`
        : `Komitologia: ${opPl}`;
      for (const [sec, sTags] of bySec) {
        recentMoves.push({
          ...baseMeta,
          sector: sec,
          tag: sTags[0],
          tags: sTags,
          uid: 'sec:' + c.id,
          changeType: revCount > 1 ? 'revision' : 'event',
          changeLabel: lbl,
        });
      }
    }
  }

  for (const s of dataset.secondaryActs || []) {
    const blob = `${s.id} ${s.c || ''} ${s.t || ''} ${s.te || ''} ${s.bTitle || ''}`;
    const tags = classifySectorTags(blob);
    const bySec = groupTagsBySector(tags);
    const dt = (s.d || '').slice(0, 10);
    const noise = isIndividualNoise(blob, s.c || s.id);
    const primarySec = bySec[0]?.[0] || 'other';
    const primaryTags = bySec[0]?.[1] || [s.k === 'del' ? 'Akt delegowany' : 'Akt wykonawczy'];
    const baseMeta = {
      sector: primarySec,
      tag: primaryTags[0],
      tags: primaryTags,
      code: s.c || s.id,
      t: cleanWorkTitle(s.t || s.te || ''),
      d: dt,
      st: s.st || '',
      n: (s.ev || []).length,
      href: `#/akt/${encodeURIComponent(s.id)}`,
      ...(noise ? { noise: true } : {}),
    };
    register('sec:' + s.id, baseMeta);
    if (bySec.length && dt && dt >= cutoff90 && dt <= TODAY) {
      for (const [sec, sTags] of bySec) {
        recentMoves.push({
          ...baseMeta,
          sector: sec,
          tag: sTags[0],
          tags: sTags,
          uid: 'sec:' + s.id,
          changeType: s.st === 'PUBLISHED' ? 'published' : 'event',
          changeLabel: s.k === 'del' ? 'Akt delegowany UE' : 'Akt wykonawczy UE',
        });
      }
    }
  }

  for (const w of dataset.wplip || []) {
    const blob = `${w.n} ${w.t || ''} ${(w.eu || []).join(' ')}`;
    const tags = classifySectorTags(blob, { isPl: true });
    const bySec = groupTagsBySector(tags);
    const dt = safeIso(w.d);
    const primarySec = bySec[0]?.[0] || 'other';
    const primaryTags = bySec[0]?.[1] || ['Wykaz RM'];
    const baseMeta = {
      sector: primarySec,
      tag: primaryTags[0],
      tags: primaryTags,
      code: w.n,
      t: cleanWorkTitle(w.t || ''),
      d: dt,
      st: w.st || 'W pracach RM',
      n: w.sj ? 2 : 1,
      href: `#/wp/${encodeURIComponent(w.n)}`,
    };
    register('wp:' + w.n, baseMeta);
    if (bySec.length && dt && dt >= cutoff90 && dt <= TODAY) {
      for (const [sec, sTags] of bySec) {
        recentMoves.push({
          ...baseMeta,
          sector: sec,
          tag: sTags[0],
          tags: sTags,
          uid: 'wp:' + w.n,
          changeType: 'stage',
          changeLabel: `Wykaz RM (${w.org}): ${w.st || w.pl || 'w pracach'}`,
        });
      }
    }
  }

  for (const s of dataset.sejm || []) {
    const blob = `Druk ${s.n} ${s.t || ''} ${(s.eu || []).join(' ')}`;
    const tags = classifySectorTags(blob, { isPl: true });
    const bySec = groupTagsBySector(tags);
    const sn = s.sn || {};
    const dt = safeIso(s.prom || sn.vetoResD || sn.veto || sn.tk || sn.ld || sn.toPrez || sn.sen || s.cd || s.d || '');
    let chLbl = `Sejm RP (druk ${s.n})`;
    let chType = 'stage';
    if (s.eli) {
      chLbl = `Ogłoszono: ${s.du || s.eli}`;
      chType = 'published';
    } else if (sn.veto) {
      chLbl = sn.vetoRes === 'overridden' ? `Sejm odrzucił weto Prezydenta (druk ${s.n})`
        : (sn.vetoRes === 'rejected' ? `Weto Prezydenta utrzymane (druk ${s.n})` : `Weto Prezydenta (druk ${s.n})`);
    } else if (sn.tk) {
      chLbl = `Skierowano do Trybunału Konstytucyjnego (druk ${s.n})`;
    } else if (sn.prez) {
      chLbl = `Podpisana przez Prezydenta · czeka na Dz.U. (druk ${s.n})`;
    } else if (sn.toPrez) {
      chLbl = sn.senPos
        ? `Senat (${sn.senPos}) · przekazano Prezydentowi do podpisu`
        : `Przekazano Prezydentowi do podpisu (druk ${s.n})`;
    } else if (sn.senBack && !sn.senDone) {
      chLbl = `Senat wniósł poprawki · wraca do Sejmu (druk ${s.n})`;
    } else if (sn.inSen || (sn.sen && !sn.senDone)) {
      chLbl = `Przekazano do Senatu (druk ${s.n})`;
    } else if (sn.ls) {
      chLbl = `${sn.ls} (druk ${s.n})`;
    }
    const primarySec = bySec[0]?.[0] || 'other';
    const primaryTags = bySec[0]?.[1] || ['Sejm RP'];
    const baseMeta = {
      sector: primarySec,
      tag: primaryTags[0],
      tags: primaryTags,
      code: `Druk ${s.n}`,
      t: cleanWorkTitle(s.t || ''),
      d: dt,
      st: s.eli ? `Ogłoszono (${s.eli})` : (sn.ls || 'W Sejmie'),
      n: s.eli ? 3 : (sn.toPrez || sn.sen ? 2 : 1),
      href: `#/sejm/${encodeURIComponent(s.n)}`,
    };
    register('sejm:' + s.n, baseMeta);
    if (bySec.length && dt && dt >= cutoff90 && dt <= TODAY) {
      for (const [sec, sTags] of bySec) {
        recentMoves.push({
          ...baseMeta,
          sector: sec,
          tag: sTags[0],
          tags: sTags,
          uid: 'sejm:' + s.n,
          changeType: chType,
          changeLabel: chLbl,
        });
      }
    }
  }

  for (const m of dataset.ministerial || []) {
    const mTag = m.org === 'MKiŚ' ? 'Rozp. MKiŚ' : 'Rozp. MC';
    const meta = {
      sector: m.sector,
      tag: mTag,
      tags: [mTag],
      code: m.code,
      t: cleanWorkTitle(m.t || ''),
      d: m.d || '',
      st: m.st,
      n: 1,
      href: m.u,
      ext: true,
    };
    register('min:' + m.id, meta);
    if (m.d && m.d >= cutoff90 && m.d <= TODAY) {
      recentMoves.push({ ...meta, uid: 'min:' + m.id, changeType: m.kind === 'ordinance' ? 'published' : 'event', changeLabel: `${m.org} · ${m.st}` });
    }
  }

  // Merge editorial signals + live snapshot diffs + recent verified sector movements
  let signals = [];
  const sigPath = path.join(DATA_DIR, 'editorial-signals.json');
  if (fs.existsSync(sigPath)) {
    try { signals = JSON.parse(fs.readFileSync(sigPath, 'utf8')); } catch {}
  }

  const seenCh = new Set();
  const recentLiveDiffs = liveDiffs.filter(c => c.d && c.d >= cutoff90);
  const deduped = [...recentLiveDiffs, ...recentMoves]
    .filter(c => { const k = `${c.sector}|${c.uid}|${c.d}|${c.changeType}`; return !seenCh.has(k) && seenCh.add(k); })
    .sort((a, b) => (b.d || '').localeCompare(a.d || ''));

  // Guarantee clean substantive regulatory moves are never crowded out by individual REACH/EEA noise
  const cleanMoves = deduped.filter(c => !c.noise).slice(0, 160);
  const noiseMoves = deduped.filter(c => c.noise).slice(0, 100);
  const changelog = [...cleanMoves, ...noiseMoves].sort((a, b) => (b.d || '').localeCompare(a.d || ''));

  fs.writeFileSync(snapPath, JSON.stringify(nextSnap), 'utf8');
  dataset.signals = signals;
  dataset.changelog = changelog;
  dataset.snapshotDiffCount = liveDiffs.length;
  console.error(`  Snapshot saved (${Object.keys(nextSnap.items).length} tracked keys) | liveDiffs=${liveDiffs.length} | sectorChangelog=${changelog.length} (clean=${cleanMoves.length}, noise=${noiseMoves.length}) | signals=${signals.length}`);
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

function isSejmBillRecord(s) {
  if (!s) return false;
  const typ = (s.typ || '').toLowerCase();
  const isMP = /^MP\//i.test(s.eli || '');
  return typ === 'projekt ustawy' && !isMP && !/^uchwała sejmu\b/i.test(s.t || '');
}

/* ---------- P1-2: Backfill missing CELEX for PUB_OJ EU procedures (reverse dossier links & H/R/L/D acts) ---------- */
async function backfillMissingCelex(euMap, LANG_PL, LANG_EN) {
  const missing = [...euMap.values()].filter(r => !r.act && (r.ev || []).some(([, c]) => c === 'PUB_OJ'));
  if (!missing.length) return 0;
  console.error(`  Backfilling CELEX for ${missing.length} PUB_OJ procedures without act...`);
  const found = [];
  for (let i = 0; i < missing.length; i += 40) {
    const vals = missing.slice(i, i + 40).map(r => `"${r.id}"^^xsd:string`).join(' ');
    const rows = await sparql(P + `SELECT DISTINCT ?proc ?c WHERE {
      VALUES ?proc { ${vals} }
      ?d cdm:procedure_code_interinstitutional_reference_procedure ?proc .
      {
        ?d cdm:dossier_produces_resource_legal ?w .
        ?w cdm:resource_legal_id_celex ?c .
        FILTER(REGEX(STR(?c), "^[23]202[1-6][RLDH]"))
      } UNION {
        ?w ?rel ?d .
        ?w cdm:resource_legal_id_celex ?c .
        FILTER(REGEX(STR(?c), "^[23]202[1-6][RLDH]"))
      }
    }`);
    for (const r of rows) {
      const rec = euMap.get(r.proc);
      if (rec && !rec.act) {
        rec.act = r.c;
        rec.st = 'adopted';
        found.push(rec);
      }
    }
  }
  if (found.length) {
    const cList = found.map(r => r.act);
    const [plMap, enMap] = await Promise.all([
      fetchCelexTitles(cList, LANG_PL),
      fetchCelexTitles(cList, LANG_EN),
    ]);
    for (const rec of found) {
      if (plMap.has(rec.act)) rec.t = plMap.get(rec.act);
      if (enMap.has(rec.act)) rec.te = enMap.get(rec.act);
    }
  }
  console.error(`  Backfilled CELEX for ${found.length} / ${missing.length} PUB_OJ procedures`);
  return found.length;
}

/* ---------- P0-4: Fetch BOTH Entry-into-Force (eif / EV) AND Date-of-Application (app / MA) from CELLAR OWL axioms ---------- */
async function fetchEifAndApplicability(euMap) {
  const allAdoptedCelex = [...new Set([...euMap.values()].map(r => r.act).filter(Boolean))];
  console.error(`  Fetching CELLAR entry-into-force (EV) & applicability (MA) dates for ${allAdoptedCelex.length} adopted EU acts...`);
  const eifMap = new Map();
  const appMap = new Map();
  for (let i = 0; i < allAdoptedCelex.length; i += 50) {
    const vals = allAdoptedCelex.slice(i, i + 50).map(c => `"${c}"^^xsd:string`).join(' ');
    const [plainRows, annRows] = await Promise.all([
      sparql(P + `SELECT DISTINCT ?c ?d WHERE {
        VALUES ?c { ${vals} }
        ?w cdm:resource_legal_id_celex ?c ; cdm:resource_legal_date_entry-into-force ?d .
        FILTER(?d >= "2020-01-01"^^xsd:date && ?d <= "2035-12-31"^^xsd:date)
      } ORDER BY ?d`),
      sparql(P + `PREFIX owl: <http://www.w3.org/2002/07/owl#>
PREFIX ann: <http://publications.europa.eu/ontology/annotation#>
SELECT DISTINCT ?c ?d ?type ?comment WHERE {
        VALUES ?c { ${vals} }
        ?w cdm:resource_legal_id_celex ?c .
        ?ax owl:annotatedSource ?w ;
            owl:annotatedProperty cdm:resource_legal_date_entry-into-force ;
            owl:annotatedTarget ?d .
        OPTIONAL { ?ax ann:type_of_date ?type }
        OPTIONAL { ?ax ann:comment_on_date ?comment }
        FILTER(?d >= "2020-01-01"^^xsd:date && ?d <= "2035-12-31"^^xsd:date)
      } ORDER BY ?d`),
    ]);
    const typedByAct = new Map();
    for (const r of annRows) {
      if (!typedByAct.has(r.c)) typedByAct.set(r.c, new Map());
      const dm = typedByAct.get(r.c);
      const t = `${r.type || ''} ${r.comment || ''}`;
      const isApp = /\/MA\b|\{MA\b|MA%2FPART|MA\/PART/i.test(t);
      const isEv = /\/EV\b|\{EV\b/i.test(t);
      const prev = dm.get(r.d) || { isApp: false, isEv: false };
      if (isApp) prev.isApp = true;
      if (isEv) prev.isEv = true;
      dm.set(r.d, prev);
    }
    for (const r of plainRows) {
      const dm = typedByAct.get(r.c);
      const flags = dm?.get(r.d);
      if (flags?.isApp) {
        if (!appMap.has(r.c)) appMap.set(r.c, []);
        if (!appMap.get(r.c).includes(r.d)) appMap.get(r.c).push(r.d);
      }
      if (!flags?.isApp || flags?.isEv) {
        if (!eifMap.has(r.c)) eifMap.set(r.c, []);
        if (!eifMap.get(r.c).includes(r.d)) eifMap.get(r.c).push(r.d);
      }
    }
    // Also ensure any annotated MA date not returned in plainRows is recorded
    for (const [c, dm] of typedByAct.entries()) {
      for (const [d, flags] of dm.entries()) {
        if (flags.isApp) {
          if (!appMap.has(c)) appMap.set(c, []);
          if (!appMap.get(c).includes(d)) appMap.get(c).push(d);
        }
        if (flags.isEv) {
          if (!eifMap.has(c)) eifMap.set(c, []);
          if (!eifMap.get(c).includes(d)) eifMap.get(c).push(d);
        }
      }
    }
  }
  let withApp = 0;
  for (const rec of euMap.values()) {
    if (!rec.act) { rec.app = rec.app || []; continue; }
    if (eifMap.has(rec.act)) rec.eif = [...new Set(eifMap.get(rec.act))].sort();
    rec.app = appMap.has(rec.act) ? [...new Set(appMap.get(rec.act))].sort() : [];
    if (rec.app.length) withApp++;
  }
  console.error(`  CELLAR applicability split complete: ${withApp} EU acts have distinct MA date_applicability values`);
}

/* ---------- P0-5: Cross-link completed Monitor Polski MP/ appointment & Senate consent resolutions onto Sejm lista kandydatów ---------- */
async function linkMpAppointments(sejm) {
  const candidates = sejm.filter(s =>
    s.p &&
    ((s.typ || '').toLowerCase().includes('kandydat') || /powołani/i.test(s.t || '')) &&
    /Prezesa Najwyższej Izby Kontroli|Rzecznika Praw Obywatelskich|Rzecznika Praw Dziecka|Prezesa Urzędu Ochrony Danych|Prezesa Instytutu Pamięci/i.test(`${s.t} ${s.to || ''}`) &&
    !/odwołani|informacj|sprawozd|odpowiedzialności karnej|immunitet/i.test(`${s.t} ${s.to || ''}`)
  );
  if (!candidates.length) return 0;
  const mpAll = [];
  for (const yr of [2023, 2024, 2025, 2026]) {
    const res = await fetchJSON(`https://api.sejm.gov.pl/eli/acts/MP/${yr}?limit=2000`, 'application/json', 2, 20000);
    for (const it of res?.items || []) {
      if (/powołani.*(Najwyższej Izby Kontroli|Rzecznika Praw Obywatelskich|Rzecznika Praw Dziecka|Urzędu Ochrony Danych|Instytutu Pamięci)/i.test(it.title || '')) {
        mpAll.push(it);
      }
    }
  }
  const officeKey = txt => {
    if (/Najwyższej Izby Kontroli/i.test(txt)) return 'NIK';
    if (/Rzecznika Praw Obywatelskich/i.test(txt)) return 'RPO';
    if (/Rzecznika Praw Dziecka/i.test(txt)) return 'RPD';
    if (/Urzędu Ochrony Danych/i.test(txt)) return 'UODO';
    if (/Instytutu Pamięci/i.test(txt)) return 'IPN';
    return '';
  };
  let linked = 0;
  for (const s of candidates) {
    const ok = officeKey(`${s.t} ${s.to || ''}`);
    if (!ok || !s.cd) continue;
    const sejmMp = !s.eli ? (mpAll.find(m =>
      officeKey(m.title) === ok &&
      /^Uchwała Sejmu/i.test(m.title) &&
      m.announcementDate && Math.abs(diffDays(s.cd, m.announcementDate)) <= 5
    ) || mpAll.find(m =>
      officeKey(m.title) === ok &&
      /^Uchwała Sejmu/i.test(m.title) &&
      m.promulgation && diffDays(s.cd, m.promulgation) >= 0 && diffDays(s.cd, m.promulgation) <= 45
    )) : null;
    const senMp = mpAll.find(m =>
      officeKey(m.title) === ok &&
      /^Uchwała Senatu/i.test(m.title) &&
      /wyrażenia zgody/i.test(m.title) &&
      m.promulgation && diffDays(s.cd, m.promulgation) >= 0 && diffDays(s.cd, m.promulgation) <= 45
    );
    let touched = false;
    if (sejmMp) {
      s.eli = sejmMp.ELI;
      s.du = sejmMp.displayAddress || `M.P. ${sejmMp.year} poz. ${sejmMp.pos}`;
      s.prom = (sejmMp.promulgation || '').slice(0, 10);
      touched = true;
    }
    if (senMp) {
      s.sn = s.sn || {};
      s.sn.senEli = senMp.ELI;
      s.sn.senDu = senMp.displayAddress || `M.P. ${senMp.year} poz. ${senMp.pos}`;
      s.sn.senProm = (senMp.promulgation || '').slice(0, 10);
      touched = true;
    }
    if (touched) linked++;
  }
  console.error(`  Linked Monitor Polski appointment/Senate consent resolutions for ${linked} / ${candidates.length} passed Senate-consent appointments`);
  return linked;
}

/* ---------- Curated Golden Set Overrides & Verified Links Cache Loaders ---------- */
function loadCuratedOverrides() {
  const p = path.join(DATA_DIR, 'curated-overrides.json');
  if (!fs.existsSync(p)) return { blockedRclIds: {}, eu: {}, wplip: {}, sejm: {} };
  try {
    const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
    return {
      blockedRclIds: raw.blockedRclIds || {},
      eu: raw.eu || {},
      wplip: raw.wplip || {},
      sejm: raw.sejm || {},
    };
  } catch (e) {
    console.error('  WARN: failed to parse data/curated-overrides.json:', e.message);
    return { blockedRclIds: {}, eu: {}, wplip: {}, sejm: {} };
  }
}

function loadVerifiedLinksCache() {
  const p = path.join(DATA_DIR, 'verified-links-cache.json');
  if (!fs.existsSync(p)) return { entries: {} };
  try {
    const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
    return { entries: raw.entries || {} };
  } catch {
    return { entries: {} };
  }
}

function extractRclId(url) {
  const m = String(url || '').match(/legislacja\.rcl\.gov\.pl\/projekt\/(\d+)/i);
  return m ? m[1] : '';
}

function buildBlockedRclSet(overrides, rclCache, vCache) {
  const blocked = new Set(Object.keys(overrides?.blockedRclIds || {}));
  for (const id of Object.keys(rclCache?.blockedRclIds || {})) blocked.add(String(id));
  for (const [url, entry] of Object.entries(vCache?.entries || {})) {
    const rid = extractRclId(url);
    if (!rid) continue;
    if (entry && (entry.dead || entry.soft404 || (entry.rclCreated && entry.rclCreated < '2023-06-01'))) {
      blocked.add(rid);
    }
  }
  return blocked;
}

const RCL_NEW_TERM_MIN_ID = 12379000;

function isCrossCadenceRclForWplip(url, w) {
  const rid = Number(extractRclId(url));
  if (!rid || rid >= RCL_NEW_TERM_MIN_ID) return false;
  return !w?.d || w.d >= '2023-12-13';
}

function isCrossCadenceRclForSejm(url, s, byRm) {
  const rid = Number(extractRclId(url));
  if (!rid || rid >= RCL_NEW_TERM_MIN_ID) return false;
  if (s?.d && s.d < '2023-11-13') return false;
  const drukNum = Number(String(s?.n || '').match(/^\d+/)?.[0] || 0);
  const rmNum = String(s?.sn?.rcl || '').trim();
  const isEarlyRmRedirect = drukNum > 0 && drukNum < 150 && (
    (rmNum && byRm?.[rmNum] && extractRclId(byRm[rmNum]) === String(rid)) ||
    s?.sn?.rclSrc === 'sejm_api'
  );
  return !isEarlyRmRedirect;
}

/* ---------- P1-3: Resolve direct legislacja.rcl.gov.pl/projekt/{id} URLs for WPLiP & Sejm (>=1.1s throttle + cache) ---------- */
async function resolveDirectRclLinks(wplip, sejm) {
  const cachePath = path.join(DATA_DIR, 'rcl-id-cache.json');
  const cache = fs.existsSync(cachePath) ? JSON.parse(fs.readFileSync(cachePath, 'utf8')) : { byCode: {}, byRm: {}, blockedRclIds: {}, updatedAt: '' };
  cache.byCode = cache.byCode || {};
  cache.byRm = cache.byRm || {};
  cache.blockedRclIds = cache.blockedRclIds || {};

  const overrides = loadCuratedOverrides();
  const vCache = loadVerifiedLinksCache();
  const blockedIds = buildBlockedRclSet(overrides, cache, vCache);
  let cacheDirty = false;

  // Purge any blocked or pre-13.12.2023 (rclId < 12379000) cross-cadence RCL IDs from cache.byCode immediately
  for (const [code, url] of Object.entries(cache.byCode)) {
    const rid = extractRclId(url);
    if (rid && (blockedIds.has(rid) || Number(rid) < RCL_NEW_TERM_MIN_ID)) {
      delete cache.byCode[code];
      cacheDirty = true;
    }
  }

  const parseDmy = s => {
    const m = String(s || '').match(/(\d{2})-(\d{2})-(\d{4})/);
    return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
  };

  // Crawl recent RCL bulk pages (100 projects per request, >=1.1s throttle) if cache is shallow or >12h stale
  const cacheAgeMs = cache.updatedAt ? (Date.now() - new Date(cache.updatedAt).getTime()) : Infinity;
  let rclHostUnreachable = false;
  let rclBulkAnyOk = false;
  let rclBulkHits = 0;
  if (Object.keys(cache.byCode).length < 1500 || cacheAgeMs > 12 * 3600 * 1000) {
    console.error('  Crawling RCL bulk listings (pSize=100, >=1.1s throttle) to resolve direct /projekt/{id} URLs...');
    let rclBulkNetFails = 0;
    for (const [typeId, maxPages] of [[2, 24], [10, 40]]) {
      if (rclHostUnreachable) break;
      for (let pg = 1; pg <= maxPages; pg++) {
        await sleep(1100);
        try {
          const url = `https://legislacja.rcl.gov.pl/lista?typeId=${typeId}&pSize=100&pNumber=${pg}`;
          const { targetUrl, headers } = resolveFetchTarget(url, BROWSER_HTML_HEADERS);
          const res = await fetch(targetUrl, { headers, signal: AbortSignal.timeout(15000) });
          rclBulkAnyOk = true;
          if (!res.ok) { console.error(`  RCL typeId=${typeId} pg=${pg} HTTP ${res.status}`); break; }
          const html = await res.text();
          if (/Request Rejected/i.test(html) || html.length < 5000) {
            console.error(`  RCL WAF/short page on typeId=${typeId} pg=${pg}, pausing...`);
            break;
          }
          const trs = [...html.matchAll(/<tr\b([^>]*)>([\s\S]*?)<\/tr\s*>/gi)];
          let oldestDate = '9999-99-99';
          let pageHits = 0;
          for (const m of trs) {
            const cls = m[1] || '';
            const body = m[2] || '';
            const pm = body.match(/href="(\/projekt\/(\d+))"/i);
            if (!pm) continue;
            const rclId = pm[2];
            const tds = [...body.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td\s*>/gi)].map(x => clean(x[1]));
            const codeRaw = (tds[2] || '').trim();
            const created = parseDmy(tds[3] || '');
            if (created && created < oldestDate) oldestDate = created;
            // Reject cross-cadence pre-13.12.2023 (or rclId < 12379000) RCL projects & explicitly blocked IDs
            if ((created && created < '2023-12-13') || Number(rclId) < RCL_NEW_TERM_MIN_ID || blockedIds.has(rclId)) continue;
            const codeM = codeRaw.match(/^([A-Z]{1,5}\d{1,5}[A-Za-z]?)$/);
            if (codeM) {
              const code = codeM[1];
              const isArchive = /archive/i.test(cls);
              const fullUrl = `https://legislacja.rcl.gov.pl${pm[1]}`;
              if (!cache.byCode[code] || !isArchive) {
                cache.byCode[code] = fullUrl;
                pageHits++;
                rclBulkHits++;
              }
            }
          }
          if (pageHits === 0 && oldestDate === '9999-99-99') break;
          if (oldestDate < '2023-12-13') break;
        } catch (e) {
          rclBulkNetFails++;
          console.error(`  RCL crawl error typeId=${typeId} pg=${pg}:`, e.message);
          if (!rclBulkAnyOk && rclBulkNetFails >= 2) {
            rclHostUnreachable = true;
            console.error('  RCL host unreachable (2 consecutive bulk network errors) — tripping circuit breaker and preserving cached RCL IDs.');
          }
          break;
        }
      }
    }
    if (rclBulkAnyOk) {
      cache.updatedAt = new Date().toISOString();
      cacheDirty = true;
    }
  }

  const wpByNum = new Map();
  let wpResolved = 0;
  for (const w of wplip) {
    wpByNum.set(w.n, w);
    const cand = cache.byCode[w.n] || w.rclU || '';
    const rid = extractRclId(cand);
    if ((rid && blockedIds.has(rid)) || isCrossCadenceRclForWplip(cand, w)) {
      w.rclU = '';
      delete w.rclVerified;
    } else if (cache.byCode[w.n]) {
      w.rclU = cache.byCode[w.n];
      wpResolved++;
    }
  }

  // PRIORITY 1: Resolve authoritative api.sejm.gov.pl getIdFromLegislacja?number=RM-* redirects FIRST!
  // Always query missing RM-* numbers politely (>=1250ms) with F5 WAF & network circuit breakers so dual-registry ID proof accumulates safely.
  const maxLiveRm = process.argv.includes('--resolve-rm') ? 60 : 50;
  let sjUpgraded = 0;
  let sjResolvedLive = 0;
  let rmWafHits = 0;
  let rmNetFails = 0;
  for (const s of sejm) {
    if (!s.sn) continue;
    const linkedW = s.wp ? wpByNum.get(s.wp) : null;
    const curRid = extractRclId(s.sn.rclU);
    if ((curRid && blockedIds.has(curRid)) || isCrossCadenceRclForSejm(s.sn.rclU, s, cache.byRm)) {
      s.sn.rclU = '';
      delete s.sn.rclVerified;
    }

    const rmM = (s.sn.rclU || '').match(/getIdFromLegislacja\?number=([^&]+)/i);
    const rmNum = rmM ? decodeURIComponent(rmM[1]) : (s.sn.rcl || '');
    if (rmNum && cache.byRm[rmNum] && !blockedIds.has(extractRclId(cache.byRm[rmNum])) && !isCrossCadenceRclForSejm(cache.byRm[rmNum], s, cache.byRm)) {
      s.sn.rclU = cache.byRm[rmNum];
      s.sn.rclSrc = 'sejm_api';
      s.sn.rclVerified = true;
      sjUpgraded++;
      if (linkedW && !isCrossCadenceRclForWplip(s.sn.rclU, linkedW) && (!linkedW.rclU || blockedIds.has(extractRclId(linkedW.rclU)))) {
        linkedW.rclU = s.sn.rclU;
        linkedW.rclVerified = true;
      }
      continue;
    }

    if (rmNum && !(rmNum in cache.byRm) && !rclHostUnreachable && sjResolvedLive < maxLiveRm && rmWafHits < 2 && rmNetFails < 3) {
      await sleep(1250);
      try {
        const probeUrl = `https://legislacja.rcl.gov.pl/getIdFromLegislacja?number=${encodeURIComponent(rmNum)}`;
        const { targetUrl, headers } = resolveFetchTarget(probeUrl, BROWSER_HTML_HEADERS);
        const r = await fetch(targetUrl, { headers, redirect: 'manual', signal: AbortSignal.timeout(10000) });
        rmNetFails = 0;
        const loc = (r.headers.get('location') || '').replace(/^http:\/\//i, 'https://');
        const locRid = extractRclId(loc);
        if (loc && locRid && !blockedIds.has(locRid)) {
          rmWafHits = 0;
          const prevByRm = { ...cache.byRm, [rmNum]: loc };
          if (!isCrossCadenceRclForSejm(loc, s, prevByRm)) {
            cache.byRm[rmNum] = loc;
            s.sn.rclU = loc;
            s.sn.rclSrc = 'sejm_api';
            s.sn.rclVerified = true;
            sjUpgraded++;
            sjResolvedLive++;
            cacheDirty = true;
            if (sjResolvedLive % 20 === 0) fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2), 'utf8');
            if (linkedW && !isCrossCadenceRclForWplip(loc, linkedW) && (!linkedW.rclU || blockedIds.has(extractRclId(linkedW.rclU)))) {
              linkedW.rclU = loc;
              linkedW.rclVerified = true;
            }
            continue;
          } else {
            cache.byRm[rmNum] = '';
            sjResolvedLive++;
            cacheDirty = true;
          }
        } else {
          const bodySnippet = r.status === 200 ? (await r.text()).slice(0, 400) : '';
          if (r.status === 403 || r.status === 429 || /Request Rejected|The requested URL was rejected/i.test(bodySnippet)) {
            rmWafHits++;
            console.error(`  RCL F5 WAF triggered on getIdFromLegislacja (${rmNum}) — pausing RM probes cleanly (hits=${rmWafHits}).`);
          } else if (r.status === 404 || (r.status === 200 && bodySnippet.length > 0)) {
            cache.byRm[rmNum] = '';
            sjResolvedLive++;
            cacheDirty = true;
          }
        }
      } catch (e) {
        rmNetFails++;
        if (rmNetFails >= 3) {
          rclHostUnreachable = true;
          console.error(`  RCL getIdFromLegislacja network error (${rmNum}: ${e.message}) — tripping circuit breaker after ${rmNetFails} failures.`);
        }
      }
    }

    // Fallback: inherit direct /projekt/{id} from linked WPLiP only if not blocked and same-cadence
    if (linkedW?.rclU && !blockedIds.has(extractRclId(linkedW.rclU)) && !isCrossCadenceRclForSejm(linkedW.rclU, s, cache.byRm) && (!s.sn.rclU || !s.sn.rclU.includes('/projekt/'))) {
      s.sn.rclU = linkedW.rclU;
      if (linkedW.rclVerified) s.sn.rclVerified = true;
      sjUpgraded++;
    }
  }
  if (cacheDirty) fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2), 'utf8');
  console.error(`  Direct RCL /projekt/{id} resolved: WPLiP=${wpResolved}/${wplip.length}, Sejm upgraded=${sjUpgraded} (live RM redirects: ${sjResolvedLive}, wafHits: ${rmWafHits}, netFails: ${rmNetFails}${rclHostUnreachable ? ', host unreachable — fast-skipped' : ''})`);
  return { liveOk: Boolean(rclBulkAnyOk || sjResolvedLive > 0), liveCount: rclBulkHits + sjResolvedLive, cachedTotal: wpResolved + sjUpgraded, unreachable: rclHostUnreachable };
}

/* ---------- v6.1: CELLAR EP Adopted Texts (5YYYYAPNNNN) for COD/CNS/APP procedures ---------- */
async function enrichEuEpAdoptedTexts(euMap) {
  const targets = [...euMap.values()].filter(r => /\/(COD|CNS|APP)$/.test(r.id));
  let matched = 0;
  for (let i = 0; i < targets.length; i += 60) {
    const vals = targets.slice(i, i + 60).map(r => `"${r.id}"^^xsd:string`).join(' ');
    const rows = await sparql(P + `SELECT DISTINCT ?proc ?ap ?dt WHERE {
      VALUES ?proc { ${vals} }
      ?d cdm:procedure_code_interinstitutional_reference_procedure ?proc .
      ?d cdm:dossier_contains_work ?w .
      ?w cdm:resource_legal_id_celex ?ap .
      OPTIONAL { ?w cdm:work_date_document ?dt }
      FILTER(REGEX(STR(?ap), "^520[0-9]{2}AP"))
    }`);
    const bestByProc = new Map();
    for (const r of rows) {
      const pid = r.proc;
      const ap = r.ap;
      const dt = safeIso(r.dt);
      const prev = bestByProc.get(pid);
      if (!prev || (dt || '').localeCompare(prev.dt || '') > 0 || (dt === prev.dt && ap > prev.ap)) {
        bestByProc.set(pid, { ap, dt });
      }
    }
    for (const [pid, info] of bestByProc.entries()) {
      const rec = euMap.get(pid);
      if (!rec) continue;
      rec.epAp = info.ap;
      if (info.dt) rec.epApD = info.dt;
      matched++;
    }
  }
  console.error(`  CELLAR EP adopted texts (5YYYYAP): ${matched}/${targets.length} procedures`);
}

/* ---------- v6.1: Link RegDel delegated acts in consultation to matching open Have Your Say initiatives ---------- */
function linkRegDelOpenConsultations(secondaryActs, openConsultations) {
  const openDel = (openConsultations || []).filter(o => o.actType === 'REG_DEL' && o.u);
  if (!openDel.length) return;
  const STOP = new Set([
    'commission', 'delegated', 'regulation', 'directive', 'decision', 'amending', 'supplementing',
    'european', 'parliament', 'council', 'union', 'certain', 'rules', 'regarding', 'respect',
    'establishing', 'laying', 'down', 'with', 'from', 'that', 'this', 'into', 'under', 'their',
    'which', 'other', 'draft', 'act', 'acts', 'implementing', 'repealing', 'framework', 'common',
    'concerning', 'relating', 'pursuant', 'article', 'annex', 'annexes', 'update', 'revision',
  ]);
  const tokSet = txt => new Set(
    String(txt || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/)
      .filter(w => w.length >= 4 && !STOP.has(w) && !/^20\d\d$/.test(w))
      .map(w => w.replace(/(ies|ings|ing|ed|es|s)$/, m => (m === 'ies' ? 'y' : '')))
      .filter(w => w.length >= 3)
  );
  const openMeta = openDel.map(o => ({ o, toks: tokSet(o.te || o.t || '') }));
  let linked = 0;
  for (const s of secondaryActs || []) {
    if (s.k !== 'del' || s.st === 'PUBLISHED' || s.st === 'OBJECTED') continue;
    const fbEv = (s.ev || []).find(([, tp]) => tp === 'DA_PUBLIC_FEEDBACK');
    const fbDate = fbEv?.[0] || '';
    const sToks = tokSet(`${s.te || s.t || ''} ${s.sum || ''}`);
    if (sToks.size < 3) continue;
    let best = null;
    let bestScore = 0;
    for (const { o, toks } of openMeta) {
      if (s.dg && o.dg && s.dg !== o.dg) continue;
      if (!toks.size) continue;
      if (fbDate && o.end) {
        const gap = Math.round((new Date(o.end + 'T00:00:00Z') - new Date(fbDate + 'T00:00:00Z')) / 86400000);
        if (gap < 7 || gap > 75) continue;
      }
      let hit = 0;
      for (const w of toks) if (sToks.has(w)) hit++;
      const cov = hit / toks.size;
      const minHit = fbDate ? 2 : 4;
      const minCov = fbDate ? 0.35 : 0.65;
      if (hit >= minHit && cov >= minCov && cov > bestScore) { bestScore = cov; best = o; }
    }
    if (best) {
      s.hysId = best.id;
      s.hysU = best.u;
      if (best.end) s.hysEnd = best.end;
      linked++;
    }
  }
  console.error(`  RegDel <-> open Have Your Say (REG_DEL) linked: ${linked}/${openDel.length}`);
}

/* ---------- v6.1: Fetch latest active RCL stage directory (/projekt/{id}/katalog/{catId}) for open Radar & Golden Set bills ---------- */
async function enrichRclActiveStages(wplip) {
  const cachePath = path.join(DATA_DIR, 'rcl-stage-cache.json');
  let cache = { byId: {} };
  try {
    if (fs.existsSync(cachePath)) cache = JSON.parse(fs.readFileSync(cachePath, 'utf8')) || { byId: {} };
  } catch {}
  if (!cache.byId) cache.byId = {};
  const ov = loadCuratedOverrides();
  const goldenWp = new Set(Object.keys(ov.wplip || {}));
  const RADAR_RX = /cbam|ppwr|opakowa|kaucyjn|odpad|bateri|ekoprojekt|wylesiani|chemikali|reach|cyber|nis2|ksc|sztuczn\w*\s+inteligenc|dora|eidas|csrd|esg|ets|oze|energi|wodor|biometan|atom|klimat|podatk|ksef|\bvat\b|rachunkow|\bjpk\b|krypto|mica|praw[ao]\s+pracy|\bkrs\b|zamówie/i;
  const TTL_MS = 7 * 86400 * 1000;
  const now = Date.now();
  const openWithRcl = (wplip || []).filter(w =>
    w.rclU && /\/projekt\/\d+/.test(w.rclU) && w.st !== 'Zrealizowany' && w.st !== 'Wycofany'
  );
  // Prioritize Golden Set + EU-implementing bills + Radar keyword bills
  const scored = openWithRcl.map(w => {
    const isGolden = goldenWp.has(w.n) || w.n === 'UC100' || w.n === 'UC176';
    const hasEu = (w.eu || []).length > 0 || /^UC/i.test(w.n || '');
    const isRadar = RADAR_RX.test(`${w.n} ${w.t || ''} ${w.g || ''}`);
    const prio = isGolden ? 3 : (hasEu && isRadar ? 2 : (isRadar || hasEu ? 1 : 0));
    return { w, prio };
  }).filter(x => x.prio > 0).sort((a, b) => b.prio - a.prio || (b.w.d || '').localeCompare(a.w.d || ''));

  const MAX_LIVE = 75;
  let cachedHits = 0, liveFetched = 0, liveOkCount = 0, enriched = 0, stageNetFails = 0, dirty = false;
  for (const { w } of scored) {
    const rid = extractRclId(w.rclU);
    if (!rid) continue;
    const ent = cache.byId[rid];
    if (ent && ent.ts && (now - ent.ts) < TTL_MS) {
      cachedHits++;
      if (ent.stage && ent.url) { w.rclStage = ent.stage; w.rclStageU = ent.url; enriched++; }
      continue;
    }
    if (liveFetched >= MAX_LIVE || stageNetFails >= 3) {
      if (ent?.stage && ent?.url) { w.rclStage = ent.stage; w.rclStageU = ent.url; enriched++; }
      continue;
    }
    await sleep(1050);
    liveFetched++;
    try {
      const { targetUrl, headers } = resolveFetchTarget(`https://legislacja.rcl.gov.pl/projekt/${rid}`, BROWSER_HTML_HEADERS);
      const r = await fetch(targetUrl, {
        headers,
        signal: AbortSignal.timeout(12000),
      });
      stageNetFails = 0;
      if (!r.ok) {
        if (ent?.stage && ent?.url) { w.rclStage = ent.stage; w.rclStageU = ent.url; enriched++; }
        else { cache.byId[rid] = { stage: '', url: '', ts: now }; dirty = true; }
        continue;
      }
      const html = await r.text();
      if (/Request Rejected|The requested URL was rejected/i.test(html)) {
        stageNetFails++;
        if (ent?.stage && ent?.url) { w.rclStage = ent.stage; w.rclStageU = ent.url; enriched++; }
        continue;
      }
      liveOkCount++;
      const rx = new RegExp(`<a[^>]+href="(\\/projekt\\/${rid}\\/katalog\\/\\d+[^"]*)"[^>]*>([\\s\\S]*?)<\\/a>`, 'gi');
      const kats = [];
      let m;
      while ((m = rx.exec(html)) !== null) {
        const label = clean(m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
        if (label && !/^pokaż|^ukryj/i.test(label)) kats.push({ u: `https://legislacja.rcl.gov.pl${m[1]}`, label });
      }
      const last = kats[kats.length - 1] || null;
      cache.byId[rid] = { stage: last?.label || '', url: last?.u || '', ts: now };
      dirty = true;
      if (last) { w.rclStage = last.label; w.rclStageU = last.u; enriched++; }
    } catch {
      stageNetFails++;
      if (ent?.stage && ent?.url) { w.rclStage = ent.stage; w.rclStageU = ent.url; enriched++; }
    }
  }
  if (dirty) fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2), 'utf8');
  console.error(`  RCL active stage katalogs: ${enriched}/${scored.length} open Radar/Golden/EU bills (cached: ${cachedHits}, live: ${liveFetched}, liveOk: ${liveOkCount}, netFails: ${stageNetFails})`);
  return { liveOk: liveOkCount > 0, liveCount: liveOkCount, enriched, unreachable: stageNetFails >= 3 };
}

/* ---------- Official ELI API matching for Polish Council of Ministers Regulations (R* in WPLiP -> DU/YYYY/POS) ---------- */
function normPlRegSubject(rawTitle) {
  const s = String(rawTitle || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
  const isAmending = /\bzmieniajac(e|ego)\b/.test(s);
  const isRepealing = /\buchylajac(e|ego)\b/.test(s);
  const isPrezes = /\bprezesa\s+rady\s+ministrow\b/.test(s);
  // Strip boilerplate preamble so WPLiP ("Projekt rozporządzenia Rady Ministrów zmieniającego rozporządzenie w sprawie...")
  // aligns 1:1 with ELI ("Rozporządzenie Rady Ministrów z dnia 10 listopada 2026 r. zmieniające rozporządzenie w sprawie...")
  const stripped = s
    .replace(/^projekt\s+/i, '')
    .replace(/^rozporzadzeni[ae]\s+(prezesa\s+)?rady\s+ministrow\s*/i, '')
    .replace(/^z\s+dnia\s+\d{1,2}\s+[a-z]+\s+\d{4}\s*r\.?\s*/i, '')
    .replace(/^(zmieniajac(?:e|ego)|uchylajac(?:e|ego))\s+rozporzadzeni[ae]\s+/i, '')
    .replace(/^w\s+sprawie\s+/i, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const stop = new Set(['oraz', 'albo', 'lub', 'dla', 'pod', 'nad', 'bez', 'przy', 'przez', 'jego', 'ich', 'tym', 'tego', 'ktore', 'ktorych', 'roku', 'dnia', 'sprawie', 'ustawy', 'rozporzadzenia', 'rozporzadzenie', 'rady', 'ministrow', 'prezesa', 'rzeczpospolitej', 'polskiej']);
  const tokens = new Set(stripped.split(' ').filter(t => t.length >= 3 && !stop.has(t)));
  return { stripped, tokens, isAmending, isRepealing, isPrezes };
}

async function linkWplipRegulationsToEli(wplip) {
  const regEntries = (wplip || []).filter(w => /^(RD|RC|RM|RB)\d+/i.test(w.n || '') && w.st !== 'Wycofany');
  if (!regEntries.length) return { liveOk: false, matched: 0, totalDone: 0 };

  const curYr = Number(TODAY.slice(0, 4)) || 2026;
  const years = [];
  for (let y = 2024; y <= curYr; y++) years.push(y);

  const cachePath = path.join(DATA_DIR, 'eli-rm-cache.json');
  let cache = { years: {} };
  try {
    if (fs.existsSync(cachePath)) {
      const parsed = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      if (parsed && typeof parsed.years === 'object') cache = parsed;
    }
  } catch { /* ignore corrupt cache */ }

  const eliActs = [];
  let fetchedYears = 0;
  let cachedYears = 0;
  let cacheDirty = false;
  for (const yr of years) {
    let data = await fetchJSON(`https://api.sejm.gov.pl/eli/acts/DU/${yr}`, 'application/json', 3, 25000);
    if (!data?.items?.length) {
      data = await fetchJSON(`https://api.sejm.gov.pl/eli/acts/search?publisher=DU&year=${yr}&type=Rozporz%C4%85dzenie&limit=5000`, 'application/json', 3, 25000);
    }
    const items = data?.items || [];
    let yearRmList = [];
    if (items.length) {
      fetchedYears++;
      for (const a of items) {
        if (a.type !== 'Rozporządzenie') continue;
        if (!/^Rozporządzenie\s+(Prezesa\s+)?Rady\s+Ministrów\b/i.test(a.title || '')) continue;
        if (!a.ELI || !/^DU\/\d{4}\/\d+$/i.test(a.ELI)) continue;
        yearRmList.push({
          eli: a.ELI,
          du: a.displayAddress || a.ELI,
          prom: safeIso(a.promulgation || a.announcementDate || ''),
          title: a.title || '',
        });
      }
      if (yearRmList.length) {
        cache.years[String(yr)] = yearRmList;
        cacheDirty = true;
      }
    }
    if (!yearRmList.length && Array.isArray(cache.years?.[String(yr)]) && cache.years[String(yr)].length) {
      yearRmList = cache.years[String(yr)];
      cachedYears++;
      console.error(`  ELI RM regulations sync (${yr}): live fetch failed, using ${yearRmList.length} cached acts`);
    }
    for (const a of yearRmList) {
      const meta = normPlRegSubject(a.title);
      if (meta.tokens.size < 2 && meta.stripped.length < 18) continue;
      eliActs.push({
        eli: a.eli,
        du: a.du,
        prom: a.prom,
        title: a.title,
        ...meta,
      });
    }
  }
  if (cacheDirty) {
    try {
      cache.updated = new Date().toISOString();
      fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2));
    } catch { /* ignore cache write errors */ }
  }
  if (!fetchedYears && !cachedYears) {
    console.error('  ELI RM regulations sync: API unavailable and no cache, preserving prior w.eli values');
    return { liveOk: false, matched: 0, totalDone: regEntries.filter(w => w.st === 'Zrealizowany').length };
  }

  // Score all valid (WPLiP R* <-> ELI RM regulation) candidate pairs, then greedily assign unique 1-to-1 best matches
  const candidates = [];
  const dayMs = 86400000;
  for (const w of regEntries) {
    // Only link Zrealizowany (or entries without status that clearly already promulgated? Keep strict: Zrealizowany or exact match >= 0.90!)
    const wMeta = normPlRegSubject(w.t);
    if (wMeta.tokens.size < 2 && wMeta.stripped.length < 18) continue;
    const wDateMs = w.d && /^\d{4}-\d{2}-\d{2}$/.test(w.d) ? Date.parse(w.d) : NaN;
    for (const a of eliActs) {
      if (wMeta.isAmending !== a.isAmending) continue;
      if (wMeta.isRepealing !== a.isRepealing) continue;
      if (wMeta.isPrezes !== a.isPrezes) continue;
      if (!Number.isNaN(wDateMs) && a.prom) {
        const aDateMs = Date.parse(a.prom);
        if (!Number.isNaN(aDateMs)) {
          const diffDays = (aDateMs - wDateMs) / dayMs;
          // Promulgation must be within [-30d, +600d] of WPLiP entry date
          if (diffDays < -30 || diffDays > 600) continue;
        }
      }
      let score = 0;
      if (wMeta.stripped && wMeta.stripped === a.stripped) {
        score = 1.0;
      } else {
        let inter = 0;
        for (const t of wMeta.tokens) if (a.tokens.has(t)) inter++;
        const union = wMeta.tokens.size + a.tokens.size - inter;
        if (!union || inter < 2) continue;
        score = inter / union;
      }
      // Require very high precision: >= 0.78 for Zrealizowany, >= 0.92 for open entries whose KPRM CSV lagged behind Dz.U.
      const minScore = w.st === 'Zrealizowany' ? 0.78 : 0.92;
      if (score >= minScore) {
        const dateDiff = (!Number.isNaN(wDateMs) && a.prom) ? Math.abs(Date.parse(a.prom) - wDateMs) / dayMs : 180;
        candidates.push({ w, a, score, dateDiff });
      }
    }
  }
  candidates.sort((x, y) => (y.score - x.score) || (x.dateDiff - y.dateDiff));
  const usedW = new Set();
  const usedEli = new Set();
  let matched = 0;
  for (const c of candidates) {
    if (usedW.has(c.w.n) || usedEli.has(c.a.eli)) continue;
    usedW.add(c.w.n);
    usedEli.add(c.a.eli);
    c.w.eli = c.a.eli;
    c.w.du = c.a.du;
    c.w.prom = c.a.prom;
    matched++;
  }
  const totalDone = regEntries.filter(w => w.st === 'Zrealizowany').length;
  console.error(`  ELI RM regulations matched: ${matched} (${eliActs.length} ELI RM acts scanned across ${years.join(',')}; Zrealizowany R*=${totalDone})`);
  return { liveOk: true, matched, totalDone };
}

/* ---------- Have Your Say curated ID overrides (fills gaps where HYS omits COM reference, e.g. EUDR #12137) ---------- */
async function enrichOverrideHys(euMap) {
  const ov = loadCuratedOverrides();
  const targets = [];
  for (const [pid, cfg] of Object.entries(ov.eu || {})) {
    const hysId = Number(cfg?.hysId || 0);
    if (!hysId) continue;
    const rec = euMap.get(pid);
    if (!rec) continue;
    if (rec.hys && Number(rec.hys.id) === hysId) continue;
    targets.push({ pid, rec, hysId });
  }
  if (!targets.length) return 0;

  const cachePath = path.join(DATA_DIR, 'hys-override-cache.json');
  let cache = {};
  if (fs.existsSync(cachePath)) {
    try { cache = JSON.parse(fs.readFileSync(cachePath, 'utf8')) || {}; } catch {}
  }
  let dirty = false;
  let enriched = 0;
  for (const { rec, hysId } of targets) {
    let entry = cache[String(hysId)] || null;
    if (!entry) {
      const det = await fetchJSON(`https://ec.europa.eu/info/law/better-regulation/brpapi/groupInitiatives/${hysId}`, 'application/json', 2, 25000);
      if (det) {
        const pubs = det.publications || [];
        const tr = det.initiativeTranslations || [];
        const plTitle = clean(tr.find(t => t.language === 'PL' && t.field === 'SHORT_TITLE')?.value || det.shortTitle || '');
        const enTitle = clean(det.shortTitle || '');
        const plSum = clean(tr.find(t => t.language === 'PL' && t.field === 'SUMMARY')?.value || det.dossierSummary || '');
        let totalFb = 0;
        let consultStart = '';
        let consultEnd = '';
        let isOpen = det.receivingFeedbackStatus === 'OPEN';
        const consultTypes = new Set(['CALL_FOR_EVIDENCE', 'OPC_LAUNCHED', 'IIA', 'ROADMAP', 'PROP_REG', 'PROP_DIR', 'PROP_DEC', 'COMMUNIC']);
        for (const p of pubs) {
          totalFb += Number(p.totalFeedback || 0);
          if (p.feedbackStatus === 'OPEN') isOpen = true;
          if (consultTypes.has(p.type)) {
            const sd = isoSlashDate(p.startDate || p.publishedDate);
            const ed = isoSlashDate(p.endDate);
            if (sd && (!consultStart || sd < consultStart)) consultStart = sd;
            if (ed && (!consultEnd || ed > consultEnd)) consultEnd = ed;
          }
        }
        entry = {
          id: Math.round(det.id || hysId),
          t: plTitle,
          te: enTitle,
          sum: plSum,
          dg: det.dg || '',
          fb: totalFb,
          st: isOpen ? 'OPEN' : 'CLOSED',
          cs: consultStart,
          ce: consultEnd,
        };
        cache[String(hysId)] = entry;
        dirty = true;
      }
    }
    if (entry) {
      rec.hys = entry;
      enriched++;
    }
  }
  if (dirty) fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2), 'utf8');
  console.error(`  Curated Have Your Say overrides attached: ${enriched}/${targets.length}`);
  return enriched;
}

/* ---------- P0-1 & P0-2: Enforce Authoritative EU<->Sejm Transposition Links (zero incidental citations, zero MP/ leaks) ---------- */
async function enforceAuthoritativeEuSejmJoins(euMap, wplip, sejm) {
  const wpByNum = new Map(wplip.map(w => [w.n, w]));
  const procByAct = new Map();
  const procByActNum = new Map();
  for (const rec of euMap.values()) {
    if (!rec.act) continue;
    procByAct.set(rec.act, rec.id);
    const num = celexToActNum(rec.act);
    if (num) procByActNum.set(num, rec.id);
  }

  // 1. Fetch authoritative Polish NIM titles & ELIs from CELLAR for adopted EU acts
  const nimPolByProc = new Map();
  const adoptedActs = [...euMap.values()].filter(r => r.act).map(r => r.act);
  for (let i = 0; i < adoptedActs.length; i += 60) {
    const vals = adoptedActs.slice(i, i + 60).map(c => `"${c}"^^xsd:string`).join(' ');
    const rows = await sparql(P + `SELECT DISTINCT ?c ?t WHERE {
      VALUES ?c { ${vals} }
      ?d cdm:resource_legal_id_celex ?c .
      ?m cdm:measure_national_implementing_implements_resource_legal ?d ;
         cdm:measure_national_implementing_implemented_by_country <http://publications.europa.eu/resource/authority/country/POL> .
      ?e cdm:expression_belongs_to_work ?m ;
         cdm:expression_uses_language <http://publications.europa.eu/resource/authority/language/POL> ;
         cdm:expression_title ?t .
    }`);
    for (const r of rows) {
      const pid = procByAct.get(r.c);
      if (!pid) continue;
      if (!nimPolByProc.has(pid)) nimPolByProc.set(pid, []);
      nimPolByProc.get(pid).push(normKey(r.t));
    }
  }

  const matchesNim = (pid, s) => {
    const list = nimPolByProc.get(pid);
    if (!list?.length || !s.t) return false;
    const nt = normKey(s.t);
    if (nt.length < 20) return false;
    return list.some(mt => mt.includes(nt.slice(0, 48)) || nt.includes(mt.slice(0, 48)));
  };

  // 2. Clean WPLiP -> EU links: for non-UC/RC/IC projects, require explicit transposition/implementation wording near citation
  for (const rec of euMap.values()) { rec.wp = []; rec.sj = []; }
  for (const w of wplip) {
    if (w.st === 'Wycofany') { w.eu = []; continue; }
    const isEuPrefix = /^[URI]C/i.test(w.n || '');
    const blob = `${w.t || ''} ${w.g || ''} ${w.es || ''}`;
    const hasImplIntent = /wdrożeni|wdraża|transpozycj|wykonani.*rozporządzeni|stosowani.*rozporządzeni|implementacj|zapewnieni.*stosowania/i.test(blob);
    w.eu = (w.eu || []).filter(pid => euMap.has(pid) && (isEuPrefix || hasImplIntent));
    for (const pid of w.eu) {
      const er = euMap.get(pid);
      if (er && !er.wp.includes(w.n)) er.wp.push(w.n);
    }
  }

  // 3. Clean Sejm -> EU links strictly to bills + authoritative transposition signals + track NIM/ELI provenance!
  let kept = 0, dropped = 0;
  for (const s of sejm) {
    if (!isSejmBillRecord(s)) {
      if (s.eu?.length) dropped += s.eu.length;
      s.eu = [];
      continue;
    }
    const linkedW = s.wp ? wpByNum.get(s.wp) : null;
    const isUcBill = /^UC/i.test(s.wp || '');
    const candidatePids = new Set(s.eu || []);
    if (linkedW && isUcBill) {
      for (const pid of linkedW.eu || []) candidatePids.add(pid);
    }
    const cleanEu = [];
    const nimVerified = new Set(s._nimEu || []);
    for (const pid of candidatePids) {
      if (!euMap.has(pid)) continue;
      const fromUc = !!(linkedW && isUcBill && (linkedW.eu || []).includes(pid));
      const fromSejmUeFlag = !!s.ue;
      const fromNim = matchesNim(pid, s);
      if (fromNim) nimVerified.add(pid);
      if (fromUc || fromSejmUeFlag || fromNim) {
        cleanEu.push(pid);
        const er = euMap.get(pid);
        if (er && !er.sj.includes(s.n)) er.sj.push(s.n);
        kept++;
      } else {
        dropped++;
      }
    }
    s.eu = cleanEu;
    s.nimEu = [...nimVerified];
  }
  console.error(`  Authoritative EU<->Sejm joins enforced: kept=${kept}, dropped_incidental_or_nonbill=${dropped}`);
}

/* ---------- Golden Set Curated Overrides & Cross-Registry Data Provenance ---------- */
function applyCuratedOverridesAndProvenance(dataset) {
  const overrides = loadCuratedOverrides();
  const rclCachePath = path.join(DATA_DIR, 'rcl-id-cache.json');
  const rclCache = fs.existsSync(rclCachePath) ? JSON.parse(fs.readFileSync(rclCachePath, 'utf8')) : { byCode: {}, byRm: {}, blockedRclIds: {} };
  rclCache.byCode = rclCache.byCode || {};
  rclCache.byRm = rclCache.byRm || {};
  const vCache = loadVerifiedLinksCache();
  const blockedIds = buildBlockedRclSet(overrides, rclCache, vCache);

  // Purge any pre-13.12.2023 (< 12379000) or blocked RCL IDs from rcl-id-cache.json byCode
  let rclCacheDirty = false;
  for (const [code, url] of Object.entries(rclCache.byCode)) {
    const rid = extractRclId(url);
    if (rid && (blockedIds.has(rid) || Number(rid) < RCL_NEW_TERM_MIN_ID)) {
      delete rclCache.byCode[code];
      rclCacheDirty = true;
    }
  }
  if (rclCacheDirty && fs.existsSync(rclCachePath)) {
    fs.writeFileSync(rclCachePath, JSON.stringify(rclCache, null, 2), 'utf8');
  }

  const euMap = new Map((dataset.eu || []).map(r => [r.id, r]));
  const wpMap = new Map((dataset.wplip || []).map(r => [r.n, r]));
  const sjMap = new Map((dataset.sejm || []).map(r => [r.n, r]));

  const curatedEu = new Set(Object.keys(overrides.eu || {}));
  const curatedWp = new Set(Object.keys(overrides.wplip || {}));
  const curatedSj = new Set(Object.keys(overrides.sejm || {}));

  // Helper: check if an RCL URL is verified or explicitly failed in verified-links-cache.json
  const checkRclCache = (url, recKey) => {
    if (!url) return { valid: false, verified: false, failed: false };
    const rid = extractRclId(url);
    if (rid && blockedIds.has(rid)) return { valid: false, verified: false, failed: true };
    const entry = vCache.entries?.[url];
    if (!entry) return { valid: true, verified: false, failed: false };
    if (entry.dead || entry.soft404) return { valid: false, verified: false, failed: true };
    if (entry.rclCreated && entry.rclCreated < '2023-06-01') return { valid: false, verified: false, failed: true };
    const sem = entry.semanticMatches?.[recKey];
    if (sem) {
      if (sem.matched === false) return { valid: false, verified: false, failed: true };
      if (sem.matched === true) return { valid: true, verified: true, failed: false };
    }
    return { valid: true, verified: !!entry.verifiedTitleMatch, failed: false };
  };

  // 1. Strip globally blocked, cross-cadence (< 12379000), or semantically failed RCL links everywhere ("Zero low-confidence links")
  let strippedRcl = 0;
  for (const w of dataset.wplip || []) {
    const recBlocked = new Set((overrides.wplip?.[w.n]?.blockedRclIds || []).map(String));
    const rid = extractRclId(w.rclU);
    const chk = checkRclCache(w.rclU, `wp:${w.n}`);
    if ((rid && recBlocked.has(rid)) || isCrossCadenceRclForWplip(w.rclU, w) || chk.failed) {
      if (w.rclU) strippedRcl++;
      w.rclU = '';
      delete w.rclVerified;
    } else if (chk.verified) {
      w.rclVerified = true;
    }
  }
  for (const s of dataset.sejm || []) {
    if (!s.sn) continue;
    const recBlocked = new Set((overrides.sejm?.[s.n]?.blockedRclIds || []).map(String));
    const rid = extractRclId(s.sn.rclU);
    const chk = checkRclCache(s.sn.rclU, `sejm:${s.n}`);
    if ((rid && recBlocked.has(rid)) || isCrossCadenceRclForSejm(s.sn.rclU, s, rclCache.byRm) || chk.failed) {
      if (s.sn.rclU) strippedRcl++;
      s.sn.rclU = '';
      delete s.sn.rclVerified;
    } else if (chk.verified) {
      s.sn.rclVerified = true;
    }
  }

  // 2. Apply EU overrides (hard-lock wp, sj, dropLinks)
  for (const [pid, ov] of Object.entries(overrides.eu || {})) {
    const e = euMap.get(pid);
    if (!e) continue;
    if (ov.dropLinks?.wp) {
      for (const wn of ov.dropLinks.wp) {
        e.wp = (e.wp || []).filter(x => x !== wn);
        const w = wpMap.get(wn);
        if (w) w.eu = (w.eu || []).filter(x => x !== pid);
      }
    }
    if (ov.dropLinks?.sj) {
      for (const sn of ov.dropLinks.sj) {
        e.sj = (e.sj || []).filter(x => x !== sn);
        const s = sjMap.get(sn);
        if (s) s.eu = (s.eu || []).filter(x => x !== pid);
      }
    }
    if (Array.isArray(ov.wp)) {
      const oldWp = e.wp || [];
      for (const wn of oldWp) {
        if (!ov.wp.includes(wn)) {
          const w = wpMap.get(wn);
          if (w) w.eu = (w.eu || []).filter(x => x !== pid);
        }
      }
      e.wp = ov.wp.filter(wn => wpMap.has(wn));
      for (const wn of e.wp) {
        const w = wpMap.get(wn);
        if (w && !(w.eu || []).includes(pid)) w.eu = [...(w.eu || []), pid];
      }
    }
    if (Array.isArray(ov.sj)) {
      const oldSj = e.sj || [];
      for (const sn of oldSj) {
        if (!ov.sj.includes(sn)) {
          const s = sjMap.get(sn);
          if (s) s.eu = (s.eu || []).filter(x => x !== pid);
        }
      }
      e.sj = ov.sj.filter(sn => sjMap.has(sn));
      for (const sn of e.sj) {
        const s = sjMap.get(sn);
        if (s && !(s.eu || []).includes(pid)) s.eu = [...(s.eu || []), pid];
      }
    }
  }

  // 3. Apply WPLiP overrides (hard-lock sj, eu, rclU, dropLinks)
  for (const [wn, ov] of Object.entries(overrides.wplip || {})) {
    const w = wpMap.get(wn);
    if (!w) continue;
    if (ov.dropLinks?.eu) {
      for (const pid of ov.dropLinks.eu) {
        w.eu = (w.eu || []).filter(x => x !== pid);
        const e = euMap.get(pid);
        if (e) e.wp = (e.wp || []).filter(x => x !== wn);
      }
    }
    if (typeof ov.sj === 'string') {
      if (w.sj && w.sj !== ov.sj) {
        const prevS = sjMap.get(w.sj);
        if (prevS && prevS.wp === wn) prevS.wp = '';
      }
      w.sj = ov.sj && sjMap.has(ov.sj) ? ov.sj : '';
      if (w.sj) {
        const s = sjMap.get(w.sj);
        if (s) s.wp = wn;
      }
    }
    if (Array.isArray(ov.eu)) {
      const oldEu = w.eu || [];
      for (const pid of oldEu) {
        if (!ov.eu.includes(pid)) {
          const e = euMap.get(pid);
          if (e) e.wp = (e.wp || []).filter(x => x !== wn);
        }
      }
      w.eu = ov.eu.filter(pid => euMap.has(pid));
      for (const pid of w.eu) {
        const e = euMap.get(pid);
        if (e && !(e.wp || []).includes(wn)) e.wp = [...(e.wp || []), wn];
      }
    }
    if (typeof ov.rclU === 'string') {
      w.rclU = ov.rclU;
      if (ov.rclU) w.rclVerified = true;
      else delete w.rclVerified;
    }
  }

  // 4. Apply KPRP signed-law PDF links (data/kprp-links.json), Senate RP links (data/senat-links.json), and Sejm overrides
  const kprpPath = path.join(DATA_DIR, 'kprp-links.json');
  if (fs.existsSync(kprpPath)) {
    try {
      const kprpStore = JSON.parse(fs.readFileSync(kprpPath, 'utf8'));
      const kprpMap = kprpStore?.links && typeof kprpStore.links === 'object' ? kprpStore.links : {};
      for (const [snNum, pdfUrl] of Object.entries(kprpMap)) {
        const s = sjMap.get(String(snNum));
        if (!s || typeof pdfUrl !== 'string' || !/^https:\/\/(www\.)?prezydent\.pl\/.+\.pdf/i.test(pdfUrl)) continue;
        s.sn = s.sn || {};
        s.sn.prezInfoU = pdfUrl;
      }
      // Propagate KPRP PDF to co-considered bills sharing the exact same enacted Dz.U. ELI (e.g., 258 <-> 1387, 2007 <-> 2010)
      const kprpByEli = new Map();
      for (const s of sjMap.values()) {
        if (s.eli && /^DU\//i.test(s.eli) && s.sn?.prezInfoU && !kprpByEli.has(s.eli)) {
          kprpByEli.set(s.eli, s.sn.prezInfoU);
        }
      }
      for (const s of sjMap.values()) {
        if (s.eli && /^DU\//i.test(s.eli) && !s.sn?.prezInfoU && kprpByEli.has(s.eli)) {
          s.sn = s.sn || {};
          s.sn.prezInfoU = kprpByEli.get(s.eli);
        }
      }
    } catch {}
  }
  const senatPath = path.join(DATA_DIR, 'senat-links.json');
  if (fs.existsSync(senatPath)) {
    try {
      const senatStore = JSON.parse(fs.readFileSync(senatPath, 'utf8'));
      const senatMap = senatStore?.links && typeof senatStore.links === 'object' ? senatStore.links : {};
      for (const [snNum, senUrl] of Object.entries(senatMap)) {
        const s = sjMap.get(String(snNum));
        if (!s || typeof senUrl !== 'string' || !/^https:\/\/(www\.)?senat\.gov\.pl\//i.test(senUrl)) continue;
        s.sn = s.sn || {};
        s.sn.senU = senUrl;
      }
    } catch {}
  }
  for (const [sn, ov] of Object.entries(overrides.sejm || {})) {
    const s = sjMap.get(sn);
    if (!s) continue;
    if (ov.dropLinks?.eu) {
      for (const pid of ov.dropLinks.eu) {
        s.eu = (s.eu || []).filter(x => x !== pid);
        const e = euMap.get(pid);
        if (e) e.sj = (e.sj || []).filter(x => x !== sn);
      }
    }
    if (typeof ov.wp === 'string') {
      if (s.wp && s.wp !== ov.wp) {
        const prevW = wpMap.get(s.wp);
        if (prevW && prevW.sj === sn) prevW.sj = '';
      }
      s.wp = ov.wp && wpMap.has(ov.wp) ? ov.wp : '';
      if (s.wp) {
        const w = wpMap.get(s.wp);
        if (w) w.sj = sn;
      }
    }
    if (Array.isArray(ov.eu)) {
      const oldEu = s.eu || [];
      for (const pid of oldEu) {
        if (!ov.eu.includes(pid)) {
          const e = euMap.get(pid);
          if (e) e.sj = (e.sj || []).filter(x => x !== sn);
        }
      }
      s.eu = ov.eu.filter(pid => euMap.has(pid));
      for (const pid of s.eu) {
        const e = euMap.get(pid);
        if (e && !(e.sj || []).includes(sn)) e.sj = [...(e.sj || []), sn];
      }
    }
    if (typeof ov.rclU === 'string') {
      s.sn = s.sn || {};
      s.sn.rclU = ov.rclU;
      if (ov.rclU) {
        s.sn.rclVerified = true;
        s.sn.rclSrc = 'curated';
      } else {
        delete s.sn.rclVerified;
      }
    }
    if (typeof ov.prezInfoU === 'string' && ov.prezInfoU) {
      s.sn = s.sn || {};
      s.sn.prezInfoU = ov.prezInfoU;
    }
    if (typeof ov.tk === 'string' && ov.tk) {
      s.sn = s.sn || {};
      s.sn.tk = ov.tk;
    }
  }

  // 5. Compute deterministic Data Provenance (`linkConfidence` + per-link breakdown) across ALL records
  const rmVerifiedUrls = new Set(Object.values(rclCache.byRm || {}).filter(Boolean));
  let verEu = 0, heuEu = 0, verWp = 0, heuWp = 0, verSj = 0, heuSj = 0;

  // Helper: does an official Sejm UE=ENFORCEMENT bill explicitly cite the exact EU act number (e.g. 2023/1115) in title or Sejm API description?
  const isOfficialSejmUeCited = (s, pid) => {
    if (!s?.ue) return false;
    const er = euMap.get(pid);
    const actNum = er?.act ? celexToActNum(er.act) : '';
    if (!actNum) return false;
    const officialText = `${s.t || ''} ${s.to || ''} ${s.sn?.desc || ''}`;
    return officialText.includes(actNum);
  };

  // 5a. Sejm provenance
  for (const s of dataset.sejm || []) {
    const isCur = curatedSj.has(s.n);
    const rmUrl = s.sn?.rcl ? (rclCache.byRm?.[s.sn.rcl] || '') : '';
    if (rmUrl && s.sn && !blockedIds.has(extractRclId(rmUrl)) && !isCrossCadenceRclForSejm(rmUrl, s, rclCache.byRm)) {
      s.sn.rclU = rmUrl;
      s.sn.rclSrc = 'sejm_api';
      s.sn.rclVerified = true;
    }
    const hasVerifiedRcl = !!(s.sn?.rclVerified || s.sn?.rclSrc === 'sejm_api' || (s.sn?.rclU && rmVerifiedUrls.has(s.sn.rclU) && !isCrossCadenceRclForSejm(s.sn.rclU, s, rclCache.byRm)));
    if (hasVerifiedRcl && s.sn) s.sn.rclVerified = true;

    const linkedW = s.wp ? wpMap.get(s.wp) : null;
    const sejmRmRid = extractRclId(rmUrl);
    const wpCodeRid = linkedW ? extractRclId(rclCache.byCode?.[linkedW.n] || '') : '';
    const dualIndependentRcl = !!(sejmRmRid && wpCodeRid && sejmRmRid === wpCodeRid);
    const sharedSemEntry = (linkedW?.rclU && s.sn?.rclU && extractRclId(linkedW.rclU) === extractRclId(s.sn.rclU)) ? vCache.entries?.[s.sn.rclU] : null;
    const dualLiveTitleRcl = !!(sharedSemEntry && sharedSemEntry.semanticMatches?.[`sejm:${s.n}`]?.matched === true && sharedSemEntry.semanticMatches?.[`wp:${linkedW.n}`]?.matched === true);
    const sharedOfficialRcl = dualIndependentRcl || dualLiveTitleRcl;
    if (sharedOfficialRcl && linkedW && !isCrossCadenceRclForWplip(linkedW.rclU || rmUrl, linkedW)) {
      if (!linkedW.rclU && rmUrl) linkedW.rclU = rmUrl;
      linkedW.rclVerified = true;
    }
    if (s.wp) {
      s.wpLc = (isCur || curatedWp.has(s.wp) || sharedOfficialRcl) ? 'verified' : 'heuristic';
    } else {
      delete s.wpLc;
    }

    const eliSet = new Set(s.eliEu || []);
    const nimSet = new Set(s.nimEu || []);
    if ((s.eu || []).length > 0) {
      const allEuVer = isCur || s.eu.every(pid => curatedEu.has(pid) || eliSet.has(pid) || nimSet.has(pid) || isOfficialSejmUeCited(s, pid));
      s.euLc = allEuVer ? 'verified' : 'heuristic';
    } else {
      delete s.euLc;
    }

    // Single-registry Sejm <-> ELI DU/MP is always verified; cross-registry depends on wpLc & euLc
    if (isCur) {
      s.linkConfidence = 'verified';
    } else if ((s.wp && s.wpLc === 'heuristic') || ((s.eu || []).length > 0 && s.euLc === 'heuristic')) {
      s.linkConfidence = 'heuristic';
    } else {
      s.linkConfidence = 'verified';
    }
    if (s.linkConfidence === 'verified') verSj++; else heuSj++;
  }

  // 5b. WPLiP provenance
  for (const w of dataset.wplip || []) {
    const isCur = curatedWp.has(w.n);
    const linkedS = w.sj ? sjMap.get(w.sj) : null;
    if (w.rclU && rmVerifiedUrls.has(w.rclU) && !isCrossCadenceRclForWplip(w.rclU, w)) w.rclVerified = true;

    if (w.sj) {
      w.sjLc = (isCur || curatedSj.has(w.sj) || linkedS?.wpLc === 'verified') ? 'verified' : 'heuristic';
    } else {
      delete w.sjLc;
    }

    if ((w.eu || []).length > 0) {
      const eliNimSet = new Set([...(linkedS?.eliEu || []), ...(linkedS?.nimEu || [])]);
      const allEuVer = isCur || w.eu.every(pid => curatedEu.has(pid) || eliNimSet.has(pid) || (linkedS && w.sjLc === 'verified' && isOfficialSejmUeCited(linkedS, pid)));
      w.euLc = allEuVer ? 'verified' : 'heuristic';
    } else {
      delete w.euLc;
    }

    if (isCur) {
      w.linkConfidence = 'verified';
    } else if ((w.sj && w.sjLc === 'heuristic') || ((w.eu || []).length > 0 && w.euLc === 'heuristic')) {
      w.linkConfidence = 'heuristic';
    } else {
      w.linkConfidence = 'verified';
    }
    if (w.linkConfidence === 'verified') verWp++; else heuWp++;
  }

  // 5c. EU provenance (per-Polish-link plLc + overall linkConfidence)
  for (const e of dataset.eu || []) {
    const isCur = curatedEu.has(e.id);
    const plLc = {};
    let anyHeuristic = false;

    for (const wn of e.wp || []) {
      const w = wpMap.get(wn);
      const linkedS = w?.sj ? sjMap.get(w.sj) : null;
      const eliNimSet = new Set([...(linkedS?.eliEu || []), ...(linkedS?.nimEu || [])]);
      if (isCur || curatedWp.has(wn)) {
        plLc[`wp:${wn}`] = { c: 'verified', r: 'curated' };
      } else if (eliNimSet.has(e.id)) {
        plLc[`wp:${wn}`] = { c: 'verified', r: (linkedS?.eliEu || []).includes(e.id) ? 'eli' : 'nim' };
      } else if (linkedS && w?.sjLc === 'verified' && isOfficialSejmUeCited(linkedS, e.id)) {
        plLc[`wp:${wn}`] = { c: 'verified', r: 'sejm_api' };
      } else {
        plLc[`wp:${wn}`] = { c: 'heuristic', r: 'uc_regex' };
        anyHeuristic = true;
      }
    }
    for (const sn of e.sj || []) {
      const s = sjMap.get(sn);
      const isEli = (s?.eliEu || []).includes(e.id);
      const isNim = (s?.nimEu || []).includes(e.id);
      if (isCur || curatedSj.has(sn)) {
        plLc[`sj:${sn}`] = { c: 'verified', r: 'curated' };
      } else if (isEli) {
        plLc[`sj:${sn}`] = { c: 'verified', r: 'eli' };
      } else if (isNim) {
        plLc[`sj:${sn}`] = { c: 'verified', r: 'nim' };
      } else if (s?.eli && /^DU\//i.test(s.eli) && s.ue) {
        // Enacted Polish law flagged UE=ENFORCEMENT in Sejm API + ELI
        plLc[`sj:${sn}`] = { c: 'verified', r: 'eli' };
      } else if (isOfficialSejmUeCited(s, e.id)) {
        plLc[`sj:${sn}`] = { c: 'verified', r: 'sejm_api' };
      } else {
        plLc[`sj:${sn}`] = { c: 'heuristic', r: 'sejm_ue' };
        anyHeuristic = true;
      }
    }

    if (Object.keys(plLc).length) e.plLc = plLc;
    else delete e.plLc;
    e.linkConfidence = (isCur || !anyHeuristic) ? 'verified' : 'heuristic';
    if (e.linkConfidence === 'verified') verEu++; else heuEu++;
  }

  console.error(`  Golden Set overrides & Data Provenance applied: strippedBadRcl=${strippedRcl} | EU(ver=${verEu},heu=${heuEu}) | WPLiP(ver=${verWp},heu=${heuWp}) | Sejm(ver=${verSj},heu=${heuSj})`);
}

const HARMONISED_STD_RX = /\bEN\s+(?:(?:ISO\/IEC|ISO|IEC)\s+)?\d{3,6}(?:\s+\d{3}(?:-\d+)*|(?:\s*-\s*\d+)*)(?:\s+V\d+\.\d+\.\d+|:(?:19|20)\d{2})?(?:\s*(?:\/|\+)\s*(?:A\d+|AC|AMD\d+)(?::(?:19|20)\d{2})?)*\b/g;

function extractHarmonisedStandardCodes(xhtml) {
  const plain = String(xhtml || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|\u00a0/gi, ' ')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ');
  const seen = new Set();
  const out = [];
  for (const raw of (plain.match(HARMONISED_STD_RX) || [])) {
    const code = raw.replace(/\s*-\s*/g, '-').replace(/\s+/g, ' ').trim();
    // Filter out accidental year-only tokens like "EN 2024" or too-short fragments
    if (/^EN\s+(?:19|20)\d{2}$/.test(code)) continue;
    if (!seen.has(code)) {
      seen.add(code);
      out.push(code);
    }
  }
  return out;
}

function inferHarmonisedMeta(tPl, tEn, otherBases = []) {
  const txt = `${tPl || ''} ${tEn || ''} ${(otherBases || []).join(' ')}`;
  const rules = [
    { rx: /32024R1689|2024\/1689|system[óo]w\s+AI|sztucznej\s+inteligencji|artificial\s+intelligence/i, base: '32024R1689', area: 'AI Act', sectors: ['cyber'] },
    { rx: /32024R2847|2024\/2847|cyber\s+resilience|odpornoś\w*\s+cybernetyczn/i, base: '32024R2847', area: 'CRA', sectors: ['cyber'] },
    { rx: /32014L0053|2014\/53|2022\/2191|2020\/167|urządze[ńn]\s+radiow|radio\s+equipment|18031|łączności\s+komórkowej|łączności\s+wielopunktowej|telekomunikacj/i, base: '32014L0053', area: 'RED / IoT', sectors: ['cyber'] },
    { rx: /32019R0945|2019\/945|2024\/2103|2021\/1067|bezzałogow\w*\s+statk|unmanned\s+aircraft/i, base: '32019R0945', area: 'Drony / UAS', sectors: ['cyber'] },
    { rx: /32016L2102|2016\/2102|2018\/2048|stron\w*\s+internetow\w*\s+i\s+aplikacj\w*\s+mobiln/i, base: '32016L2102', area: 'Dostępność cyfrowa', sectors: ['cyber'] },
    { rx: /32023R1542|2023\/1542|\bbateri[aię]\b|\bbatter(?:y|ies)\b/i, base: '32023R1542', area: 'Baterie', sectors: ['przemysl'] },
    { rx: /32023R0988|2023\/988|2019\/1698|artykułów\s+dla\s+dzieci|bezpieczeństwa\s+produktów/i, base: '32023R0988', area: 'GPSR / Produkty', sectors: ['przemysl'] },
    { rx: /32019L0904|2019\/904|pojemników\s+na\s+napoje|zakrętki\s+i\s+wieczka/i, base: '32019L0904', area: 'Opakowania / SUP', sectors: ['przemysl'] },
    { rx: /32023R1230|2023\/1230/i, base: '32023R1230', area: 'Maszyny', sectors: ['przemysl'] },
    { rx: /32006L0042|2006\/42|2023\/1586|2019\/436|dla\s+maszyn|for\s+machinery/i, base: '32006L0042', area: 'Maszyny', sectors: ['przemysl'] },
    { rx: /32024R1781|2024\/1781|32009L0125|2009\/125|2019\/2018|2019\/2024|2023\/2533|2023\/2534|2019\/2020|2019\/2021|2019\/2022|2019\/2023|2019\/1784|2015\/1095|2021\/936|814\/2013|813\/2013|811\/2013|2015\/1187|2015\/1189|ekoprojekt|ecodesign|etykietowan\w*\s+energetyczn|energy\s+labelling/i, base: '32024R1781', area: 'Ekoprojekt', sectors: ['przemysl'] },
    { rx: /32014L0035|2014\/35|2023\/2723|2019\/1956|niskiego\s+napięcia|low\s+voltage|sprzęt\w*\s+elektryczn/i, base: '32014L0035', area: 'LVD (elektryczne)', sectors: ['przemysl'] },
    { rx: /32014L0030|2014\/30|2019\/1326|kompatybilnoś\w*\s+elektromagnetyczn|electromagnetic\s+compatibility/i, base: '32014L0030', area: 'EMC', sectors: ['przemysl'] },
    { rx: /32016R0425|2016\/425|2026\/1279|2023\/941|2020\/668|środk\w*\s+ochrony\s+indywidualnej|personal\s+protective\s+equipment|odzieży\s+ochronnej|rękawic\s+ochronnych/i, base: '32016R0425', area: 'ŚOI / PPE', sectors: ['przemysl'] },
    { rx: /32014L0068|2014\/68|2025\/165|2019\/1616|urządze[ńn]\s+ciśnieniow|pressure\s+equipment|zbiornik\w*\s+ciśnieniow|32014L0029|2014\/29/i, base: '32014L0068', area: 'Ciśnieniowe (PED)', sectors: ['przemysl'] },
    { rx: /32014L0034|2014\/34|2022\/1668|2019\/1202|atmosfer\w*\s+potencjalnie\s+wybuchow|explosive\s+atmospheres|ochrony\s+typu\s+n|\bATEX\b/i, base: '32014L0034', area: 'ATEX', sectors: ['przemysl'] },
    { rx: /32016R0426|2016\/426|2024\/2944|spalających\s+paliwa\s+gazowe|spalających\s+gaz|appliances\s+burning\s+gaseous/i, base: '32016R0426', area: 'Urządzenia gazowe', sectors: ['przemysl'] },
    { rx: /32014L0033|2014\/33|2021\/76|\bdźwig[óo]w\b|\blifts\b/i, base: '32014L0033', area: 'Dźwigi', sectors: ['przemysl'] },
    { rx: /32014L0032|2014\/32|2014\/31|przyrząd\w*\s+pomiarow|measuring\s+instruments|wag\s+nieautomatycznych/i, base: '32014L0032', area: 'Pomiarowe (MID)', sectors: ['przemysl'] },
    { rx: /32024R3110|2024\/3110|32011R0305|305\/2011|wyrob\w*\s+budowlan|construction\s+products/i, base: '32024R3110', area: 'Wyroby budowlane', sectors: ['przemysl'] },
    { rx: /765\/2008|32008R0765|akredytacj/i, base: '32008R0765', area: 'Akredytacja CE', sectors: ['przemysl'] },
    { rx: /32016L0797|2016\/797|2023\/2584|system[óo]w\s+kolejowych/i, base: '32016L0797', area: 'Koleje', sectors: ['przemysl'] },
    { rx: /32011L0065|2011\/65|32006R1907|1907\/2006|2009\/128|nawoz\w*|fertilising|32019R1009|2019\/1009|32013L0029|2013\/29|32014L0028|2014\/28|pirotechniczn|materiał\w*\s+wybuchow|kolei\s+linowych|cableway|2016\/424/i, base: '32012R1025', area: 'Przemysł / CE', sectors: ['przemysl'] },
    { rx: /32017R0745|2017\/745|2021\/1182|wyrob\w*\s+medyczn|medical\s+devices/i, base: '32017R0745', area: 'Wyroby medyczne (MDR)', sectors: [] },
    { rx: /32017R0746|2017\/746|2021\/1195|in\s+vitro|sterylizacj\w*\s+produktów\s+stosowanych\s+w\s+ochronie\s+zdrowia/i, base: '32017R0746', area: 'Wyroby IVDR', sectors: [] },
    { rx: /32009L0048|2009\/48|2023\/740|2021\/1992|zabawek|zabawk|toys/i, base: '32009L0048', area: 'Zabawki', sectors: [] },
    { rx: /32013L0053|2013\/53|2022\/1954|2019\/919|rekreacyjnych\s+jednostek|małych\s+statków|recreational\s+craft/i, base: '32013L0053', area: 'Jednostki pływające', sectors: [] },
    { rx: /97\/67\/WE|usług\w*\s+pocztowych/i, base: '31997L0067', area: 'Usługi pocztowe', sectors: [] },
  ];
  const fallbackBase = (otherBases || []).find(b => b && b !== '32012R1025') || '32012R1025';
  for (const r of rules) {
    if (r.rx.test(txt)) {
      const exactBase = (otherBases || []).find(b => b && b !== '32012R1025') || r.base;
      return { base: exactBase, stdArea: r.area, stdSectors: r.sectors };
    }
  }
  return { base: fallbackBase, stdArea: 'Normy CE', stdSectors: ['przemysl'] };
}

async function enrichHarmonisedStandards(secondaryActs, euMap) {
  const P = 'PREFIX cdm: <http://publications.europa.eu/ontology/cdm#>\nPREFIX xsd: <http://www.w3.org/2001/XMLSchema#>\n';
  const LANG_PL = 'http://publications.europa.eu/resource/authority/language/POL';
  const LANG_EN = 'http://publications.europa.eu/resource/authority/language/ENG';
  const cachePath = path.join(DATA_DIR, 'harmonised-std-cache.json');
  let stdCache = {};
  if (fs.existsSync(cachePath)) {
    try { stdCache = JSON.parse(fs.readFileSync(cachePath, 'utf8')) || {}; } catch {}
  }

  const procByAct = new Map();
  for (const rec of euMap.values()) {
    if (rec.act) procByAct.set(rec.act, rec.id);
  }

  const secMap = new Map((secondaryActs || []).map(s => [s.id || s.c, s]));
  let rows = [];
  try {
    rows = await sparql(P + `SELECT DISTINCT ?sub ?date ?otherBase ?titlePl ?titleEn WHERE {
      ?bw cdm:resource_legal_id_celex "32012R1025"^^xsd:string .
      ?sw cdm:resource_legal_based_on_resource_legal ?bw ;
          cdm:resource_legal_id_celex ?sub ;
          cdm:work_date_document ?date .
      FILTER(?date >= "2021-01-01"^^xsd:date)
      FILTER(REGEX(STR(?sub), "^3202[1-9][DLR]"))
      OPTIONAL {
        ?sw cdm:resource_legal_based_on_resource_legal ?obW .
        ?obW cdm:resource_legal_id_celex ?otherBase .
        FILTER(STR(?otherBase) != "32012R1025")
      }
      OPTIONAL { ?expPl cdm:expression_belongs_to_work ?sw ; cdm:expression_uses_language <${LANG_PL}> ; cdm:expression_title ?titlePl . }
      OPTIONAL { ?expEn cdm:expression_belongs_to_work ?sw ; cdm:expression_uses_language <${LANG_EN}> ; cdm:expression_title ?titleEn . }
    } ORDER BY DESC(?date) LIMIT 600`);
  } catch (e) {
    console.error('  WARN: CELLAR 32012R1025 query failed, preserving existing harmonised standards:', e.message);
  }

  const byCelex = new Map();
  for (const r of rows) {
    const c = r.sub;
    if (!c) continue;
    if (!byCelex.has(c)) {
      byCelex.set(c, {
        c,
        d: safeIso(r.date),
        tPl: clean(r.titlePl || ''),
        tEn: clean(r.titleEn || ''),
        otherBases: new Set(),
      });
    }
    const entry = byCelex.get(c);
    if (r.otherBase && r.otherBase !== '32012R1025') entry.otherBases.add(r.otherBase);
    if (!entry.tPl && r.titlePl) entry.tPl = clean(r.titlePl);
    if (!entry.tEn && r.titleEn) entry.tEn = clean(r.titleEn);
  }

  let added = 0;
  for (const item of byCelex.values()) {
    const tPl = item.tPl || item.tEn || item.c;
    const tEn = item.tEn || '';
    const meta = inferHarmonisedMeta(tPl, tEn, [...item.otherBases]);
    const pid = procByAct.get(meta.base) || '';
    if (secMap.has(item.c)) {
      const ex = secMap.get(item.c);
      ex.isHarmonisedStd = 1;
      ex.stdArea = meta.stdArea;
      ex.stdSectors = meta.stdSectors;
      if (!ex.base || ex.base === '32012R1025') ex.base = meta.base;
      if (!ex.proc && pid) ex.proc = pid;
      if (!ex.t || ex.t === ex.c) ex.t = tPl;
      if (!ex.te && tEn) ex.te = tEn;
    } else {
      const obj = {
        id: item.c,
        c: item.c,
        k: 'impl',
        d: item.d,
        t: tPl,
        te: tEn,
        base: meta.base,
        proc: pid,
        st: 'PUBLISHED',
        ph: 'PUBLICATION',
        isHarmonisedStd: 1,
        stdArea: meta.stdArea,
        stdSectors: meta.stdSectors,
      };
      secMap.set(item.c, obj);
      added++;
    }
    if (pid && euMap.has(pid)) {
      const parent = euMap.get(pid);
      if (!Array.isArray(parent.sec)) parent.sec = [];
      if (!parent.sec.some(x => (x.id || x.c) === item.c)) {
        parent.sec.push({ id: item.c, c: item.c, k: 'impl', d: item.d, t: tPl, te: tEn, st: 'PUBLISHED', ph: 'PUBLICATION', isHarmonisedStd: 1 });
      }
    }
  }

  // Also tag any already-present secondary act explicitly about harmonised standards
  const allHarmonised = [];
  for (const s of secMap.values()) {
    if (s.isHarmonisedStd || (/norm[ayę]?\s+zharmonizowan|harmonised\s+standard/i.test(`${s.t || ''} ${s.te || ''}`) && /^3202\d[DLR]/i.test(s.c || ''))) {
      s.isHarmonisedStd = 1;
      if (!s.stdArea || !Array.isArray(s.stdSectors)) {
        const meta = inferHarmonisedMeta(s.t, s.te, s.base ? [s.base] : []);
        s.stdArea = s.stdArea || meta.stdArea;
        if (!Array.isArray(s.stdSectors)) s.stdSectors = meta.stdSectors;
        if (!s.base || s.base === '32012R1025') s.base = meta.base;
      }
      allHarmonised.push(s);
    }
  }

  const uncached = allHarmonised.filter(s => /^3\d{4}[DLR]/i.test(s.c || '') && !stdCache[s.c]);
  let cacheDirty = false;
  if (uncached.length) {
    console.error(`  Fetching EUR-Lex XHTML for ${uncached.length} uncached harmonised-standard decisions...`);
    await mapPool(uncached, 6, async s => {
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), 15000);
      try {
        const res = await fetch(`https://publications.europa.eu/resource/celex/${encodeURIComponent(s.c)}`, {
          headers: { Accept: 'application/xhtml+xml, text/html', 'Accept-Language': 'pl,en;q=0.8', 'User-Agent': 'Signa/1.0 (https://signaradar.pl)' },
          signal: ac.signal,
        });
        clearTimeout(timer);
        if (!res.ok) return;
        const html = await res.text();
        const codes = extractHarmonisedStandardCodes(html);
        stdCache[s.c] = { stds: codes.slice(0, 250), total: codes.length, fetchedAt: TODAY };
        cacheDirty = true;
      } catch {
        clearTimeout(timer);
      }
    });
  }

  let withCodes = 0;
  for (const s of allHarmonised) {
    const cached = stdCache[s.c];
    if (cached && Array.isArray(cached.stds) && cached.stds.length) {
      s.stds = cached.stds;
      if (cached.total && cached.total > cached.stds.length) s.stdTotal = cached.total;
      else delete s.stdTotal;
      withCodes++;
    }
  }

  if (cacheDirty) {
    const sortedCache = {};
    for (const k of Object.keys(stdCache).sort()) sortedCache[k] = stdCache[k];
    fs.writeFileSync(cachePath, JSON.stringify(sortedCache, null, 2) + '\n', 'utf8');
  }

  for (const rec of euMap.values()) {
    if (Array.isArray(rec.sec)) rec.sec.sort((a, b) => (b.d || '').localeCompare(a.d || ''));
  }

  console.error(`  Harmonised standards (32012R1025): total=${allHarmonised.length} (+${added} new, ${withCodes} with EN/ISO/IEC codes, cache=${Object.keys(stdCache).length})`);
  return [...secMap.values()].sort((a, b) => (b.d || '').localeCompare(a.d || ''));
}

async function main() {
  const LANG_PL = 'http://publications.europa.eu/resource/authority/language/POL';
  const LANG_EN = 'http://publications.europa.eu/resource/authority/language/ENG';

  if (process.argv.includes('--apply-overrides')) {
    const outPath = path.join(DATA_DIR, 'dataset.json');
    const dataset = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    applyCuratedOverridesAndProvenance(dataset);
    dataset.calendar = (dataset.calendar || []).filter(c => !c.d || c.d >= TODAY);
    dataset.stats = dataset.stats || {};
    dataset.stats.euSejmLinked = (dataset.eu || []).filter(e => (e.sj || []).length > 0).length;
    fs.writeFileSync(outPath, JSON.stringify(dataset), 'utf8');
    console.error('DONE (--apply-overrides):', outPath, (fs.statSync(outPath).size / 1024).toFixed(1), 'KB');
    return;
  }

  if (process.argv.includes('--resolve-rm')) {
    const outPath = path.join(DATA_DIR, 'dataset.json');
    const dataset = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    await resolveDirectRclLinks(dataset.wplip || [], dataset.sejm || []);
    applyCuratedOverridesAndProvenance(dataset);
    dataset.stats = dataset.stats || {};
    dataset.stats.euSejmLinked = (dataset.eu || []).filter(e => (e.sj || []).length > 0).length;
    fs.writeFileSync(outPath, JSON.stringify(dataset), 'utf8');
    console.error('DONE (--resolve-rm):', outPath, (fs.statSync(outPath).size / 1024).toFixed(1), 'KB');
    return;
  }

  if (process.argv.includes('--comitology-only')) {
    const outPath = path.join(DATA_DIR, 'dataset.json');
    const dataset = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    const procByActNum = new Map();
    for (const rec of dataset.eu || []) {
      const num = celexToActNum(rec.act);
      if (num) procByActNum.set(num, rec.id);
    }
    dataset.comitology = await collectComitology(procByActNum);
    fs.writeFileSync(outPath, JSON.stringify(dataset), 'utf8');
    console.error('DONE (--comitology-only):', outPath, (fs.statSync(outPath).size / 1024).toFixed(1), 'KB | Comitology:', dataset.comitology.length);
    return;
  }

  if (process.argv.includes('--enrich-existing')) {
    const outPath = path.join(DATA_DIR, 'dataset.json');
    const dataset = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    const euMap = new Map((dataset.eu || []).map(r => [r.id, r]));
    await backfillMissingCelex(euMap, LANG_PL, LANG_EN);
    await fetchEifAndApplicability(euMap);
    await linkMpAppointments(dataset.sejm || []);
    await resolveDirectRclLinks(dataset.wplip || [], dataset.sejm || []);
    await enforceAuthoritativeEuSejmJoins(euMap, dataset.wplip || [], dataset.sejm || []);
    applyCuratedOverridesAndProvenance(dataset);
    dataset.stats.euSejmLinked = [...euMap.values()].filter(e => (e.sj || []).length > 0).length;
    dataset.generated = new Date().toISOString();
    fs.writeFileSync(outPath, JSON.stringify(dataset), 'utf8');
    console.error('DONE (--enrich-existing):', outPath, (fs.statSync(outPath).size / 1024).toFixed(1), 'KB | EU<->Sejm:', dataset.stats.euSejmLinked);
    return;
  }

  if (process.argv.includes('--mvp-enrich')) {
    const outPath = path.join(DATA_DIR, 'dataset.json');
    const dataset = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    const procByActNum = new Map();
    for (const rec of dataset.eu || []) {
      const num = celexToActNum(rec.act);
      if (num) procByActNum.set(num, rec.id);
    }
    dataset.comitology = await collectComitology(procByActNum);
    const { ministerial, guidance } = await collectMinisterialAndGuidance();
    dataset.ministerial = ministerial;
    dataset.guidance = guidance;
    dataset.generated = new Date().toISOString();
    dataset.today = TODAY;
    dataset.stats = dataset.stats || {};
    dataset.stats.ministerialTotal = ministerial.length;
    dataset.stats.guidanceTotal = guidance.length;
    applyCuratedOverridesAndProvenance(dataset);
    buildSnapshotAndChangelog(dataset);
    fs.writeFileSync(outPath, JSON.stringify(dataset), 'utf8');
    console.error('DONE (--mvp-enrich):', outPath, (fs.statSync(outPath).size / 1024).toFixed(1), 'KB | Comitology:', dataset.comitology.length, '| Ministerial:', ministerial.length, '| Guidance:', guidance.length, '| Changelog:', dataset.changelog.length);
    return;
  }

  if (process.argv.includes('--enrich-v61')) {
    const outPath = path.join(DATA_DIR, 'dataset.json');
    const dataset = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    const euMap = new Map((dataset.eu || []).map(r => [r.id, r]));
    console.error('[v6.1] 1/4 Hydrating Sejm repPr / senRepPr / senDec on open & recent bills...');
    const sjTargets = (dataset.sejm || []).filter(s => {
      if ((s.typ || '').toLowerCase() !== 'projekt ustawy') return false;
      if (!s.eli) return true;
      return ['3261', '3444', '2599', '1889', '2644', '2865', '2722', '3146'].includes(String(s.n));
    });
    let sjUpdated = 0;
    await mapPool(sjTargets, 10, async s => {
      const det = await fetchJSON(`https://api.sejm.gov.pl/sejm/term10/processes/${s.n}`, 'application/json', 2, 15000);
      if (!det) return;
      let repPr = '', repD = '', senRepPr = '', senRepD = '', senDec = '', inSenCmt = false, inVeto = false, hasSenPos = false;
      const walk = (arr, parentDate) => {
        for (const st of arr || []) {
          const dt = safeIso(st.date || parentDate);
          const stype = st.stageType || '', sname = st.stageName || '', dec = st.decision || '';
          if (stype === 'SenatePosition' || /Stanowisko Senatu/i.test(sname)) hasSenPos = true;
          if (/komisjach nad stanowiskiem Senatu|stanowiska Senatu|uchwałą Senatu|poprawk.*Senat/i.test(sname)) inSenCmt = true;
          if (stype === 'SenatePositionConsideration' || /Rozpatrywanie na forum Sejmu stanowiska Senatu/i.test(sname)) {
            if (dec) senDec = dec;
          }
          if (stype === 'ToPresident' || stype === 'PresidentSignature') inSenCmt = false;
          if (stype === 'Veto' || /weto|odmówił podpisania|ponownego rozpatrzenia/i.test(sname)) { inVeto = true; inSenCmt = false; }
          if ((stype === 'CommitteeReport' || /Sprawozdanie komisji/i.test(sname)) && st.printNumber) {
            if (!inVeto) {
              if (hasSenPos || inSenCmt) { senRepPr = String(st.printNumber); if (dt) senRepD = dt; }
              else { repPr = String(st.printNumber); if (dt) repD = dt; }
            }
          }
          if (st.children?.length) walk(st.children, dt);
        }
      };
      walk(det.stages || [], '');
      if (s.sn) {
        if (repPr) s.sn.repPr = repPr;
        if (repD) s.sn.repD = repD;
        if (senRepPr) s.sn.senRepPr = senRepPr;
        if (senRepD) s.sn.senRepD = senRepD;
        if (senDec) s.sn.senDec = senDec;
        sjUpdated++;
      }
    });
    console.error(`  Sejm repPr/senRepPr/senDec hydrated: ${sjUpdated}/${sjTargets.length}`);
    console.error('[v6.1] 2/4 Enriching CELLAR EP adopted texts (5YYYYAP)...');
    await enrichEuEpAdoptedTexts(euMap);
    console.error('[v6.1] 3/4 Linking RegDel open consultations to Have Your Say...');
    linkRegDelOpenConsultations(dataset.secondaryActs, dataset.openConsultations);
    console.error('[v6.1] 4/4 Fetching active RCL stage directories for open Radar & Golden Set bills...');
    await enrichRclActiveStages(dataset.wplip);
    applyCuratedOverridesAndProvenance(dataset);
    dataset.calendar = (dataset.calendar || []).filter(c => !c.d || c.d >= TODAY);
    dataset.generated = new Date().toISOString();
    dataset.today = TODAY;
    fs.writeFileSync(outPath, JSON.stringify(dataset), 'utf8');
    console.error('DONE (--enrich-v61):', outPath, (fs.statSync(outPath).size / 1024).toFixed(1), 'KB');
    return;
  }

  if (process.argv.includes('--sync-eli-hys')) {
    const outPath = path.join(DATA_DIR, 'dataset.json');
    const dataset = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    const euMap = new Map((dataset.eu || []).map(r => [r.id, r]));
    await linkWplipRegulationsToEli(dataset.wplip);
    await enrichOverrideHys(euMap);
    dataset.secondaryActs = await enrichHarmonisedStandards(dataset.secondaryActs || [], euMap);
    applyCuratedOverridesAndProvenance(dataset);
    fs.writeFileSync(outPath, JSON.stringify(dataset), 'utf8');
    console.error('DONE (--sync-eli-hys):', outPath, (fs.statSync(outPath).size / 1024).toFixed(1), 'KB');
    return;
  }

  if (process.argv.includes('--patch-refresh')) {
    const outPath = path.join(DATA_DIR, 'dataset.json');
    const dataset = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    const euMap = new Map((dataset.eu || []).map(r => [r.id, r]));

    // 1. Clean any existing EN fallback titles (e.g. 2026/0399/COD) & ingest 2020 EU procedures (NIS2, DORA, Batteries, CER, DSA, DMA)
    for (const rec of euMap.values()) {
      if (rec.t) rec.t = clean(rec.t);
      if (rec.te) rec.te = clean(rec.te);
      if (rec.hys) {
        if (rec.hys.sum) rec.hys.sum = clean(rec.hys.sum);
        if (rec.hys.t) rec.hys.t = clean(rec.hys.t);
        if (rec.hys.te) rec.hys.te = clean(rec.hys.te);
      }
      if (!rec.act && rec.te) {
        const isSigned = rec.st !== 'withdrawn' && (rec.ev || []).some(([, c]) => /^(SIGN_byEP_CONSIL|SIGN_BUD_byEP|ADP_ACT_byCONSIL|PUB_OJ)$/.test(c));
        const cleanEn = cleanProposalTitleEn(rec.te, isSigned);
        if (rec.t === rec.te || /^Proposal for a\s+[A-Z]{4,}/.test(rec.t || '')) rec.t = cleanEn;
        rec.te = cleanEn;
      }
    }
    console.error('[patch] 1/7 Fetching 2020 EU procedures (NIS2, DORA, Batteries, CER, DSA) via indexed CELLAR queries...');
    const base2020 = await sparql(P + `SELECT ?proc ?com ?dType ?dYr ?dNum ?act ?act2 ?date ?legacyDate ?dTitle ?status ?adoptedFlag WHERE {
      ?d cdm:procedure_code_interinstitutional_reference_procedure ?proc .
      FILTER(STRSTARTS(STR(?proc), "2020/"))
      OPTIONAL { ?d cdm:dossier_initiated_by_act_preparatory ?pw . OPTIONAL { ?pw cdm:resource_legal_id_celex ?com } OPTIONAL { ?pw cdm:work_date_document ?date } }
      OPTIONAL { ?d cdm:dossier_type_reference ?dType }
      OPTIONAL { ?d cdm:dossier_year_reference ?dYr }
      OPTIONAL { ?d cdm:dossier_number_reference ?dNum }
      OPTIONAL { ?d cdm:dossier_date_creation_legacy ?legacyDate }
      OPTIONAL { ?d cdm:dossier_title ?dTitle }
      OPTIONAL { ?d cdm:procedure_code_interinstitutional_has_status_file-status ?status }
      OPTIONAL { ?d cdm:dossier_adopted-proposal ?adoptedFlag }
      OPTIONAL { ?d cdm:dossier_produces_resource_legal ?aw . ?aw cdm:resource_legal_id_celex ?act }
      OPTIONAL { ?d cdm:dossier_contains_work ?aw2 . ?aw2 cdm:resource_legal_id_celex ?act2 . FILTER(REGEX(STR(?act2), "^3202[0-6][RLD]")) }
    }`);
    const com2020 = [...new Set(base2020.map(r => synthesizeComCelex(r)).filter(Boolean))];
    const [pl2020, en2020, ev2020] = await Promise.all([
      fetchCelexTitles(com2020, LANG_PL),
      fetchCelexTitles(com2020, LANG_EN),
      sparql(P + `SELECT ?proc ?d ?c WHERE {
        ?dos cdm:procedure_code_interinstitutional_reference_procedure ?proc .
        FILTER(STRSTARTS(STR(?proc), "2020/"))
        ?ev cdm:event_legal_part_of_dossier ?dos ; cdm:event_legal_date ?d ; cdm:event_legal_has_type_concept_type_event_legal ?c .
      }`),
    ]);
    const new2020Map = new Map();
    for (const r of base2020) {
      if (!r.proc || euMap.has(r.proc)) continue;
      if (!/^20\d{2}\/\d{4}\/(COD|CNS|APP|NLE|BUD)$/i.test(r.proc)) continue;
      const com = synthesizeComCelex(r);
      const bestAct = (r.act && /^3\d{4}[RLD]/.test(r.act)) ? r.act : ((r.act2 && /^3\d{4}[RLD]/.test(r.act2)) ? r.act2 : '');
      if (!com && !bestAct && !r.dTitle) continue;
      const docDate = safeIso(r.date || r.legacyDate || '');
      const isAdp = (r.status || '').split('/').pop() === 'PROP_ADOPTED' || r.adoptedFlag === '1' || r.adoptedFlag === 'true' || !!bestAct;
      const stRaw = (r.status || '').split('/').pop();
      if (!new2020Map.has(r.proc)) {
        new2020Map.set(r.proc, {
          id: r.proc, com, act: bestAct, d: docDate, ld: docDate,
          st: isAdp ? 'adopted' : (stRaw === 'PROP_WITHDRAWN' ? 'withdrawn' : 'pending'),
          t: pl2020.get(com) || '', te: en2020.get(com) || clean(r.dTitle || '') || '',
          ev: [], cdoc: '', tdoc: '', dl: [], eif: [], app: [], nim: null, cj: [], wp: [], sj: [], sec: [], hys: null,
        });
      } else {
        const cur = new2020Map.get(r.proc);
        if (!cur.act && bestAct) { cur.act = bestAct; cur.st = 'adopted'; }
        if (!cur.com && com) cur.com = com;
        if (!cur.t && pl2020.get(com)) cur.t = pl2020.get(com);
        if (!cur.te && (en2020.get(com) || r.dTitle)) cur.te = en2020.get(com) || clean(r.dTitle || '');
      }
    }
    for (const er of ev2020) {
      const rec = new2020Map.get(er.proc);
      if (!rec) continue;
      const code = (er.c || '').split('/').pop();
      if (er.d && code) rec.ev.push([er.d, code]);
    }
    const acts2020 = [...new Set([...new2020Map.values()].map(r => r.act).filter(Boolean))];
    const [actPl2020, actEn2020] = await Promise.all([fetchCelexTitles(acts2020, LANG_PL), fetchCelexTitles(acts2020, LANG_EN)]);
    for (const rec of new2020Map.values()) {
      const seen = new Set();
      rec.ev = rec.ev.filter(([d, c]) => { const k = d + '|' + c; return !seen.has(k) && seen.add(k); }).sort((a, b) => a[0].localeCompare(b[0]));
      if (rec.ev.length) rec.ld = rec.ev[rec.ev.length - 1][0];
      const isWithdrawn = rec.st === 'withdrawn' || rec.ev.some(([, c]) => c === 'WDW_byCOM' || c === 'WITHDRAW_byCOM');
      if (isWithdrawn) rec.st = 'withdrawn';
      const isSigned = !isWithdrawn && rec.ev.some(([, c]) => /^(SIGN_byEP_CONSIL|SIGN_BUD_byEP|ADP_ACT_byCONSIL|PUB_OJ)$/.test(c));
      if (rec.act) {
        if (actPl2020.has(rec.act)) rec.t = actPl2020.get(rec.act);
        if (actEn2020.has(rec.act)) rec.te = actEn2020.get(rec.act);
      } else {
        rec.te = cleanProposalTitleEn(rec.te || '', isSigned);
        rec.t = rec.t ? cleanProposalTitlePl(rec.t, isSigned) : (rec.te || rec.id);
      }
      if (!rec.t) rec.t = rec.te || rec.id;
      euMap.set(rec.id, rec);
    }
    // Fetch EIF/applicability & directive deadlines/NIM for new 2020 acts
    await fetchEifAndApplicability(new2020Map);
    if (acts2020.length) {
      for (let i = 0; i < acts2020.length; i += 60) {
        const vals = acts2020.slice(i, i + 60).map(c => `"${c}"^^xsd:string`).join(' ');
        const dRows = await sparql(P + `SELECT ?c ?dl (COUNT(DISTINCT ?m) AS ?nim) WHERE {
          VALUES ?c { ${vals} } ?w cdm:resource_legal_id_celex ?c .
          ?w cdm:directive_date_transposition ?dl .
          OPTIONAL { ?m cdm:measure_national_implementing_implements_resource_legal ?w ; cdm:measure_national_implementing_implemented_by_country <http://publications.europa.eu/resource/authority/country/POL> . }
        } GROUP BY ?c ?dl`);
        for (const r of dRows) {
          for (const rec of new2020Map.values()) {
            if (rec.act === r.c) {
              if (!rec.dl.includes(r.dl)) rec.dl.push(r.dl);
              rec.nim = Math.max(rec.nim || 0, parseInt(r.nim || '0', 10));
            }
          }
        }
      }
    }
    const procByAct = new Map();
    const procByActNum = new Map();
    for (const rec of euMap.values()) {
      if (!rec.act) continue;
      procByAct.set(rec.act, rec.id);
      const num = celexToActNum(rec.act);
      if (num) procByActNum.set(num, rec.id);
    }
    // Link existing infringements & overdue/upcoming to newly added 2020 procedures!
    (dataset.infringements || []).forEach((inf, idx) => {
      for (const a of inf.actTitles || []) {
        if (!a.proc && procByAct.has(a.celex)) a.proc = procByAct.get(a.celex);
      }
      for (const c of inf.acts || []) {
        const pid = procByAct.get(c);
        if (pid && euMap.has(pid) && !euMap.get(pid).cj.includes(idx)) euMap.get(pid).cj.push(idx);
      }
    });
    for (const arr of [dataset.overdue || [], dataset.upcoming || []]) {
      for (const o of arr) if (!o.proc && procByAct.has(o.c)) o.proc = procByAct.get(o.c);
    }
    console.error(`  Added ${new2020Map.size} EU 2020 procedures (total EU: ${euMap.size})`);

    // 2. Published secondary acts for 2020 base acts + REACH (32006R1907) & CLP (32008R1272) + RegDel CET timezone refresh
    console.error('[patch] 2/7 Fetching published REACH/CLP & 2020-base secondary acts + fixing RegDel CET dates...');
    const secExtra = await sparql(P + `SELECT DISTINCT ?base ?sub ?date ?author WHERE {
      VALUES ?base { "32006R1907"^^xsd:string "32008R1272"^^xsd:string "32022L2555"^^xsd:string "32022R2554"^^xsd:string "32023R1542"^^xsd:string "32022R2065"^^xsd:string "32022R1925"^^xsd:string "32022L2557"^^xsd:string }
      ?bw cdm:resource_legal_id_celex ?base .
      ?sw cdm:resource_legal_based_on_resource_legal ?bw .
      ?sw cdm:resource_legal_id_celex ?sub . FILTER(REGEX(?sub, "^3202[1-6][RLD]"))
      OPTIONAL { ?sw cdm:work_date_document ?date }
      OPTIONAL { ?sw cdm:work_created_by_agent ?author . FILTER(?author IN (<http://publications.europa.eu/resource/authority/corporate-body/CONSIL>, <http://publications.europa.eu/resource/authority/corporate-body/COM>)) }
    } ORDER BY DESC(?date)`);
    const secMap = new Map((dataset.secondaryActs || []).map(s => [s.id || s.c, s]));
    const newSubs = [...new Set(secExtra.map(r => r.sub).filter(sub => !secMap.has(sub)))];
    const [secPlNew, secEnNew] = newSubs.length ? await Promise.all([fetchCelexTitles(newSubs, LANG_PL), fetchCelexTitles(newSubs, LANG_EN)]) : [new Map(), new Map()];
    let addedSec = 0;
    for (const r of secExtra) {
      if (secMap.has(r.sub)) {
        const ex = secMap.get(r.sub);
        if (!ex.proc && procByAct.has(r.base)) ex.proc = procByAct.get(r.base);
        continue;
      }
      const tPl = secPlNew.get(r.sub) || secEnNew.get(r.sub) || r.sub;
      const tEn = secEnNew.get(r.sub) || '';
      const head = `${tPl.slice(0, 65)} | ${tEn.slice(0, 65)}`;
      const isDel = /^(rozporządzenie|dyrektywa|decyzja)\s+delegowan|\|\s*(commission\s+)?delegated\b/i.test(head);
      const isImpl = /^(rozporządzenie|dyrektywa|decyzja)\s+wykonawcz|\|\s*(commission|council)\s+implementing\b/i.test(head);
      const isReachClpComReg = (r.base === '32006R1907' || r.base === '32008R1272') && (/^rozporządzenie\s+komisji\b/i.test(tPl) || /^commission\s+regulation\b/i.test(tEn));
      if (!isDel && !isImpl && !isReachClpComReg) continue;
      const k = isDel ? 'del' : 'impl';
      const authCode = (r.author || '').split('/').pop();
      const isCouncilAuth = authCode === 'CONSIL' || /^council\s+implementing\b/i.test(tEn);
      const obj = { id: r.sub, c: r.sub, k, ...(isCouncilAuth ? { auth: 'CONSIL' } : {}), d: safeIso(r.date), t: tPl, te: tEn, base: r.base, proc: procByAct.get(r.base) || '', st: 'PUBLISHED', ph: 'PUBLICATION' };
      secMap.set(r.sub, obj);
      addedSec++;
      const pid = procByAct.get(r.base);
      if (pid && euMap.has(pid) && !euMap.get(pid).sec.some(s => s.c === r.sub)) {
        euMap.get(pid).sec.push({ id: r.sub, c: r.sub, k, d: obj.d, t: tPl, te: tEn, st: 'PUBLISHED', ph: 'PUBLICATION' });
      }
    }
    // Fix CET Brussels timezone dates on RegDel items currently in dataset
    const brusselsFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit' });
    const isoMsCet = v => {
      if (v == null || v === '') return '';
      if (typeof v === 'number') { const dt = new Date(v); return Number.isNaN(dt.getTime()) ? '' : brusselsFmt.format(dt); }
      const s = String(v).trim();
      if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
      const euDm = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
      if (euDm) return `${euDm[3]}-${euDm[2]}-${euDm[1]}`;
      const dt = new Date(s);
      return Number.isNaN(dt.getTime()) ? '' : brusselsFmt.format(dt);
    };
    const regToFix = [...secMap.values()].filter(s => s.regId);
    await mapPool(regToFix, 10, async s => {
      const evRaw = await fetchJSON(`https://webgate.ec.europa.eu/regdel/web/delegatedActs/${s.regId}/events`, 'application/json', 1, 10000);
      if (!Array.isArray(evRaw)) return;
      s.ev = evRaw
        .map(e => [isoMsCet(e.eventDate ?? e.date), e.eventType || e.type || '', clean(e.description || ''), String(e.eventInstitution || e.institution || '').replace(/^INSTITUTION_/, '')])
        .filter(e => e[0] && e[1])
        .sort((a, b) => a[0].localeCompare(b[0]));
      const past = s.ev.map(e => e[0]).filter(d => d <= TODAY);
      const pubD = (s.ev.find(([, tp]) => tp === 'DA_PUBLICATION' || tp === 'DA_URGENT_PUB') || [])[0] || '';
      const adpD = (s.ev.find(([, tp]) => tp === 'DA_ADOPTION' || tp === 'DA_URGENT_ADOPTION') || [])[0] || '';
      if (pubD || adpD || past.length) s.d = pubD || adpD || past[past.length - 1];
      if (!s.proc && s.base && procByAct.has(s.base)) s.proc = procByAct.get(s.base);
    });
    dataset.secondaryActs = [...secMap.values()].sort((a, b) => (b.d || '').localeCompare(a.d || ''));
    // Ensure every parent EU procedure (including 2020 DORA, NIS2, Batteries, DSA, DMA, CER) has all matching secondaryActs in x.sec
    let syncedSecLinks = 0;
    for (const s of dataset.secondaryActs) {
      const pid = s.proc || (s.base ? procByAct.get(s.base) : '');
      if (pid && !s.proc) s.proc = pid;
      if (pid && euMap.has(pid)) {
        const euRec = euMap.get(pid);
        if (!Array.isArray(euRec.sec)) euRec.sec = [];
        const sid = s.id || s.c;
        if (!euRec.sec.some(x => (x.id || x.c) === sid || (s.c && x.c === s.c))) {
          euRec.sec.push({ id: sid, c: s.c, k: s.k, d: s.d || '', t: s.t || s.te || sid, te: s.te || '', st: s.st || '', ph: s.ph || '' });
          syncedSecLinks++;
        }
      }
    }
    dataset.secondaryActs = await enrichHarmonisedStandards(dataset.secondaryActs, euMap);
    console.error(`  Secondary acts: +${addedSec} REACH/CLP/2020 (total ${dataset.secondaryActs.length}), synced ${syncedSecLinks} EU<->Sec links, refreshed CET dates on ${regToFix.length} RegDel items`);

    // 3. Refresh WPLiP CSV (strip POPRZEDNI TYTUŁ, decode HTML entities)
    console.error('[patch] 3/7 Refreshing WPLiP CSV...');
    let wplipText = null;
    const wplipPage = await fetchText('https://www.gov.pl/web/premier/wplip-rm', 'text/html');
    const csvMatch = wplipPage?.match(/href="(\/register-file\/Rejestr_[^"]+\.csv)"/);
    if (csvMatch) wplipText = await fetchText('https://www.gov.pl' + csvMatch[1], 'text/csv', 2, 60000);
    if (wplipText) {
      const wplipRows = parseSemicolonCSV(wplipText);
      const prevWpMap = new Map((dataset.wplip || []).map(w => [w.n, w]));
      const capSent = (txt, max) => {
        if (txt.length <= max) return txt;
        const cut = txt.slice(0, max);
        const idx = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
        return idx > 140 ? cut.slice(0, idx + 1).trim() : cut.replace(/\s+\S*$/, '').trim() + '.';
      };
      dataset.wplip = wplipRows.map(r => {
        const num = clean(r['Numer projektu']);
        const title = clean(r['Tytuł'])
          .replace(/\s*\(?\s*poprzedni\s+tytu[łl]\s*:[\s\S]*$/i, '')
          .replace(/\s*[-–—]\s*poprzedni\s+tytu[łl][\s\S]*$/i, '')
          .trim();
        const goal = clean(r['Cele projektu oraz informacja o przyczynach i potrzebie rozwiązań planowanych w projekcie']);
        const essence = clean(r['Istota rozwiązań planowanych w projekcie, w tym proponowane środki realizacji']);
        const blob = `${title} ${goal} ${essence}`;
        const cited = [...new Set([...blob.matchAll(/(?<![\d/])(202\d\/\d{1,4})(?!\d)/g)].map(m => m[1]))];
        const linkedEu = [];
        for (const cnum of cited) {
          const pid = procByActNum.get(cnum);
          if (pid && clean(r['Status realizacji']) !== 'Wycofany' && !linkedEu.includes(pid)) linkedEu.push(pid);
        }
        const prev = prevWpMap.get(num);
        return {
          n: num, t: title, typ: clean(r['Typ dokumentu']).split('–')[0].trim(), org: clean(r['Organ odpowiedzialny']),
          pl: truncWord(r['Planowane przyjęcie przez RM'], 180), st: clean(r['Status realizacji']).slice(0, 40),
          d: safeIso(clean(r['Data publikacji'])), g: capSent(goal, 760), es: capSent(essence, 620),
          u: clean(r['Podgląd']), eu: linkedEu, sj: prev?.sj || '', ...(prev?.rclU ? { rclU: prev.rclU } : {}), ...(prev?.eli ? { eli: prev.eli, du: prev.du || '', prom: prev.prom || '' } : {}),
        };
      });
    } else {
      for (const w of dataset.wplip || []) {
        w.t = clean(w.t).replace(/\s*\(?\s*poprzedni\s+tytu[łl]\s*:[\s\S]*$/i, '').replace(/\s*[-–—]\s*poprzedni\s+tytu[łl][\s\S]*$/i, '').trim();
        w.d = safeIso(w.d);
      }
    }

    // 4. Refresh Sejm X kadencja (updates all newly signed/enacted bills like Druk 1964 -> Dz.U. 2026 poz. 1733 & fixes Druk 2241 0001-01-01!)
    console.error('[patch] 4/7 Refreshing live Sejm X kadencja + ELI promulgation for newly enacted bills...');
    const allSejmLive = (await fetchJSON('https://api.sejm.gov.pl/sejm/term10/processes?limit=5000')) || [];
    const prevSjMap = new Map((dataset.sejm || []).map(s => [s.n, s]));
    const needEli = [];
    const needHydrate = [];
    const sejmFresh = allSejmLive.map(p => {
      const n = String(p.number);
      const prev = prevSjMap.get(n);
      const startIso = safeIso(p.processStartDate);
      const closeIso = safeIso(p.closureDate);
      const title = clean(p.title);
      const finalTitle = clean(p.titleFinal || '');
      const rawEli = clean(p.ELI || '');
      const eliM = rawEli.match(/^(DU|MP)\/(\d{4})\/(\d+)/i);
      const cleanEli = eliM ? `${eliM[1].toUpperCase()}/${eliM[2]}/${eliM[3]}` : '';
      const isBillDoc = (p.documentType || '').toLowerCase() === 'projekt ustawy' && !cleanEli.startsWith('MP/');
      let displayTitle = prev?.t || title;
      if (p.passed && cleanEli && finalTitle && (!prev || prev.eli !== cleanEli)) {
        displayTitle = isBillDoc ? (/^ustawa\b/i.test(finalTitle) ? finalTitle : `Ustawa ${finalTitle}`) : (/^uchwała\b/i.test(finalTitle) ? finalTitle : `Uchwała Sejmu ${finalTitle}`);
      } else if (!prev) {
        displayTitle = title;
      }
      const obj = {
        n, t: displayTitle, to: title, typ: p.documentType || '', ini: detectSejmInitiator(title, p.documentType),
        ue: p.UE === 'ENFORCEMENT' ? 1 : 0, d: startIso, cd: closeIso, p: p.passed ? 1 : 0,
        eli: cleanEli, du: p.displayAddress || '', prom: prev?.eli === cleanEli ? safeIso(prev?.prom) : '',
        eif: prev?.eli === cleanEli ? safeIso(prev?.eif) : '', eu: prev?.eu ? [...prev.eu] : [],
        ...(prev?.eliEu?.length ? { eliEu: [...prev.eliEu] } : {}),
        ...(prev?.nimEu?.length ? { nimEu: [...prev.nimEu] } : {}),
        wp: prev?.wp || '', sn: prev?.sn || null,
      };
      if (cleanEli && (!prev || prev.eli !== cleanEli || !obj.prom)) needEli.push(obj);
      const changed = !prev || prev.eli !== cleanEli || prev.p !== obj.p || prev.cd !== closeIso || (obj.typ.toLowerCase() === 'projekt ustawy' && !cleanEli && (obj.d >= '2025-09-01' || obj.ue));
      if (changed) needHydrate.push(obj);
      return obj;
    });
    if (sejmFresh.length) dataset.sejm = sejmFresh;
    console.error(`  Sejm live: ${dataset.sejm.length} | ELI fetch needed: ${needEli.length} | Re-hydrate needed: ${needHydrate.length}`);
    await mapPool(needEli, 10, async s => {
      const eli = await fetchJSON(`https://api.sejm.gov.pl/eli/acts/${s.eli}`, 'application/json', 2, 15000);
      if (!eli) return;
      const prom = safeIso(eli.promulgation);
      if (prom && s.d && prom < s.d) return;
      if (eli.title) s.t = clean(eli.title);
      s.prom = prom;
      s.eif = safeIso(eli.entryIntoForce);
      s.eliEu = s.eliEu || [];
      for (const dir of eli.directives || []) {
        const celex = dir.address || '';
        const pid = procByAct.get(celex) || procByActNum.get(celexToActNum(celex) || '');
        if (pid) {
          if (!s.eu.includes(pid)) s.eu.push(pid);
          if (!s.eliEu.includes(pid)) s.eliEu.push(pid);
        }
      }
    });
    // Also link 2020 directives on already-enacted UE Sejm bills (e.g. Druk 1955 KSC -> 2020/0359/COD, Druk 1262 DORA -> 2020/0266/COD)
    const ueEnactedNoLink = dataset.sejm.filter(s => s.eli && s.ue);
    await mapPool(ueEnactedNoLink, 10, async s => {
      const eli = await fetchJSON(`https://api.sejm.gov.pl/eli/acts/${s.eli}`, 'application/json', 1, 12000);
      s.eliEu = s.eliEu || [];
      for (const dir of eli?.directives || []) {
        const celex = dir.address || '';
        const pid = procByAct.get(celex) || procByActNum.get(celexToActNum(celex) || '');
        if (pid) {
          if (!s.eu.includes(pid)) s.eu.push(pid);
          if (!s.eliEu.includes(pid)) s.eliEu.push(pid);
        }
      }
    });
    await mapPool(needHydrate, 8, async s => {
      const det = await fetchJSON(`https://api.sejm.gov.pl/sejm/term10/processes/${s.n}`, 'application/json', 3, 25000);
      if (!det) return;
      const flat = [];
      const cmts = new Set();
      let lastVote = null, textAfter3 = '', senPrint = '', d3 = '', consult = '', urgent = det.urgencyStatus === 'URGENT' ? 1 : 0;
      let toPrez = '', prezSig = '', vetoDate = '', vetoPr = '', vetoRepPr = '', vetoRes = '', vetoResD = '';
      let tkPre = '', tkPost = '', hasSenPos = false, senDate = '', senPos = '', senBackDate = '', senDone = false, inVeto = false;
      let repPr = '', repD = '', senRepPr = '', senRepD = '', senDec = '', inSenCmt = false;
      const walk = (arr, parentDate) => {
        for (const st of arr || []) {
          const dt = safeIso(st.date || parentDate);
          const stype = st.stageType || '', sname = st.stageName || '', dec = st.decision || '', pos = st.position || '';
          if (st.committeeCode && st.committeeCode !== 'Sejm') cmts.add(st.committeeCode);
          if (st.textAfter3) textAfter3 = st.textAfter3;
          if (st.voting) lastVote = st.voting;
          if (dt) flat.push([dt, sname, dec, pos, stype]);
          if (stype === 'PublicConsultations' || /konsultacje społeczne/i.test(sname)) { if (!consult && dt) consult = dt; }
          if (/pilny/i.test(sname) || /pilny/i.test(dec)) urgent = 1;
          if ((stype === 'Reading3' || /III czytanie/i.test(sname)) && /uchwalono/i.test(dec || '')) d3 = dt || d3;
          if (stype === 'SenatePosition' || /Stanowisko Senatu/i.test(sname)) { hasSenPos = true; if (dt) senDate = dt; if (pos) senPos = pos; if (st.printNumber) senPrint = String(st.printNumber); }
          if (/przekazano Senatowi/i.test(sname) && dt && !senDate) senDate = dt;
          if (/komisjach nad stanowiskiem Senatu|stanowiska Senatu|uchwałą Senatu|poprawk.*Senat/i.test(sname)) { inSenCmt = true; if (dt) senBackDate = dt; }
          if (stype === 'SenatePositionConsideration' || /Rozpatrywanie na forum Sejmu stanowiska Senatu/i.test(sname)) { if (dt) senBackDate = dt; if (dec) senDec = dec; if (/przyjęto|odrzucono|uchwalono/i.test(dec || '')) senDone = true; }
          if (stype === 'ToPresident' || /przekazano Prezydentowi/i.test(sname)) { inSenCmt = false; if (dt) toPrez = dt; senDone = true; }
          if (stype === 'PresidentSignature' || /Prezydent podpisał/i.test(sname)) { inSenCmt = false; if (dt) prezSig = dt; senDone = true; }
          if (stype === 'Veto' || /weto|odmówił podpisania|ponownego rozpatrzenia/i.test(sname)) { inVeto = true; inSenCmt = false; if (dt) vetoDate = dt; if (st.printNumber) vetoPr = String(st.printNumber); senDone = true; }
          if (stype === 'PresidentToTribunal' || /Trybunału Konstytucyjnego/i.test(sname)) { senDone = true; if (prezSig || s.eli) { if (dt) tkPost = dt; } else { if (dt) tkPre = dt; } }
          if ((stype === 'CommitteeReport' || /Sprawozdanie komisji/i.test(sname)) && st.printNumber) {
            if (inVeto) { vetoRepPr = String(st.printNumber); if (!vetoRes || vetoRes === 'pending') vetoRes = 'committee_ready'; }
            else if (hasSenPos || inSenCmt || senBackDate) { senRepPr = String(st.printNumber); if (dt) senRepD = dt; }
            else { repPr = String(st.printNumber); if (dt) repD = dt; }
          }
          if (inVeto) {
            if ((stype === 'Voting' || /Głosowanie/i.test(sname) || /ponowne/i.test(sname)) && dec) {
              if (/nie uchwalono|odrzucono/i.test(dec)) { vetoRes = 'rejected'; vetoResD = dt; }
              else if (/uchwalono|przyjęto/i.test(dec)) { vetoRes = 'overridden'; vetoResD = dt; }
            }
          }
          if (st.children?.length) walk(st.children, dt);
        }
      };
      walk(det.stages || [], '');
      if (vetoDate && !vetoRes) vetoRes = 'pending';
      if (hasSenPos && /nie wniósł poprawek/i.test(senPos)) senDone = true;
      if (hasSenPos && /wniósł poprawk|odrzucił/i.test(senPos) && !senBackDate) senBackDate = senDate;
      const isRes = (s.typ || '').toLowerCase().includes('uchwał') || (s.typ || '').toLowerCase().includes('informacj');
      s.sn = {
        desc: clean(det.description || ''), rcl: det.rclNum || '', rclU: (s.sn?.rclU && /\/projekt\/\d+/.test(s.sn.rclU)) ? s.sn.rclU : (det.rclLink || ''),
        t3: textAfter3, repPr, repD, senRepPr, senRepD, senDec, senPr: senPrint, cmts: [...cmts].slice(0, 3),
        ld: flat.length ? flat[flat.length - 1][0] : (s.cd || s.d), ls: flat.length ? flat[flat.length - 1][1] : '',
        dec: flat.length ? (flat[flat.length - 1][2] || flat[flat.length - 1][3] || '') : '',
        d3, consult, urgent, sen: senDate, senPos, inSen: !!(d3 && !hasSenPos && !senDone && !s.eli && !isRes) ? 1 : 0,
        senBack: senBackDate, senDone: senDone ? 1 : 0, toPrez, prez: prezSig,
        veto: vetoDate, vetoPr, vetoRepPr, vetoRes, vetoResD, tk: tkPre, tkPost,
        gap: !!((s.p || s.eli) && !d3 && (s.typ || '').toLowerCase() === 'projekt ustawy') ? 1 : 0,
        v: lastVote ? { y: lastVote.yes ?? 0, n: lastVote.no ?? 0, a: lastVote.abstain ?? 0, np: lastVote.notParticipating ?? 0, sit: lastVote.sitting || 0, num: lastVote.votingNumber || 0, d: safeIso(lastVote.date) } : (s.sn?.v || null),
      };
    });
    await linkMpAppointments(dataset.sejm);
    const rclResPatch = await resolveDirectRclLinks(dataset.wplip, dataset.sejm);
    await enforceAuthoritativeEuSejmJoins(euMap, dataset.wplip, dataset.sejm);

    // 5. Refresh strictly OPEN Have Your Say consultations (>= TODAY)
    console.error('[patch] 5/7 Refreshing live open Have Your Say consultations...');
    const openConsultations = [];
    for (let page = 0; page < 2; page++) {
      const d = await fetchJSON('https://ec.europa.eu/info/law/better-regulation/brpapi/searchInitiatives?' + new URLSearchParams({ receivingFeedbackStatus: 'OPEN', page: String(page), size: '100', language: 'EN' }));
      for (const x of d?.initiativeResultDtoPage?.content || []) {
        const open = (x.currentStatuses || []).find(s => s.receivingFeedbackStatus === 'OPEN');
        const end = isoSlashDate(open?.feedbackEndDate);
        if (!end || end < TODAY) continue;
        const trPl = (x.initiativeTranslations || []).find(t => t.language === 'PL' && t.field === 'SHORT_TITLE');
        openConsultations.push({
          id: Math.round(x.id), t: clean(trPl?.value || x.shortTitle), te: clean(x.shortTitle || ''), lang: trPl ? 'pl' : 'en',
          actType: x.foreseenActType || 'OTHER', end, topics: (x.topics || []).map(t => t.label), dg: '', fb: 0, plOrgs: [],
          u: `https://ec.europa.eu/info/law/better-regulation/have-your-say/initiatives/${Math.round(x.id)}_pl`,
        });
      }
      if (d?.initiativeResultDtoPage?.last) break;
    }
    const seenOpen = new Set();
    const openList = openConsultations.filter(x => !seenOpen.has(x.id) && seenOpen.add(x.id)).sort((a, b) => a.end.localeCompare(b.end));
    await mapPool(openList, 12, async o => {
      const det = await fetchJSON(`https://ec.europa.eu/info/law/better-regulation/brpapi/groupInitiatives/${o.id}`, 'application/json', 1, 15000);
      if (!det) return;
      o.dg = det.dg || '';
      o.fb = (det.publications || []).reduce((acc, p) => acc + Number(p.totalFeedback || 0), 0);
    });
    const hysLiveOk = openList.length > 0;
    if (hysLiveOk) dataset.openConsultations = openList;
    else dataset.openConsultations = (dataset.openConsultations || []).filter(o => o.end >= TODAY);

    // 6. Refresh Comitology, Ministerial & Guidance, Calendar (word-safe truncWord & >= TODAY)
    console.error('[patch] 6/7 Refreshing Comitology, Ministerial, Guidance & Calendar...');
    const comitLive = await collectComitology(procByActNum);
    const comitLiveOk = comitLive.length > 0;
    if (comitLiveOk) dataset.comitology = comitLive;
    const { ministerial, guidance } = await collectMinisterialAndGuidance();
    if (ministerial.length) dataset.ministerial = ministerial;
    if (guidance.length) dataset.guidance = guidance;
    const cal = [];
    for (const u of dataset.upcoming || []) {
      if (u.dl >= TODAY && !/wykonawcza Komisji|delegowana Komisji/i.test(u.t)) {
        cal.push({ d: u.dl, k: 'transposition', t: `Termin wdrożenia dyrektywy ${u.c}: ${truncWord(u.t, 125)}`, proc: u.proc, u: `https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:${u.c}` });
      }
    }
    for (const o of dataset.openConsultations || []) {
      if (o.end >= TODAY) cal.push({ d: o.end, k: 'consultation', t: `Koniec konsultacji KE: ${truncWord(o.t, 125)}`, u: o.u });
    }
    for (const rec of euMap.values()) {
      const seenD = new Set();
      for (const d of [...(rec.app || []), ...(rec.eif || [])]) {
        if (d >= TODAY && !seenD.has(d)) {
          seenD.add(d);
          cal.push({ d, k: 'eu_apply', t: `Wejście w życie / stosowanie: ${truncWord(rec.t, 125)}`, proc: rec.id, u: `https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:${rec.act}` });
        }
      }
    }
    cal.sort((a, b) => a.d.localeCompare(b.d));
    dataset.calendar = cal.slice(0, 200);

    // 7. Apply v6.1 enrichments, ELI RM regulation matching, curated HYS overrides, Data Provenance & changelog
    console.error('[patch] 7/7 Applying v6.1 enrichments, ELI RM matching, curated HYS & overrides...');
    await enrichEuEpAdoptedTexts(euMap);
    await enrichOverrideHys(euMap);
    linkRegDelOpenConsultations(dataset.secondaryActs, dataset.openConsultations);
    await linkWplipRegulationsToEli(dataset.wplip);
    const rclStagePatch = await enrichRclActiveStages(dataset.wplip);
    dataset.eu = [...euMap.values()].sort((a, b) => (b.ld || b.d).localeCompare(a.ld || a.d));
    applyCuratedOverridesAndProvenance(dataset);
    const prevHealthSnap = { generated: dataset.generated, sourceHealth: dataset.sourceHealth };
    const rclAnyLivePatch = Boolean(rclResPatch?.liveOk || rclStagePatch?.liveOk);
    dataset.sourceHealth = {
      cellar: buildSourceHealthEntry(prevHealthSnap, 'cellar', {
        liveOk: base2020.length > 0,
        liveCount: new Set(base2020.map(r => r.proc).filter(Boolean)).size,
        fallbackUsed: base2020.length === 0,
        note: `patch-mode (2020 scan=${base2020.length} rows, totalEu=${dataset.eu.length})`,
      }),
      regdel: buildSourceHealthEntry(prevHealthSnap, 'regdel', {
        liveOk: regToFix.length > 0,
        liveCount: regToFix.length,
        fallbackUsed: regToFix.length === 0,
        note: `patch-mode (secTotal=${dataset.secondaryActs.length})`,
      }),
      comitology: buildSourceHealthEntry(prevHealthSnap, 'comitology', {
        liveOk: comitLiveOk,
        liveCount: comitLive.length,
        fallbackUsed: !comitLiveOk,
      }),
      hys: buildSourceHealthEntry(prevHealthSnap, 'hys', {
        liveOk: hysLiveOk,
        liveCount: openList.length,
        fallbackUsed: !hysLiveOk,
      }),
      sejm: buildSourceHealthEntry(prevHealthSnap, 'sejm', {
        liveOk: sejmFresh.length >= 100,
        liveCount: sejmFresh.length,
        fallbackUsed: sejmFresh.length < 100,
      }),
      wplip: buildSourceHealthEntry(prevHealthSnap, 'wplip', {
        liveOk: Boolean(wplipText),
        liveCount: wplipText ? dataset.wplip.length : 0,
        fallbackUsed: !wplipText,
        note: wplipText ? (PL_GOV_PROXY_URL ? 'via PL_GOV_PROXY_URL' : 'direct') : 'gov.pl unreachable — preserved prev',
      }),
      rcl: buildSourceHealthEntry(prevHealthSnap, 'rcl', {
        liveOk: rclAnyLivePatch,
        liveCount: (rclResPatch?.liveCount || 0) + (rclStagePatch?.liveCount || 0),
        fallbackUsed: !rclAnyLivePatch,
        note: rclAnyLivePatch ? (PL_GOV_PROXY_URL ? 'via PL_GOV_PROXY_URL' : 'direct') : 'RCL unreachable — cached IDs/stages preserved',
      }),
    };
    dataset.generated = new Date().toISOString();
    dataset.today = TODAY;
    dataset.stats = {
      ...(dataset.stats || {}),
      euTotal: dataset.eu.length,
      secTotal: dataset.secondaryActs.length,
      wplipTotal: dataset.wplip.length,
      wplipOpen: dataset.wplip.filter(w => !w.st).length,
      sejmTotal: dataset.sejm.length,
      sejmUE: dataset.sejm.filter(s => s.ue).length,
      euSejmLinked: dataset.eu.filter(e => (e.sj || []).length > 0).length,
      ministerialTotal: dataset.ministerial.length,
      guidanceTotal: dataset.guidance.length,
    };
    buildSnapshotAndChangelog(dataset);
    fs.writeFileSync(outPath, JSON.stringify(dataset), 'utf8');
    console.error('DONE (--patch-refresh):', outPath, (fs.statSync(outPath).size / 1024).toFixed(1), 'KB | EU:', dataset.eu.length, '| Sec:', dataset.secondaryActs.length, '| Comit:', dataset.comitology.length, '| OpenCons:', dataset.openConsultations.length, '| Min:', dataset.ministerial.length, '| Chg:', dataset.changelog.length);
    return;
  }

  /* Load previous dataset snapshot BEFORE full scan so transient CELLAR / Sejm / RCL / Gov.pl glitches can never delete valid records */
  const prevFullPath = path.join(DATA_DIR, 'dataset.json');
  const prevFullDataset = fs.existsSync(prevFullPath) ? (() => { try { return JSON.parse(fs.readFileSync(prevFullPath, 'utf8')); } catch { return null; } })() : null;
  const prevEuMap = new Map((prevFullDataset?.eu || []).map(e => [e.id, e]));
  const prevSejmMap = new Map((prevFullDataset?.sejm || []).map(s => [String(s.n), s]));
  const prevEuCountByYr = {};
  for (const e of prevFullDataset?.eu || []) {
    const pyr = (e.id || '').slice(0, 4);
    if (/^202\d$/.test(pyr)) prevEuCountByYr[pyr] = (prevEuCountByYr[pyr] || 0) + 1;
  }

  /* 1. ALL EU Legislative Procedures 2020–2026 + PL & EN titles + Official Adopted Titles + Events */
  console.error('1/9 Fetching ALL EU procedures 2020–2026 (PL + EN titles & full CELLAR milestones via STRSTARTS(?proc) + OPTIONAL ?com)...');
  const euMap = new Map();
  const councilDocsByProc = new Map(); // proc -> latest public ST doc for mandate/general approach/trilogue
  const mergeEuRows = (rows, plByCom, enByCom) => {
    for (const r of rows) {
      const id = r.proc;
      if (!id) continue;
      if (!/^20\d{2}\/\d{4}\/(COD|CNS|APP|NLE|BUD)$/i.test(id) && !prevEuMap.has(id)) continue;
      const com = synthesizeComCelex(r);
      const bestAct = (r.act && /^3\d{4}[RLD]/.test(r.act)) ? r.act : ((r.act2 && /^3\d{4}[RLD]/.test(r.act2)) ? r.act2 : '');
      if (!com && !bestAct && !r.dTitle && !prevEuMap.has(id)) continue;
      const docDate = safeIso(r.date || r.legacyDate || '');
      const isAdp = (r.status || '').split('/').pop() === 'PROP_ADOPTED' || r.adoptedFlag === '1' || r.adoptedFlag === 'true' || !!bestAct;
      const dTitleClean = clean(r.dTitle || '');
      if (!euMap.has(id)) {
        const stRaw = (r.status || '').split('/').pop();
        euMap.set(id, {
          id,
          com,
          act: bestAct,
          d: docDate,
          ld: docDate,
          st: isAdp ? 'adopted' : (stRaw === 'PROP_WITHDRAWN' ? 'withdrawn' : 'pending'),
          t: plByCom.get(com) || '',
          te: enByCom.get(com) || dTitleClean || '',
          ev: [],
          cdoc: '',
          tdoc: '',
          dl: [],
          eif: [],
          nim: null,
          cj: [],
          wp: [],
          sj: [],
          sec: [],
          hys: null,
        });
      } else {
        const cur = euMap.get(id);
        if (!cur.act && bestAct) { cur.act = bestAct; cur.st = 'adopted'; }
        else if (isAdp && cur.st === 'pending') cur.st = 'adopted';
        if (!cur.t && plByCom.get(com)) cur.t = plByCom.get(com);
        if (!cur.te && (enByCom.get(com) || dTitleClean)) cur.te = enByCom.get(com) || dTitleClean;
        if (com && (!cur.com || com < cur.com)) { cur.com = com; if (docDate && (!cur.d || docDate < cur.d)) cur.d = docDate; }
        else if (!cur.d && docDate) { cur.d = docDate; if (!cur.ld) cur.ld = docDate; }
      }
    }
  };
  const mergeEvRows = (evRows) => {
    for (const er of evRows) {
      const rec = euMap.get(er.proc);
      if (!rec) continue;
      const code = (er.c || '').split('/').pop();
      if (!er.d || !code) continue;
      rec.ev.push([er.d, code]);
      if (code === 'PUB_OJ' && rec.st === 'pending') rec.st = 'adopted';
      if (er.doc) {
        if (!councilDocsByProc.has(er.proc)) councilDocsByProc.set(er.proc, []);
        councilDocsByProc.get(er.proc).push([er.d, code, er.doc]);
      }
    }
  };

  for (let yr = 2020; yr <= 2026; yr++) {
    // Query by procedure year STRSTARTS(STR(?proc), "${yr}/") with OPTIONAL preparatory act ?pw/?com + dossier_*_reference
    // so adopted/reclassified dossiers lacking ?pw resource_legal_id_celex (e.g. 2025/0395/COD) are never dropped by INNER JOIN.
    const expectedMin = prevEuCountByYr[String(yr)] || 0;
    const baseQuery = P + `SELECT ?proc ?com ?dType ?dYr ?dNum ?act ?date ?legacyDate ?dTitle ?status ?adoptedFlag WHERE {
      ?d cdm:procedure_code_interinstitutional_reference_procedure ?proc .
      FILTER(STRSTARTS(STR(?proc), "${yr}/"))
      OPTIONAL { ?d cdm:dossier_initiated_by_act_preparatory ?pw . OPTIONAL { ?pw cdm:resource_legal_id_celex ?com } OPTIONAL { ?pw cdm:work_date_document ?date } }
      OPTIONAL { ?d cdm:dossier_type_reference ?dType }
      OPTIONAL { ?d cdm:dossier_year_reference ?dYr }
      OPTIONAL { ?d cdm:dossier_number_reference ?dNum }
      OPTIONAL { ?d cdm:dossier_date_creation_legacy ?legacyDate }
      OPTIONAL { ?d cdm:dossier_title ?dTitle }
      OPTIONAL { ?d cdm:procedure_code_interinstitutional_has_status_file-status ?status }
      OPTIONAL { ?d cdm:dossier_adopted-proposal ?adoptedFlag }
      OPTIONAL { ?d cdm:dossier_produces_resource_legal ?aw . ?aw cdm:resource_legal_id_celex ?act }
    }`;
    const baseRowMap = new Map();
    const seenYrProcs = new Set();
    for (let attempt = 1; attempt <= 3; attempt++) {
      const rows = await sparql(baseQuery);
      for (const r of rows) {
        const synCom = synthesizeComCelex(r);
        const k = `${r.proc}|${synCom}|${r.act || ''}|${r.status || ''}`;
        if (!baseRowMap.has(k)) baseRowMap.set(k, r);
        if (r.proc) seenYrProcs.add(r.proc);
      }
      if (!expectedMin || seenYrProcs.size >= expectedMin) break;
      console.error(`  [CELLAR retry ${attempt}/3] ${yr}: got ${seenYrProcs.size} unique procs (< prev ${expectedMin}), retrying...`);
      await sleep(700 * attempt);
    }
    const baseRows = [...baseRowMap.values()];
    const yrComs = [...new Set(baseRows.map(r => synthesizeComCelex(r)).filter(Boolean))];
    const evQuery = P + `SELECT ?proc ?d ?c ?doc WHERE {
      ?dos cdm:procedure_code_interinstitutional_reference_procedure ?proc .
      FILTER(STRSTARTS(STR(?proc), "${yr}/"))
      ?ev cdm:event_legal_part_of_dossier ?dos ; cdm:event_legal_date ?d ; cdm:event_legal_has_type_concept_type_event_legal ?c .
      OPTIONAL { ?ev cdm:event_legal_document_reference ?doc . FILTER(STRSTARTS(?doc, "ST ")) }
    }`;
    const [plByCom, enByCom, evRowsFirst] = await Promise.all([
      fetchCelexTitles(yrComs, LANG_PL),
      fetchCelexTitles(yrComs, LANG_EN),
      sparql(evQuery),
    ]);
    let evRows = evRowsFirst;
    const evProcs = new Set(evRowsFirst.map(r => r.proc).filter(Boolean));
    if (seenYrProcs.size >= 50 && evProcs.size < Math.floor(seenYrProcs.size * 0.75)) {
      console.error(`  [CELLAR ev retry] ${yr}: events covered only ${evProcs.size}/${seenYrProcs.size} procs, retrying...`);
      await sleep(800);
      const evRows2 = await sparql(evQuery);
      const evKeySet = new Set(evRowsFirst.map(r => `${r.proc}|${r.d}|${r.c}|${r.doc || ''}`));
      for (const r of evRows2) {
        const k = `${r.proc}|${r.d}|${r.c}|${r.doc || ''}`;
        if (!evKeySet.has(k)) { evKeySet.add(k); evRows.push(r); }
      }
    }

    mergeEuRows(baseRows, plByCom, enByCom);
    mergeEvRows(evRows);
    console.error(`  ${yr}: ${seenYrProcs.size} procs (${baseRows.length} rows), ${plByCom.size} PL, ${enByCom.size} EN, ${evRows.length} events`);
  }

  // Safeguard: recover ANY procedure from prevDataset or Golden Set missed by CELLAR's yearly scan
  // Pass 1: fast indexed VALUES ?com lookup for procedures with known COM CELEX; Pass 2: sequential lean FILTER(STR(?proc) IN) batches with retry.
  const goldenOv = loadCuratedOverrides();
  let missingPrevIds = [...new Set([...prevEuMap.keys(), ...Object.keys(goldenOv.eu || {})])].filter(id => !euMap.has(id));
  let cellarRecoveredLive = 0;
  let cellarPreservedFromPrev = 0;
  if (missingPrevIds.length) {
    console.error(`  Recovering ${missingPrevIds.length} EU procedures missed by CELLAR yearly scan (indexed COM pass + sequential STR(?proc) IN)...`);
    // Pass 1: fast B-tree indexed lookup by known COM CELEX (for items with prev.com)
    const missingWithCom = missingPrevIds.filter(id => prevEuMap.get(id)?.com);
    for (let i = 0; i < missingWithCom.length; i += 40) {
      const batchIds = missingWithCom.slice(i, i + 40);
      const comVals = [...new Set(batchIds.map(id => prevEuMap.get(id).com))].map(c => `"${c}"^^xsd:string`).join(' ');
      const bRows = await sparql(P + `SELECT ?proc ?com ?dType ?dYr ?dNum ?act ?date ?legacyDate ?dTitle ?status ?adoptedFlag WHERE {
        VALUES ?com { ${comVals} }
        ?pw cdm:resource_legal_id_celex ?com .
        ?d cdm:dossier_initiated_by_act_preparatory ?pw ;
           cdm:procedure_code_interinstitutional_reference_procedure ?proc .
        OPTIONAL { ?pw cdm:work_date_document ?date }
        OPTIONAL { ?d cdm:dossier_type_reference ?dType }
        OPTIONAL { ?d cdm:dossier_year_reference ?dYr }
        OPTIONAL { ?d cdm:dossier_number_reference ?dNum }
        OPTIONAL { ?d cdm:dossier_date_creation_legacy ?legacyDate }
        OPTIONAL { ?d cdm:dossier_title ?dTitle }
        OPTIONAL { ?d cdm:procedure_code_interinstitutional_has_status_file-status ?status }
        OPTIONAL { ?d cdm:dossier_adopted-proposal ?adoptedFlag }
        OPTIONAL { ?d cdm:dossier_produces_resource_legal ?aw . ?aw cdm:resource_legal_id_celex ?act }
      }`);
      if (bRows.length) {
        const eRows = await sparql(P + `SELECT ?proc ?d ?c ?doc WHERE {
          VALUES ?com { ${comVals} }
          ?pw cdm:resource_legal_id_celex ?com .
          ?dos cdm:dossier_initiated_by_act_preparatory ?pw ;
               cdm:procedure_code_interinstitutional_reference_procedure ?proc .
          ?ev cdm:event_legal_part_of_dossier ?dos ; cdm:event_legal_date ?d ; cdm:event_legal_has_type_concept_type_event_legal ?c .
          OPTIONAL { ?ev cdm:event_legal_document_reference ?doc . FILTER(STRSTARTS(?doc, "ST ")) }
        }`);
        const bComs = [...new Set(bRows.map(r => synthesizeComCelex(r)).filter(Boolean))];
        const [bPl, bEn] = bComs.length ? await Promise.all([fetchCelexTitles(bComs, LANG_PL), fetchCelexTitles(bComs, LANG_EN)]) : [new Map(), new Map()];
        mergeEuRows(bRows, bPl, bEn);
        mergeEvRows(eRows);
      }
      await sleep(300);
    }
    for (const pid of missingPrevIds) {
      if (euMap.has(pid)) cellarRecoveredLive++;
    }
    // Pass 2: sequential lean FILTER(STR(?proc) IN) with retry for any procedures without ?com (e.g. PROP_ADOPTED dossiers)
    const stillMissing = missingPrevIds.filter(id => !euMap.has(id));
    for (let i = 0; i < stillMissing.length; i += 20) {
      const batch = stillMissing.slice(i, i + 20);
      const inList = batch.map(id => `"${id}"`).join(',');
      const bQuery = P + `SELECT ?proc ?com ?dType ?dYr ?dNum ?act ?date ?legacyDate ?dTitle ?status ?adoptedFlag WHERE {
        ?d cdm:procedure_code_interinstitutional_reference_procedure ?proc .
        FILTER(STR(?proc) IN (${inList}))
        OPTIONAL { ?d cdm:dossier_initiated_by_act_preparatory ?pw . OPTIONAL { ?pw cdm:resource_legal_id_celex ?com } OPTIONAL { ?pw cdm:work_date_document ?date } }
        OPTIONAL { ?d cdm:dossier_type_reference ?dType }
        OPTIONAL { ?d cdm:dossier_year_reference ?dYr }
        OPTIONAL { ?d cdm:dossier_number_reference ?dNum }
        OPTIONAL { ?d cdm:dossier_date_creation_legacy ?legacyDate }
        OPTIONAL { ?d cdm:dossier_title ?dTitle }
        OPTIONAL { ?d cdm:procedure_code_interinstitutional_has_status_file-status ?status }
        OPTIONAL { ?d cdm:dossier_adopted-proposal ?adoptedFlag }
        OPTIONAL { ?d cdm:dossier_produces_resource_legal ?aw . ?aw cdm:resource_legal_id_celex ?act }
      }`;
      let bRows = await sparql(bQuery);
      if (!bRows.length) {
        await sleep(1200);
        bRows = await sparql(bQuery);
      }
      await sleep(300);
      const eRows = bRows.length ? await sparql(P + `SELECT ?proc ?d ?c ?doc WHERE {
        ?dos cdm:procedure_code_interinstitutional_reference_procedure ?proc .
        FILTER(STR(?proc) IN (${inList}))
        ?ev cdm:event_legal_part_of_dossier ?dos ; cdm:event_legal_date ?d ; cdm:event_legal_has_type_concept_type_event_legal ?c .
        OPTIONAL { ?ev cdm:event_legal_document_reference ?doc . FILTER(STRSTARTS(?doc, "ST ")) }
      }`) : [];
      const bComs = [...new Set(bRows.map(r => synthesizeComCelex(r)).filter(Boolean))];
      const [bPl, bEn] = bComs.length ? await Promise.all([fetchCelexTitles(bComs, LANG_PL), fetchCelexTitles(bComs, LANG_EN)]) : [new Map(), new Map()];
      mergeEuRows(bRows, bPl, bEn);
      mergeEvRows(eRows);
      for (const pid of batch) {
        if (euMap.has(pid)) {
          cellarRecoveredLive++;
        } else if (prevEuMap.has(pid)) {
          const prev = prevEuMap.get(pid);
          euMap.set(pid, { ...prev, wp: [], sj: [], sec: [], cj: [], ev: [...(prev.ev || [])], dl: [...(prev.dl || [])], eif: [...(prev.eif || [])] });
          cellarPreservedFromPrev++;
        }
      }
      await sleep(450);
    }
    console.error(`  CELLAR safeguard complete: recoveredLive=${cellarRecoveredLive}, preservedFromPrev=${cellarPreservedFromPrev}, totalEu=${euMap.size}`);
  }
  // Never let a truncated CELLAR event/title response erase existing milestones, CELEX, Council docs, or titles from prevEuMap
  for (const [pid, rec] of euMap.entries()) {
    const prev = prevEuMap.get(pid);
    if (!prev) continue;
    if (prev.ev?.length) {
      if (!rec.ev || rec.ev.length === 0) rec.ev = [...prev.ev];
      else {
        const haveEv = new Set(rec.ev.map(([d, c]) => `${d}|${c}`));
        for (const pair of prev.ev) {
          const k = `${pair[0]}|${pair[1]}`;
          if (!haveEv.has(k)) { haveEv.add(k); rec.ev.push(pair); }
        }
      }
    }
    if (!rec.act && prev.act) { rec.act = prev.act; rec.st = 'adopted'; }
    if (!rec.t && prev.t) rec.t = prev.t;
    if (!rec.te && prev.te) rec.te = prev.te;
    if (!rec.d && prev.d) rec.d = prev.d;
  }

  // Fallback recovery (non-OPTIONAL batch) for recently adopted NLE/COD procedures whose CELEX is only under dossier_contains_work
  const missingActIds = [...euMap.values()].filter(r => !r.act && r.st !== 'withdrawn').map(r => r.id);
  for (let i = 0; i < missingActIds.length; i += 60) {
    const vals = missingActIds.slice(i, i + 60).map(id => `"${id}"^^xsd:string`).join(' ');
    const rows = await sparql(P + `SELECT DISTINCT ?proc ?act WHERE {
      VALUES ?proc { ${vals} }
      ?d cdm:procedure_code_interinstitutional_reference_procedure ?proc .
      ?d cdm:dossier_contains_work ?aw . ?aw cdm:resource_legal_id_celex ?act .
      FILTER(REGEX(STR(?act), "^3202[0-6][RLD]"))
    }`);
    for (const r of rows) {
      const rec = euMap.get(r.proc);
      if (rec && !rec.act) { rec.act = r.act; rec.st = 'adopted'; }
    }
  }
  await backfillMissingCelex(euMap, LANG_PL, LANG_EN);

  // CRITICAL (Point 4): Fetch OFFICIAL FINAL PL & EN titles for ALL adopted EU acts (?aw = 3202x...)
  const adoptedActs = [...new Set([...euMap.values()].map(r => r.act).filter(Boolean))];
  console.error(`  Fetching official final PL + EN titles for ${adoptedActs.length} adopted EU acts...`);
  const [actPlMap, actEnMap] = await Promise.all([
    fetchCelexTitles(adoptedActs, LANG_PL),
    fetchCelexTitles(adoptedActs, LANG_EN),
  ]);

  // Fallback batch recovery for any EU proposals that missed PL/EN titles in yearly batch queries (fixes number-only titles)
  const missingComTitles = [...new Set([...euMap.values()].filter(r => !r.act && (!r.t || !r.te)).map(r => r.com).filter(Boolean))];
  if (missingComTitles.length) {
    console.error(`  Recovering missing PL + EN proposal titles for ${missingComTitles.length} EU COM documents...`);
    const [comPlFallback, comEnFallback] = await Promise.all([
      fetchCelexTitles(missingComTitles, LANG_PL),
      fetchCelexTitles(missingComTitles, LANG_EN),
    ]);
    for (const rec of euMap.values()) {
      if (!rec.t && comPlFallback.has(rec.com)) rec.t = comPlFallback.get(rec.com);
      if (!rec.te && comEnFallback.has(rec.com)) rec.te = comEnFallback.get(rec.com);
    }
  }

  // Count base ST doc frequency across all procedures so collective COREPER agendas (e.g. ST 17193 2026) are deprioritized
  const baseSt = d => String(d || '').replace(/\s+(REV|COR|ADD|INIT)\b.*$/i, '').trim();
  const stProcCount = new Map();
  for (const [pid, dlist] of councilDocsByProc.entries()) {
    for (const [, , doc] of dlist) {
      const b = baseSt(doc);
      if (!stProcCount.has(b)) stProcCount.set(b, new Set());
      stProcCount.get(b).add(pid);
    }
  }
  const pickBestDoc = (docs, rx) => {
    const matches = docs.filter(([, c]) => rx.test(c));
    if (!matches.length) return null;
    return matches.find(([, , doc]) => (stProcCount.get(baseSt(doc))?.size || 1) === 1) || matches[0];
  };

  const epCodDur = [];
  for (const rec of euMap.values()) {
    const seen = new Set();
    rec.ev = rec.ev
      .filter(([d, c]) => { const k = d + '|' + c; return !seen.has(k) && seen.add(k); })
      .sort((a, b) => a[0].localeCompare(b[0]));
    if (rec.ev.length) rec.ld = rec.ev[rec.ev.length - 1][0];

    const isWithdrawn = rec.st === 'withdrawn' || rec.ev.some(([, c]) => c === 'WDW_byCOM' || c === 'WITHDRAW_byCOM');
    if (isWithdrawn) rec.st = 'withdrawn';
    const isSigned = !isWithdrawn && rec.ev.some(([, c]) => c === 'SIGN_byEP_CONSIL' || c === 'SIGN_BUD_byEP' || c === 'ADP_ACT_byCONSIL' || c === 'PUB_OJ');
    if (!isWithdrawn && rec.ev.some(([, c]) => c === 'PUB_OJ') && rec.st === 'pending') rec.st = 'adopted';
    if (rec.act) {
      if (actPlMap.has(rec.act)) rec.t = actPlMap.get(rec.act);
      if (actEnMap.has(rec.act)) rec.te = actEnMap.get(rec.act);
    } else {
      const cleanEn = cleanProposalTitleEn(rec.te || '', isSigned);
      rec.te = cleanEn;
      rec.t = rec.t ? cleanProposalTitlePl(rec.t, isSigned) : (cleanEn || rec.id);
    }
    if (!rec.t) rec.t = rec.te || rec.id;

    // Pick best Council mandate / general approach doc & trilogue agreement doc (deterministic tie-break + prevDataset fallback)
    const prev = prevEuMap.get(rec.id);
    const docs = (councilDocsByProc.get(rec.id) || []).sort((a, b) => b[0].localeCompare(a[0]) || String(a[2] || '').localeCompare(String(b[2] || '')));
    const mand = pickBestDoc(docs, /GENAPP|APPRGEN|MAND|POS_R1/) || pickBestDoc(docs, /COREPER|CONSIL/);
    const tri = pickBestDoc(docs, /AGREE|AGRPROV|SIGN/);
    if (mand) rec.cdoc = mand[2];
    else if (prev?.cdoc) { rec.cdoc = prev.cdoc; if (prev.cdocPub != null) rec.cdocPub = prev.cdocPub; }
    if (tri) rec.tdoc = tri[2];
    else if (prev?.tdoc) { rec.tdoc = prev.tdoc; if (prev.tdocPub != null) rec.tdocPub = prev.tdocPub; }

    if (rec.id.endsWith('/COD') && (rec.act || rec.ev.some(([, c]) => c === 'PUB_OJ')) && rec.d && rec.ld) {
      const pubEv = rec.ev.find(([, c]) => c === 'PUB_OJ' || c.includes('PUB'));
      const end = pubEv ? pubEv[0] : rec.ld;
      const days = diffDays(rec.d, end);
      if (days > 30 && days < 2500) epCodDur.push(days);
    }
  }

  // Verify direct public PDF availability on data.consilium.europa.eu (Range GET; HEAD returns 405)
  const checkConsiliumPdf = async stDoc => {
    if (!stDoc) return 0;
    const slug = stDoc.trim().replace(/\s+/g, '-');
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 10000);
    try {
      const res = await fetch(`https://data.consilium.europa.eu/doc/document/${slug}/en/pdf`, {
        method: 'GET',
        headers: { Range: 'bytes=0-32', 'User-Agent': 'NowaLegislacja/1.0' },
        signal: ac.signal,
      });
      clearTimeout(timer);
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      return (res.status === 200 || res.status === 206) && ct.includes('pdf') ? 1 : 0;
    } catch {
      clearTimeout(timer);
      return 0;
    }
  };
  const withTdoc = [...euMap.values()].filter(e => e.tdoc);
  const withCdoc = [...euMap.values()].filter(e => e.cdoc);
  console.error(`  Verifying direct Consilium PDFs (tdoc: ${withTdoc.length}, cdoc: ${withCdoc.length})...`);
  await mapPool(withTdoc, 12, async e => { e.tpdf = await checkConsiliumPdf(e.tdoc); });
  await mapPool(withCdoc, 12, async e => { e.cpdf = await checkConsiliumPdf(e.cdoc); });

  /* 2. ALL Adopted EU Delegated & Implementing Acts (2020–2026 + REACH/CLP) + Live RegDel Delegated Acts (Art. 290 TFUE) */
  console.error('2/9 Fetching ALL adopted EU delegated & implementing acts (incl. REACH/CLP) + live RegDel Art. 290 scrutiny statuses...');
  const [secRowsModern, secRowsReachClp] = await Promise.all([
    sparql(P + `SELECT DISTINCT ?base ?sub ?date ?author WHERE {
      ?bw cdm:resource_legal_id_celex ?base . FILTER(REGEX(?base, "^3202[0-6][RL]"))
      ?sw cdm:resource_legal_based_on_resource_legal ?bw .
      ?sw cdm:resource_legal_id_celex ?sub . FILTER(REGEX(?sub, "^3202[1-6][RLD]"))
      OPTIONAL { ?sw cdm:work_date_document ?date }
      OPTIONAL { ?sw cdm:work_created_by_agent ?author . FILTER(?author IN (<http://publications.europa.eu/resource/authority/corporate-body/CONSIL>, <http://publications.europa.eu/resource/authority/corporate-body/COM>)) }
    } ORDER BY DESC(?date)`),
    sparql(P + `SELECT DISTINCT ?base ?sub ?date ?author WHERE {
      VALUES ?base { "32006R1907"^^xsd:string "32008R1272"^^xsd:string }
      ?bw cdm:resource_legal_id_celex ?base .
      ?sw cdm:resource_legal_based_on_resource_legal ?bw .
      ?sw cdm:resource_legal_id_celex ?sub . FILTER(REGEX(?sub, "^3202[1-6][RLD]"))
      OPTIONAL { ?sw cdm:work_date_document ?date }
      OPTIONAL { ?sw cdm:work_created_by_agent ?author . FILTER(?author IN (<http://publications.europa.eu/resource/authority/corporate-body/CONSIL>, <http://publications.europa.eu/resource/authority/corporate-body/COM>)) }
    } ORDER BY DESC(?date)`),
  ]);
  const secRows = [...secRowsModern, ...secRowsReachClp];
  const subCelexes = [...new Set(secRows.map(r => r.sub))];
  console.error(`  Found ${subCelexes.length} unique secondary EU acts (modern: ${secRowsModern.length}, REACH/CLP: ${secRowsReachClp.length}); fetching PL + EN titles...`);
  const [secPlMap, secEnMap] = await Promise.all([
    fetchCelexTitles(subCelexes, LANG_PL),
    fetchCelexTitles(subCelexes, LANG_EN),
  ]);

  const procByAct = new Map();
  const procByActNum = new Map();
  for (const rec of euMap.values()) {
    if (!rec.act) continue;
    procByAct.set(rec.act, rec.id);
    const num = celexToActNum(rec.act);
    if (num) procByActNum.set(num, rec.id);
  }

  const secondaryMap = new Map();
  for (const r of secRows) {
    const tPl = secPlMap.get(r.sub) || secEnMap.get(r.sub) || r.sub;
    const tEn = secEnMap.get(r.sub) || '';
    const head = `${tPl.slice(0, 65)} | ${tEn.slice(0, 65)}`;
    const isDel = /^(rozporządzenie|dyrektywa|decyzja)\s+delegowan|\|\s*(commission\s+)?delegated\b/i.test(head);
    const isImpl = /^(rozporządzenie|dyrektywa|decyzja)\s+wykonawcz|\|\s*(commission|council)\s+implementing\b/i.test(head);
    const isReachClpComReg = (r.base === '32006R1907' || r.base === '32008R1272') && (/^rozporządzenie\s+komisji\b/i.test(tPl) || /^commission\s+regulation\b/i.test(tEn));
    if (!isDel && !isImpl && !isReachClpComReg) continue; // keep delegated, implementing & REACH/CLP Commission annex regulations
    const k = isDel ? 'del' : 'impl';
    const authCode = (r.author || '').split('/').pop();
    const isCouncilAuth = authCode === 'CONSIL' || /^council\s+implementing\b/i.test(tEn);
    if (!secondaryMap.has(r.sub)) {
      secondaryMap.set(r.sub, {
        id: r.sub,
        c: r.sub,
        k,
        ...(isCouncilAuth ? { auth: 'CONSIL' } : {}),
        d: (r.date || '').slice(0, 10),
        t: tPl,
        te: tEn,
        base: r.base,
        proc: procByAct.get(r.base) || '',
        st: 'PUBLISHED',
        ph: 'PUBLICATION',
      });
    } else if (isCouncilAuth) {
      secondaryMap.get(r.sub).auth = 'CONSIL';
    }
    const pid = procByAct.get(r.base);
    if (pid && euMap.has(pid)) {
      const parent = euMap.get(pid);
      if (!parent.sec.some(s => s.c === r.sub)) {
        parent.sec.push({ id: r.sub, c: r.sub, k, d: (r.date || '').slice(0, 10), t: tPl, te: tEn, st: 'PUBLISHED', ph: 'PUBLICATION' });
      }
    }
  }

  // Enrich with live RegDel Delegated Acts (Art. 290 TFUE: PLANNED, ADOPTED/SCRUTINY, OBJECTED, PUBLISHED)
  const brusselsFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit' });
  const isoMs = v => {
    if (v == null || v === '') return '';
    if (typeof v === 'number') {
      const dt = new Date(v);
      return Number.isNaN(dt.getTime()) ? '' : brusselsFmt.format(dt);
    }
    const s = String(v).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    // RegDel string dates (e.g. adoptionDate) use European DD/MM/YYYY format!
    const euDm = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (euDm) return `${euDm[3]}-${euDm[2]}-${euDm[1]}`;
    const dt = new Date(s);
    return Number.isNaN(dt.getTime()) ? '' : brusselsFmt.format(dt);
  };
  const cleanInst = raw => {
    const s = String(raw || '').replace(/^INSTITUTION_/, '').trim();
    if (s === 'COMMISSION') return 'Komisja Europejska';
    if (s === 'PARLIAMENT') return 'Parlament Europejski';
    if (s === 'COUNCIL') return 'Rada UE';
    return s;
  };
  const regIds = [];
  for (let id = 2950; id <= 3300; id++) regIds.push(id);
  const regItems = [];
  await mapPool(regIds, 10, async rid => {
    const det = await fetchJSON(`https://webgate.ec.europa.eu/regdel/web/delegatedActs/${rid}`, 'application/json', 1, 10000);
    if (!det || !det.id) return;
    const evRaw = await fetchJSON(`https://webgate.ec.europa.eu/regdel/web/delegatedActs/${rid}/events`, 'application/json', 1, 10000);
    const ev = Array.isArray(evRaw)
      ? evRaw
          .map(e => [
            isoMs(e.eventDate ?? e.date),
            e.eventType || e.type || '',
            clean(e.description || ''),
            cleanInst(e.eventInstitution || e.institution || ''),
          ])
          .filter(e => e[0] && e[1])
          .sort((a, b) => a[0].localeCompare(b[0]))
      : [];
    regItems.push({ det, ev });
  });
  for (const { det, ev } of regItems) {
    const celex = clean(det.celexNumber || det.celex || '');
    const ba = det.basicAct || {};
    const bCode = clean(ba.code || '');
    const bCelex = clean(ba.celexNumber || '');
    const bActNumM = bCode.match(/(\d{4})\/(\d+)/);
    const bActNum = bActNumM ? `${bActNumM[1]}/${bActNumM[2]}` : '';
    const procFromBa = clean(ba.procedureCode || '');
    const proc = (procFromBa && euMap.has(procFromBa) ? procFromBa : '')
      || (bCelex && procByAct.get(bCelex))
      || (bActNum && procByActNum.get(bActNum))
      || '';
    const rawDl = clean(ba.deadlineRaw || '');
    const sc = rawDl ? (/mies/i.test(rawDl) ? rawDl : `${rawDl} mies.`) : '2 mies.';
    const status = clean(det.delegatedActStatus || det.status || '');
    const phase = clean(det.delegatedActPhase || det.phase || '');
    const pastEvDates = ev.map(e => e[0]).filter(dt => dt && dt <= TODAY);
    const pubEvDate = (ev.find(([, tp]) => tp === 'DA_PUBLICATION' || tp === 'DA_URGENT_PUB') || [])[0] || '';
    const adpEvDate = (ev.find(([, tp]) => tp === 'DA_ADOPTION' || tp === 'DA_URGENT_ADOPTION') || [])[0] || '';
    const updDate = isoMs(det.updateDate);
    const rawAdoptDate = isoMs(det.adoptionDate);
    const planD = rawAdoptDate && rawAdoptDate > TODAY ? rawAdoptDate : '';
    // Primary sort/display date must NEVER be a future planned date!
    let dt = pubEvDate
      || adpEvDate
      || (pastEvDates.length ? pastEvDates[pastEvDates.length - 1] : '')
      || (rawAdoptDate && rawAdoptDate <= TODAY ? rawAdoptDate : '')
      || (updDate && updDate <= TODAY ? updDate : '');
    if (dt && dt > TODAY) dt = pastEvDates.length ? pastEvDates[pastEvDates.length - 1] : '';
    const meta = {
      regId: det.id,
      ph: phase,
      st: status || (celex ? 'PUBLISHED' : (phase === 'SCRUTINY' ? 'ADOPTED' : 'PLANNED')),
      cc: clean(det.cCode || det.reference || ''),
      eg: clean(det.expertGroup?.code || (det.expertGroups && det.expertGroups[0]?.code) || ''),
      sc,
      dg: clean(det.author?.shortName || ba.policyArea?.shortName || det.dg || ''),
      sum: clean(det.summary || ''),
      bCode,
      bTitle: truncWord(ba.completeTitle || ba.shortTitle || det.basicActTitle || '', 220),
      ...(planD ? { planD } : {}),
      ev,
    };
    if (celex && secondaryMap.has(celex)) {
      const ex = secondaryMap.get(celex);
      Object.assign(ex, meta);
      if (!ex.proc && proc) ex.proc = proc;
      if (!ex.base && bCelex) ex.base = bCelex;
    } else {
      const key = celex || `regdel-${det.id}`;
      const title = clean(det.completeTitle || det.shortTitle || det.title || det.cCode || `Delegated Act #${det.id}`);
      const obj = {
        id: key,
        c: celex || meta.cc || `RegDel #${det.id}`,
        k: 'del',
        d: dt,
        t: title,
        te: title,
        base: bCelex || bCode,
        proc,
        ...meta,
      };
      secondaryMap.set(key, obj);
      if (proc && euMap.has(proc)) {
        const parent = euMap.get(proc);
        if (!parent.sec.some(s => s.id === key || (celex && s.c === celex))) {
          parent.sec.push({ id: key, c: obj.c, k: 'del', d: dt, t: title, te: title, st: obj.st, ph: obj.ph, regId: det.id });
        }
      }
    }
  }
  for (const rec of euMap.values()) {
    rec.sec.sort((a, b) => (b.d || '').localeCompare(a.d || ''));
  }
  const secondaryActs = await enrichHarmonisedStandards([...secondaryMap.values()], euMap);
  console.error(`  Linked ${secondaryActs.length} EU delegated/implementing acts (RegDel live: ${regItems.length}) across ${[...euMap.values()].filter(e => e.sec.length).length} EU procedures`);

  /* 3. Deterministic Have Your Say COM(YYYY)NNN -> Initiative mapping (FULL summaries!) */
  console.error('3/9 Matching EU COM proposals deterministically to Have Your Say initiatives...');
  const hysByCom = await buildHysComMap();
  let hysMatched = 0;
  for (const rec of euMap.values()) {
    if (hysByCom[rec.com]) {
      rec.hys = hysByCom[rec.com];
      hysMatched++;
    }
  }
  console.error(`  EU procedures with deterministic Have Your Say match: ${hysMatched} / ${euMap.size}`);

  /* 4. Directive Transposition Deadlines, Polish NIM counts & CJEU actions vs Poland */
  console.error('4/9 Fetching EU directive deadlines, Polish NIM counts & CJEU infringements...');
  const dirRows = await sparql(P + `SELECT ?c ?dl (COUNT(DISTINCT ?m) AS ?nim) WHERE {
    ?w cdm:resource_legal_id_celex ?c . FILTER(STRSTARTS(?c, "3202"))
    ?w cdm:directive_date_transposition ?dl .
    FILTER(?dl >= "2020-01-01"^^xsd:date && ?dl <= "2030-12-31"^^xsd:date)
    OPTIONAL {
      ?m cdm:measure_national_implementing_implements_resource_legal ?w .
      ?m cdm:measure_national_implementing_implemented_by_country <http://publications.europa.eu/resource/authority/country/POL> .
    }
  } GROUP BY ?c ?dl ORDER BY ?dl`);

  const dirByCelex = new Map();
  for (const r of dirRows) {
    if (!dirByCelex.has(r.c)) dirByCelex.set(r.c, { c: r.c, dls: [], nim: parseInt(r.nim || '0', 10) });
    const entry = dirByCelex.get(r.c);
    if (!entry.dls.includes(r.dl)) entry.dls.push(r.dl);
    entry.nim = Math.max(entry.nim, parseInt(r.nim || '0', 10));
  }

  await fetchEifAndApplicability(euMap);

  const infRaw = await sparql(P + `SELECT DISTINCT ?celex ?dir ?date ?title WHERE {
    ?w cdm:communication_case_new_requests_establishment_of_failure_of_obligation_resource_legal ?d .
    ?w cdm:resource_legal_id_celex ?celex . ?d cdm:resource_legal_id_celex ?dir .
    OPTIONAL { ?w cdm:work_date_document ?date }
    ?e cdm:expression_belongs_to_work ?w ; cdm:expression_uses_language <${LANG_PL}> ; cdm:expression_title ?title .
    FILTER(CONTAINS(LCASE(?title),"polsk") && ?date >= "2022-01-01"^^xsd:date)
  } ORDER BY DESC(?date) LIMIT 120`);
  const infMap = new Map();
  for (const r of infRaw) {
    if (!infMap.has(r.celex)) {
      const m = (r.title || '').match(/Sprawa\s+(C-\d+\/\d+)/i);
      infMap.set(r.celex, {
        celex: r.celex,
        caseNo: m ? m[1] : r.celex,
        date: r.date || '',
        title: clean(r.title),
        acts: [],
        url: `https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:${r.celex}`,
      });
    }
    if (r.dir && /^3\d{4}[LRD]/.test(r.dir) && !infMap.get(r.celex).acts.includes(r.dir)) {
      infMap.get(r.celex).acts.push(r.dir);
    }
  }
  const infringements = [...infMap.values()].filter(x => x.acts.length > 0);

  const overdueRaw = await sparql(P + `SELECT DISTINCT ?c (MIN(?dl) AS ?deadline) WHERE {
    ?d cdm:resource_legal_id_celex ?c . ?d cdm:directive_date_transposition ?dl .
    FILTER(STRSTARTS(?c,"3") && ?dl >= "2023-01-01"^^xsd:date && ?dl <= "${TODAY}"^^xsd:date)
    FILTER NOT EXISTS {
      ?m cdm:measure_national_implementing_implements_resource_legal ?d .
      ?m cdm:measure_national_implementing_implemented_by_country <http://publications.europa.eu/resource/authority/country/POL>
    }
  } GROUP BY ?c ORDER BY ?deadline`);
  const totalDlRaw = await sparql(P + `SELECT (COUNT(DISTINCT ?c) AS ?n) WHERE {
    ?d cdm:resource_legal_id_celex ?c . ?d cdm:directive_date_transposition ?dl .
    FILTER(STRSTARTS(?c,"3") && ?dl >= "2023-01-01"^^xsd:date && ?dl <= "${TODAY}"^^xsd:date)
  }`);
  const upcomingRaw = await sparql(P + `SELECT DISTINCT ?c (MIN(?dl) AS ?deadline) WHERE {
    ?d cdm:resource_legal_id_celex ?c . ?d cdm:directive_date_transposition ?dl .
    FILTER(STRSTARTS(?c,"3") && ?dl > "${TODAY}"^^xsd:date && ?dl <= "2028-12-31"^^xsd:date)
  } GROUP BY ?c ORDER BY ?deadline LIMIT 120`);

  const needTitles = [...new Set([...overdueRaw.map(x => x.c), ...upcomingRaw.map(x => x.c), ...infringements.flatMap(i => i.acts)])];
  const titlesPlMap = await fetchCelexTitles(needTitles, LANG_PL);

  for (const rec of euMap.values()) {
    if (!rec.act) continue;
    const di = dirByCelex.get(rec.act);
    if (di) { rec.dl = di.dls; rec.nim = di.nim; }
    infringements.forEach((inf, idx) => {
      if (inf.acts.includes(rec.act)) rec.cj.push(idx);
    });
  }

  /* 5. ALL Polish Wykaz prac legislacyjnych RM entries (FULL clean goals — zero ellipsis chopping!) */
  console.error('5/9 Fetching ALL Polish Wykaz prac legislacyjnych RM (WPLiP CSV)...');
  let wplipText = null;
  const wplipPage = await fetchText('https://www.gov.pl/web/premier/wplip-rm', 'text/html');
  const csvMatch = wplipPage?.match(/href="(\/register-file\/Rejestr_[^"]+\.csv)"/);
  if (csvMatch) wplipText = await fetchText('https://www.gov.pl' + csvMatch[1], 'text/csv', 2, 60000);
  if (!wplipText && fs.existsSync('/tmp/wplip.csv')) wplipText = fs.readFileSync('/tmp/wplip.csv', 'utf8');
  const wplipRows = wplipText ? parseSemicolonCSV(wplipText) : [];
  console.error('  WPLiP total rows:', wplipRows.length);

  const wplipByActNum = new Map();
  const wplipByNormTitle = new Map();
  let wplip = wplipRows.map(r => {
    const num = clean(r['Numer projektu']);
    const title = clean(r['Tytuł'])
      .replace(/\s*\(?\s*poprzedni\s+tytu[łl]\s*:[\s\S]*$/i, '')
      .replace(/\s*[-–—]\s*poprzedni\s+tytu[łl][\s\S]*$/i, '')
      .trim();
    const goal = clean(r['Cele projektu oraz informacja o przyczynach i potrzebie rozwiązań planowanych w projekcie']);
    const essence = clean(r['Istota rozwiązań planowanych w projekcie, w tym proponowane środki realizacji']);
    const blob = `${title} ${goal} ${essence}`;
    const cited = [...new Set([...blob.matchAll(/(?<![\d/])(202\d\/\d{1,4})(?!\d)/g)].map(m => m[1]))];
    const linkedEu = [];
    for (const cnum of cited) {
      if (!wplipByActNum.has(cnum)) wplipByActNum.set(cnum, []);
      if (clean(r['Status realizacji']) !== 'Wycofany') {
        wplipByActNum.get(cnum).push({ num, organ: clean(r['Organ odpowiedzialny']), planned: clean(r['Planowane przyjęcie przez RM']), url: clean(r['Podgląd']) });
      }
      const pid = procByActNum.get(cnum);
      if (pid && clean(r['Status realizacji']) !== 'Wycofany') {
        if (!linkedEu.includes(pid)) linkedEu.push(pid);
        const er = euMap.get(pid);
        if (er && !er.wp.includes(num)) er.wp.push(num);
      }
    }
    const capSent = (txt, max) => {
      if (txt.length <= max) return txt;
      const cut = txt.slice(0, max);
      const idx = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
      return idx > 140 ? cut.slice(0, idx + 1).trim() : cut.replace(/\s+\S*$/, '').trim() + '.';
    };
    const obj = {
      n: num,
      t: title,
      typ: clean(r['Typ dokumentu']).split('–')[0].trim(),
      org: clean(r['Organ odpowiedzialny']),
      pl: truncWord(r['Planowane przyjęcie przez RM'], 180),
      st: clean(r['Status realizacji']).slice(0, 40),
      d: safeIso(clean(r['Data publikacji'])),
      g: capSent(goal, 760),
      es: capSent(essence, 620),
      u: clean(r['Podgląd']),
      eu: linkedEu,
      sj: '',
    };
    return obj;
  });
  const wplipLiveCount = wplip.length;
  let wplipFallbackUsed = false;
  if (wplip.length < 100) {
    const prevWplip = prevFullDataset?.wplip || [];
    if (prevWplip.length >= 100) {
      wplipFallbackUsed = true;
      console.error(`  WARN: gov.pl WPLiP CSV returned ${wplip.length} rows — preserving previous ${prevWplip.length} WPLiP records.`);
      wplip = prevWplip.map(w => ({ ...w, sj: '' }));
      for (const w of wplip) {
        if (w.st === 'Wycofany') continue;
        const blob = `${w.t || ''} ${w.g || ''} ${w.es || ''}`;
        const cited = [...new Set([...blob.matchAll(/(?<![\d/])(202\d\/\d{1,4})(?!\d)/g)].map(m => m[1]))];
        for (const cnum of cited) {
          if (!wplipByActNum.has(cnum)) wplipByActNum.set(cnum, []);
          wplipByActNum.get(cnum).push({ num: w.n, organ: w.org || '', planned: w.pl || '', url: w.u || '' });
          const pid = procByActNum.get(cnum);
          if (pid) {
            if (!w.eu.includes(pid)) w.eu.push(pid);
            const er = euMap.get(pid);
            if (er && !er.wp.includes(w.n)) er.wp.push(w.n);
          }
        }
      }
    }
  }

  /* 6. ALL Sejm X kadencja processes + ELI links + Pre-Hydration for 2026 & UE bills (fixes stuck "Pobieranie..."!) */
  console.error('6/9 Fetching ALL Sejm X kadencja processes, ELI links & pre-hydrating 2026/UE bills...');
  const allSejm = (await fetchJSON('https://api.sejm.gov.pl/sejm/term10/processes?limit=5000')) || [];
  const sejmLiveCount = allSejm.length;
  const sejmFallbackUsed = sejmLiveCount < 100;
  const ueDur = [], plDur = [];
  const sejm = sejmFallbackUsed && (prevFullDataset?.sejm?.length >= 100)
    ? prevFullDataset.sejm.map(s => ({ ...s, wp: '' }))
    : allSejm.map(p => {
    const startIso = safeIso(p.processStartDate);
    const closeIso = safeIso(p.closureDate);
    if (p.documentType === 'projekt ustawy' && p.passed && startIso && closeIso) {
      const days = diffDays(startIso, closeIso);
      if (days >= 0 && days <= 1000) (p.UE === 'ENFORCEMENT' ? ueDur : plDur).push(days);
    }
    const title = clean(p.title);
    const finalTitle = clean(p.titleFinal || '');
    const rawEli = clean(p.ELI || '');
    const eliM = rawEli.match(/^(DU|MP)\/(\d{4})\/(\d+)/i);
    const cleanEli = eliM ? `${eliM[1].toUpperCase()}/${eliM[2]}/${eliM[3]}` : '';
    const isBillDoc = (p.documentType || '').toLowerCase() === 'projekt ustawy' && !cleanEli.startsWith('MP/');
    let displayTitle = title;
    if (p.passed && cleanEli && finalTitle) {
      if (isBillDoc) displayTitle = /^ustawa\b/i.test(finalTitle) ? finalTitle : `Ustawa ${finalTitle}`;
      else displayTitle = /^uchwała\b/i.test(finalTitle) ? finalTitle : `Uchwała Sejmu ${finalTitle}`;
    }
    return {
      n: String(p.number),
      t: displayTitle,
      to: title,
      typ: p.documentType || '',
      ini: detectSejmInitiator(title, p.documentType),
      ue: p.UE === 'ENFORCEMENT' ? 1 : 0,
      d: startIso,
      cd: closeIso,
      p: p.passed ? 1 : 0,
      eli: cleanEli,
      du: p.displayAddress || '',
      prom: '',
      eif: '',
      eu: [],
      wp: '',
      // Compact pre-hydrated snapshot so recent/UE bills render in 0ms even without live API call!
      sn: null,
    };
  });

  // ELI details for ALL enacted Sejm bills (fills promulgation, entryIntoForce & dated official titles; guards against Sejm API ELI year typos like Druk 2245!)
  const allWithEli = sejm.filter(s => s.eli);
  let eliEuLinks = 0;
  console.error(`  Fetching ELI promulgation & entry-into-force dates for ${allWithEli.length} enacted Sejm laws...`);
  await mapPool(allWithEli, 10, async s => {
    let eli = await fetchJSON(`https://api.sejm.gov.pl/eli/acts/${s.eli}`, 'application/json', 2, 15000);
    if (!eli) return;
    let prom = safeIso(eli.promulgation);
    // Chronological guard: if Sejm API clerk entered a wrong year in ELI (e.g. DU/2025/475 for a 2026 bill), try matching closure/start year!
    if (prom && s.d && prom < s.d) {
      const m = s.eli.match(/^(DU|MP)\/(\d{4})\/(\d+)$/);
      const fixYr = (s.cd || s.d || '').slice(0, 4);
      if (m && fixYr && fixYr !== m[2]) {
        const altEliCode = `${m[1]}/${fixYr}/${m[3]}`;
        const alt = await fetchJSON(`https://api.sejm.gov.pl/eli/acts/${altEliCode}`, 'application/json', 2, 15000);
        if (alt && safeIso(alt.promulgation) >= s.d) {
          eli = alt;
          prom = safeIso(alt.promulgation);
          s.eli = altEliCode;
          s.du = `${m[1] === 'MP' ? 'M.P.' : 'Dz.U.'} ${fixYr} poz. ${m[3]}`;
        } else {
          return; // do not overwrite title/prom with unrelated earlier act
        }
      } else {
        return;
      }
    }
    if (eli.title) s.t = clean(eli.title);
    s.prom = prom;
    s.eif = safeIso(eli.entryIntoForce);
    s.eliEu = s.eliEu || [];
    for (const dir of eli.directives || []) {
      const celex = dir.address || '';
      const pid = procByAct.get(celex) || procByActNum.get(celexToActNum(celex) || '');
      if (pid) {
        if (!s.eu.includes(pid)) s.eu.push(pid);
        if (!s.eliEu.includes(pid)) s.eliEu.push(pid);
        const er = euMap.get(pid);
        if (er && !er.sj.includes(s.n)) { er.sj.push(s.n); eliEuLinks++; }
      }
    }
  });

  // Pre-hydrate compact snapshot for ALL Sejm bills (projekt ustawy), all 2026 processes, all UE=ENFORCEMENT & Senate-consent appointments
  const preHydrate = sejm.filter(s =>
    (s.typ || '').toLowerCase() === 'projekt ustawy' ||
    s.ue ||
    s.d >= '2026-01-01' ||
    s.cd >= '2026-01-01' ||
    /Rzecznik|Prezes.*NIK|Prezes.*UODO|Prezes.*IPN|Rady Polityki|KRRiT|Krajowej Rady|wybór|powołanie/i.test(s.t || '')
  );
  console.error(`  Pre-hydrating ${preHydrate.length} Sejm processes (100% projektów ustaw + 2026/UE + exact stageType veto/TK/d3)...`);
  let sejmPreservedSn = 0;
  await mapPool(preHydrate, 5, async s => {
    const det = await fetchJSON(`https://api.sejm.gov.pl/sejm/term10/processes/${s.n}`, 'application/json', 3, 25000);
    if (!det) {
      const prev = prevSejmMap.get(String(s.n));
      if (prev?.sn) {
        s.sn = { ...prev.sn };
        if (!s.eli && prev.eli) s.eli = prev.eli;
        if (!s.du && prev.du) s.du = prev.du;
        if (!s.prom && prev.prom) s.prom = prev.prom;
        sejmPreservedSn++;
      }
      return;
    }
    if (det.passed && det.ELI && det.titleFinal && /^Rządowy|^Poselski|^Senacki|^Obywatelski|^Komisyjny|^Prezydencki/i.test(s.t)) {
      s.t = /^ustawa\b/i.test(clean(det.titleFinal)) ? clean(det.titleFinal) : `Ustawa ${clean(det.titleFinal)}`;
    }
    const flat = [];
    const cmts = new Set();
    let lastVote = null, textAfter3 = '', senPrint = '', d3 = '', consult = '', urgent = det.urgencyStatus === 'URGENT' ? 1 : 0;
    let toPrez = '', prezSig = '', vetoDate = '', vetoPr = '', vetoRepPr = '', vetoRes = '', vetoResD = '';
    let tkPre = '', tkPost = '', hasSenPos = false, senDate = '', senPos = '', senBackDate = '', senDone = false;
    let inVeto = false;

    let repPr = '', repD = '', senRepPr = '', senRepD = '', senDec = '', inSenCmt = false;
    const walk = (arr, parentDate) => {
      for (const st of arr || []) {
        const dt = safeIso(st.date || parentDate);
        const stype = st.stageType || '';
        const sname = st.stageName || '';
        const dec = st.decision || '';
        const pos = st.position || '';
        if (st.committeeCode && st.committeeCode !== 'Sejm') cmts.add(st.committeeCode);
        if (st.textAfter3) textAfter3 = st.textAfter3;
        if (st.voting) lastVote = st.voting;
        if (dt) flat.push([dt, sname, dec, pos, stype]);
        if (stype === 'PublicConsultations' || /konsultacje społeczne/i.test(sname)) { if (!consult && dt) consult = dt; }
        if (/pilny/i.test(sname) || /pilny/i.test(dec)) urgent = 1;
        if ((stype === 'Reading3' || /III czytanie/i.test(sname)) && /uchwalono/i.test(dec || '')) { d3 = dt || d3; }
        if (stype === 'SenatePosition' || /Stanowisko Senatu/i.test(sname)) {
          hasSenPos = true;
          if (dt) senDate = dt;
          if (pos) senPos = pos;
          if (st.printNumber) senPrint = String(st.printNumber);
        }
        if (/przekazano Senatowi/i.test(sname) && dt && !senDate) senDate = dt;
        if (/komisjach nad stanowiskiem Senatu|stanowiska Senatu|uchwałą Senatu|poprawk.*Senat/i.test(sname)) { inSenCmt = true; if (dt) senBackDate = dt; }
        if (stype === 'SenatePositionConsideration' || /Rozpatrywanie na forum Sejmu stanowiska Senatu/i.test(sname)) {
          if (dt) senBackDate = dt;
          if (dec) senDec = dec;
          if (/przyjęto|odrzucono|uchwalono/i.test(dec || '')) senDone = true;
        }
        if (stype === 'ToPresident' || /przekazano Prezydentowi/i.test(sname)) { inSenCmt = false; if (dt) toPrez = dt; senDone = true; }
        if (stype === 'PresidentSignature' || /Prezydent podpisał/i.test(sname)) { inSenCmt = false; if (dt) prezSig = dt; senDone = true; }
        if (stype === 'Veto' || /weto|odmówił podpisania|ponownego rozpatrzenia/i.test(sname)) {
          inVeto = true;
          inSenCmt = false;
          if (dt) vetoDate = dt;
          if (st.printNumber) vetoPr = String(st.printNumber);
          senDone = true;
        }
        if (stype === 'PresidentToTribunal' || /Trybunału Konstytucyjnego/i.test(sname)) {
          senDone = true;
          if (prezSig || s.eli) { if (dt) tkPost = dt; } else { if (dt) tkPre = dt; }
        }
        if ((stype === 'CommitteeReport' || /Sprawozdanie komisji/i.test(sname)) && st.printNumber) {
          if (inVeto) {
            vetoRepPr = String(st.printNumber);
            if (!vetoRes || vetoRes === 'pending') vetoRes = 'committee_ready';
          } else if (hasSenPos || inSenCmt || senBackDate) {
            senRepPr = String(st.printNumber);
            if (dt) senRepD = dt;
          } else {
            repPr = String(st.printNumber);
            if (dt) repD = dt;
          }
        }
        if (inVeto) {
          if ((stype === 'Voting' || /Głosowanie/i.test(sname) || /ponowne/i.test(sname)) && dec) {
            if (/nie uchwalono|odrzucono/i.test(dec)) { vetoRes = 'rejected'; vetoResD = dt; }
            else if (/uchwalono|przyjęto/i.test(dec)) { vetoRes = 'overridden'; vetoResD = dt; }
          }
        }
        if (st.children && st.children.length) walk(st.children, dt);
      }
    };
    walk(det.stages || [], '');
    if (vetoDate && !vetoRes) vetoRes = 'pending';
    if (hasSenPos && /nie wniósł poprawek/i.test(senPos)) senDone = true;
    if (hasSenPos && /wniósł poprawk|odrzucił/i.test(senPos) && !senBackDate) senBackDate = senDate;
    const isRes = (s.typ || '').toLowerCase().includes('uchwał') || (s.typ || '').toLowerCase().includes('informacj');
    const stInSen = !!(d3 && !hasSenPos && !senDone && !s.eli && !isRes);
    const gap = !!((s.p || s.eli) && !d3 && (s.typ || '').toLowerCase() === 'projekt ustawy');

    s.sn = {
      desc: clean(det.description || ''),
      rcl: det.rclNum || '',
      rclU: det.rclLink || '',
      t3: textAfter3,
      repPr,
      repD,
      senRepPr,
      senRepD,
      senDec,
      senPr: senPrint,
      cmts: [...cmts].slice(0, 3),
      ld: flat.length ? flat[flat.length - 1][0] : (s.cd || s.d),
      ls: flat.length ? flat[flat.length - 1][1] : '',
      dec: flat.length ? (flat[flat.length - 1][2] || flat[flat.length - 1][3] || '') : '',
      d3,
      consult,
      urgent,
      sen: senDate,
      senPos,
      inSen: stInSen ? 1 : 0,
      senBack: senBackDate,
      senDone: senDone ? 1 : 0,
      toPrez,
      prez: prezSig,
      veto: vetoDate,
      vetoPr,
      vetoRepPr,
      vetoRes,
      vetoResD,
      tk: tkPre,
      tkPost,
      gap: gap ? 1 : 0,
      v: lastVote ? {
        y: lastVote.yes ?? 0, n: lastVote.no ?? 0, a: lastVote.abstain ?? 0, np: lastVote.notParticipating ?? 0,
        sit: lastVote.sitting || 0, num: lastVote.votingNumber || 0, d: (lastVote.date || '').slice(0, 10),
        pdf: (lastVote.links || []).find(l => l.rel === 'pdf' || /pdf$/i.test(l.href || ''))?.href || (lastVote.sitting && lastVote.votingNumber ? `https://api.sejm.gov.pl/sejm/term10/votings/${lastVote.sitting}/${lastVote.votingNumber}/pdf` : ''),
      } : null,
    };

    // Cross-link pending UE bills via description citations
    if (s.ue && !s.eli) {
      const blob = `${det.title || ''} ${det.description || ''}`;
      const cited = [...new Set([...blob.matchAll(/(?<![\d/])(202\d\/\d{1,4})(?!\d)/g)].map(m => m[1]))];
      for (const cnum of cited) {
        const pid = procByActNum.get(cnum);
        if (pid) {
          if (!s.eu.includes(pid)) s.eu.push(pid);
          const er = euMap.get(pid);
          if (er && !er.sj.includes(s.n)) { er.sj.push(s.n); eliEuLinks++; }
        }
      }
    }
  });
  if (sejmPreservedSn > 0) {
    console.error(`  Sejm pre-hydration safeguard: preserved previous .sn snapshot for ${sejmPreservedSn} timed-out/aborted processes.`);
  }

  // Smart chronological + RM-adoption-date + title/content-token 1-to-1 WPLiP <-> Sejm matcher (strips POPRZEDNI TYTUŁ!)
  const MONTHS_PL = { stycznia:'01', lutego:'02', marca:'03', kwietnia:'04', maja:'05', czerwca:'06', lipca:'07', sierpnia:'08', wrzesnia:'09', pazdziernika:'10', listopada:'11', grudnia:'12' };
  const parseRmDate = pl => {
    const s = clean(pl).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
    const m = s.match(/(\d{1,2})\s+(stycznia|lutego|marca|kwietnia|maja|czerwca|lipca|sierpnia|wrzesnia|pazdziernika|listopada|grudnia)\s+(202\d)/);
    if (m) return `${m[3]}-${MONTHS_PL[m[2]]}-${m[1].padStart(2, '0')}`;
    const m2 = s.match(/(\d{2})\.(\d{2})\.(202\d)/);
    if (m2) return `${m2[3]}-${m2[2]}-${m2[1]}`;
    return '';
  };
  const stripPrevTitle = t => String(t || '').replace(/\s*\(?\s*poprzedni\s+tytu[łl]\s*:[\s\S]*$/i, '').replace(/\s*[-–—]\s*poprzedni\s+tytu[łl][\s\S]*$/i, '').trim();
  const STOP_TOK = new Set(['ustawy','ustawa','zmianie','projekt','rzadowy','niektorych','innych','ustaw','sprawie','dnia','oraz','przez','ktore','ktorych','dotyczy','celu','zakresie','zasad','zasady','przepisow','przepisy','systemu','polskiej','rzeczypospolitej','nowe','wprowadza','regulacje','zmiany']);
  const tokensOf = s => new Set(normKey(s).split(' ').filter(w => w.length >= 4 && !STOP_TOK.has(w)));
  const jaccard = (a, b) => {
    if (!a.size || !b.size) return 0;
    let inter = 0;
    for (const x of a) if (b.has(x)) inter++;
    return inter / (a.size + b.size - inter);
  };
  const wpMeta = wplip
    .filter(w => !/Wycofany/i.test(w.st || ''))
    .map(w => {
      const cleanT = stripPrevTitle(w.t);
      return {
        w,
        nk: normKey(cleanT),
        tt: tokensOf(cleanT),
        ct: tokensOf(`${cleanT} ${w.g} ${w.es}`),
        rmDate: parseRmDate(w.pl),
        done: /Zrealizowany/i.test(w.st || '') || /ZREALIZOWANY|przyjęła/i.test(w.pl || ''),
      };
    });
  const pairScores = [];
  for (const s of sejm) {
    if (s.ini !== 'r') continue;
    const snk = normKey(s.to || s.t);
    const stt = tokensOf(s.to || s.t);
    const sct = tokensOf(`${s.to || s.t} ${s.sn?.desc || ''}`);
    for (const m of wpMeta) {
      // HARD chronological guard: Wykaz RM entry cannot be published AFTER the bill already reached Sejm (allow 3-day gov.pl publishing lag only)
      if (m.w.d && s.d && diffDays(m.w.d, s.d) < -3) continue;
      // If RM adoption date is known, it must precede Sejm arrival by -5..+60 days!
      let rmBonus = 0;
      if (m.rmDate && s.d) {
        const dd = diffDays(m.rmDate, s.d);
        if (dd < -5 || dd > 60) continue;
        if (dd >= -2 && dd <= 14) rmBonus = 55;
        else rmBonus = 30;
      }
      const exactTitle = snk.length > 20 && snk === m.nk;
      const tJac = exactTitle ? 1 : jaccard(stt, m.tt);
      if (!exactTitle && tJac < 0.36) continue;
      const cJac = jaccard(sct, m.ct);
      let score = (exactTitle ? 55 : tJac * 45) + rmBonus + cJac * 40;
      if (m.done) score += 10;
      else if (s.d && diffDays(s.d, TODAY) > 90) score -= 22;
      if (s.eu.length && m.w.eu.some(id => s.eu.includes(id))) score += 30;
      if (score >= 58) pairScores.push({ s, w: m.w, score });
    }
  }
  pairScores.sort((a, b) => b.score - a.score);
  const usedSj = new Set(), usedWp = new Set();
  for (const { s, w } of pairScores) {
    if (usedSj.has(s.n) || usedWp.has(w.n)) continue;
    usedSj.add(s.n); usedWp.add(w.n);
    s.wp = w.n;
    w.sj = s.n;
  }

  // Authoritative EU<->Sejm joins (NIM / UC* / UE=ENFORCEMENT only, bills only) + MP/ appointments + direct RCL /projekt/{id} links
  await linkMpAppointments(sejm);
  const rclResFull = await resolveDirectRclLinks(wplip, sejm);
  await enforceAuthoritativeEuSejmJoins(euMap, wplip, sejm);
  console.error(`  Sejm X: ${sejm.length} | Pre-hydrated: ${sejm.filter(s => s.sn).length} | EU<->Sejm links: ${[...euMap.values()].filter(e => e.sj.length).length} | WPLiP<->Sejm: ${sejm.filter(s => s.wp).length}`);

  /* 7. ALL currently OPEN Have Your Say consultations + RODO-safe Polish org voices */
  console.error('7/9 Fetching ALL currently open Have Your Say consultations & Polish organizational voices...');
  const openConsultations = [];
  for (let page = 0; page < 2; page++) {
    const d = await fetchJSON('https://ec.europa.eu/info/law/better-regulation/brpapi/searchInitiatives?' + new URLSearchParams({ receivingFeedbackStatus: 'OPEN', page: String(page), size: '100', language: 'EN' }));
    const items = d?.initiativeResultDtoPage?.content || [];
    for (const x of items) {
      const open = (x.currentStatuses || []).find(s => s.receivingFeedbackStatus === 'OPEN');
      const end = isoSlashDate(open?.feedbackEndDate);
      if (!end || end < TODAY) continue;
      const trPl = (x.initiativeTranslations || []).find(t => t.language === 'PL' && t.field === 'SHORT_TITLE');
      openConsultations.push({
        id: Math.round(x.id),
        t: clean(trPl?.value || x.shortTitle),
        te: clean(x.shortTitle || ''),
        lang: trPl ? 'pl' : 'en',
        actType: x.foreseenActType || 'OTHER',
        end,
        topics: (x.topics || []).map(t => t.label),
        dg: '',
        fb: 0,
        plOrgs: [],
        u: `https://ec.europa.eu/info/law/better-regulation/have-your-say/initiatives/${Math.round(x.id)}_pl`,
      });
    }
    if (d?.initiativeResultDtoPage?.last) break;
  }
  const seenOpen = new Set();
  const openList = openConsultations.filter(x => !seenOpen.has(x.id) && seenOpen.add(x.id)).sort((a, b) => a.end.localeCompare(b.end));

  const plVoices = [];
  await mapPool(openList, 12, async o => {
    const det = await fetchJSON(`https://ec.europa.eu/info/law/better-regulation/brpapi/groupInitiatives/${o.id}`, 'application/json', 2, 20000);
    if (!det) return;
    o.dg = det.dg || '';
    const openPub = (det.publications || []).find(p => p.feedbackStatus === 'OPEN' && p.type !== 'OPC_LAUNCHED')
      || (det.publications || []).find(p => p.totalFeedback > 0 && p.type !== 'OPC_LAUNCHED');
    o.fb = (det.publications || []).reduce((acc, p) => acc + Number(p.totalFeedback || 0), 0);
    if (openPub && openPub.totalFeedback > 0 && openPub.totalFeedback <= 300) {
      const fbd = await fetchJSON(`https://ec.europa.eu/info/law/better-regulation/api/allFeedback?publicationId=${openPub.id}&size=100`, 'application/json', 1, 15000);
      const rows = (fbd?.content || []).filter(f => f.country === 'POL');
      for (const f of rows) {
        if (!f.organization || f.userType === 'EU_CITIZEN') continue;
        const who = clean(f.organization);
        if (!who) continue;
        if (!o.plOrgs.includes(who)) o.plOrgs.push(who);
        plVoices.push({
          d: isoSlashDate(f.dateFeedback),
          who,
          ut: f.userType || '',
          initId: o.id,
          initTitle: o.t,
          u: o.u,
          excerpt: truncWord(f.feedback || '', 260),
        });
      }
    }
  });
  const seenV = new Set();
  const plVoicesClean = plVoices
    .filter(v => { const k = `${v.d}|${v.who}|${v.initId}`; return !seenV.has(k) && seenV.add(k); })
    .sort((a, b) => (b.d || '').localeCompare(a.d || ''));

  const comitLiveFull = await collectComitology(procByActNum);
  const comitFallbackUsed = comitLiveFull.length === 0;
  const comitology = comitFallbackUsed ? (prevFullDataset?.comitology || []) : comitLiveFull;
  const { ministerial: minLive, guidance: guidLive } = await collectMinisterialAndGuidance();
  const ministerial = minLive.length ? minLive : (prevFullDataset?.ministerial || []);
  const guidance = guidLive.length ? guidLive : (prevFullDataset?.guidance || []);
  const hysLiveOkFull = openList.length > 0;
  const finalOpenList = hysLiveOkFull ? openList : (prevFullDataset?.openConsultations || []).filter(o => o.end >= TODAY);

  /* 9. Assemble final unified dataset */
  console.error('9/9 Assembling unified v5 real dataset...');
  const overdue = overdueRaw.map(x => {
    const actNum = celexToActNum(x.c);
    return {
      c: x.c,
      dl: x.deadline,
      t: titlesPlMap.get(x.c) || x.c,
      proc: procByAct.get(x.c) || '',
      wp: (actNum && wplipByActNum.get(actNum)) ? wplipByActNum.get(actNum).slice(0, 3) : [],
      cj: infringements.filter(i => i.acts.includes(x.c)).map(i => ({ caseNo: i.caseNo, date: i.date, url: i.url })),
    };
  });
  const upcoming = upcomingRaw.map(x => {
    const actNum = celexToActNum(x.c);
    return {
      c: x.c,
      dl: x.deadline,
      t: titlesPlMap.get(x.c) || x.c,
      proc: procByAct.get(x.c) || '',
      wp: (actNum && wplipByActNum.get(actNum)) ? wplipByActNum.get(actNum).slice(0, 3) : [],
    };
  });

  const calendar = [];
  for (const u of upcoming) {
    if (u.dl >= TODAY && !/wykonawcza Komisji|delegowana Komisji/i.test(u.t)) {
      calendar.push({ d: u.dl, k: 'transposition', t: `Termin wdrożenia dyrektywy ${u.c}: ${truncWord(u.t, 125)}`, proc: u.proc, u: `https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:${u.c}` });
    }
  }
  for (const o of finalOpenList) {
    if (o.end >= TODAY) {
      calendar.push({ d: o.end, k: 'consultation', t: `Koniec konsultacji KE: ${truncWord(o.t, 125)}`, u: o.u });
    }
  }
  for (const rec of euMap.values()) {
    const seenEuDates = new Set();
    for (const d of [...(rec.appDates || []), ...(rec.eif || [])]) {
      if (d >= TODAY && !seenEuDates.has(d)) {
        seenEuDates.add(d);
        calendar.push({ d, k: 'eu_apply', t: `Wejście w życie / stosowanie: ${truncWord(rec.t, 125)}`, proc: rec.id, u: `https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:${rec.act}` });
      }
    }
  }
  calendar.sort((a, b) => a.d.localeCompare(b.d));

  console.error('9/9 Running v6.1 enrichments (EP adopted texts, curated HYS, RegDel consultations, ELI RM regulations, active RCL stages)...');
  await enrichEuEpAdoptedTexts(euMap);
  await enrichOverrideHys(euMap);
  linkRegDelOpenConsultations(secondaryActs, finalOpenList);
  await linkWplipRegulationsToEli(wplip);
  const rclStageFull = await enrichRclActiveStages(wplip);

  const euList = [...euMap.values()].sort((a, b) => (b.ld || b.d).localeCompare(a.ld || a.d));
  const cellarLiveCount = Math.max(0, euList.length - cellarPreservedFromPrev);
  const cellarLiveOk = cellarLiveCount >= 1500 && cellarPreservedFromPrev <= 150;
  const rclAnyLiveFull = Boolean(rclResFull?.liveOk || rclStageFull?.liveOk);

  const dataset = {
    generated: new Date().toISOString(),
    today: TODAY,
    sourceHealth: {
      cellar: buildSourceHealthEntry(prevFullDataset, 'cellar', {
        liveOk: cellarLiveOk,
        liveCount: cellarLiveCount,
        fallbackUsed: !cellarLiveOk,
        note: `recoveredLive=${cellarRecoveredLive}, preservedFromPrev=${cellarPreservedFromPrev}, totalEu=${euList.length}`,
      }),
      regdel: buildSourceHealthEntry(prevFullDataset, 'regdel', {
        liveOk: regItems.length > 0,
        liveCount: regItems.length,
        fallbackUsed: regItems.length === 0,
        note: `secTotal=${secondaryActs.length}`,
      }),
      comitology: buildSourceHealthEntry(prevFullDataset, 'comitology', {
        liveOk: !comitFallbackUsed,
        liveCount: comitLiveFull.length,
        fallbackUsed: comitFallbackUsed,
      }),
      hys: buildSourceHealthEntry(prevFullDataset, 'hys', {
        liveOk: hysLiveOkFull,
        liveCount: openList.length,
        fallbackUsed: !hysLiveOkFull,
        note: `comMapped=${hysMatched}`,
      }),
      sejm: buildSourceHealthEntry(prevFullDataset, 'sejm', {
        liveOk: !sejmFallbackUsed,
        liveCount: sejmLiveCount,
        fallbackUsed: sejmFallbackUsed,
        note: sejmPreservedSn > 0 ? `preHydratePreserved=${sejmPreservedSn}` : 'all pre-hydrated live',
      }),
      wplip: buildSourceHealthEntry(prevFullDataset, 'wplip', {
        liveOk: !wplipFallbackUsed,
        liveCount: wplipLiveCount,
        fallbackUsed: wplipFallbackUsed,
        note: !wplipFallbackUsed ? (PL_GOV_PROXY_URL ? 'via PL_GOV_PROXY_URL' : 'direct') : 'gov.pl unreachable — preserved prev',
      }),
      rcl: buildSourceHealthEntry(prevFullDataset, 'rcl', {
        liveOk: rclAnyLiveFull,
        liveCount: (rclResFull?.liveCount || 0) + (rclStageFull?.liveCount || 0),
        fallbackUsed: !rclAnyLiveFull,
        note: rclAnyLiveFull ? (PL_GOV_PROXY_URL ? 'via PL_GOV_PROXY_URL' : 'direct') : 'RCL unreachable — cached IDs/stages preserved',
      }),
    },
    eu: euList,
    secondaryActs,
    wplip,
    sejm,
    openConsultations: finalOpenList,
    plVoices: plVoicesClean.slice(0, 60),
    overdue,
    upcoming,
    infringements: infringements.map(i => ({
      ...i,
      actTitles: i.acts.map(a => ({ celex: a, title: titlesPlMap.get(a) || a, proc: procByAct.get(a) || '' })),
    })),
    comitology,
    ministerial,
    guidance,
    calendar: calendar.slice(0, 200),
    stats: {
      euTotal: euList.length,
      euWithHys: hysMatched,
      secTotal: secondaryActs.length,
      wplipTotal: wplip.length,
      wplipOpen: wplip.filter(w => !w.st).length,
      sejmTotal: sejm.length,
      sejmUE: sejm.filter(s => s.ue).length,
      euSejmLinked: euList.filter(e => e.sj.length > 0).length,
      ministerialTotal: ministerial.length,
      guidanceTotal: guidance.length,
      deadlinesTotalSince2023: parseInt(totalDlRaw[0]?.n || '0', 10),
      sejmUeDur: medianStats(ueDur),
      sejmPlDur: medianStats(plDur),
      epCodDur: medianStats(epCodDur),
    },
  };

  applyCuratedOverridesAndProvenance(dataset);
  dataset.stats.euSejmLinked = dataset.eu.filter(e => (e.sj || []).length > 0).length;
  buildSnapshotAndChangelog(dataset);

  const outPath = path.join(DATA_DIR, 'dataset.json');
  fs.writeFileSync(outPath, JSON.stringify(dataset), 'utf8');
  console.error('DONE:', outPath, (fs.statSync(outPath).size / 1024).toFixed(1), 'KB',
    '| EU:', euList.length, '(HYS:', hysMatched, '| SecActs:', secondaryActs.length + ')',
    '| WPLiP:', wplip.length, '| Sejm:', sejm.length, '| Ministerial:', ministerial.length, '| Guidance:', guidance.length);
}

main().catch(e => { console.error(e); process.exit(1); });
