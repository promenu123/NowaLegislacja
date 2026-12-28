#!/usr/bin/env node
/**
 * Signa — Pre-Deploy Invariant & Search Regression Test Suite (`scripts/verify-invariants.mjs`)
 *
 * Runs completely offline (ZERO network requests) in < 2s.
 * Wired to `npm test` and as a mandatory CI gate in `.github/workflows/update.yml`
 * BEFORE `node scripts/build.mjs` and GitHub Pages deployment.
 */
import fs from 'node:fs';
import path from 'node:path';

const t0 = Date.now();
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DATA_DIR = path.join(ROOT, 'data');

const rawDatasetStr = fs.readFileSync(path.join(DATA_DIR, 'dataset.json'), 'utf8');
const rawCfgStr = fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8');
const rawSignalsStr = fs.readFileSync(path.join(DATA_DIR, 'editorial-signals.json'), 'utf8');
const overrides = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'curated-overrides.json'), 'utf8'));
const signals = JSON.parse(rawSignalsStr);
const rclCache = fs.existsSync(path.join(DATA_DIR, 'rcl-id-cache.json'))
  ? JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'rcl-id-cache.json'), 'utf8'))
  : { blockedRclIds: {} };
const vCache = fs.existsSync(path.join(DATA_DIR, 'verified-links-cache.json'))
  ? JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'verified-links-cache.json'), 'utf8'))
  : { entries: {}, blockedRclIds: {} };

let passed = 0;
let failed = 0;
const failures = [];

function check(group, name, ok, detail = '') {
  if (ok) {
    passed++;
  } else {
    failed++;
    failures.push(`[${group}] ${name}${detail ? ' — ' + detail : ''}`);
  }
}

/* ==========================================================================
   Boot REAL src/app.js in scoped native-V8 harness (< 1.5s, 0 network)
   ========================================================================== */
function bootApp() {
  const appCode = fs.readFileSync(path.join(ROOT, 'src', 'app.js'), 'utf8');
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
    __SIGNA_HEADLESS__: true,
    __LAW_DATA__: JSON.parse(rawDatasetStr),
    __SITE_CONFIG__: JSON.parse(rawCfgStr),
    location: { hash: '#/', href: 'https://signaradar.pl/#/', origin: 'https://signaradar.pl' },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    addEventListener() {},
    scrollTo() {},
    setTimeout: () => 0,
    clearTimeout() {},
    document: doc,
    URLSearchParams,
  };
  const fn = new Function(
    'window', 'document', 'location', 'localStorage', 'setTimeout', 'clearTimeout',
    appCode
  );
  fn(win, doc, win.location, win.localStorage, () => 0, () => {});
  if (!win.__SIGNA_INTERNALS__) throw new Error('window.__SIGNA_INTERNALS__ missing');
  return win.__SIGNA_INTERNALS__;
}

const app = bootApp();
const { runSearch, computeFacetCounts, compileSubQueryMatcher, plStem, enStem, formatProseSentence, formatStageHtml, LEGAL_CONCEPTS, renderConceptBanner, suggestFuzzyTokens, findMatchRanges, vLanding, vEU, vSecondaryAct, vSejm, vWplip, vHys, vMinisterial, vGuidance, vSearch, vRadar, vBrief, vConsult, vCalendar, vOverdue, vAbout, searchState, euStatus, wplipKind, polishActKind, secActFormInfo, senateStepLink, sejmPrintPdfUrl, truncSentences, getRadarData, RADAR_DEFS, ALL, comitNormalized, euById, wpByNum, sjByNum, D: dataset } = app;
const TODAY = new Date().toISOString().slice(0, 10);
const DATA_DATE = (dataset.generated || TODAY).slice(0, 10);

/* ==========================================================================
   SECTION A: Full-Dataset Hygiene Invariants
   ========================================================================== */
const HTML_ENT_RX = /&(?:nbsp|amp|quot|lt|gt|ndash|mdash|apos|bdquo|ldquo|rdquo|laquo|raquo);|&#(?:\d+|x[0-9a-f]+);/i;

// 1. Zero raw HTML entities in titles & summaries
const htmlEntHits = [];
const inspectTextField = (col, id, val) => {
  if (typeof val === 'string' && HTML_ENT_RX.test(val)) {
    htmlEntHits.push(`${col}:${id}="${val.slice(0, 60)}"`);
  }
};
for (const e of dataset.eu || []) { inspectTextField('eu', e.id, e.t); inspectTextField('eu.te', e.id, e.te); inspectTextField('eu.desc', e.id, e.desc); }
for (const a of dataset.secondaryActs || []) { inspectTextField('sec', a.id, a.t); inspectTextField('sec.te', a.id, a.te); }
for (const c of dataset.comitology || []) { inspectTextField('com', c.id, c.t); }
for (const w of dataset.wplip || []) { inspectTextField('wp', w.n, w.t); inspectTextField('wp.g', w.n, w.g); }
for (const s of dataset.sejm || []) { inspectTextField('sj', s.n, s.t); }
for (const m of dataset.ministerial || []) { inspectTextField('min', m.id, m.t); }
for (const g of dataset.guidance || []) { inspectTextField('guid', g.id, g.t); }
check('Hygiene', '0 HTML entities in titles/summaries', htmlEntHits.length === 0, `found ${htmlEntHits.length}: ${htmlEntHits.slice(0, 3).join('; ')}`);

// 2. Zero POPRZEDNI TYTUŁ artifacts
const prevTitleHits = [];
for (const w of dataset.wplip || []) if (/POPRZEDNI TYTUŁ/i.test(w.t || '')) prevTitleHits.push(`wp:${w.n}`);
for (const s of dataset.sejm || []) if (/POPRZEDNI TYTUŁ/i.test(s.t || '')) prevTitleHits.push(`sj:${s.n}`);
for (const e of dataset.eu || []) if (/POPRZEDNI TYTUŁ/i.test(e.t || '')) prevTitleHits.push(`eu:${e.id}`);
check('Hygiene', '0 "POPRZEDNI TYTUŁ" artifacts', prevTitleHits.length === 0, `found ${prevTitleHits.length}: ${prevTitleHits.slice(0, 5).join(', ')}`);

// 3. Zero 0001-01-01 dates
check('Hygiene', '0 placeholder dates "0001-01-01"', !rawDatasetStr.includes('0001-01-01'), 'found 0001-01-01 in dataset.json');

// 4. Zero bip.mos.gov.pl broken links
check('Hygiene', '0 bip.mos.gov.pl links', !/bip\.mos\.gov\.pl/i.test(rawDatasetStr) && !/bip\.mos\.gov\.pl/i.test(rawSignalsStr), 'found bip.mos.gov.pl');

// 5. Zero legacy legislacja.rcl.gov.pl/lista?number= search links
check('Hygiene', '0 legislacja.rcl.gov.pl/lista?number= links', !/legislacja\.rcl\.gov\.pl\/lista\?number=/i.test(rawDatasetStr), 'found legacy RCL search URL');

// 6. Zero expired openConsultations (relative to dataset generation date)
const expiredConsults = (dataset.openConsultations || []).filter(c => c.end && c.end < DATA_DATE);
check('Hygiene', '0 expired openConsultations', expiredConsults.length === 0, `found ${expiredConsults.length}: ${expiredConsults.slice(0, 3).map(c => `${c.id}(${c.end})`).join(', ')}`);

// 7. Zero past calendar items (relative to dataset generation date)
const pastCalendar = (dataset.calendar || []).filter(c => c.d && c.d < DATA_DATE);
check('Hygiene', '0 past calendar items', pastCalendar.length === 0, `found ${pastCalendar.length}: ${pastCalendar.slice(0, 3).map(c => `${c.t?.slice(0, 30)}(${c.d})`).join(', ')}`);

// 8. Unique IDs across ALL 7 collections
const checkUnique = (arr, key, label) => {
  const seen = new Set();
  const dups = [];
  for (const r of arr || []) {
    const k = r?.[key];
    if (!k || seen.has(k)) dups.push(k || '<empty>');
    else seen.add(k);
  }
  check('Hygiene', `Unique IDs in ${label} (${(arr || []).length})`, dups.length === 0, `duplicates: ${dups.slice(0, 5).join(', ')}`);
};
checkUnique(dataset.eu, 'id', 'eu');
checkUnique(dataset.secondaryActs, 'id', 'secondaryActs');
checkUnique(dataset.comitology, 'id', 'comitology');
checkUnique(dataset.wplip, 'n', 'wplip');
checkUnique(dataset.sejm, 'n', 'sejm');
checkUnique(dataset.ministerial, 'id', 'ministerial');
checkUnique(dataset.guidance, 'id', 'guidance');

// 9. Zero blocked or cross-cadence (< 12379000) RCL IDs remaining in dataset.json / rcl-id-cache.json
const blockedRclSet = new Set([
  ...Object.keys(overrides.blockedRclIds || {}),
  ...Object.keys(rclCache.blockedRclIds || {}),
  ...Object.keys(vCache.blockedRclIds || {}),
]);
const leakedBlockedRcl = [];
const crossTermWpRcl = [];
const crossTermSjRcl = [];
const extRcl = u => (String(u || '').match(/legislacja\.rcl\.gov\.pl\/projekt\/(\d+)/i) || [])[1] || '';
for (const w of dataset.wplip || []) {
  const rid = extRcl(w.rclU);
  if (rid && blockedRclSet.has(rid)) leakedBlockedRcl.push(`wp:${w.n}->${rid}`);
  if (rid && Number(rid) < 12379000 && (!w.d || w.d >= '2023-12-13')) crossTermWpRcl.push(`wp:${w.n}(${w.d || 'no-date'})->${rid}`);
}
for (const s of dataset.sejm || []) {
  const rid = extRcl(s.sn?.rclU);
  if (rid && blockedRclSet.has(rid)) leakedBlockedRcl.push(`sejm:${s.n}->${rid}`);
  if (rid && Number(rid) < 12379000 && (!s.d || s.d >= '2024-01-01')) crossTermSjRcl.push(`sejm:${s.n}(${s.d || 'no-date'})->${rid}`);
}
const staleCacheByCode = Object.entries(rclCache.byCode || {}).filter(([, u]) => {
  const rid = Number(extRcl(u));
  return rid > 0 && rid < 12379000;
});
check('Hygiene', '0 blocked RCL IDs in dataset.json', leakedBlockedRcl.length === 0, leakedBlockedRcl.slice(0, 5).join(', '));
check('Hygiene', '0 WPLiP (>=2023-12-13) records with cross-cadence rclId < 12379000', crossTermWpRcl.length === 0, `found ${crossTermWpRcl.length}: ${crossTermWpRcl.slice(0, 5).join(', ')}`);
check('Hygiene', '0 Sejm (>=2024-01-01) records with cross-cadence rclId < 12379000', crossTermSjRcl.length === 0, `found ${crossTermSjRcl.length}: ${crossTermSjRcl.slice(0, 5).join(', ')}`);
check('Hygiene', '0 stale rcl-id-cache.json byCode entries < 12379000', staleCacheByCode.length === 0, `found ${staleCacheByCode.length}`);

// 10. Privacy: zero personal gmail leaks in config/app
check('Hygiene', '0 personal @gmail.com leaks in site.config.json', !/@gmail\.com/i.test(rawCfgStr), 'found @gmail.com in site.config.json');

/* ==========================================================================
   SECTION B: Golden Set & Legal Logic Invariants (via REAL src/app.js)
   ========================================================================== */

// 1. All Golden Set EU procedures exist and are linkConfidence === 'verified'
for (const eid of Object.keys(overrides.eu || {})) {
  const rec = euById.get(eid);
  check('GoldenSet', `EU ${eid} exists & verified`, Boolean(rec && rec.linkConfidence === 'verified'), rec ? `linkConfidence=${rec.linkConfidence}` : 'missing from euById');
}

// 2. Published EU Regulations have act CELEX and euStatus() returns non-empty label != "W Wykazie RM"
const PUBLISHED_EU_REGS = [
  { id: '2022/0396/COD', name: 'PPWR', celex: '32025R0040' },
  { id: '2021/0214/COD', name: 'CBAM', celex: '32023R0956' },
  { id: '2025/0039/COD', name: 'CBAM Omnibus', celex: '32025R2083' },
  { id: '2022/0095/COD', name: 'ESPR', celex: '32024R1781' },
  { id: '2021/0366/COD', name: 'EUDR', celex: '32023R1115' },
  { id: '2020/0353/COD', name: 'Baterie', celex: '32023R1542' },
  { id: '2022/0432/COD', name: 'CLP', celex: '32024R2865' },
  { id: '2022/0272/COD', name: 'CRA', celex: '32024R2847' },
  { id: '2021/0106/COD', name: 'AI Act', celex: '32024R1689' },
  { id: '2020/0266/COD', name: 'DORA', celex: '32022R2554' },
  { id: '2020/0361/COD', name: 'DSA', celex: '32022R2065' },
  { id: '2020/0374/COD', name: 'DMA', celex: '32022R1925' },
];
for (const reg of PUBLISHED_EU_REGS) {
  const rec = euById.get(reg.id);
  const st = rec ? euStatus(rec) : null;
  const stLabel = st?.txt || '';
  check(
    'Legal',
    `Published Reg ${reg.name} (${reg.id}) has CELEX ${reg.celex} & non-empty status != "W Wykazie RM"`,
    Boolean(rec && rec.act === reg.celex && stLabel.length > 0 && !/wykazie rm/i.test(stLabel)),
    rec ? `act=${rec.act}, status="${stLabel}"` : 'missing'
  );
}

// 3. Level-2 delegated/implementing acts minimum coverage for flagship packages
const countLevel2 = (euId) => {
  const e = euById.get(euId);
  if (!e) return 0;
  const celex = e.act || '';
  const seen = new Set();
  for (const a of [...(dataset.secondaryActs || []), ...(dataset.comitology || [])]) {
    if (a.proc === euId || (celex && a.base === celex)) seen.add(a.id);
  }
  return seen.size;
};
const l2Checks = [
  { id: '2020/0266/COD', name: 'DORA', min: 12 },
  { id: '2021/0214/COD', name: 'CBAM', min: 15 },
  { id: '2020/0353/COD', name: 'Baterie', min: 3 },
  { id: '2020/0359/COD', name: 'NIS2', min: 1 },
  { id: '2020/0265/COD', name: 'MiCA', min: 30 },
  { id: '2022/0099/COD', name: 'F-gazy', min: 20 },
];
for (const c of l2Checks) {
  const cnt = countLevel2(c.id);
  check('Legal', `Level-2 acts ${c.name} (${c.id}) >= ${c.min}`, cnt >= c.min, `got ${cnt}`);
}

// 4. Curated Polish cross-register locks & anti-regression guards
const uc100 = wpByNum.get('UC100');
check('GoldenSet', 'UC100 locked to 12401003 & PPWR', Boolean(uc100 && uc100.rclU === 'https://legislacja.rcl.gov.pl/projekt/12401003' && (uc100.eu || []).includes('2022/0396/COD')), uc100 ? `rclU=${uc100.rclU}` : 'missing');

const uc136 = wpByNum.get('UC136');
const sj2277 = sjByNum.get('2277');
check('GoldenSet', 'UC136 & Druk 2277 use 2026 RCL 12405901 (not IX-term 12369201)', Boolean(uc136?.rclU?.endsWith('/12405901') && sj2277?.sn?.rclU?.endsWith('/12405901')), `uc136=${uc136?.rclU}, sj2277=${sj2277?.sn?.rclU}`);

const uc140 = wpByNum.get('UC140');
const sj2693 = sjByNum.get('2693');
check('GoldenSet', 'UC140 & Druk 2693 use 2026 RCL 12406906 (not IX-term 12370650)', Boolean(uc140?.rclU?.endsWith('/12406906') && sj2693?.sn?.rclU?.endsWith('/12406906')), `uc140=${uc140?.rclU}, sj2693=${sj2693?.sn?.rclU}`);

const uc2 = wpByNum.get('UC2');
const sj1424 = sjByNum.get('1424');
check('GoldenSet', 'UC2 & Druk 1424 use 2024 RCL 12382311 (not Accessibility 12379866)', Boolean(uc2?.rclU?.endsWith('/12382311') && sj1424?.sn?.rclU?.endsWith('/12382311')), `uc2=${uc2?.rclU}, sj1424=${sj1424?.sn?.rclU}`);

const uc131 = wpByNum.get('UC131');
const sj2064 = sjByNum.get('2064');
check('GoldenSet', 'UC131 & Druk 2064 use 2025 RCL 12405051 (not IX-term 12364812)', Boolean(uc131?.rclU?.endsWith('/12405051') && sj2064?.sn?.rclU?.endsWith('/12405051')), `uc131=${uc131?.rclU}, sj2064=${sj2064?.sn?.rclU}`);

const aiAct = euById.get('2021/0106/COD');
check('GoldenSet', 'AI Act does NOT link false-positive Druk 1241 (mObywatel)', Boolean(aiAct && !(aiAct.sj || []).includes('1241')), `sj=${JSON.stringify(aiAct?.sj)}`);

// 4b. All 4 Sector Radars structural integrity + hero media presence
for (const slug of ['przemysl', 'cyber', 'esg', 'finanse']) {
  const rd = getRadarData(slug);
  const nonBillLeak = (rd.plBills || []).filter(i => i.kind === 'sejm' && !polishActKind(i.raw).isBill);
  const pastDl = (rd.deadlines || []).filter(dl => dl.d && dl.d < DATA_DATE);
  check('Radars', `Radar ${slug}: euTech>=10, plBills>=5, signals>=2, deadlines>=3, guidance>=4, changelog>=5`, Boolean(
    rd.euTech.length >= 10 &&
    rd.plBills.length >= 5 &&
    rd.signals.length >= 2 &&
    rd.deadlines.length >= 3 &&
    rd.guidance.length >= 4 &&
    rd.changelog.length >= 5
  ), `eu=${rd.euTech.length}, pl=${rd.plBills.length}, sig=${rd.signals.length}, dl=${rd.deadlines.length}, guid=${rd.guidance.length}, ch=${rd.changelog.length}`);
  check('Radars', `Radar ${slug}: 0 non-bill Sejm leaks & 0 past deadlines`, nonBillLeak.length === 0 && pastDl.length === 0, `nonBills=${nonBillLeak.length}, pastDl=${pastDl.length}`);
}

const heroMp4 = path.join(ROOT, 'src', 'media', 'hero-eu.mp4');
const heroPoster = path.join(ROOT, 'src', 'media', 'hero-eu-poster.jpg');
check('Media', 'Hero EU video & poster exist and are non-empty', Boolean(
  fs.existsSync(heroMp4) && fs.statSync(heroMp4).size > 200000 &&
  fs.existsSync(heroPoster) && fs.statSync(heroPoster).size > 15000
), `mp4=${fs.existsSync(heroMp4) ? fs.statSync(heroMp4).size : 0}B`);

// Zero MP/ or non-bill leaked into any EU procedure's `sj` array
const leakedNonBills = [];
for (const e of dataset.eu || []) {
  for (const sn of e.sj || []) {
    const s = sjByNum.get(sn);
    if (!s) continue;
    if (!polishActKind(s).isBill || /^MP\//i.test(s.eli || '')) {
      leakedNonBills.push(`${e.id}->sj:${sn}(eli=${s.eli || ''})`);
    }
  }
}
check('Legal', '0 non-bills or MP/ resolutions linked in eu.sj', leakedNonBills.length === 0, leakedNonBills.slice(0, 5).join(', '));

// 5. wplipKind splits U* (7 steps / bill), R* (4 steps / reg), I* (3 steps / other)
const sampleU = (dataset.wplip || []).find(w => /^U[CD]/i.test(w.n));
const sampleR = (dataset.wplip || []).find(w => /^R[CD]/i.test(w.n));
const sampleI = (dataset.wplip || []).find(w => /^I[CD]/i.test(w.n));
check('Legal', 'wplipKind(U*) -> bill (7-step track)', sampleU && wplipKind(sampleU).kind === 'bill', `sample=${sampleU?.n} kind=${sampleU ? wplipKind(sampleU).kind : 'none'}`);
check('Legal', 'wplipKind(R*) -> reg (4-step track)', sampleR && wplipKind(sampleR).kind === 'reg', `sample=${sampleR?.n} kind=${sampleR ? wplipKind(sampleR).kind : 'none'}`);
check('Legal', 'wplipKind(I*) -> other (3-step track)', sampleI && wplipKind(sampleI).kind === 'other', `sample=${sampleI?.n} kind=${sampleI ? wplipKind(sampleI).kind : 'none'}`);

// 6. editorial-signals.json summaries pass truncSentences(..., 330) with clean sentence endings & balanced quotes
for (const sig of signals || []) {
  const out = truncSentences(sig.summary || '', 330);
  const cleanEnd = /[.!?]$/.test(out) && !out.endsWith('…');
  const openQ = (out.match(/„/g) || []).length;
  const closeQ = (out.match(/”/g) || []).length;
  check(
    'Signals',
    `Signal ${sig.id} truncSentences(330) ends cleanly with balanced quotes`,
    Boolean(out.length > 40 && cleanEnd && openQ === closeQ),
    `len=${out.length}, tail="${out.slice(-30)}", quotes=${openQ}/${closeQ}`
  );
}

/* ==========================================================================
   SECTION C: 44 runSearch Regression Assertions (REAL src/app.js)
   ========================================================================== */
const SEARCH_TESTS = [
  // Flagship EU acronyms (Top 1 / Top 2)
  { q: 'PPWR', maxRank: 1, match: it => it.uid === 'eu:2022/0396/COD' },
  { q: 'ROP', maxRank: 2, match: it => it.uid === 'wp:UC100' || it.uid === 'eu:2022/0396/COD' },
  { q: 'CBAM', maxRank: 1, match: it => it.uid === 'eu:2021/0214/COD' },
  { q: 'ESPR', maxRank: 1, match: it => it.uid === 'eu:2022/0095/COD' },
  { q: 'EUDR', maxRank: 1, match: it => it.uid === 'eu:2021/0366/COD' },
  { q: 'REACH', maxRank: 2, match: it => /reach|1907\/2006|32006r1907|chemikali/i.test(`${it.title || ''} ${it.titleEn || ''} ${it.code || ''} ${it.raw?.base || ''}`) },
  { q: 'CLP', maxRank: 2, match: it => it.uid === 'eu:2022/0432/COD' },
  { q: 'Baterie', maxRank: 2, match: it => it.uid === 'eu:2020/0353/COD' },
  { q: 'CRA', maxRank: 1, match: it => it.uid === 'eu:2022/0272/COD' },
  { q: 'AI Act', maxRank: 1, match: it => it.uid === 'eu:2021/0106/COD' },
  { q: 'NIS2', maxRank: 1, match: it => it.uid === 'eu:2020/0359/COD' },
  { q: 'NIS 2', maxRank: 1, match: it => it.uid === 'eu:2020/0359/COD' },
  { q: 'KSC', maxRank: 2, match: it => it.uid === 'sejm:1955' || it.uid === 'wp:UC32' || it.uid === 'eu:2020/0359/COD' },
  { q: 'DORA', maxRank: 1, match: it => it.uid === 'eu:2020/0266/COD' },
  { q: 'CER', maxRank: 2, match: it => it.uid === 'eu:2020/0365/COD' },
  { q: 'DSA', maxRank: 1, match: it => it.uid === 'eu:2020/0361/COD' },
  { q: 'DMA', maxRank: 1, match: it => it.uid === 'eu:2020/0374/COD' },

  // ESG & Energia + Finanse & Płatności flagship acronyms
  { q: 'CSRD', maxRank: 1, match: it => it.uid === 'eu:2021/0104/COD' },
  { q: 'CSDDD', maxRank: 1, match: it => it.uid === 'eu:2022/0051/COD' },
  { q: 'EPBD', maxRank: 1, match: it => it.uid === 'eu:2021/0426/COD' },
  { q: 'ETS', maxRank: 2, match: it => it.uid === 'eu:2021/0211/COD' },
  { q: 'MiCA', maxRank: 1, match: it => it.uid === 'eu:2020/0265/COD' },
  { q: 'AMLR', maxRank: 1, match: it => it.uid === 'eu:2021/0239/COD' },
  { q: 'AMLA', maxRank: 1, match: it => it.uid === 'eu:2021/0240/COD' },
  { q: 'PSD3', maxRank: 1, match: it => it.uid === 'eu:2023/0209/COD' },
  { q: 'CRR3', maxRank: 1, match: it => it.uid === 'eu:2021/0342/COD' },

  // Exact official EU act numbers (slash notation)
  { q: '2024/2847', maxRank: 1, match: it => it.uid === 'eu:2022/0272/COD' },
  { q: '2023/1542', maxRank: 1, match: it => it.uid === 'eu:2020/0353/COD' },
  { q: '2025/40', maxRank: 1, match: it => it.uid === 'eu:2022/0396/COD' },
  { q: '2024/1689', maxRank: 1, match: it => it.uid === 'eu:2021/0106/COD' },
  { q: '2022/2555', maxRank: 1, match: it => it.uid === 'eu:2020/0359/COD' },
  { q: '2023/956', maxRank: 1, match: it => it.uid === 'eu:2021/0214/COD' },
  { q: '2023/1114', maxRank: 1, match: it => it.uid === 'eu:2020/0265/COD' },

  // Exact Polish registry codes (with and without spaces/prefixes)
  { q: 'UC100', maxRank: 1, match: it => it.uid === 'wp:UC100' },
  { q: 'uc 100', maxRank: 1, match: it => it.uid === 'wp:UC100' },
  { q: 'UC71', maxRank: 1, match: it => it.uid === 'wp:UC71' },
  { q: 'UC155', maxRank: 1, match: it => it.uid === 'wp:UC155' },
  { q: 'Druk 1955', maxRank: 1, match: it => it.uid === 'sejm:1955' },
  { q: 'Druk 3261', maxRank: 1, match: it => it.uid === 'sejm:3261' },
  { q: '3444', maxRank: 1, match: it => it.uid === 'sejm:3444' },

  // Polish & English domain queries
  { q: 'F-gazy', maxRank: 2, match: it => it.uid === 'eu:2022/0099/COD' || /fluorowan|f-gaz/i.test(`${it.title || ''} ${it.titleEn || ''}`) },
  { q: 'wylesiania', maxRank: 2, match: it => it.uid === 'eu:2021/0366/COD' },
  { q: 'cyberbezpieczeństwo', maxRank: 2, match: it => ['eu:2020/0359/COD', 'sejm:1955', 'wp:UC32', 'eu:2022/0272/COD'].includes(it.uid) },
  { q: 'Circular Economy Act', maxRank: 1, match: it => it.uid === 'eu:2026/0399/COD' },
  { q: 'Omnibus', maxRank: 2, match: it => ['eu:2025/0045/COD', 'eu:2025/0395/COD', 'eu:2025/0039/COD'].includes(it.uid) },
  { q: 'maszynowe', maxRank: 3, match: it => /maszyn|machinery/i.test(`${it.title || ''} ${it.titleEn || ''}`) },
];

for (const tc of SEARCH_TESTS) {
  const res = runSearch({ q: tc.q, scope: 'all', sort: 'auto' });
  const items = Array.isArray(res) ? res.map(r => r.it) : [];
  const top = items.slice(0, tc.maxRank);
  const hit = top.some(tc.match);
  const topSummary = items.slice(0, 3).map(x => x.uid).join(', ') || '(empty)';
  check('Search', `"${tc.q}" hits Top ${tc.maxRank}`, hit, `got Top 3: [${topSummary}]`);
  check('Search', `"${tc.q}" has no false typo correction`, !res.correctedQuery, `correctedQuery="${res.correctedQuery}"`);
}

// Fuzzy anti-hallucination, Polish stemmer (-ość & -owe), full-word highlighting, vSearch reset & vWplip provenance
for (const qNoFuzzy of ['NZIA', 'GPSR', 'vulnerability', 'vulnerabilities', 'podatności', 'podatność', 'QWXZ']) {
  const res = runSearch({ q: qNoFuzzy, scope: 'all', sort: 'auto' });
  check('Search', `No hallucinated fuzzy rewrite for "${qNoFuzzy}"`, !res.correctedQuery, `correctedQuery="${res.correctedQuery}"`);
}
check('Search', '"NZIA" hits Net-Zero Industry Act (2023/0081/COD)', runSearch({ q: 'NZIA', scope: 'all', sort: 'auto' }).slice(0, 2).some(r => r.it.uid === 'eu:2023/0081/COD'), 'NZIA missing from Top 2');
check('Search', '"GPSR" hits General Product Safety Reg (2021/0170/COD)', runSearch({ q: 'GPSR', scope: 'all', sort: 'auto' }).slice(0, 2).some(r => r.it.uid === 'eu:2021/0170/COD'), 'GPSR missing from Top 2');
check('Search', 'plStem("podatnosci") preserves -osc stem ("podatnosc")', plStem('podatnosci') === 'podatnosc' && plStem('podatnosc') === 'podatnosc', `got "${plStem('podatnosci')}" / "${plStem('podatnosc')}"`);
check('Search', 'plStem("maszynowe") strips -owe ("maszyn")', plStem('maszynowe') === 'maszyn' && plStem('maszynowych') === 'maszyn', `got "${plStem('maszynowe')}" / "${plStem('maszynowych')}"`);
{
  const podRes = runSearch({ q: 'podatności', scope: 'all', sort: 'auto' });
  const topTitle = podRes[0]?.it?.title || '';
  const hitsCyber = podRes.slice(0, 3).some(r => ['eu:2022/0272/COD', 'eu:2020/0359/COD', 'sejm:1955', 'wp:UC32'].includes(r.it.uid) || /cyber/i.test(r.it.title || ''));
  check('Search', '"podatności" hits CRA/NIS2/cyber acts (NOT płatności/podatników)', podRes.length > 0 && !podRes.correctedQuery && hitsCyber && !/płatnoś|płatnicz|podatnik/i.test(topTitle), `len=${podRes.length}, corr="${podRes.correctedQuery}", top="${topTitle.slice(0, 80)}"`);
}
{
  const vulnRes = runSearch({ q: 'vulnerability', scope: 'all', sort: 'auto' });
  const hitsCyber = vulnRes.slice(0, 3).some(r => ['eu:2022/0272/COD', 'eu:2020/0359/COD'].includes(r.it.uid));
  check('Search', '"vulnerability" hits CRA/NIS2 without fuzzy hallucination', vulnRes.length > 0 && !vulnRes.correctedQuery && hitsCyber, `len=${vulnRes.length}, corr="${vulnRes.correctedQuery}"`);
}
{
  const ranges = findMatchRanges('opakowań i odpadów', ['opa']);
  check('Search', 'findMatchRanges extends prefix highlight to full word (no [opa] kowań split)', ranges.length === 1 && ranges[0][0] === 0 && ranges[0][1] === 8, `ranges=${JSON.stringify(ranges)}`);
}
{
  Object.assign(searchState, { q: 'cbam', scope: 'eu', stage: 'open', actType: 'reg', year: '2025', sort: 'oldest', org: 'MKiŚ', dg: 'TAXUD' });
  vSearch('');
  check('Search', 'vSearch("") resets entire searchState cleanly', Boolean(
    searchState.q === '' && searchState.scope === 'all' && searchState.stage === '' &&
    searchState.actType === '' && searchState.year === '' && searchState.sort === 'newest' &&
    searchState.org === '' && searchState.dg === ''
  ), JSON.stringify(searchState));
}
{
  const unvWp = (dataset.wplip || []).find(w => w.rclU && !w.rclVerified && !w.sj);
  if (unvWp) {
    const html = vWplip(unvWp.n);
    const hasHeu = /Dokumentacja rządowa i OSR w RCL[\s\S]{0,220}prov-pill heuristic/.test(html);
    check('Provenance', `vWplip(${unvWp.n}) with unverified rclU renders heuristic pill (not verified)`, hasHeu, `unvWp=${unvWp.n}, rclVerified=${unvWp.rclVerified}`);
  }
  const uc100Html = vWplip('UC100');
  check('Provenance', 'vWplip(UC100) with verified rclU renders verified pill', /Dokumentacja rządowa i OSR w RCL[\s\S]{0,220}prov-pill verified/.test(uc100Html), 'UC100 RCL provenance missing verified pill');
}

// Core Search v3 regressions: B2B concept graph, 3-char prefixes, min/guid indexing, enStem, RegDel consults, banners & nav order
const V3_CONCEPT_TESTS = [
  { q: 'cba', maxRank: 1, match: it => it.uid === 'eu:2021/0214/COD', concept: 'cbam' },
  { q: 'ppw', maxRank: 1, match: it => it.uid === 'eu:2022/0396/COD', concept: 'ppwr' },
  { q: 'f-g', maxRank: 2, match: it => it.uid === 'eu:2022/0099/COD', concept: 'fgazy' },
  { q: 'mac', maxRank: 1, match: it => it.uid === 'eu:2021/0105/COD', concept: 'maszyny' },
  { q: 'rea', maxRank: 2, match: it => it.uid === 'sec:32025R1988' || it.uid === 'eu:2023/0373/COD', concept: 'reach' },
  { q: 'PFAS', maxRank: 2, match: it => it.uid === 'sec:32025R1988' || it.uid === 'sec:32024R2462', concept: 'reach' },
  { q: 'PLD', maxRank: 1, match: it => it.uid === 'eu:2022/0302/COD', concept: 'pld' },
  { q: 'CPR', maxRank: 1, match: it => it.uid === 'eu:2022/0094/COD', concept: 'cpr' },
  { q: 'CRMA', maxRank: 1, match: it => it.uid === 'eu:2023/0079/COD', concept: 'crma' },
  { q: 'ELV', maxRank: 1, match: it => it.uid === 'eu:2023/0284/COD', concept: 'elv' },
  { q: 'prawo do naprawy', maxRank: 1, match: it => it.uid === 'eu:2023/0083/COD', concept: 'r2r' },
  { q: 'green claims', maxRank: 2, match: it => it.uid === 'eu:2023/0085/COD' || it.uid === 'eu:2022/0092/COD', concept: 'green_claims' },
  { q: 'e-IDAS', maxRank: 1, match: it => it.uid === 'eu:2021/0136/COD', concept: 'eidas' },
  { q: 'cyfrowy paszport produktu', maxRank: 1, match: it => it.uid === 'eu:2022/0095/COD', concept: 'espr' },
  { q: 'ślad węglowy', maxRank: 2, match: it => ['eu:2021/0214/COD', 'eu:2020/0353/COD', 'eu:2022/0095/COD'].includes(it.uid), concept: 'carbon_footprint' },
  { q: 'system kaucyjny', maxRank: 2, match: it => ['wp:UC100', 'sejm:760', 'wp:UD45'].includes(it.uid), concept: 'kaucja' },
  { q: 'nis', maxRank: 2, match: it => it.uid === 'eu:2020/0359/COD' || it.uid === 'sejm:1955', concept: 'nis2' },
];
for (const tc of V3_CONCEPT_TESTS) {
  const res = runSearch({ q: tc.q, scope: 'all', sort: 'relevance' });
  const top = res.slice(0, tc.maxRank).map(r => r.it);
  check('SearchV3', `"${tc.q}" -> Top ${tc.maxRank} & concept=${tc.concept}`, top.some(tc.match) && res.concept?.id === tc.concept, `concept=${res.concept?.id}, top=[${top.map(x => x.uid).join(', ')}]`);
}
check('SearchV3', 'enStem("vulnerability") === enStem("vulnerabilities")', enStem('vulnerability') === 'vulnerabilit' && enStem('vulnerabilities') === 'vulnerabilit', `got ${enStem('vulnerability')} / ${enStem('vulnerabilities')}`);
{
  const ucRes = runSearch({ q: 'uc 100', scope: 'all', sort: 'relevance' });
  check('SearchV3', '"uc 100" returns <= 5 precise hits with wp:UC100 #1', ucRes.length > 0 && ucRes.length <= 5 && ucRes[0].it.uid === 'wp:UC100', `len=${ucRes.length}, top=${ucRes[0]?.it?.uid}`);
  const niRes = runSearch({ q: 'ni', scope: 'all', sort: 'relevance' });
  check('SearchV3', '"ni" keeps NIS2/Druk 1955 in Top 3', niRes.slice(0, 3).some(r => r.it.uid === 'eu:2020/0359/COD') && niRes.slice(0, 3).some(r => r.it.uid === 'sejm:1955'), `top3=[${niRes.slice(0, 3).map(r => r.it.uid).join(', ')}]`);
  const rdRes = runSearch({ q: 'RD236', scope: 'all', sort: 'relevance' });
  check('SearchV3', '"RD236" returns both WPLiP and ministerial MC draft', rdRes.some(r => r.it.uid === 'wp:RD236') && rdRes.some(r => r.it.kind === 'min'), `uids=[${rdRes.map(r => r.it.uid).join(', ')}]`);
  const enisaRes = runSearch({ q: 'ENISA', scope: 'all', sort: 'relevance' });
  check('SearchV3', '"ENISA" ranks EU agency guidance at #1', enisaRes.length > 0 && enisaRes[0].it.kind === 'guid', `top=${enisaRes[0]?.it?.uid}`);
  const refRes = runSearch({ scope: 'ref' });
  check('SearchV3', 'scope="ref" indexes all D.ministerial + D.guidance items', refRes.length === ((dataset.ministerial || []).length + (dataset.guidance || []).length) && refRes.length >= 50, `got ${refRes.length}`);
  const regConsult = ALL.filter(a => a.kind === 'sec' && a.stageKey === 'consult').length;
  check('SearchV3', 'Open RegDel DA_PUBLIC_FEEDBACK consultations indexed under stage=consult', regConsult > 0, `regConsult=${regConsult}`);
  const ppwrBanner = renderConceptBanner(runSearch({ q: 'PPWR', sort: 'relevance' }).concept, false);
  check('SearchV3', 'renderConceptBanner("PPWR") renders EU act, Polish UC/Druk & Radar link', /concept-banner/.test(ppwrBanner) && /2022\/0396\/COD/.test(ppwrBanner) && /radar\/przemysl/.test(ppwrBanner), 'banner missing expected links');
  const buildSrc = fs.readFileSync(path.join(ROOT, 'scripts', 'build.mjs'), 'utf8');
  const navStart = buildSrc.indexOf('data-r=""');
  const navSearch = buildSrc.indexOf('data-r="projekty"');
  const navPrzemysl = buildSrc.indexOf('data-r="radar/przemysl"');
  check('UI', 'Top nav places Wyszukiwarka 2nd right after Start', navStart > 0 && navSearch > navStart && navPrzemysl > navSearch, `positions: start=${navStart}, search=${navSearch}, przemysl=${navPrzemysl}`);
  const eu265Html = vEU('2026/0265/COD');
  check('UI', 'EU 2026/0265/COD Step 1 Konsultacje KE is done (not cur) when Step 2 Wniosek KE is done', /pstep done clickable"[^>]*aria-label="Etap 1: Konsultacje KE/.test(eu265Html) && /path-legend/.test(eu265Html) && /PE i Rada pracują równolegle/.test(eu265Html), 'Step 1 state or legend missing on 2026/0265/COD');
  const sj3146Html = vSejm('3146');
  check('UI', 'Sejm 3146 moves long procedural note to .track-subnote (zero .track-head collision)', /class="track-subnote">Rozdz\. 5a/.test(sj3146Html) && !/class="track-note">Rozdz\. 5a/.test(sj3146Html), 'Sejm 3146 track-subnote missing');
  check('UI', 'formatProseSentence capitalizes Polish prose & preserves eIDAS', formatProseSentence('projekt dotyczy zmian w ustawie') === 'Projekt dotyczy zmian w ustawie.' && formatProseSentence('środki ochrony') === 'Środki ochrony' && formatProseSentence('eIDAS 2.0 dotyczy portfela tożsamości').startsWith('eIDAS'), 'formatProseSentence mismatch');
  const sj2722Html = vSejm('2722');
  check('UI', 'Sejm 2722 W skrócie starts with capital letter (Projekt dotyczy…)', /id="sj-desc"><p[^>]*>Projekt dotyczy poprawy/.test(sj2722Html), 'Sejm 2722 description still lowercase');
  const eu357Html = vEU('2026/0357/COD');
  check('UI', 'EU 2026/0357/COD Procedura card displays concise COD · zwykła procedura without clipping redundancy', /title="COD · zwykła procedura">COD · zwykła procedura<\/div>/.test(eu357Html), 'EU Procedura card text unexpected');

  // v6.1 Audit Package & 4-column Search Table regressions
  const appSrc = fs.readFileSync(path.join(ROOT, 'src', 'app.js'), 'utf8');
  check('v6.1', 'src/app.js never emits forbidden RCL search fallback /lista?number= or rclSearchUrl', !/\/lista\?number=|function\s+rclSearchUrl/.test(appSrc), 'Found /lista?number= or rclSearchUrl in src/app.js');

  const sj2865Html = vSejm('2865');
  check('v6.1', 'Sejm 2865 contains zero /lista?number= RCL search links', !/lista\?number=/.test(sj2865Html), 'Found /lista?number= on #/sejm/2865');

  const sj2599Html = vSejm('2599');
  check('v6.1', 'Sejm 2599 (ratification without WPLiP/RCL) marks Steps 1–2 as na and links active Senat to 2599_u.htm', Boolean(
    /pstep na\b[^"]*"[^>]*aria-label="Etap 1: Wykaz RM/.test(sj2599Html) &&
    /pstep na\b[^"]*"[^>]*aria-label="Etap 2: Konsultacje i RCL/.test(sj2599Html) &&
    /pstep cur clickable"[^>]*aria-label="Etap 5: Senat[\s\S]{0,400}2599_u\.htm/.test(sj2599Html)
  ), 'Sejm 2599 ratification na steps or Senat cur link mismatch');

  const sj2644Html = vSejm('2644');
  const sj1889Html = vSejm('1889');
  check('v6.1', 'Sejm 2644 (veto) & 1889 (pingPong) place id="sj-foot" on .atoz-foot with single .pingpong-note', Boolean(
    /<div class="atoz-foot" id="sj-foot">/.test(sj2644Html) &&
    (sj2644Html.match(/class="pingpong-note"/g) || []).length === 1 &&
    /<div class="atoz-foot" id="sj-foot">/.test(sj1889Html) &&
    (sj1889Html.match(/class="pingpong-note"/g) || []).length === 1
  ), 'sj-foot wrapper or pingpong-note count mismatch');

  const sj3261Html = vSejm('3261');
  check('v6.1', 'Sejm 3261 (accepted Senate amendments) renders dual Najnowsza wersja links + RCL Dz.U. disclaimer & clean Prezydent step (no Sejm committee report)', Boolean(
    /id="sj-curtext"[\s\S]{0,1200}3261_u\.htm[\s\S]{0,600}druk\.xsp\?nr=3434/.test(sj3261Html) &&
    /nie zawiera późniejszych poprawek Senatu/.test(sj3261Html) &&
    !/aria-label="Etap 6: Prezydent[\s\S]{0,450}druk\.xsp\?nr=3434/.test(sj3261Html)
  ), 'Sejm 3261 curtext or clean Prezydent step mismatch');

  const sj2869Html = vSejm('2869');
  check('UX-v7.1', 'Sejm 2869 links Step 6 Prezydent to official KPRP PDF (compact label KPRP (PDF)) and lists KPRP PDF in Dokumenty', Boolean(
    /aria-label="Etap 6: Prezydent[\s\S]{0,450}prezydent\.pl\/storage\/file\/.+\.pdf[\s\S]{0,120}KPRP \(PDF\)/.test(sj2869Html) &&
    /Informacja KPRP o podpisanej ustawie \(PDF\)/.test(sj2869Html)
  ), 'Sejm 2869 missing KPRP PDF link on Step 6 Prezydent or Dokumenty');

  const sj3444Html = vSejm('3444');
  const sj3444StepHrefs = [...sj3444Html.matchAll(/class="plink" href="([^"]+)"/g)].map(m => m[1]);
  check('v6.1', 'Sejm 3444 (no Senate amendments) links Prezydent cur step to 3444_u.htm with 0 duplicate step hrefs', Boolean(
    /aria-label="Etap 6: Prezydent[\s\S]{0,450}3444_u\.htm/.test(sj3444Html) &&
    sj3444StepHrefs.length === new Set(sj3444StepHrefs).size
  ), `hrefs=${JSON.stringify(sj3444StepHrefs)}`);

  const wpUc100Html = vWplip('UC100');
  const wpUc176Html = vWplip('UC176');
  check('v6.1', 'WPLiP UC100 & UC176 surface active RCL stage katalog URL in Aktualna treść', Boolean(
    /curtext-bar[\s\S]{0,900}\/projekt\/12401003\/katalog\//.test(wpUc100Html) &&
    /curtext-bar[\s\S]{0,900}\/projekt\/12418163\/katalog\//.test(wpUc176Html)
  ), 'UC100/UC176 active RCL katalog missing');

  const eu395Rec = euById.get('2025/0395/COD');
  const eu847Rec = euById.get('2025/0847/COD');
  const eu395Html = vEU('2025/0395/COD');
  const eu847Html = vEU('2025/0847/COD');
  const eu395Pub = Boolean(eu395Rec?.act || (eu395Rec?.ev || []).some(([, c]) => c === 'PUB_OJ'));
  const eu847Signed = Boolean(eu847Rec?.act || (eu847Rec?.ev || []).some(([, c]) => /SIGN_byEP_CONSIL|PUB_OJ/.test(c)));
  check('v6.1', 'EU 2025/0395/COD & 2025/0847/COD link Trilogi to Consilium Public Register & non-empty cur steps', Boolean(
    /public-register-search\/\?DocumentNumber=16323%2F26/.test(eu395Html) &&
    !/Tekst poroz\. \(PDF\)/.test(eu395Html) &&
    (eu395Pub
      ? /pstep done clickable"[^>]*aria-label="Etap 7: Dz\.Urz\. UE/.test(eu395Html)
      : /pstep cur clickable"[^>]*aria-label="Etap 7: Dz\.Urz\. UE/.test(eu395Html)) &&
    /public-register-search\/\?DocumentNumber=17259%2F26/.test(eu847Html) &&
    (eu847Signed
      ? /pstep done[^"]*"[^>]*aria-label="Etap 6: Przyjęcie formalne/.test(eu847Html)
      : /pstep cur clickable"[^>]*aria-label="Etap 6: Przyjęcie formalne/.test(eu847Html))
  ), `Consilium Register or active cur link mismatch on 2025/0395/COD (tdoc=${eu395Rec?.tdoc}, pub=${eu395Pub}) or 2025/0847/COD (tdoc=${eu847Rec?.tdoc}, signed=${eu847Signed})`);

  const euPpwrHtml = vEU('2022/0396/COD');
  check('v6.1', 'EU 2022/0396/COD (PPWR) links Step 3 Parlament UE to CELLAR EP adopted text (52024AP0318)', Boolean(
    /aria-label="Etap 3: Parlament UE[\s\S]{0,450}CELEX:52024AP0318/.test(euPpwrHtml) &&
    /id="eu-curtext"[\s\S]{0,900}CELEX:32025R0040/.test(euPpwrHtml)
  ), 'PPWR epAp or Aktualna treść missing');

  const regdel3162Html = vSecondaryAct('regdel-3162');
  check('v6.1', 'RegDel #3162 links Step 2 Konsultacje (cur) & Aktualna treść to Have Your Say #19515', Boolean(
    /pstep cur clickable"[^>]*aria-label="Etap 2: Konsultacje[\s\S]{0,450}initiatives\/19515_pl/.test(regdel3162Html) &&
    /curtext-bar[\s\S]{0,900}initiatives\/19515_pl/.test(regdel3162Html)
  ), 'regdel-3162 Have Your Say #19515 link missing');

  const searchHtml = vSearch('');
  check('v6.1', 'Wyszukiwarka #q-head renders 4 aligned columns (Typ, Sprawa, Aktualny etap, Obserwuj)', /id="q-head"><span>Typ dokumentu<\/span><span>Sprawa<\/span><span>Aktualny etap<\/span><span>Obserwuj<\/span><\/div>/.test(searchHtml), '#q-head 4-col header missing');

  // v6.2: Unified Przepisy subbar across all 4 Radars + 3-page Executive PDF + zero trailing arrow in Wyszukiwarka
  for (const slug of ['przemysl', 'cyber', 'esg', 'finanse']) {
    const rHtml = vRadar(slug, '');
    check('v6.2', `Radar ${slug}: renders unified Przepisy subbar [7 dni | 30 dni | 90 dni | Wszystkie]`, Boolean(
      /class="radar-subbar"/.test(rHtml) &&
      /data-days="7"/.test(rHtml) &&
      /data-days="30"/.test(rHtml) &&
      /data-days="90"/.test(rHtml) &&
      /data-days="0"/.test(rHtml)
    ), `missing unified subbar on radar ${slug}`);

    const bHtml = vBrief(slug, '');
    const pageCount = (bHtml.match(/<section class="brief-page"/g) || []).length;
    check('v6.2', `Brief ${slug}: renders 3-page A4 Executive deck with direct PDF download link`, Boolean(
      pageCount === 3 &&
      new RegExp(`href="\\./pdf/signa-raport-${slug}\\.pdf"`).test(bHtml) &&
      !/brief-sheet compact/.test(bHtml)
    ), `pages=${pageCount}`);
  }
  const appSrc2 = fs.readFileSync(path.join(ROOT, 'src', 'app.js'), 'utf8');
  check('v6.2', 'vRadar uses renderPeriodSubbar consistently on Zmiany, UE and Polska tabs', (appSrc2.match(/renderPeriodSubbar\(/g) || []).length >= 4, 'renderPeriodSubbar not called on all 3 tabs');

  // v7: Faceted Search, ALL index accuracy, Konsultacje/Kalendarz/Opóźnienia & 4 Radars filter parity
  const validActTypes = new Set(['dir', 'reg', 'dec', 'del', 'impl', 'guidance', 'pl_bill', 'pl_reg', 'pl_other']);
  const orphanActTypes = ALL.filter(a => !validActTypes.has(a.actTypeKey));
  check('v7', '100% of ALL records map to an explicit Rodzaj (#f-type) option (0% orphans)', orphanActTypes.length === 0, `orphans=${orphanActTypes.length} (${orphanActTypes.slice(0, 5).map(a => `${a.uid}:${a.actTypeKey}`).join(', ')})`);

  const wpUc101 = ALL.find(a => a.uid === 'wp:UC101');
  const wpUc155 = ALL.find(a => a.uid === 'wp:UC155');
  check('v7', 'WPLiP UC101 syncs live Sejm stage (pl_prez) & status from linked Druk 3444', Boolean(wpUc101 && wpUc101.stageKey === 'pl_prez' && wpUc101.open && /Prezydent/i.test(wpUc101.stTxt)), wpUc101 ? `${wpUc101.stageKey}|${wpUc101.open}|${wpUc101.stTxt}` : 'missing wp:UC101');
  check('v7', 'WPLiP UC155 syncs live Sejm status (published/Podpisana) from linked Druk 3261', Boolean(wpUc155 && wpUc155.stageKey === 'published' && /Podpisana|Ustawa/i.test(wpUc155.stTxt)), wpUc155 ? `${wpUc155.stageKey}|${wpUc155.open}|${wpUc155.stTxt}` : 'missing wp:UC155');

  const euOjOpen = ALL.filter(a => a.kind === 'eu' && a.raw?.act && a.open && a.stageKey === 'vacatio');
  const vacatioRes = runSearch({ stage: 'vacatio' });
  check('v7', 'Published EU acts in vacatio legis have stageKey=vacatio & open=false (0 polluted open drafts)', euOjOpen.length === 0 && vacatioRes.length > 0, `euOjOpen=${euOjOpen.length}, vacatio=${vacatioRes.length}`);

  const activeOpenConsultCnt = (dataset.openConsultations || []).filter(o => o.end && o.end >= TODAY).length;
  const consultRes = runSearch({ stage: 'consult' });
  check('v7', `stage="consult" covers all ${activeOpenConsultCnt} live open Have Your Say consultations`, consultRes.length >= activeOpenConsultCnt, `got ${consultRes.length}, expected >= ${activeOpenConsultCnt}`);

  const euAllDel = runSearch({ scope: 'eu_all', actType: 'del' });
  check('v7', 'scope="eu_all" + actType="del" returns delegated acts (>250, not 0)', euAllDel.length > 250, `got ${euAllDel.length}`);

  const topicCbam = runSearch({ topic: 'concept:cbam' });
  check('v7', 'topic="concept:cbam" returns EU CBAM, Level-2 acts & Polish Druk 1855/UC38', Boolean(
    topicCbam.some(r => r.it.uid === 'eu:2021/0214/COD') &&
    topicCbam.some(r => r.it.kind === 'sec') &&
    topicCbam.some(r => r.it.uid === 'sejm:1855' || r.it.uid === 'wp:UC38')
  ), `uids=${topicCbam.slice(0, 8).map(r => r.it.uid).join(',')}`);

  const topicIndustry = runSearch({ topic: 'sector:przemysl' });
  check('v7', 'topic="sector:przemysl" returns rich cross-register industrial corpus (>100)', topicIndustry.length > 100, `got ${topicIndustry.length}`);

  const ongoingYr = runSearch({ year: 'ongoing' });
  const guidOngoing = ongoingYr.filter(r => r.it.kind === 'guid').length;
  check('v7', 'year="ongoing" includes undated EU guidance & ministerial items', ongoingYr.length >= 25 && guidOngoing >= 20, `ongoing=${ongoingYr.length}, guid=${guidOngoing}`);

  const secEuPl = ALL.filter(a => a.kind === 'sec' && a.hasEuPlLink).length;
  check('v7', 'Level-2 (sec) acts inherit hasEuPlLink from Polish-implemented base EU acts', secEuPl > 100, `secEuPl=${secEuPl}`);

  const facetSejm = computeFacetCounts(ALL, { q: '', topic: '', scope: 'sejm', stage: '', actType: '', year: '', org: '', dg: '' });
  check('v7', 'computeFacetCounts disables impossible EU stages on scope="sejm" while preserving PL counts', Boolean(
    facetSejm.stage.eu_work === 0 &&
    facetSejm.stage.eu_trilogue === 0 &&
    facetSejm.stage.pl_sejm > 0 &&
    facetSejm.actType.del === 0 &&
    facetSejm.actType.pl_bill > 0 &&
    facetSejm.actType.pl_other > 0
  ), `eu_work=${facetSejm.stage.eu_work}, pl_sejm=${facetSejm.stage.pl_sejm}, pl_other=${facetSejm.actType.pl_other}`);

  const searchHtmlV7 = vSearch('');
  const filterPanelEndIdx = searchHtmlV7.indexOf('</section>');
  const sortBarIdx = searchHtmlV7.indexOf('class="sort-bar"');
  const sortSelIdx = searchHtmlV7.indexOf('id="f-sort"');
  check('v7', 'vSearch renders 5 filter dropdowns in .filter-panel and separates #f-sort into dedicated .sort-bar above results', Boolean(
    /id="f-topic"/.test(searchHtmlV7) &&
    /value="eu_all"/.test(searchHtmlV7) &&
    /value="pl_all"/.test(searchHtmlV7) &&
    /value="hot"/.test(searchHtmlV7) &&
    /value="vacatio"/.test(searchHtmlV7) &&
    /value="dec"/.test(searchHtmlV7) &&
    /value="pl_other"/.test(searchHtmlV7) &&
    /value="ongoing"/.test(searchHtmlV7) &&
    filterPanelEndIdx > 0 && sortBarIdx > filterPanelEndIdx && sortSelIdx > sortBarIdx
  ), 'missing v7 dropdowns or separated .sort-bar (#f-sort) in vSearch HTML');

  // Konsultacje: no .slice(0, 140) cap + CBAM returns hits in both Akty UE and Komitologia + 3 open categories
  check('v7', 'vConsult removes silent .slice(0, 140) truncation on D.secondaryActs', !/secondaryActs\s*\|\|\s*\[\]\)\.slice\(0,\s*140\)/.test(appSrc2), 'found .slice(0, 140) in src/app.js');
  const cbamSubMatch = compileSubQueryMatcher('CBAM');
  const secCbamHits = (dataset.secondaryActs || []).filter(s => cbamSubMatch('', 'sec:' + (s.id || s.c))).length;
  const cmCbamHits = comitNormalized.filter(c => cbamSubMatch('', 'sec:' + c.id)).length;
  check('v7', 'Konsultacje CBAM search finds all CBAM secondary acts (>5) and comitology drafts (>2)', secCbamHits > 5 && cmCbamHits > 2, `secCbamHits=${secCbamHits}, cmCbamHits=${cmCbamHits}`);
  const consultHtml = vConsult('');
  check('v7', 'Konsultacje Otwarte renders 3rd category "Komunikaty, wytyczne i inne" & Wyczyść controls', Boolean(
    /value="other"/.test(consultHtml) &&
    /id="sec-clr"/.test(consultHtml) &&
    /id="cm-clr"/.test(consultHtml)
  ), 'missing v7 consult controls');

  // Kalendarz: sector filter + text search + NO .ics export (per user request #64)
  const calHtml = vCalendar('');
  check('v7', 'Kalendarz renders #cal-sec sector filter & #cal-q search without re-introducing .ics export', Boolean(
    /id="cal-sec"/.test(calHtml) &&
    /id="cal-q"/.test(calHtml) &&
    !/\.ics/i.test(calHtml)
  ), 'Kalendarz controls mismatch or .ics leaked');

  // Opóźnienia: #ov-tw uses noise-toggle styling instead of hiding on TSUE
  const ovHtml = vOverdue('tab=tsue');
  check('v7', 'Opóźnienia keeps #ov-tw in DOM with .noise-toggle class', /id="ov-tw" class="noise-toggle"/.test(ovHtml), 'missing #ov-tw noise-toggle');

  // Radars: Polish CBAM in Przemysł, ENISA/Cyber Act pill + DORA guidance in Cyber, always-visible noise toggle
  const rdPrzem = getRadarData('przemysl');
  const plCbamHits = rdPrzem.plBills.filter(b => (b.rTags || [b.rTag]).includes('CBAM'));
  check('v7', 'Radar Przemysł -> CBAM includes Polish CBAM bill (Druk 1855 / UC38)', plCbamHits.some(b => b.uid === 'sejm:1855' || b.uid === 'wp:UC38'), `plCbam=${plCbamHits.map(b => b.uid).join(',')}`);
  const rdCyber = getRadarData('cyber');
  const cyberHasEnisaPill = rdCyber.cfg.tags.some(t => t.id === 'ENISA / Cyber Act');
  const cyberDoraGuid = rdCyber.guidance.filter(g => /dora/i.test(`${g.tag} ${g.t}`));
  check('v7', 'Radar Cyber includes ENISA / Cyber Act pill and cross-sector DORA guidance', cyberHasEnisaPill && cyberDoraGuid.length > 0, `enisaPill=${cyberHasEnisaPill}, doraGuid=${cyberDoraGuid.length}`);
  const radarCyberHtml = vRadar('cyber', '');
  check('v7', 'vRadar always keeps #radar-noise-toggle in DOM (disabled when 0, never disappearing)', /id="radar-noise-toggle"/.test(radarCyberHtml), 'radar-noise-toggle missing on Cyber changes tab');

  // O nas (#/o-nas): harmonized portraits, concise sector-only bios (zero employer names, no LinkedIn/stats), vertical stack
  const aboutHtml = vAbout();
  const fJakubOk = fs.existsSync(path.join(ROOT, 'src', 'media', 'founder-jakub.jpg')) && fs.statSync(path.join(ROOT, 'src', 'media', 'founder-jakub.jpg')).size > 10000;
  const fLiliOk = fs.existsSync(path.join(ROOT, 'src', 'media', 'founder-lilianna.jpg')) && fs.statSync(path.join(ROOT, 'src', 'media', 'founder-lilianna.jpg')).size > 10000;
  check('About', 'Both founder portraits exist in src/media/ and are > 10 KB', fJakubOk && fLiliOk, `jakub=${fJakubOk}, lilianna=${fLiliOk}`);
  check('About', 'vAbout() renders concise single-line title & lead, both founders, vertical .about-stack, and 0 employer/LinkedIn/stats noise', Boolean(
    /<h1>Od projektu do ustawy, prosto\.<\/h1>/.test(aboutHtml) &&
    /bez ręcznego szukania\.<\/p>/.test(aboutHtml) &&
    !/inżynierią danych — od konsultacji/.test(aboutHtml) &&
    /Lilianna Krawczyk/.test(aboutHtml) &&
    /Jakub Kaczmara/.test(aboutHtml) &&
    /assets\/media\/founder-lilianna\.jpg/.test(aboutHtml) &&
    /assets\/media\/founder-jakub\.jpg/.test(aboutHtml) &&
    /class="about-stack"/.test(aboutHtml) &&
    !/linkedin\.com/i.test(aboutHtml) &&
    !/Prawo regulacyjne × inżynieria danych/i.test(aboutHtml) &&
    !/class="about-stats"/.test(aboutHtml) &&
    !/\b(Google|EY|Ernst\s*&\s*Young)\b/i.test(aboutHtml)
  ), 'vAbout tightened layout or employer-name/LinkedIn/stats guard failed');
  check('About', 'Header places O nas link on top right (.header-right) and in footer', Boolean(
    /class="header-right"[\s\S]{0,200}href="#\/o-nas"/.test(buildSrc) &&
    /class="footer-col-h">Informacje<\/div>[\s\S]{0,120}href="#\/o-nas"/.test(buildSrc)
  ), 'O nas missing from .header-right or footer in scripts/build.mjs');

  // v7.1: 100% internal Wyszukiwarka routes (0 external hijacks), Home polish, Step 7 active after President signs, two-line stage formatting
  const extAll = ALL.filter(a => a.ext || !String(a.href || '').startsWith('#/'));
  check('v7.1', '100% of ALL records in Wyszukiwarka open internal Signa #/... path pages (0 external hijacks)', extAll.length === 0, `extCount=${extAll.length}, sample=${extAll.slice(0, 3).map(a => a.uid + ':' + a.href).join(',')}`);
  const newestTop25 = runSearch({ scope: 'all', sort: 'newest' }).slice(0, 25);
  const top25HysCnt = newestTop25.filter(r => r.it.kind === 'hys').length;
  check('v7.1', 'Page 1 of default Wyszukiwarka (od najnowszych) shows real dated legislative acts (0 undated HYS hijack rows)', top25HysCnt === 0 && newestTop25.every(r => r.it.href.startsWith('#/')), `top25HysCnt=${top25HysCnt}`);

  const sampleHys = (dataset.openConsultations || [])[0];
  const sampleMin = (dataset.ministerial || [])[0];
  const sampleGuid = (dataset.guidance || [])[0];
  const hysHtml = sampleHys ? vHys(String(sampleHys.id)) : '';
  const minHtml = sampleMin ? vMinisterial(String(sampleMin.id)) : '';
  const guidHtml = sampleGuid ? vGuidance(String(sampleGuid.id)) : '';
  check('v7.1', 'vHys, vMinisterial, and vGuidance render valid internal cards with legislative/status paths', Boolean(
    /class="pipeline/.test(hysHtml) && /Have Your Say/.test(hysHtml) &&
    /class="pipeline/.test(minHtml) && /art\. 92 Konstytucji/i.test(minHtml) &&
    /class="pipeline/.test(guidHtml) && /soft law/i.test(guidHtml)
  ), `hys=${!!hysHtml}, min=${!!minHtml}, guid=${!!guidHtml}`);

  const homeHtml = vLanding();
  check('v7.1', 'Home uses "Wyszukaj dowolny projekt..." subtitle and removes bottom PDF brief CTA bar', Boolean(
    /Wyszukaj dowolny projekt albo otwórz radar dla swojego sektora\./.test(homeHtml) &&
    !/Raport PDF dla zarządu/.test(homeHtml) &&
    !/class="quiet-cta"/.test(homeHtml)
  ), 'Home subtitle or PDF CTA removal check failed');

  const stFmt = formatStageHtml('Konsultacje otwarte · do 04.01.2027');
  check('v7.1', 'formatStageHtml splits "do DD.MM.YYYY" cleanly onto second line (.stage-sub) with non-breaking space', Boolean(
    /<span class="stage-main">Konsultacje otwarte<\/span><span class="stage-sub">do&nbsp;04\.01\.2027<\/span>/.test(stFmt)
  ), `got=${stFmt}`);

  // Step 7 (Dziennik Ustaw) MUST be active ('cur' / 'Czeka na ogłoszenie') once President signs (Art. 122 ust. 2 Konstytucji RP)
  const uc155Html = vWplip('UC155');
  const sj3261Step7Html = vSejm('3261');
  check('v7.1', 'Signed bill awaiting promulgation (UC155 / Druk 3261) renders Step 7 Dziennik Ustaw as active (cur / Czeka na ogłoszenie)', Boolean(
    /class="pstep cur[^"]*"[^>]*aria-label="Etap 7: Dziennik Ustaw — w toku, Czeka na ogłoszenie/.test(uc155Html) &&
    /class="pstep cur[^"]*"[^>]*aria-label="Etap 7: Dziennik Ustaw — w toku, Czeka na ogłoszenie/.test(sj3261Step7Html) &&
    /Podpisana przez Prezydenta · czeka na Dz\.U\./.test(uc155Html)
  ), 'Step 7 Dziennik Ustaw not marked cur/Czeka na ogłoszenie on UC155 or Druk 3261');

  // Launch pack: inline contact forms (Start & O nas), modal for footer/corrections, OG LinkedIn image & analytics hook
  const ogExists = fs.existsSync(path.join(ROOT, 'src', 'media', 'og-signa.png')) && fs.statSync(path.join(ROOT, 'src', 'media', 'og-signa.png')).size > 20000;
  check('Launch', '1200x630 LinkedIn OG preview image exists in src/media/og-signa.png (> 20 KB)', ogExists, `ogExists=${ogExists}`);
  check('Launch', 'Start & O nas render inline Web3Forms contact forms and O nas keeps kontakt@signaradar.pl visible', Boolean(
    /id="home-c-form"/.test(homeHtml) && /window\.__submitContact\(this\)/.test(homeHtml) &&
    /id="about-c-form"/.test(aboutHtml) && /mailto:kontakt@signaradar\.pl/.test(aboutHtml)
  ), 'Inline contact form missing on Start or O nas');
  check('Launch', 'Card provenance footer opens in-page contact modal (no mailto:) and footer uses Kontakt modal', Boolean(
    /window\.__openContactModal\(\{mode:'correction'/.test(uc155Html) &&
    !/mailto:kontakt@signaradar\.pl/.test(uc155Html) &&
    /window\.__openContactModal\(\{source:'Stopka'\}\)/.test(buildSrc) &&
    /id="contact-modal"/.test(buildSrc) &&
    /og:image/.test(buildSrc) &&
    /umamiWebsiteId/.test(buildSrc)
  ), 'Modal or OG/analytics hook missing in build.mjs / provenance footer');

  const radarFormChecks = [
    ['przemysl', 'Przemysł &amp; Produkt'],
    ['cyber', 'Cyber &amp; AI'],
    ['esg', 'ESG &amp; Energia'],
    ['finanse', 'Finanse'],
  ].every(([slug, area]) => {
    const html = vRadar(slug, '');
    return new RegExp(`id="radar-${slug}-form"`).test(html)
      && new RegExp(`name="area" value="${area}"`).test(html)
      && !/id="radar-alert-form"/.test(html);
  });
  check('Launch', 'All 4 Sector Radars replace legacy Alerty e-mail with pre-selected inline contact form', radarFormChecks, 'One or more radars missing pre-selected contact form');
  const searchShellHtml = vSearch('');
  check('Launch', 'Wyszukiwarka renders smart contextual CTA in header (#q-cta-top) and bottom (#q-cta-foot)', Boolean(
    /id="q-cta-top"/.test(searchShellHtml) && /id="q-cta-foot"/.test(searchShellHtml)
  ), 'Missing #q-cta-top or #q-cta-foot in vSearch');

  // Global Active-Step Invariant: EVERY incomplete track across ALL 7,300+ records MUST show an explicit active/terminal step (0 dead tracks!)
  const scrutinyFinishedActs = (dataset.secondaryActs || []).filter(s =>
    s.k === 'del' && s.st === 'SCRUTINY_FINISHED' && !/^3\d{4}[RLD]/i.test(s.id || '')
  );
  if (scrutinyFinishedActs.length > 0) {
    const badSf = scrutinyFinishedActs.filter(s => {
      const html = vSecondaryAct(s.id);
      return !(
        /class="pstep done[^"]*"[^>]*aria-label="Etap [34]: Kontrola PE i Rady(?:\s*\(RTS\))? — zakończony, Brak sprzeciwu/.test(html) &&
        /class="pstep cur[^"]*"[^>]*aria-label="Etap [45]: Dz\.Urz\. UE i stosowanie — w toku, Czeka na publikację/.test(html)
      );
    });
    check('TrackState', `All ${scrutinyFinishedActs.length} unpublished SCRUTINY_FINISHED delegated acts mark Kontrola PE i Rady done (Brak sprzeciwu) and Dz.Urz. UE as cur (Czeka na publikację)`, badSf.length === 0, `failed=${badSf.map(x => x.id).join(', ')}`);
  } else {
    const appWaitOjCheck = /waitOj\s*=[\s\S]{0,160}SCRUTINY_FINISHED/.test(fs.readFileSync(path.join(ROOT, 'src', 'app.js'), 'utf8'));
    check('TrackState', 'SCRUTINY_FINISHED delegated-act waitOj rule present in src/app.js (0 currently awaiting OJ publication)', appWaitOjCheck, 'waitOj SCRUTINY_FINISHED rule missing in src/app.js');
  }

  const ACTIVE_OR_TERM = new Set(['cur', 'amend', 'sen-back', 'late', 'nodata']);
  const scanDeadTracks = (list, renderFn, idFn, allowFuturePl = false) => {
    const dead = [];
    for (const item of list) {
      const html = renderFn(item);
      const tracks = html.split(/class="track-block(?:\s|")/).slice(1).map(b =>
        [...b.matchAll(/class="pstep\s+([a-z0-9_-]+)/g)].map(m => m[1])
      );
      for (let ti = 0; ti < tracks.length; ti++) {
        const st = tracks[ti];
        if (!st.length) continue;
        if (allowFuturePl && ti > 0 && st.every(s => s === 'pend') && tracks[0]?.some(s => ACTIVE_OR_TERM.has(s))) continue;
        if (st.includes('pend') && !st.some(s => ACTIVE_OR_TERM.has(s))) {
          dead.push(`${idFn(item)}[t${ti}]:${st.join(',')}`);
        }
      }
    }
    return dead;
  };
  const deadSec = scanDeadTracks(dataset.secondaryActs || [], s => vSecondaryAct(s.id), s => s.id);
  const deadComit = scanDeadTracks(comitNormalized || [], c => vSecondaryAct(c.id), c => c.id);
  const deadEu = scanDeadTracks(dataset.eu || [], e => vEU(e.id), e => e.id, true);
  const deadWp = scanDeadTracks(dataset.wplip || [], w => vWplip(w.n), w => w.n);
  const deadSj = scanDeadTracks(dataset.sejm || [], s => vSejm(s.n), s => s.n);
  check('TrackState', '0 incomplete secondaryActs tracks lack an active/terminal step', deadSec.length === 0, `dead=${deadSec.length} (${deadSec.slice(0, 4).join('; ')})`);
  check('TrackState', '0 incomplete comitology tracks lack an active/terminal step', deadComit.length === 0, `dead=${deadComit.length} (${deadComit.slice(0, 4).join('; ')})`);
  check('TrackState', '0 incomplete EU tracks (or adopted-directive PL tracks) lack an active/terminal step', deadEu.length === 0, `dead=${deadEu.length} (${deadEu.slice(0, 4).join('; ')})`);
  check('TrackState', '0 incomplete WPLiP tracks lack an active/terminal step', deadWp.length === 0, `dead=${deadWp.length} (${deadWp.slice(0, 4).join('; ')})`);
  check('TrackState', '0 incomplete Sejm tracks lack an active/terminal step', deadSj.length === 0, `dead=${deadSj.length} (${deadSj.slice(0, 4).join('; ')})`);

  // Pre-launch P1 polish: access unlock, header CTA, Umami SPA tracking, art. 398 PKE consent, Warsaw TODAY
  const appSrcTxt = fs.readFileSync(path.join(ROOT, 'src', 'app.js'), 'utf8');
  const fetchSrcTxt = fs.readFileSync(path.join(ROOT, 'scripts', 'fetch-data.mjs'), 'utf8');
  check('LaunchP1', 'Access unlock flag (signa_access_unlocked_v1) and onUnlock pagination callbacks wired across Search, Konsultacje, and Radars', Boolean(
    /ACCESS_UNLOCKED_KEY\s*=\s*'signa_access_unlocked_v1'/.test(appSrcTxt) &&
    /function isAccessUnlocked\(\)/.test(appSrcTxt) &&
    /function unlockAccess\(\)/.test(appSrcTxt) &&
    /onUnlock:\s*loadMore/.test(appSrcTxt) &&
    (appSrcTxt.match(/if \(isAccessUnlocked\(\)\) \{ loadMore\(\); return; \}/g) || []).length >= 4
  ), 'Missing access unlock helper or onUnlock callback wiring');
  check('LaunchP1', 'Top header (.header-right) includes visible Alerty CTA button opening contact modal', Boolean(
    /class="header-right"[\s\S]{0,300}class="header-cta"[\s\S]{0,120}Nawigacja górna/.test(buildSrc)
  ), 'Missing .header-cta button in scripts/build.mjs');
  check('LaunchP1', 'Umami SPA virtual pageview tracking skips first load (hasInitialPageTracked) and tracks hash transitions', Boolean(
    /hasInitialPageTracked\s*&&[\s\S]{0,120}window\.umami\.track\(props\s*=>/.test(appSrcTxt)
  ), 'Umami SPA tracking missing in trackVirtualPage');
  check('LaunchP1', 'Contact consent includes art. 398 PKE wording and TODAY uses Europe/Warsaw timezone in app.js & fetch-data.mjs', Boolean(
    /przesyłanie alertów i informacji o Signa \(art\. 398 PKE/.test(homeHtml) &&
    /timeZone:\s*'Europe\/Warsaw'/.test(appSrcTxt) &&
    /toLocaleDateString\('sv-SE',\s*\{\s*timeZone:\s*'Europe\/Warsaw'\s*\}\)/.test(fetchSrcTxt)
  ), 'Missing art. 398 PKE consent or Europe/Warsaw TODAY');
  check('LaunchP1', 'Obserwuj (toggleWatch & addWatchMany) gates behind access modal until unlocked and saves watch via onUnlock', Boolean(
    /function toggleWatch\(uid\)[\s\S]{0,650}!isAccessUnlocked\(\)[\s\S]{0,600}onUnlock:\s*\(\)\s*=>\s*toggleWatch\(uid\)/.test(appSrcTxt) &&
    /function addWatchMany\(uids[\s\S]{0,650}!isAccessUnlocked\(\)[\s\S]{0,600}onUnlock:\s*\(\)\s*=>\s*addWatchMany\(uids/.test(appSrcTxt)
  ), 'toggleWatch or addWatchMany missing access modal gate');
  check('LaunchP1', 'Metered 4-card document gate (FREE_DOC_LIMIT = 4) and URL-stripped team bypass (?dostep=signa-team) are wired in route()', Boolean(
    /VIEWED_DOCS_KEY\s*=\s*'signa_viewed_docs_v1'/.test(appSrcTxt) &&
    /FREE_DOC_LIMIT\s*=\s*4/.test(appSrcTxt) &&
    /TEAM_BYPASS_TOKEN\s*=\s*'signa-team'/.test(appSrcTxt) &&
    /history\.replaceState/.test(appSrcTxt) &&
    /viewed\.length\s*>=\s*FREE_DOC_LIMIT/.test(appSrcTxt) &&
    /Obejrzałeś 4 bezpłatne karty spraw/.test(appSrcTxt)
  ), 'Metered 4-card gate or team bypass missing in src/app.js');

  // Pipeline v2 hardening: CELLAR OPTIONAL ?com + STRSTARTS(?proc), PL_GOV_PROXY_URL, *.gov.pl browser headers, SourceHealth 48h guard
  check('PipelineV2', 'CELLAR yearly & recovery queries filter by STR(?proc) with OPTIONAL ?pw/?com + synthesizeComCelex (no ?com INNER JOIN)', Boolean(
    /FILTER\(STRSTARTS\(STR\(\?proc\),\s*"\$\{yr\}\/"\)\)/.test(fetchSrcTxt) &&
    /FILTER\(STR\(\?proc\)\s+IN\s*\(\$\{inList\}\)\)/.test(fetchSrcTxt) &&
    /function synthesizeComCelex\(r\)/.test(fetchSrcTxt) &&
    /OPTIONAL\s*\{\s*\?d\s+cdm:dossier_initiated_by_act_preparatory\s+\?pw\s*\.\s*OPTIONAL\s*\{\s*\?pw\s+cdm:resource_legal_id_celex\s+\?com\s*\}/.test(fetchSrcTxt) &&
    !/FILTER\(STRSTARTS\(\?com,\s*"5\$\{yr\}PC"\)\)/.test(fetchSrcTxt)
  ), 'CELLAR query still relies on ?com INNER JOIN or misses synthesizeComCelex / STR(?proc)');
  check('PipelineV2', 'fetchText sends BROWSER_HTML_HEADERS for *.gov.pl and supports optional PL_GOV_PROXY_URL', Boolean(
    /isPlGovDomain\(url\)/.test(fetchSrcTxt) &&
    /BROWSER_HTML_HEADERS/.test(fetchSrcTxt) &&
    /PL_GOV_PROXY_URL/.test(fetchSrcTxt) &&
    fs.existsSync(path.join(ROOT, 'scripts', 'sync-prod-state.mjs')) &&
    fs.existsSync(path.join(ROOT, 'scripts', 'write-step-summary.mjs'))
  ), 'Missing *.gov.pl browser headers, PL_GOV_PROXY_URL, or state-sync/summary scripts');

  if (dataset.sourceHealth && typeof dataset.sourceHealth === 'object') {
    const reqSources = ['cellar', 'regdel', 'comitology', 'hys', 'sejm', 'wplip', 'rcl'];
    const missingSh = reqSources.filter(k => !dataset.sourceHealth[k] || typeof dataset.sourceHealth[k].fallbackUsed !== 'boolean');
    check('SourceHealth', 'dataset.sourceHealth tracks all 7 sources (cellar, regdel, comitology, hys, sejm, wplip, rcl)', missingSh.length === 0, `missing=${missingSh.join(', ')}`);

    const STALE_LIMIT_MS = 48 * 3600 * 1000;
    const cloudCore = ['cellar', 'sejm', 'comitology', 'hys'];
    const staleCore = [];
    for (const k of cloudCore) {
      const h = dataset.sourceHealth[k];
      if (!h || !h.fallbackUsed) continue;
      const ageMs = h.lastLiveOk ? (Date.now() - Date.parse(h.lastLiveOk)) : Infinity;
      if (!Number.isFinite(ageMs) || ageMs > STALE_LIMIT_MS) {
        staleCore.push(`${k}(lastLiveOk=${h.lastLiveOk || 'none'}, age=${Number.isFinite(ageMs) ? (ageMs / 3600000).toFixed(1) + 'h' : 'inf'})`);
      }
    }
    check('SourceHealth', 'Core cloud sources (cellar, sejm, comitology, hys) have NOT been on fallback > 48h', staleCore.length === 0, `stale>48h: ${staleCore.join('; ')}`);

    for (const k of ['wplip', 'rcl']) {
      const h = dataset.sourceHealth[k];
      if (h?.fallbackUsed) {
        const ageH = h.lastLiveOk ? ((Date.now() - Date.parse(h.lastLiveOk)) / 3600000).toFixed(1) : 'unknown';
        if (ageH === 'unknown' || Number(ageH) > 48) {
          console.warn(`WARN [SourceHealth] PL gov portal "${k}" on fallback (lastLiveOk=${h.lastLiveOk || 'none'}, age=${ageH}h) — configure PL_GOV_PROXY_URL or self-hosted PL/EU runner`);
        }
      }
    }
  }

  // Dec 28 UX & Data Accuracy invariants: styled tooltip on .prov-pill, non-redundant curtext-bar, ELI RM regs & EUDR HYS #12137
  const provHtml = vEU('2021/0366/COD');
  check('UX-v7.1', '.prov-pill uses styled data-tip + tabindex="0" (no duplicate native title tooltip)', Boolean(
    /class="prov-pill verified" tabindex="0" data-tip="/.test(provHtml) &&
    !/class="prov-pill[^"]*"\s+title="/.test(provHtml)
  ), 'prov-pill missing data-tip/tabindex or still emitting title attribute');

  check('UX-v7.1', 'EUDR (2021/0366/COD) surfaces curated Have Your Say #12137 consultation', Boolean(
    euById.get('2021/0366/COD')?.hys?.id === 12137 &&
    /initiatives\/12137_pl/.test(provHtml)
  ), `eudr hys=${JSON.stringify(euById.get('2021/0366/COD')?.hys?.id)}`);

  const plainEuRec = (dataset.eu || []).find(e => !e.act && !e.epAp && !e.tdoc && !e.cdoc && e.com);
  if (plainEuRec) {
    const plainEuHtml = vEU(plainEuRec.id);
    check('UX-v7.1', `Unchanged initial EU COM proposal (${plainEuRec.id}) omits redundant upper curtext-bar`, !/class="curtext-bar/.test(plainEuHtml), `curtext-bar still rendered on unchanged initial EU draft ${plainEuRec.id}`);
  }
  const enactedSejm = (dataset.sejm || []).find(s => /^DU\/202[4-6]\//.test(s.eli || '') && polishActKind(s).isBill);
  if (enactedSejm) {
    const enHtml = vSejm(enactedSejm.n);
    check('UX-v7.1', `Enacted Polish law (Druk ${enactedSejm.n}) shows "Tekst opublikowany" with direct Dz.U. PDF primary CTA`, Boolean(
      /curtext-k"><span>Tekst opublikowany<\/span>/.test(enHtml) &&
      /class="curtext-btn primary" href="https:\/\/dziennikustaw\.gov\.pl\/D\d+01\.pdf"/.test(enHtml)
    ), `enacted law ${enactedSejm.n} missing Tekst opublikowany or direct PDF primary button`);
  }

  const eliMatchedRegs = (dataset.wplip || []).filter(w => /^(RD|RC|RM|RB)\d+/i.test(w.n || '') && /^DU\/\d{4}\/\d+$/i.test(w.eli || ''));
  const rd349Html = vWplip('RD349');
  check('UX-v7.1', 'Polish RM regulations (R*) match Sejm ELI API (>= 250 matched) and RD349 links Step 4 Dziennik Ustaw as done PDF', Boolean(
    eliMatchedRegs.length >= 250 &&
    /pstep done clickable"[^>]*aria-label="Etap 4: Dziennik Ustaw[\s\S]{0,450}D2026000150101\.pdf/.test(rd349Html)
  ), `eliMatchedRegs=${eliMatchedRegs.length}, rd349 eli=${wpByNum.get('RD349')?.eli || 'none'}`);

  // v7.2: Global Senate Step 5 links (senat.gov.pl registry + direct signed Senat PDF, zero Sejm druk.xsp) & unified EU Level-2 naming
  const senatLinksPath = path.join(ROOT, 'data', 'senat-links.json');
  const senatLinks = fs.existsSync(senatLinksPath) ? JSON.parse(fs.readFileSync(senatLinksPath, 'utf8')) : null;
  check('UX-v7.2', 'data/senat-links.json maps Druk 2869 to senat.gov.pl/prace/druki/record,14869.html', Boolean(
    senatLinks && senatLinks.links && senatLinks.links['2869'] === 'https://www.senat.gov.pl/prace/druki/record,14869.html'
  ), `got=${senatLinks?.links?.['2869'] || 'missing'}`);

  const s2869 = sjByNum.get('2869');
  if (s2869) {
    const html2869 = vSejm('2869');
    const step5M = html2869.match(/aria-label="Etap 5: Senat[\s\S]{0,500}/);
    const step5Chunk = step5M ? step5M[0] : '';
    check('UX-v7.2', 'Druk 2869 Step 5 (Senat) links directly to senat.gov.pl (Karta w Senacie), never Sejm druk.xsp', Boolean(
      /https:\/\/www\.senat\.gov\.pl\/prace\/druki\/record,14869\.html/.test(step5Chunk) &&
      /Karta w Senacie/.test(step5Chunk) &&
      !/druk\.xsp/.test(step5Chunk)
    ), `step5=${step5Chunk.slice(0, 220)}`);
  }

  const sejmWithSenPr = (dataset.sejm || []).filter(s => s.sn?.senPr);
  const badSenSteps = [];
  for (const s of sejmWithSenPr) {
    const lnk = senateStepLink(s.sn);
    if (!lnk) { badSenSteps.push(`${s.n}:null`); continue; }
    if (/druk\.xsp/i.test(lnk.url)) badSenSteps.push(`${s.n}:druk.xsp`);
    const isSenatDomain = /^https:\/\/(?:www\.)?senat\.gov\.pl\//.test(lnk.url);
    const isDirectPdf = /^https:\/\/api\.sejm\.gov\.pl\/sejm\/term10\/prints\/\d+\/\d+\.pdf$/.test(lnk.url);
    if (!isSenatDomain && !isDirectPdf) badSenSteps.push(`${s.n}:${lnk.url}`);
  }
  check('UX-v7.2', `All ${sejmWithSenPr.length} Sejm bills with Senate resolutions link Step 5 (Senat) to senat.gov.pl or direct signed Senat PDF (0 druk.xsp)`, sejmWithSenPr.length > 50 && badSenSteps.length === 0, `total=${sejmWithSenPr.length}, bad=${badSenSteps.slice(0, 5).join(', ')}`);

  // Unified EU Level-2 naming: Comitology Implementing Decisions & RTS Delegated Regulations
  const comitDecInfo = secActFormInfo({ isComit: true, k: 'impl', c: 'D120430/01', t: 'Commission Implementing Decision amending Implementing Decision (EU) 2025/123' });
  const comitRegInfo = secActFormInfo({ isComit: true, k: 'impl', c: 'D120001/01', t: 'Commission Implementing Regulation laying down technical rules' });
  const rtsRegInfo = secActFormInfo({ k: 'del', c: '32026R2058', t: 'Commission Delegated Regulation (EU) 2026/2058 with regard to regulatory technical standards (RTS)' });
  check('UX-v7.2', 'secActFormInfo classifies Comitology Implementing Decision as "Projekt decyzji wykonawczej" and RTS Delegated Regulation as "Rozporządzenie delegowane"', Boolean(
    comitDecInfo.full === 'Projekt decyzji wykonawczej' &&
    comitDecInfo.badge === 'Projekt decyzji wyk.' &&
    comitDecInfo.upper === 'PROJEKT DECYZJI WYKONAWCZEJ KE' &&
    comitRegInfo.full === 'Projekt rozporządzenia wykonawczego' &&
    rtsRegInfo.full === 'Rozporządzenie delegowane' &&
    rtsRegInfo.badge === 'Rozp. delegowane' &&
    rtsRegInfo.upper === 'ROZPORZĄDZENIE DELEGOWANE UE'
  ), `dec=${comitDecInfo.full}, reg=${comitRegInfo.full}, rts=${rtsRegInfo.full}`);

  const sampleComitDec = comitNormalized.find(c => /\bimplementing\s+decision\b|\bdecyzj[aię]\s+wykonawcz/i.test(`${c.t || ''} ${c.te || ''}`));
  if (sampleComitDec) {
    const htmlCd = vSecondaryAct(sampleComitDec.id);
    check('UX-v7.2', `Comitology Implementing Decision (${sampleComitDec.id}) renders "Projekt decyzji wykonawczej" (never generic "Projekt wykonawczy")`, Boolean(
      /PROJEKT DECYZJI WYKONAWCZEJ KE/.test(htmlCd) &&
      /Projekt decyzji wykonawczej/.test(htmlCd) &&
      !/Projekt wykonawczy KE/.test(htmlCd)
    ), `id=${sampleComitDec.id}`);
  }

  const sampleRtsReg = (dataset.secondaryActs || []).find(s => s.k === 'del' && /^3\d{4}R/i.test(s.c || '') && /regulatory technical standards|regulacyjnych standardów technicznych/i.test(`${s.t || ''} ${s.te || ''}`));
  if (sampleRtsReg) {
    const htmlRts = vSecondaryAct(sampleRtsReg.id);
    check('UX-v7.2', `RTS Delegated Regulation (${sampleRtsReg.id}) renders "Rozporządzenie delegowane" (never "Standard RTS (ESA)" as primary type)`, Boolean(
      /ROZPORZĄDZENIE DELEGOWANE UE/.test(htmlRts) &&
      /Rozporządzenie delegowane/.test(htmlRts) &&
      !/STANDARD RTS \(ESA\)/.test(htmlRts)
    ), `id=${sampleRtsReg.id}`);
  }

  const legacyBadBadges = ALL.filter(a => /^(Standard RTS|Standard ITS|Projekt wykonawczy)/i.test(a.typeLabel || ''));
  check('UX-v7.2', '0 items in ALL search index use legacy fragmented typeLabel (Standard RTS / Standard ITS / Projekt wykonawczy)', legacyBadBadges.length === 0, `bad=${legacyBadBadges.length} (${legacyBadBadges.slice(0, 3).map(a => a.uid + ':' + a.typeLabel).join(', ')})`);

  // Filter alignment verification
  const delRes = runSearch({ actType: 'del' });
  const implRes = runSearch({ actType: 'impl' });
  const qDecWyk = runSearch({ q: 'decyzja wykonawcza' });
  const qRozpDel = runSearch({ q: 'rozporządzenie delegowane' });
  const qRts = runSearch({ q: 'RTS' });
  check('UX-v7.2', 'Search #f-type filters (del/impl) and plain-Polish legal queries (decyzja wykonawcza, rozporządzenie delegowane, RTS) work accurately', Boolean(
    /Rozporządzenia i akty delegowane \(art\. 290\)/.test(searchHtmlV7) &&
    /Rozporządzenia i decyzje wykonawcze \(art\. 291\)/.test(searchHtmlV7) &&
    delRes.length > 50 && delRes.every(r => r.it.actTypeKey === 'del') &&
    implRes.length > 100 && implRes.every(r => r.it.actTypeKey === 'impl') &&
    qDecWyk.length > 10 &&
    qRozpDel.length > 10 &&
    qRts.length > 5
  ), `del=${delRes.length}, impl=${implRes.length}, qDecWyk=${qDecWyk.length}, qRozpDel=${qRozpDel.length}, qRts=${qRts.length}`);

  // v7.3 P0: 100% strict CELEX-vs-title legal form accuracy in secActFormInfo across ALL secondaryActs & comitology
  const celexMismatches = [];
  for (const s of (dataset.secondaryActs || [])) {
    const c = String(s.c || '').trim();
    const fi = secActFormInfo(s);
    if (/^3\d{4}R/i.test(c) && fi.form !== 'reg') celexMismatches.push(`${c}->${fi.form}`);
    else if (/^3\d{4}L/i.test(c) && fi.form !== 'dir') celexMismatches.push(`${c}->${fi.form}`);
    else if (/^3\d{4}D/i.test(c) && fi.form !== 'dec') celexMismatches.push(`${c}->${fi.form}`);
  }
  check('UX-v7.3', '100% of secondaryActs with CELEX 3YYYY[RLD] map strictly to reg/dir/dec (0 title-override collisions)', celexMismatches.length === 0, `bad=${celexMismatches.length} (${celexMismatches.slice(0, 5).join(', ')})`);

  const citedBaseDec = secActFormInfo({ isComit: true, k: 'impl', c: 'D119964/01', t: 'Commission Implementing Decision granting marketing authorisation under Regulation (EC) No 726/2004' });
  const citedBaseDelDec = secActFormInfo({ k: 'del', c: 'C(2026)9999', t: 'COMMISSION DELEGATED DECISION (EU) …/… amending Directive (EU) 2018/2001 and Regulation (EU) 2023/959' });
  const badComitStart = [];
  for (const c of comitNormalized) {
    const fi = secActFormInfo(c);
    if (/^Commission Implementing Decision\b/i.test(c.t || '') && fi.form !== 'dec') badComitStart.push(`${c.id}->${fi.form}`);
    if (/^Commission Implementing Regulation\b/i.test(c.t || '') && fi.form !== 'reg') badComitStart.push(`${c.id}->${fi.form}`);
    if (/^Commission Implementing Directive\b/i.test(c.t || '') && fi.form !== 'dir') badComitStart.push(`${c.id}->${fi.form}`);
  }
  check('UX-v7.3', 'Drafts starting with Commission Implementing/Delegated Decision citing Regulation/Directive keep form="dec" (0 comitology mismatches)', Boolean(
    citedBaseDec.form === 'dec' && citedBaseDec.full === 'Projekt decyzji wykonawczej' &&
    citedBaseDelDec.form === 'dec' && citedBaseDelDec.full === 'Decyzja delegowana' &&
    badComitStart.length === 0
  ), `citedDec=${citedBaseDec.form}, citedDelDec=${citedBaseDelDec.form}, badComit=${badComitStart.slice(0, 5).join(', ')}`);

  // v7.3 P1: Global institutional consistency on Prezydent, Senat, Veto PDFs, Druk 219 TK, co-considered ELI KPRP & WPLiP pend guard
  const badPrezSejmChrome = [];
  const badVetoLinks = [];
  for (const s of (dataset.sejm || [])) {
    if (!polishActKind(s).isBill) continue;
    const html = vSejm(s.n);
    const pMatch = html.match(/aria-label="Etap \d+: Prezydent[\s\S]{0,550}/);
    const pChunk = pMatch ? pMatch[0] : '';
    if (/PrzebiegProc\.xsp|druk\.xsp/i.test(pChunk)) badPrezSejmChrome.push(s.n);
    if (s.sn?.veto && s.sn?.vetoPr) {
      const wantPdf = `api.sejm.gov.pl/sejm/term10/prints/${encodeURIComponent(s.sn.vetoPr)}/${encodeURIComponent(s.sn.vetoPr)}.pdf`;
      if (!pChunk.includes(wantPdf) || !pChunk.includes('Weto (PDF)')) badVetoLinks.push(s.n);
    }
  }
  check('UX-v7.3', '0 Sejm bills link Step 6 (Prezydent) to Sejm HTML portal (PrzebiegProc.xsp or druk.xsp)', badPrezSejmChrome.length === 0, `bad=${badPrezSejmChrome.length} (${badPrezSejmChrome.slice(0, 6).join(', ')})`);
  check('UX-v7.3', '100% of vetoed Sejm bills with vetoPr link Step 6 (Prezydent) directly to signed Weto (PDF) (0 druk.xsp)', badVetoLinks.length === 0, `bad=${badVetoLinks.length} (${badVetoLinks.slice(0, 6).join(', ')})`);

  const sj219Html = vSejm('219');
  check('UX-v7.3', 'Druk 219 (KRS law) marks Step 6 Prezydent as preventive TK referral (Skierowana do TK) and never shows stale "(21 dni)"', Boolean(
    /class="pstep late[^"]*"[^>]*aria-label="Etap \d+: Prezydent — [^"]*Skierowana do TK \(art\. 122 ust\. 3\), 01\.08\.2024/.test(sj219Html) &&
    !/Czeka na podpis \(21 dni\)/.test(sj219Html)
  ), 'Druk 219 missing preventive TK state');

  check('UX-v7.3', 'Sejm 2869 #sj-curtext labels senat.gov.pl link honestly as "Karta i uchwała w Senacie" (never "Uchwała Senatu (Druk 3401)")', Boolean(
    /id="sj-curtext"[\s\S]{0,1600}Karta i uchwała w Senacie/.test(sj2869Html) &&
    !/Uchwała Senatu \(Druk 3401\)/.test(sj2869Html)
  ), 'Sejm 2869 curtext still mixes senat.gov.pl URL with Druk 3401 label');

  // Co-considered ELI KPRP propagation & multi-druk importer support
  const sj258 = sjByNum.get('258');
  const sj1387 = sjByNum.get('1387');
  const sj2007 = sjByNum.get('2007');
  const sj2010 = sjByNum.get('2010');
  const { extractKprpPairsFromHtml } = await import('./import-kprp-html.mjs');
  const multiParsed = extractKprpPairsFromHtml('<li>Ustawa testowa (nr druku sejmowego 258 i 1387) <a href="https://www.prezydent.pl/storage/file/core_files/2026/12/test.pdf">PDF</a></li>');
  check('UX-v7.3', 'KPRP PDF propagates across co-considered bills with identical Dz.U. ELI (258<->1387, 2007<->2010) and importer parses multi-druk clauses', Boolean(
    sj258?.sn?.prezInfoU && sj258.sn.prezInfoU === sj1387?.sn?.prezInfoU &&
    sj2007?.sn?.prezInfoU && sj2007.sn.prezInfoU === sj2010?.sn?.prezInfoU &&
    multiParsed.get('258') === 'https://www.prezydent.pl/storage/file/core_files/2026/12/test.pdf' &&
    multiParsed.get('1387') === 'https://www.prezydent.pl/storage/file/core_files/2026/12/test.pdf'
  ), `258=${!!sj258?.sn?.prezInfoU}, 2010=${!!sj2010?.sn?.prezInfoU}, parsed=${multiParsed.size}`);

  // 0 WPLiP bills have a pend clickable Step 6 Prezydent tile
  const badWpPendPrez = [];
  for (const w of (dataset.wplip || [])) {
    const html = vWplip(w.n);
    if (/class="pstep pend clickable"[^>]*aria-label="Etap 6: Prezydent/.test(html)) badWpPendPrez.push(w.n);
  }
  check('UX-v7.3', '0 WPLiP bills render Step 6 (Prezydent) as pend clickable while still in Sejm/Senat', badWpPendPrez.length === 0, `bad=${badWpPendPrez.length} (${badWpPendPrez.slice(0, 6).join(', ')})`);

  // Module 3: EU Harmonised Standards (CE / EN / ISO / IEC — Reg. 1025/2012)
  const hStdActs = (dataset.secondaryActs || []).filter(s => s.isHarmonisedStd);
  const red18031 = hStdActs.find(s => s.c === '32025D0138');
  const ai18286 = hStdActs.find(s => s.c === '32026D2274');
  const bat18060 = hStdActs.find(s => s.c === '32026D2048');
  check('HarmonisedStd', 'dataset.secondaryActs contains >= 100 EU harmonised-standard decisions (32012R1025), incl. RED EN 18031 (32025D0138), AI Act EN 18286 (32026D2274) & Batteries EN 18060 (32026D2048)', Boolean(
    hStdActs.length >= 100 &&
    red18031 && (red18031.stds || []).includes('EN 18031-1:2024') &&
    ai18286 && (ai18286.stds || []).includes('EN 18286:2026') &&
    bat18060 && (bat18060.stds || []).includes('EN 18060:2025')
  ), `total=${hStdActs.length}, red=${!!red18031}, ai=${!!ai18286}, bat=${!!bat18060}`);

  const badHStdForm = hStdActs.filter(s => /^3\d{4}D/i.test(s.c || '') && secActFormInfo(s).full !== 'Decyzja wykonawcza');
  check('HarmonisedStd', '100% of 3YYYYD* harmonised-standard acts classify strictly as "Decyzja wykonawcza"', badHStdForm.length === 0, `bad=${badHStdForm.slice(0, 5).map(x => x.c).join(', ')}`);

  const qEn18031 = runSearch({ q: 'EN 18031' });
  const qEn18286 = runSearch({ q: 'EN 18286' });
  const hstdFilterRes = runSearch({ actType: 'hstd' });
  check('HarmonisedStd', 'Search resolves EN 18031 -> 32025D0138 and EN 18286 -> 32026D2274 in Top 3, and #f-type="hstd" filters all CE standard decisions', Boolean(
    qEn18031.slice(0, 3).some(r => r.it.uid === 'sec:32025D0138') &&
    qEn18286.slice(0, 3).some(r => r.it.uid === 'sec:32026D2274') &&
    hstdFilterRes.length >= 100 && hstdFilterRes.every(r => r.it.isHarmonisedStd) &&
    /value="hstd"[^>]*>Normy zharmonizowane UE \(CE \/ EN\)/.test(searchHtmlV7)
  ), `en18031Top=${qEn18031.slice(0, 3).map(r => r.it.uid).join(',')}, en18286Top=${qEn18286.slice(0, 3).map(r => r.it.uid).join(',')}, hstdCnt=${hstdFilterRes.length}`);

  const html18031 = vSecondaryAct('32025D0138');
  check('HarmonisedStd', 'Detail card #/akt/32025D0138 renders Wykaz norm zharmonizowanych (CE / EN), EN 18031-1/2/3 pills, and PKN/CEN-CENELEC legal note', Boolean(
    /id="sec-stds"/.test(html18031) &&
    /EN 18031-1:2024/.test(html18031) &&
    /EN 18031-2:2024/.test(html18031) &&
    /EN 18031-3:2024/.test(html18031) &&
    /PKN oraz CEN\/CENELEC\/ETSI/.test(html18031)
  ), '32025D0138 card missing harmonised standards section or pills');

  const radarPrzemStdsHtml = vRadar('przemysl', 'tab=normy');
  const radarCyberStdsHtml = vRadar('cyber', 'tab=normy');
  const rdPrzemStds = getRadarData('przemysl').harmonisedStds || [];
  const rdCyberStds = getRadarData('cyber').harmonisedStds || [];
  check('HarmonisedStd', 'Przemysł & Cyber Radars render dedicated Normy CE tab with sector-scoped decisions (0 medical/toy noise in B2B radars)', Boolean(
    rdPrzemStds.length >= 50 &&
    rdCyberStds.length >= 10 &&
    !rdPrzemStds.some(x => x.stdArea === 'Zabawki' || x.stdArea === 'Wyroby medyczne (MDR)') &&
    !rdCyberStds.some(x => x.stdArea === 'Zabawki' || x.stdArea === 'Wyroby medyczne (MDR)') &&
    /data-tab="stds"/.test(radarPrzemStdsHtml) &&
    /id="radar-std-q"/.test(radarPrzemStdsHtml) &&
    /data-tab="stds"/.test(radarCyberStdsHtml) &&
    /EN 18031-1:2024/.test(radarCyberStdsHtml) &&
    /EN 18286:2026/.test(radarCyberStdsHtml)
  ), `przem=${rdPrzemStds.length}, cyber=${rdCyberStds.length}`);
}

/* ==========================================================================
   Summary & Exit Code
   ========================================================================== */
const elapsedMs = Date.now() - t0;
console.log(`\n=== Signa Pre-Deploy Invariants (${elapsedMs} ms, 0 network calls) ===`);
console.log(`Passed: ${passed} | Failed: ${failed} | Total: ${passed + failed}`);

if (failures.length) {
  console.error('\nFAILURES:');
  for (const f of failures) console.error('  ✗ ' + f);
  process.exit(1);
}

if (elapsedMs > 5000) {
  console.warn(`WARN: suite took ${elapsedMs} ms (target < 2000 ms)`);
}
console.log('✓ ALL INVARIANTS PASSED');
