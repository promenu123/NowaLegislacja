#!/usr/bin/env node
/**
 * Read-only Independent Evidence Collector for External Audit of NowaLegislacja / LegisPulse.
 * Does NOT modify any application logic, data, or build output.
 *
 * Executes the ACTUAL path-building and link-building logic from src/app.js against
 * live data/dataset.json and data/legal-basis.json, then collects raw evidence for
 * Deliverables 1, 2, 3, and 4 into both a Markdown report and a raw JSON file.
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = process.argv[2] || path.join(ROOT, 'audit-out');
fs.mkdirSync(OUT_DIR, { recursive: true });

const datasetRaw = fs.readFileSync(path.join(ROOT, 'data/dataset.json'), 'utf8');
const D = JSON.parse(datasetRaw);
const legalBasisRaw = fs.readFileSync(path.join(ROOT, 'data/legal-basis.json'), 'utf8');
const LB = JSON.parse(legalBasisRaw);
const appCode = fs.readFileSync(path.join(ROOT, 'src/app.js'), 'utf8');

// ---------- Boot ACTUAL src/app.js inside VM (read-only instrumentation) ----------
let lastHtml = '';
const noop = () => {};
const mockEl = () => ({
  innerHTML: '',
  textContent: '',
  value: '',
  classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
  dataset: {},
  addEventListener: noop,
  querySelector: () => mockEl(),
  querySelectorAll: () => [],
  closest: () => null,
  focus: noop,
  remove: noop,
});
const appContainer = {
  set innerHTML(v) { lastHtml = v; },
  get innerHTML() { return lastHtml; },
  classList: { add: noop, remove: noop, toggle: noop },
};
const sandbox = {
  console,
  Math, Date, JSON, RegExp, Set, Map, Array, Object, String, Number, Boolean, Error, Promise, URLSearchParams,
  encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isNaN,
  setTimeout: () => 0,
  clearTimeout: noop,
  localStorage: { getItem: () => null, setItem: noop },
  location: { hash: '#/' },
  history: { replaceState: noop },
  document: {
    querySelector: s => s === '#app' ? appContainer : mockEl(),
    querySelectorAll: () => [],
    getElementById: () => mockEl(),
    addEventListener: noop,
    activeElement: null,
  },
  window: null,
};
sandbox.window = sandbox;
sandbox.window.__LAW_DATA__ = D;
sandbox.window.__SITE_CONFIG__ = { brand: 'LegisPulse', operator: { name: 'LegisPulse' }, contactEmail: '' };
sandbox.window.scrollTo = noop;
sandbox.window.addEventListener = noop;

const hookCode = `
  window.__AUDIT__ = {
    render: h => { location.hash = h; route(); return document.querySelector('#app').innerHTML; },
    ALL,
    isEpEv,
    isCouncilEv,
    polishActKind,
    analyzeEuState,
    euStatus,
    isCouncilImplAct,
    isRtsAct,
    isItsAct,
    comitProcInfo,
    comitOpPl,
    comitNormalized,
    wplipKind,
    dzuUrl,
    dzuPdfUrl,
  };
  window.addEventListener('hashchange', route);
`;
const patchedCode = appCode.replace("window.addEventListener('hashchange', route);", hookCode);
vm.runInNewContext(patchedCode, sandbox);
sandbox.window.__BOOT_APP__();

const A = sandbox.window.__AUDIT__;
const render = A.render;
const ALL = A.ALL;
const TODAY = D.today || D.generated.slice(0, 10);

// ---------- HTML Step & Link Parsers ----------
function decodeEntities(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function extractSteps(html) {
  const steps = [];
  const blocks = html.split('<div class="pstep ');
  for (let i = 1; i < blocks.length; i++) {
    const chunk = blocks[i].split('</div>\n    </div>')[0];
    const clsM = chunk.match(/^([^"]+)"/);
    const state = clsM ? clsM[1].replace(/\bclickable\b/g, '').trim() : '';
    const idxM = chunk.match(/<div class="pdot"[^>]*>([^<]*)</);
    const nameM = chunk.match(/<div class="pnm">([^<]*)</);
    const metaM = chunk.match(/<div class="pmeta">([^<]*)</);
    const dateM = chunk.match(/<div class="pdt">([^<]*)</);
    const linkM = chunk.match(/<a class="plink" href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/);
    const rawLinkText = linkM ? decodeEntities(linkM[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()) : '';
    steps.push({
      index: i,
      dotText: idxM ? decodeEntities(idxM[1]).trim() : '',
      state,
      label: nameM ? decodeEntities(nameM[1]).trim() : '',
      sublabel: metaM ? decodeEntities(metaM[1]).trim() : '',
      date: dateM ? decodeEntities(dateM[1]).trim() : '',
      href: linkM ? decodeEntities(linkM[1]).trim() : '',
      linkLabel: rawLinkText,
    });
  }
  return steps;
}

function extractAllLinks(html) {
  const links = [];
  for (const m of html.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const href = decodeEntities(m[1]).trim();
    const label = decodeEntities(m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
    links.push({ href, label });
  }
  return links;
}

function parsePlDate(s) {
  const m = String(s || '').trim().match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

function isGenericTrackerOrSearch(href) {
  if (!href || !/^https?:\/\//.test(href)) return false;
  return (
    /^https?:\/\/law-tracker\.europa\.eu\/procedure\//i.test(href) ||
    /^https?:\/\/oeil\.europarl\.europa\.eu\//i.test(href) ||
    /^https?:\/\/eur-lex\.europa\.eu\/procedure\//i.test(href) ||
    /^https?:\/\/legislacja\.rcl\.gov\.pl\/lista/i.test(href) ||
    /^https?:\/\/www\.sejm\.gov\.pl\/Sejm10\.nsf\/PrzebiegProc\.xsp/i.test(href) ||
    /^https?:\/\/dziennikustaw\.gov\.pl\/DU\/?$/i.test(href)
  );
}

function genericBucket(href) {
  if (/law-tracker\.europa\.eu/i.test(href)) return 'law-tracker.europa.eu';
  if (/oeil\.europarl\.europa\.eu/i.test(href)) return 'oeil.europarl.europa.eu';
  if (/eur-lex\.europa\.eu\/procedure\//i.test(href)) return 'eur-lex.europa.eu/procedure';
  if (/legislacja\.rcl\.gov\.pl\/lista/i.test(href)) return 'legislacja.rcl.gov.pl/lista';
  if (/sejm\.gov\.pl\/Sejm10\.nsf\/PrzebiegProc\.xsp/i.test(href)) return 'sejm.gov.pl/PrzebiegProc.xsp';
  if (/dziennikustaw\.gov\.pl\/DU\/?$/i.test(href)) return 'dziennikustaw.gov.pl/DU (search)';
  return 'other';
}

// ============================================================================
// DELIVERABLE 1: FULL-DATASET INVARIANT AUDIT (ALL 6,672 RECORDS)
// ============================================================================
console.log(`[1/4] Auditing ALL ${ALL.length} records in data/dataset.json...`);

const d1 = {
  datasetDate: TODAY,
  totalRecords: ALL.length,
  countsBySource: {
    eu: D.eu.length,
    secondaryActs: (D.secondaryActs || []).length,
    comitology: (D.comitology || []).length,
    wplip: D.wplip.length,
    sejm: D.sejm.length,
  },
  check1_doneDates: {
    totalDoneSteps: 0,
    futureDate: { count: 0, examples: [] },
    missingDate: { count: 0, byStepName: {}, examples: [] },
    unparseableDate: { count: 0, examples: [] },
  },
  check2_malformedHref: {
    undefinedOrNullOrNaN: { count: 0, examples: [] },
    emptyHref: { count: 0, examples: [] },
    rawSpaces: { count: 0, examples: [] },
    invalidEli: { count: 0, examples: [] },
    pre2012DirectPdf: { count: 0, examples: [] },
  },
  check3_linkSpecificity: {
    totalDoneSteps: 0,
    doneNoHref: { count: 0, pct: 0, byStepName: {}, examples: [] },
    doneGenericOnly: { count: 0, pct: 0, byDomain: {}, examples: [] },
    doneStageSpecific: { count: 0, pct: 0 },
    cardsWithRepeatedHref: { count: 0, pct: 0, totalCards: 0, byCardKind: {}, examples: [] },
  },
  check4_legalLogic: {},
};

const pushEx = (arr, item, max = 5) => { if (arr.length < max) arr.push(item); };

// Map every record to route + metadata + rendered HTML
const allCards = [];
for (const x of D.eu) allCards.push({ kind: 'eu', subcat: x.id.split('/').pop(), route: '#/eu/' + encodeURIComponent(x.id), id: x.id, title: x.t || x.te || '', raw: x });
for (const s of D.secondaryActs || []) {
  const sid = s.id || s.c;
  const sub = A.isRtsAct(s) ? 'rts' : (A.isItsAct(s) ? 'its' : (s.k === 'del' ? 'del' : (A.isCouncilImplAct(s) ? 'impl-CONSIL' : 'impl-KE')));
  allCards.push({ kind: 'sec', subcat: sub, route: '#/akt/' + encodeURIComponent(sid), id: sid, title: s.t || s.te || '', raw: s });
}
for (const c of A.comitNormalized) allCards.push({ kind: 'sec', subcat: 'comitology', route: '#/akt/' + encodeURIComponent(c.id), id: c.id, title: c.t || '', raw: c });
for (const w of D.wplip) allCards.push({ kind: 'wp', subcat: 'wplip-' + (w.n[0] || '?').toUpperCase(), route: '#/wp/' + encodeURIComponent(w.n), id: w.n, title: w.t || '', raw: w });
for (const s of D.sejm) allCards.push({ kind: 'sejm', subcat: 'sejm', route: '#/sejm/' + encodeURIComponent(s.n), id: s.n, title: s.t || '', raw: s });

// Also check invalid ELI in raw Sejm records
for (const s of D.sejm) {
  if (s.eli && !/^(DU|MP)\/\d{4}\/\d+$/.test(s.eli)) {
    d1.check2_malformedHref.invalidEli.count++;
    pushEx(d1.check2_malformedHref.invalidEli.examples, { route: '#/sejm/' + s.n, title: s.t.slice(0, 90), offendingValue: s.eli });
  }
}

const nleLegalBasisStrings = new Map();
let nleTotal = 0, nlePending = 0, nleHidingEpTotal = 0, nleHidingEpPending = 0;
let euRegFinalDoneCount = 0, euRegFinalDoneSolelyEif = 0, euRegWithMultiEif = 0;
let euRegWithAppDates = 0, euRegFutureAppCur = 0, euRegVerifiedAppDone = 0;
const eliOrIsapLinks = [];

// P1-6: EU->PL Franken-track stitching & MP/-leakage invariants
const sjByNum = new Map(D.sejm.map(s => [s.n, s]));
const wpByNum = new Map(D.wplip.map(w => [w.n, w]));
const nonBillOrMpInEuSj = [];
const mpInStatutoryPrezOrDzu = [];
const unlinkedWpSjFrankenTrack = [];
const enactedStatusWhilePendingImpl = [];
for (const e of D.eu) {
  for (const sjN of e.sj || []) {
    const s = sjByNum.get(sjN);
    if (!s || !A.polishActKind(s).isBill || /^MP\//i.test(s.eli || '')) {
      nonBillOrMpInEuSj.push({ route: '#/eu/' + encodeURIComponent(e.id), sj: sjN, typ: s?.typ || 'missing', eli: s?.eli || '' });
    }
  }
  const st = A.euStatus(e);
  if (/^Wdrożony\b/i.test(st.txt || '')) {
    const hasPendingWp = (e.wp || []).some(n => {
      const w = wpByNum.get(n);
      if (!w || w.st === 'Wycofany' || A.wplipKind(w).kind !== 'bill') return false;
      const wsj = w.sj ? sjByNum.get(w.sj) : null;
      return !(wsj && /^DU\//i.test(wsj.eli || ''));
    });
    const hasPendingSj = (e.sj || []).some(n => {
      const s = sjByNum.get(n);
      return s && A.polishActKind(s).isBill && !/^DU\//i.test(s.eli || '') && !(s.sn?.veto && s.sn?.vetoRes === 'rejected');
    });
    if (hasPendingWp || hasPendingSj) {
      enactedStatusWhilePendingImpl.push({ route: '#/eu/' + encodeURIComponent(e.id), status: st.txt, wp: e.wp, sj: e.sj });
    }
  }
}

const cardByRoute = new Map(allCards.map(c => [c.route, c]));

// Store step-level external links for Deliverable 2 sampling
const stepLinkPool = []; // { sourceCardRoute, category, stepIndex, stepLabel, stepState, linkLabel, url, expectedIds }

function classifySejmCategory(s) {
  const pk = A.polishActKind(s);
  if (!pk.isBill) return 'sejm-non-bill';
  if (pk.isBudget) return 'sejm-budget';
  if (s.sn?.veto) return 'sejm-veto';
  if (s.sn?.tk || s.sn?.tkPost) return 'sejm-TK';
  if (s.sn?.senBack) return 'sejm-ping-pong';
  return s.ini === 'r' ? 'sejm-gov' : 'sejm-non-gov';
}

function expectedIdsForCard(card) {
  const ids = [];
  const r = card.raw;
  if (card.kind === 'eu') {
    ids.push(r.id, r.id.replace(/\/([A-Z]+)$/, '($1)'));
    const m = r.id.match(/^(\d{4})\/(\d+)\//);
    if (m) ids.push(`${m[1]}_${parseInt(m[2], 10)}`);
    if (r.com) ids.push(r.com);
    if (r.act) ids.push(r.act);
    if (r.hys?.id) ids.push(String(r.hys.id));
    if (r.cdoc) ids.push(r.cdoc);
    if (r.tdoc) ids.push(r.tdoc);
    for (const wN of r.wp || []) ids.push(wN);
    for (const sN of r.sj || []) {
      ids.push(String(sN));
      const sj = sjByNum.get(sN);
      if (sj?.eli) ids.push(sj.eli, sj.eli.split('/')[2]);
      if (sj?.sn?.rcl) ids.push(sj.sn.rcl);
      if (sj?.sn?.senPr) ids.push(String(sj.sn.senPr));
    }
  } else if (card.kind === 'sec') {
    if (r.c) ids.push(r.c);
    if (r.regId) ids.push(String(r.regId));
    if (r.base) ids.push(r.base);
    if (r.cm) ids.push(r.cm);
    if (r.eg) ids.push(r.eg);
  } else if (card.kind === 'wp') {
    ids.push(r.n);
    if (r.sj) {
      ids.push(String(r.sj));
      const sj = sjByNum.get(r.sj);
      if (sj?.eli) ids.push(sj.eli, sj.eli.split('/')[2]);
      if (sj?.sn?.rcl) ids.push(sj.sn.rcl);
      if (sj?.sn?.senPr) ids.push(String(sj.sn.senPr));
    }
  } else if (card.kind === 'sejm') {
    ids.push(String(r.n));
    if (r.eli) ids.push(r.eli, r.eli.split('/')[2]);
    if (r.sn?.senEli) ids.push(r.sn.senEli, r.sn.senEli.split('/')[2]);
    if (r.sn?.rcl) ids.push(r.sn.rcl);
    if (r.sn?.senPr) ids.push(String(r.sn.senPr));
    if (r.sn?.vetoPr) ids.push(String(r.sn.vetoPr));
  }
  return [...new Set(ids.filter(Boolean))];
}

for (const card of allCards) {
  const html = render(card.route);
  const steps = extractSteps(html);
  const allLinks = extractAllLinks(html);
  const cat = card.kind === 'sejm' ? classifySejmCategory(card.raw) : card.subcat;
  const expIds = expectedIdsForCard(card);

  // P1-6: Check MP/ leakage into statutory Prezydent / Dziennik Ustaw steps
  const isStatutoryCard = card.kind === 'eu' || (card.kind === 'sejm' && A.polishActKind(card.raw).isBill) || (card.kind === 'wp' && A.wplipKind(card.raw).kind === 'bill');
  if (isStatutoryCard) {
    for (const st of steps) {
      if ((st.label === 'Prezydent' || st.label === 'Dziennik Ustaw') && st.href && (/monitorpolski\.gov\.pl|\/MP\//i.test(st.href))) {
        mpInStatutoryPrezOrDzu.push({ route: card.route, stepLabel: st.label, href: st.href });
      }
    }
  }

  // P1-6: Check EU->PL Franken-track stitching across every Polish .track-block on EU cards
  if (card.kind === 'eu') {
    const blocks = html.split('<div class="track-block">').slice(2); // skip EU track (index 1)
    for (const blkHtml of blocks) {
      const bSteps = extractSteps(blkHtml);
      const wpStep = bSteps.find(s => s.label === 'Wykaz RM' && /^#\/wp\//.test(s.href));
      const sjStep = bSteps.find(s => s.label === 'Sejm' && /^#\/sejm\//.test(s.href));
      if (wpStep && sjStep) {
        const wpN = decodeURIComponent(wpStep.href.replace(/^#\/wp\//, ''));
        const sjN = decodeURIComponent(sjStep.href.replace(/^#\/sejm\//, ''));
        const w = wpByNum.get(wpN);
        const s = sjByNum.get(sjN);
        const authoritative = !!(w && s && (w.sj === s.n || s.wp === w.n || (w.rclU && s.sn?.rclU && w.rclU === s.sn.rclU)));
        if (!authoritative) {
          unlinkedWpSjFrankenTrack.push({ route: card.route, wp: wpN, sj: sjN });
        }
      }
    }
  }

  // Check 1 & Check 3 (per step)
  const stepHrefCounts = new Map();
  for (const st of steps) {
    if (st.href && /^https?:\/\//.test(st.href)) {
      stepHrefCounts.set(st.href, (stepHrefCounts.get(st.href) || 0) + 1);
      stepLinkPool.push({
        sourceCardRoute: card.route,
        category: cat,
        stepIndex: st.index,
        stepLabel: st.label,
        stepState: st.state,
        linkLabel: st.linkLabel,
        url: st.href,
        expectedIds: expIds,
      });
    } else if (st.href && st.href.startsWith('#/')) {
      stepHrefCounts.set(st.href, (stepHrefCounts.get(st.href) || 0) + 1);
    }

    if (st.state === 'done') {
      d1.check1_doneDates.totalDoneSteps++;
      d1.check3_linkSpecificity.totalDoneSteps++;

      // Date check
      if (!st.date) {
        d1.check1_doneDates.missingDate.count++;
        d1.check1_doneDates.missingDate.byStepName[st.label] = (d1.check1_doneDates.missingDate.byStepName[st.label] || 0) + 1;
        pushEx(d1.check1_doneDates.missingDate.examples, { route: card.route, title: card.title.slice(0, 80), offendingValue: `step[${st.index}] "${st.label}" date="" (meta="${st.sublabel}")` });
      } else {
        const iso = parsePlDate(st.date);
        if (!iso) {
          d1.check1_doneDates.unparseableDate.count++;
          pushEx(d1.check1_doneDates.unparseableDate.examples, { route: card.route, title: card.title.slice(0, 80), offendingValue: `step[${st.index}] "${st.label}" date="${st.date}"` });
        } else if (iso > TODAY) {
          d1.check1_doneDates.futureDate.count++;
          pushEx(d1.check1_doneDates.futureDate.examples, { route: card.route, title: card.title.slice(0, 80), offendingValue: `step[${st.index}] "${st.label}" date="${st.date}" (${iso} > ${TODAY})` });
        }
      }

      // Link specificity check
      if (!st.href) {
        d1.check3_linkSpecificity.doneNoHref.count++;
        d1.check3_linkSpecificity.doneNoHref.byStepName[st.label] = (d1.check3_linkSpecificity.doneNoHref.byStepName[st.label] || 0) + 1;
        pushEx(d1.check3_linkSpecificity.doneNoHref.examples, { route: card.route, title: card.title.slice(0, 80), offendingValue: `step[${st.index}] "${st.label}" (meta="${st.sublabel}")` });
      } else if (isGenericTrackerOrSearch(st.href)) {
        d1.check3_linkSpecificity.doneGenericOnly.count++;
        const gb = genericBucket(st.href);
        d1.check3_linkSpecificity.doneGenericOnly.byDomain[gb] = (d1.check3_linkSpecificity.doneGenericOnly.byDomain[gb] || 0) + 1;
        pushEx(d1.check3_linkSpecificity.doneGenericOnly.examples, { route: card.route, title: card.title.slice(0, 80), offendingValue: `step[${st.index}] "${st.label}" -> ${st.href} (${st.linkLabel})` });
      } else {
        d1.check3_linkSpecificity.doneStageSpecific.count++;
      }
    }
  }

  // Repeated exact href on >= 2 different steps on same card
  d1.check3_linkSpecificity.cardsWithRepeatedHref.totalCards++;
  const repeated = [...stepHrefCounts.entries()].filter(([, cnt]) => cnt >= 2);
  if (repeated.length) {
    d1.check3_linkSpecificity.cardsWithRepeatedHref.count++;
    d1.check3_linkSpecificity.cardsWithRepeatedHref.byCardKind[cat] = (d1.check3_linkSpecificity.cardsWithRepeatedHref.byCardKind[cat] || 0) + 1;
    pushEx(d1.check3_linkSpecificity.cardsWithRepeatedHref.examples, {
      route: card.route,
      title: card.title.slice(0, 80),
      offendingValue: repeated.map(([u, c]) => `${c}x ${u}`).join(' ; '),
    });
  }

  // Check 2 (all hrefs in card HTML) + also collect non-step external links (e.g. Dz.U. PDF, NIM, Orka, RCL direct) for Deliverable 2
  for (const { href, label } of allLinks) {
    if (href.startsWith('javascript:')) continue;
    if (href === '') {
      d1.check2_malformedHref.emptyHref.count++;
      pushEx(d1.check2_malformedHref.emptyHref.examples, { route: card.route, title: card.title.slice(0, 80), offendingValue: `empty href on "${label}"` });
    }
    if (/\b(undefined|null|NaN)\b/.test(href)) {
      d1.check2_malformedHref.undefinedOrNullOrNaN.count++;
      pushEx(d1.check2_malformedHref.undefinedOrNullOrNaN.examples, { route: card.route, title: card.title.slice(0, 80), offendingValue: href });
    }
    if (/\s/.test(href)) {
      d1.check2_malformedHref.rawSpaces.count++;
      pushEx(d1.check2_malformedHref.rawSpaces.examples, { route: card.route, title: card.title.slice(0, 80), offendingValue: href });
    }
    if (/[DM](19\d\d|200\d|201[01])\d+01\.pdf$/i.test(href)) {
      d1.check2_malformedHref.pre2012DirectPdf.count++;
      pushEx(d1.check2_malformedHref.pre2012DirectPdf.examples, { route: card.route, title: card.title.slice(0, 80), offendingValue: href });
    }
    if (/eli\.gov\.pl|isap\.sejm\.gov\.pl/i.test(href)) {
      eliOrIsapLinks.push({ route: card.route, href, label });
    }
    if (/^https?:\/\//.test(href) && !href.startsWith('https://promenu123.github.io')) {
      // Include document-section & registry-bar links in Deliverable 2 pool with stepIndex=0
      if (!steps.some(s => s.href === href)) {
        stepLinkPool.push({
          sourceCardRoute: card.route,
          category: cat,
          stepIndex: 0,
          stepLabel: 'Rejestry / dokumenty',
          stepState: 'card-link',
          linkLabel: label.slice(0, 60),
          url: href,
          expectedIds: expIds,
        });
      }
    }
  }

  // Deliverable 1.4g — NLE check
  if (card.kind === 'eu' && card.subcat === 'NLE') {
    nleTotal++;
    const euState = A.analyzeEuState(card.raw);
    const isPend = euState.phase !== 'oj' && euState.phase !== 'withdrawn' && euState.phase !== 'rejected';
    if (isPend) nlePending++;
    const hasEpStep = steps.some(s => /PE|Parlament/i.test(s.label));
    if (!hasEpStep) {
      nleHidingEpTotal++;
      if (isPend) nleHidingEpPending++;
    }
    const scardM = html.match(/<div class="scard-k">Charakter i procedura<\/div>[\s\S]*?<div class="scard-s">([^<]*)</);
    const trackM = html.match(/<span class="track-title eu">([^<]*)</);
    const basisKey = `card="${scardM ? decodeEntities(scardM[1]).trim() : ''}" | track="${trackM ? decodeEntities(trackM[1]).trim() : ''}"`;
    nleLegalBasisStrings.set(basisKey, (nleLegalBasisStrings.get(basisKey) || 0) + 1);
  }

  // Deliverable 1.4h — EU Regulations final step applicability check
  if (card.kind === 'eu' && card.raw.act && card.raw.act[5] === 'R') {
    const eifs = card.raw.eif || [];
    const apps = card.raw.app || [];
    if (eifs.length > 1) euRegWithMultiEif++;
    if (apps.length > 0) euRegWithAppDates++;
    const finalRegStep = steps.find(s => /^Wejście w życie/i.test(s.label));
    if (finalRegStep && finalRegStep.state === 'cur' && apps.some(d => d > TODAY)) euRegFutureAppCur++;
    if (finalRegStep && finalRegStep.state === 'done') {
      euRegFinalDoneCount++;
      if (apps.length > 0) euRegVerifiedAppDone++;
      else euRegFinalDoneSolelyEif++;
    }
  }
}

// Compute percentages for Check 3
const tds = d1.check3_linkSpecificity.totalDoneSteps || 1;
d1.check3_linkSpecificity.doneNoHref.pct = Number(((d1.check3_linkSpecificity.doneNoHref.count / tds) * 100).toFixed(2));
d1.check3_linkSpecificity.doneGenericOnly.pct = Number(((d1.check3_linkSpecificity.doneGenericOnly.count / tds) * 100).toFixed(2));
d1.check3_linkSpecificity.doneStageSpecific.pct = Number(((d1.check3_linkSpecificity.doneStageSpecific.count / tds) * 100).toFixed(2));
d1.check3_linkSpecificity.cardsWithRepeatedHref.pct = Number(((d1.check3_linkSpecificity.cardsWithRepeatedHref.count / d1.check3_linkSpecificity.cardsWithRepeatedHref.totalCards) * 100).toFixed(2));

// Deliverable 1.4a — isEpEv() audit across ALL EU event codes
const allEvCodes = new Set();
for (const e of D.eu) for (const [, c] of e.ev || []) allEvCodes.add(c);
const epMatchedAll = [...allEvCodes].filter(c => A.isEpEv(c)).sort();
const epMatchedWithConsilOrCom = epMatchedAll.filter(c => /_byCONSIL|_byCOM/i.test(c));

// Deliverable 1.4b — Sejm isBudget + ALL Sejm bills containing "budżet"
const sejmBudgetAll = [];
for (const s of D.sejm) {
  const pk = A.polishActKind(s);
  const hasWord = /budżet/i.test(s.t || '');
  if (pk.isBudget || (pk.isBill && hasWord)) {
    sejmBudgetAll.push({ n: s.n, typ: s.typ, title: s.t, isBudget: !!pk.isBudget, matchedShort: pk.short });
  }
}

// Deliverable 1.4c — ALL Sejm records flagged with veto / TK
const sejmVetoTkAll = [];
for (const s of D.sejm) {
  const sn = s.sn;
  if (!sn?.veto && !sn?.tk && !sn?.tkPost) continue;
  const html = render('#/sejm/' + encodeURIComponent(s.n));
  const steps = extractSteps(html);
  const kind = sn.veto
    ? (sn.vetoRes === 'rejected' ? 'veto (fallen)' : (sn.vetoRes === 'overridden' ? 'veto (overridden)' : `veto (${sn.vetoRes || 'pending'})`))
    : (sn.tkPost || ((sn.tk && (s.eli || s.du)) ? true : false) ? 'post-enactment TK' : 'pre-enactment TK');
  sejmVetoTkAll.push({
    n: s.n,
    title: s.t,
    eli: s.eli || '',
    du: s.du || '',
    classification: kind,
    vetoDate: sn.veto || '',
    tkDate: sn.tk || sn.tkPost || '',
    renderedSteps: steps.map(st => `${st.index}:${st.label}[${st.state}]${st.sublabel ? '(' + st.sublabel + ')' : ''}`).join(' -> '),
  });
}

// Deliverable 1.4d — ALL Sejm non-bills involving RPO / NIK / RPD / UODO / IPN / referendum
const sejmSpecialNonBills = [];
const nonBillRx = /\bRPO\b|Rzecznik[a-z]* Praw Obywatelskich|\bNIK\b|Najwyższej Izby Kontroli|\bRPD\b|Rzecznik[a-z]* Praw Dziecka|\bUODO\b|Ochrony Danych Osobowych|\bIPN\b|Instytut[a-z]* Pamięci Narodowej|referendum/i;
for (const s of D.sejm) {
  const pk = A.polishActKind(s);
  if (pk.isBill) continue;
  if (!nonBillRx.test(s.t || '')) continue;
  const html = render('#/sejm/' + encodeURIComponent(s.n));
  const steps = extractSteps(html);
  sejmSpecialNonBills.push({
    n: s.n,
    typ: s.typ,
    eli: s.eli || '',
    title: s.t,
    hasSenateStep: steps.some(st => /Senat/i.test(st.label)),
    hasDuOrMpStep: steps.some(st => /Dziennik Ustaw|Monitor Polski/i.test(st.label)),
    renderedSteps: steps.map(st => `${st.index}:${st.label}[${st.state}]${st.sublabel ? '(' + st.sublabel + ')' : ''}`).join(' -> '),
  });
}

// Deliverable 1.4e — ALL EU Delegated Acts with PUBLISHED_URGENCY_PROCEDURE, ADOPTED_URGENCY_PROCEDURE, or OBJECTED
const delUrgObj = [];
for (const s of D.secondaryActs || []) {
  if (s.k !== 'del') continue;
  if (!/URGENCY|OBJECTED/i.test(s.st || '')) continue;
  const sid = s.id || s.c;
  const html = render('#/akt/' + encodeURIComponent(sid));
  const steps = extractSteps(html);
  delUrgObj.push({
    id: sid,
    route: '#/akt/' + encodeURIComponent(sid),
    st: s.st,
    title: s.t || s.te || '',
    steps: steps.map(st => ({ index: st.index, label: st.label, state: st.state, date: st.date, sublabel: st.sublabel })),
  });
}

// Deliverable 1.4f — Breakdown of ALL distinct values of `op` in comitology/impl acts
const opBreakdown = new Map();
for (const c of A.comitNormalized) {
  const key = `${c.op || '(empty)'} || pt=${c.pt || '(empty)'}`;
  if (!opBreakdown.has(key)) {
    const html = render('#/akt/' + encodeURIComponent(c.id));
    const steps = extractSteps(html);
    opBreakdown.set(key, {
      op: c.op || '(empty)',
      pt: c.pt || '(empty)',
      count: 0,
      sampleId: c.id,
      mappedOpPl: A.comitOpPl(c.op, c.pt),
      stepStates: steps.map(st => `${st.index}:${st.label}[${st.state}](${st.sublabel})`).join(' -> '),
    });
  }
  opBreakdown.get(key).count++;
}
// Also check if any secondaryActs (impl) have `op`
const secImplOps = new Set((D.secondaryActs || []).filter(s => s.op).map(s => s.op));

// Deliverable 1.4h — Check JSON keys across entire dataset.json for applicability fields
const allJsonKeys = new Set();
const collectKeys = (obj, depth = 0) => {
  if (!obj || typeof obj !== 'object' || depth > 4) return;
  if (Array.isArray(obj)) {
    for (let i = 0; i < Math.min(obj.length, 30); i++) collectKeys(obj[i], depth + 1);
    return;
  }
  for (const k of Object.keys(obj)) {
    allJsonKeys.add(k);
    collectKeys(obj[k], depth + 1);
  }
};
collectKeys(D);
const applicabilityKeys = [...allJsonKeys].filter(k => /app|eif|date|eff|dl|end|start/i.test(k)).sort();

d1.check4_legalLogic = {
  a_isEpEv: {
    matchedWithConsilOrCom: epMatchedWithConsilOrCom,
    allMatchedEventCodes: epMatchedAll,
    totalDistinctEventCodesInDataset: allEvCodes.size,
  },
  b_sejmBudget: {
    matchedIsBudgetCount: sejmBudgetAll.filter(x => x.isBudget).length,
    unmatchedWithBudzetWordCount: sejmBudgetAll.filter(x => !x.isBudget).length,
    records: sejmBudgetAll,
  },
  c_sejmVetoAndTk: {
    totalFlagged: sejmVetoTkAll.length,
    countsByClass: sejmVetoTkAll.reduce((acc, r) => { acc[r.classification] = (acc[r.classification] || 0) + 1; return acc; }, {}),
    records: sejmVetoTkAll,
  },
  d_sejmSpecialNonBills: {
    totalMatched: sejmSpecialNonBills.length,
    records: sejmSpecialNonBills,
  },
  e_delegatedUrgencyOrObjected: delUrgObj,
  f_comitologyOpBreakdown: {
    distinctOpPlusPtCombos: [...opBreakdown.values()].sort((a, b) => b.count - a.count),
    secondaryActsWithOpField: [...secImplOps],
  },
  g_euNle: {
    totalNle: nleTotal,
    pendingNle: nlePending,
    nleHidingEpTotal,
    nleHidingEpPending,
    legalBasisStringsDisplayed: Object.fromEntries(nleLegalBasisStrings.entries()),
  },
  h_euRegulationsEif: {
    totalPublishedRegulations: D.eu.filter(e => e.act && e.act[5] === 'R').length,
    regulationsWithAppDates: euRegWithAppDates,
    regulationsWithFutureAppMarkedCur: euRegFutureAppCur,
    regulationsWithFinalStepDone: euRegFinalDoneCount,
    regulationsDoneWithVerifiedAppDates: euRegVerifiedAppDone,
    regulationsDoneSolelyFromEifLeToday: euRegFinalDoneSolelyEif,
    regulationsWithMultipleEifDates: euRegWithMultiEif,
    dateApplicabilityKeyExistsInDatasetJson: allJsonKeys.has('app') || allJsonKeys.has('date_applicability') || allJsonKeys.has('dateApplicability') || allJsonKeys.has('appDate'),
    allDateRelatedKeysInDatasetJson: applicabilityKeys,
    noteOnEifField: 'scripts/fetch-data.mjs ingests CELLAR OWL owl:Axiom ann:type_of_date annotations to split entry-into-force (EV -> eif[]) from date-of-applicability (MA -> app[]). In src/app.js, directRegStep checks ALL dates in app[] and eif[]; if any date > TODAY, state is "cur" ("stosowanie etapowe od ..."); when app[] is empty, meta explicitly states "Weszło w życie (sprawdź datę stosowania)" instead of claiming unverified "obowiązuje bezpośrednio".',
  },
  i_euPlStitchingAndMpLeak: {
    nonBillOrMpInEuSjCount: nonBillOrMpInEuSj.length,
    nonBillOrMpInEuSjExamples: nonBillOrMpInEuSj.slice(0, 5),
    mpInStatutoryPrezOrDzuCount: mpInStatutoryPrezOrDzu.length,
    mpInStatutoryPrezOrDzuExamples: mpInStatutoryPrezOrDzu.slice(0, 5),
    unlinkedWpSjFrankenTrackCount: unlinkedWpSjFrankenTrack.length,
    unlinkedWpSjFrankenTrackExamples: unlinkedWpSjFrankenTrack.slice(0, 5),
    enactedStatusWhilePendingImplCount: enactedStatusWhilePendingImpl.length,
    enactedStatusWhilePendingImplExamples: enactedStatusWhilePendingImpl.slice(0, 5),
  },
  extra_eliOrIsapLinksCount: eliOrIsapLinks.length,
};

// ============================================================================
// DELIVERABLE 2: STRATIFIED LIVE HTTP + SOFT-404 + CONTENT RELEVANCE CHECK (300+ URLs)
// ============================================================================
console.log('[2/4] Building stratified 350+ outbound URL sample across ALL domains & categories...');

const pickN = (arr, n) => {
  if (arr.length <= n) return arr;
  const out = [];
  const step = arr.length / n;
  for (let i = 0; i < n; i++) out.push(arr[Math.floor(i * step)]);
  return out;
};

function domainBucket(url) {
  const u = new URL(url);
  const h = u.hostname.toLowerCase();
  if (h === 'eur-lex.europa.eu') {
    if (/national-transposition|NIM/i.test(url)) return 'eur-lex.europa.eu (NIM)';
    if (/\/procedure\//i.test(url)) return 'eur-lex.europa.eu (procedure)';
    return 'eur-lex.europa.eu (CELEX)';
  }
  if (h === 'ec.europa.eu' && /have-your-say/i.test(url)) return 'have-your-say (ec.europa.eu)';
  if (h === 'have-your-say.ec.europa.eu') return 'have-your-say.ec.europa.eu';
  if (h === 'ec.europa.eu' && /comitology-register/i.test(url)) return 'ec.europa.eu/comitology-register';
  if (h === 'ec.europa.eu' && /expert-groups-register/i.test(url)) return 'ec.europa.eu/expert-groups';
  if (h === 'webgate.ec.europa.eu') return 'webgate.ec.europa.eu/regdel';
  if (h === 'legislacja.rcl.gov.pl' && /\/lista/i.test(url)) return 'legislacja.rcl.gov.pl (search)';
  if (h === 'legislacja.rcl.gov.pl') return 'legislacja.rcl.gov.pl (direct)';
  if (h === 'www.sejm.gov.pl' && /druk\.xsp/i.test(url)) return 'sejm.gov.pl (druk.xsp)';
  if (h === 'www.sejm.gov.pl' && /PrzebiegProc\.xsp/i.test(url)) return 'sejm.gov.pl (PrzebiegProc.xsp)';
  if (h === 'dziennikustaw.gov.pl' && /\.pdf$/i.test(url)) return 'dziennikustaw.gov.pl (PDF)';
  if (h === 'dziennikustaw.gov.pl') return 'dziennikustaw.gov.pl (HTML)';
  if (h === 'monitorpolski.gov.pl' && /\.pdf$/i.test(url)) return 'monitorpolski.gov.pl (PDF)';
  if (h === 'monitorpolski.gov.pl') return 'monitorpolski.gov.pl (HTML)';
  return h;
}

// Deduplicate pool by URL while keeping richest step metadata (prefer stepIndex > 0)
const uniqueByUrl = new Map();
for (const entry of stepLinkPool) {
  const prev = uniqueByUrl.get(entry.url);
  if (!prev || (prev.stepIndex === 0 && entry.stepIndex > 0)) {
    uniqueByUrl.set(entry.url, { ...entry, domainBucket: domainBucket(entry.url) });
  }
}

// Add 100% of links from data/legal-basis.json (eu, pl, vocabularies)
const lbEntries = [];
for (const item of LB.eu || []) {
  lbEntries.push({
    sourceCardRoute: 'data/legal-basis.json#eu',
    category: 'legal-basis',
    stepIndex: 0,
    stepLabel: item.name,
    stepState: 'ref',
    linkLabel: item.latest || item.baseCelex || item.name,
    url: item.url,
    expectedIds: [item.baseCelex, item.latest].filter(Boolean),
    domainBucket: domainBucket(item.url),
  });
}
for (const item of LB.pl || []) {
  lbEntries.push({
    sourceCardRoute: 'data/legal-basis.json#pl',
    category: 'legal-basis',
    stepIndex: 0,
    stepLabel: item.name,
    stepState: 'ref',
    linkLabel: item.latestEli || item.baseEli,
    url: item.url,
    expectedIds: [item.latestEli, item.latestEli?.split('/')[2]].filter(Boolean),
    domainBucket: domainBucket(item.url),
  });
}
for (const item of LB.vocabularies || []) {
  lbEntries.push({
    sourceCardRoute: 'data/legal-basis.json#vocabularies',
    category: 'legal-basis',
    stepIndex: 0,
    stepLabel: `EU Vocabulary: ${item.name}`,
    stepState: 'ref',
    linkLabel: item.name,
    url: item.uri,
    expectedIds: [item.name.toLowerCase().replace(/\s+/g, '-')],
    domainBucket: domainBucket(item.uri),
  });
}

// Stratify across ALL domain buckets (target 18-22 per target domain + 100% of legal-basis + ensure every document category represented!)
const byDom = new Map();
for (const e of uniqueByUrl.values()) {
  if (!byDom.has(e.domainBucket)) byDom.set(e.domainBucket, []);
  byDom.get(e.domainBucket).push(e);
}

const TARGET_PER_DOM = {
  'law-tracker.europa.eu': 20,
  'oeil.europarl.europa.eu': 22,
  'eur-lex.europa.eu (CELEX)': 22,
  'eur-lex.europa.eu (procedure)': 15,
  'eur-lex.europa.eu (NIM)': 15,
  'have-your-say (ec.europa.eu)': 20,
  'webgate.ec.europa.eu/regdel': 20,
  'ec.europa.eu/comitology-register': 20,
  'ec.europa.eu/expert-groups': 10,
  'data.consilium.europa.eu': 20,
  'legislacja.rcl.gov.pl (direct)': 18,
  'legislacja.rcl.gov.pl (search)': 18,
  'www.gov.pl': 20,
  'sejm.gov.pl (druk.xsp)': 18,
  'sejm.gov.pl (PrzebiegProc.xsp)': 18,
  'orka.sejm.gov.pl': 20,
  'dziennikustaw.gov.pl (HTML)': 20,
  'dziennikustaw.gov.pl (PDF)': 20,
  'monitorpolski.gov.pl (HTML)': 15,
  'monitorpolski.gov.pl (PDF)': 15,
};

const selectedMap = new Map();
// 1. Always include 100% of legal-basis.json
for (const e of lbEntries) selectedMap.set(e.url, e);
// 2. Include stratified pick per domain (stratified internally by category!)
for (const [dom, list] of byDom.entries()) {
  const cap = TARGET_PER_DOM[dom] ?? 10;
  // Sort by category then URL so pickN spreads evenly across categories
  const sorted = [...list].sort((a, b) => a.category.localeCompare(b.category) || a.url.localeCompare(b.url));
  for (const e of pickN(sorted, cap)) {
    if (!selectedMap.has(e.url)) selectedMap.set(e.url, e);
  }
}
// 3. Guarantee every category has at least 4 links sampled
const byCatCount = {};
for (const e of selectedMap.values()) byCatCount[e.category] = (byCatCount[e.category] || 0) + 1;
const allByCat = new Map();
for (const e of uniqueByUrl.values()) {
  if (!allByCat.has(e.category)) allByCat.set(e.category, []);
  allByCat.get(e.category).push(e);
}
for (const [cat, list] of allByCat.entries()) {
  if ((byCatCount[cat] || 0) < 5) {
    for (const e of pickN(list, 5)) {
      if (!selectedMap.has(e.url)) selectedMap.set(e.url, e);
    }
  }
}

const sampleUrls = [...selectedMap.values()];
console.log(`Selected ${sampleUrls.length} distinct outbound URLs across ${new Set(sampleUrls.map(x => x.domainBucket)).size} domain buckets and ${new Set(sampleUrls.map(x => x.category)).size} categories.`);

// Polite live fetcher (concurrency 5, serial throttle on RCL, 15s timeout, browser UA)
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const BASE_HEADERS = {
  'User-Agent': UA,
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,application/pdf,*/*;q=0.8',
  'Accept-Language': 'pl-PL,pl;q=0.9,en-US;q=0.8,en;q=0.7',
  'Accept-Encoding': 'identity',
};

const sleep = ms => new Promise(r => setTimeout(r, ms));
let rclGate = Promise.resolve();
function throttleHost(host, fn) {
  if (host === 'legislacja.rcl.gov.pl') {
    const p = rclGate.then(async () => { await sleep(350); return fn(); });
    rclGate = p.catch(() => {});
    return p;
  }
  return fn();
}

function extractTitleAndSnippet(html) {
  const titleM = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleM ? decodeEntities(titleM[1].replace(/\s+/g, ' ').trim()).slice(0, 160) : '';
  const body = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ');
  const snippet = decodeEntities(body.replace(/\s+/g, ' ').trim()).slice(0, 250);
  return { title, snippet };
}

async function apiCrossCheck(entry) {
  const url = entry.url;
  try {
    // EUR-Lex CELEX -> CELLAR REST
    const cm = url.match(/CELEX:([^&#]+)/i);
    if (cm) {
      const celex = decodeURIComponent(cm[1]).replace(/\/TXT$/i, '');
      const enc = encodeURIComponent(celex).replace(/\(/g, '%28').replace(/\)/g, '%29');
      const r = await fetch(`https://publications.europa.eu/resource/celex/${enc}`, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(10000) });
      return `CELLAR(${celex})=${r.status}`;
    }
    // Sejm druk / process -> official Sejm REST API
    const sm = url.match(/sejm\.gov\.pl\/Sejm10\.nsf\/(druk|PrzebiegProc)\.xsp\?nr=([^&]+)/i);
    if (sm) {
      const ep = sm[1].toLowerCase() === 'druk'
        ? `https://api.sejm.gov.pl/sejm/term10/prints/${sm[2]}`
        : `https://api.sejm.gov.pl/sejm/term10/processes/${sm[2]}`;
      const r = await fetch(ep, { signal: AbortSignal.timeout(10000) });
      return `SejmAPI(${sm[1]}#${sm[2]})=${r.status}`;
    }
    // Have Your Say -> official BRP API
    const hm = url.match(/have-your-say\/initiatives\/(\d+)/i);
    if (hm) {
      const r = await fetch(`https://ec.europa.eu/info/law/better-regulation/brpapi/groupInitiatives/${hm[1]}`, { signal: AbortSignal.timeout(10000) });
      return `HYS-BRP-API(#${hm[1]})=${r.status}`;
    }
    // RegDel -> official RegDel API
    const rm = url.match(/delegatedActs\/(\d+)/i);
    if (rm) {
      const r = await fetch(`https://webgate.ec.europa.eu/regdel/web/delegatedActs/${rm[1]}`, { signal: AbortSignal.timeout(10000) });
      return `RegDel-API(#${rm[1]})=${r.status}`;
    }
    // Comitology Register -> official Comitology front API
    const cmm = url.match(/comitology-register\/screen\/documents\/(\d+)\/(\d+)\/consult/i);
    if (cmm) {
      const r = await fetch(`https://ec.europa.eu/transparency/comitology-register/core/api/front/documents/${cmm[1]}/${cmm[2]}?lang=en`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
      const txt = r.ok ? await r.text() : '';
      const hasDoc = /"title"\s*:/.test(txt);
      return `Comitology-API(${cmm[1]}/${cmm[2]})=${r.status}(match=${hasDoc})`;
    }
    // Expert Groups Register -> official Expert Groups search API
    const egm = url.match(/expert-groups-register\/screen\/expert-groups\/consult[^#]*groupCode=([^&#]+)/i);
    if (egm) {
      const code = decodeURIComponent(egm[1]).trim();
      const r = await fetch('https://ec.europa.eu/transparency/expert-groups-register/core/api/front/expertGroups/search?page=0&size=5', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ code }),
        signal: AbortSignal.timeout(10000),
      });
      const j = r.ok ? await r.json().catch(() => null) : null;
      const tot = j?.totalElements ?? 0;
      return `ExpertGroups-API(${code})=${r.status}(total=${tot})`;
    }
    // Law Tracker -> OEIL cross-check
    const lm = url.match(/law-tracker\.europa\.eu\/procedure\/(\d{4})_(\d+)/i);
    if (lm) {
      const ref = `${lm[1]}/${lm[2].padStart(4, '0')}(COD)`;
      const r = await fetch(`https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=${encodeURIComponent(ref)}`, { headers: BASE_HEADERS, signal: AbortSignal.timeout(10000) });
      const t = await r.text();
      return `OEIL(${ref})=${r.status}(match=${t.includes(ref)})`;
    }
  } catch (e) {
    return `API-ERR(${e.message})`;
  }
  return '';
}

async function testLiveUrl(entry) {
  const { url, expectedIds, domainBucket: dom } = entry;
  const host = new URL(url).hostname.toLowerCase();
  const baseOut = {
    sourceCardRoute: entry.sourceCardRoute,
    category: entry.category,
    domainBucket: dom,
    stepIndex: entry.stepIndex,
    stepLabel: entry.stepLabel,
    stepState: entry.stepState,
    linkLabel: entry.linkLabel,
    url,
    httpStatus: null,
    finalUrl: '',
    contentType: '',
    title: '',
    snippet: '',
    isPdf: false,
    pdfStartsWithHeader: false,
    pdfBytes: 0,
    matchedId: '',
    verdict: 'FAIL',
    reason: '',
    apiCrossCheck: '',
  };

  try {
    const res = await throttleHost(host, async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          return await fetch(url, { method: 'GET', redirect: 'follow', headers: BASE_HEADERS, signal: AbortSignal.timeout(15000) });
        } catch (err) {
          if (attempt === 1) throw err;
          await sleep(500);
        }
      }
    });

    baseOut.httpStatus = res.status;
    baseOut.finalUrl = res.url;
    const ct = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    baseOut.contentType = ct;

    const buf = Buffer.from(await res.arrayBuffer());
    const looksPdf = ct.includes('pdf') || /\.pdf($|\?)/i.test(url) || buf.subarray(0, 5).toString('latin1') === '%PDF-';

    // Handle HTTP status blocks / errors first
    if (res.status === 403 || res.status === 429) {
      baseOut.verdict = 'BLOCKED';
      baseOut.reason = `HTTP ${res.status} (WAF / rate limit)`;
      baseOut.apiCrossCheck = await apiCrossCheck(entry);
      return baseOut;
    }
    if (res.status === 202) {
      const { title, snippet } = extractTitleAndSnippet(buf.toString('utf8'));
      baseOut.title = title;
      baseOut.snippet = snippet;
      baseOut.verdict = 'BLOCKED';
      baseOut.reason = `HTTP 202 AWS WAF / Akamai JS challenge (len=${buf.length})`;
      baseOut.apiCrossCheck = await apiCrossCheck(entry);
      return baseOut;
    }
    if (res.status >= 400) {
      baseOut.verdict = 'FAIL';
      baseOut.reason = `HTTP ${res.status}`;
      baseOut.apiCrossCheck = await apiCrossCheck(entry);
      return baseOut;
    }

    // PDF verification
    if (looksPdf) {
      baseOut.isPdf = true;
      baseOut.pdfBytes = buf.length;
      baseOut.pdfStartsWithHeader = buf.subarray(0, 5).toString('latin1') === '%PDF-';
      if (res.status === 200 && baseOut.pdfStartsWithHeader && buf.length > 1000) {
        baseOut.verdict = 'PASS';
        baseOut.reason = `Valid PDF (${buf.length} bytes, starts with %PDF-)`;
      } else {
        baseOut.verdict = 'FAIL';
        baseOut.reason = `Broken PDF (status=${res.status}, header=${baseOut.pdfStartsWithHeader}, bytes=${buf.length})`;
      }
      return baseOut;
    }

    // RDF/XML / Turtle / JSON (EU Vocabularies URIs in legal-basis.json!)
    if (ct.includes('rdf') || ct.includes('xml') || ct.includes('json') || ct.includes('turtle')) {
      const rawTxt = buf.toString('utf8');
      baseOut.snippet = rawTxt.replace(/\s+/g, ' ').trim().slice(0, 250);
      const hit = (expectedIds || []).find(id => rawTxt.toLowerCase().includes(String(id).toLowerCase()));
      baseOut.matchedId = hit || '';
      baseOut.verdict = res.status === 200 && rawTxt.length > 200 ? 'PASS' : 'FAIL';
      baseOut.reason = baseOut.verdict === 'PASS' ? `Structured ${ct} (${buf.length} bytes)` : `Short/empty ${ct}`;
      return baseOut;
    }

    // HTML verification
    // Detect ISO-8859-2 (orka.sejm.gov.pl!) vs UTF-8
    const rawLatin = buf.toString('latin1');
    const isIso2 = /charset\s*=\s*iso-8859-2/i.test(rawLatin.slice(0, 600));
    const html = isIso2 ? new TextDecoder('iso-8859-2').decode(buf) : buf.toString('utf8');
    const { title, snippet } = extractTitleAndSnippet(html);
    baseOut.title = title;
    baseOut.snippet = snippet;

    // Anti-bot / WAF captcha detection (e.g. sejm.gov.pl Human Verification, RCL F5 BIG-IP "Request Rejected", AWS WAF robot check)
    if (/Human Verification|Please enable JavaScript to view the page content|verify that you're not a robot|Access Denied|Checking your browser|The requested URL was rejected|Request Rejected/i.test(snippet + ' ' + title)) {
      baseOut.verdict = 'BLOCKED';
      baseOut.reason = /Request Rejected|requested URL was rejected/i.test(snippet + ' ' + title)
        ? 'F5 BIG-IP WAF "Request Rejected" block on RCL'
        : 'Bot-check / JS verification gate on HTML';
      baseOut.apiCrossCheck = await apiCrossCheck(entry);
      return baseOut;
    }

    // Soft-404 checks
    const isRootSearch = /\/(DU|MP)\/?$/i.test(url);
    const soft404Rx = /Nie znaleziono strony|Strona nie została znaleziona|Brak dokumentu|Podany dokument nie istnieje|Nie znaleziono projektu|Page not found|Document not found|404 Not Found|<title>\s*Error\s*<\/title>/i;
    if (!isRootSearch && (soft404Rx.test(title) || soft404Rx.test(snippet) || (dom === 'dziennikustaw.gov.pl (HTML)' && /Nie znaleziono|nie istnieje/i.test(html)) || (dom === 'monitorpolski.gov.pl (HTML)' && /Nie znaleziono|nie istnieje/i.test(html)))) {
      baseOut.verdict = 'FAIL';
      baseOut.reason = `Soft-404 detected in HTML ("${title || snippet.slice(0, 80)}")`;
      return baseOut;
    }

    // RCL search page check
    if (dom === 'legislacja.rcl.gov.pl (search)') {
      const hasProj = /\/projekt\/\d+/.test(html);
      const idMatch = (expectedIds || []).find(id => html.includes(id));
      baseOut.matchedId = idMatch || '';
      if (!hasProj) {
        baseOut.verdict = 'FAIL';
        baseOut.reason = 'RCL search returned 0 projects (empty search results)';
      } else {
        baseOut.verdict = 'WARN';
        baseOut.reason = `RCL search returns matching project(s), but URL is a search fallback page rather than direct /projekt/ link (idMatch=${idMatch || 'none'})`;
      }
      return baseOut;
    }

    // Root DU search page (e.g. for RM regulations where Dz.U. number is not in WPLiP CSV)
    if (isRootSearch) {
      baseOut.verdict = 'WARN';
      baseOut.reason = 'Generic Dz.U./M.P. root search page (not a specific act)';
      return baseOut;
    }

    // Known client-side Angular SPAs (HTML shell returns 200 without SSR procedure/act ID!)
    const isClientSpa = (
      dom === 'law-tracker.europa.eu' ||
      dom === 'have-your-say (ec.europa.eu)' ||
      dom === 'webgate.ec.europa.eu/regdel' ||
      dom === 'ec.europa.eu/comitology-register' ||
      dom === 'ec.europa.eu/expert-groups'
    );
    if (isClientSpa) {
      baseOut.apiCrossCheck = await apiCrossCheck(entry);
      const apiOk = /=200/.test(baseOut.apiCrossCheck);
      const api404 = /=404/.test(baseOut.apiCrossCheck);
      if (api404) {
        baseOut.verdict = 'FAIL';
        baseOut.reason = `SPA shell HTTP 200, but backing official API returned 404 (${baseOut.apiCrossCheck})`;
      } else if (dom === 'law-tracker.europa.eu') {
        baseOut.verdict = 'WARN';
        baseOut.reason = `Angular SPA overview page (HTTP 200 shell; ID rendered client-side; ${baseOut.apiCrossCheck || 'no API check'})`;
      } else {
        baseOut.verdict = 'WARN';
        baseOut.reason = `Client-side Angular SPA shell (HTTP 200; ID not in static HTML; ${baseOut.apiCrossCheck || 'no API check'})`;
      }
      return baseOut;
    }

    // Standard SSR HTML relevance check: does HTML mention at least one expected ID (or act position/title)?
    const lowerHtml = html.toLowerCase();
    let matched = (expectedIds || []).find(id => lowerHtml.includes(String(id).toLowerCase()));
    if (!matched && (dom === 'dziennikustaw.gov.pl (HTML)' || dom === 'monitorpolski.gov.pl (HTML)')) {
      const m = url.match(/\/(DU|MP)\/(\d{4})\/(\d+)$/i);
      if (m && (html.includes(`poz. ${m[3]}`) || html.includes(`${m[2]}`) && /\.pdf/i.test(html))) matched = `${m[1]}/${m[2]}/${m[3]}`;
    }
    if (!matched && dom === 'orka.sejm.gov.pl') {
      const m = url.match(/\/(\d+)_u\.htm/i);
      if (m && html.length > 2000 && /USTAWA|z dnia/i.test(html)) matched = `druk-${m[1]}`;
    }
    if (!matched && dom === 'legislacja.rcl.gov.pl (direct)') {
      if (html.length > 5000 && /Projekt|Numer z wykazu|Etap/i.test(html)) matched = 'rcl-project-page';
    }
    if (!matched && dom === 'www.gov.pl') {
      if (html.length > 10000 && /Wykaz prac legislacyjnych|Numer projektu/i.test(html)) matched = 'wplip-gov-pl';
    }

    baseOut.matchedId = matched || '';
    if (matched) {
      baseOut.verdict = 'PASS';
      baseOut.reason = `HTTP 200 SSR HTML verified (matched: ${matched})`;
    } else {
      baseOut.verdict = 'WARN';
      baseOut.reason = `HTTP 200 HTML loaded (${buf.length} bytes), but expected ID(s) [${(expectedIds || []).slice(0, 3).join(', ')}] not found in static HTML`;
    }
    return baseOut;
  } catch (e) {
    baseOut.verdict = 'BLOCKED';
    baseOut.reason = `Network/timeout error: ${e.message}`;
    baseOut.apiCrossCheck = await apiCrossCheck(entry);
    return baseOut;
  }
}

console.log(`Running polite live HTTP check on ${sampleUrls.length} URLs (concurrency=5, 15s timeout)...`);
const liveResults = new Array(sampleUrls.length);
let cursor = 0;
async function worker() {
  while (cursor < sampleUrls.length) {
    const i = cursor++;
    liveResults[i] = await testLiveUrl(sampleUrls[i]);
  }
}
await Promise.all(Array.from({ length: 5 }, worker));

// Build summary matrices by domain AND by category
const tally = (rows, keyFn) => {
  const m = {};
  for (const r of rows) {
    const k = keyFn(r);
    if (!m[k]) m[k] = { total: 0, PASS: 0, WARN: 0, FAIL: 0, BLOCKED: 0 };
    m[k].total++;
    m[k][r.verdict]++;
  }
  return m;
};
const matrixByDomain = tally(liveResults, r => r.domainBucket);
const matrixByCategory = tally(liveResults, r => r.category);
const liveTotals = {
  total: liveResults.length,
  PASS: liveResults.filter(r => r.verdict === 'PASS').length,
  WARN: liveResults.filter(r => r.verdict === 'WARN').length,
  FAIL: liveResults.filter(r => r.verdict === 'FAIL').length,
  BLOCKED: liveResults.filter(r => r.verdict === 'BLOCKED').length,
};
console.log('Deliverable 2 totals:', liveTotals);

// ============================================================================
// DELIVERABLE 3: FULL STEP-BY-STEP RENDERED DUMP OF 15 ANCHOR CASES (20 CARDS)
// ============================================================================
console.log('[3/4] Dumping & live-verifying 15 Anchor Cases (20 concrete cards)...');

const ANCHORS = [
  { group: '1. Exact case: Military Mobility COD', route: '#/eu/2025%2F0847%2FCOD' },
  { group: '2a. Adopted COD Directive with parallel Polish transposition tracks (Omnibus I: UC136/2277 + UC155/3261)', route: '#/eu/2025%2F0045%2FCOD' },
  { group: '2b. CNS Directive — zero MP/1054 leak', route: '#/eu/2023%2F0187%2FCNS' },
  { group: '3a. Adopted COD Regulation with Polish act + applicability dates (AI Act: UC71/2443, no mObywatel 1241)', route: '#/eu/2021%2F0106%2FCOD' },
  { group: '3b. Adopted COD Regulation with staged applicability & no Polish bill (CRA)', route: '#/eu/2022%2F0272%2FCOD' },
  { group: '4. NLE procedure involving EP consent (Art. 218 TFEU)', route: '#/eu/2025%2F0343%2FNLE' },
  { group: '5. BUD procedure (non-annual EGF/Solidarity Fund mobilization)', route: '#/eu/2026%2F0284%2FBUD' },
  { group: '6a. Delegated Act — PUBLISHED_URGENCY_PROCEDURE', route: '#/akt/32026R1913' },
  { group: '6b. Delegated Act — ADOPTED_URGENCY_PROCEDURE (active post-pub scrutiny)', route: '#/akt/32026R2802' },
  { group: '6c. Delegated Act — OBJECTED', route: '#/akt/regdel-3086' },
  { group: '6d. Delegated Act — In scrutiny (ADOPTED)', route: '#/akt/regdel-2989' },
  { group: '7. Council Implementing Act (CONSIL)', route: '#/akt/32026R2836' },
  { group: '8. Comitology act with No opinion (Exam Art. 5)', route: '#/akt/comit-D119642-03' },
  { group: '9. WPLiP U* (UC* linked to EU + Sejm)', route: '#/wp/UC1' },
  { group: '10a. WPLiP R* (RM Regulation)', route: '#/wp/RD366' },
  { group: '10b. WPLiP I* (RM Document/Resolution)', route: '#/wp/ID313' },
  { group: '11. Sejm enacted government bill (DU/...)', route: '#/sejm/74' },
  { group: '12. Sejm non-government bill after Oct 31, 2024 (obywatelski)', route: '#/sejm/1006' },
  { group: '13a. Sejm budget bill (Ustawa budżetowa)', route: '#/sejm/125' },
  { group: '13b. Sejm ustawa okołobudżetowa (NOT art. 223)', route: '#/sejm/142' },
  { group: '14a. Sejm veto bill', route: '#/sejm/128' },
  { group: '14b. Sejm preventive TK bill', route: '#/sejm/253' },
  { group: '14c. Sejm Senate ping-pong bill', route: '#/sejm/75' },
  { group: '15a. Sejm non-bill (MP/ resolution)', route: '#/sejm/1' },
  { group: '15b. Sejm non-bill (Prezes NIK closed/rejected candidate list)', route: '#/sejm/1575' },
  { group: '15c. Sejm non-bill (Prezes NIK appointed — linked MP/2025/1001 & Senate MP/2025/1002)', route: '#/sejm/1576' },
  { group: '15d. Sejm non-bill (NIK/GITD immunity waiver — no Senate consent)', route: '#/sejm/16568-z' },
];

const liveCache = new Map(liveResults.map(r => [r.url, r]));
const anchorDumps = [];
for (const a of ANCHORS) {
  const html = render(a.route);
  const steps = extractSteps(html);
  const titleM = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const title = titleM ? decodeEntities(titleM[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()) : '';
  const stageM = html.match(/<div class="scard-k">Etap bieżący<\/div>\s*<div class="scard-v"[^>]*>([\s\S]*?)<\/div>/i);
  const currentStage = stageM ? decodeEntities(stageM[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()) : '';
  const anchorCard = cardByRoute.get(a.route) || null;
  const anchorExpIds = anchorCard ? expectedIdsForCard(anchorCard) : [];

  const enrichedSteps = [];
  for (const st of steps) {
    let live = null;
    if (st.href && /^https?:\/\//.test(st.href)) {
      if (liveCache.has(st.href)) {
        live = liveCache.get(st.href);
      } else {
        live = await testLiveUrl({
          sourceCardRoute: a.route,
          category: 'anchor',
          domainBucket: domainBucket(st.href),
          stepIndex: st.index,
          stepLabel: st.label,
          stepState: st.state,
          linkLabel: st.linkLabel,
          url: st.href,
          expectedIds: anchorExpIds,
        });
        liveCache.set(st.href, live);
      }
    }
    enrichedSteps.push({
      ...st,
      liveCheck: live ? {
        httpStatus: live.httpStatus,
        verdict: live.verdict,
        contentType: live.contentType,
        titleOrPdf: live.isPdf ? `PDF ${live.pdfBytes}B (header=${live.pdfStartsWithHeader})` : (live.title || live.snippet.slice(0, 80)),
        apiCrossCheck: live.apiCrossCheck || '',
        reason: live.reason,
      } : (st.href.startsWith('#/') ? { verdict: 'INTERNAL_ROUTE', href: st.href } : null),
    });
  }
  anchorDumps.push({ ...a, title, currentStage, steps: enrichedSteps });
}

// ============================================================================
// DELIVERABLE 4: EXACT CURRENT SOURCE LOGIC (VERBATIM FROM src/app.js + legal-basis.json)
// ============================================================================
console.log('[4/4] Extracting verbatim source implementations from src/app.js and data/legal-basis.json...');
const srcLines = appCode.split('\n');
function extractFunctionBlock(startMarker) {
  const startIdx = srcLines.findIndex(l => l.includes(startMarker));
  if (startIdx < 0) return `// NOT FOUND: ${startMarker}`;
  let depth = 0, started = false;
  const out = [];
  for (let i = startIdx; i < srcLines.length; i++) {
    const line = srcLines[i];
    out.push(`${i + 1}: ${line}`);
    for (const ch of line) {
      if (ch === '{') { depth++; started = true; }
      else if (ch === '}') depth--;
    }
    if (started && depth <= 0) break;
  }
  return out.join('\n');
}
function extractBetween(startMarker, endMarker) {
  const sIdx = srcLines.findIndex(l => l.includes(startMarker));
  const eIdx = srcLines.findIndex((l, i) => i > sIdx && l.includes(endMarker));
  if (sIdx < 0 || eIdx < 0) return `// NOT FOUND: ${startMarker} .. ${endMarker}`;
  return srcLines.slice(sIdx, eIdx).map((l, i) => `${sIdx + 1 + i}: ${l}`).join('\n');
}

const verbatimSections = [
  { name: 'URL Builder Helpers & renderRegistryBar', code: extractBetween('function dzuUrl(', 'function polishActKind(') },
  { name: 'polishActKind (contains isBudget, isCode, isConstChange, isUrgent, isRatification)', code: extractFunctionBlock('function polishActKind(x)') },
  { name: 'EU URL Builders & Secondary Act Classifiers', code: extractBetween('function lawTrackerUrl(', 'function addMonthsIso(') },
  { name: 'isEpEv & isCouncilEv', code: extractBetween('// Strict actor detectors', '// Multi-deadline directive') },
  { name: 'analyzeEuState', code: extractFunctionBlock('function analyzeEuState(x)') },
  { name: 'euStatus', code: extractFunctionBlock('function euStatus(x)') },
  { name: 'vEU', code: extractFunctionBlock('function vEU(procIdEnc)') },
  { name: 'vSecondaryAct', code: extractFunctionBlock('function vSecondaryAct(idEnc)') },
  { name: 'buildPolishSteps', code: extractFunctionBlock('function buildPolishSteps(') },
  { name: 'vSejm', code: extractFunctionBlock('function vSejm(numEnc)') },
  { name: 'vWplip', code: extractFunctionBlock('function vWplip(numEnc)') },
];

// ============================================================================
// WRITE JSON + SINGLE MARKDOWN REPORT
// ============================================================================
const fullJson = {
  generatedAt: new Date().toISOString(),
  deliverable1: d1,
  deliverable2: { totals: liveTotals, matrixByDomain, matrixByCategory, results: liveResults },
  deliverable3: anchorDumps,
  deliverable4: {
    legalBasisJson: LB,
    sourceFile: 'src/app.js',
    extractedSections: verbatimSections.map(s => s.name),
  },
};

const jsonPath = path.join(OUT_DIR, 'independent_audit_raw_evidence.json');
fs.writeFileSync(jsonPath, JSON.stringify(fullJson, null, 2), 'utf8');

const escMd = s => String(s || '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
const md = [];
md.push(`# Independent Read-Only Audit — Raw Evidence Package (NowaLegislacja / LegisPulse)`);
md.push('');
md.push(`- **Generated at:** \`${fullJson.generatedAt}\``);
md.push(`- **Dataset date (\`D.today\`):** \`${TODAY}\``);
md.push(`- **Audit mode:** Strict read-only execution of actual \`src/app.js\` (no app logic modified, no re-implemented copies)`);
md.push(`- **Total records audited in Deliverable 1:** \`${ALL.length}\` (EU: \`${D.eu.length}\`, secondaryActs: \`${D.secondaryActs.length}\`, comitology: \`${D.comitology.length}\`, wplip: \`${D.wplip.length}\`, sejm: \`${D.sejm.length}\`)`);
md.push(`- **Live outbound URLs tested in Deliverable 2:** \`${liveTotals.total}\` (\`PASS=${liveTotals.PASS}\`, \`WARN=${liveTotals.WARN}\`, \`FAIL=${liveTotals.FAIL}\`, \`BLOCKED=${liveTotals.BLOCKED}\`)`);
md.push(`- **Raw JSON companion file:** \`independent_audit_raw_evidence.json\``);
md.push('');

// --- MD DELIVERABLE 1 ---
md.push('---');
md.push(`## Deliverable 1: Full-Dataset Invariant Audit (ALL ${ALL.length} records)`);
md.push('');
md.push('### 1.1 `state === "done"` step date checks');
md.push(`- Total \`done\` steps inspected across all ${ALL.length} cards: **${d1.check1_doneDates.totalDoneSteps}**`);
md.push(`- \`done\` steps with \`date > TODAY\` (\`${TODAY}\`): **${d1.check1_doneDates.futureDate.count}**`);
if (d1.check1_doneDates.futureDate.examples.length) {
  d1.check1_doneDates.futureDate.examples.forEach(e => md.push(`  - \`${e.route}\` | ${e.title} | \`${e.offendingValue}\``));
}
md.push(`- \`done\` steps with **missing date** (\`date === ""\`): **${d1.check1_doneDates.missingDate.count}** (${((d1.check1_doneDates.missingDate.count / d1.check1_doneDates.totalDoneSteps) * 100).toFixed(2)}% of done steps)`);
md.push(`  - Breakdown by step label: ${Object.entries(d1.check1_doneDates.missingDate.byStepName).sort((a, b) => b[1] - a[1]).map(([k, v]) => `\`${k}\`: ${v}`).join(', ')}`);
d1.check1_doneDates.missingDate.examples.forEach(e => md.push(`  - Example: \`${e.route}\` | ${e.title} | \`${e.offendingValue}\``));
md.push(`- \`done\` steps with **unparseable date**: **${d1.check1_doneDates.unparseableDate.count}**`);
d1.check1_doneDates.unparseableDate.examples.forEach(e => md.push(`  - Example: \`${e.route}\` | ${e.title} | \`${e.offendingValue}\``));
md.push('');

md.push('### 1.2 Malformed `href` checks');
for (const [k, v] of Object.entries(d1.check2_malformedHref)) {
  md.push(`- **${k}**: \`${v.count}\``);
  v.examples.forEach(e => md.push(`  - \`${e.route}\` | ${e.title} | \`${e.offendingValue}\``));
}
md.push(`- **Any \`eli.gov.pl\` / \`isap.sejm.gov.pl\` links emitted**: \`${d1.check4_legalLogic.extra_eliOrIsapLinksCount}\``);
md.push('');

md.push('### 1.3 Link specificity on `done` steps');
md.push(`- Total \`done\` steps: **${d1.check3_linkSpecificity.totalDoneSteps}**`);
md.push(`- \`done\` steps with **NO hyperlink**: **${d1.check3_linkSpecificity.doneNoHref.count}** (**${d1.check3_linkSpecificity.doneNoHref.pct}%**)`);
md.push(`  - Top step labels without hyperlink: ${Object.entries(d1.check3_linkSpecificity.doneNoHref.byStepName).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `\`${k}\`: ${v}`).join(', ')}`);
d1.check3_linkSpecificity.doneNoHref.examples.forEach(e => md.push(`  - Example: \`${e.route}\` | ${e.title} | \`${e.offendingValue}\``));
md.push(`- \`done\` steps linking **ONLY to a generic tracker/search page** (law-tracker, oeil, eur-lex/procedure, RCL /lista, Sejm PrzebiegProc.xsp, Dz.U. root): **${d1.check3_linkSpecificity.doneGenericOnly.count}** (**${d1.check3_linkSpecificity.doneGenericOnly.pct}%**)`);
md.push(`  - Breakdown by generic domain: ${Object.entries(d1.check3_linkSpecificity.doneGenericOnly.byDomain).sort((a, b) => b[1] - a[1]).map(([k, v]) => `\`${k}\`: ${v}`).join(', ')}`);
d1.check3_linkSpecificity.doneGenericOnly.examples.forEach(e => md.push(`  - Example: \`${e.route}\` | ${e.title} | \`${e.offendingValue}\``));
md.push(`- \`done\` steps with **stage-specific link** (COM CELEX, OJ CELEX, Consilium PDF, HYS initiative, RegDel/Comitology doc, Sejm druk/Orka/Dz.U./M.P./RCL direct/KPRM gov.pl): **${d1.check3_linkSpecificity.doneStageSpecific.count}** (**${d1.check3_linkSpecificity.doneStageSpecific.pct}%**)`);
md.push(`- Cards where the **EXACT same \`href\` is repeated on >= 2 different steps**: **${d1.check3_linkSpecificity.cardsWithRepeatedHref.count} / ${d1.check3_linkSpecificity.cardsWithRepeatedHref.totalCards}** (**${d1.check3_linkSpecificity.cardsWithRepeatedHref.pct}%**)`);
md.push(`  - Breakdown by category: ${Object.entries(d1.check3_linkSpecificity.cardsWithRepeatedHref.byCardKind).sort((a, b) => b[1] - a[1]).map(([k, v]) => `\`${k}\`: ${v}`).join(', ')}`);
d1.check3_linkSpecificity.cardsWithRepeatedHref.examples.forEach(e => md.push(`  - Example: \`${e.route}\` | ${e.title} | \`${e.offendingValue}\``));
md.push('');

md.push('### 1.4 Specific legal-logic checks across ALL records');
md.push('');
md.push('#### 1.4a `isEpEv()` event codes containing `_byCONSIL` or `_byCOM`');
md.push(`- Matched codes containing \`_byCONSIL\` or \`_byCOM\`: **${d1.check4_legalLogic.a_isEpEv.matchedWithConsilOrCom.length}** (${d1.check4_legalLogic.a_isEpEv.matchedWithConsilOrCom.join(', ') || 'NONE'})`);
md.push(`- All ${d1.check4_legalLogic.a_isEpEv.allMatchedEventCodes.length} event codes matched by \`isEpEv()\` (out of ${d1.check4_legalLogic.a_isEpEv.totalDistinctEventCodesInDataset} distinct event codes in dataset):`);
md.push('```');
md.push(d1.check4_legalLogic.a_isEpEv.allMatchedEventCodes.join('\n'));
md.push('```');
md.push('');

md.push(`#### 1.4b Sejm \`isBudget\` matches & ALL Sejm bills containing "budżet" (${d1.check4_legalLogic.b_sejmBudget.records.length} total: ${d1.check4_legalLogic.b_sejmBudget.matchedIsBudgetCount} matched, ${d1.check4_legalLogic.b_sejmBudget.unmatchedWithBudzetWordCount} unmatched)`);
md.push('| Druk | isBudget | Classified As | Title |');
md.push('|---|---|---|---|');
for (const r of d1.check4_legalLogic.b_sejmBudget.records) {
  md.push(`| #/sejm/${r.n} | \`${r.isBudget}\` | ${escMd(r.matchedShort)} | ${escMd(r.title)} |`);
}
md.push('');

md.push(`#### 1.4c ALL Sejm records flagged with Veto or TK (${d1.check4_legalLogic.c_sejmVetoAndTk.totalFlagged} records)`);
md.push(`- Counts by classification: ${Object.entries(d1.check4_legalLogic.c_sejmVetoAndTk.countsByClass).map(([k, v]) => `\`${k}\`: ${v}`).join(', ')}`);
md.push('| Druk | Classification | ELI / Dz.U. | Veto / TK Date | Title | Rendered Step States |');
md.push('|---|---|---|---|---|---|');
for (const r of d1.check4_legalLogic.c_sejmVetoAndTk.records) {
  md.push(`| #/sejm/${r.n} | ${escMd(r.classification)} | \`${r.eli || r.du || 'none'}\` | \`${r.vetoDate || r.tkDate}\` | ${escMd(r.title.slice(0, 85))} | ${escMd(r.renderedSteps)} |`);
}
md.push('');

md.push(`#### 1.4d ALL Sejm non-bills (\`!isBill\`) involving RPO / NIK / RPD / UODO / IPN / referendum (${d1.check4_legalLogic.d_sejmSpecialNonBills.totalMatched} records)`);
md.push('| Druk | Typ | ELI | Has Senat? | Has Dz.U./M.P.? | Title | Rendered Steps |');
md.push('|---|---|---|---|---|---|---|');
for (const r of d1.check4_legalLogic.d_sejmSpecialNonBills.records) {
  md.push(`| #/sejm/${r.n} | ${escMd(r.typ)} | \`${r.eli || 'none'}\` | \`${r.hasSenateStep}\` | \`${r.hasDuOrMpStep}\` | ${escMd(r.title.slice(0, 85))} | ${escMd(r.renderedSteps)} |`);
}
md.push('');

md.push(`#### 1.4e ALL EU Delegated Acts with \`PUBLISHED_URGENCY_PROCEDURE\`, \`ADOPTED_URGENCY_PROCEDURE\`, or \`OBJECTED\` (${d1.check4_legalLogic.e_delegatedUrgencyOrObjected.length} records)`);
for (const r of d1.check4_legalLogic.e_delegatedUrgencyOrObjected) {
  md.push(`- **${r.id}** (\`${r.route}\`) — status: \`${r.st}\` — ${r.title.slice(0, 110)}`);
  for (const st of r.steps) {
    md.push(`  - Step ${st.index}: **${st.label}** | state=\`${st.state}\` | date=\`${st.date || '—'}\` | sublabel=\`${st.sublabel}\``);
  }
}
md.push('');

md.push(`#### 1.4f Breakdown of ALL distinct values of \`op\` (and \`pt\`) in Comitology / Impl Acts`);
md.push(`- Secondary acts (\`D.secondaryActs\`) with non-empty \`op\`: ${d1.check4_legalLogic.f_comitologyOpBreakdown.secondaryActsWithOpField.length}`);
md.push('| Count | Raw `op` | Raw `pt` | Mapped `comitOpPl` | Rendered Step States (sample) |');
md.push('|---|---|---|---|---|');
for (const r of d1.check4_legalLogic.f_comitologyOpBreakdown.distinctOpPlusPtCombos) {
  md.push(`| ${r.count} | \`${escMd(r.op)}\` | \`${escMd(r.pt)}\` | ${escMd(r.mappedOpPl)} | ${escMd(r.stepStates)} |`);
}
md.push('');

md.push(`#### 1.4g EU \`NLE\` procedures count, displayed legal basis strings, and hidden EP step count`);
md.push(`- Total \`NLE\` procedures: **${d1.check4_legalLogic.g_euNle.totalNle}** (pending: **${d1.check4_legalLogic.g_euNle.pendingNle}**)`);
md.push(`- \`NLE\` procedures currently **hiding the EP step**: total **${d1.check4_legalLogic.g_euNle.nleHidingEpTotal}** / pending **${d1.check4_legalLogic.g_euNle.nleHidingEpPending}**`);
md.push('- Displayed legal basis strings across NLE cards:');
for (const [k, v] of Object.entries(d1.check4_legalLogic.g_euNle.legalBasisStringsDisplayed)) {
  md.push(`  - \`${v}x\` ${k}`);
}
md.push('');

md.push(`#### 1.4h EU Regulations \`eif[]\` vs CELLAR \`app[]\` (\`date_applicability\`) check`);
md.push(`- Total published EU Regulations (\`act[5] === 'R'\`): **${d1.check4_legalLogic.h_euRegulationsEif.totalPublishedRegulations}**`);
md.push(`- Published Regulations with distinct CELLAR \`app[]\` (\`date_applicability\`) dates: **${d1.check4_legalLogic.h_euRegulationsEif.regulationsWithAppDates}**`);
md.push(`- Regulations held in \`cur\` (\`stosowanie etapowe\`) due to future \`app[]\` date > \`${TODAY}\`: **${d1.check4_legalLogic.h_euRegulationsEif.regulationsWithFutureAppMarkedCur}**`);
md.push(`- Regulations with final step \`Wejście w życie i stosowanie\` marked \`done\`: **${d1.check4_legalLogic.h_euRegulationsEif.regulationsWithFinalStepDone}** (verified via \`app[]\`: **${d1.check4_legalLogic.h_euRegulationsEif.regulationsDoneWithVerifiedAppDates}**, unverified \`eif[]\` fallback labeled *"sprawdź datę stosowania"*: **${d1.check4_legalLogic.h_euRegulationsEif.regulationsDoneSolelyFromEifLeToday}**)`);
md.push(`- Is \`app\` / \`date_applicability\` stored as a dedicated field in \`data/dataset.json\`? **\`${d1.check4_legalLogic.h_euRegulationsEif.dateApplicabilityKeyExistsInDatasetJson}\`**`);
md.push(`- All date-related JSON keys present in \`dataset.json\`: \`${d1.check4_legalLogic.h_euRegulationsEif.allDateRelatedKeysInDatasetJson.join(', ')}\``);
md.push(`- Exact code behavior: ${d1.check4_legalLogic.h_euRegulationsEif.noteOnEifField}`);
md.push('');

md.push(`#### 1.4i EU→PL Stitching, \`MP/\` Leakage & Enacted-Status Consistency Invariants (P0-1, P0-2, P1-6)`);
md.push(`- Non-bill or \`MP/\` records inside \`eu.sj\`: **${d1.check4_legalLogic.i_euPlStitchingAndMpLeak.nonBillOrMpInEuSjCount}**`);
md.push(`- \`MP/\` / \`monitorpolski.gov.pl\` URLs leaked into statutory \`Prezydent\` or \`Dziennik Ustaw\` steps: **${d1.check4_legalLogic.i_euPlStitchingAndMpLeak.mpInStatutoryPrezOrDzuCount}**`);
md.push(`- Unlinked \`Wykaz RM\` + \`Sejm\` stitched into one Polish sub-track (Franken-tracks): **${d1.check4_legalLogic.i_euPlStitchingAndMpLeak.unlinkedWpSjFrankenTrackCount}**`);
md.push(`- EU procedures marked \`Wdrożony\` while an implementing \`UC*\` / bill remains pending: **${d1.check4_legalLogic.i_euPlStitchingAndMpLeak.enactedStatusWhilePendingImplCount}**`);
md.push('');

// --- MD DELIVERABLE 2 ---
md.push('---');
md.push(`## Deliverable 2: Live HTTP + Soft-404 + Content Relevance Check (${liveTotals.total} Stratified Outbound Hyperlinks)`);
md.push('');
md.push(`> **Strict Classification Rubric (Raw Unmodified HTTP Behavior):**`);
md.push(`> - **PASS:** HTTP 200 direct response, real non-WAF content, expected identifier matched in SSR HTML OR valid \`%PDF-\` binary.`);
md.push(`> - **WARN:** HTTP 200 loads cleanly, **but** client-side Angular SPA shell without SSR ID (Law Tracker, Have Your Say, RegDel, Comitology, Expert Groups), or search fallback page (RCL \`/lista\`, Dz.U. root), or expected ID absent in static HTML. (Official registry API cross-check is reported separately in the \`API Cross-Check\` column without upgrading \`WARN\` to \`PASS\`.)`);
md.push(`> - **FAIL:** HTTP 4xx/5xx, soft-404, empty RCL search, broken PDF, or backing official API 404.`);
md.push(`> - **BLOCKED:** HTTP 403/429, Akamai HTTP 202 empty body (\`eur-lex.europa.eu\`, \`europarl.europa.eu/doceo\`), anti-bot HTML JS challenge (\`sejm.gov.pl\` Human Verification), or network timeout.`);
md.push('');

md.push('### 2.1 Summary Matrix by Target Domain');
md.push('| Target Domain | Total Tested | PASS | WARN | FAIL | BLOCKED |');
md.push('|---|---|---|---|---|---|');
for (const [k, s] of Object.entries(matrixByDomain).sort((a, b) => a[0].localeCompare(b[0]))) {
  md.push(`| \`${k}\` | ${s.total} | ${s.PASS} | ${s.WARN} | ${s.FAIL} | ${s.BLOCKED} |`);
}
md.push(`| **TOTAL** | **${liveTotals.total}** | **${liveTotals.PASS}** | **${liveTotals.WARN}** | **${liveTotals.FAIL}** | **${liveTotals.BLOCKED}** |`);
md.push('');

md.push('### 2.2 Summary Matrix by Document Category');
md.push('| Document Category | Total Tested | PASS | WARN | FAIL | BLOCKED |');
md.push('|---|---|---|---|---|---|');
for (const [k, s] of Object.entries(matrixByCategory).sort((a, b) => a[0].localeCompare(b[0]))) {
  md.push(`| \`${k}\` | ${s.total} | ${s.PASS} | ${s.WARN} | ${s.FAIL} | ${s.BLOCKED} |`);
}
md.push(`| **TOTAL** | **${liveTotals.total}** | **${liveTotals.PASS}** | **${liveTotals.WARN}** | **${liveTotals.FAIL}** | **${liveTotals.BLOCKED}** |`);
md.push('');

const allFails = liveResults.filter(r => r.verdict === 'FAIL');
const allWarns = liveResults.filter(r => r.verdict === 'WARN');
const allBlocked = liveResults.filter(r => r.verdict === 'BLOCKED');

md.push(`### 2.3 Full Table of EVERY SINGLE \`FAIL\` Link (${allFails.length} — untruncated)`);
if (!allFails.length) {
  md.push('_0 FAIL links._');
} else {
  md.push('| Source Route | Category | Step | State | Link Label | URL | HTTP | Final URL | Reason / Snippet | API Cross-Check |');
  md.push('|---|---|---|---|---|---|---|---|---|---|');
  for (const r of allFails) {
    md.push(`| \`${r.sourceCardRoute}\` | \`${r.category}\` | ${r.stepIndex}:${escMd(r.stepLabel)} | \`${r.stepState}\` | ${escMd(r.linkLabel)} | ${r.url} | \`${r.httpStatus}\` | ${r.finalUrl} | ${escMd(r.reason)} · ${escMd((r.title || r.snippet).slice(0, 120))} | \`${escMd(r.apiCrossCheck)}\` |`);
  }
}
md.push('');

md.push(`### 2.4 Full Table of EVERY SINGLE \`WARN\` Link (${allWarns.length} — untruncated)`);
md.push('| Source Route | Category | Step | State | Link Label | URL | HTTP | Title / Content | Reason | API Cross-Check |');
md.push('|---|---|---|---|---|---|---|---|---|---|');
for (const r of allWarns) {
  md.push(`| \`${r.sourceCardRoute}\` | \`${r.category}\` | ${r.stepIndex}:${escMd(r.stepLabel)} | \`${r.stepState}\` | ${escMd(r.linkLabel)} | ${r.url} | \`${r.httpStatus}\` | ${escMd((r.title || r.snippet).slice(0, 90))} | ${escMd(r.reason)} | \`${escMd(r.apiCrossCheck)}\` |`);
}
md.push('');

md.push(`### 2.5 Full Table of EVERY SINGLE \`BLOCKED\` Link (${allBlocked.length} — untruncated, with Official API Cross-Check)`);
md.push('| Source Route | Category | Step | State | Link Label | URL | HTTP | Reason | Official API Cross-Check |');
md.push('|---|---|---|---|---|---|---|---|---|');
for (const r of allBlocked) {
  md.push(`| \`${r.sourceCardRoute}\` | \`${r.category}\` | ${r.stepIndex}:${escMd(r.stepLabel)} | \`${r.stepState}\` | ${escMd(r.linkLabel)} | ${r.url} | \`${r.httpStatus}\` | ${escMd(r.reason)} | \`${escMd(r.apiCrossCheck)}\` |`);
}
md.push('');

// --- MD DELIVERABLE 3 ---
md.push('---');
md.push(`## Deliverable 3: Full Step-by-Step Rendered Dump of 15 Anchor Cases (${anchorDumps.length} Concrete Cards)`);
md.push('');
for (const a of anchorDumps) {
  md.push(`### ${a.group}`);
  md.push(`- **Route:** \`${a.route}\``);
  md.push(`- **Rendered Title:** ${a.title}`);
  if (a.currentStage) md.push(`- **KPI Etap bieżący:** \`${a.currentStage}\``);
  md.push('');
  md.push('| # | Step Label | State | Date | Sublabel (meta) | Link Label | href | Live Destination Verification |');
  md.push('|---|---|---|---|---|---|---|---|');
  for (const st of a.steps) {
    const lv = st.liveCheck
      ? (st.liveCheck.verdict === 'INTERNAL_ROUTE'
        ? `INTERNAL \`${st.liveCheck.href}\``
        : `**${st.liveCheck.verdict}** (HTTP \`${st.liveCheck.httpStatus}\`) · ${escMd(st.liveCheck.titleOrPdf)}${st.liveCheck.apiCrossCheck ? ` · API: \`${escMd(st.liveCheck.apiCrossCheck)}\`` : ''}`)
      : '_(no link)_';
    md.push(`| ${st.index} | ${escMd(st.label)} | \`${st.state}\` | \`${st.date || '—'}\` | ${escMd(st.sublabel)} | ${escMd(st.linkLabel)} | ${st.href || '—'} | ${lv} |`);
  }
  md.push('');
}

// --- MD DELIVERABLE 4 ---
md.push('---');
md.push('## Deliverable 4: Exact Current Source Logic (Verbatim)');
md.push('');
md.push('### 4.1 Full verbatim contents of `data/legal-basis.json`');
md.push('```json');
md.push(legalBasisRaw.trim());
md.push('```');
md.push('');
md.push('### 4.2 Verbatim implementations from `src/app.js`');
for (const sec of verbatimSections) {
  md.push(`#### ${sec.name}`);
  md.push('```js');
  md.push(sec.code);
  md.push('```');
  md.push('');
}

const mdPath = path.join(OUT_DIR, 'independent_audit_raw_evidence.md');
fs.writeFileSync(mdPath, md.join('\n'), 'utf8');
console.log(`Done! Exported:\n  - ${mdPath} (${(fs.statSync(mdPath).size / 1024).toFixed(1)} KB)\n  - ${jsonPath} (${(fs.statSync(jsonPath).size / 1024).toFixed(1)} KB)`);
