#!/usr/bin/env node
/**
 * Signa — Semantic External Link Validator (`scripts/verify-links.mjs`)
 *
 * Verifies external hyperlinks across both Radars (Przemysł & Cyber), Golden Set
 * (`data/curated-overrides.json`), `ministerial`, `guidance`, and `editorial-signals.json`:
 *  - Persistent cache: `data/verified-links-cache.json` (14-day TTL, `--force`, `--dry-run`)
 *  - Polite throttling: >= 1150 ms per request on `legislacja.rcl.gov.pl` & `sejm.gov.pl`,
 *    >= 450 ms on other hosts; browser User-Agent; 18s timeout
 *  - HTTP error (4xx/5xx) & soft-404 detection (empty pages / "Nie znaleziono")
 *  - Semantic title validation (`tokensOf` with Polish stem matching) using `<div class="rcl-title">`
 *    on RCL and `<h1>` / `<title>` on gov.pl & other domains
 *  - Cadence check on RCL (`Data utworzenia` < `2023-06-01` rejected for X-term records)
 *  - Auto-remediation: strips mismatched / cross-cadence / dead `rclU` from `data/dataset.json`
 *    and records negative blocks in `data/rcl-id-cache.json` & `data/verified-links-cache.json`
 *    (never strips on transient WAF 403/5xx/timeout blocks).
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DATA_DIR = path.join(ROOT, 'data');
const DATASET_PATH = path.join(DATA_DIR, 'dataset.json');
const OVERRIDES_PATH = path.join(DATA_DIR, 'curated-overrides.json');
const SIGNALS_PATH = path.join(DATA_DIR, 'editorial-signals.json');
const RCL_CACHE_PATH = path.join(DATA_DIR, 'rcl-id-cache.json');
const VERIFIED_CACHE_PATH = path.join(DATA_DIR, 'verified-links-cache.json');
const CONFIG_PATH = path.join(ROOT, 'site.config.json');
const APP_JS_PATH = path.join(ROOT, 'src', 'app.js');

const args = new Set(process.argv.slice(2));
const FORCE = args.has('--force');
const DRY_RUN = args.has('--dry-run');
const ONLY_RCL = args.has('--only-rcl');
const ALL_OPEN_RCL = args.has('--all-open-rcl');

const TTL_MS = 14 * 24 * 60 * 60 * 1000;
const BLOCKED_TTL_MS = 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 18000;
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const POLISH_STOP = new Set([
  'projekt', 'ustawy', 'ustawa', 'ustaw', 'zmianie', 'zmieniajaca', 'zmieniajacy',
  'niektorych', 'innych', 'oraz', 'sprawie', 'rozporzadzenia', 'rozporzadzenie',
  'rady', 'ministrow', 'ministra', 'dnia', 'roku', 'rzadowy', 'poselski', 'senacki',
  'obywatelski', 'komisyjny', 'prezydencki', 'celu', 'ktorych', 'ktore', 'ktory',
  'przez', 'przy', 'dla', 'nad', 'pod', 'przed', 'zakresie', 'zwiazku', 'dotyczacych',
  'dotyczace', 'szczegolowych', 'szczegolowe', 'zasad', 'sposobu', 'trybu', 'warunkow',
  'polskiej', 'rzeczypospolitej', 'parlamentu', 'europejskiego', 'unia', 'unii',
  'europejskiej', 'komisji', 'dyrektywy', 'dyrektywa', 'wykonania', 'wdrozenia',
  'stosowania', 'przepisow', 'przepisy', 'prawa', 'prawo', 'wprowadzajaca', 'uchylajaca',
  'uchylenia', 'tekstu', 'jednolitego', 'okreslonych', 'okreslenia', 'niektore', 'systemu',
  'krajowego', 'panstwowego', 'publicznego', 'organow', 'dzialalnosci', 'podmiotow',
  'informacji', 'danych', 'dostepu', 'ochrony', 'bezpieczenstwa', 'wspolnego', 'rynku',
  'dziennik', 'dzienniku', 'dziennika', 'monitor', 'polski', 'poz', 'nr', 'art',
]);

const SHORT_KEEP = new Set(['bdo', 'rop', 'ksc', 'cra', 'nis', 'nis2', 'ai', 'ue', 'vat', 'cit', 'pit', 'oze', 'cbam', 'espr', 'eudr', 'ppwr', 'dora', 'clp', 'cer', 'dsa', 'dma', 'fgaz']);

function foldPl(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/ą/g, 'a').replace(/ć/g, 'c').replace(/ę/g, 'e')
    .replace(/ł/g, 'l').replace(/ń/g, 'n').replace(/ó/g, 'o')
    .replace(/ś/g, 's').replace(/ź/g, 'z').replace(/ż/g, 'z');
}

function decodeHtml(s) {
  return String(s || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&ndash;|&#8211;/gi, '–')
    .replace(/&mdash;|&#8212;/gi, '—')
    .replace(/&bdquo;|&ldquo;|&rdquo;|&laquo;|&raquo;/gi, '"')
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) && code > 0 ? String.fromCharCode(code) : ' ';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
      const code = parseInt(h, 16);
      return Number.isFinite(code) && code > 0 ? String.fromCharCode(code) : ' ';
    });
}

function stripTags(html) {
  return decodeHtml(String(html || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function tokensOf(text) {
  const clean = foldPl(text)
    .replace(/f-gaz\w*/g, 'fgaz')
    .replace(/[^a-z0-9]+/g, ' ');
  const out = new Set();
  for (const w of clean.split(/\s+/)) {
    if (!w) continue;
    if (/^\d+$/.test(w)) {
      if (w.length === 4 && Number(w) >= 1990 && Number(w) <= 2035) continue; // ignore bare years
      if (w.length >= 2) out.add(w);
      continue;
    }
    if (POLISH_STOP.has(w)) continue;
    if (w.length >= 4 || SHORT_KEEP.has(w)) out.add(w);
  }
  return out;
}

function tokenMatches(a, b) {
  if (a === b) return true;
  const minLen = Math.min(a.length, b.length);
  if (minLen < 4) return false;
  const pref = minLen >= 6 ? 5 : 4;
  return a.slice(0, pref) === b.slice(0, pref);
}

function compareTitles(expectedTitle, pageTitle) {
  const exp = tokensOf(expectedTitle);
  const got = tokensOf(pageTitle);
  const shared = [];
  for (const t of exp) {
    for (const g of got) {
      if (tokenMatches(t, g)) {
        shared.push(t);
        break;
      }
    }
  }
  const denom = Math.max(1, Math.min(exp.size, got.size));
  const overlap = Number((shared.length / denom).toFixed(3));
  const matched =
    shared.length >= 2 ||
    (Math.min(exp.size, got.size) <= 2 && shared.length >= 1) ||
    overlap >= 0.30;
  return { matched, overlap, shared: shared.slice(0, 12), expCount: exp.size, gotCount: got.size };
}

function extractRclId(url) {
  const m = String(url || '').match(/legislacja\.rcl\.gov\.pl\/projekt\/(\d+)/i);
  return m ? m[1] : '';
}

function parseDmyToIso(s) {
  const m = String(s || '').match(/(\d{2})-(\d{2})-(\d{4})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  const iso = String(s || '').match(/(\d{4})-(\d{2})-(\d{2})/);
  return iso ? `${iso[1]}-${iso[2]}-${iso[3]}` : '';
}

function extractPageInfo(url, html) {
  const isRcl = /legislacja\.rcl\.gov\.pl/i.test(url);
  let titleTag = '';
  const tm = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (tm) titleTag = stripTags(tm[1]);

  let h1Text = '';
  const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)]
    .map(m => stripTags(m[1]))
    .filter(t => t && !/^rządowy proces legislacyjny$/i.test(t) && !/^gov\.pl$/i.test(t));
  if (h1s.length) {
    h1Text = h1s.sort((a, b) => b.length - a.length)[0];
  }

  const visibleSample = stripTags(html).slice(0, 8000);
  let rclTitle = '';
  let rclCreated = '';
  if (isRcl) {
    const rm = html.match(/<div[^>]*class="[^"]*rcl-title[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    if (rm) rclTitle = stripTags(rm[1]);
    if (!rclTitle) {
      const bc = [...html.matchAll(/<li[^>]*class="[^"]*active[^"]*"[^>]*>([\s\S]*?)<\/li>/gi)]
        .map(m => stripTags(m[1]))
        .filter(t => t.length > 15);
      if (bc.length) rclTitle = bc[bc.length - 1];
    }
    const dm = visibleSample.match(/Data\s+utworzenia\s*:?\s*(\d{2}-\d{2}-\d{4}|\d{4}-\d{2}-\d{2})/i);
    if (dm) rclCreated = parseDmyToIso(dm[1]);
  }

  const pageTitle = rclTitle || h1Text || titleTag;
  return { pageTitle, titleTag, h1Text, rclTitle, rclCreated, visibleSample };
}

function detectSoft404OrWaf(url, status, html, info) {
  const body = info.visibleSample || '';
  const low = body.toLowerCase();

  // WAF / anti-bot / transient blocks (never auto-strip links!)
  if (
    status === 403 || status === 429 || status === 502 || status === 503 || status === 504 ||
    /the requested url was rejected/i.test(html) ||
    /request rejected/i.test(info.titleTag || '') ||
    /access denied/i.test(info.titleTag || '') ||
    /just a moment\.\.\./i.test(info.titleTag || '') ||
    /attention required! \| cloudflare/i.test(info.titleTag || '')
  ) {
    return { blocked: true, dead: false, soft404: false, reason: `WAF/rate-limit/transient (${status})` };
  }

  if (status === 404 || status === 410 || status >= 500) {
    return { blocked: false, dead: true, soft404: false, reason: `HTTP ${status}` };
  }

  if (status >= 400) {
    return { blocked: false, dead: true, soft404: false, reason: `HTTP ${status}` };
  }

  // Soft-404 heuristics
  const softPatterns = [
    /nie znaleziono projektu/i,
    /nie znaleziono dokumentu/i,
    /nie znaleziono strony/i,
    /strona nie została znaleziona/i,
    /strona o podanym adresie nie istnieje/i,
    /brak dokumentu o podanym/i,
    /brak wyników wyszukiwania/i,
    /page not found/i,
    /the requested document does not exist/i,
    /404\s*[-–—]\s*(not found|nie znaleziono)/i,
  ];
  for (const rx of softPatterns) {
    if (rx.test(body) && (info.pageTitle.length < 40 || /404|błąd|error|nie znaleziono|not found/i.test(info.pageTitle))) {
      return { blocked: false, dead: false, soft404: true, reason: `soft-404 (${rx.source})` };
    }
  }

  // RCL project page with missing .rcl-title and error/empty shell
  if (/legislacja\.rcl\.gov\.pl\/projekt\/\d+/i.test(url)) {
    if (!info.rclTitle) {
      if (/wystąpił błąd|nie istnieje|nie znaleziono/i.test(low)) {
        return { blocked: false, dead: false, soft404: true, reason: 'RCL missing .rcl-title + error text' };
      }
      if (body.length < 180) {
        return { blocked: false, dead: false, soft404: true, reason: 'RCL empty project page' };
      }
    }
  }

  return { blocked: false, dead: false, soft404: false, reason: '' };
}

function bootAppInVm(dataset, cfg) {
  const appCode = fs.readFileSync(APP_JS_PATH, 'utf8');
  const dummyEl = () => ({
    innerHTML: '', textContent: '', value: '', checked: false, style: {}, dataset: {},
    classList: { toggle() {}, add() {}, remove() {}, contains() { return false; } },
    addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; },
    closest() { return null; }, focus() {}, scrollIntoView() {},
  });
  const doc = {
    title: '',
    activeElement: { tagName: 'BODY' },
    querySelector: () => dummyEl(),
    querySelectorAll: () => [],
    getElementById: () => dummyEl(),
    addEventListener() {},
  };
  const win = {
    __LAW_DATA__: dataset,
    __SITE_CONFIG__: cfg,
    location: { hash: '#/', href: 'https://signaradar.pl/#/', origin: 'https://signaradar.pl' },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    addEventListener() {},
    scrollTo() {},
    setTimeout: () => 0,
    clearTimeout() {},
    document: doc,
    URLSearchParams,
  };
  const ctx = vm.createContext({
    window: win,
    document: doc,
    location: win.location,
    localStorage: win.localStorage,
    console,
    setTimeout: () => 0,
    clearTimeout() {},
    URL,
    URLSearchParams,
    Intl,
    Date,
    Math,
    JSON,
    Map,
    Set,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    encodeURIComponent,
    decodeURIComponent,
  });
  vm.runInContext(appCode, ctx, { filename: 'src/app.js' });
  if (!win.__SIGNA_INTERNALS__) {
    throw new Error('window.__SIGNA_INTERNALS__ was not initialized by src/app.js');
  }
  return win.__SIGNA_INTERNALS__;
}

const PL_GOV_PROXY_URL = (process.env.PL_GOV_PROXY_URL || '').trim();
const PL_GOV_PROXY_TOKEN = (process.env.PL_GOV_PROXY_TOKEN || '').trim();
const lastReqByHost = new Map();
const hostTimeoutStreak = new Map();
async function politeFetch(url) {
  const host = new URL(url).hostname.toLowerCase();
  const maxStreak = /(legislacja\.rcl\.gov\.pl|api\.sejm\.gov\.pl)$/i.test(host) ? 3 : 2;
  if ((hostTimeoutStreak.get(host) || 0) >= maxStreak) {
    return { ok: false, status: 0, finalUrl: url, contentType: '', isPdf: false, byteLen: 0, html: '', error: 'host_unreachable_fast' };
  }
  const minDelay = /(legislacja\.rcl\.gov\.pl|sejm\.gov\.pl)$/i.test(host) ? 1150 : 450;
  const prev = lastReqByHost.get(host) || 0;
  const wait = minDelay - (Date.now() - prev);
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  lastReqByHost.set(host, Date.now());

  const headers = {
    'User-Agent': UA,
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,application/pdf,*/*;q=0.8',
    'Accept-Language': 'pl-PL,pl;q=0.9,en-US;q=0.8,en;q=0.7',
    'Cache-Control': 'no-cache',
  };
  let targetUrl = url;
  if (PL_GOV_PROXY_URL && (host === 'www.gov.pl' || host === 'gov.pl' || host === 'legislacja.rcl.gov.pl')) {
    if (PL_GOV_PROXY_URL.includes('{url}')) targetUrl = PL_GOV_PROXY_URL.replace(/\{url\}/g, encodeURIComponent(url));
    else if (PL_GOV_PROXY_URL.endsWith('=')) targetUrl = `${PL_GOV_PROXY_URL}${encodeURIComponent(url)}`;
    else if (PL_GOV_PROXY_URL.includes('?')) targetUrl = `${PL_GOV_PROXY_URL}&url=${encodeURIComponent(url)}`;
    else targetUrl = `${PL_GOV_PROXY_URL}?url=${encodeURIComponent(url)}`;
    if (PL_GOV_PROXY_TOKEN) headers['X-Proxy-Token'] = PL_GOV_PROXY_TOKEN;
  }

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(targetUrl, {
      redirect: 'follow',
      signal: ac.signal,
      headers,
    });
    hostTimeoutStreak.set(host, 0);
    const ct = res.headers.get('content-type') || '';
    let text = '';
    if (/pdf/i.test(ct)) {
      const buf = Buffer.from(await res.arrayBuffer());
      text = buf.slice(0, 32).toString('latin1');
      return { ok: res.ok, status: res.status, finalUrl: res.url, contentType: ct, isPdf: text.startsWith('%PDF-'), byteLen: buf.length, html: '' };
    } else {
      text = await res.text();
      return { ok: res.ok, status: res.status, finalUrl: res.url, contentType: ct, isPdf: false, byteLen: text.length, html: text };
    }
  } catch (err) {
    hostTimeoutStreak.set(host, (hostTimeoutStreak.get(host) || 0) + 1);
    return { ok: false, status: 0, finalUrl: url, contentType: '', isPdf: false, byteLen: 0, html: '', error: err?.name === 'AbortError' ? 'timeout' : String(err?.message || err) };
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const t0 = Date.now();
  const dataset = JSON.parse(fs.readFileSync(DATASET_PATH, 'utf8'));
  const overrides = fs.existsSync(OVERRIDES_PATH) ? JSON.parse(fs.readFileSync(OVERRIDES_PATH, 'utf8')) : { blockedRclIds: {}, eu: {}, wplip: {}, sejm: {} };
  const signals = fs.existsSync(SIGNALS_PATH) ? JSON.parse(fs.readFileSync(SIGNALS_PATH, 'utf8')) : [];
  const cfg = fs.existsSync(CONFIG_PATH) ? JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) : {};
  const rclCache = fs.existsSync(RCL_CACHE_PATH)
    ? JSON.parse(fs.readFileSync(RCL_CACHE_PATH, 'utf8'))
    : { byCode: {}, byRm: {}, blockedRclIds: {}, updatedAt: '' };
  rclCache.byCode = rclCache.byCode || {};
  rclCache.byRm = rclCache.byRm || {};
  rclCache.blockedRclIds = rclCache.blockedRclIds || {};

  const vCache = fs.existsSync(VERIFIED_CACHE_PATH)
    ? JSON.parse(fs.readFileSync(VERIFIED_CACHE_PATH, 'utf8'))
    : { version: 1, ttlDays: 14, updatedAt: '', entries: {}, blockedRclIds: {} };
  vCache.entries = vCache.entries || {};
  vCache.blockedRclIds = vCache.blockedRclIds || {};

  const internals = bootAppInVm(dataset, cfg);
  const { getRadarData, RADAR_DEFS, dzuUrl, euById, wpByNum, sjByNum } = internals;

  // 1. Collect scoped records: both Radars (Przemysł + Cyber) + curated-overrides.json
  const wpScope = new Set(Object.keys(overrides.wplip || {}));
  const sjScope = new Set(Object.keys(overrides.sejm || {}));
  const euScope = new Set(Object.keys(overrides.eu || {}));

  for (const slug of ['przemysl', 'cyber', 'esg', 'finanse']) {
    const rd = getRadarData(slug);
    for (const it of rd.items || []) {
      if (it.kind === 'eu') euScope.add(it.raw.id);
      else if (it.kind === 'wp') wpScope.add(it.raw.n);
      else if (it.kind === 'sejm') sjScope.add(it.raw.n);
    }
  }
  if (ALL_OPEN_RCL) {
    for (const w of dataset.wplip || []) {
      if (!w.st && w.rclU) wpScope.add(w.n);
    }
  }
  // Expand links from scoped EU/WPLiP/Sejm
  for (const eid of [...euScope]) {
    const e = euById.get(eid);
    if (!e) continue;
    for (const wn of e.wp || []) wpScope.add(wn);
    for (const sn of e.sj || []) sjScope.add(sn);
  }
  for (const wn of [...wpScope]) {
    const w = wpByNum.get(wn);
    if (w?.sj) sjScope.add(w.sj);
  }
  for (const sn of [...sjScope]) {
    const s = sjByNum.get(sn);
    if (s?.wp) wpScope.add(s.wp);
  }

  // 2. Build verification target list: url -> { url, roles: Set, checks: [{ recKey, role, title, code, recordDate }] }
  const urlMap = new Map();
  const addTarget = (url, meta) => {
    if (!url || !/^https?:\/\//i.test(url)) return;
    if (ONLY_RCL && meta.role !== 'rcl') return;
    if (!urlMap.has(url)) urlMap.set(url, { url, checks: [] });
    const bucket = urlMap.get(url);
    if (!bucket.checks.some(c => c.recKey === meta.recKey && c.role === meta.role)) {
      bucket.checks.push(meta);
    }
  };

  for (const wn of wpScope) {
    const w = wpByNum.get(wn);
    if (!w) continue;
    if (w.rclU) addTarget(w.rclU, { recKey: `wp:${w.n}`, role: 'rcl', title: w.t, code: w.n, recordDate: w.d || '' });
    if (w.u) addTarget(w.u, { recKey: `wp:${w.n}`, role: 'wplip_gov', title: w.t, code: w.n, recordDate: w.d || '' });
  }
  for (const sn of sjScope) {
    const s = sjByNum.get(sn);
    if (!s) continue;
    if (s.sn?.rclU) addTarget(s.sn.rclU, { recKey: `sejm:${s.n}`, role: 'rcl', title: s.t, code: s.n, recordDate: s.d || '' });
    if (s.eli) {
      const du = dzuUrl(s.eli);
      if (du) addTarget(du, { recKey: `sejm:${s.n}`, role: 'dzu', title: s.t, code: s.eli, recordDate: s.prom || s.d || '' });
    }
  }
  for (const m of dataset.ministerial || []) {
    if (m.u) addTarget(m.u, { recKey: `min:${m.id}`, role: 'ministerial', title: m.t, code: m.code || m.eli || m.id, recordDate: m.d || '' });
  }
  for (const g of dataset.guidance || []) {
    if (g.u) addTarget(g.u, { recKey: `guid:${g.id}`, role: 'guidance', title: g.t, code: g.id, recordDate: g.d || '' });
  }
  for (const sig of signals || []) {
    for (const src of sig.sources || []) {
      if (src.url) addTarget(src.url, { recKey: `sig:${sig.id}`, role: 'signal', title: src.label || sig.title, code: sig.id, recordDate: sig.date || '' });
    }
  }
  for (const slug of ['przemysl', 'cyber', 'esg', 'finanse']) {
    for (const dl of RADAR_DEFS[slug]?.deadlines2027 || []) {
      if (dl.u) addTarget(dl.u, { recKey: `dl:${slug}:${dl.d}`, role: 'deadline', title: dl.t, code: dl.tag, recordDate: dl.d });
    }
  }

  const targets = [...urlMap.values()];
  console.log(`Signa verify-links: scoped ${wpScope.size} WPLiP, ${sjScope.size} Sejm, ${euScope.size} EU -> ${targets.length} unique URLs${DRY_RUN ? ' [DRY RUN]' : ''}${FORCE ? ' [FORCE]' : ''}`);

  const now = Date.now();
  const maxLiveRcl = Number((process.argv.find(a => a.startsWith('--max-live-rcl=')) || '').split('=')[1]) || (ALL_OPEN_RCL ? 55 : 40);
  const stats = { total: targets.length, cached: 0, fetched: 0, skippedBudget: 0, ok: 0, mismatch: 0, cadence_fail: 0, dead: 0, soft404: 0, blocked: 0, strippedRcl: 0 };
  const issues = [];
  let liveRclFetched = 0;
  let rclWafStreak = 0;

  for (const t of targets) {
    const existing = vCache.entries[t.url];
    const ageMs = existing?.checkedAt ? (now - Date.parse(existing.checkedAt)) : Infinity;
    const ttl = existing?.blocked ? BLOCKED_TTL_MS : TTL_MS;
    const hasAllSemantic = existing && t.checks.every(c => {
      if (c.role !== 'rcl' && c.role !== 'wplip_gov') return true;
      return existing.semanticMatches && Object.prototype.hasOwnProperty.call(existing.semanticMatches, c.recKey);
    });
    const isRclUrl = /legislacja\.rcl\.gov\.pl\/projekt\/\d+/i.test(t.url);
    const dzuMatch = t.url.match(/(?:dziennikustaw|monitorpolski)\.gov\.pl\/(DU|MP)\/(\d{4})\/(\d+)/i);
    const needsRclDate = isRclUrl && existing && existing.status === 'ok' && !existing.rclCreated;
    const needsEliFallback = Boolean(dzuMatch && existing && existing.blocked);

    let entry;
    if (!FORCE && existing && ageMs < ttl && hasAllSemantic && !needsRclDate && !needsEliFallback) {
      entry = existing;
      stats.cached++;
    } else if (isRclUrl && (rclWafStreak >= 3 || liveRclFetched >= maxLiveRcl)) {
      stats.skippedBudget++;
      continue;
    } else {
      stats.fetched++;
      if (isRclUrl) liveRclFetched++;
      const res = needsEliFallback ? { error: 'cloud_timeout_direct', finalUrl: t.url } : await politeFetch(t.url);
      if (isRclUrl && (res.error || /Request Rejected|The requested URL was rejected/i.test(res.html || ''))) {
        rclWafStreak++;
      } else if (isRclUrl && res.ok) {
        rclWafStreak = 0;
      }
      if (res.error && dzuMatch) {
        const eliApiUrl = `https://api.sejm.gov.pl/eli/acts/${dzuMatch[1].toUpperCase()}/${dzuMatch[2]}/${dzuMatch[3]}`;
        const eliRes = await politeFetch(eliApiUrl);
        if (!eliRes.error && eliRes.status === 200) {
          try {
            const j = JSON.parse(eliRes.html || '{}');
            const actTitle = String(j.title || j.displayAddress || '');
            const semanticMatches = {};
            let matched = true;
            for (const c of t.checks) {
              const cmp = compareTitles(c.title, actTitle);
              semanticMatches[c.recKey] = { matched: cmp.matched, overlap: cmp.overlap, shared: cmp.shared, viaEliApi: true };
              if (!cmp.matched) matched = false;
            }
            entry = {
              checkedAt: new Date().toISOString(),
              status: matched ? 'ok' : 'mismatch',
              httpStatus: 200,
              finalUrl: t.url,
              pageTitle: `${j.displayAddress || ''} — ${actTitle}`.trim().slice(0, 260),
              rclCreated: '',
              dead: false,
              soft404: false,
              blocked: false,
              verifiedTitleMatch: matched,
              reason: matched ? 'ok (verified via official api.sejm.gov.pl/eli)' : `ELI API title mismatch ("${actTitle.slice(0, 90)}")`,
              semanticMatches,
            };
          } catch {
            entry = null;
          }
        } else if (!eliRes.error && eliRes.status === 404) {
          entry = {
            checkedAt: new Date().toISOString(),
            status: 'dead',
            httpStatus: 404,
            finalUrl: t.url,
            pageTitle: '',
            rclCreated: '',
            dead: true,
            soft404: false,
            blocked: false,
            verifiedTitleMatch: false,
            reason: 'HTTP 404 in official api.sejm.gov.pl/eli',
            semanticMatches: {},
          };
        }
      }
      if (entry) {
        // resolved via official ELI API fallback above
      } else if (res.error) {
        entry = {
          checkedAt: new Date().toISOString(),
          status: 'blocked',
          httpStatus: 0,
          finalUrl: res.finalUrl,
          pageTitle: '',
          rclCreated: '',
          dead: false,
          soft404: false,
          blocked: true,
          verifiedTitleMatch: false,
          reason: `network/${res.error}`,
          semanticMatches: {},
        };
      } else if (res.isPdf) {
        entry = {
          checkedAt: new Date().toISOString(),
          status: res.ok ? 'ok' : 'dead',
          httpStatus: res.status,
          finalUrl: res.finalUrl,
          pageTitle: `PDF (${res.byteLen} B)`,
          rclCreated: '',
          dead: !res.ok,
          soft404: false,
          blocked: false,
          verifiedTitleMatch: res.ok,
          reason: res.ok ? 'valid PDF' : `HTTP ${res.status}`,
          semanticMatches: {},
        };
      } else {
        const info = extractPageInfo(res.finalUrl || t.url, res.html);
        const soft = detectSoft404OrWaf(res.finalUrl || t.url, res.status, res.html, info);

        const semanticMatches = {};
        let anyMismatch = false;
        let anyCadenceFail = false;
        let anyVerifiedTitle = false;
        let failReason = soft.reason;

        if (!soft.blocked && !soft.dead && !soft.soft404) {
          for (const c of t.checks) {
            if (c.role === 'rcl') {
              const isTermX = !c.recordDate || c.recordDate >= '2023-11-01';
              if (info.rclCreated && info.rclCreated < '2023-06-01' && isTermX) {
                anyCadenceFail = true;
                semanticMatches[c.recKey] = { matched: false, cadenceFail: true, rclCreated: info.rclCreated, overlap: 0, shared: [] };
                failReason = `RCL created ${info.rclCreated} (< 2023-06-01, cross-cadence)`;
              } else {
                const cmp = compareTitles(c.title, info.pageTitle);
                semanticMatches[c.recKey] = { matched: cmp.matched, overlap: cmp.overlap, shared: cmp.shared };
                if (cmp.matched) anyVerifiedTitle = true;
                else {
                  anyMismatch = true;
                  failReason = `title mismatch (overlap=${cmp.overlap}, page="${info.pageTitle.slice(0, 90)}")`;
                }
              }
            } else if (c.role === 'wplip_gov') {
              const codeFound = c.code && info.visibleSample.toUpperCase().includes(c.code.toUpperCase());
              const cmp = compareTitles(c.title, `${info.pageTitle} ${info.visibleSample.slice(0, 600)}`);
              const matched = Boolean(codeFound || cmp.matched);
              semanticMatches[c.recKey] = { matched, overlap: cmp.overlap, codeFound: !!codeFound, shared: cmp.shared };
              if (matched) anyVerifiedTitle = true;
              else {
                anyMismatch = true;
                failReason = `WPLiP gov.pl mismatch (code=${c.code}, page="${info.pageTitle.slice(0, 90)}")`;
              }
            } else if (c.role === 'dzu') {
              const parts = String(c.code || '').split('/');
              const year = parts[1] || '';
              const pos = parts[2] || '';
              const idFound = (year && pos && info.visibleSample.includes(year) && info.visibleSample.includes(pos));
              const cmp = compareTitles(c.title, info.visibleSample.slice(0, 2000));
              if (idFound || cmp.matched) anyVerifiedTitle = true;
            } else {
              anyVerifiedTitle = true;
            }
          }
        }

        const status = soft.blocked ? 'blocked'
          : soft.dead ? 'dead'
          : soft.soft404 ? 'soft404'
          : anyCadenceFail ? 'cadence_fail'
          : anyMismatch ? 'mismatch'
          : 'ok';

        entry = {
          checkedAt: new Date().toISOString(),
          status,
          httpStatus: res.status,
          finalUrl: res.finalUrl,
          pageTitle: info.pageTitle.slice(0, 260),
          rclCreated: info.rclCreated || '',
          dead: soft.dead,
          soft404: soft.soft404,
          blocked: soft.blocked,
          verifiedTitleMatch: status === 'ok' && anyVerifiedTitle,
          reason: failReason || 'ok',
          semanticMatches,
        };
      }
      if (!(existing && existing.status === 'ok' && entry.status === 'blocked')) {
        vCache.entries[t.url] = entry;
      }
    }

    stats[entry.status] = (stats[entry.status] || 0) + 1;

    if (entry.status !== 'ok') {
      issues.push({
        status: entry.status,
        httpStatus: entry.httpStatus,
        url: t.url,
        recKeys: t.checks.map(c => `${c.recKey}(${c.role})`).join(', '),
        pageTitle: entry.pageTitle,
        rclCreated: entry.rclCreated,
        reason: entry.reason,
      });
    }

    // 3. Auto-remediation for RCL links (strictly NEVER strip on transient 'blocked')
    const hasRclRole = t.checks.some(c => c.role === 'rcl');
    if (hasRclRole && ['mismatch', 'cadence_fail', 'dead', 'soft404'].includes(entry.status)) {
      const rid = extractRclId(t.url);
      if (rid && !DRY_RUN) {
        const blockReason = `${entry.status}: ${entry.reason}`;
        vCache.blockedRclIds[rid] = blockReason;
        rclCache.blockedRclIds[rid] = blockReason;
        for (const [k, v] of Object.entries(rclCache.byCode)) {
          if (extractRclId(v) === rid) delete rclCache.byCode[k];
        }
      }
      for (const c of t.checks) {
        if (c.role !== 'rcl') continue;
        const sem = entry.semanticMatches?.[c.recKey];
        const failedForRec = entry.dead || entry.soft404 || entry.status === 'cadence_fail' || (sem && sem.matched === false);
        if (!failedForRec) continue;
        if (c.recKey.startsWith('wp:')) {
          const w = wpByNum.get(c.recKey.slice(3));
          if (w && w.rclU === t.url) {
            stats.strippedRcl++;
            if (!DRY_RUN) { w.rclU = ''; delete w.rclVerified; }
          }
        } else if (c.recKey.startsWith('sejm:')) {
          const s = sjByNum.get(c.recKey.slice(5));
          if (s?.sn && s.sn.rclU === t.url) {
            stats.strippedRcl++;
            if (!DRY_RUN) { s.sn.rclU = ''; delete s.sn.rclVerified; }
          }
        }
      }
    } else if (hasRclRole && entry.status === 'ok' && !DRY_RUN) {
      for (const c of t.checks) {
        if (c.role !== 'rcl') continue;
        if (c.recKey.startsWith('wp:')) {
          const w = wpByNum.get(c.recKey.slice(3));
          if (w && w.rclU === t.url) w.rclVerified = true;
        } else if (c.recKey.startsWith('sejm:')) {
          const s = sjByNum.get(c.recKey.slice(5));
          if (s?.sn && s.sn.rclU === t.url) s.sn.rclVerified = true;
        }
      }
    }
  }

  vCache.updatedAt = new Date().toISOString();
  if (!DRY_RUN) {
    fs.writeFileSync(VERIFIED_CACHE_PATH, JSON.stringify(vCache, null, 2) + '\n');
    if (stats.strippedRcl > 0 || Object.keys(rclCache.blockedRclIds).length > 0) {
      rclCache.updatedAt = vCache.updatedAt;
      fs.writeFileSync(RCL_CACHE_PATH, JSON.stringify(rclCache, null, 2) + '\n');
    }
    fs.writeFileSync(DATASET_PATH, JSON.stringify(dataset));
  }

  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log('\n=== Signa Semantic Link Validation Summary ===');
  console.log(`Elapsed:       ${secs}s (fetched=${stats.fetched}, cached=${stats.cached}, skipped=${stats.skippedBudget}, total=${stats.total})`);
  console.log(`OK:            ${stats.ok}`);
  console.log(`Mismatch:      ${stats.mismatch}`);
  console.log(`Cadence fail:  ${stats.cadence_fail}`);
  console.log(`Dead (4xx/5x): ${stats.dead}`);
  console.log(`Soft-404:      ${stats.soft404}`);
  console.log(`Blocked (WAF): ${stats.blocked} (preserved, never auto-stripped)`);
  console.log(`Stripped rclU: ${stats.strippedRcl}${DRY_RUN ? ' (dry-run)' : ''}`);

  if (issues.length) {
    console.log('\nNon-OK URLs:');
    for (const it of issues) {
      console.log(`  [${it.status.toUpperCase()} ${it.httpStatus}] ${it.recKeys} -> ${it.url}`);
      console.log(`     reason: ${it.reason}${it.rclCreated ? ` | rclCreated=${it.rclCreated}` : ''}${it.pageTitle ? ` | title="${it.pageTitle.slice(0, 100)}"` : ''}`);
    }
  }
}

main().catch(err => {
  console.error('verify-links fatal:', err);
  process.exit(1);
});
