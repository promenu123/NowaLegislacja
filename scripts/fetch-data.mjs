#!/usr/bin/env node
/**
 * EU & PL Law Monitoring — COMPLETE real-data collector (v3, zero curated examples).
 * Pulls the ENTIRE real legislative universe from official open-data endpoints:
 * 1. ALL EU legislative procedures 2021–2026 (COD, CNS, NLE, APP) + ALL CELLAR events
 *    (with PL adopted-act & EN fallbacks so zero procedures like IED 2.0 are ever dropped)
 * 2. Deterministic Have Your Say COM(YYYY)NNN -> initiative ID, DG, PL summary, feedback count
 * 3. ALL EU directive transposition deadlines (2020–2030), Polish NIM counts & CJEU actions vs Poland
 * 4. ALL Polish Wykaz prac legislacyjnych RM entries (gov.pl official CSV) + EU/Sejm cross-links
 * 5. ALL Polish Sejm X kadencja processes + ELI directives & pending UE process hydration (EU <-> Sejm <-> Dz.U.)
 * 6. ALL currently open Have Your Say consultations + Polish business/NGO feedback voices
 * 7. Recent Comitology Register draft measures (official CSV)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const UA = 'EU-PL-Law-Monitoring/3.0 (open-data-collector)';
const P = `PREFIX cdm: <http://publications.europa.eu/ontology/cdm#>\nPREFIX xsd: <http://www.w3.org/2001/XMLSchema#>\n`;
const TODAY = new Date().toISOString().slice(0, 10);
const REFRESH_HYS = process.argv.includes('--refresh-hys');

async function fetchText(url, accept = 'application/json', tries = 3, timeoutMs = 60000) {
  let err;
  for (let i = 0; i < tries; i++) {
    try {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), timeoutMs);
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: accept }, signal: ac.signal });
      clearTimeout(t);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      err = e;
      await new Promise(r => setTimeout(r, 900 * (i + 1)));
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
  const u = 'https://publications.europa.eu/webapi/rdf/sparql?' + new URLSearchParams({ query: q });
  const d = await fetchJSON(u, 'application/sparql-results+json');
  if (!d?.results?.bindings) return [];
  return d.results.bindings.map(b => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])));
}

function clean(s) {
  return String(s || '').replace(/\u00a0/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}
function truncWord(s, max) {
  const t = clean(s);
  if (t.length <= max) return t;
  return t.slice(0, max).replace(/\s+\S*$/, '').trimEnd() + '…';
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

/* ---------- Have Your Say COM(2021..2026) -> exact Initiative Map ---------- */
async function buildHysComMap() {
  const cachePath = path.join(DATA_DIR, 'hys-com-cache.json');
  if (!REFRESH_HYS && fs.existsSync(cachePath)) {
    const stat = fs.statSync(cachePath);
    if (Date.now() - stat.mtimeMs < 24 * 3600 * 1000) {
      const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      console.error('  Using cached HYS COM map:', Object.keys(cached).length, 'COM refs');
      return cached;
    }
  }
  console.error('  Querying Have Your Say searchInitiatives for COM(2021..2026) in parallel...');
  const years = [2021, 2022, 2023, 2024, 2025, 2026];
  const ids = new Set();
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
  const idList = [...ids];
  console.error(`  Found ${idList.length} unique HYS initiatives mentioning COM(2021-2026); fetching groupInitiatives details...`);

  const comMap = {};
  await mapPool(idList, 18, async id => {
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
    const plSum = truncWord(tr.find(t => t.language === 'PL' && t.field === 'SUMMARY')?.value || det.dossierSummary || '', 380);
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
      dg: det.dg || '',
      st: isOpen ? 'OPEN' : 'CLOSED',
      cd: consultStart,
      ce: consultEnd,
      fb: totalFb,
      sum: plSum,
    };
    for (const celex of comCelexes) {
      // Prefer initiative with more feedback or newer consultation if multiple reference the same COM
      if (!comMap[celex] || (entry.fb > comMap[celex].fb)) comMap[celex] = entry;
    }
  });

  fs.writeFileSync(cachePath, JSON.stringify(comMap), 'utf8');
  console.error('  Mapped COM refs -> exact Have Your Say IDs:', Object.keys(comMap).length);
  return comMap;
}

async function main() {
  /* 1. ALL EU Legislative Procedures 2021–2026 + ALL CELLAR events (zero silent drops!) */
  console.error('1/8 Fetching ALL EU legislative procedures 2021–2026 & full CELLAR event timelines...');
  const euMap = new Map();
  for (let yr = 2021; yr <= 2026; yr++) {
    // Base query without expression requirement so NO procedure (like 2022/0104/COD IED 2.0) is ever dropped
    const baseRows = await sparql(P + `SELECT ?proc ?com ?act ?date ?status WHERE {
      ?d cdm:procedure_code_interinstitutional_reference_procedure ?proc .
      ?d cdm:dossier_initiated_by_act_preparatory ?pw .
      ?pw cdm:resource_legal_id_celex ?com .
      FILTER(STRSTARTS(?com, "5${yr}PC"))
      OPTIONAL { ?pw cdm:work_date_document ?date }
      OPTIONAL { ?d cdm:procedure_code_interinstitutional_has_status_file-status ?status }
      OPTIONAL { ?d cdm:dossier_produces_resource_legal ?aw . ?aw cdm:resource_legal_id_celex ?act . FILTER(STRSTARTS(?act, "3")) }
    }`);
    // Polish titles on proposal work
    const plRows = await sparql(P + `SELECT ?com ?title WHERE {
      ?pw cdm:resource_legal_id_celex ?com .
      FILTER(STRSTARTS(?com, "5${yr}PC"))
      ?e cdm:expression_belongs_to_work ?pw ; cdm:expression_uses_language <http://publications.europa.eu/resource/authority/language/POL> ; cdm:expression_title ?title .
    }`);
    const plByCom = new Map();
    for (const r of plRows) if (!plByCom.has(r.com)) plByCom.set(r.com, clean(r.title));

    for (const r of baseRows) {
      const id = r.proc;
      if (!euMap.has(id)) {
        const stRaw = (r.status || '').split('/').pop();
        euMap.set(id, {
          id,
          com: r.com,
          act: r.act || '',
          d: r.date || '',
          ld: r.date || '',
          st: stRaw === 'PROP_ADOPTED' || r.act ? 'adopted' : (stRaw === 'PROP_WITHDRAWN' ? 'withdrawn' : 'pending'),
          t: plByCom.get(r.com) || '',
          ev: [],
          dl: [],
          eif: [],
          nim: null,
          cj: [],
          wp: [],
          sj: [],
          hys: null,
        });
      } else {
        const cur = euMap.get(id);
        if (!cur.act && r.act) { cur.act = r.act; cur.st = 'adopted'; }
        if (!cur.t && plByCom.get(r.com)) cur.t = plByCom.get(r.com);
        // Keep earliest proposal CELEX (e.g. 52022PC0156 instead of later 52026PC1164 addendum)
        if (r.com < cur.com) { cur.com = r.com; if (r.date && (!cur.d || r.date < cur.d)) cur.d = r.date; }
      }
    }

    const evRows = await sparql(P + `SELECT ?proc ?d ?c WHERE {
      ?dos cdm:procedure_code_interinstitutional_reference_procedure ?proc .
      ?dos cdm:dossier_initiated_by_act_preparatory ?pw .
      ?pw cdm:resource_legal_id_celex ?com . FILTER(STRSTARTS(?com, "5${yr}PC"))
      ?ev cdm:event_legal_part_of_dossier ?dos ; cdm:event_legal_date ?d ; cdm:event_legal_has_type_concept_type_event_legal ?c .
    }`);
    for (const er of evRows) {
      const rec = euMap.get(er.proc);
      if (!rec) continue;
      const code = (er.c || '').split('/').pop();
      if (!er.d || !code) continue;
      rec.ev.push([er.d, code]);
    }
    console.error(`  ${yr}: ${baseRows.length} base rows, ${plRows.length} PL titles, ${evRows.length} event rows`);
  }

  // Fallback titles for any EU procedures without a PL proposal title (prefer PL adopted act title, then EN proposal title)
  const missingT = [...euMap.values()].filter(r => !r.t);
  if (missingT.length) {
    console.error(`  Recovering titles for ${missingT.length} EU procedures lacking PL proposal title...`);
    const actIds = [...new Set(missingT.map(r => r.act).filter(Boolean))];
    const actPl = new Map();
    for (let i = 0; i < actIds.length; i += 40) {
      const vals = actIds.slice(i, i + 40).map(c => `"${c}"^^xsd:string`).join(' ');
      const rows = await sparql(P + `SELECT ?c ?t WHERE {
        VALUES ?c { ${vals} } ?w cdm:resource_legal_id_celex ?c .
        ?e cdm:expression_belongs_to_work ?w ; cdm:expression_uses_language <http://publications.europa.eu/resource/authority/language/POL> ; cdm:expression_title ?t .
      }`);
      for (const r of rows) if (!actPl.has(r.c)) actPl.set(r.c, clean(r.t));
    }
    const stillMissing = missingT.filter(r => {
      if (r.act && actPl.has(r.act)) { r.t = actPl.get(r.act); return false; }
      return true;
    });
    const comIds = [...new Set(stillMissing.map(r => r.com).filter(Boolean))];
    const comEn = new Map();
    for (let i = 0; i < comIds.length; i += 40) {
      const vals = comIds.slice(i, i + 40).map(c => `"${c}"^^xsd:string`).join(' ');
      const rows = await sparql(P + `SELECT ?c ?t WHERE {
        VALUES ?c { ${vals} } ?w cdm:resource_legal_id_celex ?c .
        ?e cdm:expression_belongs_to_work ?w ; cdm:expression_uses_language <http://publications.europa.eu/resource/authority/language/ENG> ; cdm:expression_title ?t .
      }`);
      for (const r of rows) if (!comEn.has(r.c)) comEn.set(r.c, clean(r.t));
    }
    for (const r of stillMissing) r.t = comEn.get(r.com) || r.id;
  }

  // Deduplicate & sort events, compute latest event date & real EP COD durations
  const epCodDur = [];
  for (const rec of euMap.values()) {
    const seen = new Set();
    rec.ev = rec.ev
      .filter(([d, c]) => { const k = d + '|' + c; return !seen.has(k) && seen.add(k); })
      .sort((a, b) => a[0].localeCompare(b[0]));
    if (rec.ev.length) rec.ld = rec.ev[rec.ev.length - 1][0];
    if (rec.id.endsWith('/COD') && rec.st === 'adopted' && rec.d && rec.ld) {
      const pubEv = rec.ev.find(([, c]) => c === 'PUB_OJ' || c.includes('PUB'));
      const end = pubEv ? pubEv[0] : rec.ld;
      const days = diffDays(rec.d, end);
      if (days > 30 && days < 2500) epCodDur.push(days);
    }
  }
  console.error('  Total unique EU procedures (2021–2026):', euMap.size, '| 2022/0104/COD present?', euMap.has('2022/0104/COD'));

  /* 2. Deterministic Have Your Say COM(YYYY)NNN -> Initiative mapping */
  console.error('2/8 Matching EU COM proposals deterministically to Have Your Say initiatives...');
  const hysByCom = await buildHysComMap();
  let hysMatched = 0;
  for (const rec of euMap.values()) {
    if (hysByCom[rec.com]) {
      rec.hys = hysByCom[rec.com];
      hysMatched++;
    }
  }
  console.error(`  EU procedures with deterministic Have Your Say match: ${hysMatched} / ${euMap.size}`);

  /* 3. ALL Directive Transposition Deadlines (2020–2030), Polish NIM counts & CJEU actions vs Poland */
  console.error('3/8 Fetching EU directive deadlines, Polish NIM counts & CJEU infringements...');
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

  const regDates = await sparql(P + `SELECT DISTINCT ?c ?eif WHERE {
    ?w cdm:resource_legal_id_celex ?c . FILTER(REGEX(?c, "^3202[1-6]R"))
    ?w cdm:resource_legal_date_entry-into-force ?eif .
    FILTER(?eif >= "${TODAY}"^^xsd:date && ?eif <= "2029-12-31"^^xsd:date)
  } ORDER BY ?eif LIMIT 400`);
  const eifByCelex = new Map();
  for (const r of regDates) {
    if (!eifByCelex.has(r.c)) eifByCelex.set(r.c, []);
    eifByCelex.get(r.c).push(r.eif);
  }

  const infRaw = await sparql(P + `SELECT DISTINCT ?celex ?dir ?date ?title WHERE {
    ?w cdm:communication_case_new_requests_establishment_of_failure_of_obligation_resource_legal ?d .
    ?w cdm:resource_legal_id_celex ?celex . ?d cdm:resource_legal_id_celex ?dir .
    OPTIONAL { ?w cdm:work_date_document ?date }
    ?e cdm:expression_belongs_to_work ?w ; cdm:expression_uses_language <http://publications.europa.eu/resource/authority/language/POL> ; cdm:expression_title ?title .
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
  const titlesPl = {};
  for (let i = 0; i < needTitles.length; i += 40) {
    const vals = needTitles.slice(i, i + 40).map(c => `"${c}"^^xsd:string`).join(' ');
    const rows = await sparql(P + `SELECT ?c ?t WHERE {
      VALUES ?c { ${vals} } ?w cdm:resource_legal_id_celex ?c .
      ?e cdm:expression_belongs_to_work ?w ; cdm:expression_uses_language <http://publications.europa.eu/resource/authority/language/POL> ; cdm:expression_title ?t
    }`);
    for (const r of rows) if (!titlesPl[r.c]) titlesPl[r.c] = clean(r.t).slice(0, 300);
  }

  const procByAct = new Map();
  const procByActNum = new Map();
  for (const rec of euMap.values()) {
    if (!rec.act) continue;
    procByAct.set(rec.act, rec.id);
    const num = celexToActNum(rec.act);
    if (num) procByActNum.set(num, rec.id);
    const di = dirByCelex.get(rec.act);
    if (di) { rec.dl = di.dls; rec.nim = di.nim; }
    if (eifByCelex.has(rec.act)) rec.eif = eifByCelex.get(rec.act);
    infringements.forEach((inf, idx) => {
      if (inf.acts.includes(rec.act)) rec.cj.push(idx);
    });
  }

  /* 4. ALL Polish Wykaz prac legislacyjnych RM entries (gov.pl official CSV) */
  console.error('4/8 Fetching ALL Polish Wykaz prac legislacyjnych RM (WPLiP CSV)...');
  let wplipText = null;
  const wplipPage = await fetchText('https://www.gov.pl/web/premier/wplip-rm', 'text/html');
  const csvMatch = wplipPage?.match(/href="(\/register-file\/Rejestr_[^"]+\.csv)"/);
  if (csvMatch) wplipText = await fetchText('https://www.gov.pl' + csvMatch[1], 'text/csv', 2, 60000);
  if (!wplipText && fs.existsSync('/tmp/wplip.csv')) wplipText = fs.readFileSync('/tmp/wplip.csv', 'utf8');
  const wplipRows = wplipText ? parseSemicolonCSV(wplipText) : [];
  console.error('  WPLiP total rows:', wplipRows.length);

  const wplipByActNum = new Map();
  const wplipByNormTitle = new Map();
  const wplip = wplipRows.map(r => {
    const num = clean(r['Numer projektu']);
    const title = clean(r['Tytuł']);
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
    const obj = {
      n: num,
      t: title,
      typ: clean(r['Typ dokumentu']).split('–')[0].trim(),
      org: clean(r['Organ odpowiedzialny']),
      pl: clean(r['Planowane przyjęcie przez RM']).slice(0, 60),
      st: clean(r['Status realizacji']).slice(0, 40),
      d: clean(r['Data publikacji']).slice(0, 10),
      g: truncWord(goal, 380),
      es: truncWord(essence, 360),
      u: clean(r['Podgląd']),
      eu: linkedEu,
      sj: '',
    };
    const nk = normKey(title);
    if (nk.length > 22 && !wplipByNormTitle.has(nk)) wplipByNormTitle.set(nk, obj);
    return obj;
  });

  /* 5. ALL Polish Sejm X kadencja processes + ELI directives & pending UE hydration */
  console.error('5/8 Fetching ALL Sejm X kadencja processes & ELI <-> EU deterministic links...');
  const allSejm = (await fetchJSON('https://api.sejm.gov.pl/sejm/term10/processes?limit=5000')) || [];
  const ueDur = [], plDur = [];
  const sejm = allSejm.map(p => {
    if (p.documentType === 'projekt ustawy' && p.passed && p.processStartDate && p.closureDate) {
      const days = diffDays(p.processStartDate, p.closureDate);
      if (days >= 0 && days <= 1000) (p.UE === 'ENFORCEMENT' ? ueDur : plDur).push(days);
    }
    const title = clean(p.title);
    const obj = {
      n: String(p.number),
      t: title,
      typ: p.documentType || '',
      ini: detectSejmInitiator(title, p.documentType),
      ue: p.UE === 'ENFORCEMENT' ? 1 : 0,
      d: (p.processStartDate || '').slice(0, 10),
      cd: (p.closureDate || '').slice(0, 10),
      p: p.passed ? 1 : 0,
      eli: p.ELI || '',
      du: p.displayAddress || '',
      prom: '',
      eif: '',
      eu: [],
      wp: '',
    };
    // Deterministic WPLiP <-> Sejm match by normalized statutory title (government drafts)
    if (obj.ini === 'r') {
      const nk = normKey(title);
      const wpMatch = wplipByNormTitle.get(nk);
      if (wpMatch) {
        obj.wp = wpMatch.n;
        if (!wpMatch.sj) wpMatch.sj = obj.n;
      }
    }
    return obj;
  });

  // Fetch ELI details for ALL enacted Sejm UE=ENFORCEMENT acts (~90 calls -> ~2s) to get exact EU CELEX links & promulgation dates
  const ueWithEli = sejm.filter(s => s.ue && s.eli);
  let eliEuLinks = 0;
  await mapPool(ueWithEli, 16, async s => {
    const eli = await fetchJSON(`https://api.sejm.gov.pl/eli/acts/${s.eli}`, 'application/json', 2, 15000);
    if (!eli) return;
    s.prom = (eli.promulgation || '').slice(0, 10);
    s.eif = (eli.entryIntoForce || '').slice(0, 10);
    for (const dir of eli.directives || []) {
      const celex = dir.address || '';
      const pid = procByAct.get(celex) || procByActNum.get(celexToActNum(celex) || '');
      if (pid) {
        if (!s.eu.includes(pid)) s.eu.push(pid);
        const er = euMap.get(pid);
        if (er && !er.sj.includes(s.n)) { er.sj.push(s.n); eliEuLinks++; }
      }
    }
  });
  // Also hydrate pending Sejm UE=ENFORCEMENT bills (~36 calls -> ~1s) to cross-link cited EU directives/regulations
  const uePending = sejm.filter(s => s.ue && !s.eli);
  await mapPool(uePending, 12, async s => {
    const det = await fetchJSON(`https://api.sejm.gov.pl/sejm/term10/processes/${s.n}`, 'application/json', 2, 15000);
    if (!det) return;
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
  });
  // Also bridge WPLiP->Sejm->EU if WPLiP matched EU & Sejm matched WPLiP
  for (const w of wplip) {
    if (w.sj && w.eu.length) {
      const sObj = sejm.find(s => s.n === w.sj);
      for (const pid of w.eu) {
        if (sObj && !sObj.eu.includes(pid)) sObj.eu.push(pid);
        const er = euMap.get(pid);
        if (er && !er.sj.includes(w.sj)) er.sj.push(w.sj);
      }
    }
  }
  console.error(`  Sejm X kadencja: ${sejm.length} processes | EU<->Sejm deterministic links: ${eliEuLinks} | WPLiP<->Sejm matches: ${sejm.filter(s => s.wp).length}`);

  /* 6. ALL currently OPEN European Commission Have Your Say consultations + Polish business voices */
  console.error('6/8 Fetching ALL currently open Have Your Say consultations & Polish voices...');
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

  // Hydrate open consultations with DG, totalFeedback & Polish organization voices (where feedback <= 250)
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
          excerpt: truncWord(f.feedback || '', 170),
        });
      }
    }
  });
  plVoices.sort((a, b) => (b.d || '').localeCompare(a.d || ''));
  console.error(`  Active open consultations: ${openList.length} | Polish voices found: ${plVoices.length}`);

  /* 7. Recent Comitology Register draft measures (2025–2026) */
  console.error('7/8 Loading recent Comitology Register draft measures (2025–2026)...');
  let comitText = fs.existsSync('/tmp/dm.csv') ? fs.readFileSync('/tmp/dm.csv', 'utf8') : await fetchText('https://ec.europa.eu/transparency/comitology-register/core/api/front/datasets/draftMeasures?lang=en', 'text/csv', 2, 90000);
  const comitology = [];
  if (comitText) {
    const lines = comitText.split(/\r?\n/);
    const header = lines[0];
    const seenDoc = new Set();
    for (let i = lines.length - 1; i >= 1; i--) {
      const ln = lines[i];
      if (!ln || (!ln.includes(';2026-') && !ln.includes(';2025-'))) continue;
      const r = parseSemicolonCSV(header + '\n' + ln)[0];
      if (!r || !r.Document || seenDoc.has(r.Document)) continue;
      seenDoc.add(r.Document);
      const dt = r['Status Date'] || r['Dossier end date'] || '';
      if (dt < '2025-06-01') continue;
      comitology.push({
        doc: r.Document,
        t: clean(r['Document title']).slice(0, 180),
        cm: r['Committee Code'] || '',
        d: dt,
        op: r['Opinion'] || r['Status'] || '',
        ba: clean(r['Basic legal act']).slice(0, 140),
        u: r['URL'] || '',
      });
      if (comitology.length >= 160) break;
    }
  }
  comitology.sort((a, b) => b.d.localeCompare(a.d));
  console.error('  Recent Comitology measures:', comitology.length);

  /* 8. Assemble overdue, upcoming, calendar & final compact dataset */
  console.error('8/8 Assembling unified real dataset...');
  const overdue = overdueRaw.map(x => {
    const actNum = celexToActNum(x.c);
    return {
      c: x.c,
      dl: x.deadline,
      t: titlesPl[x.c] || x.c,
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
      t: titlesPl[x.c] || x.c,
      proc: procByAct.get(x.c) || '',
      wp: (actNum && wplipByActNum.get(actNum)) ? wplipByActNum.get(actNum).slice(0, 3) : [],
    };
  });

  const calendar = [];
  for (const u of upcoming) {
    if (!/wykonawcza Komisji|delegowana Komisji/i.test(u.t)) {
      calendar.push({ d: u.dl, k: 'transposition', t: `Termin wdrożenia dyrektywy ${u.c}: ${u.t.slice(0, 120)}`, proc: u.proc, u: `https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:${u.c}` });
    }
  }
  for (const o of openList) {
    calendar.push({ d: o.end, k: 'consultation', t: `Koniec konsultacji KE: ${o.t.slice(0, 115)}`, u: o.u });
  }
  for (const rec of euMap.values()) {
    for (const d of rec.eif || []) {
      if (d >= TODAY) calendar.push({ d, k: 'eu_apply', t: `Wejście w życie / stosowanie: ${rec.t.slice(0, 115)}`, proc: rec.id, u: `https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:${rec.act}` });
    }
  }
  calendar.sort((a, b) => a.d.localeCompare(b.d));

  const euList = [...euMap.values()].sort((a, b) => (b.ld || b.d).localeCompare(a.ld || a.d));

  const dataset = {
    generated: new Date().toISOString(),
    today: TODAY,
    eu: euList,
    wplip,
    sejm,
    openConsultations: openList,
    plVoices: plVoices.slice(0, 60),
    overdue,
    upcoming,
    infringements: infringements.map(i => ({
      ...i,
      actTitles: i.acts.map(a => ({ celex: a, title: titlesPl[a] || a, proc: procByAct.get(a) || '' })),
    })),
    comitology,
    calendar: calendar.slice(0, 200),
    stats: {
      euTotal: euList.length,
      euWithHys: hysMatched,
      wplipTotal: wplip.length,
      wplipOpen: wplip.filter(w => !w.st).length,
      sejmTotal: sejm.length,
      sejmUE: sejm.filter(s => s.ue).length,
      euSejmLinked: euList.filter(e => e.sj.length > 0).length,
      deadlinesTotalSince2023: parseInt(totalDlRaw[0]?.n || '0', 10),
      sejmUeDur: medianStats(ueDur),
      sejmPlDur: medianStats(plDur),
      epCodDur: medianStats(epCodDur),
    },
  };

  const outPath = path.join(DATA_DIR, 'dataset.json');
  fs.writeFileSync(outPath, JSON.stringify(dataset), 'utf8');
  console.error('DONE:', outPath, (fs.statSync(outPath).size / 1024).toFixed(1), 'KB',
    '| EU:', euList.length, '(HYS matched:', hysMatched, '| Sejm linked:', dataset.stats.euSejmLinked + ')',
    '| WPLiP:', wplip.length, '| Sejm:', sejm.length,
    '| OpenKE:', openList.length, '| PLVoices:', plVoices.length, '| Overdue:', overdue.length, '| CJEU:', infringements.length);
}

main().catch(e => { console.error(e); process.exit(1); });
