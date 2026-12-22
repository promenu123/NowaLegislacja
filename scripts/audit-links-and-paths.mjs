#!/usr/bin/env node
/**
 * LegisPulse — Exhaustive Path-Invariant (6,672 cards) + Stratified Live HTTP / Soft-404 Audit
 *
 * Usage:
 *   node scripts/audit-links-and-paths.mjs [--offline] [--out=report.json]
 *
 * Part A: Boots src/app.js in an isolated VM against data/dataset.json, renders ALL 6,672 cards
 *         and 6 top-level views, and checks 35 state-machine, legal-pathway, and URL invariants.
 * Part B: Extracts real rendered hrefs from a stratified sample across every EU & Polish document
 *         category + #/zrodla, then verifies ~350+ unique URLs live (HTTP status, redirect chain,
 *         PDF Content-Type, soft-404 HTML fingerprinting, and official public API cross-checks for
 *         SPA / WAF-protected portals like CELLAR/EUR-Lex, HYS BRP API, RegDel API, Sejm API).
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const OFFLINE = args.includes('--offline');
const outArg = args.find(a => a.startsWith('--out='));
const OUT_FILE = outArg ? path.resolve(process.cwd(), outArg.slice(6)) : '';

const D = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/dataset.json'), 'utf8'));
const appCode = fs.readFileSync(path.join(ROOT, 'src/app.js'), 'utf8');

// ---------- VM boot of src/app.js ----------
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

const patchedCode = appCode.replace(
  "window.addEventListener('hashchange', route);",
  "window.__RENDER_HASH__ = h => { location.hash = h; route(); return document.querySelector('#app').innerHTML; }; window.__GET_ALL__ = () => ALL; window.addEventListener('hashchange', route);"
);
vm.runInNewContext(patchedCode, sandbox);
sandbox.window.__BOOT_APP__();

const render = h => sandbox.window.__RENDER_HASH__(h);
const ALL = sandbox.window.__GET_ALL__();
const TODAY = D.today || D.generated.slice(0, 10);

function extractSteps(html) {
  const steps = [];
  const blocks = html.split('<div class="pstep ');
  for (let i = 1; i < blocks.length; i++) {
    const chunk = blocks[i].split('</div>\n    </div>')[0];
    const clsM = chunk.match(/^([^"]+)"/);
    const state = clsM ? clsM[1].replace(/\bclickable\b/g, '').trim() : '';
    const nameM = chunk.match(/<div class="pnm">([^<]*)</);
    const metaM = chunk.match(/<div class="pmeta">([^<]*)</);
    const dateM = chunk.match(/<div class="pdt">([^<]*)</);
    const linkM = chunk.match(/<a class="plink" href="([^"]+)"[^>]*>([^<]*)/);
    steps.push({
      state,
      name: nameM ? nameM[1].trim() : '',
      meta: metaM ? metaM[1].trim() : '',
      date: dateM ? dateM[1].trim() : '',
      linkUrl: linkM ? linkM[1].replace(/&amp;/g, '&') : '',
      linkText: linkM ? linkM[2].trim() : '',
    });
  }
  return steps;
}

function extractExternalLinks(html) {
  const links = [];
  for (const m of html.matchAll(/<a\b[^>]*href="(https?:\/\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const url = m[1].replace(/&amp;/g, '&').trim();
    const label = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    links.push({ url, label });
  }
  return links;
}

function parsePlDate(s) {
  const m = String(s || '').match(/(\d{2})\.(\d{2})\.(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
}

// ---------- PART A: EXHAUSTIVE 6,672-CARD INVARIANT AUDIT ----------
const inv = {};
const rec = (id, label, list) => { inv[id] = { label, count: list.length, sample: list.slice(0, 6) }; };

const baseSt = d => String(d || '').replace(/\s+(REV|COR|ADD|INIT)\b.*$/i, '').trim();
const stFreq = new Map();
for (const x of D.eu) {
  for (const d of [x.cdoc, x.tdoc]) {
    if (!d) continue;
    const b = baseSt(d);
    if (!stFreq.has(b)) stFreq.set(b, new Set());
    stFreq.get(b).add(x.id);
  }
}

const euWdwWrong = [], euPubNoProof = [], euCoreperEp = [], euSignBleed = [], euFakeTri = [];
const euDeadNleOeil = [], euEmptyRegEif = [], euNumTitle = [], euSharedDoc = [], euNleTrilogue = [];
const euOutOfOrder = [], euFutureDone = [], euBrokenSecLink = [], euPrematureAdopt = [], euAmbiguousAgree = [];
const euPre2012Pdf = [], euBadLtFormat = [], euRenderErr = [];

for (const x of D.eu) {
  let html = '';
  try { html = render('#/eu/' + encodeURIComponent(x.id)); }
  catch (e) { euRenderErr.push(`${x.id}: ${e.message}`); continue; }

  const steps = extractSteps(html);
  const allIt = ALL.find(a => a.uid === 'eu:' + x.id);
  const ev = x.ev || [];
  const hasWdw = x.st === 'withdrawn' || ev.some(([, c]) => c === 'WDW_byCOM' || c === 'WITHDRAW_byCOM');
  const hasPub = !!x.act || ev.some(([, c]) => c === 'PUB_OJ');
  const tp = x.id.split('/').pop();

  if (hasWdw && !/Wycofany/i.test(allIt?.stTxt || '')) euWdwWrong.push(`${x.id} (${allIt?.stTxt})`);
  const ojStep = steps.find(s => /Dz\.Urz\. UE/i.test(s.name));
  if (!hasPub && ojStep?.state === 'done') euPubNoProof.push(x.id);

  for (const s of steps) {
    if (s.state === 'done') {
      const iso = parsePlDate(s.date);
      if (iso && iso > TODAY) euFutureDone.push(`${x.id} [${s.name}: ${s.date}]`);
    }
    if (/law-tracker\.europa\.eu\/procedure\/\d{4}_0\d+/.test(s.linkUrl)) {
      euBadLtFormat.push(`${x.id}: ${s.linkUrl}`);
    }
  }

  const peStep = steps.find(s => /^Parlament UE/i.test(s.name));
  const coStep = steps.find(s => /^Rada UE/i.test(s.name));
  if (peStep && /COREPER/i.test(peStep.meta)) euCoreperEp.push(`${x.id}: ${peStep.meta}`);
  if (peStep && /Podpis PE i Rady/i.test(peStep.meta)) euSignBleed.push(`${x.id} PE`);
  if (coStep && /Podpis PE i Rady/i.test(coStep.meta)) euSignBleed.push(`${x.id} Rada`);

  for (const s of steps) {
    if (/Mandat.*PDF|Tekst poroz/i.test(s.linkText)) {
      const doc = /Mandat/i.test(s.linkText) ? x.cdoc : x.tdoc;
      if (doc && (stFreq.get(baseSt(doc))?.size || 0) > 1) euSharedDoc.push(`${x.id} (${doc})`);
    }
  }
  if (['NLE', 'CNS', 'APP'].includes(tp)) {
    if (steps.some(s => /Trilog/i.test(s.name) || /Mandat/i.test(s.linkText))) euNleTrilogue.push(x.id);
  }
  const triStep = steps.find(s => /Trilog/i.test(s.name));
  const hasTriEv = ev.some(([, c]) => /NGT_INST|AGRPROV|AGREE|CONC/i.test(c));
  if (triStep && triStep.state === 'done' && !hasTriEv) euFakeTri.push(x.id);

  const hasEpEv = ev.some(([, c]) => /(^|_)(by|to)EP(_CMT|_PLEN|_PLENARY)?$|^EP_/.test(c));
  if (tp === 'NLE' && !hasEpEv && html.includes('oeil.europarl.europa.eu')) euDeadNleOeil.push(x.id);
  if (x.act && /^3\d{4}R/.test(x.act) && !(x.eif && x.eif.length)) euEmptyRegEif.push(`${x.id} (${x.act})`);
  if (/^\d{4}\/\d{4}\/[A-Z]+$/.test((x.t || '').trim())) euNumTitle.push(x.id);
  if (html.includes('href="#/konsultacje">Zobacz akty delegowane')) euBrokenSecLink.push(x.id);

  // Premature COD adoption: st=pending + EP endorsed trilogue mandate AFTER any APR_R1_byCONSIL
  if (tp === 'COD' && !hasPub && x.st === 'pending') {
    const idxAprR1 = ev.findIndex(([, c]) => c === 'APR_R1_byCONSIL');
    const idxEpMandateAfter = ev.findIndex(([, c], i) => i > idxAprR1 && c === 'ENDORSE_CMT_DEC_NGTINST_byEP_PLEN');
    if (idxAprR1 >= 0 && idxEpMandateAfter > idxAprR1 && /Przyjęty/i.test(allIt?.stTxt || '')) {
      euPrematureAdopt.push(`${x.id}: stTxt="${allIt?.stTxt}"`);
    }
  }

  // Ambiguous status on provisional-agreement COD (phase=agree should explicitly say czeka na przyjęcie/głosowanie)
  if (tp === 'COD' && !hasPub && !hasWdw && x.st === 'pending') {
    const hasAgr = ev.some(([, c]) => /AGRPROV|AGREE/.test(c));
    const hasForm = ev.some(([, c]) => /^(ADP_R1_POS_byEP|APR_R1_byCONSIL|SIGN_byEP_CONSIL|ADP_R1_POS_byCONSIL|APR_R2_POS_CONSIL_byEP)$/.test(c));
    if (hasAgr && !hasForm && !/czeka na (przyjęcie|głosowanie)/i.test(allIt?.stTxt || '')) {
      euAmbiguousAgree.push(`${x.id}: "${allIt?.stTxt}"`);
    }
  }

  if (tp === 'COD') {
    const euTrack = steps.filter(s => ['Wniosek KE', 'Trilogi', 'Komitet Pojednawczy', 'Podpis PE i Rady', 'Dz.Urz. UE'].some(k => s.name.startsWith(k)));
    let prevIso = '', prevName = '';
    for (const s of euTrack) {
      if (s.state !== 'done') continue;
      const iso = parsePlDate(s.date);
      if (iso && prevIso && iso < prevIso) euOutOfOrder.push(`${x.id}: ${prevName}(${prevIso})>${s.name}(${iso})`);
      if (iso) { prevIso = iso; prevName = s.name; }
    }
  }

  for (const l of extractExternalLinks(html)) {
    const pm = l.url.match(/\/[DM](19\d\d|200\d|201[01])\d{7}01\.pdf$/);
    if (pm) euPre2012Pdf.push(`${x.id}: ${l.url}`);
  }
}

const secCouncilWrong = [], secEmptyPub = [], secPlaceholder = [], secFutureDone = [], secRenderErr = [];
const secNoOpCheck = [], secRpsCheck = [], secRtsWrong = [], secItsWrong = [];
for (const s of [...(D.secondaryActs || []), ...(D.comitology || [])]) {
  const sid = s.id || s.c;
  let html = '';
  try { html = render('#/akt/' + encodeURIComponent(sid)); }
  catch (e) { secRenderErr.push(`${sid}: ${e.message}`); continue; }
  const steps = extractSteps(html);
  const allIt = ALL.find(a => a.uid === 'sec:' + sid);

  const isCImpl = /^Council Implementing/i.test(s.te || s.t || '') || /wykonawcze Rady|wykonawcza Rady/i.test(s.t || '');
  if (isCImpl && steps.some(st => /Komitet|Przyjęcie przez KE/i.test(st.name))) secCouncilWrong.push(sid);
  const haySec = `${s.te || ''} ${s.t || ''}`;
  const isRts = !s.cm && !isCImpl && /regulatory technical standards|regulacyjn\w+ standard\w+ techniczn/i.test(haySec);
  const isIts = !s.cm && !isCImpl && !isRts && /implementing technical standards|wykonawcz\w+ standard\w+ techniczn/i.test(haySec);
  if (isRts && (steps.length !== 4 || !steps.some(st => /Projekt i konsultacje ESA/i.test(st.name)) || steps.some(st => /Grupa ekspertów|Konsultacje \(4 tyg\.\)|Komitet/i.test(st.name)))) {
    secRtsWrong.push(sid);
  }
  if (isIts && (steps.length !== 3 || !steps.some(st => /Projekt i konsultacje ESA/i.test(st.name)) || steps.some(st => /Komitet|Konsultacje \(4 tyg\.\)|Kontrola PE/i.test(st.name)) || /w trybie komitologii|Komitologia \/ EUR-Lex/i.test(html))) {
    secItsWrong.push(sid);
  }
  if (!s.st && !s.cm && !/^3\d{4}[RLD]/.test(s.c || '') && /Opublikowany/i.test(allIt?.stTxt || '')) secEmptyPub.push(sid);
  if (/^Delegated Act #\d+$/i.test(s.t || '')) secPlaceholder.push(sid);
  for (const st of steps) {
    if (st.state === 'done') {
      const iso = parsePlDate(st.date);
      if (iso && iso > TODAY) secFutureDone.push(`${sid} [${st.name}: ${st.date}]`);
    }
  }
  if (s.cm && /no opinion/i.test(s.op || '') && !(steps[1]?.state === 'done' && steps[2]?.state === 'cur')) secNoOpCheck.push(sid);
  if (s.cm && /5a/i.test(s.pt || '') && !steps.some(st => /Kontrola PE i Rady/i.test(st.name))) secRpsCheck.push(sid);
}

const sejmBillsNoSn = [], sejmVetoWrong = [], sejmVetoPodpis = [], sejmVetoRaw = [], sejmFallenDzu = [];
const sejmTkAsVeto = [], sejmBadEli = [], sejmWetoSenatu = [], sejmBudgetMis = [], sejmCodeUrgent = [];
const sejmPre2012Pdf = [], sejmOrder = [], sejmRenderErr = [];

for (const s of D.sejm) {
  let html = '';
  try { html = render('#/sejm/' + encodeURIComponent(s.n)); }
  catch (e) { sejmRenderErr.push(`${s.n}: ${e.message}`); continue; }
  const steps = extractSteps(html);
  const allIt = ALL.find(a => a.uid === 'sejm:' + s.n);
  const sn = s.sn;
  if ((s.typ || '').toLowerCase() === 'projekt ustawy' && (!sn || !('d3' in sn))) sejmBillsNoSn.push(s.n);
  if (s.eli && !/^(DU|MP)\/\d{4}\/\d+$/.test(s.eli)) sejmBadEli.push(`${s.n}: ${s.eli}`);
  if (/Weto Senatu/i.test(html)) sejmWetoSenatu.push(s.n);
  if (/służących realizacji ustawy budżetowej/i.test(s.t || '') && /art\. 223/i.test(html)) sejmBudgetMis.push(s.n);
  if (/tryb kodeksowy/i.test(html) && /tryb pilny · art\. 123/i.test(html)) sejmCodeUrgent.push(s.n);

  if (sn?.veto) {
    if (/Uchwalona w Sejmie|Podpisana/i.test(allIt?.stTxt || '')) sejmVetoWrong.push(s.n);
    if (/Podpisany tekst/i.test(html)) sejmVetoPodpis.push(s.n);
    const etapM = html.match(/id="sj-last-s">([^<]*)</);
    if (etapM && /^(Skierowanie|Głosowanie|Sprawozdanie komisji|Wniesienie)$/i.test(etapM[1].trim())) sejmVetoRaw.push(s.n);
    if (sn.vetoRes === 'rejected') {
      const dzuStep = steps.find(st => /Dziennik Ustaw/i.test(st.name));
      if (!dzuStep || dzuStep.state !== 'na') sejmFallenDzu.push(s.n);
    }
  }
  if (sn?.tk && !sn?.prez && !s.du) {
    if (/Podpisany tekst/i.test(html)) sejmVetoPodpis.push(`${s.n}(TK)`);
    if (/Weto Prezydenta/i.test(allIt?.stTxt || '')) sejmTkAsVeto.push(s.n);
  }
  if ((s.typ || '').toLowerCase() === 'projekt ustawy' && !sn?.veto && !sn?.senBack) {
    const core = steps.filter(st => ['Sejm', 'Senat', 'Prezydent', 'Dziennik Ustaw'].includes(st.name) && st.state === 'done');
    let prev = '', prevN = '';
    for (const st of core) {
      const iso = parsePlDate(st.date);
      if (iso && prev && iso < prev) sejmOrder.push(`${s.n}: ${prevN}(${prev})>${st.name}(${iso})`);
      if (iso) { prev = iso; prevN = st.name; }
    }
  }
  for (const l of extractExternalLinks(html)) {
    if (/\/[DM](19\d\d|200\d|201[01])\d{7}01\.pdf$/.test(l.url)) sejmPre2012Pdf.push(`${s.n}: ${l.url}`);
  }
}

const wpRegFalseDzu = [], wpRenderErr = [], wpWetoSenatu = [];
for (const w of D.wplip) {
  let html = '';
  try { html = render('#/wp/' + encodeURIComponent(w.n)); }
  catch (e) { wpRenderErr.push(`${w.n}: ${e.message}`); continue; }
  const steps = extractSteps(html);
  if (/^R[A-Z]/i.test(w.n) && steps.find(st => /Dziennik Ustaw/i.test(st.name))?.state === 'done') wpRegFalseDzu.push(w.n);
  if (/Weto Senatu/i.test(html)) wpWetoSenatu.push(w.n);
}

const topPages = ['#/', '#/projekty', '#/opoznienia', '#/konsultacje', '#/kalendarz', '#/zrodla'];
const topErr = [];
for (const p of topPages) {
  try {
    const h = render(p);
    if (!h || h.length < 200) topErr.push(`${p}: short html`);
    if (p === '#/zrodla' && /\[UZUPEŁNIJ/i.test(h)) topErr.push('#/zrodla: placeholder');
  } catch (e) { topErr.push(`${p}: ${e.message}`); }
}

rec('I01_WDW', 'Wycofane wnioski UE ze złym statusem', euWdwWrong);
rec('I02_PUB_NO_PROOF', 'Zaliczona publikacja Dz.Urz. UE bez PUB_OJ i act', euPubNoProof);
rec('I03_COUNCIL_IMPL', 'Akt wyk. Rady ze ścieżką komitologii/KE', secCouncilWrong);
rec('I04_EMPTY_PUB', 'Pusty status aktu wtórnego jako Opublikowany', secEmptyPub);
rec('I05_PLACEHOLDER', 'Tytuł-zaślepka "Delegated Act #N"', secPlaceholder);
rec('I06_FUTURE_DONE', 'Zaliczony etap z datą z przyszłości', [...euFutureDone, ...secFutureDone]);
rec('I07_COREPER_EP', 'COREPER przypisany do Parlamentu UE', euCoreperEp);
rec('I08_SHARED_DOC', 'Wspólny dokument Rady jako Mandat/Porozumienie', euSharedDoc);
rec('I09_NLE_TRILOGUE', 'NLE/CNS/APP z etapem Trilogi lub Mandat', euNleTrilogue);
rec('I10_BAD_ELI', 'Nieprawidłowy format ELI', sejmBadEli);
rec('I11_PRE2012_PDF', 'Błędny link PDF D{rok}{poz}01.pdf dla aktów sprzed 2012', [...euPre2012Pdf, ...sejmPre2012Pdf]);
rec('I12_LT_FORMAT', 'Błędny format Law Tracker z zerem wiodącym (YYYY_0NNN)', euBadLtFormat);
rec('I13_PREMATURE_ADOPT', 'Przedwczesny status "Przyjęty" na COD mimo późniejszego mandatu PE', euPrematureAdopt);
rec('I14_AMBIGUOUS_AGREE', 'Niejednoznaczny status porozumienia wstępnego COD (bez "czeka na przyjęcie/głosowanie")', euAmbiguousAgree);
rec('I15_SEJM_NO_SN', 'Projekt ustawy Sejmu bez pełnego snapshotu', sejmBillsNoSn);
rec('I16_VETO_STATUS', 'Weto Prezydenta ze złym statusem', sejmVetoWrong);
rec('I17_VETO_PODPIS', 'Weto/TK z fałszywym "Podpisany tekst"', sejmVetoPodpis);
rec('I18_VETO_RAW', 'Weto z surowym "Etap bieżący"', sejmVetoRaw);
rec('I19_FALLEN_DZU', 'Upadłe weto z błędnym krokiem Dz.U.', sejmFallenDzu);
rec('I20_TK_AS_VETO', 'Kontrola prewencyjna TK oznaczona jako Weto', sejmTkAsVeto);
rec('I21_SIGN_BLEED', '"Podpis PE i Rady" w kroku PE lub Rada', euSignBleed);
rec('I22_FAKE_TRILOGUE', 'Fałszywe "Trilogi ✓" bez zdarzeń trilogu', euFakeTri);
rec('I23_DEAD_NLE_OEIL', 'Martwy link OEIL na NLE bez zdarzeń PE', euDeadNleOeil);
rec('I24_EMPTY_REG_EIF', 'Opublikowane rozporządzenie UE bez eif', euEmptyRegEif);
rec('I25_NUM_TITLE', 'Tytuł UE będący samym numerem procedury', euNumTitle);
rec('I26_BROKEN_SEC_LINK', 'Błędny link "#/konsultacje" dla aktów del./wyk.', euBrokenSecLink);
rec('I27_REG_FALSE_DZU', 'Rozporządzenie RM (R*) z fałszywym "Dz.U. ✓"', wpRegFalseDzu);
rec('I28_WETO_SENATU', 'Niepoprawne określenie "Weto Senatu"', [...sejmWetoSenatu, ...wpWetoSenatu]);
rec('I29_BUDGET_MISCLASS', 'Ustawa okołobudżetowa błędnie w trybie art. 223', sejmBudgetMis);
rec('I30_COMIT_NO_OP', 'Komitologia "No opinion" z błędnym stanem kroków', secNoOpCheck);
rec('I31_COMIT_RPS', 'Komitologia Art. 5a (RPS) bez kontroli PE/Rady', secRpsCheck);
rec('I32_RTS_TRACK', 'Standard RTS (ESA) ze złą ścieżką', secRtsWrong);
rec('I33_ITS_TRACK', 'Standard ITS (ESA) ze ścieżką komitologii', secItsWrong);
rec('I34_CODE_URGENT', 'Projekt kodeksowy błędnie w trybie pilnym', sejmCodeUrgent);
rec('I35_EU_ORDER', 'Niespójna kolejność dat na ścieżce COD', euOutOfOrder);
rec('I36_SEJM_ORDER', 'Niespójna kolejność dat na ścieżce Sejm (źródłowe API)', sejmOrder);
rec('I37_RENDER_ERR', 'Błędy renderowania (6672 kart + 6 widoków)', [...euRenderErr, ...secRenderErr, ...sejmRenderErr, ...wpRenderErr, ...topErr]);

console.log(`=== PART A: EXHAUSTIVE INVARIANT AUDIT (${TODAY} · ${ALL.length} cards + 6 views) ===`);
let invFail = 0;
for (const [k, r] of Object.entries(inv)) {
  const tag = r.count === 0 ? 'PASS (0)' : `FAIL (${r.count})`;
  if (r.count > 0) invFail++;
  console.log(`${tag.padEnd(12)} | ${k.padEnd(20)} | ${r.label}`);
  if (r.count > 0) console.log(`               sample: ${r.sample.join(' ; ')}`);
}

// ---------- PART B: STRATIFIED LIVE HTTP + SOFT-404 AUDIT ----------
const pickN = (arr, n) => {
  if (arr.length <= n) return arr;
  const out = [];
  const step = arr.length / n;
  for (let i = 0; i < n; i++) out.push(arr[Math.floor(i * step)]);
  return out;
};

// Build stratified sample of routes across EVERY category
const sampleRoutes = new Set([
  '#/zrodla',
  '#/eu/2025%2F0847%2FCOD',
  '#/eu/2023%2F0439%2FCOD',
  '#/eu/2021%2F0250%2FCOD',
  '#/eu/2025%2F0343%2FNLE',
  '#/akt/32026R0543',
  '#/akt/32026R1763',
  '#/sejm/1404',
  '#/sejm/2211',
  '#/sejm/253',
  '#/sejm/24',
  '#/wp/UC1',
]);

// EU buckets
const euByTp = tp => D.eu.filter(e => e.id.endsWith('/' + tp));
pickN(euByTp('COD').filter(e => e.act), 15).forEach(e => sampleRoutes.add('#/eu/' + encodeURIComponent(e.id)));
pickN(euByTp('COD').filter(e => !e.act && (e.cpdf || e.tpdf)), 15).forEach(e => sampleRoutes.add('#/eu/' + encodeURIComponent(e.id)));
pickN(euByTp('COD').filter(e => e.hys), 15).forEach(e => sampleRoutes.add('#/eu/' + encodeURIComponent(e.id)));
pickN(euByTp('COD').filter(e => e.st === 'withdrawn'), 5).forEach(e => sampleRoutes.add('#/eu/' + encodeURIComponent(e.id)));
pickN(euByTp('CNS'), 8).forEach(e => sampleRoutes.add('#/eu/' + encodeURIComponent(e.id)));
pickN(euByTp('APP'), 6).forEach(e => sampleRoutes.add('#/eu/' + encodeURIComponent(e.id)));
pickN(euByTp('NLE'), 12).forEach(e => sampleRoutes.add('#/eu/' + encodeURIComponent(e.id)));
pickN(euByTp('BUD'), 6).forEach(e => sampleRoutes.add('#/eu/' + encodeURIComponent(e.id)));

// Secondary acts + Comitology
const secAll = D.secondaryActs || [];
pickN(secAll.filter(s => s.k === 'del' && s.regId), 15).forEach(s => sampleRoutes.add('#/akt/' + encodeURIComponent(s.id || s.c)));
pickN(secAll.filter(s => s.k === 'del' && !s.regId), 10).forEach(s => sampleRoutes.add('#/akt/' + encodeURIComponent(s.id || s.c)));
pickN(secAll.filter(s => s.k === 'impl'), 15).forEach(s => sampleRoutes.add('#/akt/' + encodeURIComponent(s.id || s.c)));
pickN(D.comitology || [], 12).forEach(c => sampleRoutes.add('#/akt/' + encodeURIComponent(c.id || ('comit-' + String(c.doc || '').replace(/[^a-zA-Z0-9_-]/g, '-')))));

// WPLiP (U*, R*, I*)
pickN(D.wplip.filter(w => /^U/i.test(w.n)), 18).forEach(w => sampleRoutes.add('#/wp/' + encodeURIComponent(w.n)));
pickN(D.wplip.filter(w => /^R/i.test(w.n)), 10).forEach(w => sampleRoutes.add('#/wp/' + encodeURIComponent(w.n)));
pickN(D.wplip.filter(w => /^I/i.test(w.n)), 6).forEach(w => sampleRoutes.add('#/wp/' + encodeURIComponent(w.n)));

// Sejm (enacted Dz.U., MP, veto, TK, open bills, non-bills)
pickN(D.sejm.filter(s => s.eli?.startsWith('DU/')), 20).forEach(s => sampleRoutes.add('#/sejm/' + encodeURIComponent(s.n)));
pickN(D.sejm.filter(s => s.eli?.startsWith('MP/')), 10).forEach(s => sampleRoutes.add('#/sejm/' + encodeURIComponent(s.n)));
pickN(D.sejm.filter(s => s.sn?.veto), 10).forEach(s => sampleRoutes.add('#/sejm/' + encodeURIComponent(s.n)));
pickN(D.sejm.filter(s => s.sn?.tk), 6).forEach(s => sampleRoutes.add('#/sejm/' + encodeURIComponent(s.n)));
pickN(D.sejm.filter(s => s.sn?.t3), 15).forEach(s => sampleRoutes.add('#/sejm/' + encodeURIComponent(s.n)));
pickN(D.sejm.filter(s => s.sn?.rclU), 12).forEach(s => sampleRoutes.add('#/sejm/' + encodeURIComponent(s.n)));
pickN(D.sejm.filter(s => (s.typ || '').toLowerCase() !== 'projekt ustawy'), 8).forEach(s => sampleRoutes.add('#/sejm/' + encodeURIComponent(s.n)));

// Collect unique external URLs grouped by domain/bucket from rendered HTML
const urlMap = new Map(); // url -> { url, host, bucket, sources: Set<route>, label }
for (const r of sampleRoutes) {
  const html = render(r);
  for (const { url, label } of extractExternalLinks(html)) {
    if (!/^https?:\/\//.test(url)) continue;
    if (url.startsWith('https://promenu123.github.io')) continue;
    const host = new URL(url).hostname;
    let bucket = host;
    if (host === 'eur-lex.europa.eu' && /CELEX:/i.test(url)) bucket = 'eur-lex-celex';
    else if (host === 'eur-lex.europa.eu' && /\/procedure\//i.test(url)) bucket = 'eur-lex-proc';
    else if (host === 'dziennikustaw.gov.pl' && /\.pdf$/i.test(url)) bucket = 'dzu-pdf';
    else if (host === 'dziennikustaw.gov.pl') bucket = 'dzu-page';
    else if (host === 'monitorpolski.gov.pl' && /\.pdf$/i.test(url)) bucket = 'mp-pdf';
    else if (host === 'monitorpolski.gov.pl') bucket = 'mp-page';
    else if (host === 'legislacja.rcl.gov.pl' && /\/projekt\/|getIdFromLegislacja/.test(url)) bucket = 'rcl-projekt';
    else if (host === 'legislacja.rcl.gov.pl' && /\/lista\?/.test(url)) bucket = 'rcl-search';
    else if (host === 'www.sejm.gov.pl' && /druk\.xsp/.test(url)) bucket = 'sejm-print';
    else if (host === 'www.sejm.gov.pl' && /PrzebiegProc\.xsp/.test(url)) bucket = 'sejm-proc';
    else if (host === 'ec.europa.eu' && /have-your-say\/initiatives\/\d+/.test(url)) bucket = 'hys-init';
    else if (host === 'ec.europa.eu' && /comitology-register/.test(url)) bucket = 'comitology';
    else if (host === 'ec.europa.eu' && /expert-groups-register/.test(url)) bucket = 'expert-group';
    if (!urlMap.has(url)) urlMap.set(url, { url, host, bucket, sources: new Set([r]), label });
    else urlMap.get(url).sources.add(r);
  }
}

// Cap each bucket to keep total live checks fast (~350-420 URLs) while covering 100% of buckets
const selectedUrls = [];
const byBucket = new Map();
for (const item of urlMap.values()) {
  if (!byBucket.has(item.bucket)) byBucket.set(item.bucket, []);
  byBucket.get(item.bucket).push(item);
}
const BUCKET_CAPS = {
  'eur-lex-celex': 45,
  'eur-lex-proc': 15,
  'oeil.europarl.europa.eu': 35,
  'law-tracker.europa.eu': 25,
  'data.consilium.europa.eu': 25,
  'hys-init': 25,
  'webgate.ec.europa.eu': 20,
  'comitology': 15,
  'expert-group': 10,
  'sejm-proc': 30,
  'sejm-print': 30,
  'orka.sejm.gov.pl': 25,
  'dzu-page': 25,
  'dzu-pdf': 25,
  'mp-page': 12,
  'mp-pdf': 12,
  'rcl-projekt': 15,
  'rcl-search': 20,
  'www.gov.pl': 25,
};
for (const [b, arr] of byBucket.entries()) {
  const cap = BUCKET_CAPS[b] || 15;
  for (const item of pickN(arr, cap)) selectedUrls.push(item);
}

const H = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36',
  'Accept-Language': 'pl,en;q=0.9',
  'Accept-Encoding': 'identity',
};

const sleep = ms => new Promise(r => setTimeout(r, ms));
let rclGate = Promise.resolve();
function withRclLimit(fn) {
  const p = rclGate.then(async () => { await sleep(350); return fn(); });
  rclGate = p.catch(() => {});
  return p;
}

async function fetchSafe(url, opts = {}) {
  const method = opts.method || 'GET';
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await fetch(url, {
        method,
        redirect: 'follow',
        headers: { ...H, ...(opts.headers || {}) },
        signal: AbortSignal.timeout(opts.timeout || 15000),
      });
    } catch (e) {
      if (attempt === 1) throw e;
      await sleep(500);
    }
  }
}

async function verifyUrl(item) {
  const { url, bucket } = item;
  try {
    // 1. EUR-Lex CELEX -> verify CELEX existence live via EU CELLAR REST (encode parentheses for CELLAR URI!)
    if (bucket === 'eur-lex-celex') {
      const m = url.match(/CELEX:([^&#]+)/i);
      if (!m) return { ...item, ok: false, status: 'BAD_URL', reason: 'Missing CELEX parameter' };
      const celex = decodeURIComponent(m[1]).replace(/\/TXT$/i, '');
      const enc = encodeURIComponent(celex).replace(/\(/g, '%28').replace(/\)/g, '%29');
      const r = await fetchSafe(`https://publications.europa.eu/resource/celex/${enc}`, { method: 'HEAD' });
      if (r.status === 200 || r.status === 300 || r.status === 303) {
        return { ...item, ok: true, status: r.status, via: 'CELLAR', detail: celex };
      }
      const r2 = await fetchSafe(`https://publications.europa.eu/resource/celex/${enc}`);
      return { ...item, ok: r2.status === 200, status: r2.status, via: 'CELLAR', reason: r2.status === 200 ? '' : `CELEX ${celex} not found in CELLAR` };
    }

    // 2. EUR-Lex procedure -> verify via EUR-Lex (Akamai 202 expected on headless fetch)
    if (bucket === 'eur-lex-proc') {
      const m = url.match(/\/procedure\/[A-Z]{2}\/(\d{4})_(\d+)/);
      if (!m) return { ...item, ok: false, status: 'BAD_URL', reason: 'Bad EUR-Lex procedure URL' };
      const r = await fetchSafe(url, { method: 'HEAD' });
      return { ...item, ok: r.status === 200 || r.status === 202, status: r.status, via: 'EUR-Lex(WAF)', detail: `${m[1]}_${m[2]}` };
    }

    // 3. OEIL -> direct SSR HTML check + exact procedure ref in <title>
    if (bucket === 'oeil.europarl.europa.eu') {
      const r = await fetchSafe(url);
      const txt = await r.text();
      if (/procedure-file\?reference=/.test(url)) {
        const ref = decodeURIComponent(url.split('reference=')[1].split('&')[0]);
        const title = (txt.match(/<title>([^<]+)/i) || [])[1] || '';
        const ok = r.status === 200 && txt.length > 5000 && title.includes(ref);
        return { ...item, ok, status: r.status, detail: title.trim().slice(0, 70), reason: ok ? '' : `OEIL soft-404 or wrong ref (len=${txt.length}, title="${title.trim()}")` };
      }
      return { ...item, ok: r.status === 200 && txt.length > 2000, status: r.status, reason: r.status === 200 ? '' : `HTTP ${r.status}` };
    }

    // 4. Law Tracker -> check HTTP 200 + verify matching COD procedure exists on OEIL
    if (bucket === 'law-tracker.europa.eu') {
      const r = await fetchSafe(url);
      const txt = await r.text();
      const m = url.match(/\/procedure\/(\d{4})_(\d+)/);
      if (m) {
        const ref = `${m[1]}/${m[2].padStart(4, '0')}(COD)`;
        const rOeil = await fetchSafe(`https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=${encodeURIComponent(ref)}`);
        const oTxt = await rOeil.text();
        const ok = r.status === 200 && txt.includes('EU Law Tracker') && rOeil.status === 200 && oTxt.includes(ref);
        return { ...item, ok, status: r.status, via: 'LT+OEIL', reason: ok ? '' : `LT=${r.status} / OEIL(${ref})=${rOeil.status}` };
      }
      return { ...item, ok: r.status === 200, status: r.status, reason: r.status === 200 ? '' : `HTTP ${r.status}` };
    }

    // 5. Consilium PDF -> Consilium rejects HEAD (405); use GET with Range: bytes=0-15 and verify %PDF- header + content-type
    if (bucket === 'data.consilium.europa.eu') {
      if (!/\/pdf$/i.test(url)) {
        const r = await fetchSafe(url);
        return { ...item, ok: r.status === 200, status: r.status, reason: r.status === 200 ? '' : `HTTP ${r.status}` };
      }
      const r = await fetchSafe(url, { headers: { Range: 'bytes=0-15' } });
      const ct = (r.headers.get('content-type') || '').toLowerCase();
      const reader = r.body?.getReader();
      let headTxt = '';
      if (reader) {
        const { value } = await reader.read();
        if (value) headTxt = new TextDecoder().decode(value.slice(0, 16));
        await reader.cancel().catch(() => {});
      }
      const ok = (r.status === 200 || r.status === 206) && (ct.includes('pdf') || headTxt.startsWith('%PDF-'));
      return { ...item, ok, status: r.status, detail: `${ct} ${headTxt.slice(0, 8)}`.trim(), reason: ok ? '' : `Expected PDF 200/206, got ${r.status} (${ct})` };
    }

    // 6. Have Your Say -> verify initiative ID via official BRP JSON API
    if (bucket === 'hys-init') {
      const m = url.match(/initiatives\/(\d+)/);
      if (!m) return { ...item, ok: false, status: 'BAD_URL', reason: 'Missing HYS ID' };
      const r = await fetchSafe(`https://ec.europa.eu/info/law/better-regulation/brpapi/groupInitiatives/${m[1]}`);
      const ok = r.status === 200;
      return { ...item, ok, status: r.status, via: 'BRP-API', detail: `HYS #${m[1]}`, reason: ok ? '' : `HYS initiative ${m[1]} returned ${r.status}` };
    }

    // 7. RegDel -> verify delegated act ID via official RegDel JSON API
    if (bucket === 'webgate.ec.europa.eu') {
      const m = url.match(/delegatedActs\/(\d+)/);
      if (m) {
        const r = await fetchSafe(`https://webgate.ec.europa.eu/regdel/web/delegatedActs/${m[1]}`);
        const ok = r.status === 200;
        return { ...item, ok, status: r.status, via: 'RegDel-API', detail: `RegDel #${m[1]}`, reason: ok ? '' : `RegDel #${m[1]} returned ${r.status}` };
      }
      const r = await fetchSafe(url);
      return { ...item, ok: r.status === 200, status: r.status, reason: r.status === 200 ? '' : `HTTP ${r.status}` };
    }

    // 8. Sejm proc / print -> verify existence live via official Sejm REST API (sejm.gov.pl HTML uses anti-bot JS check)
    if (bucket === 'sejm-proc' || bucket === 'sejm-print') {
      const m = url.match(/[?&]nr=([^&]+)/);
      if (!m) {
        const r = await fetchSafe(url);
        return { ...item, ok: r.status === 200, status: r.status, reason: r.status === 200 ? '' : `HTTP ${r.status}` };
      }
      const nr = decodeURIComponent(m[1]);
      const ep = bucket === 'sejm-proc'
        ? `https://api.sejm.gov.pl/sejm/term10/processes/${encodeURIComponent(nr)}`
        : `https://api.sejm.gov.pl/sejm/term10/prints/${encodeURIComponent(nr)}`;
      const r = await fetchSafe(ep);
      const ok = r.status === 200;
      return { ...item, ok, status: r.status, via: 'Sejm-API', detail: `${bucket}#${nr}`, reason: ok ? '' : `Sejm API ${ep} -> ${r.status}` };
    }

    // 9. Orka passed act text (_u.htm) -> live GET + non-error check
    if (bucket === 'orka.sejm.gov.pl') {
      const r = await fetchSafe(url);
      const txt = await r.text();
      const ok = r.status === 200 && txt.length > 1500 && !/<title>\s*Error\s*<\/title>/i.test(txt) && !/Not Found/i.test(txt.slice(0, 400));
      return { ...item, ok, status: r.status, detail: `len=${txt.length}`, reason: ok ? '' : `Orka error/404 (status=${r.status}, len=${txt.length})` };
    }

    // 10. Dz.U. / M.P. HTML pages -> live GET + soft-404 detector
    if (bucket === 'dzu-page' || bucket === 'mp-page') {
      const r = await fetchSafe(url);
      const txt = await r.text();
      const isRoot = /\/(DU|MP)\/?$/i.test(url);
      if (isRoot) return { ...item, ok: r.status === 200 && txt.length > 2000, status: r.status };
      const soft404 = /Nie znaleziono|Brak dokumentu|nie istnieje|Podany dokument nie istnieje/i.test(txt);
      const hasAct = /\.pdf|Ogłoszono|Data ogłoszenia|Pozycja/i.test(txt);
      const ok = r.status === 200 && !soft404 && hasAct;
      return { ...item, ok, status: r.status, reason: ok ? '' : `Soft-404 or missing act on ${bucket} (status=${r.status}, soft404=${soft404})` };
    }

    // 11. Dz.U. / M.P. direct PDFs -> live HEAD/GET, MUST be 200 application/pdf
    if (bucket === 'dzu-pdf' || bucket === 'mp-pdf') {
      const r = await fetchSafe(url, { method: 'HEAD' });
      const ct = (r.headers.get('content-type') || '').toLowerCase();
      const ok = r.status === 200 && ct.includes('pdf');
      return { ...item, ok, status: r.status, detail: ct, reason: ok ? '' : `Expected PDF 200, got ${r.status} (${ct})` };
    }

    // 12. RCL direct project page vs RCL search fallback (rate-limited politely to avoid HTTP 429)
    if (bucket === 'rcl-projekt') {
      const r = await withRclLimit(() => fetchSafe(url));
      const txt = await r.text();
      const ok = r.status === 200 && txt.length > 4000 && !/Nie znaleziono projektu|Błąd 404/i.test(txt);
      return { ...item, ok, status: r.status, detail: `len=${txt.length}`, reason: ok ? '' : `RCL projekt soft-404 (status=${r.status}, len=${txt.length})` };
    }
    if (bucket === 'rcl-search') {
      const r = await withRclLimit(() => fetchSafe(url));
      const txt = await r.text();
      const hasHit = /\/projekt\/\d+/.test(txt);
      return { ...item, ok: r.status === 200 && hasHit, softEmpty: r.status === 200 && !hasHit, status: r.status, detail: hasHit ? 'match' : 'empty-search', reason: hasHit ? '' : `RCL search returned 0 projects (status=${r.status})` };
    }

    // 13. Known Akamai/WAF-gated static reference portals on #/zrodla (op.europa.eu 403, europarl.europa.eu/doceo 202)
    if (bucket === 'www.europarl.europa.eu' || bucket === 'op.europa.eu') {
      const r = await fetchSafe(url);
      if (r.status === 200) return { ...item, ok: true, status: 200 };
      if ((bucket === 'www.europarl.europa.eu' && r.status === 202) || (bucket === 'op.europa.eu' && r.status === 403)) {
        return { ...item, ok: true, wafGated: true, status: r.status, via: 'WAF-gated(static-ref)' };
      }
      return { ...item, ok: false, status: r.status, reason: `HTTP ${r.status}` };
    }

    // 14. gov.pl (WPLiP RM) + everything else (Comitology, Expert groups, HowTheyVote, etc.)
    const r = await fetchSafe(url);
    const txt = await r.text();
    const soft404 = /Nie znaleziono strony|Strona nie została znaleziona|Error 404|Page not found/i.test(txt.slice(0, 6000));
    const ok = r.status === 200 && !soft404;
    return { ...item, ok, status: r.status, detail: `len=${txt.length}`, reason: ok ? '' : `HTTP ${r.status} / soft404=${soft404}` };
  } catch (e) {
    return { ...item, ok: false, status: 'ERR', reason: e.message };
  }
}

let liveReport = null;
if (!OFFLINE) {
  console.log(`\n=== PART B: LIVE STRATIFIED HTTP + SOFT-404 AUDIT (${selectedUrls.length} unique URLs from ${sampleRoutes.size} routes) ===`);
  const results = [];
  const CONC = 10;
  let idx = 0;
  async function worker() {
    while (idx < selectedUrls.length) {
      const i = idx++;
      results[i] = await verifyUrl(selectedUrls[i]);
    }
  }
  await Promise.all(Array.from({ length: CONC }, worker));

  const bucketStats = {};
  const hardFails = [];
  const softEmptyRcl = [];
  for (const r of results) {
    if (!bucketStats[r.bucket]) bucketStats[r.bucket] = { total: 0, ok: 0, softEmpty: 0, fail: 0 };
    bucketStats[r.bucket].total++;
    if (r.ok) bucketStats[r.bucket].ok++;
    else if (r.softEmpty) { bucketStats[r.bucket].softEmpty++; softEmptyRcl.push(r); }
    else { bucketStats[r.bucket].fail++; hardFails.push(r); }
  }

  for (const [b, s] of Object.entries(bucketStats).sort((a, b) => a[0].localeCompare(b[0]))) {
    const line = `${b.padEnd(28)} | ok=${String(s.ok).padStart(2)}/${String(s.total).padEnd(2)}${s.softEmpty ? ` | empty-search=${s.softEmpty}` : ''}${s.fail ? ` | FAIL=${s.fail}` : ''}`;
    console.log(line);
  }
  console.log(`\nLive URL summary: OK=${results.filter(r => r.ok).length}/${results.length}, Soft-empty RCL=${softEmptyRcl.length}, HARD FAILS=${hardFails.length}`);
  if (hardFails.length) {
    console.log('\n--- HARD LINK FAILURES ---');
    for (const f of hardFails) {
      console.log(`  [${f.bucket}] ${f.status} ${f.url} | ${f.reason} | from: ${[...f.sources].slice(0, 2).join(', ')}`);
    }
  }
  if (softEmptyRcl.length) {
    console.log('\n--- RCL SEARCH EMPTY RESULTS (WPLiP items not yet in RCL or number format) ---');
    for (const f of softEmptyRcl.slice(0, 15)) {
      console.log(`  [rcl-search] ${f.url} | from: ${[...f.sources].slice(0, 2).join(', ')}`);
    }
  }

  liveReport = {
    sampledRoutes: sampleRoutes.size,
    totalUrls: results.length,
    ok: results.filter(r => r.ok).length,
    softEmptyRcl: softEmptyRcl.length,
    hardFails: hardFails.length,
    bucketStats,
    failures: hardFails.map(f => ({ bucket: f.bucket, status: f.status, url: f.url, reason: f.reason, from: [...f.sources] })),
    softEmptyList: softEmptyRcl.map(f => ({ url: f.url, from: [...f.sources] })),
  };
}

const fullReport = {
  generatedAt: new Date().toISOString(),
  datasetDate: TODAY,
  totalCards: ALL.length,
  invariants: inv,
  invariantFailCount: invFail,
  live: liveReport,
};
if (OUT_FILE) {
  fs.writeFileSync(OUT_FILE, JSON.stringify(fullReport, null, 2), 'utf8');
  console.log(`\nSaved JSON report to ${OUT_FILE}`);
}

process.exit(0);
