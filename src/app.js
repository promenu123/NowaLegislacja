/* LegisPulse (v8)
 * Bilingual PL+EN search, interactive link-embedded A-to-Z stepper, smart Polish Senate ping-pong states,
 * adopted EU delegated/implementing acts, 27-state EU voting visualizations, and 0ms Sejm hydration.
 */
window.__BOOT_APP__ = function () {
  'use strict';
  if (window.__APP_BOOTED__) return;
  window.__APP_BOOTED__ = true;

  const D = window.__LAW_DATA__;
  const CFG = window.__SITE_CONFIG__ || { brand: 'LegisPulse' };
  const TODAY = D.today || (D.generated || '').slice(0, 10);
  const $ = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => [...ctx.querySelectorAll(s)];

  /* ---------- Utilities ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function fmt(d) {
    if (!d || !/^\d{4}-\d{2}-\d{2}/.test(d)) return d || '—';
    const [y, m, dd] = d.slice(0, 10).split('-');
    return `${dd}.${m}.${y}`;
  }
  function diffDays(a, b) { return Math.round((new Date(b) - new Date(a)) / 86400000); }
  function plPlural(n, one, few, many) {
    const abs = Math.abs(Number(n) || 0);
    if (abs === 1) return `${n} ${one}`;
    const m10 = abs % 10, m100 = abs % 100;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${n} ${few}`;
    return `${n} ${many}`;
  }
  const EU_COUNTRY_PL = {
    PL: 'Polska', DE: 'Niemcy', FR: 'Francja', IT: 'Włochy', ES: 'Hiszpania', NL: 'Holandia',
    BE: 'Belgia', CZ: 'Czechy', SE: 'Szwecja', AT: 'Austria', PT: 'Portugalia', GR: 'Grecja',
    HU: 'Węgry', RO: 'Rumunia', BG: 'Bułgaria', DK: 'Dania', FI: 'Finlandia', SK: 'Słowacja',
    IE: 'Irlandia', HR: 'Chorwacja', LT: 'Litwa', SI: 'Słowenia', LV: 'Łotwa', EE: 'Estonia',
    CY: 'Cypr', LU: 'Luksemburg', MT: 'Malta',
  };
  function trunc(s, n) {
    const str = String(s || '').trim();
    if (str.length <= n) return str;
    return str.slice(0, n - 1).replace(/\s+\S*$/, '').trimEnd() + '…';
  }
  function norm(s) {
    return String(s || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l')
      .replace(/[^\w/.\-]+/g, ' ').trim();
  }
  async function fetchTimeout(url, ms = 8000) {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), ms);
    try {
      const res = await fetch(url, { signal: ac.signal });
      clearTimeout(t);
      return res;
    } catch (e) {
      clearTimeout(t);
      throw e;
    }
  }

  /* Clean expandable full description (NEVER ends mid-sentence with "…") */
  function renderDescription(fullText, sourceUrl, sourceLabel) {
    const txt = String(fullText || '').trim();
    if (!txt) return '';
    const linkHtml = sourceUrl
      ? `<a class="ext-link xs" style="margin-left:12px" href="${esc(sourceUrl)}" target="_blank" rel="noopener">${esc(sourceLabel || 'Pełne źródło')} ${ICO_EXT}</a>`
      : '';
    if (txt.length <= 380) {
      return `<p class="small" style="margin:0;color:var(--ink-2)">${esc(txt)}</p>${sourceUrl ? `<div class="mt-1"><a class="ext-link xs" href="${esc(sourceUrl)}" target="_blank" rel="noopener">${esc(sourceLabel || 'Pełne źródło')} ${ICO_EXT}</a></div>` : ''}`;
    }
    // Split cleanly at sentence boundary between 220 and 440 chars
    let splitAt = -1;
    const re = /[.!?]\s+/g;
    let m;
    while ((m = re.exec(txt)) !== null) {
      const pos = m.index + 1;
      if (pos >= 200 && pos <= 460) { splitAt = pos; break; }
      if (pos > 460 && splitAt === -1) { splitAt = pos; break; }
    }
    if (splitAt === -1 || splitAt >= txt.length - 40) {
      return `<p class="small" style="margin:0;color:var(--ink-2)">${esc(txt)}</p>${sourceUrl ? `<div class="mt-1"><a class="ext-link xs" href="${esc(sourceUrl)}" target="_blank" rel="noopener">${esc(sourceLabel || 'Pełne źródło')} ${ICO_EXT}</a></div>` : ''}`;
    }
    const shortPart = txt.slice(0, splitAt).trim();
    const uid = 'desc-' + Math.random().toString(36).slice(2, 8);
    return `<div id="${uid}-s"><p class="small" style="margin:0;color:var(--ink-2)">${esc(shortPart)}</p>
      <div class="mt-1"><button type="button" class="desc-toggle" onclick="document.getElementById('${uid}-s').classList.add('hide');document.getElementById('${uid}-f').classList.remove('hide')">Rozwiń pełny opis ↓</button>${linkHtml}</div>
    </div>
    <div id="${uid}-f" class="hide"><p class="small" style="margin:0;color:var(--ink-2)">${esc(txt)}</p>
      <div class="mt-1"><button type="button" class="desc-toggle" onclick="document.getElementById('${uid}-f').classList.add('hide');document.getElementById('${uid}-s').classList.remove('hide')">Zwiń opis ↑</button>${linkHtml}</div>
    </div>`;
  }

  const ICO_EXT = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M7 17L17 7M9 7h8v8"/></svg>';
  const ICO_CAL = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="17" rx="1"/><path d="M3 9h18M8 2v4M16 2v4"/></svg>';
  const ICO_SEARCH = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
  const TECH_DIR = /wykonawcza Komisji|delegowana Komisji/i;

  /* ---------- Official Polish Dictionaries & Common EU Legal Aliases ---------- */
  const EU_ALIASES = {
    '2021/0106/COD': 'AI Act Artificial Intelligence Act akt o sztucznej inteligencji',
    '2021/0214/COD': 'CBAM Carbon Border Adjustment Mechanism podatek graniczny CO2',
    '2022/0104/COD': 'IED IED 2.0 Industrial Emissions Directive emisje przemysłowe',
    '2022/0396/COD': 'PPWR Packaging and Packaging Waste Regulation opakowania',
    '2021/0104/COD': 'CSRD Corporate Sustainability Reporting Directive raportowanie ESG',
    '2022/0051/COD': 'CSDDD CS3D Corporate Sustainability Due Diligence należyta staranność',
    '2020/0359/COD': 'NIS2 NIS 2 cybersecurity cyberbezpieczeństwo',
    '2022/0272/COD': 'CRA Cyber Resilience Act cyberodporność',
    '2021/0366/COD': 'EUDR Deforestation Regulation wylesianie',
    '2022/0095/COD': 'ESPR Ecodesign ekoprojekt paszport produktu DPP',
    '2021/0426/COD': 'EPBD Energy Performance of Buildings dyrektywa budynkowa',
    '2021/0218/COD': 'RED III Renewable Energy Directive OZE',
    '2022/0140/COD': 'EHDS European Health Data Space przestrzeń danych zdrowotnych',
    '2025/0395/COD': 'EPR Omnibus Environment baterie opakowania authorized representative',
    '2026/0363/COD': 'Ukraine Facility 2027 wsparcie dla Ukrainy',
    '2025/0238/COD': 'ERDF Interreg Cohesion Fund EFRR Fundusz Spójności MFF 2028-2034',
  };

  const DG_PL = {
    ENV: 'DG ENV · Środowisko', CLIMA: 'DG CLIMA · Działania w dziedzinie klimatu', ENER: 'DG ENER · Energia',
    CNECT: 'DG CNECT · Cyfryzacja i technologie', FISMA: 'DG FISMA · Usługi finansowe i rynki kapitałowe',
    GROW: 'DG GROW · Rynek wewnętrzny i przemysł', JUST: 'DG JUST · Sprawiedliwość i konsumenci',
    HOME: 'DG HOME · Migracja i sprawy wewnętrzne', COMP: 'DG COMP · Konkurencja',
    TAXUD: 'DG TAXUD · Podatki i unia celna', MOVE: 'DG MOVE · Mobilność i transport',
    AGRI: 'DG AGRI · Rolnictwo i rozwój obszarów wiejskich', SANTE: 'DG SANTE · Zdrowie i bezpieczeństwo żywności',
    EMPL: 'DG EMPL · Zatrudnienie i sprawy społeczne', MARE: 'DG MARE · Gospodarka morska i rybołówstwo',
    REGIO: 'DG REGIO · Polityka regionalna', TRADE: 'DG TRADE · Handel', BUDG: 'DG BUDG · Budżet',
    ECFIN: 'DG ECFIN · Gospodarka i finanse', DEFIS: 'DG DEFIS · Przemysł obronny i kosmos',
    EAC: 'DG EAC · Edukacja, młodzież i kultura', INTPA: 'DG INTPA · Partnerstwa międzynarodowe',
    NEAR: 'DG NEAR · Sąsiedztwo i rozszerzenie UE', ESTAT: 'Eurostat · Statystyka',
    SG: 'Sekretariat Generalny KE', RTD: 'DG RTD · Badania i innowacje', DIGIT: 'DG DIGIT · Usługi cyfrowe',
  };
  const dgName = code => DG_PL[code] || (code ? `DG ${code} (Komisja Europejska)` : 'Komisja Europejska');

  const INI_PL = {
    r: { label: 'Inicjatywa rządu', step1: 'Wykaz RM', who: 'Rada Ministrów' },
    s: { label: 'Inicjatywa Senatu', step1: 'Inicjatywa Senatu', who: 'Senat RP' },
    p: { label: 'Inicjatywa poselska', step1: 'Inicjatywa posłów', who: 'Grupa posłów' },
    o: { label: 'Inicjatywa obywatelska', step1: 'Inicjatywa obywateli', who: 'Komitet obywatelski' },
    pr: { label: 'Inicjatywa Prezydenta', step1: 'Inicjatywa Prezydenta', who: 'Prezydent RP' },
    k: { label: 'Inicjatywa komisji Sejmu', step1: 'Inicjatywa komisji', who: 'Komisja Sejmu' },
    u: { label: 'Projekt uchwały', step1: 'Projekt uchwały', who: 'Sejm RP' },
    i: { label: 'Projekt w Sejmie', step1: 'Wpływ do Sejmu', who: 'Wnioskodawca' },
  };

  const EV_SHORT = {
    ADP_PROPLEG_byCOM: 'Wniosek KE',
    ADP_byCOM: 'Wniosek KE',
    DIS_byCONSIL: 'Prace w Radzie UE',
    DELIB_WP_byCONSIL: 'Grupa robocza Rady',
    DELIB_COREPER_byCONSIL: 'Obrady COREPER',
    DELIB_SPCO_byCONSIL: 'Komitet Rady UE',
    DELIB_byCONSIL: 'Obrady Rady UE',
    ADP_MAND_NGT_INST_COREPER_byCONSIL: 'Mandat COREPER',
    ADP_PARNEGM_byCOREPER: 'Częściowy mandat COREPER',
    ADP_NEGMAN_SPCOM_byCONSIL: 'Mandat komitetu Rady',
    ADP_GENAPP_byCONSIL: 'Podejście ogólne Rady',
    ADP_APPRGEN_byCONSIL: 'Podejście ogólne Rady',
    PART_APPRGEN_byCONSIL: 'Częściowe podejście Rady',
    ADP_POS_R1_byCONSIL: 'Stanowisko Rady (I czyt.)',
    ADP_R1_POS_byCONSIL: 'Stanowisko Rady (I czyt.)',
    APR_R1_byCONSIL: 'Zatwierdzenie Rady (I czyt.)',
    ADP_R3_byCONSIL: 'Przyjęcie przez Radę (III czyt.)',
    ADP_ACT_byCONSIL: 'Przyjęcie przez Radę UE',
    ADP_FRM_byCONSIL: 'Przyjęcie przez Radę UE',
    ENDORS_AGREE_PROVIS_COREPER_byCONSIL: 'Zgoda COREPER (trilog)',
    ENDORSE_AGRPROV_COREPER_byCONSIL: 'Zgoda COREPER (trilog)',
    ENDORSE_AGRPROV_SPCO_byCONSIL: 'Zgoda Rady (trilog)',
    ENDORSE_AGRPROV_byCONSIL: 'Zgoda Rady (trilog)',
    APR_AGRPROV_CONSIL_byEP_CMT: 'Zgoda komisji PE (trilog)',
    NGT_INST_byEP_CONSIL_COM: 'Negocjacje w trilogach',
    REF_OF_byEP: 'Komisja wiodąca PE',
    REP_R1_byEP_CMT: 'Sprawozdanie komisji PE',
    REP_R2_byEP_CMT: 'Sprawozdanie PE (II czyt.)',
    ADP_REP_byEP_CMT: 'Przyjęte w komisji PE',
    TABLING_toEP_PLENARY: 'Złożone na plenarnej PE',
    OPI_R1_byEP_CMT: 'Opinia komisji PE',
    TABLAMEND_byEP_CMT: 'Poprawki w komisji PE',
    ADP_DEC_NGT_INST_byEP_CMT: 'Mandat komisji PE',
    ENDORS_DEC_NGT_INST_byEP: 'Mandat PE do trilogów',
    ENDORSE_CMT_DEC_NGTINST_byEP_PLEN: 'Mandat PE do trilogów',
    REF_toCMT_NGTINST_byEP_PLEN: 'Mandat PE (odesłane do trilogów)',
    RJ_CMTDEC_NGTINST_byEP_PLEN: 'Odrzucono mandat PE (plenarna)',
    ADP_AGREE_1ST_byEP_CMT: 'Zgoda komisji PE (trilog)',
    ADP_R1_byEP: 'Stanowisko PE (I czyt.)',
    ADP_R1_POS_byEP: 'Stanowisko PE (I czyt.)',
    ADP_R2_byEP: 'Stanowisko PE (II czyt.)',
    APR_R2_POS_CONSIL_byEP: 'Zatwierdzenie PE (II czyt.)',
    ANN_POSR1CONSIL_byEP: 'II czytanie PE (3+1 mies.)',
    ADP_CCPOSR1CONSIL_byCOM: 'Komunikat KE (II czyt.)',
    ADP_OPR2AMEPE_byCOM: 'Opinia KE do poprawek PE (II czyt.)',
    ADP_POS_byEP: 'Stanowisko PE',
    AMEND_R1_byEP: 'Poprawki PE (I czyt.)',
    AMEND_R2_byEP: 'Poprawki PE (II czyt.)',
    AMEND_byEP: 'Poprawki PE',
    DEC_byEP: 'Decyzja / opinia PE',
    VOTE_byEP: 'Głosowanie w PE',
    VOTE_byEP_CMT: 'Głosowanie komisji PE',
    DEC_BUDACT_byCONSIL: 'Stanowisko Rady (budżet)',
    POS_BUDACT_byEP: 'Stanowisko PE (budżet)',
    SIGN_BUD_byEP: 'Podpis przewodniczącego PE',
    APR_DEC_byCONSIL: 'Zatwierdzenie przez Radę UE',
    SIGN_byEP_CONSIL: 'Podpis PE i Rady',
    PUB_OJ: 'Publikacja w Dz.Urz. UE',
    WITHDRAW_byCOM: 'Wycofany przez KE',
    WDW_byCOM: 'Wycofany przez KE',
  };
  function evShort(code) {
    if (!code) return '';
    if (EV_SHORT[code]) return EV_SHORT[code];
    if (code.includes('COREPER')) return 'COREPER';
    if (code.includes('WP_')) return 'Grupa robocza Rady';
    if (code.includes('MAND') || code.includes('GENAPP') || code.includes('APPRGEN')) return 'Mandat Rady UE';
    if (code.includes('AGREE') || code.includes('AGRPROV')) return 'Porozumienie trilogów';
    if (code.includes('SIGN')) return 'Podpis PE i Rady';
    if (code.includes('PUB')) return 'Dz.Urz. UE';
    if (code.includes('VOTE')) return 'Głosowanie PE';
    if (code.includes('REP')) return 'Sprawozdanie PE';
    if (code.includes('CONSIL')) return 'Rada UE';
    if (/(^|_)(by|to)EP(_|$)|^EP_|_EP(_|$)/.test(code)) return 'Parlament Europejski';
    return code.replace(/_/g, ' ');
  }

  const ACT_TYPE_L = {
    REG_IMPL: 'Akt wykonawczy', REG_DEL: 'Akt delegowany', DIR_IMPL: 'Dyrektywa wyk.', DIR_DEL: 'Dyrektywa del.',
    DEC_IMPL: 'Decyzja wyk.', DEC_DEL: 'Decyzja del.', PROP_REG: 'Projekt rozp.', PROP_DIR: 'Projekt dyr.',
    PROP_DEC: 'Projekt dec.', COMMUNIC: 'Komunikat KE', ACT: 'Wytyczne KE', REG: 'Rozporządzenie KE', OTHER: 'Inicjatywa KE',
  };
  const USER_TYPE_L = {
    COMPANY: 'Firma', BUSINESS_ASSOCIATION: 'Organizacja pracodawców / branżowa', NGO: 'NGO / fundacja',
    PUBLIC_AUTHORITY: 'Organ publiczny', ACADEMIC_RESEARCH_INSTITTUTION: 'Uczelnia / instytut',
    TRADE_UNION: 'Związek zawodowy', EU_CITIZEN: 'Obywatel', OTHER: 'Inny podmiot',
  };

  /* ---------- Official Direct-to-Text URL Helpers (ZERO hanging eli.gov.pl, ZERO generic prezydent.pl) ---------- */
  const euById = new Map(D.eu.map(x => [x.id, x]));
  const wpByNum = new Map(D.wplip.map(x => [x.n, x]));
  const sjByNum = new Map(D.sejm.map(x => [x.n, x]));

  function dzuUrl(eli) {
    const m = String(eli || '').match(/^(DU|MP)\/(\d{4})\/(\d+)$/i);
    if (!m) return '';
    const pub = m[1].toUpperCase();
    return pub === 'DU'
      ? `https://dziennikustaw.gov.pl/DU/${m[2]}/${m[3]}`
      : `https://monitorpolski.gov.pl/MP/${m[2]}/${m[3]}`;
  }
  function dzuPdfUrl(eli) {
    const m = String(eli || '').match(/^(DU|MP)\/(\d{4})\/(\d+)$/i);
    if (!m) return '';
    const pub = m[1].toUpperCase();
    const pos7 = m[3].padStart(7, '0');
    return pub === 'DU'
      ? `https://dziennikustaw.gov.pl/D${m[2]}${pos7}01.pdf`
      : `https://monitorpolski.gov.pl/M${m[2]}${pos7}01.pdf`;
  }
  function consiliumPdfUrl(stDoc) {
    if (!stDoc) return '';
    const slug = String(stDoc).trim().replace(/\s+/g, '-');
    return `https://data.consilium.europa.eu/doc/document/${encodeURIComponent(slug)}/en/pdf`;
  }
  function regdelUrl(regId) {
    return regId ? `https://webgate.ec.europa.eu/regdel/#/delegatedActs/${regId}?lang=en` : '';
  }
  function expertGroupUrl(code) {
    return code ? `https://ec.europa.eu/transparency/expert-groups-register/screen/expert-groups/consult?lang=en&groupCode=${encodeURIComponent(code)}` : '';
  }
  function sejmPrintUrl(num) {
    const s = String(num || '').trim();
    if (!s || /-z$/i.test(s) || !/^\d/.test(s)) return '';
    return `https://www.sejm.gov.pl/Sejm10.nsf/druk.xsp?nr=${encodeURIComponent(s)}`;
  }
  function sejmPassedActUrl(num, t3Url) {
    const m = String(t3Url || '').match(/\/(\d+)_u\d*\.pdf/i);
    const s = m ? m[1] : String(num || '').trim();
    if (!s || /-z$/i.test(s) || !/^\d/.test(s)) return '';
    return `https://orka.sejm.gov.pl/proc10.nsf/ustawy/${encodeURIComponent(s)}_u.htm`;
  }
  function rclSearchUrl(num) {
    return num ? `https://legislacja.rcl.gov.pl/lista?number=${encodeURIComponent(num)}` : 'https://legislacja.rcl.gov.pl/lista';
  }
  function prezTextLink(sj, sn, sejmUrl) {
    if (sj?.eli) return { url: dzuPdfUrl(sj.eli), label: 'Podpisany tekst (PDF)' };
    if (sn?.t3 && sj?.n) {
      const u = sejmPassedActUrl(sj.n, sn.t3);
      if (u) return { url: u, label: sn?.prez ? 'Podpisany tekst' : 'Tekst dla Prezydenta' };
    }
    if (sn?.prez || sn?.toPrez || sn?.veto) return { url: sejmUrl || '', label: 'Przebieg Sejm' };
    return { url: '', label: '' };
  }

  function comHuman(celex) {
    const m = (celex || '').match(/^5(\d{4})PC(\d{4})$/);
    return m ? `COM(${m[1]}) ${parseInt(m[2], 10)}` : celex || '';
  }
  function actHuman(celex) {
    const m = (celex || '').match(/^3(\d{4})([LRD])(\d{4})$/);
    if (!m) return celex || '';
    const k = m[2] === 'L' ? 'Dyrektywa' : (m[2] === 'R' ? 'Rozporządzenie' : 'Decyzja');
    return `${k} (UE) ${m[1]}/${parseInt(m[3], 10)}`;
  }
  function euProcCode(procId) {
    return String(procId || '').split('/').pop().toUpperCase();
  }
  function procTypeMeta(procId) {
    const tp = euProcCode(procId);
    if (tp === 'COD') return { tp, short: 'COD · zwykła procedura (art. 294 TFUE)', label: 'Zwykła procedura ustawodawcza (COD)', hasTrilogue: true };
    if (tp === 'CNS') return { tp, short: 'CNS · konsultacja z PE (art. 289 ust. 2 TFUE)', label: 'Specjalna procedura — konsultacja (CNS)', hasTrilogue: false };
    if (tp === 'APP') return { tp, short: 'APP · zgoda PE (art. 289 ust. 2 TFUE)', label: 'Specjalna procedura — zgoda PE (APP)', hasTrilogue: false };
    if (tp === 'BUD') return { tp, short: 'BUD · procedura budżetowa (art. 314 TFUE)', label: 'Procedura budżetowa UE (BUD)', hasTrilogue: false };
    return { tp: tp || 'NLE', short: 'NLE · procedura nieustawodawcza Rady UE', label: 'Procedura nieustawodawcza UE (NLE)', hasTrilogue: false };
  }
  function polishActKind(x) {
    const typ = (x.typ || '').toLowerCase();
    const isMP = !!(x.eli && x.eli.startsWith('MP/'));
    const isBill = typ === 'projekt ustawy' && !isMP && !/^uchwała sejmu\b/i.test(x.t || '');
    if (!isBill) {
      if (typ.includes('uchwał') || /^uchwała sejmu\b/i.test(x.t || '')) {
        return { isBill: false, isMP, short: 'Uchwała Sejmu RP', note: isMP ? 'Podejmowana przez Sejm i ogłaszana w Monitorze Polskim (bez Senatu i Prezydenta)' : 'Podejmowana wyłącznie przez Sejm (bez Senatu, Prezydenta i Dz.U.)' };
      }
      if (typ.includes('informacj')) return { isBill: false, isMP, short: 'Informacja dla Sejmu RP', note: 'Dokument informacyjny (bez ścieżki ustawodawczej)' };
      if (typ.includes('sprawozd')) return { isBill: false, isMP, short: 'Sprawozdanie dla Sejmu RP', note: 'Dokument sprawozdawczy (bez ścieżki ustawodawczej)' };
      if (typ.includes('kandydat')) return { isBill: false, isMP, short: 'Powołanie / lista kandydatów', note: isMP ? 'Uchwała personalna Sejmu ogłoszona w Monitorze Polskim' : 'Procedura personalna w Sejmie RP (bez ścieżki ustawodawczej)' };
      return { isBill: false, isMP, short: x.typ ? x.typ[0].toUpperCase() + x.typ.slice(1) : 'Sprawa sejmowa', note: isMP ? 'Sprawa sejmowa ogłoszona w Monitorze Polskim (bez ścieżki ustawodawczej)' : 'Procedura wewnętrzna Sejmu RP (bez ścieżki ustawodawczej)' };
    }
    const t = `${x.t || ''} ${x.to || ''}`;
    if (/^(rządowy projekt )?ustaw[ay]\s+budżetow|^ustawa\s+.*o zmianie ustawy budżetowej/i.test(x.t || '')) {
      return { isBill: true, isBudget: true, short: 'Ustawa budżetowa', note: 'Art. 224 Konstytucji RP · 20 dni dla Senatu, 7 dni dla Prezydenta (bez prawa weta)' };
    }
    if (/ratyfikacj/i.test(t)) return { isBill: true, short: 'Ustawa ratyfikacyjna', note: 'Zgoda na ratyfikację umowy międzynarodowej (art. 89 Konstytucji RP)' };
    if (/o zmianie ustawy/i.test(t)) return { isBill: true, short: x.ue ? 'Nowelizacja (wdraża UE)' : 'Nowelizacja ustawy', note: 'Pełna ścieżka ustawodawcza: Sejm → Senat → Prezydent → Dz.U.' };
    if (/uchyleni|uchylając/i.test(t)) return { isBill: true, short: 'Ustawa uchylająca', note: 'Pełna ścieżka ustawodawcza: Sejm → Senat → Prezydent → Dz.U.' };
    return { isBill: true, short: x.ue ? 'Ustawa wdrażająca UE' : 'Projekt nowej ustawy', note: 'Pełna ścieżka ustawodawcza: Sejm → Senat → Prezydent → Dz.U.' };
  }
  function actNature(x) {
    const pm = procTypeMeta(x.id);
    if (x.act) {
      if (x.act[5] === 'L') return { kind: 'dir', label: 'Dyrektywa UE', note: 'Wymaga wdrożenia do prawa polskiego' };
      if (x.act[5] === 'R') return { kind: 'reg', label: 'Rozporządzenie UE', note: 'Stosowane bezpośrednio w całej UE' };
      return { kind: 'dec', label: 'Decyzja UE', note: pm.tp === 'NLE' ? 'Akt Rady UE (bezpośrednio wiążący)' : 'Wiążąca wobec adresatów' };
    }
    const pick = (s, rxDec, rxReg, rxDir) => {
      const hits = [['dec', s.search(rxDec)], ['reg', s.search(rxReg)], ['dir', s.search(rxDir)]]
        .filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1]);
      return hits[0]?.[0] || '';
    };
    const headPl = String(x.t || '').slice(0, 95).toLowerCase();
    const headEn = String(x.te || '').slice(0, 95).toLowerCase();
    const k = pick(headPl, /\bdecyzj/, /\brozporządzeni/, /\bdyrektyw/)
      || pick(headEn, /\bdecision\b/, /\bregulation\b/, /\bdirective\b/)
      || 'dec';
    if (k === 'dir') return { kind: 'dir', label: 'Projekt dyrektywy UE', note: 'Po przyjęciu wymaga wdrożenia w Polsce' };
    if (k === 'reg') return { kind: 'reg', label: 'Projekt rozporządzenia UE', note: 'Po przyjęciu stosowane bezpośrednio w PL' };
    return { kind: 'dec', label: pm.tp === 'BUD' ? 'Projekt budżetu UE' : 'Projekt decyzji / aktu UE', note: pm.short };
  }
  function lawTrackerUrl(procId, lang = 'pl') {
    const m = (procId || '').match(/^(\d{4})\/(\d+)\/COD$/);
    return m ? `https://law-tracker.europa.eu/procedure/${m[1]}_${parseInt(m[2], 10)}?lang=${lang}` : null;
  }
  function eurlexProcUrl(procId, lang = 'PL') {
    const m = (procId || '').match(/^(\d{4})\/(\d+)\//);
    return m ? `https://eur-lex.europa.eu/procedure/${lang}/${m[1]}_${parseInt(m[2], 10)}` : null;
  }
  function oeilUrl(procId) {
    const m = (procId || '').match(/^(\d{4}\/\d+)\/([A-Z]+)$/);
    // OEIL only publishes EN and FR (and redirects oeil.secure -> oeil.europarl.europa.eu)
    return m ? `https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=${m[1]}(${m[2]})` : null;
  }
  function hysUrl(id, lang = 'pl') {
    return `https://ec.europa.eu/info/law/better-regulation/have-your-say/initiatives/${id}_${lang}`;
  }
  function baseCouncilDoc(doc) {
    return String(doc || '').replace(/\s+(REV|COR|ADD|INIT)\b.*$/i, '').trim();
  }
  const councilBaseProcs = new Map();
  for (const e of D.eu) {
    for (const d of [e.tdoc, e.cdoc]) {
      const b = baseCouncilDoc(d);
      if (!b) continue;
      if (!councilBaseProcs.has(b)) councilBaseProcs.set(b, new Set());
      councilBaseProcs.get(b).add(e.id);
    }
  }
  function councilShareCount(doc) {
    const b = baseCouncilDoc(doc);
    return b ? (councilBaseProcs.get(b)?.size || 0) : 0;
  }
  function isSharedCouncilDoc(doc) {
    return councilShareCount(doc) >= 2;
  }

  function isCouncilImplAct(s) {
    if (!s || s.k !== 'impl' || s.isComit) return false;
    if (s.auth === 'CONSIL') return true;
    const tPl = String(s.t || '');
    const tEn = String(s.te || '');
    if (/^council\s+implementing\b/i.test(tEn)) return true;
    if (/\bkomisj[ia]\b|\bcommission\b/i.test(tPl.slice(0, 70) + ' ' + tEn.slice(0, 70))) return false;
    return /\b(rozporządzenie|decyzja)\s+wykonawcz[ea]\s+rady\b/i.test(tPl) || /\bcouncil\s+implementing\s+(regulation|decision)\b/i.test(tEn);
  }
  function isSecPublished(s) {
    if (!s || s.isComit) return false;
    return /^3\d{4}[RLD]/.test(s.c || '') || /^PUBLISHED/.test(s.st || '');
  }

  function comitOpPl(op) {
    const s = String(op || '').trim();
    if (!s) return 'W komitecie (komitologia)';
    if (/favourable/i.test(s)) return 'Pozytywna opinia komitetu';
    if (/unfavourable|negative/i.test(s)) return 'Negatywna opinia komitetu';
    if (/no opinion/i.test(s)) return 'Brak opinii komitetu';
    if (/adoption/i.test(s)) return 'Przyjęty przez KE';
    if (/postponed/i.test(s)) return 'Odłożone na kolejne posiedzenie';
    if (/submitted|sent to committee/i.test(s)) return 'Projekt przekazany komitetowi';
    return s;
  }
  function secActStatus(s) {
    if (s.isComit) {
      const done = /adoption/i.test(s.op || '');
      const fav = /favourable/i.test(s.op || '');
      return { txt: comitOpPl(s.op), dot: done ? 'green' : (fav ? 'blue' : 'amber'), open: !done };
    }
    if (s.st === 'OBJECTED') return { txt: 'Sprzeciw PE / Rady (weto)', dot: 'red', open: false };
    if (s.st === 'ADOPTED' || s.st === 'ADOPTED_URGENCY_PROCEDURE') return { txt: `Okres kontroli PE/Rady (${s.sc || '2 mies.'})`, dot: 'amber', open: true };
    if (s.st === 'PLANNED') return { txt: 'Planowany (KE / grupa eksp.)', dot: 'blue', open: true };
    if (s.st === 'ON_HOLD') return { txt: 'Wstrzymany w KE', dot: 'amber', open: true };
    if (s.st === 'SCRUTINY_FINISHED') return { txt: 'Po kontroli · czeka na Dz.Urz.', dot: 'blue', open: true };
    if (isSecPublished(s)) {
      if (isCouncilImplAct(s)) return { txt: 'Opublikowany · akt wykonawczy Rady', dot: 'green', open: false };
      return { txt: s.k === 'del' ? 'Opublikowany · akt delegowany' : 'Opublikowany · akt wykonawczy', dot: 'green', open: false };
    }
    if (s.ph === 'SCRUTINY') return { txt: `Okres kontroli PE/Rady (${s.sc || '2 mies.'})`, dot: 'amber', open: true };
    if (s.ph === 'PLANNING' || (s.d && s.d > TODAY) || /plans to\b/i.test(s.sum || '')) return { txt: 'Planowany (KE / grupa eksp.)', dot: 'blue', open: true };
    return { txt: 'Brak danych z rejestru', dot: 'blue', open: true };
  }

  // Unified lookup for ALL Delegated Acts (Art. 290 TFUE) & Implementing Acts (Art. 291 TFUE / Comitology)
  const secById = new Map();
  for (const s of (D.secondaryActs || [])) {
    const sid = s.id || s.c;
    if (sid) secById.set(sid, s);
    if (s.c && s.c !== sid && !secById.has(s.c)) secById.set(s.c, s);
  }
  const comitNormalized = (D.comitology || []).map((c, idx) => {
    const cid = c.id || ('comit-' + idx);
    const obj = {
      id: cid,
      c: c.doc || cid,
      k: 'impl',
      isComit: true,
      d: c.d || '',
      t: c.t || c.doc,
      te: c.t || c.doc,
      base: c.ba || '',
      bTitle: c.ba || '',
      proc: c.proc || '',
      cm: c.cm || '',
      cmName: c.cmName || '',
      op: c.op || '',
      u: c.u || '',
      st: /adoption/i.test(c.op || '') ? 'ADOPTED' : 'COMMITTEE',
    };
    secById.set(cid, obj);
    return obj;
  });

  // Strict European Parliament event detector — NEVER matches COR*EP*ER or ADP_OPR2AMEPE_byCOM!
  const isEpEv = c => /(^|_)(by|to)EP(_|$)|^EP_|_EP(_|$)/.test(String(c || ''));

  function analyzeEuState(x) {
    const ev = x.ev || [];
    const tp = euProcCode(x.id);
    // Published in Official Journal ONLY when CELEX act exists or PUB_OJ event occurred (never solely from st === 'adopted'!)
    const hasOJ = !!x.act || ev.some(([, c]) => c === 'PUB_OJ');
    const isWithdrawn = x.st === 'withdrawn' || ev.some(([, c]) => c === 'WDW_byCOM' || c === 'WITHDRAW_byCOM');
    const councilEvs = ev.filter(([, c]) => c.includes('CONSIL') || c.includes('COREPER'));
    const epEvs = ev.filter(([, c]) => isEpEv(c));
    const triNegEvs = ev.filter(([, c]) => c === 'NGT_INST_byEP_CONSIL_COM');
    const triAgrEvs = ev.filter(([, c]) => /AGRPROV|AGREE/.test(c));
    const triCouncilAgr = [...ev].reverse().find(([, c]) => /^(ENDORSE_AGRPROV_COREPER_byCONSIL|ENDORSE_AGRPROV_SPCO_byCONSIL|ENDORSE_AGRPROV_byCONSIL|ENDORS_AGREE_PROVIS_COREPER_byCONSIL)$/.test(c)) || null;
    const triEpAgr = [...ev].reverse().find(([, c]) => /^(APR_AGRPROV_CONSIL_byEP_CMT|ADP_AGREE_1ST_byEP_CMT)$/.test(c)) || null;
    const formalEvs = ev.filter(([, c]) => /^(ADP_R1_POS_byEP|APR_R1_byCONSIL|ADP_R1_POS_byCONSIL|APR_R2_POS_CONSIL_byEP|ANN_POSR1CONSIL_byEP|REP_R2_byEP_CMT|AMEND_R2_byEP|ADP_R3_byCONSIL|SIGN_byEP_CONSIL|SIGN_BUD_byEP|ADP_ACT_byCONSIL|ADP_FRM_byCONSIL|APR_DEC_byCONSIL)$/.test(c));

    const lastCouncil = councilEvs.slice(-1)[0] || null;
    const lastEP = epEvs.slice(-1)[0] || null;
    const lastTriNeg = triNegEvs.slice(-1)[0] || null;
    const lastTriAgr = triAgrEvs.slice(-1)[0] || null;
    const lastFormal = formalEvs.slice(-1)[0] || null;

    const councilMandateEv = [...ev].reverse().find(([, c]) => /^(ADP_MAND_NGT_INST_COREPER_byCONSIL|ADP_APPRGEN_byCONSIL|ADP_GENAPP_byCONSIL|ADP_NEGMAN_SPCOM_byCONSIL|ADP_R1_POS_byCONSIL)$/.test(c)) || null;
    const partCouncilMandateEv = [...ev].reverse().find(([, c]) => /^(PART_APPRGEN_byCONSIL|ADP_PARNEGM_byCOREPER)$/.test(c)) || null;
    const fullCouncilMandate = !!councilMandateEv;
    const partCouncilMandate = !!partCouncilMandateEv;
    const hasCouncilMandate = fullCouncilMandate;

    // Chronological EP mandate tracking: plenary rejection (RJ_CMTDEC_NGTINST_byEP_PLEN) rolls back mandate until re-granted!
    let epMandateIdx = -1;
    let epMandateEv = null;
    let epMandateRejected = false;
    ev.forEach((e, i) => {
      if (e[1] === 'RJ_CMTDEC_NGTINST_byEP_PLEN') {
        epMandateIdx = -1;
        epMandateEv = null;
        epMandateRejected = true;
      } else if (/^(ENDORSE_CMT_DEC_NGTINST_byEP_PLEN|ENDORS_DEC_NGT_INST_byEP|REF_toCMT_NGTINST_byEP_PLEN|ADP_R1_POS_byEP)$/.test(e[1])) {
        epMandateIdx = i;
        epMandateEv = e;
        epMandateRejected = false;
      }
    });
    const hasEpMandate = epMandateIdx >= 0;
    const hasEpDecision = ev.some(([, c]) => /^(DEC_byEP|ADP_R1_POS_byEP|POS_BUDACT_byEP|SIGN_BUD_byEP)$/.test(c));
    const inSecondReading = ev.some(([, c]) => /^(ADP_R1_POS_byCONSIL|ANN_POSR1CONSIL_byEP|REP_R2_byEP_CMT|AMEND_R2_byEP|APR_R2_POS_CONSIL_byEP)$/.test(c));

    const hasTrilogueNeg = triNegEvs.length > 0;
    const hasTrilogueAgree = triAgrEvs.length > 0;
    const hasSigned = ev.some(([, c]) => /^(SIGN_byEP_CONSIL|SIGN_BUD_byEP|ADP_ACT_byCONSIL|ADP_FRM_byCONSIL|APR_DEC_byCONSIL)$/.test(c)) || (x.st === 'adopted' && !hasOJ);

    let formalIdx = -1;
    let lateAprIdx = -1;
    ev.forEach(([, c], i) => {
      if (/^(SIGN_byEP_CONSIL|SIGN_BUD_byEP|ADP_R1_POS_byCONSIL|ANN_POSR1CONSIL_byEP|REP_R2_byEP_CMT|AMEND_R2_byEP|APR_R2_POS_CONSIL_byEP|ADP_R3_byCONSIL)$/.test(c)) formalIdx = i;
      if (/^(APR_R1_byCONSIL|ADP_R1_POS_byEP)$/.test(c)) lateAprIdx = i;
    });
    const hasFormalStep = formalIdx >= 0 || (lateAprIdx > epMandateIdx && (hasTrilogueAgree || lateAprIdx === ev.length - 1));

    let phase = 'proposal';
    if (isWithdrawn) phase = 'withdrawn';
    else if (hasOJ) phase = 'oj';
    else if (hasSigned) phase = 'signed';
    else if (tp === 'COD') {
      if (hasFormalStep) phase = 'formal';
      else if (hasTrilogueAgree) phase = 'agree';
      else if (hasTrilogueNeg) phase = 'trilogue';
      else if (fullCouncilMandate && hasEpMandate) phase = 'ready_trilogue';
      else if (lastCouncil || lastEP) phase = 'chamber_work';
    } else if (lastCouncil || lastEP) {
      phase = 'chamber_work';
    }

    return {
      tp, hasOJ, isWithdrawn, hasSigned, phase, inSecondReading, hasEpDecision,
      lastCouncil, lastEP, lastTriNeg, lastTriAgr, triCouncilAgr, triEpAgr, lastFormal,
      councilMandateEv, partCouncilMandateEv, fullCouncilMandate, partCouncilMandate, hasCouncilMandate,
      epMandateEv, epMandateRejected, hasEpMandate, hasTrilogueNeg, hasTrilogueAgree, hasFormalStep,
    };
  }

  function euStatus(x) {
    if (x.cj?.length) return { txt: `Skarga TSUE · ${D.infringements[x.cj[0]]?.caseNo || ''}`, dot: 'red', open: true };
    if (x.dl?.length && x.dl[0] < TODAY && x.nim === 0) return { txt: `Po terminie · ${diffDays(x.dl[0], TODAY)} d`, dot: 'red', open: true };
    const eu = analyzeEuState(x);
    if (eu.phase === 'withdrawn') return { txt: 'Wycofany', dot: '', open: false };
    if (eu.phase === 'oj') {
      if (x.sj?.length) {
        const s0 = sjByNum.get(x.sj[0]);
        if (s0?.du) return { txt: `Wdrożony · ${s0.du}`, dot: 'green', open: false };
        return { txt: `W Sejmie · Druk ${x.sj[0]}`, dot: 'blue', open: true };
      }
      if (x.dl?.length && x.dl[0] >= TODAY) return { txt: `Wdrożenie do ${fmt(x.dl[0])}`, dot: 'amber', open: true };
      return { txt: 'Opublikowany w Dz.Urz. UE', dot: 'green', open: false };
    }
    if (eu.phase === 'signed') return { txt: 'Podpisany · czeka na Dz.Urz. UE', dot: 'green', open: true };
    if (eu.tp === 'COD') {
      if (eu.phase === 'formal') return { txt: eu.inSecondReading ? 'II czytanie w PE / Radzie' : 'Przyjęcie formalne (PE i Rada)', dot: 'blue', open: true };
      if (eu.phase === 'agree') {
        if (eu.triCouncilAgr && eu.triEpAgr) return { txt: 'Porozumienie z trilogów (Rada i PE)', dot: 'blue', open: true };
        if (eu.triCouncilAgr) return { txt: 'Porozumienie z trilogów (COREPER)', dot: 'blue', open: true };
        if (eu.triEpAgr) return { txt: 'Porozumienie z trilogów (komisja PE)', dot: 'blue', open: true };
        return { txt: 'Porozumienie z trilogów', dot: 'blue', open: true };
      }
      if (eu.phase === 'trilogue') return { txt: 'Trilogi w toku', dot: 'blue', open: true };
      if (eu.phase === 'ready_trilogue') return { txt: 'Gotowy do trilogów', dot: 'blue', open: true };
      if (eu.phase === 'chamber_work') {
        if (eu.fullCouncilMandate && !eu.hasEpMandate) return { txt: 'W toku · Parlament Europejski', dot: 'blue', open: true };
        if (eu.hasEpMandate && !eu.fullCouncilMandate) return { txt: eu.partCouncilMandate ? 'W toku · Rada UE (mandat częściowy)' : 'W toku · Rada UE', dot: 'blue', open: true };
        if (eu.lastCouncil && eu.lastEP) return { txt: 'Prace w Radzie UE i PE', dot: 'blue', open: true };
        if (eu.lastCouncil) return { txt: 'W toku · Rada UE', dot: 'blue', open: true };
        if (eu.lastEP) return { txt: 'W toku · Parlament Europejski', dot: 'blue', open: true };
      }
      return { txt: 'W toku · wniosek KE', dot: 'blue', open: true };
    }
    const lastCode = x.ev?.length ? x.ev[x.ev.length - 1][1] : '';
    if (lastCode.includes('COREPER')) return { txt: 'W toku · COREPER', dot: 'blue', open: true };
    if (lastCode.includes('WP_')) return { txt: 'W toku · grupa robocza Rady', dot: 'blue', open: true };
    if (lastCode.includes('CONSIL')) return { txt: 'W toku · Rada UE', dot: 'blue', open: true };
    if (isEpEv(lastCode)) return { txt: 'W toku · Parlament Europejski', dot: 'blue', open: true };
    return { txt: 'W toku · Komisja / UE', dot: 'blue', open: true };
  }

  function wplipKind(x) {
    const n = String(x?.n || '').toUpperCase();
    const t = String(x?.t || '').toLowerCase();
    if (/^R/.test(n) || /projekt rozporządzenia/.test(t)) {
      return {
        kind: 'reg',
        badge: 'Rozporządzenie RM',
        badgeCls: 'pl-reg',
        short: 'Projekt rozporządzenia RM',
        stepsCount: 4,
        note: 'Art. 92 i 146 Konstytucji RP · wydaje Rada Ministrów (bez Sejmu, Senatu i Prezydenta)',
      };
    }
    if (/^I/.test(n) || /projekt uchwały rady ministrów|projekt programu|projekt strategii/.test(t)) {
      return {
        kind: 'other',
        badge: 'Uchwała / dok. RM',
        badgeCls: 'pl-other',
        short: 'Projekt uchwały / dokumentu RM',
        stepsCount: 3,
        note: 'Art. 93 Konstytucji RP · akt wewnętrzny Rady Ministrów (bez Sejmu, Senatu i Dz.U.)',
      };
    }
    return {
      kind: 'bill',
      badge: 'Projekt ustawy (RM)',
      badgeCls: 'pl-bill',
      short: 'Projekt ustawy rządowy',
      stepsCount: 7,
      note: 'Art. 118–122 Konstytucji RP · ścieżka ustawowa (Wykaz RM → RCL → RM → Sejm → Senat → Prezydent → Dz.U.)',
    };
  }

  function sejmStoppedReason(x, sn) {
    if (x?.du) return '';
    const txt = `${sn?.ls || ''} ${sn?.dec || ''}`;
    if (/wycofan/i.test(txt)) return 'Wycofany';
    if (/odrzucon|odrzuceni/i.test(txt) && !/Senat/i.test(txt)) return 'Odrzucony';
    return '';
  }

  function sejmStatus(x) {
    if (x.du) return { txt: x.du, dot: 'green', open: false };
    const sn = x.sn;
    const stopped = sejmStoppedReason(x, sn);
    if (stopped) return { txt: stopped, dot: '', open: false };
    const pk = polishActKind(x);
    if (!pk.isBill) return x.p ? { txt: 'Rozpatrzone / podjęta', dot: 'green', open: false } : { txt: 'W Sejmie', dot: 'blue', open: true };
    if (sn?.veto) return { txt: 'Weto / TK', dot: 'red', open: true };
    if (sn?.senBack && !sn?.senDone && !sn?.toPrez && !sn?.prez) return { txt: 'Poprawki Senatu w Sejmie', dot: 'amber', open: true };
    if (sn?.inSen || (sn?.sen && !sn?.senBack && !sn?.senDone)) return { txt: 'W Senacie', dot: 'blue', open: true };
    if (sn?.prez) return { txt: 'Podpisana przez Prezydenta', dot: 'green', open: false };
    if (sn?.toPrez || (sn?.senDone && !x.du)) return { txt: 'Czeka na podpis Prezydenta', dot: 'blue', open: true };
    if (x.p) return { txt: 'Uchwalona w Sejmie', dot: 'green', open: false };
    return { txt: 'W Sejmie', dot: 'blue', open: true };
  }

  function nextUpcomingDate(arr) {
    let best = '';
    for (const d of arr || []) {
      if (d && /^\d{4}-\d{2}-\d{2}/.test(d) && d.slice(0, 10) >= TODAY) {
        const iso = d.slice(0, 10);
        if (!best || iso < best) best = iso;
      }
    }
    return best;
  }

  const ALL = [];
  for (const x of D.eu) {
    const st = euStatus(x);
    const eu = analyzeEuState(x);
    const nat = actNature(x);
    const actNum = x.act ? actHuman(x.act) : '';
    const alias = EU_ALIASES[x.id] || '';
    const isLate = !!(x.cj?.length || (x.dl?.length && x.dl[0] < TODAY && x.nim === 0));
    const stageKey = isLate ? 'late'
      : (eu.phase === 'withdrawn' ? 'stopped'
      : (eu.phase === 'oj' ? 'published'
      : (['trilogue', 'agree', 'formal', 'signed'].includes(eu.phase) ? 'eu_trilogue'
      : (x.hys?.st === 'OPEN' ? 'consult' : 'eu_work'))));
    const dt = x.ld || x.d || '';
    const isEnacted = !!x.act;
    const isSignedOnly = !isEnacted && eu.phase === 'signed';
    const typeLabel = nat.kind === 'dir'
      ? (isEnacted ? 'Dyrektywa UE' : (isSignedOnly ? 'Dyrektywa (przyjęta)' : 'Projekt dyrektywy'))
      : (nat.kind === 'reg'
        ? (isEnacted ? 'Rozporządzenie UE' : (isSignedOnly ? 'Rozporządzenie (przyjęte)' : 'Projekt rozporządzenia'))
        : (isEnacted ? 'Decyzja UE' : (isSignedOnly ? 'Decyzja (przyjęta)' : 'Projekt decyzji UE')));
    ALL.push({
      uid: 'eu:' + x.id,
      kind: 'eu',
      href: '#/eu/' + encodeURIComponent(x.id),
      code: x.id,
      typeLabel,
      typeCls: (isEnacted || isSignedOnly) ? 'eu-law' : 'eu-prop',
      sub: [comHuman(x.com), x.act || ''].filter(Boolean).join(' · '),
      title: x.t,
      titleEn: x.te || x.hys?.te || '',
      date: dt,
      year: (dt || x.id || '').slice(0, 4),
      deadline: nextUpcomingDate([...(x.dl || []), ...(x.eif || []), x.hys?.st === 'OPEN' ? x.hys.ce : '']),
      stageKey,
      actTypeKey: nat.kind,
      dg: x.hys?.dg || '',
      stTxt: st.txt,
      stDot: st.dot,
      open: st.open,
      hasHys: !!x.hys,
      hasPl: !!(x.wp?.length || x.sj?.length),
      hasEuPlLink: !!(x.wp?.length || x.sj?.length),
      secCount: (x.sec || []).length,
      hayPl: norm(`${x.id} ${x.id.replace('/COD', '(COD)')} ${x.com} ${comHuman(x.com)} ${x.act} ${actNum} ${x.t} ${x.hys?.t || ''} ${x.hys?.dg || ''} ${(x.wp || []).join(' ')} ${(x.sj || []).map(n => 'druk ' + n).join(' ')}`),
      hayEn: norm(`${x.te || ''} ${x.hys?.te || ''} ${alias}`),
      raw: x,
    });
  }
  for (const s of (D.secondaryActs || [])) {
    const sid = s.id || s.c;
    const st = secActStatus(s);
    const isPub = isSecPublished(s);
    const isCouncilImpl = isCouncilImplAct(s);
    const stageKey = s.st === 'OBJECTED' ? 'stopped' : (isPub ? 'published' : 'sec_work');
    const pastEvDates = (s.ev || []).map(e => e[0]).filter(dt => dt && dt <= TODAY);
    const safeDate = (!isPub && s.d && s.d > TODAY) ? (pastEvDates[pastEvDates.length - 1] || '') : (s.d || '');
    const futurePlanDate = s.planD || (!isPub && s.d && s.d > TODAY ? s.d : '');
    ALL.push({
      uid: 'sec:' + sid,
      kind: 'sec',
      href: '#/akt/' + encodeURIComponent(sid),
      ext: false,
      code: s.cc || s.c,
      typeLabel: s.k === 'del' ? 'Akt delegowany' : (isCouncilImpl ? 'Akt wykonawczy Rady' : 'Akt wykonawczy'),
      typeCls: s.k === 'del' ? 'del' : 'impl',
      sub: [s.k === 'del' ? 'Art. 290 TFUE' : (isCouncilImpl ? 'Art. 291 ust. 2 TFUE · Rada UE' : 'Art. 291 TFUE'), s.proc ? 'akt bazowy: ' + s.proc : (s.bCode || s.base || '')].filter(Boolean).join(' · '),
      title: s.t,
      titleEn: s.te || '',
      date: safeDate,
      year: (safeDate || futurePlanDate || '').slice(0, 4),
      deadline: nextUpcomingDate([s.sEnd, futurePlanDate]),
      stageKey,
      actTypeKey: s.k === 'del' ? 'del' : 'impl',
      dg: s.dg || '',
      stTxt: st.txt,
      stDot: st.dot,
      open: st.open,
      hasHys: false,
      hasPl: false,
      hasEuPlLink: false,
      hayPl: norm(`${sid} ${s.c} ${s.cc || ''} ${actHuman(s.c)} ${s.base} ${s.bCode || ''} ${s.proc} ${s.dg || ''} ${s.t} delegowany wykonawczy rady regdel komitologia`),
      hayEn: norm(`${s.te || ''} ${s.bTitle || ''} ${s.sum || ''} delegated implementing council`),
      raw: s,
    });
  }
  for (const c of comitNormalized) {
    const st = secActStatus(c);
    ALL.push({
      uid: 'sec:' + c.id,
      kind: 'sec',
      href: '#/akt/' + encodeURIComponent(c.id),
      ext: false,
      code: c.c,
      typeLabel: 'Projekt wykonawczy',
      typeCls: 'comit',
      sub: ['Komitologia · art. 291 TFUE', c.cm ? 'komitet ' + c.cm : ''].filter(Boolean).join(' · '),
      title: c.t,
      titleEn: c.te || '',
      date: c.d || '',
      year: (c.d || '').slice(0, 4),
      deadline: '',
      stageKey: 'sec_work',
      actTypeKey: 'impl',
      dg: '',
      stTxt: st.txt,
      stDot: st.dot,
      open: st.open,
      hasHys: false,
      hasPl: false,
      hasEuPlLink: false,
      hayPl: norm(`${c.c} ${c.cm} ${c.proc} ${c.t} ${c.base} wykonawczy komitologia`),
      hayEn: norm(`${c.t} ${c.base} implementing comitology`),
      raw: c,
    });
  }
  for (const x of D.wplip) {
    const wk = wplipKind(x);
    const isOpen = !x.st;
    const isWithdrawn = x.st === 'Wycofany';
    const stageKey = isWithdrawn ? 'stopped' : (x.sj ? 'pl_sejm' : (x.st ? 'published' : 'pl_gov'));
    ALL.push({
      uid: 'wp:' + x.n,
      kind: 'wp',
      href: '#/wp/' + encodeURIComponent(x.n),
      code: x.n,
      typeLabel: wk.badge,
      typeCls: wk.badgeCls,
      sub: [x.org, x.typ === 'C' ? 'wdraża UE' : '', x.pl ? 'plan RM: ' + x.pl : ''].filter(Boolean).join(' · '),
      title: x.t,
      titleEn: '',
      date: x.d || '',
      year: (x.d || '').slice(0, 4),
      deadline: '',
      stageKey,
      actTypeKey: wk.kind === 'reg' ? 'pl_reg' : (wk.kind === 'other' ? 'pl_other' : 'pl_bill'),
      dg: '',
      stTxt: isWithdrawn ? 'Wycofany' : (x.sj ? `W Sejmie · Druk ${x.sj}` : (x.st ? 'Przyjęty przez RM' : 'Etap rządowy')),
      stDot: isWithdrawn ? '' : (x.sj ? 'blue' : (x.st ? 'green' : 'amber')),
      open: isOpen,
      hasHys: false,
      hasPl: true,
      hasEuPlLink: !!(x.eu?.length || x.typ === 'C'),
      hayPl: norm(`${x.n} ${x.org} ${x.t} ${x.g} ${(x.eu || []).join(' ')} ${x.sj || ''}`),
      hayEn: '',
      raw: x,
    });
  }
  for (const x of D.sejm) {
    const st = sejmStatus(x);
    const pk = polishActKind(x);
    const sn = x.sn;
    const stopped = sejmStoppedReason(x, sn);
    const isMP = !!(x.eli && x.eli.startsWith('MP/'));
    const stageKey = x.du ? 'published'
      : (stopped ? 'stopped'
      : (!pk.isBill ? (x.p ? 'published' : 'pl_sejm')
      : (sn?.veto ? 'stopped'
      : (((sn?.senBack && !sn?.senDone && !sn?.toPrez && !sn?.prez) || sn?.inSen || (sn?.sen && !sn?.senBack && !sn?.senDone)) ? 'pl_senat'
      : (sn?.prez ? 'published'
      : ((sn?.toPrez || sn?.senDone) ? 'pl_prez' : 'pl_sejm'))))));
    const dt = x.prom || x.cd || x.d || '';
    const isUchwala = (x.typ || '').toLowerCase().includes('uchwał');
    const typeLabel = x.du
      ? (isMP ? 'Uchwała (M.P.)' : 'Ustawa (Dz.U.)')
      : (pk.isBill ? 'Projekt ustawy' : (isUchwala ? 'Projekt uchwały' : 'Sprawa sejmowa'));
    const typeCls = x.du
      ? (isMP ? 'pl-other' : 'pl-law')
      : (pk.isBill ? 'pl-bill' : 'pl-other');
    ALL.push({
      uid: 'sejm:' + x.n,
      kind: 'sejm',
      href: '#/sejm/' + encodeURIComponent(x.n),
      code: 'Druk ' + x.n,
      typeLabel,
      typeCls,
      sub: [x.typ, x.ue ? 'wdraża UE' : '', x.du || ''].filter(Boolean).join(' · '),
      title: x.t,
      titleEn: '',
      date: dt,
      year: (dt || '').slice(0, 4),
      deadline: nextUpcomingDate([x.eif]),
      stageKey,
      actTypeKey: pk.isBill ? 'pl_bill' : 'pl_other',
      dg: '',
      stTxt: st.txt,
      stDot: st.dot,
      open: st.open,
      hasHys: false,
      hasPl: true,
      hasEuPlLink: !!(x.ue || x.eu?.length),
      hayPl: norm(`druk ${x.n} ${x.t} ${x.to || ''} ${x.du} ${x.eli} ${x.wp || ''} ${(x.eu || []).join(' ')} ${x.ue ? 'ue unia europejska' : ''}`),
      hayEn: '',
      raw: x,
    });
  }
  ALL.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  /* ---------- Persistent Watchlist ---------- */
  const STORE_KEY = 'nl_watch_v5';
  let watchlist = [];
  try { const r = JSON.parse(localStorage.getItem(STORE_KEY) || '[]'); if (Array.isArray(r)) watchlist = r; } catch {}
  function saveWatch() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(watchlist)); } catch {}
    const c = $('#watch-count'); if (c) c.textContent = watchlist.length;
  }
  function isWatched(uid) { return watchlist.includes(uid); }
  function toggleWatch(uid) {
    watchlist = isWatched(uid) ? watchlist.filter(k => k !== uid) : [uid, ...watchlist];
    saveWatch();
    renderDrawer();
    $$(`[data-w="${CSS.escape(uid)}"]`).forEach(b => {
      const on = isWatched(uid);
      b.classList.toggle('dark', on);
      b.textContent = on ? 'Obserwowane ✓' : '+ Obserwuj';
    });
  }

  /* ---------- .ICS Calendar Export ---------- */
  function icsEsc(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  function downloadICS(events, filename) {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LegisPulse//PL', 'CALSCALE:GREGORIAN'];
    events.forEach((ev, i) => {
      const dt = (ev.d || '').replace(/-/g, '');
      if (!/^\d{8}$/.test(dt)) return;
      const next = new Date(new Date(ev.d).getTime() + 86400000).toISOString().slice(0, 10).replace(/-/g, '');
      lines.push('BEGIN:VEVENT', `UID:lp-${dt}-${i}@legispulse`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${dt}`, `DTEND;VALUE=DATE:${next}`, `SUMMARY:${icsEsc(ev.t)}`, ...(ev.u ? [`URL:${ev.u}`] : []), 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename || 'legispulse-terminy.ics';
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }

  /* ---------- Bilingual Search Engine (PL + EN across ALL records) ---------- */
  const searchState = { q: '', scope: 'all', stage: '', actType: '', year: '', sort: 'newest', org: '', dg: '', limit: 25 };

  function isHotSejm(s) {
    if (!s || s.du) return false;
    const sn = s.sn;
    if (!sn) return false;
    return !!(
      (sn.senBack && !sn.senDone && !sn.toPrez && !sn.prez) ||
      sn.inSen ||
      (sn.sen && !sn.senBack && !sn.senDone) ||
      (!sn.prez && (sn.toPrez || sn.senDone))
    );
  }

  function runSearch(opts = {}) {
    const q = opts.q || '';
    const scope = opts.scope || 'all';
    const stage = opts.stage || '';
    const actType = opts.actType || '';
    const year = opts.year || '';
    const sort = opts.sort || 'newest';
    const org = opts.org || '';
    const dg = opts.dg || '';
    const nq = norm(q);
    const tokens = nq ? nq.split(/\s+/).filter(Boolean) : [];
    const out = [];
    for (let i = 0; i < ALL.length; i++) {
      const it = ALL[i];
      if (scope !== 'all' && it.kind !== scope) continue;
      if (stage === 'open' && !it.open) continue;
      else if (stage === 'hot' && !(it.kind === 'sejm' && isHotSejm(it.raw))) continue;
      else if (stage && stage !== 'open' && stage !== 'hot' && it.stageKey !== stage) continue;
      if (actType === 'eu_pl' && !it.hasEuPlLink) continue;
      else if (actType && actType !== 'eu_pl' && it.actTypeKey !== actType) continue;
      if (year === '2021-2023') {
        if (!it.year || it.year > '2023') continue;
      } else if (year && it.year !== year) continue;
      if (org && !(it.kind === 'wp' && (it.raw.org || '') === org)) continue;
      if (dg && it.dg !== dg) continue;

      if (!tokens.length) {
        out.push({ it, score: 0, matchedEn: false });
        continue;
      }
      const combined = it.hayPl + (it.hayEn ? ' ' + it.hayEn : '');
      let ok = true;
      for (let j = 0; j < tokens.length; j++) {
        if (!combined.includes(tokens[j])) { ok = false; break; }
      }
      if (!ok) continue;
      const inPl = tokens.every(tk => it.hayPl.includes(tk));
      const inEn = it.hayEn && tokens.every(tk => it.hayEn.includes(tk));
      let score = it.kind === 'sec' ? 0.5 : 1;
      const nCode = norm(it.code);
      const nTitle = norm(it.title);
      const nTitleEn = norm(it.titleEn);
      if (nCode === nq || norm(it.raw.com || '') === nq || norm(it.raw.act || '') === nq || norm(it.raw.n || '') === nq) score += 130;
      else if (nTitle.includes(nq) || (nTitleEn && nTitleEn.includes(nq))) score += 50;
      else if (tokens.every(tk => nTitle.includes(tk)) || (nTitleEn && tokens.every(tk => nTitleEn.includes(tk)))) score += 26;
      if (it.hasHys) score += 3;
      out.push({ it, score, matchedEn: !inPl && !!inEn });
    }

    if (sort === 'oldest') {
      out.sort((a, b) => (a.it.date || '9999').localeCompare(b.it.date || '9999'));
    } else if (sort === 'deadline') {
      out.sort((a, b) => {
        const da = a.it.deadline || '9999-99-99';
        const db = b.it.deadline || '9999-99-99';
        if (da !== db) return da.localeCompare(db);
        return (b.it.date || '').localeCompare(a.it.date || '');
      });
    } else if (sort === 'relevance' || (tokens.length && sort === 'auto')) {
      out.sort((a, b) => b.score - a.score || (b.it.date || '').localeCompare(a.it.date || ''));
    } else {
      // 'newest'
      out.sort((a, b) => (b.it.date || '').localeCompare(a.it.date || ''));
    }
    return out;
  }

  /* ---------- Smart Compact Expandable Title Renderer (Point 1 — prevents 500-char H1 walls) ---------- */
  let titleSeq = 0;
  function compactHeadline(raw) {
    let s = String(raw || '').trim()
      .replace(/\s*\(Tekst mający znaczenie dla EOG\)\s*$/i, '')
      .replace(/\s*\(Tekst o znaczeniu dla EOG\)\s*$/i, '')
      .replace(/\s*\(Text with EEA relevance\)\s*$/i, '')
      .trim();
    if (s.length <= 188) return { short: s, collapsed: false };
    const cut = s.slice(0, 165);
    const clauseIdx = Math.max(cut.lastIndexOf(', '), cut.lastIndexOf('; '), cut.lastIndexOf(' oraz '), cut.lastIndexOf(' w odniesieniu '));
    const wordIdx = cut.lastIndexOf(' ');
    const idx = clauseIdx > 105 ? clauseIdx : (wordIdx > 90 ? wordIdx : 165);
    return { short: s.slice(0, idx).replace(/[,;:\-–]+$/, '').trim(), collapsed: true };
  }

  function renderDocTitle(fullTitle, altPrefix, altText) {
    const cleanFull = String(fullTitle || '').trim();
    const { short, collapsed } = compactHeadline(cleanFull);
    const id = 'ft-' + (++titleSeq);
    const copyId = 'cp-' + titleSeq;
    window.__fullTitles = window.__fullTitles || {};
    window.__fullTitles[id] = cleanFull;
    return `
      <h1 class="doc-title ${collapsed ? 'long' : ''}">${esc(collapsed ? short : cleanFull)}</h1>
      ${collapsed ? `<div class="title-meta-row">
        <button type="button" class="title-toggle-btn" onclick="const b=document.getElementById('${id}');const o=b.classList.toggle('hide');this.textContent=o?'Pokaż pełny tytuł urzędowy (${cleanFull.length} zn.) ↓':'Ukryj pełny tytuł urzędowy ↑'">Pokaż pełny tytuł urzędowy (${cleanFull.length} zn.) ↓</button>
        <button type="button" class="title-copy-btn" id="${copyId}" onclick="window.__copyFullTitle('${id}','${copyId}')">Kopiuj pełną nazwę</button>
      </div>
      <div id="${id}" class="full-title-box hide">${esc(cleanFull)}</div>` : ''}
      ${altText ? `<p class="alt-title-line">${esc(altPrefix)}: ${esc(altText)}</p>` : ''}
    `;
  }

  window.__copyFullTitle = (id, btnId) => {
    const txt = window.__fullTitles?.[id] || '';
    const btn = document.getElementById(btnId);
    if (navigator.clipboard && txt) {
      navigator.clipboard.writeText(txt).then(() => {
        if (btn) { btn.textContent = 'Skopiowano ✓'; setTimeout(() => { btn.textContent = 'Kopiuj pełną nazwę'; }, 1600); }
      }).catch(() => {});
    }
  };

  /* ---------- Interactive Stepper Renderer (Direct links + smart ping-pong states) ---------- */
  function renderStepTrack(steps) {
    return `<div class="pipeline ${steps.length >= 7 ? 'cols-wide' : ''}" style="--cols:${steps.length}">${steps.map(s => {
      const node = s.s === 'done' ? '✓'
        : (s.s === 'sen-back' ? '↩'
        : (s.s === 'amend' ? '!'
        : (s.s === 'late' ? '!'
        : (s.s === 'na' ? '–' : s.idx))));
      const dtText = /^\d{4}-\d{2}-\d{2}$/.test(s.d || '') ? fmt(s.d) : (s.d || '');
      const linkHtml = s.url
        ? `<a class="plink" href="${esc(s.url)}" ${s.ext ? 'target="_blank" rel="noopener"' : ''}>${esc(s.linkLabel || 'Zobacz')} ${s.ext ? ICO_EXT : '→'}</a>`
        : '';
      return `<div class="pstep ${s.s} ${s.url ? 'clickable' : ''}">
        <div class="pnode">${node}</div>
        <div class="pnm">${esc(s.n)}</div>
        ${s.meta ? `<div class="pmeta">${esc(s.meta)}</div>` : ''}
        ${dtText ? `<div class="pdt">${esc(dtText)}</div>` : ''}
        ${linkHtml}
      </div>`;
    }).join('')}</div>`;
  }

  /* Compact right-sidebar vote card renderer */
  function renderVoteCardHTML({ title, date, yes, no, abstain, notPart, pdfUrl, extUrl, extLabel, detailsHtml }) {
    const voted = (yes || 0) + (no || 0) + (abstain || 0);
    const total = voted + (notPart || 0) || 1;
    const pctYes = voted ? Math.round((yes / voted) * 100) : 0;
    const passed = (yes || 0) >= (no || 0);
    return `<div class="side-card">
      <div class="row-between mb-1">
        <h3 style="margin:0">${esc(title)}</h3>
        ${pdfUrl ? `<a class="ext-link mono xs" href="${esc(pdfUrl)}" target="_blank" rel="noopener">PDF ${ICO_EXT}</a>`
          : (extUrl ? `<a class="ext-link mono xs" href="${esc(extUrl)}" target="_blank" rel="noopener">${esc(extLabel || 'Źródło')} ${ICO_EXT}</a>` : '')}
      </div>
      <div class="vote-kpi">
        <span class="vote-pct ${passed ? '' : 'no'}">${pctYes}% za</span>
        <span class="mono xs muted">${fmt(date)}</span>
      </div>
      <div class="vbar">
        <span class="v-for" style="width:${((yes || 0) / total * 100).toFixed(1)}%"></span>
        <span class="v-ag" style="width:${((no || 0) / total * 100).toFixed(1)}%"></span>
        <span class="v-ab" style="width:${((abstain || 0) / total * 100).toFixed(1)}%"></span>
        <span class="v-no" style="width:${((notPart || 0) / total * 100).toFixed(1)}%"></span>
      </div>
      <div class="vote-pills">
        <span>Za: <b style="color:var(--green)">${yes ?? 0}</b></span>
        <span>Przeciw: <b style="color:var(--red)">${no ?? 0}</b></span>
        <span>Wstrzymali się: <b>${abstain ?? 0}</b></span>
        ${notPart != null ? `<span>Nie głosowali: ${notPart}</span>` : ''}
      </div>
      ${detailsHtml || ''}
    </div>`;
  }

  /* ---------- VIEW 1: SERENE, DRAMATIC START PAGE (#/ — Lovable / Revolut aesthetic in Nordic Sage) ---------- */
  function vLanding() {
    const overdueNT = D.overdue.filter(o => !TECH_DIR.test(o.t));
    const avgOverdueDays = overdueNT.length
      ? Math.round(overdueNT.reduce((a, o) => a + Math.max(0, diffDays(o.dl, TODAY)), 0) / overdueNT.length)
      : 0;

    // Top 5 active ministries in Wykaz RM (open drafts)
    const minCounts = {};
    for (const w of D.wplip) {
      if (!w.org || /Zrealizowany|Wycofany/i.test(w.st || '')) continue;
      minCounts[w.org] = (minCounts[w.org] || 0) + 1;
    }
    const topMin = Object.entries(minCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const maxMin = topMin[0]?.[1] || 1;

    // Top 5 active European Commission Directorates-General (Have Your Say initiatives) + secondary acts split
    const dgCounts = {};
    let totalHysFb = 0;
    for (const x of D.eu) {
      if (x.hys?.dg) dgCounts[x.hys.dg] = (dgCounts[x.hys.dg] || 0) + 1;
      if (x.hys?.fb) totalHysFb += x.hys.fb;
    }
    const topDg = Object.entries(dgCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const maxDg = topDg[0]?.[1] || 1;
    const cntDel = (D.secondaryActs || []).filter(s => s.k === 'del').length;
    const cntImpl = (D.secondaryActs || []).filter(s => s.k !== 'del').length;
    const cntComit = comitNormalized.length;
    const secSum = cntDel + cntImpl + cntComit || 1;

    const openTop = D.openConsultations.slice(0, 3);
    const recentEu = ALL.filter(a => a.kind === 'eu').slice(0, 2);
    const recentSejm = ALL.filter(a => a.kind === 'sejm' && a.raw.typ === 'projekt ustawy').slice(0, 1);
    const recentFeed = [...recentEu, ...recentSejm].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const totalAll = ALL.length;

    setTimeout(() => {
      const inp = $('#lp-q');
      const clr = $('#lp-clr');
      const dd = $('#lp-dd');
      if (!inp || !dd) return;

      function updateDD() {
        const val = inp.value.trim();
        clr.classList.toggle('hide', !val);
        if (!val) { dd.classList.add('hide'); dd.innerHTML = ''; return; }
        const hits = runSearch({ q: val, scope: 'all', sort: 'relevance' });
        const top = hits.slice(0, 6);
        if (!top.length) {
          dd.innerHTML = `<div style="padding:14px 16px" class="small muted">Brak trafień dla „${esc(val)}”. Wciśnij Enter, żeby przejść do pełnej wyszukiwarki.</div>`;
        } else {
          dd.innerHTML = top.map(({ it, matchedEn }) => `<a class="live-dd-item" href="${it.href}">
            <div style="min-width:0">
              <div class="rrow-meta" style="margin-bottom:2px">
                <span class="rrow-src ${it.kind === 'eu' || it.kind === 'sec' ? 'eu' : 'pl'}">${it.kind === 'eu' ? 'UE' : (it.kind === 'sec' ? (it.raw.k === 'del' ? 'Akt delegowany UE' : 'Akt wykonawczy UE') : (it.kind === 'wp' ? 'Wykaz RM' : 'Sejm RP'))}</span>
                <span>·</span><span>${esc(it.code)}</span>
              </div>
              <div class="small" style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(it.title)}</div>
              ${matchedEn && it.titleEn ? `<div class="rrow-en">EN: ${esc(it.titleEn)}</div>` : ''}
            </div>
            <span class="status-txt xs" style="flex-shrink:0"><span class="sdot ${it.stDot}"></span>${esc(it.stTxt)}</span>
          </a>`).join('') +
            `<a class="live-dd-foot" href="#/projekty?q=${encodeURIComponent(val)}"><span>Wszystkie wyniki (${hits.length.toLocaleString('pl-PL')}) dla „${esc(val)}”</span><span>→</span></a>`;
        }
        dd.classList.remove('hide');
      }

      inp.addEventListener('input', updateDD);
      inp.addEventListener('keydown', e => {
        if (e.key === 'Enter' && inp.value.trim()) {
          location.hash = '#/projekty?q=' + encodeURIComponent(inp.value.trim());
        } else if (e.key === 'Escape') {
          dd.classList.add('hide');
        }
      });
      clr.addEventListener('click', () => { inp.value = ''; updateDD(); inp.focus(); });
      document.addEventListener('click', e => {
        if (!e.target.closest('.lp-search-wrap')) dd.classList.add('hide');
      });
    }, 0);

    return `<div class="view">
      <section class="lp-hero">
        <div class="wrap">
          <div class="lp-hero-inner">
            <h1 class="lp-title">Prawo UE i Polski.<br>W jednym miejscu.</h1>
            <p class="subtitle">Od konsultacji i aktów Komisji Europejskiej po polski Dziennik Ustaw.</p>

            <div class="lp-search-wrap">
              <div class="search-box">
                <span class="muted">${ICO_SEARCH}</span>
                <input id="lp-q" type="text" placeholder="Szukaj (PL / EN): temat, nr procedury UE, UC lub druk Sejmu…" autocomplete="off">
                <button type="button" id="lp-clr" class="search-clear hide" aria-label="Wyczyść">×</button>
                <a class="btn dark" href="#/projekty" onclick="const v=document.getElementById('lp-q').value.trim();if(v){this.href='#/projekty?q='+encodeURIComponent(v)}">Szukaj</a>
              </div>
              <div id="lp-dd" class="live-dd hide"></div>
            </div>
          </div>
        </div>
      </section>

      <section class="band paper">
        <div class="wrap">
          <h2 class="sec-title">Dziś w pracach</h2>
          <div class="two-col">
            <div>
              <div class="feed-col-head">
                <h3>Zamykają się konsultacje KE</h3>
                <a class="xs ext-link" href="#/konsultacje">Wszystkie ${D.openConsultations.length} →</a>
              </div>
              ${openTop.map(o => {
                const left = diffDays(TODAY, o.end);
                return `<a class="feed-row" href="${esc(o.u)}" target="_blank" rel="noopener">
                  <div>
                    <div class="feed-row-t">${esc(trunc(o.t, 92))} ${ICO_EXT}</div>
                    <div class="feed-row-m">${esc(o.dg || 'KE')} · do ${fmt(o.end)}${o.fb ? ' · ' + o.fb.toLocaleString('pl-PL') + ' opinii' : ''}</div>
                  </div>
                  <span class="feed-tag ${left <= 14 ? 'urgent' : 'ok'}">${left === 1 ? '1 dzień' : left + ' dni'}</span>
                </a>`;
              }).join('')}
            </div>

            <div>
              <div class="feed-col-head">
                <h3>Ostatnie ruchy</h3>
                <a class="xs ext-link" href="#/projekty">Wszystkie ${totalAll.toLocaleString('pl-PL')} →</a>
              </div>
              ${recentFeed.map(it => `<a class="feed-row" href="${it.href}">
                <div>
                  <div class="feed-row-t">${esc(trunc(it.title, 92))}</div>
                  <div class="feed-row-m">${it.kind === 'eu' ? 'UE' : 'Sejm RP'} · ${esc(it.code)} · ${fmt(it.date)}</div>
                </div>
                <span class="feed-tag">${esc(trunc(it.stTxt, 22))}</span>
              </a>`).join('')}
            </div>
          </div>
        </div>
      </section>

      <section class="band">
        <div class="wrap">
          <div class="stat-split">
            <div>
              <div class="eyebrow mb-1">Ryzyko nagłych zmian prawa w Polsce</div>
              <div class="big-stat">${avgOverdueDays || '402'}<span>dni</span></div>
              <p class="small muted mt-2" style="max-width:46ch;line-height:1.6">Tyle wynosi średnie opóźnienie Polski przy <b>${overdueNT.length} zaległych dyrektywach UE</b> (${D.infringements.length} skarg KE w TSUE). Zaległe akty są później często uchwalane w Sejmie RP w trybie przyspieszonym (mediana: <b>${D.stats.sejmUeDur?.median || '44'} dni</b> wobec około ${D.stats.epCodDur ? Math.round(D.stats.epCodDur.median / 30) : '17'} miesięcy w UE).</p>
              <div class="mt-2" style="display:flex;gap:8px;flex-wrap:wrap">
                <a class="btn sm" href="#/opoznienia">Zaległe dyrektywy (${overdueNT.length}) →</a>
                <a class="btn sm" href="#/opoznienia?tab=tsue">Skargi w TSUE (${D.infringements.length}) →</a>
              </div>
            </div>
            <div>
              <div class="eyebrow mb-1">Statystyki Komisji Europejskiej</div>
              <div class="big-stat" style="color:var(--eu)">${(totalHysFb / 1e6).toFixed(2).replace('.', ',')}<span>mln opinii</span></div>
              <p class="small muted mt-2" style="margin-bottom:4px;line-height:1.55">Zebranych w konsultacjach Komisji Europejskiej (Have Your Say) dla <b>${D.eu.filter(x => x.hys).length} wniosków UE</b>. Oprócz głównych ustaw KE wydaje akty wykonawcze i delegowane bezpośrednio wiążące firmy:</p>
              <div class="ke-split-bar" aria-label="Podział aktów delegowanych i wykonawczych KE">
                <span style="width:${((cntImpl / secSum) * 100).toFixed(1)}%;background:var(--brand)" title="Akty wykonawcze (art. 291 TFUE): ${cntImpl}"></span>
                <span style="width:${((cntDel / secSum) * 100).toFixed(1)}%;background:var(--eu)" title="Akty delegowane (art. 290 TFUE): ${cntDel}"></span>
                <span style="width:${((cntComit / secSum) * 100).toFixed(1)}%;background:#C27803" title="Projekty w Komitologii: ${cntComit}"></span>
              </div>
              <div class="ke-split-leg">
                <span><i style="background:var(--brand)"></i><b>${cntImpl}</b> wykonawczych</span>
                <span><i style="background:var(--eu)"></i><b>${cntDel}</b> delegowanych</span>
                <span><i style="background:#C27803"></i><b>${cntComit}</b> w Komitologii</span>
              </div>
              <div class="mt-2" style="display:flex;gap:8px;flex-wrap:wrap">
                <a class="btn sm" href="#/projekty?scope=sec">Akty del. i wyk. (${cntDel + cntImpl + cntComit}) →</a>
                <a class="btn sm" href="#/konsultacje">Otwarte konsultacje (${D.openConsultations.length}) →</a>
              </div>
            </div>
          </div>

          <div class="stats-pair">
            <div>
              <div class="feed-col-head" style="margin-bottom:4px">
                <h3>Najaktywniejsze dyrekcje Komisji Europejskiej</h3>
                <a class="xs ext-link" href="#/projekty?scope=eu">Sprawy UE →</a>
              </div>
              <p class="xs muted" style="margin:0 0 8px">Kliknij dyrekcję generalną KE, aby odfiltrować projekty z tego obszaru.</p>
              <div class="min-bars">
                ${topDg.map(([dg, cnt]) => `<a class="min-row" href="#/projekty?scope=eu&dg=${encodeURIComponent(dg)}">
                  <span class="min-name">${esc(dgName(dg))}</span>
                  <span class="min-track"><span class="min-fill eu" style="width:${Math.round((cnt / maxDg) * 100)}%"></span></span>
                  <span class="min-cnt">${cnt}</span>
                </a>`).join('')}
              </div>
            </div>
            <div>
              <div class="feed-col-head" style="margin-bottom:4px">
                <h3>Gdzie powstaje najwięcej przepisów w Polsce</h3>
                <a class="xs ext-link" href="#/projekty?scope=wp">Wykaz RM →</a>
              </div>
              <p class="xs muted" style="margin:0 0 8px">Kliknij resort, aby odfiltrować otwarte projekty rządowe wpływające na daną branżę.</p>
              <div class="min-bars">
                ${topMin.map(([org, cnt]) => `<a class="min-row" href="#/projekty?scope=wp&org=${encodeURIComponent(org)}&stage=open">
                  <span class="min-name">${esc(org)}</span>
                  <span class="min-track"><span class="min-fill" style="width:${Math.round((cnt / maxMin) * 100)}%"></span></span>
                  <span class="min-cnt">${cnt}</span>
                </a>`).join('')}
              </div>
            </div>
          </div>

          <div class="quiet-cta">
            <span class="small muted">Śledzisz konkretne ustawy zawodowo? Dodaj je do własnej listy obserwowanych (alerty e-mail dla firm od 499 zł netto/mies.).</span>
            <button type="button" class="btn sm" onclick="window.__openDrawer()">Otwórz obserwowane</button>
          </div>
        </div>
      </section>
    </div>`;
  }

  /* ---------- VIEW 2: FULL BILINGUAL SEARCH (#/projekty) — UNIFIED DROPDOWN FILTERS ---------- */
  function vSearch(qStr) {
    const params = new URLSearchParams(qStr || '');
    if (params.has('q')) searchState.q = params.get('q') || '';
    if (params.has('scope')) searchState.scope = params.get('scope') || 'all';
    if (params.has('stage')) searchState.stage = params.get('stage') || '';
    else if (params.get('open') === '1') searchState.stage = 'open';
    else if (qStr) searchState.stage = '';
    if (params.has('type')) searchState.actType = params.get('type') || '';
    if (params.has('year')) searchState.year = params.get('year') || '';
    if (params.has('sort')) searchState.sort = params.get('sort') || 'newest';
    else if (params.get('q')) searchState.sort = 'relevance';
    searchState.org = params.get('org') || '';
    searchState.dg = params.get('dg') || '';

    const secTotal = (D.secondaryActs || []).length + comitNormalized.length;
    const totalAll = ALL.length;
    const SORT_LABELS = { newest: 'od najnowszych', oldest: 'od najstarszych', deadline: 'najbliższy termin', relevance: 'trafność' };

    setTimeout(() => {
      const inp = $('#q-input');
      const clearBtn = $('#q-clear');
      const listEl = $('#q-list');
      const barEl = $('#q-bar');
      const moreWrap = $('#q-more');
      const activeWrap = $('#q-active-chips');
      const selScope = $('#f-scope');
      const selStage = $('#f-stage');
      const selType = $('#f-type');
      const selYear = $('#f-year');
      const selSort = $('#f-sort');

      function syncSelectStyles() {
        selScope?.classList.toggle('active', searchState.scope !== 'all');
        selStage?.classList.toggle('active', !!searchState.stage);
        selType?.classList.toggle('active', !!searchState.actType);
        selYear?.classList.toggle('active', !!searchState.year);
        selSort?.classList.toggle('active', searchState.sort !== 'newest');
      }

      function renderResults() {
        syncSelectStyles();
        const res = runSearch(searchState);
        clearBtn.classList.toggle('hide', !searchState.q);

        const hasAnyFilter = !!(searchState.q || searchState.scope !== 'all' || searchState.stage || searchState.actType || searchState.year || searchState.org || searchState.dg || searchState.sort !== 'newest');
        if (activeWrap) {
          const chips = [];
          if (searchState.org) chips.push(`<button type="button" class="pill on" id="clr-org">Resort: ${esc(searchState.org)} ×</button>`);
          if (searchState.dg) chips.push(`<button type="button" class="pill on" id="clr-dg">Dyrekcja KE: ${esc(dgName(searchState.dg))} ×</button>`);
          if (searchState.stage === 'hot') chips.push(`<button type="button" class="pill on" id="clr-hot">Ostatnia prosta (Senat / Prezydent) ×</button>`);
          if (hasAnyFilter) chips.push(`<button type="button" class="btn sm" id="clr-all-f">Wyczyść filtry</button>`);
          activeWrap.innerHTML = chips.join('');
          $('#clr-org')?.addEventListener('click', () => { searchState.org = ''; renderResults(); });
          $('#clr-dg')?.addEventListener('click', () => { searchState.dg = ''; renderResults(); });
          $('#clr-hot')?.addEventListener('click', () => { searchState.stage = ''; if (selStage) selStage.value = ''; renderResults(); });
          $('#clr-all-f')?.addEventListener('click', () => {
            Object.assign(searchState, { q: '', scope: 'all', stage: '', actType: '', year: '', sort: 'newest', org: '', dg: '', limit: 25 });
            if (inp) inp.value = '';
            if (selScope) selScope.value = 'all';
            if (selStage) selStage.value = '';
            if (selType) selType.value = '';
            if (selYear) selYear.value = '';
            if (selSort) selSort.value = 'newest';
            renderResults();
          });
        }

        const shown = res.slice(0, searchState.limit);
        const sortTxt = SORT_LABELS[searchState.sort] || 'od najnowszych';
        barEl.innerHTML = searchState.q
          ? `<span>Znaleziono <b style="color:var(--ink)">${res.length.toLocaleString('pl-PL')}</b> wyników dla „${esc(searchState.q)}”</span><span>Wyszukiwanie PL + EN · sortowanie: ${sortTxt}</span>`
          : `<span>Sprawy w bieżącym filtrze · <b style="color:var(--ink)">${res.length.toLocaleString('pl-PL')}</b></span><span>Sortowanie: ${sortTxt} · dane z ${fmt(TODAY)}</span>`;

        const headEl = $('#q-head');
        if (!shown.length) {
          if (headEl) headEl.classList.add('hide');
          listEl.innerHTML = `<div class="box subtle mt-2"><p class="small" style="margin:0">Brak wyników w bieżącym zestawie filtrów. Możesz wyczyścić filtry albo wpisać polską lub angielską nazwę (np. <code>CBAM</code>, <code>industrial emissions</code>, <code>batteries</code>), numer procedury, CELEX, <code>UC</code>/<code>UD</code> lub druk Sejmu.</p></div>`;
          moreWrap.innerHTML = '';
          return;
        }
        if (headEl) headEl.classList.remove('hide');
        listEl.innerHTML = shown.map(({ it, matchedEn }) => `<a class="rrow" href="${it.href}" ${it.ext ? 'target="_blank" rel="noopener"' : ''}>
          <div class="rtype-col">
            <span class="rtype-badge ${esc(it.typeCls || '')}">${esc(it.typeLabel || 'Sprawa')}</span>
            <span class="rtype-code">${esc(it.code)}</span>
          </div>
          <div style="min-width:0">
            <div class="rrow-title">${esc(it.title)}</div>
            ${(matchedEn || searchState.scope === 'sec') && it.titleEn ? `<div class="rrow-en">EN: ${esc(it.titleEn)}</div>` : ''}
            <div class="rrow-meta">
              <span class="rrow-src ${it.kind === 'eu' || it.kind === 'sec' ? 'eu' : 'pl'}">${it.kind === 'eu' ? 'Unia Europejska' : (it.kind === 'sec' ? 'KE · akt wtórny' : (it.kind === 'wp' ? 'Rząd · Wykaz RM' : 'Sejm RP'))}</span>
              ${it.sub ? `<span>·</span><span>${esc(it.sub)}</span>` : ''}
              ${it.date ? `<span>·</span><span>${fmt(it.date)}</span>` : ''}
              ${searchState.sort === 'deadline' && it.deadline ? `<span class="rrow-chip">Termin: ${fmt(it.deadline)}</span>` : ''}
              ${it.kind === 'eu' && it.secCount ? `<span class="rrow-chip pl">${plPlural(it.secCount, 'akt wyk./del.', 'akty wyk./del.', 'aktów wyk./del.')}</span>` : ''}
              ${it.kind === 'eu' && it.hasPl ? '<span class="rrow-chip pl">Wdrożenie w Polsce</span>' : ''}
            </div>
          </div>
          <div class="rrow-right">
            <span class="status-txt"><span class="sdot ${it.stDot}"></span>${esc(it.stTxt)}</span>
            <span class="muted">${it.ext ? ICO_EXT : '→'}</span>
          </div>
        </a>`).join('');

        moreWrap.innerHTML = res.length > searchState.limit
          ? `<button type="button" class="btn" id="btn-more">Pokaż więcej (${Math.min(res.length, searchState.limit + 30)} z ${res.length.toLocaleString('pl-PL')})</button>`
          : '';
        $('#btn-more')?.addEventListener('click', () => { searchState.limit += 30; renderResults(); });
      }

      inp.addEventListener('input', () => {
        const hadQ = !!searchState.q.trim();
        searchState.q = inp.value;
        if (searchState.q.trim() && !hadQ && searchState.sort === 'newest') {
          searchState.sort = 'relevance';
          if (selSort) selSort.value = 'relevance';
        } else if (!searchState.q.trim() && searchState.sort === 'relevance') {
          searchState.sort = 'newest';
          if (selSort) selSort.value = 'newest';
        }
        searchState.limit = 25;
        renderResults();
      });
      clearBtn.addEventListener('click', () => {
        inp.value = '';
        searchState.q = '';
        if (searchState.sort === 'relevance') { searchState.sort = 'newest'; if (selSort) selSort.value = 'newest'; }
        searchState.limit = 25;
        inp.focus();
        renderResults();
      });
      selScope.addEventListener('change', () => {
        searchState.scope = selScope.value;
        if (searchState.scope !== 'wp') searchState.org = '';
        if (searchState.scope !== 'eu' && searchState.scope !== 'all') searchState.dg = '';
        searchState.limit = 25;
        renderResults();
      });
      selStage.addEventListener('change', () => { searchState.stage = selStage.value; searchState.limit = 25; renderResults(); });
      selType.addEventListener('change', () => { searchState.actType = selType.value; searchState.limit = 25; renderResults(); });
      selYear.addEventListener('change', () => { searchState.year = selYear.value; searchState.limit = 25; renderResults(); });
      selSort.addEventListener('change', () => { searchState.sort = selSort.value; searchState.limit = 25; renderResults(); });
      renderResults();
    }, 0);

    return `<div class="view"><div class="wrap">
      <section class="search-hero">
        <h1 class="hero-title">Wyszukiwarka spraw</h1>
        <p class="subtitle small">Wpisz nazwę po polsku lub po angielsku, akronim (CBAM, AI Act, IED), numer procedury UE, UC/UD albo druk Sejmu.</p>

        <div class="search-box mt-2">
          <span class="muted">${ICO_SEARCH}</span>
          <input id="q-input" type="text" value="${esc(searchState.q)}" placeholder="Szukaj PL lub EN: nazwa, temat, 2025/0395, CELEX, UC/UD lub druk Sejmu…" autocomplete="off">
          <button type="button" id="q-clear" class="search-clear hide" aria-label="Wyczyść">×</button>
        </div>

        <div class="filter-toolbar" aria-label="Filtry wyszukiwania">
          <label class="fctrl">
            <span class="fctrl-lbl">Rejestr</span>
            <select id="f-scope" class="fselect">
              <option value="all" ${searchState.scope === 'all' ? 'selected' : ''}>Wszystko (${totalAll.toLocaleString('pl-PL')})</option>
              <option value="eu" ${searchState.scope === 'eu' ? 'selected' : ''}>Unia Europejska (${D.eu.length.toLocaleString('pl-PL')})</option>
              <option value="sec" ${searchState.scope === 'sec' ? 'selected' : ''}>Akty del. / wyk. UE (${secTotal.toLocaleString('pl-PL')})</option>
              <option value="wp" ${searchState.scope === 'wp' ? 'selected' : ''}>Wykaz RM (${D.wplip.length.toLocaleString('pl-PL')})</option>
              <option value="sejm" ${searchState.scope === 'sejm' ? 'selected' : ''}>Sejm RP (${D.sejm.length.toLocaleString('pl-PL')})</option>
            </select>
          </label>
          <label class="fctrl">
            <span class="fctrl-lbl">Etap ścieżki</span>
            <select id="f-stage" class="fselect">
              <option value="" ${!searchState.stage ? 'selected' : ''}>Wszystkie etapy</option>
              <option value="open" ${searchState.stage === 'open' ? 'selected' : ''}>W toku (otwarte)</option>
              <option value="consult" ${searchState.stage === 'consult' ? 'selected' : ''}>Konsultacje KE (otwarte)</option>
              <option value="eu_work" ${searchState.stage === 'eu_work' ? 'selected' : ''}>Wniosek KE · Rada / PE</option>
              <option value="eu_trilogue" ${searchState.stage === 'eu_trilogue' ? 'selected' : ''}>Trilogi i przyjęcie w UE</option>
              <option value="sec_work" ${searchState.stage === 'sec_work' ? 'selected' : ''}>Kontrola aktów / Komitologia</option>
              <option value="pl_gov" ${searchState.stage === 'pl_gov' ? 'selected' : ''}>Etap rządowy (RM / RCL)</option>
              <option value="pl_sejm" ${searchState.stage === 'pl_sejm' ? 'selected' : ''}>Sejm RP</option>
              <option value="pl_senat" ${searchState.stage === 'pl_senat' ? 'selected' : ''}>Senat / poprawki Senatu</option>
              <option value="pl_prez" ${searchState.stage === 'pl_prez' ? 'selected' : ''}>Prezydent RP</option>
              <option value="published" ${searchState.stage === 'published' ? 'selected' : ''}>Przyjęte / opublikowane</option>
              <option value="late" ${searchState.stage === 'late' ? 'selected' : ''}>Po terminie / skarga TSUE</option>
              <option value="stopped" ${searchState.stage === 'stopped' ? 'selected' : ''}>Wycofane / weto / sprzeciw</option>
            </select>
          </label>
          <label class="fctrl">
            <span class="fctrl-lbl">Rodzaj i wpływ</span>
            <select id="f-type" class="fselect">
              <option value="" ${!searchState.actType ? 'selected' : ''}>Każdy rodzaj</option>
              <option value="dir" ${searchState.actType === 'dir' ? 'selected' : ''}>Dyrektywy UE (wdrożenie PL)</option>
              <option value="reg" ${searchState.actType === 'reg' ? 'selected' : ''}>Rozporządzenia UE (bezpośrednie)</option>
              <option value="del" ${searchState.actType === 'del' ? 'selected' : ''}>Akty delegowane (art. 290)</option>
              <option value="impl" ${searchState.actType === 'impl' ? 'selected' : ''}>Akty wykonawcze (art. 291)</option>
              <option value="pl_bill" ${searchState.actType === 'pl_bill' ? 'selected' : ''}>Projekty ustaw i ustawy (PL)</option>
              <option value="pl_reg" ${searchState.actType === 'pl_reg' ? 'selected' : ''}>Rozporządzenia Rady Ministrów</option>
              <option value="eu_pl" ${searchState.actType === 'eu_pl' ? 'selected' : ''}>Powiązane UE ↔ Polska</option>
            </select>
          </label>
          <label class="fctrl">
            <span class="fctrl-lbl">Rok</span>
            <select id="f-year" class="fselect">
              <option value="" ${!searchState.year ? 'selected' : ''}>Wszystkie lata</option>
              <option value="2026" ${searchState.year === '2026' ? 'selected' : ''}>2026</option>
              <option value="2025" ${searchState.year === '2025' ? 'selected' : ''}>2025</option>
              <option value="2024" ${searchState.year === '2024' ? 'selected' : ''}>2024</option>
              <option value="2021-2023" ${searchState.year === '2021-2023' ? 'selected' : ''}>2021–2023</option>
            </select>
          </label>
          <label class="fctrl">
            <span class="fctrl-lbl">Sortowanie</span>
            <select id="f-sort" class="fselect">
              <option value="newest" ${searchState.sort === 'newest' ? 'selected' : ''}>Od najnowszych</option>
              <option value="oldest" ${searchState.sort === 'oldest' ? 'selected' : ''}>Od najstarszych</option>
              <option value="deadline" ${searchState.sort === 'deadline' ? 'selected' : ''}>Najbliższy termin</option>
              <option value="relevance" ${searchState.sort === 'relevance' ? 'selected' : ''}>Trafność wyszukiwania</option>
            </select>
          </label>
        </div>

        <div id="q-active-chips" class="active-filter-row"></div>
      </section>

      <div class="results-bar" id="q-bar"></div>
      <div class="results-head" id="q-head"><span>Typ dokumentu</span><span>Sprawa</span><span>Aktualny etap</span></div>
      <div class="results-list" id="q-list"></div>
      <div class="load-more" id="q-more"></div>
    </div></div>`;
  }

  /* ---------- VIEW 3: EU PROCEDURE DETAIL (#/eu/:id) — TREATY-ACCURATE PATHWAYS (COD / CNS / APP / NLE / BUD) ---------- */
  function vEU(procIdEnc) {
    const procId = decodeURIComponent(procIdEnc || '');
    const x = euById.get(procId);
    if (!x) return `<div class="wrap-narrow"><div class="page-head"><a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a><h1>Nie znaleziono procedury ${esc(procId)}</h1></div></div>`;

    const L_UP = 'PL';
    const L_LO = 'pl';
    const uid = 'eu:' + x.id;
    const ev = x.ev || [];
    const pm = procTypeMeta(x.id);
    const nature = actNature(x);
    const eu = analyzeEuState(x);
    const { lastCouncil, lastEP, lastTriNeg, lastTriAgr, lastFormal, hasOJ, isWithdrawn, hasSigned, hasTrilogueAgree, hasTrilogueNeg } = eu;
    const isDir = nature.kind === 'dir';
    const isReg = nature.kind === 'reg';
    const dl = x.dl?.[0] || null;
    const isLate = !!(isDir && dl && dl < TODAY && x.nim === 0);

    const linkedWp = (x.wp || []).map(n => wpByNum.get(n)).filter(Boolean);
    const linkedSj = (x.sj || []).map(n => sjByNum.get(n)).filter(Boolean);
    const linkedCj = (x.cj || []).map(i => D.infringements[i]).filter(Boolean);
    const actNum = x.act ? actHuman(x.act).split(' ').pop() : null;
    const linkedComit = comitNormalized.filter(c => c.proc === x.id || (actNum && c.base.includes(actNum)));
    const secActs = x.sec || [];

    const firstSj = linkedSj[0] || null;
    const firstWp = linkedWp.find(w => wplipKind(w).kind === 'bill')
      || linkedWp.find(w => wplipKind(w).kind === 'reg')
      || linkedWp[0] || null;
    const firstWpKind = firstWp ? wplipKind(firstWp) : null;
    const hys = x.hys || null;

    const ltUrl = lawTrackerUrl(x.id, L_LO);
    const procUrl = eurlexProcUrl(x.id, L_UP);
    const oeil = oeilUrl(x.id);
    const eurlexProp = `https://eur-lex.europa.eu/legal-content/${L_UP}/TXT/?uri=CELEX:${x.com}`;
    const eurlexAct = x.act ? `https://eur-lex.europa.eu/legal-content/${L_UP}/TXT/?uri=CELEX:${x.act}` : null;
    const ojDate = ev.find(([, c]) => c === 'PUB_OJ')?.[0] || (x.act ? x.ld : '');
    // Live OEIL check confirmed x.d (work_date_document) is the official Commission proposal adoption date (ADP_PROPLEG_byCOM is +1d interinstitutional transmission)
    const propEv = ev.find(([, c]) => c === 'ADP_PROPLEG_byCOM' || c === 'ADP_byCOM');
    const propDate = x.d || (propEv ? propEv[0] : '');

    // Direct verified UNIQUE Consilium PDFs (excluding shared COREPER meeting agendas like ST 17193 2026!) -> fast EU Law Tracker / OEIL (<400ms) -> EUR-Lex fallback
    const fastProcUrl = ltUrl || oeil || procUrl || '';
    const inTrilogueOrLater = ['ready_trilogue', 'trilogue', 'agree', 'formal', 'signed', 'oj'].includes(eu.phase);
    const pastTrilogue = ['agree', 'formal', 'signed', 'oj'].includes(eu.phase);
    const triShareCount = councilShareCount(x.tdoc);
    const triShared = triShareCount >= 2;
    const councilShared = isSharedCouncilDoc(x.cdoc);
    const hasUniqueTriPdf = !!(x.tdoc && x.tpdf && !triShared && (hasTrilogueAgree || pastTrilogue));
    const hasUniqueCouncilPdf = !!(x.cdoc && x.cpdf && !councilShared);
    const triLinkUrl = hasUniqueTriPdf ? consiliumPdfUrl(x.tdoc) : fastProcUrl;
    const triLinkLabel = hasUniqueTriPdf
      ? 'Tekst poroz. (PDF)'
      : (inTrilogueOrLater ? (ltUrl ? 'Law Tracker' : 'Przebieg trilogów') : '');
    const councilDocUrl = hasUniqueCouncilPdf ? consiliumPdfUrl(x.cdoc) : fastProcUrl;
    const councilDocLabel = hasUniqueCouncilPdf
      ? ((pm.tp === 'COD' && (eu.fullCouncilMandate || eu.partCouncilMandate)) ? 'Mandat Rady (PDF)' : 'Dokument Rady (PDF)')
      : (lastCouncil ? (ltUrl ? 'Law Tracker' : (oeil ? 'Karta OEIL' : 'Procedura UE')) : '');
    const { triCouncilAgr, triEpAgr } = eu;
    const triAgreeMeta = (triCouncilAgr && triEpAgr)
      ? `Rada ${fmt(triCouncilAgr[0])} · PE ${fmt(triEpAgr[0])}`
      : (triCouncilAgr ? 'Zatw. COREPER/Rada'
      : (triEpAgr ? 'Zatw. komisja PE' : 'Porozumienie wstępne'));
    const triAgreeDate = (triCouncilAgr && triEpAgr) ? '' : (triCouncilAgr?.[0] || triEpAgr?.[0] || lastTriAgr?.[0] || '');

    // Dynamic Polish track rule:
    const directRegNoPl = isReg && !firstWp && !firstSj;
    const showPlTrack = !directRegNoPl && (isDir || !!firstWp || !!firstSj);
    const eifFirst = x.eif?.[0] || '';
    const eifFuture = !!(eifFirst && eifFirst > TODAY);
    const directRegStep = (idx) => ({
      idx, n: 'Stosowanie w PL',
      s: (hasOJ && !eifFuture) ? 'done' : ((hasOJ && eifFuture) ? 'cur' : 'pend'),
      meta: hasOJ ? (eifFuture ? 'vacatio legis' : 'bezpośrednie') : 'po Dz.Urz. UE',
      d: eifFirst,
      url: eurlexAct || '',
      linkLabel: eurlexAct ? 'Tekst UE' : '',
      ext: true,
    });

    // Build Treaty-Accurate Track 1 based on EU procedure code (COD vs CNS/APP vs NLE vs BUD)
    let trackEu = [];
    let trackEuTitle = '';
    if (pm.tp === 'COD') {
      // Art. 294 TFUE — Ordinary Legislative Procedure (7 EU steps; strictly synchronized with analyzeEuState!)
      const councilDone = inTrilogueOrLater || eu.fullCouncilMandate;
      const epDone = inTrilogueOrLater || eu.hasEpMandate;
      trackEu = [
        {
          idx: 1, n: 'Konsultacje KE',
          s: hys ? (hys.st === 'OPEN' ? 'cur' : 'done') : 'na',
          meta: hys ? (hys.fb ? `${hys.fb.toLocaleString('pl-PL')} opinii` : 'Have Your Say') : 'brak konsultacji',
          d: hys?.cd || '',
          url: hys ? hysUrl(hys.id, L_LO) : '',
          linkLabel: hys ? 'Have Your Say' : '',
          ext: true,
        },
        {
          idx: 2, n: 'Wniosek KE',
          s: propDate ? 'done' : 'pend',
          meta: comHuman(x.com),
          d: propDate,
          url: eurlexProp,
          linkLabel: 'Tekst COM',
          ext: true,
        },
        {
          idx: 3, n: 'Rada UE',
          s: councilDone ? 'done' : (lastCouncil ? 'cur' : 'pend'),
          meta: councilDone
            ? (eu.councilMandateEv ? evShort(eu.councilMandateEv[1]) : (lastCouncil ? evShort(lastCouncil[1]) : 'Mandat Rady UE'))
            : (eu.partCouncilMandateEv ? 'Mandat częściowy Rady' : (lastCouncil ? evShort(lastCouncil[1]) : 'oczekuje')),
          d: (councilDone && eu.councilMandateEv) ? eu.councilMandateEv[0] : (eu.partCouncilMandateEv ? eu.partCouncilMandateEv[0] : (lastCouncil ? lastCouncil[0] : '')),
          url: councilDocUrl,
          linkLabel: councilDocLabel,
          ext: true,
        },
        {
          idx: 4, n: 'Parlament UE',
          s: epDone ? 'done' : (lastEP ? 'cur' : 'pend'),
          meta: epDone
            ? (eu.epMandateEv ? evShort(eu.epMandateEv[1]) : (lastEP ? evShort(lastEP[1]) : 'Mandat PE'))
            : (eu.epMandateRejected ? 'Mandat odrzucony na plenarnej' : (lastEP ? evShort(lastEP[1]) : 'oczekuje')),
          d: (epDone && eu.epMandateEv) ? eu.epMandateEv[0] : (lastEP ? lastEP[0] : ''),
          url: oeil || '',
          linkLabel: lastEP ? 'Karta PE' : '',
          ext: true,
        },
        {
          idx: 5, n: 'Trilogi (poroz.)',
          s: pastTrilogue ? 'done' : ((eu.phase === 'trilogue' || eu.phase === 'ready_trilogue') ? 'cur' : 'pend'),
          meta: hasTrilogueAgree
            ? triAgreeMeta
            : (eu.phase === 'trilogue'
              ? 'Negocjacje w toku'
              : (eu.phase === 'ready_trilogue'
                ? 'Gotowe do trilogów'
                : (pastTrilogue ? 'Zakończone' : 'przed trilogiem'))),
          d: hasTrilogueAgree ? triAgreeDate : (lastTriNeg ? lastTriNeg[0] : ''),
          url: (inTrilogueOrLater || hasUniqueTriPdf) ? triLinkUrl : '',
          linkLabel: (inTrilogueOrLater || hasUniqueTriPdf) ? triLinkLabel : '',
          ext: true,
        },
        {
          idx: 6, n: 'Przyjęcie formalne',
          s: (eu.phase === 'oj' || eu.phase === 'signed') ? 'done' : ((eu.phase === 'formal' || eu.phase === 'agree') ? 'cur' : 'pend'),
          meta: hasSigned
            ? 'Podpis PE i Rady'
            : (eu.phase === 'formal' && lastFormal
              ? evShort(lastFormal[1])
              : (eu.phase === 'agree' ? 'Głosowanie PE i Rady' : (eu.phase === 'oj' ? 'Przyjęty' : 'oczekuje'))),
          d: (eu.phase === 'formal' || eu.phase === 'signed' || eu.phase === 'oj') && lastFormal ? lastFormal[0] : '',
          url: eurlexAct || ((eu.phase === 'formal' || eu.phase === 'agree' || eu.phase === 'signed') ? fastProcUrl : ''),
          linkLabel: eurlexAct ? 'Tekst aktu' : ((eu.phase === 'formal' || eu.phase === 'agree' || eu.phase === 'signed') ? (ltUrl ? 'Law Tracker' : 'Przebieg przyjęcia') : ''),
          ext: true,
        },
        {
          idx: 7, n: 'Dz.Urz. UE',
          s: eu.phase === 'oj' ? 'done' : (eu.phase === 'signed' ? 'cur' : 'pend'),
          meta: x.act ? actHuman(x.act).replace(/^(Rozporządzenie|Dyrektywa|Decyzja)\s+/, '') : (eu.phase === 'oj' ? 'opublikowany' : (eu.phase === 'signed' ? 'czeka na publikację' : 'przed publikacją')),
          d: ojDate,
          url: eurlexAct || '',
          linkLabel: eurlexAct ? 'Dz.Urz. UE' : '',
          ext: true,
        },
      ];
      if (directRegNoPl) trackEu.push(directRegStep(8));
      trackEuTitle = directRegNoPl
        ? `Ścieżka unijna (COD · 8 etapów · stosowanie bezpośrednie w Polsce)`
        : (showPlTrack
          ? `Tor Unijny (COD · art. 294 TFUE · etapy 1–7)`
          : `Ścieżka unijna (COD · art. 294 TFUE · 7 etapów)`);
    } else if (pm.tp === 'CNS' || pm.tp === 'APP') {
      // Art. 289(2) TFUE — Special Legislative Procedure: NO trilogues! Council decides after EP opinion (CNS) or consent (APP)
      const epStepName = pm.tp === 'APP' ? 'Zgoda PE (APP)' : 'Opinia PE (CNS)';
      const councilAdoptEv = ev.find(([, c]) => /ADP_FRM_byCONSIL|ADP_ACT_byCONSIL|APR_DEC_byCONSIL/.test(c));
      trackEu = [
        {
          idx: 1, n: 'Konsultacje KE',
          s: hys ? (hys.st === 'OPEN' ? 'cur' : 'done') : 'na',
          meta: hys ? (hys.fb ? `${hys.fb.toLocaleString('pl-PL')} opinii` : 'Have Your Say') : 'brak konsultacji',
          d: hys?.cd || '',
          url: hys ? hysUrl(hys.id, L_LO) : '',
          linkLabel: hys ? 'Have Your Say' : '',
          ext: true,
        },
        {
          idx: 2, n: 'Wniosek KE',
          s: propDate ? 'done' : 'pend',
          meta: comHuman(x.com),
          d: propDate,
          url: eurlexProp,
          linkLabel: 'Tekst COM',
          ext: true,
        },
        {
          idx: 3, n: epStepName,
          s: eu.hasEpDecision || hasOJ || hasSigned || councilAdoptEv ? 'done' : (lastEP ? 'cur' : 'pend'),
          meta: lastEP ? evShort(lastEP[1]) : (pm.tp === 'APP' ? 'wymagana zgoda PE' : 'konsultacja (niewiążąca)'),
          d: lastEP ? lastEP[0] : '',
          url: oeil || '',
          linkLabel: lastEP ? 'Karta PE' : 'OEIL PE',
          ext: true,
        },
        {
          idx: 4, n: 'Przyjęcie w Radzie UE',
          s: hasOJ || hasSigned || councilAdoptEv ? 'done' : (lastCouncil ? 'cur' : 'pend'),
          meta: councilAdoptEv || hasSigned ? 'Przyjęty przez Radę UE' : (lastCouncil ? evShort(lastCouncil[1]) : 'decyduje Rada UE'),
          d: councilAdoptEv ? councilAdoptEv[0] : (lastCouncil ? lastCouncil[0] : ''),
          url: councilDocUrl,
          linkLabel: councilDocLabel || (oeil ? 'Karta OEIL' : (procUrl ? 'Procedura UE' : '')),
          ext: true,
        },
        {
          idx: 5, n: 'Dz.Urz. UE',
          s: hasOJ ? 'done' : (eu.phase === 'signed' ? 'cur' : 'pend'),
          meta: x.act ? actHuman(x.act).replace(/^(Rozporządzenie|Dyrektywa|Decyzja)\s+/, '') : (hasOJ ? 'opublikowany' : (eu.phase === 'signed' ? 'czeka na publikację' : 'przed publikacją')),
          d: ojDate,
          url: eurlexAct || '',
          linkLabel: eurlexAct ? 'Dz.Urz. UE' : '',
          ext: true,
        },
      ];
      if (directRegNoPl) trackEu.push(directRegStep(6));
      trackEuTitle = `Specjalna procedura ustawodawcza (${pm.tp} · bez trilogów · ${plPlural(trackEu.length, 'etap', 'etapy', 'etapów')})`;
    } else if (pm.tp === 'BUD') {
      // Art. 314 TFUE — EU Budgetary Procedure (4 steps)
      const budCon = ev.find(([, c]) => /DEC_BUDACT_byCONSIL|APR_DEC_byCONSIL|RECPN_PROP_COM_byCONSIL/.test(c));
      const budEp = ev.find(([, c]) => /POS_BUDACT_byEP|SIGN_BUD_byEP/.test(c));
      const budSign = ev.find(([, c]) => c === 'SIGN_BUD_byEP');
      trackEu = [
        { idx: 1, n: 'Projekt budżetu KE', s: propDate ? 'done' : 'pend', meta: comHuman(x.com), d: propDate, url: eurlexProp, linkLabel: 'Tekst COM', ext: true },
        { idx: 2, n: 'Stanowisko Rady UE', s: hasOJ || hasSigned || budCon ? 'done' : (lastCouncil ? 'cur' : 'pend'), meta: budCon ? 'Stanowisko Rady' : 'Rada UE', d: budCon ? budCon[0] : '', url: oeil || procUrl || '', linkLabel: oeil ? 'Karta OEIL' : (procUrl ? 'Procedura UE' : ''), ext: true },
        { idx: 3, n: 'Głosowanie i podpis PE', s: hasOJ || hasSigned || budEp ? 'done' : (lastEP ? 'cur' : 'pend'), meta: budSign ? 'Podpis przewodniczącego PE' : (budEp ? 'Stanowisko PE' : 'Parlament UE'), d: (budSign || budEp)?.[0] || '', url: oeil || '', linkLabel: oeil ? 'Karta PE' : '', ext: true },
        { idx: 4, n: 'Dz.Urz. UE', s: hasOJ ? 'done' : (eu.phase === 'signed' ? 'cur' : 'pend'), meta: x.act ? actHuman(x.act) : (eu.phase === 'signed' ? 'czeka na publikację' : 'Publikacja budżetu'), d: ojDate, url: eurlexAct || oeil || procUrl || '', linkLabel: eurlexAct ? 'Dz.Urz. UE' : '', ext: true },
      ];
      trackEuTitle = 'Procedura budżetowa UE (BUD · art. 314 TFUE · 4 etapy)';
    } else {
      // NLE — Non-Legislative Council Procedure (NO trilogues; include EP step ONLY if EP participates!)
      const councilAdoptEv = ev.find(([, c]) => /ADP_FRM_byCONSIL|ADP_ACT_byCONSIL|APR_DEC_byCONSIL/.test(c));
      const hasEpInNle = !!lastEP;
      let idx = 1;
      trackEu.push({ idx: idx++, n: 'Wniosek KE', s: propDate ? 'done' : 'pend', meta: comHuman(x.com), d: propDate, url: eurlexProp, linkLabel: 'Tekst COM', ext: true });
      if (hasEpInNle) {
        trackEu.push({ idx: idx++, n: 'Zgoda / opinia PE', s: eu.hasEpDecision || hasOJ || hasSigned || councilAdoptEv ? 'done' : 'cur', meta: evShort(lastEP[1]), d: lastEP[0], url: oeil || '', linkLabel: 'Karta PE', ext: true });
      }
      trackEu.push({
        idx: idx++, n: 'Prace w Radzie UE',
        s: hasOJ || hasSigned || councilAdoptEv ? 'done' : (lastCouncil ? 'cur' : 'pend'),
        meta: lastCouncil ? evShort(lastCouncil[1]) : 'Grupa robocza / COREPER',
        d: lastCouncil ? lastCouncil[0] : '',
        url: councilDocUrl,
        linkLabel: councilDocLabel || (oeil ? 'Karta OEIL' : (procUrl ? 'Procedura UE' : '')),
        ext: true,
      });
      trackEu.push({
        idx: idx++, n: 'Przyjęcie przez Radę',
        s: hasOJ || hasSigned || councilAdoptEv ? 'done' : 'pend',
        meta: councilAdoptEv || hasSigned ? 'Decyzja Rady UE' : (hasOJ ? 'Przyjęty' : 'oczekuje'),
        d: councilAdoptEv ? councilAdoptEv[0] : '',
        url: eurlexAct || (hasEpInNle && oeil ? oeil : procUrl) || '',
        linkLabel: eurlexAct ? 'Tekst aktu' : (hasEpInNle && oeil ? 'Karta OEIL' : (procUrl ? 'EUR-Lex' : '')),
        ext: true,
      });
      trackEu.push({
        idx: idx++, n: 'Dz.Urz. UE',
        s: hasOJ ? 'done' : (eu.phase === 'signed' ? 'cur' : 'pend'),
        meta: x.act ? actHuman(x.act).replace(/^(Rozporządzenie|Dyrektywa|Decyzja)\s+/, '') : (hasOJ ? 'opublikowany' : (eu.phase === 'signed' ? 'czeka na publikację' : 'przed publikacją')),
        d: ojDate,
        url: eurlexAct || '',
        linkLabel: eurlexAct ? 'Dz.Urz. UE' : '',
        ext: true,
      });
      if (directRegNoPl) trackEu.push(directRegStep(idx++));
      trackEuTitle = `Procedura nieustawodawcza Rady UE (NLE · ${hasEpInNle ? 'z udziałem PE' : 'bez udziału PE'} · ${plPlural(trackEu.length, 'etap', 'etapy', 'etapów')})`;
    }

    // Withdrawn EU procedure (WDW_byCOM / WITHDRAW_byCOM): freeze all uncompleted stages as 'na'
    const wdwEv = isWithdrawn ? [...ev].reverse().find(([, c]) => /WDW_byCOM|WITHDRAW_byCOM/.test(c)) : null;
    if (isWithdrawn) {
      for (const st of trackEu) {
        if (st.s === 'cur') {
          st.s = 'na';
          st.meta = st.meta ? `${st.meta} (przerwane)` : 'wycofany przez KE';
        } else if (st.s === 'pend') {
          st.s = 'na';
          st.meta = 'nie dotyczy (wycofany)';
          st.d = '';
        }
      }
    }

    // Track 2: Polish Implementation / Transposition (ONLY when directive OR linked Polish bill exists!)
    const plDone = !!(firstSj?.du || (isDir && x.nim > 0) || (directRegNoPl && hasOJ && !eifFuture));
    const plPriorDone = !!(isDir && x.nim > 0 && !firstSj && !firstWp);
    const sn = firstSj?.sn || null;
    const plSenDone = !!(sn?.senDone || sn?.toPrez || sn?.prez || firstSj?.du);
    const plPingPong = !!(sn && (sn.sen || sn.senBack) && sn.senBack && !plSenDone);
    const plInSen = !!(sn && (sn.inSen || (sn.sen && !sn.senBack && !plSenDone)));
    const firstSejmUrl = firstSj ? `https://www.sejm.gov.pl/Sejm10.nsf/PrzebiegProc.xsp?nr=${encodeURIComponent(firstSj.n)}` : '';
    const plPrezLink = prezTextLink(firstSj, sn, firstSejmUrl);
    const plSenUrl = (sn?.senPr && sejmPrintUrl(sn.senPr)) ? sejmPrintUrl(sn.senPr) : ((firstSj && (sn?.sen || plInSen)) ? firstSejmUrl : '');
    const plSenLabel = (sn?.senPr && sejmPrintUrl(sn.senPr)) ? `Uchwała Senatu` : ((firstSj && (sn?.sen || plInSen)) ? 'Przebieg Sejm' : '');
    const plDzuUrl = firstSj?.eli ? dzuUrl(firstSj.eli) : '';
    const eurlexNimUrl = x.act ? `https://eur-lex.europa.eu/legal-content/PL/NIM/?uri=CELEX:${encodeURIComponent(x.act)}` : '';
    const plStartIdx = trackEu.length + 1;

    const plOnlyWpReg = !firstSj && !!firstWp && firstWpKind?.kind === 'reg';
    const plOnlyWpOther = !firstSj && !!firstWp && firstWpKind?.kind === 'other' && !isDir;
    const wpIsDone = firstWp?.st === 'Zrealizowany';
    const wpIsWdw = firstWp?.st === 'Wycofany';

    const trackPl = !showPlTrack ? [] : (plPriorDone ? [
      {
        idx: plStartIdx, n: 'Prace krajowe w Polsce',
        s: 'done',
        meta: 'Wdrożono wcześniej (przed X kad. Sejmu)',
        d: '',
        url: '',
        linkLabel: '',
      },
      {
        idx: plStartIdx + 1, n: 'Zgłoszenia wdrożenia (NIM)',
        s: 'done',
        meta: plPlural(x.nim, 'zgłoszony akt', 'zgłoszone akty', 'zgłoszonych aktów'),
        d: '',
        url: eurlexNimUrl,
        linkLabel: eurlexNimUrl ? 'Lista aktów (EUR-Lex)' : '',
        ext: true,
      },
    ] : plOnlyWpReg ? [
      {
        idx: plStartIdx, n: 'Wykaz RM',
        s: 'done',
        meta: firstWp.n,
        d: firstWp.d || '',
        url: '#/wp/' + encodeURIComponent(firstWp.n),
        linkLabel: firstWp.n,
      },
      {
        idx: plStartIdx + 1, n: 'Konsultacje i RCL',
        s: wpIsDone ? 'done' : (wpIsWdw ? 'na' : 'cur'),
        meta: firstWp.pl ? trunc(firstWp.pl, 18) : 'prace w RCL',
        url: rclSearchUrl(firstWp.n),
        linkLabel: 'RCL',
        ext: true,
      },
      {
        idx: plStartIdx + 2, n: 'Przyjęcie przez RM',
        s: wpIsDone ? 'done' : (wpIsWdw ? 'na' : 'pend'),
        meta: wpIsDone ? 'Rozporządzenie przyjęte' : (wpIsWdw ? 'Wycofany' : (firstWp.pl ? trunc(firstWp.pl, 18) : 'w pracach RM')),
        d: '',
        url: '#/wp/' + encodeURIComponent(firstWp.n),
        linkLabel: firstWp.n,
      },
      {
        idx: plStartIdx + 3, n: 'Dziennik Ustaw',
        s: wpIsDone || (isDir && x.nim > 0) ? 'done' : (wpIsWdw ? 'na' : (isLate ? 'late' : 'pend')),
        meta: wpIsDone ? 'Publikacja w Dz.U.' : (x.nim > 0 ? `Zgłoszenia NIM: ${x.nim}` : (dl ? 'do ' + fmt(dl) : 'po podpisie Prezesa RM')),
        d: '',
        url: x.nim > 0 ? eurlexNimUrl : (wpIsDone ? 'https://dziennikustaw.gov.pl/' : ''),
        linkLabel: x.nim > 0 ? 'EUR-Lex NIM' : (wpIsDone ? 'Dz.U. (RCL)' : ''),
        ext: true,
      },
    ] : plOnlyWpOther ? [
      {
        idx: plStartIdx, n: 'Wykaz RM',
        s: 'done',
        meta: firstWp.n,
        d: firstWp.d || '',
        url: '#/wp/' + encodeURIComponent(firstWp.n),
        linkLabel: firstWp.n,
      },
      {
        idx: plStartIdx + 1, n: 'Konsultacje i RCL',
        s: wpIsDone ? 'done' : (wpIsWdw ? 'na' : 'cur'),
        meta: firstWp.pl ? trunc(firstWp.pl, 18) : 'uzgodnienia RM',
        url: rclSearchUrl(firstWp.n),
        linkLabel: 'RCL',
        ext: true,
      },
      {
        idx: plStartIdx + 2, n: 'Przyjęcie przez RM',
        s: wpIsDone ? 'done' : (wpIsWdw ? 'na' : 'pend'),
        meta: wpIsDone ? 'Dokument RM przyjęty' : (wpIsWdw ? 'Wycofany' : (firstWp.pl ? trunc(firstWp.pl, 18) : 'w pracach RM')),
        d: '',
        url: '#/wp/' + encodeURIComponent(firstWp.n),
        linkLabel: firstWp.n,
      },
    ] : [
      {
        idx: plStartIdx, n: 'Wykaz RM',
        s: firstWp || firstSj ? 'done' : (isLate ? 'late' : 'pend'),
        meta: firstWp ? firstWp.n : 'brak wpisu',
        d: firstWp?.d || '',
        url: firstWp ? '#/wp/' + encodeURIComponent(firstWp.n) : '',
        linkLabel: firstWp ? firstWp.n : '',
      },
      {
        idx: plStartIdx + 1, n: 'Konsultacje i RCL',
        s: firstSj || firstWp?.st === 'Zrealizowany' ? 'done' : (firstWp ? 'cur' : (isLate ? 'late' : 'pend')),
        meta: sn?.rcl || (firstWp?.pl ? trunc(firstWp.pl, 18) : ''),
        url: sn?.rclU || (firstWp ? rclSearchUrl(firstWp.n) : ''),
        linkLabel: (sn?.rclU || firstWp) ? 'RCL' : '',
        ext: true,
      },
      {
        idx: plStartIdx + 2, n: 'Sejm',
        s: plPingPong ? 'amend' : (firstSj ? (firstSj.p || plInSen || plSenDone ? 'done' : 'cur') : 'pend'),
        meta: plPingPong ? (/odrzucił/i.test(sn?.senPos || '') ? 'Weto Senatu w Sejmie' : 'Poprawki Senatu') : (firstSj ? `Druk ${firstSj.n}` : ''),
        d: firstSj?.cd || firstSj?.d || '',
        url: firstSj ? '#/sejm/' + encodeURIComponent(firstSj.n) : '',
        linkLabel: firstSj ? `Druk ${firstSj.n}` : '',
      },
      {
        idx: plStartIdx + 3, n: 'Senat',
        s: plPingPong ? 'sen-back' : (plSenDone ? 'done' : (plInSen ? 'cur' : 'pend')),
        meta: plPingPong ? (/odrzucił/i.test(sn?.senPos || '') ? 'Odrzucił ustawę' : 'Wprowadził poprawki') : (sn?.senBack ? 'Poprawki rozpatrzone' : (/nie wniósł/i.test(sn?.senPos || '') ? 'Bez poprawek' : (plInSen ? 'W Senacie' : (plSenDone ? 'Zakończony' : '')))),
        d: sn?.sen || '',
        url: plSenUrl,
        linkLabel: plSenLabel,
        ext: true,
      },
      {
        idx: plStartIdx + 4, n: 'Prezydent',
        s: sn?.veto ? 'late' : (sn?.prez || firstSj?.du ? 'done' : (sn?.toPrez || (plSenDone && !sn?.prez && !firstSj?.du) ? 'cur' : 'pend')),
        meta: sn?.veto ? 'Weto / TK' : (sn?.prez || firstSj?.du ? 'Podpisana' : (sn?.toPrez || plSenDone ? 'Czeka na podpis' : '')),
        d: sn?.prez || sn?.toPrez || '',
        url: plPrezLink.url,
        linkLabel: plPrezLink.label,
        ext: true,
      },
      {
        idx: plStartIdx + 5, n: 'Dziennik Ustaw',
        s: plDone ? 'done' : (isLate ? 'late' : 'pend'),
        meta: firstSj?.du || (x.nim > 0 ? `Zgłoszenia NIM: ${x.nim}` : (dl ? 'do ' + fmt(dl) : '')),
        d: firstSj?.prom || '',
        url: plDzuUrl || (x.nim > 0 ? eurlexNimUrl : ''),
        linkLabel: plDzuUrl ? 'Dz.U.' : (eurlexNimUrl && x.nim > 0 ? 'EUR-Lex NIM' : ''),
        ext: true,
      },
    ]);

    const st = euStatus(x);
    const lastEv = ev.length ? ev[ev.length - 1] : null;
    const latestDate = firstSj?.prom || firstSj?.cd || x.ld || x.d;
    const lastSummary = firstSj?.du
      ? `${fmt(firstSj.prom || firstSj.cd)} · Ogłoszono polską ustawę wdrażającą (${firstSj.du}).`
      : (isWithdrawn ? 'Wniosek został wycofany przez Komisję Europejską.' : (lastEv ? `${fmt(lastEv[0])} · ${evShort(lastEv[1])}.` : `Wniosek złożony ${fmt(x.d)}.`));

    const icsEvents = [];
    (x.dl || []).forEach(d => icsEvents.push({ d, t: `Termin transpozycji: ${x.t.slice(0, 100)}`, u: eurlexAct || eurlexProp }));
    (x.eif || []).forEach(d => icsEvents.push({ d, t: `Stosowanie aktu UE: ${x.t.slice(0, 100)}`, u: eurlexAct || eurlexProp }));
    if (hys && hys.st === 'OPEN' && hys.ce) icsEvents.push({ d: hys.ce, t: `Koniec konsultacji KE: ${hys.t.slice(0, 100)}`, u: hysUrl(hys.id) });
    window.__docICS = icsEvents;

    setTimeout(() => { if (pm.tp === 'COD' || lastEP) loadLiveVotesSidebar(x.id); }, 0);

    const altTitle = x.te && x.te !== x.t ? x.te : '';
    const plTrackSub = plPriorDone
      ? 'wdrożono w Polsce — zgłoszenia NIM'
      : (plOnlyWpReg
        ? 'rozporządzenie Rady Ministrów — art. 92 Konstytucji RP'
        : (plOnlyWpOther
          ? 'dokument / uchwała Rady Ministrów — art. 93 Konstytucji RP'
          : (isReg ? 'ustawa uzupełniająca — organy nadzoru / kary' : 'wdrożenie krajowe')));

    return `<div class="view"><div class="wrap">
      <div class="doc-head">
        <a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a>
        <div class="doc-top-bar">
          <div class="doc-ids">UNIA EUROPEJSKA · ${esc(x.id)} · ${esc(comHuman(x.com))}${x.act ? ' · ' + esc(actHuman(x.act)) : ''}</div>
          <div class="filter-group">
            ${icsEvents.length ? `<button type="button" class="btn sm" onclick="window.__dlDocICS()">${ICO_CAL} Terminy (.ics)</button>` : ''}
            <button type="button" class="btn sm ${isWatched(uid) ? 'dark' : ''}" data-w="${esc(uid)}" onclick="window.__toggleWatch('${esc(uid)}')">${isWatched(uid) ? 'Obserwowane ✓' : '+ Obserwuj'}</button>
          </div>
        </div>
        ${renderDocTitle(x.t, 'Tytuł oryginalny (EN)', altTitle)}

        <!-- 4 ALIGNED SUMMARY CARDS -->
        <div class="sum-cards">
          <div class="scard ${hys ? 'accent' : ''}">
            <div class="scard-k">Konsultacje KE (Have Your Say)</div>
            <div class="scard-v">${hys ? (hys.st === 'OPEN' ? `Otwarte do ${fmt(hys.ce)}` : `${hys.fb ? hys.fb.toLocaleString('pl-PL') + ' opinii' : 'Zarejestrowana inicjatywa'}`) : 'Brak w Have Your Say'}</div>
            <div class="scard-s">${hys ? `<a href="${esc(hysUrl(hys.id, L_LO))}" target="_blank" rel="noopener">Karta konsultacji #${hys.id} ${ICO_EXT}</a>` : 'Brak osobnych konsultacji dla tego wniosku.'}</div>
          </div>
          <div class="scard">
            <div class="scard-k">Charakter i procedura</div>
            <div class="scard-v">${esc(nature.label)}</div>
            <div class="scard-s">${esc(pm.short)}</div>
          </div>
          <div class="scard ${isLate || linkedCj.length ? 'warn' : ''}">
            <div class="scard-k">Etap bieżący</div>
            <div class="scard-v">${esc(st.txt)}</div>
            <div class="scard-s">Ostatni ruch: ${fmt(latestDate)}</div>
          </div>
          <div class="scard">
            <div class="scard-k">Kto prowadzi</div>
            <div class="scard-v">${esc(hys?.dg ? dgName(hys.dg) : (pm.tp === 'NLE' && !lastEP ? 'Komisja i Rada UE' : 'Komisja, Rada UE i PE'))}</div>
            <div class="scard-s">${secActs.length + linkedComit.length ? `<a href="javascript:void(0)" onclick="document.getElementById('eu-sec')?.scrollIntoView({behavior:'smooth'})">Akty delegowane i wykonawcze (${secActs.length + linkedComit.length}) ↓</a>` : `Procedura ${esc(x.id)}`}</div>
          </div>
        </div>

        <!-- TREATY-ACCURATE ADAPTIVE STEPPER -->
        <div class="atoz-card">
          <div class="track-block">
            <div class="track-head">
              <span class="track-title eu">${esc(trackEuTitle)}</span>
              <span class="track-note">Procedura ${esc(x.id)}</span>
            </div>
            ${renderStepTrack(trackEu)}
          </div>

          ${showPlTrack ? `<div class="track-block">
            <div class="track-head">
              <span class="track-title">Tor Polski · Etapy ${plStartIdx}–${plStartIdx + trackPl.length - 1} (${esc(plTrackSub)})</span>
              <span class="track-note">${firstSj ? `Powiązano z drukiem Sejmu nr ${firstSj.n}` : (firstWp ? `W Wykazie prac RM: ${firstWp.n}` : (plPriorDone ? `Zgłoszenia Polski w EUR-Lex: ${plPlural(x.nim, 'akt', 'akty', 'aktów')}` : (dl ? 'Termin wdrożenia: ' + fmt(dl) : 'Oczekuje na wdrożenie')))}</span>
            </div>
            ${renderStepTrack(trackPl)}
          </div>` : ''}

          <div class="atoz-foot">
            <span><b>Ostatni krok:</b> ${esc(lastSummary)}${isWithdrawn ? ` Wniosek wycofany przez Komisję Europejską${wdwEv?.[0] ? ' (' + fmt(wdwEv[0]) + ')' : ''} — dalsze etapy nie dotyczą.` : (directRegNoPl ? (hasOJ ? (eifFuture ? ` Rozporządzenie opublikowane w Dz.Urz. UE — zacznie być stosowane w Polsce bezpośrednio od ${fmt(eifFirst)} (vacatio legis).` : ' Rozporządzenie obowiązuje w Polsce bezpośrednio — jeśli rząd doda ustawę uzupełniającą, ścieżka polska rozwinie się automatycznie.') : ' Po publikacji w Dz.Urz. UE rozporządzenie będzie stosowane w Polsce bezpośrednio.') : '')}${isLate ? ` <span style="color:var(--red);font-weight:700">Termin wdrożenia minął ${fmt(dl)} (${diffDays(dl, TODAY)} dni temu).</span>` : ''}</span>
            ${plPingPong ? '<span class="pingpong-note">↩ Ustawa była w Senacie i wróciła do Sejmu z poprawkami</span>' : ''}
          </div>
        </div>
      </div>

      ${linkedCj.length ? `<div class="box alert mb-2 small"><b>Skarga Komisji Europejskiej przeciwko Polsce w TSUE:</b> ${linkedCj.map(c => `<a class="ext-link" href="${esc(c.url)}" target="_blank" rel="noopener"><b>${esc(c.caseNo)}</b> (${fmt(c.date)}) ${ICO_EXT}</a>`).join(', ')}</div>` : ''}

      <div class="detail-grid">
        <div>
          <section class="dsec">
            <div class="dsec-head"><h2>Opis projektu</h2>${hys ? '<span class="xs muted">Oficjalne streszczenie KE (Have Your Say)</span>' : ''}</div>
            ${hys?.sum
              ? renderDescription(hys.sum, hysUrl(hys.id, L_LO), 'Pełny opis w Have Your Say')
              : renderDescription(`Akt w procedurze ${x.id} (${pm.label}, ${comHuman(x.com)}, złożony ${fmt(propDate)}). ${nature.note}. Pełny tekst oraz uzasadnienie dostępne są w oficjalnym rejestrze EUR-Lex.`, eurlexAct || eurlexProp, 'Otwórz pełny tekst w EUR-Lex')}
            ${hys ? `<p class="xs muted mt-1" style="margin-bottom:0">Pakiet konsultacyjny Have Your Say: <b>${esc(hys.t)}</b> (#${hys.id}).</p>` : ''}
          </section>

          <section class="dsec" id="eu-sec">
            <div class="dsec-head">
              <h2>Akty delegowane (art. 290) i wykonawcze (art. 291 TFUE)</h2>
              <span class="mono xs muted">${secActs.length + linkedComit.length} powiązanych</span>
            </div>
            ${(secActs.length || linkedComit.length) ? `<div class="doc-list">
              ${secActs.map((sa, idx) => {
                const sid = sa.id || sa.c;
                const fullSec = secById.get(sid) || sa;
                const sst = secActStatus(fullSec);
                const isCImpl = isCouncilImplAct(fullSec);
                return `<a class="doc-item ${idx >= 6 ? 'hide sec-more' : ''}" href="#/akt/${encodeURIComponent(sid)}">
                  <div>
                    <div class="doc-item-t">${esc(sa.t)}</div>
                    <div class="doc-item-m">${fmt(sa.d)} · ${esc(fullSec.cc || sa.c)} · ${esc(sst.txt)}</div>
                  </div>
                  <span class="sec-tag ${sa.k}">${sa.k === 'del' ? 'Art. 290 · Delegowany' : (isCImpl ? 'Art. 291(2) · Rada UE' : 'Art. 291 · Wykonawczy')} →</span>
                </a>`;
              }).join('')}
              ${linkedComit.slice(0, 5).map(c => `<a class="doc-item" href="#/akt/${encodeURIComponent(c.id)}">
                <div>
                  <div class="doc-item-t">${esc(c.t)}</div>
                  <div class="doc-item-m">${fmt(c.d)} · Komitologia (${esc(c.cm)}) · ${esc(comitOpPl(c.op))}</div>
                </div>
                <span class="sec-tag impl">Art. 291 · Projekt →</span>
              </a>`).join('')}
            </div>
            ${secActs.length > 6 ? `<button type="button" class="btn sm mt-2" onclick="this.remove();document.querySelectorAll('.sec-more').forEach(el=>el.classList.remove('hide'))">Pokaż wszystkie akty delegowane i wykonawcze (${secActs.length})</button>` : ''}`
            : `<p class="small muted" style="margin:0">${x.act ? 'Dla tego aktu nie opublikowano jeszcze powiązanych aktów delegowanych ani wykonawczych w EUR-Lex / RegDel.' : 'Akty delegowane (art. 290 TFUE) i wykonawcze (art. 291 TFUE) pojawiają się po przyjęciu aktu podstawowego.'} <a class="ext-link" href="#/projekty?scope=sec">Zobacz akty delegowane i komitologię →</a></p>`}
          </section>
        </div>

        <aside>
          <div class="side-card">
            <h3>Terminy i tempo prac</h3>
            <div class="kv-list">
              <div class="kv-row full"><span class="k">Procedura unijna</span><span class="v">${esc(pm.label)}</span></div>
              <div class="kv-row full"><span class="k">Termin wdrożenia w Polsce</span><span class="v ${x.dl?.length ? 'mono-v' : ''}" style="color:${isLate ? 'var(--red)' : 'inherit'}">${x.dl?.length ? x.dl.map(fmt).join(', ') : (isReg ? 'Stosowanie bezpośrednie (bez transpozycji)' : (showPlTrack ? 'Zostanie ustalony po przyjęciu aktu' : 'Nie dotyczy tego rodzaju aktu'))}</span></div>
              ${isDir || x.nim != null ? `<div class="kv-row full"><span class="k">Krajowe akty wdrożeniowe (Polska)</span><span class="v">${x.nim == null ? 'Brak danych w EUR-Lex' : (x.nim > 0 ? plPlural(x.nim, 'zgłoszony akt', 'zgłoszone akty', 'zgłoszonych aktów') : 'Brak zgłoszeń (0 aktów)')}</span></div>` : ''}
              <div class="kv-row full"><span class="k">Data stosowania w Unii Europejskiej</span><span class="v ${x.eif?.length ? 'mono-v' : ''}">${x.eif?.length ? x.eif.map(fmt).join(', ') : 'Nie określono jeszcze w EUR-Lex'}</span></div>
              ${pm.tp === 'COD' && D.stats.epCodDur ? `<div class="kv-row full"><span class="k">Typowy czas przyjęcia w UE (mediana)</span><span class="v">około ${plPlural(Math.round(D.stats.epCodDur.median / 30), 'miesiąc', 'miesiące', 'miesięcy')}</span></div>` : ''}
              ${showPlTrack ? `<div class="kv-row full"><span class="k">Typowy czas prac w Sejmie RP (mediana)</span><span class="v">${plPlural(D.stats.sejmUeDur?.median || 44, 'dzień', 'dni', 'dni')} (ustawy wdrażające prawo UE)</span></div>` : ''}
            </div>
            ${icsEvents.length ? `<button type="button" class="btn sm mt-2" style="width:100%" onclick="window.__dlDocICS()">${ICO_CAL} Eksportuj terminy (.ics)</button>` : ''}
          </div>

          ${(showPlTrack || linkedSj.length || linkedWp.length) ? `<div class="side-card">
            <h3>Wdrożenie w Polsce (${linkedWp.length + linkedSj.length})</h3>
            ${(linkedSj.length || linkedWp.length) ? `<div class="doc-list">
              ${linkedSj.map(s => `<a class="doc-item" style="padding:10px 12px" href="#/sejm/${encodeURIComponent(s.n)}">
                <div><div class="doc-item-t xs"><b>Sejm · Druk ${esc(s.n)}</b>${s.du ? ' · ' + esc(s.du) : ''}</div><div class="doc-item-m">${esc(trunc(s.t, 70))}</div></div>
                <span class="muted">→</span>
              </a>`).join('')}
              ${linkedWp.map(w => `<a class="doc-item" style="padding:10px 12px" href="#/wp/${encodeURIComponent(w.n)}">
                <div><div class="doc-item-t xs"><b>Wykaz RM · ${esc(w.n)}</b></div><div class="doc-item-m">${esc(w.org)}${w.pl ? ' · ' + esc(w.pl) : ''}</div></div>
                <span class="muted">→</span>
              </a>`).join('')}
            </div>` : `<p class="xs muted" style="margin:0">Nie znaleziono jeszcze w Wykazie prac RM ani w Sejmie RP projektu ustawy wdrażającej tę dyrektywę.</p>`}
          </div>` : ''}

          <div class="side-card subtle">
            <h3>Oznaczenia w rejestrach</h3>
            <div class="kv-list">
              <div class="kv-row"><span class="k">Procedura UE</span><span class="v">${esc(x.id)}</span></div>
              <div class="kv-row"><span class="k">Wniosek COM</span><span class="v">${esc(comHuman(x.com))}</span></div>
              <div class="kv-row"><span class="k">CELEX wniosku</span><span class="v">${esc(x.com)}</span></div>
              ${x.act ? `<div class="kv-row"><span class="k">CELEX aktu</span><span class="v">${esc(x.act)}</span></div>` : ''}
              ${x.tdoc ? (hasUniqueTriPdf
                ? `<div class="kv-row"><span class="k">Dokument porozumienia</span><span class="v"><a class="ext-link" href="${esc(consiliumPdfUrl(x.tdoc))}" target="_blank" rel="noopener">${esc(x.tdoc)} (PDF) ${ICO_EXT}</a></span></div>`
                : (x.tpdf
                  ? `<div class="kv-row"><span class="k">Porządek COREPER</span><span class="v"><a class="ext-link" href="${esc(consiliumPdfUrl(x.tdoc))}" target="_blank" rel="noopener">${esc(x.tdoc)} (PDF) ${ICO_EXT}</a>${triShared ? ` <span class="muted">(wspólny dla ${triShareCount} spraw)</span>` : ''}</span></div>`
                  : `<div class="kv-row"><span class="k">Dokument Rady</span><span class="v">${esc(x.tdoc)} <span class="muted">(niepubliczny)</span></span></div>`)) : ''}
              ${hys ? `<div class="kv-row"><span class="k">Have Your Say</span><span class="v">#${hys.id}</span></div>` : ''}
            </div>
          </div>

          <div id="eu-side-vote"></div>
        </aside>
      </div>
    </div></div>`;
  }

  /* ---------- VIEW 3B: EU DELEGATED (ART. 290 TFUE) & IMPLEMENTING (ART. 291 TFUE / KOMITOLOGIA) ACT DETAIL (#/akt/:id) ---------- */
  const REGDEL_EV_PL = {
    DA_PLAN: 'Zaplanowanie aktu delegowanego przez KE',
    DA_EG_MEETING: 'Konsultacje z grupą ekspertów państw członkowskich',
    DA_PUBLIC_FEEDBACK: 'Konsultacje publiczne (Have Your Say · 4 tygodnie)',
    DA_ADOPTION: 'Przyjęcie aktu delegowanego przez Komisję i przekazanie PE i Radzie',
    DA_URGENT_ADOPTION: 'Przyjęcie w trybie pilnym (stosowanie natychmiastowe, z możliwością sprzeciwu)',
    DA_EXTENSION: 'Przedłużenie okresu kontroli przez PE lub Radę UE',
    DA_EARLY_NON_OBJECTION: 'Wcześniejszy brak sprzeciwu PE i Rady',
    DA_OBJECTION: 'Sprzeciw (weto) Parlamentu Europejskiego lub Rady — akt nie wchodzi w życie',
    DA_PUBLICATION: 'Publikacja w Dzienniku Urzędowym UE',
    DA_URGENT_PUB: 'Publikacja w Dz.Urz. UE (tryb pilny)',
    DA_INIT_NOT_PURSUED: 'Komisja odstąpiła od przyjęcia aktu',
  };

  function vSecondaryAct(idEnc) {
    const id = decodeURIComponent(idEnc || '');
    const s = secById.get(id);
    if (!s) return `<div class="wrap-narrow"><div class="page-head"><a class="back-link" href="#/projekty?scope=sec">← Wróć do aktów delegowanych i wykonawczych</a><h1>Nie znaleziono aktu ${esc(id)}</h1></div></div>`;

    const isDel = s.k === 'del';
    const isCouncilImpl = isCouncilImplAct(s);
    const isPublished = isSecPublished(s);
    const isObjected = s.st === 'OBJECTED';
    const isScrutiny = !isPublished && !isObjected && (s.st === 'ADOPTED' || s.st === 'ADOPTED_URGENCY_PROCEDURE' || s.ph === 'SCRUTINY');
    const isPlanned = !isPublished && !isObjected && !isScrutiny && (s.st === 'PLANNED' || s.st === 'ON_HOLD' || s.ph === 'PLANNING' || (s.d && s.d > TODAY) || /plans to\b/i.test(s.sum || ''));
    const planDate = s.planD || (!isPublished && s.d && s.d > TODAY ? s.d : '');
    const pastDate = (s.d && s.d <= TODAY) ? s.d : '';
    const eurlexUrl = /^3\d{4}[RLD]/.test(s.c || '') ? `https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:${encodeURIComponent(s.c)}` : '';
    const regUrl = regdelUrl(s.regId);
    const egUrl = expertGroupUrl(s.eg);
    const parentEu = s.proc ? euById.get(s.proc) : null;
    const baseCelexUrl = /^3\d{4}[RLD]/.test(s.base || '') ? `https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:${encodeURIComponent(s.base)}` : '';
    const st = secActStatus(s);
    const uid = 'sec:' + (s.id || s.c);
    const ev = s.ev || [];

    const evDate = rx => (ev.find(([, tp]) => rx.test(tp)) || [])[0] || '';
    const steps = [];
    let trackTitle = '';
    let legalNote = '';

    if (isDel) {
      // EXACT ART. 290 TFUE PATHWAY (verified against RegDel & Consilium)
      const dPlan = evDate(/DA_PLAN|DA_EG_MEETING/);
      const dFb = evDate(/DA_PUBLIC_FEEDBACK/);
      const dAdp = evDate(/DA_ADOPTION|DA_URGENT_ADOPTION/);
      const dObj = evDate(/DA_OBJECTION/);
      const dExt = evDate(/DA_EXTENSION|DA_EARLY_NON_OBJECTION/);
      const dPub = evDate(/DA_PUBLICATION|DA_URGENT_PUB/) || (isPublished ? pastDate : '');
      const notYetAdopted = isPlanned || (!isPublished && !isObjected && !isScrutiny && !dAdp && s.st !== 'SCRUTINY_FINISHED');

      steps.push(
        {
          idx: 1, n: 'Planowanie i eksperci',
          s: notYetAdopted ? 'cur' : 'done',
          meta: s.eg ? `Grupa ${s.eg}` : 'Grupa ekspertów państw UE',
          d: dPlan,
          url: egUrl || regUrl,
          linkLabel: s.eg ? `Grupa ${s.eg}` : (regUrl ? 'RegDel' : ''),
          ext: true,
        },
        {
          idx: 2, n: 'Konsultacje (4 tyg.)',
          s: dFb ? 'done' : (notYetAdopted ? 'pend' : 'na'),
          meta: dFb ? 'Have Your Say' : (s.st === 'ADOPTED_URGENCY_PROCEDURE' || s.st === 'PUBLISHED_URGENCY_PROCEDURE' ? 'tryb pilny (wyłączenie)' : (notYetAdopted ? 'przed przyjęciem' : 'brak wpisu / wyłączenie')),
          d: dFb,
          url: dFb ? regUrl : '',
          linkLabel: (dFb && regUrl) ? 'RegDel' : '',
          ext: true,
        },
        {
          idx: 3, n: 'Przyjęcie przez KE',
          s: notYetAdopted ? 'pend' : 'done',
          meta: s.cc || (isPublished ? 'Przyjęty przez KE' : (planDate ? 'planowane' : 'Projekt KE')),
          d: dAdp || (notYetAdopted && planDate ? planDate : ''),
          url: regUrl || eurlexUrl,
          linkLabel: regUrl ? 'Karta RegDel' : (eurlexUrl ? 'EUR-Lex' : ''),
          ext: true,
        },
        {
          idx: 4, n: 'Kontrola PE i Rady',
          s: isObjected ? 'late' : (isScrutiny ? 'cur' : (isPublished || s.st === 'SCRUTINY_FINISHED' ? 'done' : 'pend')),
          meta: isObjected
            ? 'Sprzeciw (weto) PE/Rady'
            : (isScrutiny ? `Okres sprzeciwu (${s.sc || '2 mies.'})` : (isPublished ? (s.st === 'PUBLISHED_URGENCY_PROCEDURE' ? 'Tryb pilny (kontrola następcza)' : `Brak sprzeciwu (${s.sc || '2 mies.'})`) : `Okno ${s.sc || '2 mies.'}`)),
          d: dObj || dExt || '',
          url: regUrl,
          linkLabel: regUrl ? (isObjected ? 'Decyzja sprzeciwu' : 'Status kontroli') : '',
          ext: true,
        },
        {
          idx: 5, n: 'Dz.Urz. UE i stosowanie',
          s: isObjected ? 'na' : (isPublished ? 'done' : 'pend'),
          meta: isObjected ? 'Nie wchodzi w życie' : (isPublished ? actHuman(s.c).replace(/^(Rozporządzenie|Dyrektywa|Decyzja)\s+/, '') : 'po okresie kontroli'),
          d: isObjected ? '' : dPub,
          url: isObjected ? '' : eurlexUrl,
          linkLabel: (!isObjected && eurlexUrl) ? 'Dz.Urz. UE' : '',
          ext: true,
        }
      );
      trackTitle = 'Ścieżka aktu delegowanego UE · art. 290 TFUE (5 etapów · bez głosowania w komitecie i bez poprawek PE/Rady)';
      legalNote = 'Akt delegowany (art. 290 TFUE): Komisja uzupełnia lub zmienia inne niż istotne elementy aktu podstawowego po konsultacji z ekspertami państw członkowskich. Parlament Europejski i Rada UE nie mogą wprowadzać poprawek — w okresie kontroli (zwykle 2+2 mies.) mogą wyłącznie wnieść sprzeciw (weto) albo odwołać przekazanie uprawnień.';
    } else if (isCouncilImpl) {
      // EXACT ART. 291 UST. 2 TFUE PATHWAY — COUNCIL IMPLEMENTING ACT (CFSP / sanctions / special cases: NO Comitology, NO Reg. 182/2011, NO 4-week consultations!)
      steps.push(
        {
          idx: 1, n: 'Inicjatywa / wniosek',
          s: 'done',
          meta: 'Rada UE / WPZiB lub KE',
          d: '',
          url: baseCelexUrl || '',
          linkLabel: baseCelexUrl ? 'Akt bazowy' : '',
          ext: true,
        },
        {
          idx: 2, n: 'Przyjęcie przez Radę UE',
          s: isPublished ? 'done' : 'cur',
          meta: 'Art. 291 ust. 2 TFUE (bez komitologii)',
          d: pastDate,
          url: '',
          linkLabel: '',
        },
        {
          idx: 3, n: 'Dz.Urz. UE i stosowanie',
          s: isPublished ? 'done' : 'pend',
          meta: isPublished ? actHuman(s.c).replace(/^(Rozporządzenie|Dyrektywa|Decyzja)\s+/, '') : 'przed publikacją',
          d: isPublished ? pastDate : '',
          url: eurlexUrl,
          linkLabel: eurlexUrl ? 'Dz.Urz. UE' : '',
          ext: true,
        }
      );
      trackTitle = 'Ścieżka aktu wykonawczego Rady UE · art. 291 ust. 2 TFUE (3 etapy · bez komitologii i bez konsultacji 4-tyg.)';
      legalNote = 'Akt wykonawczy Rady UE (art. 291 ust. 2 TFUE): w szczególnie uzasadnionych przypadkach oraz w obszarze wspólnej polityki zagranicznej i bezpieczeństwa (m.in. środki ograniczające/sankcje) uprawnienia wykonawcze wykonuje bezpośrednio Rada Unii Europejskiej — bez komitetu komitologicznego (rozporządzenie 182/2011 dotyczy wyłącznie Komisji) i bez 4-tygodniowych konsultacji publicznych.';
    } else {
      // EXACT ART. 291 TFUE + REG. 182/2011 COMMISSION COMITOLOGY PATHWAY (4 steps — no hardcoded 4-week consultation checkmark!)
      const isComit = !!s.isComit;
      const favVote = /favourable|adoption/i.test(s.op || '');
      const negVote = /unfavourable|negative/i.test(s.op || '');
      const adoptedByKe = !isComit || /adoption/i.test(s.op || '');

      steps.push(
        {
          idx: 1, n: 'Projekt KE',
          s: 'done',
          meta: isComit ? s.c : 'Inicjatywa KE',
          d: isComit ? pastDate : '',
          url: '',
          linkLabel: '',
        },
        {
          idx: 2, n: 'Komitet komitologiczny',
          s: negVote ? 'late' : (isPublished || favVote ? 'done' : 'cur'),
          meta: isComit ? `${s.cm ? 'Komitet ' + s.cm + ' · ' : ''}${comitOpPl(s.op)}` : 'Głosowanie państw UE (27)',
          d: isComit ? pastDate : '',
          url: s.u || '',
          linkLabel: s.u ? 'Karta w Rejestrze' : '',
          ext: true,
        },
        {
          idx: 3, n: 'Przyjęcie przez KE',
          s: isPublished || adoptedByKe ? 'done' : (favVote ? 'cur' : 'pend'),
          meta: isPublished || adoptedByKe ? 'Bez weta merytorycznego PE/Rady' : 'Po opinii komitetu',
          d: isPublished ? pastDate : '',
          url: '',
          linkLabel: '',
        },
        {
          idx: 4, n: 'Dz.Urz. UE i stosowanie',
          s: isPublished ? 'done' : 'pend',
          meta: isPublished ? actHuman(s.c).replace(/^(Rozporządzenie|Dyrektywa|Decyzja)\s+/, '') : 'przed publikacją',
          d: isPublished ? pastDate : '',
          url: eurlexUrl,
          linkLabel: eurlexUrl ? 'Dz.Urz. UE' : '',
          ext: true,
        }
      );
      trackTitle = 'Ścieżka aktu wykonawczego KE · art. 291 TFUE / Komitologia (4 etapy · kontrola państw w komitecie)';
      legalNote = 'Akt wykonawczy Komisji (art. 291 TFUE i rozporządzenie 182/2011): określa jednolite warunki wykonywania prawa UE. Projekt opiniuje komitet przedstawicieli 27 państw członkowskich (procedura sprawdzająca lub doradcza); 4-tygodniowe konsultacje Have Your Say nie są obowiązkowe dla pilnych środków (np. weterynaryjnych ASF) ani decyzji indywidualnych (np. pozwoleń na leki). PE i Rada nie mają tu politycznego weta (wyłącznie kontrola ultra vires).';
    }

    const headerKindLabel = isDel
      ? 'AKT DELEGOWANY UE · ART. 290 TFUE'
      : (isCouncilImpl ? 'AKT WYKONAWCZY RADY UE · ART. 291 UST. 2 TFUE' : 'AKT WYKONAWCZY KE · ART. 291 TFUE (KOMITOLOGIA)');

    return `<div class="view"><div class="wrap">
      <div class="doc-head">
        <a class="back-link" href="#/projekty?scope=sec">← Wróć do aktów delegowanych i wykonawczych UE</a>
        <div class="doc-top-bar">
          <div class="doc-ids">${headerKindLabel} · ${esc(s.cc || s.c)}${s.regId ? ' · REGDEL #' + s.regId : ''}</div>
          <div class="filter-group">
            <button type="button" class="btn sm ${isWatched(uid) ? 'dark' : ''}" data-w="${esc(uid)}" onclick="window.__toggleWatch('${esc(uid)}')">${isWatched(uid) ? 'Obserwowane ✓' : '+ Obserwuj'}</button>
          </div>
        </div>
        ${renderDocTitle(s.t, s.te && s.te !== s.t ? 'EN' : '', s.te && s.te !== s.t ? s.te : '')}

        <div class="sum-cards">
          <div class="scard ${isObjected ? 'warn' : 'accent'}">
            <div class="scard-k">Podstawa w Traktacie</div>
            <div class="scard-v">${isDel ? 'Art. 290 TFUE (delegowany)' : (isCouncilImpl ? 'Art. 291 ust. 2 TFUE (Rada)' : 'Art. 291 TFUE (wykonawczy KE)')}</div>
            <div class="scard-s">${isDel ? 'Prawo sprzeciwu (weta) PE i Rady, bez poprawek' : (isCouncilImpl ? 'Przyjmuje Rada UE — bez komitologii (rozp. 182/2011)' : 'Komitet 27 państw (komitologia), bez weta PE/Rady')}</div>
          </div>
          <div class="scard ${isObjected ? 'warn' : ''}">
            <div class="scard-k">Etap bieżący</div>
            <div class="scard-v">${esc(st.txt)}</div>
            <div class="scard-s">${pastDate ? 'Data etapu: ' + fmt(pastDate) : (planDate ? 'Planowane przyjęcie: ' + fmt(planDate) : 'Rejestr UE')}</div>
          </div>
          <div class="scard">
            <div class="scard-k">${isDel ? 'Okres kontroli PE i Rady' : (isCouncilImpl ? 'Organ przyjmujący' : 'Komitet / organ')}</div>
            <div class="scard-v">${isDel ? esc(s.sc || '2 mies.') : (isCouncilImpl ? 'Rada Unii Europejskiej' : esc(s.cm ? 'Komitet ' + s.cm : 'Komitet komitologiczny'))}</div>
            <div class="scard-s">${isDel ? (s.eg ? `<a href="${esc(egUrl)}" target="_blank" rel="noopener">Grupa ekspertów ${esc(s.eg)} ${ICO_EXT}</a>` : 'Konsultacje z ekspertami krajowymi') : (isCouncilImpl ? 'Uprawnienia wykonawcze Rady (m.in. WPZiB / sankcje)' : (s.u ? `<a href="${esc(s.u)}" target="_blank" rel="noopener">Rejestr Komitologii ${ICO_EXT}</a>` : 'Rozporządzenie (UE) nr 182/2011'))}</div>
          </div>
          <div class="scard">
            <div class="scard-k">${isCouncilImpl ? 'Instytucja / akt bazowy' : 'Jednostka KE / akt bazowy'}</div>
            <div class="scard-v">${isCouncilImpl ? 'Rada Unii Europejskiej' : esc(s.dg ? dgName(s.dg) : 'Komisja Europejska')}</div>
            <div class="scard-s">${parentEu ? `<a href="#/eu/${encodeURIComponent(parentEu.id)}">Akt podstawowy ${esc(parentEu.id)} →</a>` : (baseCelexUrl ? `<a href="${esc(baseCelexUrl)}" target="_blank" rel="noopener">Akt bazowy ${esc(s.base)} ${ICO_EXT}</a>` : esc(s.bCode || s.base || 'Akt podstawowy UE'))}</div>
          </div>
        </div>

        <div class="atoz-card">
          <div class="track-head">
            <span class="track-title eu">${esc(trackTitle)}</span>
            <span class="track-note">${isDel ? 'Rejestr RegDel KE' : (isCouncilImpl ? 'Dziennik Urzędowy UE · EUR-Lex' : 'Rejestr Komitologii / EUR-Lex')}</span>
          </div>
          ${renderStepTrack(steps)}
          <div class="atoz-foot">
            <span><b>Zasada procedury:</b> ${esc(legalNote)}</span>
          </div>
        </div>
      </div>

      <div class="detail-grid">
        <div>
          <section class="dsec">
            <div class="dsec-head"><h2>Przedmiot i kontekst prawny</h2><span class="xs muted">${isDel ? 'RegDel / EUR-Lex' : (isCouncilImpl ? 'Rada UE / EUR-Lex' : 'Komitologia / EUR-Lex')}</span></div>
            ${s.sum
              ? renderDescription(s.sum, regUrl || eurlexUrl, regUrl ? 'Pełna karta w rejestrze RegDel' : 'Tekst w EUR-Lex')
              : renderDescription(`${isDel ? 'Akt delegowany Komisji Europejskiej wydawany na podstawie upoważnienia zawartego w akcie podstawowym (art. 290 TFUE).' : (isCouncilImpl ? 'Akt wykonawczy Rady Unii Europejskiej przyjmowany bezpośrednio przez Radę na podstawie art. 291 ust. 2 TFUE (bez procedury komitologicznej).' : 'Akt wykonawczy Komisji Europejskiej przyjmowany w trybie komitologii (art. 291 TFUE, rozp. 182/2011).')} ${s.bTitle ? 'Akt podstawowy: ' + s.bTitle + '.' : ''}`, regUrl || s.u || eurlexUrl, regUrl ? 'Otwórz w rejestrze RegDel' : (s.u ? 'Otwórz w Rejestrze Komitologii' : 'Otwórz w EUR-Lex'))}
          </section>

          ${ev.length ? `<section class="dsec">
            <div class="dsec-head"><h2>Kluczowe kamienie milowe (RegDel)</h2><span class="mono xs muted">${ev.length} zdarzeń</span></div>
            <div class="doc-list">
              ${ev.map(([dt, tp, , inst]) => `<div class="doc-item" style="cursor:default">
                <div>
                  <div class="doc-item-t">${esc(REGDEL_EV_PL[tp] || tp)}</div>
                  <div class="doc-item-m">${fmt(dt)}${inst ? ' · ' + esc(inst) : ''}</div>
                </div>
                <span class="doc-ext-tag">${esc(tp.replace(/^DA_/, ''))}</span>
              </div>`).join('')}
            </div>
          </section>` : ''}

          <section class="dsec">
            <div class="dsec-head"><h2>Oficjalne dokumenty i rejestry</h2></div>
            <div class="doc-list">
              ${regUrl ? `<a class="doc-item" href="${esc(regUrl)}" target="_blank" rel="noopener">
                <div><div class="doc-item-t">Międzyinstytucjonalny Rejestr Aktów Delegowanych (RegDel #${s.regId})</div><div class="doc-item-m">Komisja Europejska · Parlament Europejski · Rada UE</div></div>
                <span class="doc-ext-tag">RegDel ${ICO_EXT}</span>
              </a>` : ''}
              ${s.u ? `<a class="doc-item" href="${esc(s.u)}" target="_blank" rel="noopener">
                <div><div class="doc-item-t">Dokument ${esc(s.c)} w Rejestrze Komitologii</div><div class="doc-item-m">Komitet ${esc(s.cm || 'KE')} · ${esc(comitOpPl(s.op))}</div></div>
                <span class="doc-ext-tag">Komitologia ${ICO_EXT}</span>
              </a>` : ''}
              ${eurlexUrl ? `<a class="doc-item" href="${esc(eurlexUrl)}" target="_blank" rel="noopener">
                <div><div class="doc-item-t">Opublikowany tekst w Dzienniku Urzędowym UE (${esc(s.c)})</div><div class="doc-item-m">EUR-Lex · wersja polska</div></div>
                <span class="doc-ext-tag">EUR-Lex ${ICO_EXT}</span>
              </a>` : ''}
              ${egUrl ? `<a class="doc-item" href="${esc(egUrl)}" target="_blank" rel="noopener">
                <div><div class="doc-item-t">Grupa ekspertów Komisji (${esc(s.eg)})</div><div class="doc-item-m">Rejestr grup ekspertów KE · konsultacje przed przyjęciem</div></div>
                <span class="doc-ext-tag">Eksperci ${ICO_EXT}</span>
              </a>` : ''}
            </div>
          </section>
        </div>

        <aside>
          <div class="side-card">
            <h3>Akt podstawowy (delegacja uprawnień)</h3>
            ${parentEu ? `<div class="doc-list"><a class="doc-item" style="padding:10px 12px" href="#/eu/${encodeURIComponent(parentEu.id)}">
              <div><div class="doc-item-t xs"><b style="color:var(--brand)">UE · ${esc(parentEu.id)}</b>${parentEu.act ? ' · ' + esc(parentEu.act) : ''}</div><div class="doc-item-m">${esc(trunc(parentEu.t, 90))}</div></div>
              <span class="muted">→</span>
            </a></div>`
            : `<p class="xs muted" style="margin:0">${esc(s.bTitle || s.base || 'Akt podstawowy UE')}${baseCelexUrl ? ` <br><a class="ext-link" href="${esc(baseCelexUrl)}" target="_blank" rel="noopener">Otwórz akt bazowy w EUR-Lex ${ICO_EXT}</a>` : ''}</p>`}
          </div>

          <div class="side-card subtle">
            <h3>Oznaczenia w rejestrach</h3>
            <div class="kv-list">
              <div class="kv-row"><span class="k">Typ aktu</span><span class="v">${isDel ? 'Delegowany (art. 290)' : (isCouncilImpl ? 'Wykonawczy Rady (art. 291 ust. 2)' : 'Wykonawczy KE (art. 291)')}</span></div>
              ${s.cc ? `<div class="kv-row"><span class="k">Sygnatura KE</span><span class="v">${esc(s.cc)}</span></div>` : ''}
              ${/^3\d{4}[RLD]/.test(s.c || '') ? `<div class="kv-row"><span class="k">CELEX</span><span class="v">${esc(s.c)}</span></div>` : ''}
              ${s.regId ? `<div class="kv-row"><span class="k">RegDel ID</span><span class="v">#${s.regId}</span></div>` : ''}
              ${s.cm ? `<div class="kv-row"><span class="k">Kod komitetu</span><span class="v">${esc(s.cm)}</span></div>` : ''}
              ${s.bCode ? `<div class="kv-row"><span class="k">Akt bazowy</span><span class="v">${esc(s.bCode)}</span></div>` : ''}
            </div>
          </div>
        </aside>
      </div>
    </div></div>`;
  }

  /* Enhanced Live HowTheyVote card rendered in right sidebar: 27 EU Member States grid + Poland highlight + EP groups */
  const voteCache = new Map();
  async function loadLiveVotesSidebar(procId) {
    const slot = $('#eu-side-vote');
    if (!slot) return;
    if (voteCache.has(procId)) { slot.innerHTML = voteCache.get(procId); return; }
    const q = procId.replace(/\/([A-Z]+)$/, '($1)');
    try {
      const r1 = await fetchTimeout(`https://howtheyvote.eu/api/votes?q=${encodeURIComponent(q)}&page_size=5`, 7000);
      if (!r1.ok) return;
      const j1 = await r1.json();
      const main = (j1.results || []).find(v => v.is_main) || (j1.results || [])[0];
      if (!main) { voteCache.set(procId, ''); return; }
      const r2 = await fetchTimeout(`https://howtheyvote.eu/api/votes/${main.id}`, 7000);
      if (!r2.ok) return;
      const d = await r2.json();

      // Overall Parliament totals
      const allTot = d.stats?.total || { FOR: 0, AGAINST: 0, ABSTENTION: 0, DID_NOT_VOTE: 0 };

      // Polish MEPs by national party
      const pl = (d.member_votes || []).filter(v => v.member?.country?.code === 'POL');
      const plTot = { FOR: 0, AGAINST: 0, ABSTENTION: 0, DID_NOT_VOTE: 0 };
      const byP = {};
      for (const v of pl) {
        const pos = v.position || 'DID_NOT_VOTE';
        plTot[pos] = (plTot[pos] || 0) + 1;
        const p = v.member?.national_party?.short_label || v.member?.national_party?.label || v.member?.group?.short_label || 'Inni';
        if (!byP[p]) byP[p] = { party: p, FOR: 0, AGAINST: 0, ABSTENTION: 0 };
        if (byP[p][pos] != null) byP[p][pos]++;
      }
      const parties = Object.values(byP).sort((a, b) => (b.FOR + b.AGAINST + b.ABSTENTION) - (a.FOR + a.AGAINST + a.ABSTENTION));

      // 27 EU Member States grid (sort PL first, then by MEP count desc)
      const countries = (d.stats?.by_country || []).map(c => {
        const iso = (c.country?.iso_alpha_2 || '').toUpperCase();
        const st = c.stats || {};
        const f = st.FOR || 0, a = st.AGAINST || 0, ab = st.ABSTENTION || 0;
        const active = f + a + ab;
        let cls = 'none';
        if (active > 0) {
          if (f / active >= 0.6) cls = 'for';
          else if (a / active >= 0.6) cls = 'against';
          else cls = 'split';
        }
        return { iso, name: EU_COUNTRY_PL[iso] || c.country?.label || iso, f, a, ab, total: active + (st.DID_NOT_VOTE || 0), cls };
      }).filter(c => c.iso);
      countries.sort((x, y) => (y.iso === 'PL' ? 1 : 0) - (x.iso === 'PL' ? 1 : 0) || y.total - x.total);

      const cntFor = countries.filter(c => c.cls === 'for').length;
      const cntAgainst = countries.filter(c => c.cls === 'against').length;
      const cntSplit = countries.filter(c => c.cls === 'split').length;

      const countryGridHtml = countries.length ? `
        <div class="vote-pl-pill">
          <span><b>Polska (PE):</b></span>
          <span class="mono xs"><b style="color:var(--green)">${plTot.FOR} za</b> · <b style="color:var(--red)">${plTot.AGAINST} przeciw</b>${plTot.ABSTENTION ? ' · ' + plTot.ABSTENTION + ' wstrz.' : ''}</span>
        </div>
        <div class="cgrid-head">
          <span>Głosy wg 27 państw UE</span>
          <span>${cntFor} za${cntAgainst ? ' · ' + cntAgainst + ' przeciw' : ''}${cntSplit ? ' · ' + cntSplit + ' podział' : ''}</span>
        </div>
        <div class="cgrid">
          ${countries.map(c => `<span class="ctile ${c.cls} ${c.iso === 'PL' ? 'is-pl' : ''}" title="${esc(c.name)} (${esc(c.iso)}): ${c.f} za, ${c.a} przeciw, ${c.ab} wstrzymali się">${esc(c.iso)}</span>`).join('')}
        </div>
        <div class="cgrid-leg">
          <span><i style="background:#1C7C54"></i>Większość za</span>
          <span><i style="background:#C04A38"></i>Przeciw</span>
          <span><i style="background:#D99026"></i>Podział</span>
        </div>
        <div class="xs muted mt-1" style="line-height:1.4">Rozkład europosłów z 27 państw (najedź na kod kraju). Rządy w Radzie UE głosują jawnie dopiero przy formalnym przyjęciu aktu.</div>` : '';

      // EP political groups mini-bars
      const groups = (d.stats?.by_group || []).map(g => {
        const st = g.stats || {};
        const f = st.FOR || 0, a = st.AGAINST || 0, ab = st.ABSTENTION || 0;
        const act = f + a + ab || 1;
        return { code: g.group?.short_label || g.group?.code || '?', f, a, ab, act, sum: f + a + ab };
      }).filter(g => g.sum > 0).sort((x, y) => y.sum - x.sum);

      const groupsHtml = groups.length ? `<details class="cmt-details">
        <summary>Frakcje w Parlamencie Europejskim (${groups.length})</summary>
        <div class="mt-1">${groups.map(g => `<div class="grp-row">
          <span class="mono" style="font-weight:700">${esc(g.code)}</span>
          <span class="grp-bar">
            <span style="width:${((g.f / g.act) * 100).toFixed(0)}%;background:var(--green)"></span>
            <span style="width:${((g.a / g.act) * 100).toFixed(0)}%;background:var(--red)"></span>
            <span style="width:${((g.ab / g.act) * 100).toFixed(0)}%;background:#D99026"></span>
          </span>
          <span class="mono xs muted">${g.f}/${g.a}</span>
        </div>`).join('')}</div>
      </details>` : '';

      const partiesHtml = parties.length ? `<details class="cmt-details">
        <summary>Polscy europosłowie według partii (${parties.length})</summary>
        <div class="kv-list mt-1">${parties.map(p => `<div class="kv-row" style="padding-bottom:4px">
          <span class="k" style="color:var(--ink)"><b>${esc(p.party)}</b></span>
          <span class="v xs"><span style="color:var(--green)">+${p.FOR}</span> / <span style="color:var(--red)">-${p.AGAINST}</span>${p.ABSTENTION ? ' / ~' + p.ABSTENTION : ''}</span>
        </div>`).join('')}</div>
      </details>` : '';

      const useTotal = (allTot.FOR + allTot.AGAINST + allTot.ABSTENTION) > 0;
      const html = renderVoteCardHTML({
        title: useTotal ? `Głosowanie w PE (27 państw)` : `Głosowanie w PE (Polska · ${pl.length})`,
        date: (d.timestamp || '').slice(0, 10),
        yes: useTotal ? allTot.FOR : plTot.FOR,
        no: useTotal ? allTot.AGAINST : plTot.AGAINST,
        abstain: useTotal ? allTot.ABSTENTION : plTot.ABSTENTION,
        notPart: useTotal ? allTot.DID_NOT_VOTE : plTot.DID_NOT_VOTE,
        extUrl: `https://howtheyvote.eu/votes/${d.id}`, extLabel: 'HowTheyVote',
        detailsHtml: countryGridHtml + partiesHtml + groupsHtml,
      });
      voteCache.set(procId, html);
      const curSlot = $('#eu-side-vote');
      if (curSlot) curSlot.innerHTML = html;
    } catch { /* quietly omit if offline */ }
  }

  /* ---------- VIEW 4: SEJM BILL / RESOLUTION DETAIL (#/sejm/:num) — 0ms SNAPSHOT + RELIABLE OFFICIAL LINKS ---------- */
  function buildPolishSteps({ x, sn, isGov, pk, ini, linkedWp, sejmUrl }) {
    const hasDU = !!(x.du);
    const isMP = !!(x.eli && x.eli.startsWith('MP/'));
    const pubName = isMP ? 'Monitor Polski' : 'Dziennik Ustaw';
    const pubShort = isMP ? 'M.P.' : 'Dz.U.';
    const dzuPage = dzuUrl(x.eli);
    const printUrl = sejmPrintUrl(x.n);
    const stopped = sejmStoppedReason(x, sn);

    if (!pk.isBill) {
      // Non-bill Sejm matters (uchwała, informacja, lista kandydatów, sprawozdanie, wniosek) NEVER go to Senat, Prezydent, or Dz.U.!
      const isUchwala = (x.typ || '').toLowerCase().includes('uchwał') || /^uchwała sejmu\b/i.test(x.t || '');
      const steps = [
        { idx: 1, n: ini.step1, s: 'done', meta: printUrl ? `Druk ${x.n}` : `Sprawa ${x.n}`, d: x.d, url: printUrl || sejmUrl, linkLabel: printUrl ? `Druk ${x.n}` : 'Sejm.gov.pl', ext: true },
        { idx: 2, n: isUchwala ? 'Uchwała Sejmu' : 'Rozpatrzenie w Sejmie', s: stopped ? 'na' : (x.p || hasDU ? 'done' : 'cur'), meta: stopped || (x.p || hasDU ? (isUchwala ? 'Uchwała podjęta' : 'Zakończono') : 'Prace w Sejmie'), d: x.cd || sn?.ld || '', url: sejmUrl, linkLabel: 'Sejm.gov.pl', ext: true },
      ];
      if (hasDU && isMP) {
        steps.push({ idx: 3, n: 'Monitor Polski', s: 'done', meta: x.du, d: x.prom || '', url: dzuPage, linkLabel: dzuPage ? 'M.P. (RCL)' : '', ext: true });
      }
      return { pingPong: false, stopped, steps };
    }

    const isBudget = !!pk.isBudget;
    const hasSen = !!sn?.sen;
    const senPos = sn?.senPos || '';
    const hasSenBack = !!sn?.senBack;
    const senDone = !!(sn?.senDone || sn?.toPrez || sn?.prez || hasDU);
    const pingPong = !stopped && !!(hasSenBack && !senDone);
    const inSen = !stopped && !!(sn?.inSen || (hasSen && !hasSenBack && !senDone));
    const prezDone = !!(sn?.prez || hasDU);
    const veto = !!sn?.veto;
    const senRejected = /odrzucił/i.test(senPos);
    const pLink = prezTextLink(x, sn, sejmUrl);
    const senPrintUrl = sn?.senPr ? sejmPrintUrl(sn.senPr) : '';
    const senUrl = senPrintUrl || ((hasSen || inSen) ? sejmUrl : '');
    const senLabel = senPrintUrl ? 'Uchwała Senatu' : ((hasSen || inSen) ? 'Przebieg Sejm' : '');

    const steps = [];
    if (isGov) {
      steps.push({
        idx: 1, n: 'Wykaz RM', s: 'done',
        meta: linkedWp ? linkedWp.n : 'Projekt rządu',
        d: linkedWp?.d || '',
        url: linkedWp ? '#/wp/' + encodeURIComponent(linkedWp.n) : '',
        linkLabel: linkedWp ? linkedWp.n : '',
      });
      steps.push({
        idx: 2, n: 'Konsultacje i RCL', s: 'done',
        meta: sn?.rcl || 'RCL',
        url: sn?.rclU || (linkedWp ? rclSearchUrl(linkedWp.n) : ''),
        linkLabel: (sn?.rclU || linkedWp) ? 'RCL' : '',
        ext: true,
      });
    } else {
      steps.push({
        idx: 1, n: ini.step1, s: 'done',
        meta: printUrl ? `Druk ${x.n}` : `Sprawa ${x.n}`, d: x.d,
        url: printUrl || sejmUrl,
        linkLabel: printUrl ? `Druk ${x.n}` : 'Sejm.gov.pl', ext: true,
      });
    }
    const b = steps.length;
    steps.push({
      idx: b + 1, n: 'Sejm',
      s: stopped ? 'na' : (pingPong ? 'amend' : (hasSen || inSen || senDone || x.p ? 'done' : 'cur')),
      meta: stopped || (pingPong ? (senRejected ? 'Weto Senatu w Sejmie' : 'Poprawki Senatu w Sejmie') : (x.p || hasSen || inSen || senDone ? 'Uchwalona' : 'Prace w Sejmie')),
      d: x.cd || sn?.ld || x.d,
      url: sejmUrl,
      linkLabel: 'Przebieg Sejm',
      ext: true,
    });
    steps.push({
      idx: b + 2, n: 'Senat',
      s: stopped ? 'na' : (pingPong ? 'sen-back' : (senDone ? 'done' : (inSen ? 'cur' : 'pend'))),
      meta: stopped ? 'nie dotyczy' : (pingPong
        ? (senRejected ? 'Odrzucił ustawę' : 'Wprowadził poprawki')
        : (hasSenBack ? 'Poprawki rozpatrzone' : (/nie wniósł/i.test(senPos) ? 'Bez poprawek' : (inSen ? 'W Senacie' : (senDone ? 'Zakończony' : (isBudget ? 'termin 20 dni (art. 223)' : 'oczekuje')))))),
      d: stopped ? '' : (sn?.sen || ''),
      url: stopped ? '' : senUrl,
      linkLabel: stopped ? '' : senLabel,
      ext: true,
    });
    steps.push({
      idx: b + 3, n: 'Prezydent',
      s: stopped ? 'na' : (veto ? 'late' : (prezDone ? 'done' : (senDone && !prezDone ? 'cur' : 'pend'))),
      meta: stopped ? 'nie dotyczy' : (veto ? 'Weto / skier. do TK' : (prezDone ? 'Podpisana' : (isBudget ? ((sn?.toPrez || senDone) ? 'Podpis 7 dni / TK (art. 224)' : 'bez prawa weta (art. 224)') : (sn?.toPrez || (senDone && !prezDone) ? 'Czeka na podpis' : 'oczekuje')))),
      d: stopped ? '' : (sn?.prez || sn?.toPrez || ''),
      url: (!stopped && (prezDone || sn?.toPrez || veto || senDone)) ? pLink.url : '',
      linkLabel: (!stopped && (prezDone || sn?.toPrez || veto || senDone)) ? pLink.label : '',
      ext: true,
    });
    steps.push({
      idx: b + 4, n: pubName,
      s: stopped ? 'na' : (hasDU ? 'done' : 'pend'),
      meta: stopped ? 'nie dotyczy' : (x.du || 'przed publikacją'),
      d: stopped ? '' : (x.prom || ''),
      url: stopped ? '' : dzuPage,
      linkLabel: (!stopped && dzuPage) ? `${pubShort} (RCL)` : '',
      ext: true,
    });
    return { pingPong, stopped, steps };
  }

  function vSejm(numEnc) {
    const num = decodeURIComponent(numEnc || '');
    const x = sjByNum.get(num);
    if (!x) return `<div class="wrap-narrow"><div class="page-head"><a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a><h1>Nie znaleziono druku ${esc(num)}</h1></div></div>`;

    const uid = 'sejm:' + x.n;
    const ini = INI_PL[x.ini] || INI_PL.i;
    const isGov = x.ini === 'r';
    const pk = polishActKind(x);
    const isMP = !!(x.eli && x.eli.startsWith('MP/'));
    const pubName = isMP ? 'Monitor Polski' : 'Dziennik Ustaw';
    const pubLoc = isMP ? 'Monitorze Polskim' : 'Dzienniku Ustaw';
    const pubShort = isMP ? 'M.P.' : 'Dz.U.';
    const pubHost = isMP ? 'monitorpolski.gov.pl' : 'dziennikustaw.gov.pl';
    const sejmUrl = `https://www.sejm.gov.pl/Sejm10.nsf/PrzebiegProc.xsp?nr=${encodeURIComponent(x.n)}`;
    const printUrl = sejmPrintUrl(x.n);
    const dzuPage = dzuUrl(x.eli);
    const dzuPdf = dzuPdfUrl(x.eli);
    const linkedEu = (x.eu || []).map(id => euById.get(id)).filter(Boolean);
    const linkedWp = x.wp ? wpByNum.get(x.wp) : null;
    const sn = x.sn || null;
    const st = sejmStatus(x);
    const initPassedUrl = sn?.t3 ? sejmPassedActUrl(x.n, sn.t3) : '';
    const initSenPrUrl = sn?.senPr ? sejmPrintUrl(sn.senPr) : '';

    const { pingPong, stopped: stoppedInit, steps: initSteps } = buildPolishSteps({ x, sn, isGov, pk, ini, linkedWp, sejmUrl });
    const initCurName = x.du ? `Ogłoszono · ${x.du}` : (stoppedInit || (pingPong ? 'Poprawki Senatu w Sejmie' : (sn?.ls || st.txt)));
    const initDesc = sn?.desc
      ? renderDescription(sn.desc, sejmUrl, 'Pełna karta na sejm.gov.pl')
      : `<p class="small" style="margin:0;color:var(--ink-2)">Oficjalny dokument Sejmu X kadencji (${esc(x.typ || 'projekt ustawy')}, ${printUrl ? 'druk' : 'sprawa'} nr ${esc(x.n)}), złożony ${fmt(x.d)}. Pełna treść i dokumentacja znajdują się w oficjalnych rejestrach Sejmu poniżej.</p>`;

    const initVoteHtml = sn?.v ? renderVoteCardHTML({
      title: `Głosowanie w Sejmie (nr ${sn.v.num})`,
      date: sn.v.d || x.cd,
      yes: sn.v.y, no: sn.v.n, abstain: sn.v.a, notPart: sn.v.np,
      extUrl: sejmUrl, extLabel: 'Sejm.gov.pl',
      detailsHtml: `<div class="xs muted mt-1">Posiedzenie nr ${sn.v.sit} · głosowanie nad całością / kluczowe</div>`,
    }) : '';

    const initDocsHtml = `<div class="doc-list">
      ${printUrl ? `<a class="doc-item" href="${esc(printUrl)}" target="_blank" rel="noopener">
        <div><div class="doc-item-t">Druk sejmowy nr ${esc(x.n)} (karta druku i pliki PDF)</div><div class="doc-item-m">Oficjalny tekst, uzasadnienie i załączniki · sejm.gov.pl</div></div>
        <span class="doc-ext-tag">Druk ${ICO_EXT}</span>
      </a>` : ''}
      ${initPassedUrl ? `<a class="doc-item" href="${esc(initPassedUrl)}" target="_blank" rel="noopener">
        <div><div class="doc-item-t">Tekst ustawy przekazany do Senatu / Prezydenta (po III czytaniu)</div><div class="doc-item-m">Oficjalny tekst uchwalony przez Sejm RP · orka.sejm.gov.pl</div></div>
        <span class="doc-ext-tag">Tekst ${ICO_EXT}</span>
      </a>` : ''}
      ${initSenPrUrl ? `<a class="doc-item" href="${esc(initSenPrUrl)}" target="_blank" rel="noopener">
        <div><div class="doc-item-t">Stanowisko / uchwała Senatu (Druk nr ${esc(sn.senPr)})</div><div class="doc-item-m">Karta druku i plik PDF ze stanowiskiem Senatu RP · sejm.gov.pl</div></div>
        <span class="doc-ext-tag">Senat ${ICO_EXT}</span>
      </a>` : ''}
      ${sn?.rclU ? `<a class="doc-item" href="${esc(sn.rclU)}" target="_blank" rel="noopener">
        <div><div class="doc-item-t">Dokumentacja rządowa i konsultacje w RCL (${esc(sn.rcl || 'RCL')})</div><div class="doc-item-m">Rządowy Proces Legislacyjny · OSR i uwagi</div></div>
        <span class="doc-ext-tag">RCL ${ICO_EXT}</span>
      </a>` : ''}
      ${dzuPage ? `<a class="doc-item" href="${esc(dzuPage)}" target="_blank" rel="noopener">
        <div><div class="doc-item-t">Ogłoszony tekst w ${esc(pubLoc)} (${esc(x.du)})</div><div class="doc-item-m">Oficjalna strona RCL · ${esc(pubHost)}</div></div>
        <span class="doc-ext-tag">${esc(pubShort)} ${ICO_EXT}</span>
      </a>` : ''}
      ${dzuPdf ? `<a class="doc-item" href="${esc(dzuPdf)}" target="_blank" rel="noopener">
        <div><div class="doc-item-t">Ogłoszony tekst — plik PDF (${esc(x.du)})</div><div class="doc-item-m">Bezpośredni plik PDF z ${esc(pubHost)}</div></div>
        <span class="doc-ext-tag">PDF ${esc(pubShort)} ${ICO_EXT}</span>
      </a>` : ''}
      <a class="doc-item" href="${esc(sejmUrl)}" target="_blank" rel="noopener">
        <div><div class="doc-item-t">Karta procesu na sejm.gov.pl</div><div class="doc-item-m">Sejm X kadencji · ${printUrl ? 'Druk' : 'Sprawa'} nr ${esc(x.n)}</div></div>
        <span class="doc-ext-tag">Sejm.gov.pl ${ICO_EXT}</span>
      </a>
    </div>`;

    const icsEvents = [];
    if (x.eif && x.eif >= TODAY) icsEvents.push({ d: x.eif, t: `Wejście w życie (${x.du || 'Druk ' + x.n}): ${x.t.slice(0, 100)}`, u: dzuPage || sejmUrl });
    window.__docICS = icsEvents;

    // Quiet background live hydration (8s timeout, safe against HTTP 204, bez druku -z, and invalid committeeCode="Sejm", NEVER hangs!)
    setTimeout(async () => {
      try {
        const [procRes, printRes] = await Promise.all([
          fetchTimeout(`https://api.sejm.gov.pl/sejm/term10/processes/${encodeURIComponent(x.n)}`, 8000),
          printUrl ? fetchTimeout(`https://api.sejm.gov.pl/sejm/term10/prints/${encodeURIComponent(x.n)}`, 8000).catch(() => null) : Promise.resolve(null),
        ]);
        if (!procRes.ok || procRes.status === 204) throw new Error('HTTP ' + procRes.status);
        const d = await procRes.json();
        const pr = (printRes && printRes.ok && printRes.status !== 204) ? await printRes.json().catch(() => null) : null;

        const flat = [];
        const cmtCodes = new Set();
        const reports = [];
        let lastVote = null;
        let textAfter3 = sn?.t3 || '';
        let senPrint = sn?.senPr || '';
        for (const stg of d.stages || []) {
          if (stg.committeeCode && stg.committeeCode !== 'Sejm') cmtCodes.add(stg.committeeCode);
          if (stg.textAfter3) textAfter3 = stg.textAfter3;
          if (/Stanowisko Senatu/i.test(stg.stageName || '') && stg.printNumber) senPrint = String(stg.printNumber);
          if (stg.reportFile) reports.push({ num: stg.printNumber || '', file: stg.reportFile, name: stg.stageName || 'Sprawozdanie komisji', date: stg.date || '' });
          if (stg.date) flat.push([stg.date, stg.stageName || '', stg.decision || '', stg.position || '']);
          if (stg.voting) lastVote = stg.voting;
          for (const ch of stg.children || []) {
            if (ch.committeeCode && ch.committeeCode !== 'Sejm') cmtCodes.add(ch.committeeCode);
            if (ch.reportFile) reports.push({ num: ch.printNumber || '', file: ch.reportFile, name: ch.stageName || 'Sprawozdanie komisji', date: ch.date || stg.date || '' });
            if (ch.date || stg.date) flat.push([ch.date || stg.date, ch.stageName || stg.stageName || '', ch.decision || '', ch.position || '']);
            if (ch.voting) lastVote = ch.voting;
          }
        }

        const find = rx => flat.find(([, nm]) => rx.test(nm));
        const findLast = rx => [...flat].reverse().find(([, nm]) => rx.test(nm));
        const st3rd = flat.find(([, nm, dec]) => /III czytanie/i.test(nm) && /uchwalono/i.test(dec || ''));
        const stSen = find(/Stanowisko Senatu|przekazano Senatowi/i);
        const senPos = stSen ? (stSen[3] || '') : '';
        const senAmended = !!(stSen && /wniósł poprawk|odrzucił/i.test(senPos));
        const senNoAmend = !!(stSen && /nie wniósł poprawek/i.test(senPos));
        const stSenWork = findLast(/komisjach nad stanowiskiem Senatu|stanowiska Senatu|uchwałą Senatu|poprawk.*Senat/i);
        const stSenVote = findLast(/Rozpatrywanie na forum Sejmu stanowiska Senatu/i);
        const stSenBackDate = (senAmended && stSen[0]) || (stSenWork && stSenWork[0]) || (stSenVote && stSenVote[0]) || '';
        const stSenDone = !!(find(/przekazano Prezydentowi|Prezydent podpisał|Prezydent skierował|weto/i) || senNoAmend || (stSenVote && /przyjęto|odrzucono|uchwalono/i.test(stSenVote[2] || '')));
        const stInSen = !!(st3rd && !stSen && !stSenDone && !x.eli && pk.isBill);
        const stPrez = findLast(/Prezydent podpisał|Prezydent skierował|weto|odmówił podpisania/i);
        const stToPrez = find(/przekazano Prezydentowi/i);
        const liveSn = {
          desc: d.description || sn?.desc || '',
          rcl: d.rclNum || sn?.rcl || '',
          rclU: d.rclLink || sn?.rclU || '',
          t3: textAfter3,
          senPr: senPrint,
          ld: flat.length ? flat[flat.length - 1][0] : (x.cd || x.d),
          ls: flat.length ? flat[flat.length - 1][1] : '',
          dec: flat.length ? (flat[flat.length - 1][2] || flat[flat.length - 1][3] || '') : '',
          sen: stSen ? stSen[0] : '',
          senPos,
          inSen: stInSen ? 1 : 0,
          senBack: stSenBackDate,
          senDone: stSenDone ? 1 : 0,
          toPrez: stToPrez ? stToPrez[0] : '',
          prez: stPrez ? stPrez[0] : '',
          veto: find(/weto|odmówił podpisania|Trybunału Konstytucyjnego/i) ? 1 : 0,
        };

        const built = buildPolishSteps({ x, sn: liveSn, isGov, pk, ini, linkedWp, sejmUrl });
        if ($('#sejm-pipe')) $('#sejm-pipe').innerHTML = renderStepTrack(built.steps);
        const curName = x.du ? `Ogłoszono · ${x.du}` : (built.stopped || (built.pingPong ? 'Poprawki Senatu w Sejmie' : (liveSn.ls || st.txt)));
        if ($('#sj-stage-v')) $('#sj-stage-v').textContent = curName;
        if ($('#sj-stage-s')) $('#sj-stage-s').textContent = liveSn.ld ? `Ostatni ruch: ${fmt(liveSn.ld)}` : `Wpływ: ${fmt(x.d)}`;
        if ($('#sj-foot')) $('#sj-foot').innerHTML = `<span><b>Aktualny stan:</b> ${esc(curName)}${liveSn.dec ? ' · ' + esc(liveSn.dec) : ''}.</span>${built.pingPong ? '<span class="pingpong-note">↩ Ustawa była w Senacie i wróciła do Sejmu z poprawkami</span>' : ''}`;
        if (liveSn.desc && $('#sj-desc')) $('#sj-desc').innerHTML = renderDescription(liveSn.desc, sejmUrl, 'Pełna karta na sejm.gov.pl');
        if (liveSn.rcl && $('#sj-rcl-row')) { $('#sj-rcl-row').classList.remove('hide'); $('#sj-rcl-v').textContent = liveSn.rcl; }

        if (lastVote && $('#sj-side-vote')) {
          $('#sj-side-vote').innerHTML = renderVoteCardHTML({
            title: `Głosowanie w Sejmie (nr ${lastVote.votingNumber || ''})`,
            date: (lastVote.date || '').slice(0, 10),
            yes: lastVote.yes, no: lastVote.no, abstain: lastVote.abstain, notPart: lastVote.notParticipating,
            extUrl: sejmUrl, extLabel: 'Sejm.gov.pl',
            detailsHtml: `<div class="xs muted mt-1">Posiedzenie nr ${lastVote.sitting || ''}${lastVote.topic ? ' · ' + esc(lastVote.topic) : ''}</div>`,
          });
        }

        if ($('#sj-docs')) {
          const docItems = [];
          if (printUrl) {
            const atts = Array.isArray(pr?.attachments) && pr.attachments.length ? pr.attachments : [];
            const attSummary = atts.length
              ? `Pliki na sejm.gov.pl: ${atts.slice(0, 3).join(', ')}${atts.length > 3 ? ` (+${atts.length - 3})` : ''}`
              : 'Oficjalny tekst, uzasadnienie i załączniki · sejm.gov.pl';
            docItems.push(`<a class="doc-item" href="${esc(printUrl)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Druk sejmowy nr ${esc(x.n)} (karta druku i pliki PDF)</div><div class="doc-item-m">${esc(attSummary)}</div></div>
              <span class="doc-ext-tag">Druk ${ICO_EXT}</span>
            </a>`);
          }
          const livePassedUrl = liveSn.t3 ? sejmPassedActUrl(x.n, liveSn.t3) : '';
          if (livePassedUrl) {
            docItems.push(`<a class="doc-item" href="${esc(livePassedUrl)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Tekst ustawy przekazany do Senatu / Prezydenta (po III czytaniu)</div><div class="doc-item-m">Oficjalny tekst uchwalony przez Sejm RP · orka.sejm.gov.pl</div></div>
              <span class="doc-ext-tag">Tekst ${ICO_EXT}</span>
            </a>`);
          }
          const liveSenPrUrl = liveSn.senPr ? sejmPrintUrl(liveSn.senPr) : '';
          if (liveSenPrUrl) {
            docItems.push(`<a class="doc-item" href="${esc(liveSenPrUrl)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Stanowisko / uchwała Senatu (Druk nr ${esc(liveSn.senPr)})</div><div class="doc-item-m">Karta druku i plik PDF ze stanowiskiem Senatu RP · sejm.gov.pl</div></div>
              <span class="doc-ext-tag">Senat ${ICO_EXT}</span>
            </a>`);
          }
          const seenRep = new Set();
          for (const rep of reports) {
            const repPrintUrl = rep.num ? sejmPrintUrl(rep.num) : '';
            const repUrl = repPrintUrl || sejmUrl;
            const repKey = rep.num ? `pr:${rep.num}` : rep.file;
            if (seenRep.has(repKey)) continue;
            seenRep.add(repKey);
            docItems.push(`<a class="doc-item" href="${esc(repUrl)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">${esc(rep.name)}${rep.num ? ' · Druk nr ' + esc(rep.num) : ''}</div><div class="doc-item-m">Sprawozdanie komisji na sejm.gov.pl${rep.date ? ' · ' + fmt(rep.date) : ''}</div></div>
              <span class="doc-ext-tag">${repPrintUrl ? 'Druk' : 'Sejm'} ${ICO_EXT}</span>
            </a>`);
          }
          if (liveSn.rclU) {
            docItems.push(`<a class="doc-item" href="${esc(liveSn.rclU)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Dokumentacja rządowa i konsultacje w RCL (${esc(liveSn.rcl || 'RCL')})</div><div class="doc-item-m">Rządowy Proces Legislacyjny · OSR i uwagi</div></div>
              <span class="doc-ext-tag">RCL ${ICO_EXT}</span>
            </a>`);
          }
          if (dzuPage) {
            docItems.push(`<a class="doc-item" href="${esc(dzuPage)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Ogłoszony tekst w ${esc(pubLoc)} (${esc(x.du)})</div><div class="doc-item-m">Oficjalna strona RCL · ${esc(pubHost)}</div></div>
              <span class="doc-ext-tag">${esc(pubShort)} ${ICO_EXT}</span>
            </a>`);
          }
          if (dzuPdf) {
            docItems.push(`<a class="doc-item" href="${esc(dzuPdf)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Ogłoszony tekst — plik PDF (${esc(x.du)})</div><div class="doc-item-m">Bezpośredni plik PDF z ${esc(pubHost)}</div></div>
              <span class="doc-ext-tag">PDF ${esc(pubShort)} ${ICO_EXT}</span>
            </a>`);
          }
          docItems.push(`<a class="doc-item" href="${esc(sejmUrl)}" target="_blank" rel="noopener">
            <div><div class="doc-item-t">Karta procesu na sejm.gov.pl</div><div class="doc-item-m">Sejm X kadencji · ${printUrl ? 'Druk' : 'Sprawa'} nr ${esc(x.n)}</div></div>
            <span class="doc-ext-tag">Sejm.gov.pl ${ICO_EXT}</span>
          </a>`);
          $('#sj-docs').innerHTML = `<div class="doc-list">${docItems.join('')}</div>`;
        }

        const cmtWrap = $('#sj-cmts');
        if (cmtWrap) {
          const codes = [...cmtCodes].slice(0, 4);
          if (!codes.length) {
            cmtWrap.innerHTML = `<p class="small muted" style="margin:0">Projekt rozpatrywany jest bezpośrednio na posiedzeniu plenarnym Sejmu (bez skierowania do komisji wiodącej).</p>`;
          } else {
            const cmts = await Promise.all(codes.map(c => fetchTimeout(`https://api.sejm.gov.pl/sejm/term10/committees/${c}`, 7000)
              .then(r => (r.ok && r.status !== 204) ? r.json() : null).catch(() => null)));
            const okCmts = cmts.filter(Boolean);
            if (okCmts.length && $('#sj-who-v')) $('#sj-who-v').textContent = okCmts[0].name;
            cmtWrap.innerHTML = okCmts.length ? okCmts.map(c => {
              const members = c.members || [];
              const chair = members.find(m => (m.function || '').toLowerCase() === 'przewodniczący');
              const deputies = members.filter(m => (m.function || '').toLowerCase().includes('zastępca'));
              const phone = (c.phone || '').split(',')[0].trim();
              return `<div class="cmt-card">
                <div class="row-between"><div class="cmt-name">${esc(c.name)}</div><span class="mono xs muted">${esc(c.code)}</span></div>
                <div class="cmt-meta">
                  ${chair ? `<span><b>Przewodniczący:</b> ${esc(chair.lastFirstName || (chair.firstName + ' ' + chair.lastName))} <span class="muted">(${esc(chair.club || '')})</span></span>` : ''}
                  ${phone ? `<span><b>Sekretariat:</b> <a class="ext-link mono" href="tel:${esc(phone.replace(/[^\d+]/g, ''))}">${esc(phone)}</a></span>` : ''}
                  <span class="muted">Członków: ${members.length}</span>
                </div>
                ${deputies.length ? `<details class="cmt-details">
                  <summary>Prezydium i zastępcy przewodniczącego (${deputies.length})</summary>
                  <ul class="cmt-members">${deputies.map(m => `<li>${esc(m.lastFirstName || (m.firstName + ' ' + m.lastName))} <span class="muted">(${esc(m.club || '')}) · ${esc(m.function || '')}</span></li>`).join('')}</ul>
                </details>` : ''}
              </div>`;
            }).join('') : `<p class="small muted" style="margin:0">Komisje wiodące: ${codes.join(', ')} (<a class="ext-link" href="${esc(sejmUrl)}" target="_blank" rel="noopener">szczegóły na sejm.gov.pl ${ICO_EXT}</a>).</p>`;
          }
        }
      } catch {
        if ($('#sj-cmts') && $('#sj-cmts').textContent.includes('Sprawdzanie')) {
          $('#sj-cmts').innerHTML = `<p class="small muted" style="margin:0">Składy i kontakty komisji dostępne są bezpośrednio w <a class="ext-link" href="${esc(sejmUrl)}" target="_blank" rel="noopener">karcie druku nr ${esc(x.n)} na sejm.gov.pl ${ICO_EXT}</a>.</p>`;
        }
      }
    }, 0);

    return `<div class="view"><div class="wrap">
      <div class="doc-head">
        <a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a>
        <div class="doc-top-bar">
          <div class="doc-ids">SEJM RP · X KADENCJA · ${printUrl ? 'DRUK' : 'SPRAWA'} NR ${esc(x.n)}${x.ue ? ' · WDRAŻA PRAWO UE' : ''}${x.du ? ' · ' + esc(x.du) : ''}</div>
          <div class="filter-group">
            ${icsEvents.length ? `<button type="button" class="btn sm" onclick="window.__dlDocICS()">${ICO_CAL} Data wejścia (.ics)</button>` : ''}
            <button type="button" class="btn sm ${isWatched(uid) ? 'dark' : ''}" data-w="${esc(uid)}" onclick="window.__toggleWatch('${esc(uid)}')">${isWatched(uid) ? 'Obserwowane ✓' : '+ Obserwuj'}</button>
          </div>
        </div>
        ${renderDocTitle(x.t)}

        <div class="sum-cards">
          <div class="scard accent">
            <div class="scard-k">Udział w pracach</div>
            <div class="scard-v">${x.du ? (isMP ? 'Ogłoszono w Monitorze Polskim' : 'Ustawa ogłoszona (Dz.U.)') : (stoppedInit ? `${stoppedInit} w Sejmie` : (x.p && !pk.isBill ? 'Rozpatrzono w Sejmie' : 'Posiedzenia są jawne'))}</div>
            <div class="scard-s" id="sj-part-s">${dzuPage ? `<a href="${esc(dzuPage)}" target="_blank" rel="noopener">Tekst ${esc(x.du)} ${ICO_EXT}</a>` : (sn?.rclU ? `<a href="${esc(sn.rclU)}" target="_blank" rel="noopener">Konsultacje RCL ${ICO_EXT}</a>` : `<a href="javascript:void(0)" onclick="document.getElementById('sj-kontakt')?.scrollIntoView({behavior:'smooth'})">Komisje i kontakt ↓</a>`)}</div>
          </div>
          <div class="scard">
            <div class="scard-k">Charakter i wnioskodawca</div>
            <div class="scard-v">${esc(pk.short)}</div>
            <div class="scard-s">${esc(ini.who)} · ${esc(pk.isBill ? (pk.isBudget ? 'art. 224 Konstytucji RP' : ini.label) : 'bez Senatu i Prezydenta')}</div>
          </div>
          <div class="scard ${sn?.veto || pingPong ? 'warn' : ''}">
            <div class="scard-k">Etap bieżący</div>
            <div class="scard-v" id="sj-stage-v">${esc(initCurName)}</div>
            <div class="scard-s" id="sj-stage-s">Ostatni ruch: ${fmt(sn?.ld || x.prom || x.cd || x.d)}</div>
          </div>
          <div class="scard">
            <div class="scard-k">Kto prowadzi</div>
            <div class="scard-v" id="sj-who-v">${sn?.cmts?.length ? `Komisja ${esc(sn.cmts[0])}` : 'Sejm RP · X kadencja'}</div>
            <div class="scard-s"><a href="javascript:void(0)" onclick="document.getElementById('sj-kontakt')?.scrollIntoView({behavior:'smooth'})">Skład i dokumenty ↓</a></div>
          </div>
        </div>

        <div class="atoz-card">
          <div class="track-head">
            <span class="track-title">${pk.isBill ? `Ścieżka legislacyjna w Polsce (${plPlural(initSteps.length, 'etap', 'etapy', 'etapów')} · ${esc(pk.isBudget ? 'ustawa budżetowa' : ini.label)})` : `Przebieg sprawy w Sejmie RP (${plPlural(initSteps.length, 'etap', 'etapy', 'etapów')} · tryb nieustawodawczy)`}</span>
            <span class="track-note">${linkedEu.length ? `Wdrażany akt UE: ${linkedEu.map(e => e.id).join(', ')}` : esc(pk.note)}</span>
          </div>
          <div id="sejm-pipe">${renderStepTrack(initSteps)}</div>
          <div class="atoz-foot" id="sj-foot">
            <span><b>Aktualny stan:</b> ${esc(initCurName)}${sn?.dec ? ' · ' + esc(sn.dec) : ''}.</span>
            ${pingPong ? '<span class="pingpong-note">↩ Ustawa była w Senacie i wróciła do Sejmu z poprawkami</span>' : ''}
          </div>
        </div>
      </div>

      <div class="detail-grid">
        <div>
          <section class="dsec">
            <div class="dsec-head"><h2>Opis projektu</h2><span class="xs muted">Sejm RP</span></div>
            <div id="sj-desc">${initDesc}</div>
          </section>

          <section class="dsec" id="sj-kontakt">
            <div class="dsec-head"><h2>Kto się tym zajmuje w Sejmie</h2><span class="xs muted">Komisje i sekretariaty</span></div>
            <div id="sj-cmts"><p class="small muted" style="margin:0">${sn?.cmts?.length ? `Sprawdzanie składu komisji (${esc(sn.cmts.join(', '))})…` : (sn ? 'Projekt rozpatrywany bezpośrednio na posiedzeniu plenarnym Sejmu.' : 'Sprawdzanie danych komisji w API Sejmu…')}</p></div>
          </section>

          <section class="dsec">
            <div class="dsec-head"><h2>Dokumenty do pobrania</h2><span class="xs muted">PDF · DOCX · ${esc(pubShort)}</span></div>
            <div id="sj-docs">${initDocsHtml}</div>
          </section>
        </div>

        <aside>
          <div class="side-card">
            <h3>Terminy i tempo prac</h3>
            <div class="kv-list">
              <div class="kv-row full"><span class="k">Wpływ projektu do Sejmu</span><span class="v mono-v">${fmt(x.d)}</span></div>
              ${x.cd ? `<div class="kv-row full"><span class="k">Zakończenie prac w Sejmie</span><span class="v mono-v">${fmt(x.cd)}</span></div>` : ''}
              ${x.prom ? `<div class="kv-row full"><span class="k">Ogłoszenie w ${esc(pubLoc)}</span><span class="v mono-v">${fmt(x.prom)}</span></div>` : ''}
              ${x.eif ? `<div class="kv-row full"><span class="k">Wejście w życie</span><span class="v mono-v" style="color:var(--green)">${fmt(x.eif)}</span></div>` : ''}
              ${pk.isBill ? `<div class="kv-row full"><span class="k">Typowy czas prac w Sejmie RP (mediana)</span><span class="v">${x.ue ? plPlural(D.stats.sejmUeDur?.median || 44, 'dzień', 'dni', 'dni') + ' (ustawy wdrażające prawo UE)' : plPlural(D.stats.sejmPlDur?.median || 56, 'dzień', 'dni', 'dni') + ' (ustawy krajowe)'}</span></div>` : ''}
            </div>
          </div>

          ${(linkedEu.length || linkedWp) ? `<div class="side-card">
            <h3>Powiązane sprawy (UE ↔ Rząd)</h3>
            <div class="doc-list">
              ${linkedEu.map(e => `<a class="doc-item" style="padding:10px 12px" href="#/eu/${encodeURIComponent(e.id)}">
                <div><div class="doc-item-t xs"><b style="color:var(--brand)">UE · ${esc(e.id)}</b>${e.act ? ' · ' + esc(e.act) : ''}</div><div class="doc-item-m">${esc(trunc(e.t, 72))}</div></div>
                <span class="muted">→</span>
              </a>`).join('')}
              ${linkedWp ? `<a class="doc-item" style="padding:10px 12px" href="#/wp/${encodeURIComponent(linkedWp.n)}">
                <div><div class="doc-item-t xs"><b>Wykaz prac RM · ${esc(linkedWp.n)}</b></div><div class="doc-item-m">${esc(linkedWp.org)}</div></div>
                <span class="muted">→</span>
              </a>` : ''}
            </div>
          </div>` : ''}

          <div class="side-card subtle">
            <h3>Oznaczenia w rejestrach</h3>
            <div class="kv-list">
              <div class="kv-row"><span class="k">${printUrl ? 'Druk sejmowy' : 'Sprawa sejmowa'}</span><span class="v">nr ${esc(x.n)} (X kad.)</span></div>
              <div class="kv-row ${sn?.rcl ? '' : 'hide'}" id="sj-rcl-row"><span class="k">Numer RCL</span><span class="v" id="sj-rcl-v">${esc(sn?.rcl || '')}</span></div>
              ${linkedWp ? `<div class="kv-row"><span class="k">Wykaz prac RM</span><span class="v">${esc(linkedWp.n)}</span></div>` : ''}
              ${x.du ? `<div class="kv-row"><span class="k">${esc(pubName)}</span><span class="v">${dzuPage ? `<a class="ext-link" href="${esc(dzuPage)}" target="_blank" rel="noopener">${esc(x.du)} ${ICO_EXT}</a>` : esc(x.du)}</span></div>` : ''}
              ${x.eli ? `<div class="kv-row"><span class="k">Identyfikator ELI</span><span class="v">${esc(x.eli)}</span></div>` : ''}
            </div>
          </div>

          <div id="sj-side-vote">${initVoteHtml}</div>
        </aside>
      </div>
    </div></div>`;
  }

  /* ---------- VIEW 5: WPLiP GOVERNMENT DRAFT DETAIL (#/wp/:num) — CONSTITUTIONALLY ACCURATE 6 / 4 / 3-STEP TRACKS ---------- */
  function vWplip(numEnc) {
    const num = decodeURIComponent(numEnc || '');
    const x = wpByNum.get(num);
    if (!x) return `<div class="wrap-narrow"><div class="page-head"><a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a><h1>Nie znaleziono projektu ${esc(num)}</h1></div></div>`;
    const uid = 'wp:' + x.n;
    const wk = wplipKind(x);
    const isDone = x.st === 'Zrealizowany';
    const isWithdrawn = x.st === 'Wycofany';
    const linkedEu = (x.eu || []).map(id => euById.get(id)).filter(Boolean);
    const linkedSj = x.sj ? sjByNum.get(x.sj) : null;
    const sn = linkedSj?.sn || null;
    const wpSenDone = !!(sn?.senDone || sn?.toPrez || sn?.prez || linkedSj?.du);
    const pingPong = !!(sn?.senBack && !wpSenDone);
    const wpInSen = !!(sn?.inSen || (sn?.sen && !sn?.senBack && !wpSenDone));
    const sjSejmUrl = linkedSj ? `https://www.sejm.gov.pl/Sejm10.nsf/PrzebiegProc.xsp?nr=${encodeURIComponent(linkedSj.n)}` : '';
    const wpSenPrUrl = sn?.senPr ? sejmPrintUrl(sn.senPr) : '';
    const wpSenUrl = wpSenPrUrl || ((linkedSj && (sn?.sen || wpInSen)) ? sjSejmUrl : '');
    const wpSenLabel = wpSenPrUrl ? 'Uchwała Senatu' : ((linkedSj && (sn?.sen || wpInSen)) ? 'Przebieg Sejm' : '');
    const wpPrezLink = prezTextLink(linkedSj, sn, sjSejmUrl);
    const wpDzuUrl = linkedSj?.eli ? dzuUrl(linkedSj.eli) : '';

    let steps = [];
    if (wk.kind === 'reg') {
      // Art. 92 & 146(4)(2) Konstytucji RP: Rozporządzenie RM (4 etapy — bez Sejmu, Senatu i Prezydenta!)
      steps = [
        { idx: 1, n: 'Wykaz RM', s: 'done', meta: x.n, d: x.d, url: x.u || '', linkLabel: x.u ? 'gov.pl' : '', ext: true },
        { idx: 2, n: 'Konsultacje i RCL', s: isDone ? 'done' : (isWithdrawn ? 'na' : 'cur'), meta: isWithdrawn ? 'Wycofany' : 'uzgodnienia w RCL', url: rclSearchUrl(x.n), linkLabel: 'Szukaj w RCL', ext: true },
        { idx: 3, n: 'Przyjęcie przez RM', s: isDone ? 'done' : (isWithdrawn ? 'na' : 'pend'), meta: isDone ? 'Rozporządzenie przyjęte' : (isWithdrawn ? 'nie dotyczy' : (x.pl ? 'plan: ' + trunc(x.pl, 18) : 'w pracach RM')), d: '', url: x.u || '', linkLabel: x.u ? 'gov.pl' : '', ext: true },
        { idx: 4, n: 'Dziennik Ustaw', s: isDone ? 'done' : (isWithdrawn ? 'na' : 'pend'), meta: isDone ? 'Publikacja w Dz.U.' : (isWithdrawn ? 'nie dotyczy' : 'po podpisie Prezesa RM'), d: '', url: isDone ? 'https://dziennikustaw.gov.pl/' : '', linkLabel: isDone ? 'Dz.U. (RCL)' : '', ext: true },
      ];
    } else if (wk.kind === 'other') {
      // Art. 93 Konstytucji RP: Uchwała / dokument wewnętrzny RM (3 etapy — bez Sejmu, Senatu, Prezydenta i Dz.U.!)
      steps = [
        { idx: 1, n: 'Wykaz RM', s: 'done', meta: x.n, d: x.d, url: x.u || '', linkLabel: x.u ? 'gov.pl' : '', ext: true },
        { idx: 2, n: 'Konsultacje i RCL', s: isDone ? 'done' : (isWithdrawn ? 'na' : 'cur'), meta: isWithdrawn ? 'Wycofany' : 'uzgodnienia RM', url: rclSearchUrl(x.n), linkLabel: 'Szukaj w RCL', ext: true },
        { idx: 3, n: 'Przyjęcie przez RM', s: isDone ? 'done' : (isWithdrawn ? 'na' : 'pend'), meta: isDone ? 'Uchwała / dokument przyjęty' : (isWithdrawn ? 'nie dotyczy' : (x.pl ? 'plan: ' + trunc(x.pl, 18) : 'w pracach RM')), d: '', url: x.u || '', linkLabel: x.u ? 'gov.pl' : '', ext: true },
      ];
    } else {
      // Art. 118–122 Konstytucji RP: Rządowy projekt ustawy (7 etapów: Wykaz RM → Konsultacje i RCL → Przyjęcie przez RM → Sejm → Senat → Prezydent → Dz.U.)
      const wdwNoBill = isWithdrawn && !linkedSj;
      const rmDone = isDone || !!linkedSj;
      steps = [
        { idx: 1, n: 'Wykaz RM', s: 'done', meta: x.n, d: x.d, url: x.u || '', linkLabel: x.u ? 'gov.pl' : '', ext: true },
        { idx: 2, n: 'Konsultacje i RCL', s: rmDone ? 'done' : (isWithdrawn ? 'na' : 'cur'), meta: sn?.rcl || (isWithdrawn ? 'Wycofany' : 'uzgodnienia w RCL'), url: sn?.rclU || rclSearchUrl(x.n), linkLabel: sn?.rclU ? 'Karta RCL' : 'Szukaj w RCL', ext: true },
        { idx: 3, n: 'Przyjęcie przez RM', s: rmDone ? 'done' : (isWithdrawn ? 'na' : 'pend'), meta: rmDone ? 'Przyjęty przez RM' : (isWithdrawn ? 'nie dotyczy' : (x.pl ? 'plan: ' + trunc(x.pl, 18) : 'w pracach RM')), d: '', url: x.u || '', linkLabel: x.u ? 'gov.pl' : '', ext: true },
        { idx: 4, n: 'Sejm', s: wdwNoBill ? 'na' : (pingPong ? 'amend' : (linkedSj ? (linkedSj.p || wpInSen || wpSenDone ? 'done' : 'cur') : 'pend')), meta: wdwNoBill ? 'nie dotyczy' : (pingPong ? 'Poprawki Senatu' : (linkedSj ? `Druk ${linkedSj.n}` : 'oczekuje')), d: linkedSj?.cd || linkedSj?.d || '', url: linkedSj ? '#/sejm/' + encodeURIComponent(linkedSj.n) : '', linkLabel: linkedSj ? `Druk ${linkedSj.n}` : '' },
        { idx: 5, n: 'Senat', s: wdwNoBill ? 'na' : (pingPong ? 'sen-back' : (wpSenDone ? 'done' : (wpInSen ? 'cur' : 'pend'))), meta: wdwNoBill ? 'nie dotyczy' : (pingPong ? 'Wprowadził poprawki' : (sn?.senBack ? 'Poprawki rozpatrzone' : (/nie wniósł/i.test(sn?.senPos || '') ? 'Bez poprawek' : (wpInSen ? 'W Senacie' : '')))), d: sn?.sen || '', url: wpSenUrl, linkLabel: wpSenLabel, ext: true },
        { idx: 6, n: 'Prezydent', s: wdwNoBill ? 'na' : (sn?.veto ? 'late' : (sn?.prez || linkedSj?.du ? 'done' : (sn?.toPrez || (wpSenDone && !sn?.prez && !linkedSj?.du) ? 'cur' : 'pend'))), meta: wdwNoBill ? 'nie dotyczy' : (sn?.veto ? 'Weto / TK' : (sn?.prez || linkedSj?.du ? 'Podpisana' : (sn?.toPrez || wpSenDone ? 'Czeka na podpis' : ''))), d: sn?.prez || sn?.toPrez || '', url: wdwNoBill ? '' : wpPrezLink.url, linkLabel: wdwNoBill ? '' : wpPrezLink.label, ext: true },
        { idx: 7, n: 'Dziennik Ustaw', s: wdwNoBill ? 'na' : (linkedSj?.du ? 'done' : 'pend'), meta: wdwNoBill ? 'nie dotyczy' : (linkedSj?.du || ''), d: linkedSj?.prom || '', url: wdwNoBill ? '' : wpDzuUrl, linkLabel: (!wdwNoBill && wpDzuUrl) ? 'Dz.U. (RCL)' : '', ext: true },
      ];
    }

    const trackRightNote = linkedSj
      ? `Skierowany do Sejmu jako druk nr ${linkedSj.n}`
      : (wk.kind === 'reg'
        ? 'Wydaje Rada Ministrów (bez Sejmu, Senatu i Prezydenta)'
        : (wk.kind === 'other' ? 'Akt wewnętrzny RM (bez Sejmu, Senatu i Dz.U.)' : 'Etap rządowy (KPRM / RCL)'));

    return `<div class="view"><div class="wrap">
      <div class="doc-head">
        <a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a>
        <div class="doc-top-bar">
          <div class="doc-ids">RZĄD · WYKAZ PRAC RM · ${esc(x.n)} · ${esc(wk.badge.toUpperCase())} · ${esc(x.org)}</div>
          <button type="button" class="btn sm ${isWatched(uid) ? 'dark' : ''}" data-w="${esc(uid)}" onclick="window.__toggleWatch('${esc(uid)}')">${isWatched(uid) ? 'Obserwowane ✓' : '+ Obserwuj'}</button>
        </div>
        ${renderDocTitle(x.t)}

        <div class="sum-cards">
          <div class="scard accent">
            <div class="scard-k">Konsultacje rządowe (RCL)</div>
            <div class="scard-v">${isWithdrawn ? 'Projekt wycofany' : (isDone ? 'Zakończony etap RM' : 'Prace w RCL / resorcie')}</div>
            <div class="scard-s"><a href="${esc(sn?.rclU || rclSearchUrl(x.n))}" target="_blank" rel="noopener">${sn?.rclU ? `Projekt ${esc(sn.rcl || x.n)} w RCL` : `Szukaj ${esc(x.n)} w RCL`} ${ICO_EXT}</a></div>
          </div>
          <div class="scard">
            <div class="scard-k">Charakter projektu</div>
            <div class="scard-v">${esc(wk.short)}${x.typ === 'C' || linkedEu.length ? ' (UE)' : ''}</div>
            <div class="scard-s">${esc(wk.kind === 'reg' ? 'Art. 92 Konstytucji RP · bez ścieżki sejmowej' : (wk.kind === 'other' ? 'Art. 93 Konstytucji RP · akt wewnętrzny RM' : `Symbol Wykazu RM: ${x.n}`))}</div>
          </div>
          <div class="scard">
            <div class="scard-k">Planowane przyjęcie RM</div>
            <div class="scard-v">${esc(x.pl || 'nie podano')}</div>
            <div class="scard-s">Status KPRM: ${esc(x.st || 'w toku prac rządowych')}</div>
          </div>
          <div class="scard">
            <div class="scard-k">Organ odpowiedzialny</div>
            <div class="scard-v">${esc(x.org)}</div>
            <div class="scard-s">Wpis w wykazie: ${fmt(x.d)}</div>
          </div>
        </div>

        <div class="atoz-card">
          <div class="track-head">
            <span class="track-title">Ścieżka projektu rządowego (${plPlural(steps.length, 'etap', 'etapy', 'etapów')} · ${esc(wk.short)})</span>
            <span class="track-note">${esc(trackRightNote)}</span>
          </div>
          ${renderStepTrack(steps)}
          <div class="atoz-foot"><span><b>Podstawa trybu:</b> ${esc(wk.note)} · <b>Status KPRM:</b> ${esc(x.st || 'w toku prac rządowych')} (${esc((x.pl || 'nie podano').replace(/\.+$/, ''))}).</span></div>
        </div>
      </div>

      <div class="detail-grid">
        <div>
          ${x.g ? `<section class="dsec"><div class="dsec-head"><h2>Cel projektu i potrzeba zmian</h2><span class="xs muted">KPRM</span></div>${renderDescription(x.g, x.u, 'Pełny wpis w Wykazie prac RM (gov.pl)')}</section>` : ''}
          ${x.es ? `<section class="dsec"><div class="dsec-head"><h2>Istota planowanych rozwiązań</h2></div>${renderDescription(x.es, '', '')}</section>` : ''}
        </div>

        <aside>
          ${(linkedEu.length || linkedSj) ? `<div class="side-card">
            <h3>Powiązane sprawy (UE ↔ Sejm)</h3>
            <div class="doc-list">
              ${linkedSj ? `<a class="doc-item" style="padding:10px 12px" href="#/sejm/${encodeURIComponent(linkedSj.n)}"><div><div class="doc-item-t xs"><b>Sejm · Druk ${esc(linkedSj.n)}</b></div><div class="doc-item-m">${esc(linkedSj.du || (linkedSj.p ? 'Uchwalona' : 'W Sejmie'))}</div></div><span class="muted">→</span></a>` : ''}
              ${linkedEu.map(e => `<a class="doc-item" style="padding:10px 12px" href="#/eu/${encodeURIComponent(e.id)}"><div><div class="doc-item-t xs"><b style="color:var(--brand)">UE · ${esc(e.id)}</b></div><div class="doc-item-m">${esc(trunc(e.t, 72))}</div></div><span class="muted">→</span></a>`).join('')}
            </div>
          </div>` : ''}
          <div class="side-card subtle">
            <h3>Oznaczenia w rejestrach</h3>
            <div class="kv-list">
              <div class="kv-row"><span class="k">Numer Wykazu RM</span><span class="v">${esc(x.n)}</span></div>
              <div class="kv-row"><span class="k">Data wpisu</span><span class="v">${fmt(x.d)}</span></div>
              <div class="kv-row"><span class="k">Organ</span><span class="v">${esc(x.org)}</span></div>
            </div>
          </div>
        </aside>
      </div>
    </div></div>`;
  }

  /* ---------- SECONDARY VIEWS: OVERDUE/TSUE, CONSULTATIONS + DELEGATED/IMPLEMENTING, CALENDAR, SOURCES ---------- */
  function vOverdue(q) {
    const init = new URLSearchParams(q || '').get('tab') || 'od';
    const cntNT = a => a.filter(u => !TECH_DIR.test(u.t)).length;
    setTimeout(() => {
      const setTab = t => {
        ['od', 'up', 'tsue'].forEach(k => $('#ov-' + k)?.classList.toggle('hide', k !== t));
        $$('#ov-tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
        $('#ov-tw')?.classList.toggle('hide', t === 'tsue');
      };
      $('#ov-tabs').onclick = e => { const b = e.target.closest('button'); if (b) setTab(b.dataset.t); };
      $('#ov-tech').onchange = e => {
        const c = e.target.checked;
        $$('tr.tech-r').forEach(r => r.classList.toggle('hide', c));
        $('#cnt-od').textContent = c ? cntNT(D.overdue) : D.overdue.length;
        $('#cnt-up').textContent = c ? cntNT(D.upcoming) : D.upcoming.length;
      };
      setTab(init);
    }, 0);

    const row = (u, late) => `<tr class="${TECH_DIR.test(u.t) ? 'tech-r hide' : ''}">
      <td class="mono small" style="white-space:nowrap"><b>${fmt(u.dl)}</b><div class="xs" style="color:${late ? 'var(--red)' : 'var(--muted)'}">${late ? diffDays(u.dl, TODAY) + ' d po terminie' : 'za ' + diffDays(TODAY, u.dl) + ' d'}</div></td>
      <td class="small">${u.proc ? `<a href="#/eu/${encodeURIComponent(u.proc)}"><b>${esc(trunc(u.t, 165))}</b></a>` : `<a class="ext-link" href="https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:${u.c}" target="_blank" rel="noopener">${esc(trunc(u.t, 165))} ${ICO_EXT}</a>`}<div class="mono xs muted">${esc(u.c)}${u.proc ? ' · ' + esc(u.proc) : ''}</div></td>
      <td class="small">${u.cj?.length ? `<a class="ext-link mono xs" style="color:var(--red);font-weight:600" href="${esc(u.cj[0].url)}" target="_blank" rel="noopener">TSUE ${esc(u.cj[0].caseNo)} ${ICO_EXT}</a><br>` : ''}${u.wp?.length ? u.wp.map(w => `<a href="#/wp/${encodeURIComponent(w.num)}" class="mono xs"><b>${esc(w.num)}</b></a> <span class="xs muted">${esc(w.planned || '')}</span>`).join('<br>') : '<span class="xs muted">brak w Wykazie RM</span>'}</td>
    </tr>`;

    return `<div class="view"><div class="wrap">
      <div class="page-head"><h1>Opóźnienia transpozycji i skargi KE w TSUE</h1><p class="subtitle small">Terminy dyrektyw z bazy CELLAR zestawione ze zgłoszeniami Polski (EUR-Lex NIM) oraz Wykazem prac RM.</p></div>
      <div class="row-between mb-2">
        <div class="dtabs" id="ov-tabs" style="margin:0;border:0">
          <button type="button" class="dtab on" data-t="od">Po terminie (<span id="cnt-od">${cntNT(D.overdue)}</span>)</button>
          <button type="button" class="dtab" data-t="up">Nadchodzące (<span id="cnt-up">${cntNT(D.upcoming)}</span>)</button>
          <button type="button" class="dtab" data-t="tsue">Skargi KE przeciw Polsce w TSUE (${D.infringements.length})</button>
        </div>
        <label id="ov-tw" class="small muted" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="ov-tech" checked> ukryj dyrektywy techniczne Komisji</label>
      </div>
      <div id="ov-od" class="tablewrap"><table class="ed"><thead><tr><th>Termin</th><th>Dyrektywa</th><th>Wykaz RM / TSUE</th></tr></thead><tbody>${D.overdue.map(u => row(u, true)).join('')}</tbody></table></div>
      <div id="ov-up" class="tablewrap hide"><table class="ed"><thead><tr><th>Termin</th><th>Dyrektywa</th><th>Wykaz RM</th></tr></thead><tbody>${D.upcoming.map(u => row(u, false)).join('')}</tbody></table></div>
      <div id="ov-tsue" class="tablewrap hide"><table class="ed"><thead><tr><th>Sprawa i data</th><th>Akt UE</th><th>Opis (CELLAR)</th></tr></thead><tbody>
        ${D.infringements.map(i => `<tr><td class="mono small" style="white-space:nowrap"><a class="ext-link" href="${esc(i.url)}" target="_blank" rel="noopener"><b>${esc(i.caseNo)}</b> ${ICO_EXT}</a><div class="xs muted">${fmt(i.date)}</div></td><td class="small">${i.actTitles.map(a => a.proc ? `<a href="#/eu/${encodeURIComponent(a.proc)}"><b>${esc(a.celex)}</b> · ${esc(trunc(a.title, 110))}</a>` : `<a class="ext-link" href="https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:${a.celex}" target="_blank" rel="noopener"><b>${esc(a.celex)}</b> · ${esc(trunc(a.title, 110))} ${ICO_EXT}</a>`).join('<br>')}</td><td class="small muted">${esc(trunc(i.title, 130))}</td></tr>`).join('')}
      </tbody></table></div>
    </div></div>`;
  }

  function vConsult() {
    const voices = D.plVoices || [];
    const secTop = (D.secondaryActs || []).slice(0, 140);
    setTimeout(() => {
      const setTab = t => {
        ['open', 'sec', 'comit', 'pl'].forEach(k => $('#co-' + k)?.classList.toggle('hide', k !== t));
        $$('#co-tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
      };
      $('#co-tabs').onclick = e => { const b = e.target.closest('button'); if (b) setTab(b.dataset.t); };
      $('#co-f').onchange = e => {
        const v = e.target.value;
        $$('#co-ob tr').forEach(r => {
          const k = r.dataset.k;
          r.classList.toggle('hide', !!v && (v === 'sec' ? !/IMPL|DEL/.test(k) : !/^PROP_/.test(k)));
        });
      };
      $('#sec-q')?.addEventListener('input', e => {
        const q = norm(e.target.value);
        $$('#co-sb tr').forEach(r => r.classList.toggle('hide', !!q && !norm(r.textContent).includes(q)));
      });
      $('#cm-q')?.addEventListener('input', e => {
        const q = norm(e.target.value);
        $$('#co-cb tr').forEach(r => r.classList.toggle('hide', !!q && !norm(r.textContent).includes(q)));
      });
    }, 0);

    return `<div class="view"><div class="wrap">
      <div class="page-head"><h1>Konsultacje KE oraz akty delegowane i wykonawcze</h1><p class="subtitle small">Otwarte okna Have Your Say, akty delegowane (art. 290 TFUE · RegDel), akty wykonawcze i Rejestr Komitologii (art. 291 TFUE) oraz głosy polskich organizacji.</p></div>
      <div class="dtabs" id="co-tabs">
        <button type="button" class="dtab on" data-t="open">Otwarte konsultacje KE (${D.openConsultations.length})</button>
        <button type="button" class="dtab" data-t="sec">Akty del. i wyk. UE (${(D.secondaryActs || []).length})</button>
        <button type="button" class="dtab" data-t="comit">Komitologia 2025–2026 (${comitNormalized.length})</button>
        <button type="button" class="dtab" data-t="pl">Polskie organizacje w KE (${voices.length})</button>
      </div>
      <div id="co-open">
        <div class="fbar">
          <select id="co-f"><option value="">Wszystkie otwarte</option><option value="sec">Tylko akty wykonawcze i delegowane</option><option value="prop">Tylko wnioski legislacyjne</option></select>
          <button type="button" class="btn sm" onclick="window.__dlOpenICS()">${ICO_CAL} Pobierz terminy (.ics)</button>
        </div>
        <div class="tablewrap"><table class="ed"><thead><tr><th>Koniec okna</th><th>Rodzaj / DG</th><th>Inicjatywa (Have Your Say)</th><th></th></tr></thead><tbody id="co-ob">
          ${D.openConsultations.map(o => {
            const left = diffDays(TODAY, o.end);
            return `<tr data-k="${esc(o.actType)}"><td class="mono small" style="white-space:nowrap"><b>${fmt(o.end)}</b><div class="xs" style="color:${left <= 14 ? 'var(--red)' : 'var(--green)'}">zostało ${left} d</div></td><td class="small muted" style="white-space:nowrap">${esc(ACT_TYPE_L[o.actType] || o.actType)}${o.dg ? `<div class="mono xs">${esc(o.dg)}</div>` : ''}</td><td class="small"><b>${esc(o.t)}</b>${o.lang === 'en' ? ' <span class="mono xs muted">[EN]</span>' : ''}<div class="xs muted">${esc((o.topics || []).join(' · '))}${o.fb ? ' · ' + o.fb.toLocaleString('pl-PL') + ' opinii' : ''}</div></td><td style="white-space:nowrap"><a class="btn sm" href="${esc(o.u)}" target="_blank" rel="noopener">Zgłoś uwagę ${ICO_EXT}</a></td></tr>`;
          }).join('')}
        </tbody></table></div>
      </div>
      <div id="co-sec" class="hide">
        <div class="fbar">
          <input type="text" id="sec-q" placeholder="Filtruj PL lub EN: CBAM, baterie, CELEX, delegowane, kontrola…" style="flex:1;min-width:240px">
          <a class="btn sm" href="#/projekty?scope=sec">Szukaj wśród wszystkich ${(D.secondaryActs || []).length + comitNormalized.length} →</a>
        </div>
        <div class="tablewrap"><table class="ed"><thead><tr><th>Data</th><th>Procedura</th><th>Akt delegowany / wykonawczy UE</th><th>Etap / akt bazowy</th></tr></thead><tbody id="co-sb">
          ${secTop.map(s => {
            const sid = s.id || s.c;
            const sst = secActStatus(s);
            const isCImpl = isCouncilImplAct(s);
            const showDate = (s.d && s.d <= TODAY) ? fmt(s.d) : (s.planD ? 'plan ' + fmt(s.planD) : '—');
            return `<tr>
              <td class="mono small" style="white-space:nowrap">${showDate}</td>
              <td style="white-space:nowrap"><span class="sec-tag ${s.k}">${s.k === 'del' ? 'Art. 290 · Del.' : (isCImpl ? 'Art. 291(2) · Rada' : 'Art. 291 · Wyk.')}</span></td>
              <td class="small"><a href="#/akt/${encodeURIComponent(sid)}"><b>${esc(trunc(s.t, 130))}</b></a>${s.te && s.te !== s.t ? `<div class="xs muted mt-1">${esc(trunc(s.te, 110))}</div>` : ''}</td>
              <td class="xs" style="white-space:nowrap"><span class="status-txt xs"><span class="sdot ${sst.dot}"></span>${esc(sst.txt)}</span>${s.proc ? `<div class="mono mt-1"><a class="ext-link" href="#/eu/${encodeURIComponent(s.proc)}">${esc(s.proc)} →</a></div>` : (s.bCode || s.base ? `<div class="mono muted mt-1">${esc(s.bCode || s.base)}</div>` : '')}</td>
            </tr>`;
          }).join('')}
        </tbody></table></div>
      </div>
      <div id="co-comit" class="hide">
        <div class="fbar"><input type="text" id="cm-q" placeholder="Filtruj: temat, kod komitetu, akt podstawowy…" style="flex:1;min-width:240px"></div>
        <div class="tablewrap"><table class="ed"><thead><tr><th>Data</th><th>Komitet</th><th>Wynik</th><th>Projekt aktu wykonawczego (art. 291 TFUE)</th></tr></thead><tbody id="co-cb">
          ${comitNormalized.map(c => `<tr><td class="mono small" style="white-space:nowrap">${fmt(c.d)}</td><td class="mono small">${esc(c.cm)}</td><td class="small">${esc(comitOpPl(c.op))}</td><td class="small"><a href="#/akt/${encodeURIComponent(c.id)}"><b>${esc(trunc(c.t, 140))}</b> →</a><div class="xs muted">${esc(c.base)}</div></td></tr>`).join('')}
        </tbody></table></div>
      </div>
      <div id="co-pl" class="hide">
        ${voices.length ? `<div class="tablewrap"><table class="ed"><thead><tr><th>Data</th><th>Podmiot z Polski</th><th>Inicjatywa KE i fragment uwagi</th></tr></thead><tbody>
          ${voices.map(v => `<tr><td class="mono small" style="white-space:nowrap">${fmt(v.d)}</td><td class="small"><b>${esc(v.who)}</b><div class="xs muted">${esc(USER_TYPE_L[v.ut] || v.ut || 'Polska')}</div></td><td class="small"><a class="ext-link" href="${esc(v.u)}" target="_blank" rel="noopener"><b>${esc(v.initTitle)}</b> ${ICO_EXT}</a>${v.excerpt ? `<div class="xs muted mt-1">${esc(v.excerpt)}</div>` : ''}</td></tr>`).join('')}
        </tbody></table></div>` : '<p class="small muted">Brak nowych zgłoszeń organizacji z Polski w bieżącej turze konsultacji.</p>'}
      </div>
    </div></div>`;
  }

  function vCalendar() {
    const KL = { transposition: 'Transpozycja dyrektywy', consultation: 'Koniec konsultacji KE', eu_apply: 'Stosowanie aktu UE' };
    setTimeout(() => {
      const render = () => {
        const k = $('#cal-k').value;
        const items = D.calendar.filter(e => !k || e.k === k);
        window.__calList = items;
        $('#cal-cnt').textContent = items.length;
        $('#cal-b').innerHTML = items.map((e, i) => `<tr>
          <td class="mono small" style="white-space:nowrap"><b>${fmt(e.d)}</b><div class="xs muted">za ${diffDays(TODAY, e.d)} d</div></td>
          <td class="small muted" style="white-space:nowrap">${KL[e.k] || e.k}</td>
          <td class="small">${e.proc ? `<a href="#/eu/${encodeURIComponent(e.proc)}"><b>${esc(e.t)}</b></a>` : `<a class="ext-link" href="${esc(e.u)}" target="_blank" rel="noopener"><b>${esc(e.t)}</b> ${ICO_EXT}</a>`}</td>
          <td><button type="button" class="btn sm" onclick="window.__dlCalOne(${i})">${ICO_CAL} .ics</button></td>
        </tr>`).join('');
      };
      $('#cal-k').onchange = render;
      render();
    }, 0);
    return `<div class="view"><div class="wrap">
      <div class="page-head"><h1>Kalendarz terminów (.ics)</h1><p class="subtitle small">Nadchodzące terminy transpozycji dyrektyw, daty stosowania rozporządzeń UE i końce otwartych konsultacji KE.</p></div>
      <div class="fbar">
        <select id="cal-k"><option value="">Wszystkie typy</option><option value="transposition">Terminy transpozycji dyrektyw</option><option value="consultation">Końce konsultacji KE</option><option value="eu_apply">Stosowanie rozporządzeń UE</option></select>
        <button type="button" class="btn dark sm" onclick="window.__dlCalAll()">${ICO_CAL} Pobierz widoczne (.ics)</button>
        <span class="mono xs muted">Zdarzeń: <b id="cal-cnt" style="color:var(--ink)"></b></span>
      </div>
      <div class="tablewrap"><table class="ed"><thead><tr><th>Data</th><th>Typ</th><th>Zdarzenie</th><th></th></tr></thead><tbody id="cal-b"></tbody></table></div>
    </div></div>`;
  }

  function vSources() {
    const s = D.stats;
    const opName = CFG.operator?.name && !/\[UZUPEŁNIJ/i.test(CFG.operator.name) ? CFG.operator.name : `${CFG.brand} (otwarty serwis monitoringu legislacyjnego)`;
    const opEmail = CFG.contactEmail && !/\[UZUPEŁNIJ/i.test(CFG.contactEmail) ? CFG.contactEmail : '';
    return `<div class="view"><div class="wrap-narrow">
      <div class="page-head"><h1>Źródła danych, metodologia i prywatność</h1><p class="subtitle small">Wszystkie dane, ścieżki i linki do dokumentów pochodzą wyłącznie z oficjalnych rejestrów Unii Europejskiej i Rzeczypospolitej Polskiej.</p></div>
      <div class="kv-grid mb-3">
        <div class="box subtle"><div class="xs muted">Procedury UE (2021–2026)</div><div style="font-size:22px;font-weight:800;margin-top:4px">${s.euTotal.toLocaleString('pl-PL')}</div><div class="xs muted">akty del./wyk.: ${s.secTotal || 0} · HYS: ${s.euWithHys || 0}</div></div>
        <div class="box subtle"><div class="xs muted">Wykaz prac RM (KPRM)</div><div style="font-size:22px;font-weight:800;margin-top:4px">${s.wplipTotal.toLocaleString('pl-PL')}</div><div class="xs muted">otwartych projektów: ${s.wplipOpen}</div></div>
        <div class="box subtle"><div class="xs muted">Sejm RP (X kadencja)</div><div style="font-size:22px;font-weight:800;margin-top:4px">${s.sejmTotal.toLocaleString('pl-PL')}</div><div class="xs muted">mediana UE: ${s.sejmUeDur?.median} d · krajowe: ${s.sejmPlDur?.median} d</div></div>
      </div>
      <div class="tablewrap mb-3"><table class="ed"><thead><tr><th>Źródło</th><th>Zakres</th><th>Licencja</th></tr></thead><tbody>
        <tr><td><a class="ext-link" href="https://op.europa.eu/en/web/eu-vocabularies/cellar" target="_blank" rel="noopener"><b>Urząd Publikacji UE · CELLAR / EUR-Lex</b> ${ICO_EXT}</a></td><td class="small">Procedury UE 2021–2026 (COD, CNS, APP, NLE, BUD), oficjalne tytuły PL i EN, akty delegowane i wykonawcze, terminy transpozycji, NIM, skargi TSUE</td><td class="small">CC0 / CC BY 4.0</td></tr>
        <tr><td><a class="ext-link" href="https://law-tracker.europa.eu/homepage?lang=pl" target="_blank" rel="noopener"><b>EU Law Tracker</b> ${ICO_EXT}</a></td><td class="small">Szybki międzyinstytucjonalny podgląd bieżącego etapu procedur zwykłych (COD) i dokumentów przejściowych</td><td class="small">Instytucje UE</td></tr>
        <tr><td><a class="ext-link" href="https://oeil.europarl.europa.eu/oeil/en" target="_blank" rel="noopener"><b>Parlament Europejski · OEIL</b> ${ICO_EXT}</a></td><td class="small">Karty procedur w Obserwatorium Legislacyjnym PE (komisje, mandaty, głosowania plenarne; serwis dostępny w EN/FR)</td><td class="small">Parlament Europejski</td></tr>
        <tr><td><a class="ext-link" href="https://data.consilium.europa.eu/" target="_blank" rel="noopener"><b>Rada UE · data.consilium.europa.eu</b> ${ICO_EXT}</a></td><td class="small">Publiczne pliki PDF Rady UE (noty legislacyjne, indywidualne mandaty i porozumienia wstępne oraz porządki obrad COREPER)</td><td class="small">Otwarty rejestr Rady UE</td></tr>
        <tr><td><a class="ext-link" href="https://webgate.ec.europa.eu/regdel/" target="_blank" rel="noopener"><b>Rejestr RegDel (KE / PE / Rada)</b> ${ICO_EXT}</a></td><td class="small">Akty delegowane UE (art. 290 TFUE): grupy ekspertów, okresy kontroli PE i Rady, przedłużenia i sprzeciwy (weta)</td><td class="small">Decyzja 2011/833/UE</td></tr>
        <tr><td><a class="ext-link" href="https://ec.europa.eu/transparency/comitology-register/screen/home?lang=en" target="_blank" rel="noopener"><b>Rejestr Komitologii (KE)</b> ${ICO_EXT}</a></td><td class="small">Projekty aktów wykonawczych Komisji (art. 291 TFUE, rozp. 182/2011) i wyniki głosowań komitetów państw członkowskich</td><td class="small">Decyzja 2011/833/UE</td></tr>
        <tr><td><a class="ext-link" href="https://ec.europa.eu/info/law/better-regulation/have-your-say_pl" target="_blank" rel="noopener"><b>Komisja Europejska · Have Your Say</b> ${ICO_EXT}</a></td><td class="small">Deterministyczne mapowanie COM → inicjatywa (ID, DG, pełne streszczenie PL, liczba opinii), otwarte konsultacje i głosy polskich organizacji</td><td class="small">Decyzja 2011/833/UE</td></tr>
        <tr><td><a class="ext-link" href="https://howtheyvote.eu/" target="_blank" rel="noopener"><b>HowTheyVote.eu (dane PE)</b> ${ICO_EXT}</a></td><td class="small">Głosowania imienne w Parlamencie Europejskim: rozkład 27 państw UE, frakcje oraz polscy europosłowie według partii (ładowane na żywo)</td><td class="small">Otwarta licencja</td></tr>
        <tr><td><a class="ext-link" href="https://www.gov.pl/web/premier/wplip-rm" target="_blank" rel="noopener"><b>KPRM · Wykaz prac legislacyjnych RM</b> ${ICO_EXT}</a></td><td class="small">Wszystkie ${s.wplipTotal} wpisów (ustawy U*, rozporządzenia R*, uchwały/dokumenty I*) z oficjalnego pliku CSV oraz wyszukiwarka <a class="ext-link" href="https://legislacja.rcl.gov.pl/lista" target="_blank" rel="noopener">RCL ${ICO_EXT}</a></td><td class="small">Informacja publiczna</td></tr>
        <tr><td><a class="ext-link" href="https://www.sejm.gov.pl/Sejm10.nsf/proces.xsp" target="_blank" rel="noopener"><b>Sejm RP · Dziennik Ustaw · Monitor Polski</b> ${ICO_EXT}</a></td><td class="small">Wszystkie ${s.sejmTotal} procesów X kadencji (API Sejmu), druki i uchwały Senatu, teksty po III czytaniu, <a class="ext-link" href="https://dziennikustaw.gov.pl/DU" target="_blank" rel="noopener">Dziennik Ustaw ${ICO_EXT}</a> oraz <a class="ext-link" href="https://monitorpolski.gov.pl/MP" target="_blank" rel="noopener">Monitor Polski ${ICO_EXT}</a></td><td class="small">Art. 4 pr. aut.</td></tr>
      </tbody></table></div>

      <h2 class="mb-1" style="font-size:18px;font-weight:800">Podstawy prawne ścieżek legislacyjnych (stan: grudzień 2026)</h2>
      <p class="small muted mb-2">Logika etapów w ${esc(CFG.brand)} odwzorowuje aktualnie obowiązujące traktaty, rozporządzenia i regulaminy instytucji UE i RP oraz słowniki <a class="ext-link" href="https://op.europa.eu/en/web/eu-vocabularies" target="_blank" rel="noopener">EU Vocabularies ${ICO_EXT}</a> (Event, Procedure, Procedure Phase, Resource Type, Corporate Body).</p>
      <div class="tablewrap mb-3"><table class="ed"><thead><tr><th>Poziom / akt</th><th>Identyfikator (t.j. / skons.)</th><th>Co reguluje w ścieżce</th></tr></thead><tbody>
        <tr><td><a class="ext-link" href="https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:12016E/TXT" target="_blank" rel="noopener"><b>TFUE i TUE (z Protokołami nr 1 i 2)</b> ${ICO_EXT}</a></td><td class="mono xs">12016E / 12016M</td><td class="small">Procedura zwykła COD (art. 294), specjalne CNS/APP (art. 289), akty delegowane (art. 290), wykonawcze KE i Rady (art. 291), publikacja (art. 297), budżet (art. 314), pomocniczość 8 tyg.</td></tr>
        <tr><td><a class="ext-link" href="https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:32024D3080" target="_blank" rel="noopener"><b>Regulamin KE (Decyzja 2024/3080)</b> ${ICO_EXT}</a></td><td class="mono xs">32024D3080</td><td class="small">Przyjmowanie wniosków COM w Kolegium KE (od XII 2024 r.)</td></tr>
        <tr><td><a class="ext-link" href="https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:02009D0937-20260101" target="_blank" rel="noopener"><b>Regulamin Rady UE · Regulamin PE (10. kad.)</b> ${ICO_EXT}</a></td><td class="mono xs">02009D0937-20260101</td><td class="small">Grupy robocze, COREPER, mandaty negocjacyjne, czytania w PE (<a class="ext-link" href="https://www.europarl.europa.eu/doceo/document/lastrules/TOC_PL.html" target="_blank" rel="noopener">Regulamin PE ${ICO_EXT}</a>)</td></tr>
        <tr><td><a class="ext-link" href="https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:32011R0182" target="_blank" rel="noopener"><b>Rozp. 182/2011 · Porozumienie 2016</b> ${ICO_EXT}</a></td><td class="mono xs">32011R0182 · 32016Q0512(01)</td><td class="small">Komitologia KE (art. 4–6), trilogi, oceny skutków i tabele korelacji (<a class="ext-link" href="https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:32016Q0512(01)" target="_blank" rel="noopener">Porozumienie 2016 ${ICO_EXT}</a>)</td></tr>
        <tr><td><a class="ext-link" href="https://dziennikustaw.gov.pl/DU/1997/483" target="_blank" rel="noopener"><b>Konstytucja RP</b> ${ICO_EXT}</a></td><td class="mono xs">Dz.U. 1997 poz. 483</td><td class="small">Ustawy (art. 118–123), rozporządzenia RM (art. 92), uchwały RM (art. 93), budżet (art. 219–225), ogłoszenie (art. 88)</td></tr>
        <tr><td><a class="ext-link" href="https://dziennikustaw.gov.pl/DU/2024/1379" target="_blank" rel="noopener"><b>Ustawa o współpracy w sprawach UE · KSE · Lobbing</b> ${ICO_EXT}</a></td><td class="mono xs">DU/2024/1379 · DU/2024/562 · DU/2026/936</td><td class="small">Most UE → Polska (RM, Prezydent, Sejm, Senat), Komitet ds. Europejskich (<a class="ext-link" href="https://dziennikustaw.gov.pl/DU/2024/562" target="_blank" rel="noopener">KSE ${ICO_EXT}</a>) i Wykaz prac RM (<a class="ext-link" href="https://dziennikustaw.gov.pl/DU/2026/936" target="_blank" rel="noopener">Lobbing ${ICO_EXT}</a>)</td></tr>
        <tr><td><a class="ext-link" href="https://monitorpolski.gov.pl/MP/2026/404" target="_blank" rel="noopener"><b>Regulaminy RM, Sejmu, Senatu i ZTP</b> ${ICO_EXT}</a></td><td class="mono xs">MP/2026/404 · MP/2026/573 · MP/2025/1251 · DU/2026/300</td><td class="small">14 etapów RCL (RM), tryb sejmowy (<a class="ext-link" href="https://monitorpolski.gov.pl/MP/2026/573" target="_blank" rel="noopener">Sejm ${ICO_EXT}</a>), Senat 30/20 dni (<a class="ext-link" href="https://monitorpolski.gov.pl/MP/2025/1251" target="_blank" rel="noopener">Senat ${ICO_EXT}</a>) i Zasady techniki prawodawczej (<a class="ext-link" href="https://dziennikustaw.gov.pl/DU/2026/300" target="_blank" rel="noopener">ZTP ${ICO_EXT}</a>)</td></tr>
      </tbody></table></div>

      <div class="box small">
        <p style="margin-top:0"><b>Zastrzeżenie prawne:</b> ${esc(CFG.brand)} ma charakter wyłącznie informacyjny i nie stanowi porady prawnej. Wiążące są wyłącznie akty opublikowane w Dzienniku Urzędowym UE, Dzienniku Ustaw RP oraz Monitorze Polskim.</p>
        <p style="margin-bottom:0"><b>Prywatność i RODO:</b> ${esc(opName)}${opEmail ? ' · ' + esc(opEmail) : ''}. Serwis nie używa ciasteczek śledzących, pikseli reklamowych ani zewnętrznych czcionek CDN; lista „Obserwowane” zapisuje się wyłącznie lokalnie w przeglądarce użytkownika.</p>
      </div>
    </div></div>`;
  }

  /* ---------- Watchlist Drawer ---------- */
  function renderDrawer() {
    const body = $('#drawer-body'); if (!body) return;
    const items = watchlist.map(uid => ALL.find(a => a.uid === uid)).filter(Boolean);
    body.innerHTML = `${items.length ? items.map(it => `<div class="box mb-1" style="padding:12px 14px">
      <div class="row-between"><a href="${it.href}" onclick="window.__closeDrawer()" class="small" style="font-weight:700">${esc(trunc(it.title, 90))}</a><button type="button" class="btn sm" onclick="window.__toggleWatch('${esc(it.uid)}')">Usuń</button></div>
      <div class="mono xs muted mt-1">${esc(it.code)} · ${esc(it.stTxt)}</div>
    </div>`).join('') : '<p class="small muted">Kliknij „+ Obserwuj” na dowolnym projekcie, aby dodać go tutaj.</p>'}
    <hr style="border:0;border-top:1px solid var(--line);margin:18px 0">
    <div style="font-weight:700;font-size:14px;margin-bottom:6px">Alerty e-mail (plan Pro · 499 zł netto/mies.)</div>
    <p class="xs muted" style="margin-top:0">Powiadomienia o zmianach w obserwowanych projektach, otwartych konsultacjach KE i zbliżających się terminach.</p>
    <form onsubmit="event.preventDefault();document.getElementById('am').classList.remove('hide')">
      <input type="email" required placeholder="twoj@firma.pl" style="width:100%;height:36px;padding:0 12px;border-radius:10px;border:1px solid var(--line-strong);margin-bottom:8px">
      <button type="submit" class="btn dark sm" style="width:100%">Zapisz na powiadomienia</button>
    </form>
    <p id="am" class="xs mt-1 hide" style="color:var(--green);font-weight:600">Zapisano lokalnie (wysyłka e-mail po podpięciu Resend/Brevo).</p>`;
  }

  window.__toggleWatch = toggleWatch;
  window.__openDrawer = () => { renderDrawer(); $('#overlay').classList.add('open'); $('#drawer').classList.add('open'); };
  window.__closeDrawer = () => { $('#overlay').classList.remove('open'); $('#drawer').classList.remove('open'); };
  window.__dlDocICS = () => downloadICS(window.__docICS || [], 'legispulse-terminy.ics');
  window.__dlOpenICS = () => downloadICS(D.openConsultations.map(o => ({ d: o.end, t: 'Koniec konsultacji KE: ' + o.t, u: o.u })), 'konsultacje-ke.ics');
  window.__dlCalOne = i => { const e = (window.__calList || D.calendar)[i]; if (e) downloadICS([e], `termin-${e.d}.ics`); };
  window.__dlCalAll = () => downloadICS(window.__calList || D.calendar, 'legispulse-kalendarz.ics');

  function route() {
    window.__closeDrawer();
    const h = location.hash.replace(/^#\/?/, '');
    const [path, q] = h.split('?');
    const parts = path.split('/');
    const r = parts[0] || '';
    let html = '';
    if (r === '') html = vLanding();
    else if (r === 'projekty') html = vSearch(q);
    else if (r === 'eu') html = vEU(parts.slice(1).join('/'));
    else if (r === 'akt') html = vSecondaryAct(parts.slice(1).join('/'));
    else if (r === 'wp') html = vWplip(parts.slice(1).join('/'));
    else if (r === 'sejm') html = vSejm(parts.slice(1).join('/'));
    else if (r === 'opoznienia') html = vOverdue(q);
    else if (r === 'konsultacje') html = vConsult();
    else if (r === 'kalendarz') html = vCalendar();
    else if (r === 'zrodla') html = vSources();
    else html = vLanding();

    $('#app').innerHTML = html;
    window.scrollTo(0, 0);
    const navKey = ['eu', 'akt', 'wp', 'sejm'].includes(r) ? 'projekty' : r;
    $$('nav.main-nav a').forEach(a => a.classList.toggle('on', a.dataset.r === navKey));
  }

  saveWatch();
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') window.__closeDrawer();
    if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) {
      const inp = $('#q-input') || $('#lp-q');
      if (inp) { e.preventDefault(); inp.focus(); }
    }
  });
  window.addEventListener('hashchange', route);
  route();
};
if (window.__LAW_DATA__) window.__BOOT_APP__();
