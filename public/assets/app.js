/* NowaLegislacja (v5)
 * Bilingual PL+EN search, interactive link-embedded A-to-Z stepper, smart Polish Senate ping-pong states,
 * adopted EU delegated/implementing acts, right-sidebar voting visualizations, and 0ms Sejm hydration.
 */
window.__BOOT_APP__ = function () {
  'use strict';
  if (window.__APP_BOOTED__) return;
  window.__APP_BOOTED__ = true;

  const D = window.__LAW_DATA__;
  const CFG = window.__SITE_CONFIG__ || { brand: 'NowaLegislacja' };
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
    DELIB_WP_byCONSIL: 'Grupa robocza Rady',
    DELIB_COREPER_byCONSIL: 'Obrady COREPER',
    DELIB_byCONSIL: 'Obrady Rady UE',
    ADP_MAND_NGT_INST_COREPER_byCONSIL: 'Mandat COREPER',
    ADP_GENAPP_byCONSIL: 'Podejście ogólne Rady',
    PART_APPRGEN_byCONSIL: 'Częściowe podejście Rady',
    ADP_POS_R1_byCONSIL: 'Stanowisko Rady (I czyt.)',
    ADP_ACT_byCONSIL: 'Przyjęcie przez Radę UE',
    ENDORS_AGREE_PROVIS_COREPER_byCONSIL: 'Zgoda COREPER (trilog)',
    ENDORSE_AGRPROV_COREPER_byCONSIL: 'Zgoda COREPER (trilog)',
    REF_OF_byEP: 'Komisja wiodąca PE',
    REP_R1_byEP_CMT: 'Sprawozdanie komisji PE',
    ADP_REP_byEP_CMT: 'Przyjęte w komisji PE',
    OPI_R1_byEP_CMT: 'Opinia komisji PE',
    TABLAMEND_byEP_CMT: 'Poprawki w komisji PE',
    ADP_DEC_NGT_INST_byEP_CMT: 'Mandat komisji PE',
    ENDORS_DEC_NGT_INST_byEP: 'Mandat PE do trilogów',
    ADP_AGREE_1ST_byEP_CMT: 'Zgoda komisji PE (trilog)',
    ADP_R1_byEP: 'Stanowisko PE (I czyt.)',
    ADP_R2_byEP: 'Stanowisko PE (II czyt.)',
    ADP_POS_byEP: 'Stanowisko PE',
    VOTE_byEP: 'Głosowanie w PE',
    VOTE_byEP_CMT: 'Głosowanie komisji PE',
    SIGN_byEP_CONSIL: 'Podpis PE i Rady',
    PUB_OJ: 'Publikacja w Dz.Urz. UE',
    WITHDRAW_byCOM: 'Wycofany przez KE',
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
    if (code.includes('EP')) return 'Parlament Europejski';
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

  /* ---------- Build Unified Bilingual Search Index ---------- */
  const euById = new Map(D.eu.map(x => [x.id, x]));
  const wpByNum = new Map(D.wplip.map(x => [x.n, x]));
  const sjByNum = new Map(D.sejm.map(x => [x.n, x]));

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
  function actNature(x) {
    if (x.act) {
      if (x.act[5] === 'L') return { kind: 'dir', label: 'Dyrektywa UE', note: 'Wymaga wdrożenia do prawa polskiego' };
      if (x.act[5] === 'R') return { kind: 'reg', label: 'Rozporządzenie UE', note: 'Stosowane bezpośrednio w całej UE' };
      return { kind: 'dec', label: 'Decyzja UE', note: 'Wiążąca wobec adresatów' };
    }
    const tl = `${x.t || ''} ${x.te || ''}`.toLowerCase();
    if (tl.includes('dyrektyw') || tl.includes('directive')) return { kind: 'dir', label: 'Projekt dyrektywy UE', note: 'Po przyjęciu wymaga wdrożenia w Polsce' };
    if (tl.includes('rozporządzeni') || tl.includes('regulation')) return { kind: 'reg', label: 'Projekt rozporządzenia UE', note: 'Po przyjęciu stosowane bezpośrednio w PL' };
    return { kind: 'dec', label: 'Projekt aktu UE', note: `Procedura ${x.id.split('/').pop()}` };
  }
  function lawTrackerUrl(procId, lang = 'pl') {
    const m = (procId || '').match(/^(\d{4})\/(\d+)\/COD$/);
    return m ? `https://law-tracker.europa.eu/procedure/${m[1]}_${parseInt(m[2], 10)}?lang=${lang}` : null;
  }
  function eurlexProcUrl(procId, lang = 'PL') {
    const m = (procId || '').match(/^(\d{4})\/(\d+)\//);
    return m ? `https://eur-lex.europa.eu/procedure/${lang}/${m[1]}_${parseInt(m[2], 10)}` : null;
  }
  function oeilUrl(procId, lang = 'pl') {
    const m = (procId || '').match(/^(\d{4}\/\d+)\/([A-Z]+)$/);
    return m ? `https://oeil.secure.europarl.europa.eu/oeil/${lang}/procedure-file?reference=${m[1]}(${m[2]})` : null;
  }
  function hysUrl(id, lang = 'pl') {
    return `https://ec.europa.eu/info/law/better-regulation/have-your-say/initiatives/${id}_${lang}`;
  }
  function councilRegUrl(stDoc) {
    return `https://www.consilium.europa.eu/register/en/content/out?typ=SET&i=ADV&RESULTSET=1&DOC_ID=${encodeURIComponent(stDoc)}`;
  }

  function euStatus(x) {
    if (x.cj?.length) return { txt: `Skarga TSUE · ${D.infringements[x.cj[0]]?.caseNo || ''}`, dot: 'red', open: true };
    if (x.dl?.length && x.dl[0] < TODAY && x.nim === 0) return { txt: `Po terminie · ${diffDays(x.dl[0], TODAY)} d`, dot: 'red', open: true };
    if (x.st === 'withdrawn') return { txt: 'Wycofany', dot: '', open: false };
    if (x.st === 'adopted' || x.act) {
      if (x.sj?.length) {
        const s0 = sjByNum.get(x.sj[0]);
        if (s0?.du) return { txt: `Wdrożony · ${s0.du}`, dot: 'green', open: false };
        return { txt: `W Sejmie · Druk ${x.sj[0]}`, dot: 'blue', open: true };
      }
      if (x.dl?.length && x.dl[0] >= TODAY) return { txt: `Wdrożenie do ${fmt(x.dl[0])}`, dot: 'amber', open: true };
      return { txt: 'Przyjęty w UE', dot: 'green', open: false };
    }
    const lastCode = x.ev?.length ? x.ev[x.ev.length - 1][1] : '';
    if (lastCode === 'PUB_OJ' || (x.ev || []).some(([, c]) => c === 'PUB_OJ')) return { txt: 'Przyjęty w UE', dot: 'green', open: false };
    if (lastCode === 'SIGN_byEP_CONSIL' || lastCode === 'ADP_ACT_byCONSIL') return { txt: 'Podpisany · czeka na Dz.Urz. UE', dot: 'green', open: true };
    if (lastCode.includes('AGRPROV') || lastCode.includes('AGREE')) return { txt: 'Porozumienie z trilogów', dot: 'blue', open: true };
    if (lastCode.includes('COREPER')) return { txt: 'W toku · COREPER', dot: 'blue', open: true };
    if (lastCode.includes('WP_')) return { txt: 'W toku · grupa robocza Rady', dot: 'blue', open: true };
    if (lastCode.includes('CONSIL')) return { txt: 'W toku · Rada UE', dot: 'blue', open: true };
    if (lastCode.includes('EP')) return { txt: 'W toku · Parlament Europejski', dot: 'blue', open: true };
    return { txt: 'W toku · Komisja / UE', dot: 'blue', open: true };
  }

  function sejmStatus(x) {
    if (x.du) return { txt: x.du, dot: 'green', open: false };
    const sn = x.sn;
    if (sn?.veto) return { txt: 'Weto / TK', dot: 'red', open: true };
    if (sn?.senBack && !sn?.senDone && !sn?.toPrez && !sn?.prez) return { txt: 'Poprawki Senatu w Sejmie', dot: 'amber', open: true };
    if (sn?.inSen || (sn?.sen && !sn?.senBack && !sn?.senDone)) return { txt: 'W Senacie', dot: 'blue', open: true };
    if (sn?.prez) return { txt: 'Podpisana przez Prezydenta', dot: 'green', open: false };
    if (x.typ === 'projekt uchwały' && x.p) return { txt: 'Uchwała podjęta', dot: 'green', open: false };
    if (sn?.toPrez || (sn?.senDone && !x.du)) return { txt: 'Czeka na podpis Prezydenta', dot: 'blue', open: true };
    if (x.p) return { txt: 'Uchwalona w Sejmie', dot: 'green', open: false };
    return { txt: 'W Sejmie', dot: 'blue', open: true };
  }

  const ALL = [];
  for (const x of D.eu) {
    const st = euStatus(x);
    const actNum = x.act ? actHuman(x.act) : '';
    const alias = EU_ALIASES[x.id] || '';
    ALL.push({
      uid: 'eu:' + x.id,
      kind: 'eu',
      href: '#/eu/' + encodeURIComponent(x.id),
      code: x.id,
      sub: [comHuman(x.com), x.act || ''].filter(Boolean).join(' · '),
      title: x.t,
      titleEn: x.te || x.hys?.te || '',
      date: x.ld || x.d || '',
      stTxt: st.txt,
      stDot: st.dot,
      open: st.open,
      hasHys: !!x.hys,
      hasPl: !!(x.wp?.length || x.sj?.length),
      secCount: (x.sec || []).length,
      hayPl: norm(`${x.id} ${x.id.replace('/COD', '(COD)')} ${x.com} ${comHuman(x.com)} ${x.act} ${actNum} ${x.t} ${x.hys?.t || ''} ${x.hys?.dg || ''} ${(x.wp || []).join(' ')} ${(x.sj || []).map(n => 'druk ' + n).join(' ')}`),
      hayEn: norm(`${x.te || ''} ${x.hys?.te || ''} ${alias}`),
      raw: x,
    });
  }
  for (const s of (D.secondaryActs || [])) {
    ALL.push({
      uid: 'sec:' + s.c,
      kind: 'sec',
      href: s.proc ? '#/eu/' + encodeURIComponent(s.proc) : `https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:${s.c}`,
      ext: !s.proc,
      code: s.c,
      sub: [s.k === 'del' ? 'Akt delegowany UE' : 'Akt wykonawczy UE', s.proc ? 'akt bazowy: ' + s.proc : 'baza: ' + s.base].join(' · '),
      title: s.t,
      titleEn: s.te || '',
      date: s.d || '',
      stTxt: s.k === 'del' ? 'Akt delegowany' : 'Akt wykonawczy',
      stDot: 'green',
      open: false,
      hasHys: false,
      hasPl: false,
      hayPl: norm(`${s.c} ${actHuman(s.c)} ${s.base} ${s.proc} ${s.t} delegowany wykonawczy`),
      hayEn: norm(`${s.te || ''} delegated implementing`),
      raw: s,
    });
  }
  for (const x of D.wplip) {
    const isOpen = !x.st;
    const isWithdrawn = x.st === 'Wycofany';
    ALL.push({
      uid: 'wp:' + x.n,
      kind: 'wp',
      href: '#/wp/' + encodeURIComponent(x.n),
      code: x.n,
      sub: [x.org, x.typ === 'C' ? 'wdraża UE' : '', x.pl ? 'plan RM: ' + x.pl : ''].filter(Boolean).join(' · '),
      title: x.t,
      titleEn: '',
      date: x.d || '',
      stTxt: isWithdrawn ? 'Wycofany' : (x.sj ? `W Sejmie · Druk ${x.sj}` : (x.st ? 'Przyjęty przez RM' : 'Etap rządowy')),
      stDot: isWithdrawn ? '' : (x.sj ? 'blue' : (x.st ? 'green' : 'amber')),
      open: isOpen,
      hasHys: false,
      hasPl: true,
      hayPl: norm(`${x.n} ${x.org} ${x.t} ${x.g} ${(x.eu || []).join(' ')} ${x.sj || ''}`),
      hayEn: '',
      raw: x,
    });
  }
  for (const x of D.sejm) {
    const st = sejmStatus(x);
    ALL.push({
      uid: 'sejm:' + x.n,
      kind: 'sejm',
      href: '#/sejm/' + encodeURIComponent(x.n),
      code: 'Druk ' + x.n,
      sub: [x.typ, x.ue ? 'wdraża UE' : '', x.du || ''].filter(Boolean).join(' · '),
      title: x.t,
      titleEn: '',
      date: x.prom || x.cd || x.d || '',
      stTxt: st.txt,
      stDot: st.dot,
      open: st.open,
      hasHys: false,
      hasPl: true,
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
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NowaLegislacja//PL', 'CALSCALE:GREGORIAN'];
    events.forEach((ev, i) => {
      const dt = (ev.d || '').replace(/-/g, '');
      if (!/^\d{8}$/.test(dt)) return;
      const next = new Date(new Date(ev.d).getTime() + 86400000).toISOString().slice(0, 10).replace(/-/g, '');
      lines.push('BEGIN:VEVENT', `UID:nl-${dt}-${i}@nowalegislacja`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${dt}`, `DTEND;VALUE=DATE:${next}`, `SUMMARY:${icsEsc(ev.t)}`, ...(ev.u ? [`URL:${ev.u}`] : []), 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename || 'nowalegislacja-terminy.ics';
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }

  /* ---------- Bilingual Search Engine (PL + EN across ALL records) ---------- */
  const searchState = { q: '', scope: 'all', openOnly: false, hysOnly: false, stage: '', org: '', limit: 25 };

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

  function runSearch(q, scope = 'all', openOnly = false, hysOnly = false, stage = '', org = '') {
    const nq = norm(q);
    const tokens = nq ? nq.split(/\s+/).filter(Boolean) : [];
    const out = [];
    for (let i = 0; i < ALL.length; i++) {
      const it = ALL[i];
      if (scope !== 'all' && it.kind !== scope) continue;
      if (openOnly && !it.open) continue;
      if (hysOnly && !it.hasHys) continue;
      if (stage === 'hot' && !(it.kind === 'sejm' && isHotSejm(it.raw))) continue;
      if (org && !(it.kind === 'wp' && (it.raw.org || '') === org)) continue;
      if (!tokens.length) {
        if (scope === 'all' && it.kind === 'sec') continue; // keep default feed focused unless searching or filtering secondary acts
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
    if (tokens.length) out.sort((a, b) => b.score - a.score || (b.it.date || '').localeCompare(a.it.date || ''));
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
    return `<div class="pipeline" style="--cols:${steps.length}">${steps.map(s => {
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
        <span>Wstrz.: <b>${abstain ?? 0}</b></span>
        ${notPart != null ? `<span>Brak: ${notPart}</span>` : ''}
      </div>
      ${detailsHtml || ''}
    </div>`;
  }

  /* ---------- VIEW 1: LIGHT, BUSINESS-FOCUSED ONE-PAGER (#/) ---------- */
  function vLanding() {
    const addDays = n => new Date(new Date(TODAY).getTime() + n * 86400000).toISOString().slice(0, 10);
    const in14 = addDays(14);
    const in180 = addDays(180);

    const overdueNT = D.overdue.filter(o => !TECH_DIR.test(o.t));
    const avgOverdueDays = overdueNT.length
      ? Math.round(overdueNT.reduce((a, o) => a + Math.max(0, diffDays(o.dl, TODAY)), 0) / overdueNT.length)
      : 0;
    const upcoming180 = D.upcoming.filter(u => u.dl >= TODAY && u.dl <= in180).length;
    const regEif180 = D.eu.filter(e => (e.eif || []).some(dt => dt >= TODAY && dt <= in180)).length;
    const hysClosing14 = D.openConsultations.filter(c => c.end && c.end <= in14).length;
    const sec2026 = (D.secondaryActs || []).filter(a => (a.d || '') >= '2026-01-01').length;

    const pingPongCnt = D.sejm.filter(s => s.sn && s.sn.senBack && !s.sn.senDone && !s.sn.toPrez && !s.sn.prez && !s.du).length;
    const inSenCnt = D.sejm.filter(s => s.sn && (s.sn.inSen || (s.sn.sen && !s.sn.senBack && !s.sn.senDone)) && !s.du).length;
    const atPrezCnt = D.sejm.filter(s => s.sn && !s.du && !s.sn.prez && (s.sn.toPrez || s.sn.senDone)).length;
    const hotPlCount = pingPongCnt + inSenCnt + atPrezCnt;

    // Top 5 active ministries in Wykaz RM (open drafts)
    const minCounts = {};
    for (const w of D.wplip) {
      if (!w.org || /Zrealizowany|Wycofany/i.test(w.st || '')) continue;
      minCounts[w.org] = (minCounts[w.org] || 0) + 1;
    }
    const topMin = Object.entries(minCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const maxMin = topMin[0]?.[1] || 1;

    const openTop = D.openConsultations.slice(0, 3);
    const recentEu = ALL.filter(a => a.kind === 'eu').slice(0, 2);
    const recentSejm = ALL.filter(a => a.kind === 'sejm' && a.raw.typ === 'projekt ustawy').slice(0, 1);
    const recentFeed = [...recentEu, ...recentSejm].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const totalCore = D.eu.length + D.wplip.length + D.sejm.length;

    setTimeout(() => {
      const inp = $('#lp-q');
      const clr = $('#lp-clr');
      const dd = $('#lp-dd');
      if (!inp || !dd) return;

      function updateDD() {
        const val = inp.value.trim();
        clr.classList.toggle('hide', !val);
        if (!val) { dd.classList.add('hide'); dd.innerHTML = ''; return; }
        const hits = runSearch(val, 'all', false, false);
        const top = hits.slice(0, 6);
        if (!top.length) {
          dd.innerHTML = `<div style="padding:14px 16px" class="small muted">Brak trafień dla „${esc(val)}”. Wciśnij Enter, żeby przejść do pełnej wyszukiwarki.</div>`;
        } else {
          dd.innerHTML = top.map(({ it, matchedEn }) => `<a class="live-dd-item" href="${it.href}" ${it.ext ? 'target="_blank" rel="noopener"' : ''}>
            <div style="min-width:0">
              <div class="rrow-meta" style="margin-bottom:2px">
                <span class="rrow-src ${it.kind === 'eu' || it.kind === 'sec' ? 'eu' : 'pl'}">${it.kind === 'eu' ? 'UE' : (it.kind === 'sec' ? 'Akt wyk./del. UE' : (it.kind === 'wp' ? 'Wykaz RM' : 'Sejm RP'))}</span>
                <span>·</span><span>${esc(it.code)}</span>
                ${it.hasHys ? '<span class="rrow-chip">Have Your Say</span>' : ''}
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

    const euSteps = ['Konsultacje KE', 'Wniosek COM', 'Rada UE', 'Parlament Europejski', 'Trilogi', 'Dz.Urz. UE'];
    const plSteps = ['Wykaz RM', 'RCL', 'Sejm', 'Senat', 'Prezydent', 'Dziennik Ustaw'];

    return `<div class="view">
      <section class="lp-hero">
        <div class="wrap">
          <div class="lp-hero-inner">
            <div class="eyebrow"><span class="eyebrow-dot"></span>${totalCore.toLocaleString('pl-PL')} spraw z UE i Polski · ${(D.secondaryActs || []).length.toLocaleString('pl-PL')} aktów del./wyk. · ${fmt(TODAY)}</div>
            <h1 class="lp-title">Sprawdź, na jakim etapie jest ustawa.</h1>
            <p class="subtitle">Od konsultacji w Brukseli po polski Dziennik Ustaw. Wyszukuj po polsku i po angielsku.</p>

            <div class="lp-search-wrap">
              <div class="search-box">
                <span class="muted">${ICO_SEARCH}</span>
                <input id="lp-q" type="text" placeholder="Szukaj PL lub EN: nazwa, CBAM, AI Act, nr UE, UC lub druk Sejmu…" autocomplete="off">
                <button type="button" id="lp-clr" class="search-clear hide" aria-label="Wyczyść">×</button>
                <a class="btn dark sm" href="#/projekty" onclick="const v=document.getElementById('lp-q').value.trim();if(v){this.href='#/projekty?q='+encodeURIComponent(v)}">Szukaj</a>
              </div>
              <div id="lp-dd" class="live-dd hide"></div>
            </div>

            <div class="quick-hints">
              <span>Sprawdź teraz:</span>
              <a class="hint-chip" href="#/eu/2021%2F0214%2FCOD">CBAM (UE → Dz.U. + akty wyk.)</a>
              <a class="hint-chip" href="#/eu/2025%2F0363%2FCOD">OIPE (7 etapów bezp.)</a>
              <a class="hint-chip" href="#/sejm/3087">Druk 3087 (poprawki Senatu)</a>
              <a class="hint-chip" href="#/projekty?scope=sec">Akty del. i wyk. UE</a>
            </div>
          </div>

          <!-- BUSINESS-IMPACT SIGNAL STRIP (Point 3: real numbers that hit company operations!) -->
          <div class="biz-strip">
            <a class="biz-card" href="#/kalendarz">
              <div class="biz-card-k">Obowiązki UE · 180 dni</div>
              <div class="biz-card-n brand">${upcoming180 + regEif180}</div>
              <div class="biz-card-s">${upcoming180} dyrektyw + ${regEif180} rozporządzeń UE wchodzi w życie w pół roku</div>
              <div class="biz-card-foot">Otwórz kalendarz terminów →</div>
            </a>
            <a class="biz-card alert" href="#/konsultacje">
              <div class="biz-card-k">Okno wpływu · 14 dni</div>
              <div class="biz-card-n ${hysClosing14 ? 'red' : 'brand'}">${hysClosing14}</div>
              <div class="biz-card-s">konsultacji KE zamyka się w 2 tygodnie (z ${D.openConsultations.length} otwartych)</div>
              <div class="biz-card-foot">Zgłoś opinię w Have Your Say →</div>
            </a>
            <a class="biz-card" href="#/projekty?scope=sejm&stage=hot">
              <div class="biz-card-k">Ostatnia prosta w PL</div>
              <div class="biz-card-n amber">${hotPlCount}</div>
              <div class="biz-card-s">${atPrezCnt} u Prezydenta · ${inSenCnt} w Senacie · ${pingPongCnt} poprawki Senatu</div>
              <div class="biz-card-foot">Zobacz pilne ustawy →</div>
            </a>
            <a class="biz-card" href="#/projekty?scope=sec">
              <div class="biz-card-k">Normy techniczne UE · 2026</div>
              <div class="biz-card-n">${sec2026}</div>
              <div class="biz-card-s">aktów delegowanych i wykonawczych UE wydanych w 2026 r.</div>
              <div class="biz-card-foot">Przeglądaj wszystkie ${(D.secondaryActs || []).length} →</div>
            </a>
          </div>

          <div class="ribbon-card">
            <div class="ribbon-row">
              <span class="ribbon-tag eu">Tor UE</span>
              <div class="ribbon-flow">${euSteps.map(s => `<span>${s}</span>`).join('<span class="ribbon-sep">→</span>')}</div>
              <a class="ribbon-link" href="#/projekty?scope=eu">${D.eu.length.toLocaleString('pl-PL')} procedur →</a>
            </div>
            <div class="ribbon-row">
              <span class="ribbon-tag">Tor PL</span>
              <div class="ribbon-flow">${plSteps.map(s => `<span>${s}</span>`).join('<span class="ribbon-sep">→</span>')}</div>
              <a class="ribbon-link" href="#/projekty?scope=sejm">${(D.wplip.length + D.sejm.length).toLocaleString('pl-PL')} projektów →</a>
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
                <a class="xs ext-link" href="#/projekty">Wszystkie ${totalCore.toLocaleString('pl-PL')} →</a>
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
              <p class="small muted mt-2" style="max-width:44ch;line-height:1.6">Tyle wynosi średnie opóźnienie Polski przy <b>${overdueNT.length} zaległych dyrektywach UE</b> (${D.infringements.length} skarg KE w TSUE). Zaległe akty są później często uchwalane w Sejmie w trybie przyspieszonym (mediana: <b>${D.stats.sejmUeDur?.median || '44'} dni</b> vs ~${D.stats.epCodDur ? Math.round(D.stats.epCodDur.median / 30) : '17'} mies. w UE).</p>
              <div class="mt-2" style="display:flex;gap:8px;flex-wrap:wrap">
                <a class="btn sm" href="#/opoznienia">Zaległe dyrektywy (${overdueNT.length}) →</a>
                <a class="btn sm" href="#/opoznienia?tab=tsue">Skargi w TSUE (${D.infringements.length}) →</a>
              </div>
            </div>
            <div>
              <div class="feed-col-head" style="margin-bottom:4px">
                <h3>Gdzie powstaje najwięcej przepisów (Wykaz RM)</h3>
                <a class="xs ext-link" href="#/projekty?scope=wp">Wykaz RM →</a>
              </div>
              <p class="xs muted" style="margin:0 0 8px">Kliknij resort, aby odfiltrować otwarte projekty rządowe wpływające na daną branżę.</p>
              <div class="min-bars">
                ${topMin.map(([org, cnt]) => `<a class="min-row" href="#/projekty?scope=wp&org=${encodeURIComponent(org)}&open=1">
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

  /* ---------- VIEW 2: FULL BILINGUAL SEARCH (#/projekty) ---------- */
  function vSearch(qStr) {
    const params = new URLSearchParams(qStr || '');
    if (params.has('q')) searchState.q = params.get('q') || '';
    if (params.has('scope')) searchState.scope = params.get('scope') || 'all';
    if (params.has('hys')) searchState.hysOnly = params.get('hys') === '1';
    searchState.openOnly = params.has('open') ? params.get('open') === '1' : false;
    searchState.stage = params.get('stage') || '';
    searchState.org = params.get('org') || '';

    const totalCore = D.eu.length + D.wplip.length + D.sejm.length;

    setTimeout(() => {
      const inp = $('#q-input');
      const clearBtn = $('#q-clear');
      const listEl = $('#q-list');
      const barEl = $('#q-bar');
      const moreWrap = $('#q-more');
      const extraWrap = $('#q-extra-chip');

      function renderResults() {
        const res = runSearch(searchState.q, searchState.scope, searchState.openOnly, searchState.hysOnly, searchState.stage, searchState.org);
        clearBtn.classList.toggle('hide', !searchState.q);
        if (extraWrap) {
          const chips = [];
          if (searchState.stage === 'hot') chips.push(`<button type="button" class="pill on" id="clr-stage">Ostatnia prosta (Senat / Prezydent) ×</button>`);
          if (searchState.org) chips.push(`<button type="button" class="pill on" id="clr-org">Resort: ${esc(searchState.org)} ×</button>`);
          extraWrap.innerHTML = chips.join('');
          $('#clr-stage')?.addEventListener('click', () => { searchState.stage = ''; renderResults(); });
          $('#clr-org')?.addEventListener('click', () => { searchState.org = ''; renderResults(); });
        }
        const shown = res.slice(0, searchState.limit);
        barEl.innerHTML = searchState.q
          ? `<span>Znaleziono <b style="color:var(--ink)">${res.length.toLocaleString('pl-PL')}</b> wyników dla „${esc(searchState.q)}”</span><span>Wyszukiwanie PL + EN · sortowanie: trafność</span>`
          : `<span>Realne sprawy w filtrze · <b style="color:var(--ink)">${res.length.toLocaleString('pl-PL')}</b></span><span>Dane z ${fmt(TODAY)}</span>`;

        if (!shown.length) {
          listEl.innerHTML = `<div class="box subtle mt-2"><p class="small" style="margin:0">Brak wyników dla „<b>${esc(searchState.q)}</b>” w bieżącym filtrze. Możesz wpisać polską lub angielską nazwę (np. <code>CBAM</code>, <code>industrial emissions</code>, <code>batteries</code>), numer procedury, CELEX, <code>UC</code>/<code>UD</code> lub druk Sejmu.</p></div>`;
          moreWrap.innerHTML = '';
          return;
        }
        listEl.innerHTML = shown.map(({ it, matchedEn }) => `<a class="rrow" href="${it.href}" ${it.ext ? 'target="_blank" rel="noopener"' : ''}>
          <div>
            <div class="rrow-meta">
              <span class="rrow-src ${it.kind === 'eu' || it.kind === 'sec' ? 'eu' : 'pl'}">${it.kind === 'eu' ? 'UE' : (it.kind === 'sec' ? 'Akt del./wyk. UE' : (it.kind === 'wp' ? 'Rząd · Wykaz RM' : 'Sejm RP'))}</span>
              <span>·</span><span>${esc(it.code)}</span>
              ${it.sub ? `<span>·</span><span>${esc(it.sub)}</span>` : ''}
              ${it.date ? `<span>·</span><span>${fmt(it.date)}</span>` : ''}
              ${it.kind === 'eu' && it.hasHys ? '<span class="rrow-chip">Have Your Say</span>' : ''}
              ${it.kind === 'eu' && it.secCount ? `<span class="rrow-chip pl">${it.secCount} aktów wyk./del.</span>` : ''}
              ${it.kind === 'eu' && it.hasPl ? '<span class="rrow-chip pl">Wdrożenie PL</span>' : ''}
            </div>
            <div class="rrow-title">${esc(it.title)}</div>
            ${(matchedEn || searchState.scope === 'sec') && it.titleEn ? `<div class="rrow-en">EN: ${esc(it.titleEn)}</div>` : ''}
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

      inp.addEventListener('input', () => { searchState.q = inp.value; searchState.limit = 25; renderResults(); });
      clearBtn.addEventListener('click', () => { inp.value = ''; searchState.q = ''; searchState.limit = 25; inp.focus(); renderResults(); });
      $('#scope-pills').addEventListener('click', e => {
        const b = e.target.closest('[data-scope]');
        if (!b) return;
        searchState.scope = b.dataset.scope;
        if (searchState.scope !== 'sejm') searchState.stage = '';
        if (searchState.scope !== 'wp') searchState.org = '';
        searchState.limit = 25;
        $$('#scope-pills [data-scope]').forEach(x => x.classList.toggle('on', x === b));
        renderResults();
      });
      $('#open-only').addEventListener('change', e => { searchState.openOnly = e.target.checked; searchState.limit = 25; renderResults(); });
      $('#hys-only').addEventListener('change', e => { searchState.hysOnly = e.target.checked; searchState.limit = 25; renderResults(); });
      renderResults();
    }, 0);

    return `<div class="view"><div class="wrap-narrow">
      <section class="search-hero">
        <h1 class="hero-title">Wyszukiwarka spraw</h1>
        <p class="subtitle small">Wpisz nazwę po polsku lub po angielsku, akronim (CBAM, AI Act, IED), numer procedury UE, UC/UD albo druk Sejmu.</p>

        <div class="search-box mt-2">
          <span class="muted">${ICO_SEARCH}</span>
          <input id="q-input" type="text" value="${esc(searchState.q)}" placeholder="Szukaj PL lub EN: nazwa, temat, 2025/0395, CELEX, UC/UD lub druk Sejmu…" autocomplete="off">
          <button type="button" id="q-clear" class="search-clear hide" aria-label="Wyczyść">×</button>
        </div>

        <div class="filter-strip">
          <div class="filter-group" id="scope-pills">
            <button type="button" class="pill ${searchState.scope === 'all' ? 'on' : ''}" data-scope="all">Wszystko <span class="cnt">${totalCore.toLocaleString('pl-PL')}</span></button>
            <button type="button" class="pill ${searchState.scope === 'eu' ? 'on' : ''}" data-scope="eu">Unia Europejska <span class="cnt">${D.eu.length.toLocaleString('pl-PL')}</span></button>
            <button type="button" class="pill ${searchState.scope === 'sec' ? 'on' : ''}" data-scope="sec">Akty del. / wyk. UE <span class="cnt">${(D.secondaryActs || []).length.toLocaleString('pl-PL')}</span></button>
            <button type="button" class="pill ${searchState.scope === 'wp' ? 'on' : ''}" data-scope="wp">Wykaz RM <span class="cnt">${D.wplip.length.toLocaleString('pl-PL')}</span></button>
            <button type="button" class="pill ${searchState.scope === 'sejm' ? 'on' : ''}" data-scope="sejm">Sejm RP <span class="cnt">${D.sejm.length.toLocaleString('pl-PL')}</span></button>
            <span id="q-extra-chip" class="filter-group"></span>
          </div>
          <div class="filter-group">
            <label class="xs muted" style="display:inline-flex;align-items:center;gap:5px;cursor:pointer">
              <input type="checkbox" id="open-only" ${searchState.openOnly ? 'checked' : ''}> w toku
            </label>
            <label class="xs muted" style="display:inline-flex;align-items:center;gap:5px;cursor:pointer">
              <input type="checkbox" id="hys-only" ${searchState.hysOnly ? 'checked' : ''}> z Have Your Say
            </label>
          </div>
        </div>
      </section>

      <div class="results-bar" id="q-bar"></div>
      <div class="results-list" id="q-list"></div>
      <div class="load-more" id="q-more"></div>
    </div></div>`;
  }

  /* ---------- VIEW 3: EU PROCEDURE DETAIL (#/eu/:id) — INTERACTIVE A-TO-Z, DELEGATED ACTS, NO TIMELINE CLUTTER ---------- */
  let euViewLang = 'pl';

  function vEU(procIdEnc) {
    const procId = decodeURIComponent(procIdEnc || '');
    const x = euById.get(procId);
    if (!x) return `<div class="wrap-narrow"><div class="page-head"><a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a><h1>Nie znaleziono procedury ${esc(procId)}</h1></div></div>`;

    const isEn = euViewLang === 'en' && !!(x.te || x.hys?.te);
    const L_UP = isEn ? 'EN' : 'PL';
    const L_LO = isEn ? 'en' : 'pl';
    const uid = 'eu:' + x.id;
    const ev = x.ev || [];
    const nature = actNature(x);

    const councilEvs = ev.filter(([, c]) => c.includes('CONSIL') || c.includes('COREPER'));
    const epEvs = ev.filter(([, c]) => c.includes('EP'));
    const triEvs = ev.filter(([, c]) => /AGREE|AGRPROV|SIGN|ADP_ACT_byCONSIL|MAND|NGT_INST/.test(c));
    const lastCouncil = councilEvs.slice(-1)[0] || null;
    const lastEP = epEvs.slice(-1)[0] || null;
    const lastTri = triEvs.slice(-1)[0] || null;
    const hasTrilogueAgree = ev.some(([, c]) => /AGREE|AGRPROV|SIGN|ADP_ACT_byCONSIL/.test(c));
    const hasMandate = ev.some(([, c]) => /MAND|GENAPP|APPRGEN|NGT_INST/.test(c));
    const hasOJ = x.st === 'adopted' || !!x.act || ev.some(([, c]) => c === 'PUB_OJ');
    const isDir = nature.kind === 'dir';
    const isReg = nature.kind === 'reg';
    const dl = x.dl?.[0] || null;
    const isLate = !!(isDir && dl && dl < TODAY && x.nim === 0);

    const linkedWp = (x.wp || []).map(n => wpByNum.get(n)).filter(Boolean);
    const linkedSj = (x.sj || []).map(n => sjByNum.get(n)).filter(Boolean);
    const linkedCj = (x.cj || []).map(i => D.infringements[i]).filter(Boolean);
    const actNum = x.act ? actHuman(x.act).split(' ').pop() : null;
    const linkedComit = actNum ? D.comitology.filter(c => c.ba.includes(actNum)) : [];
    const secActs = x.sec || [];

    const firstSj = linkedSj[0] || null;
    const firstWp = linkedWp[0] || null;
    const hys = x.hys || null;

    const ltUrl = lawTrackerUrl(x.id, L_LO);
    const procUrl = eurlexProcUrl(x.id, L_UP);
    const oeil = oeilUrl(x.id, L_LO);
    const eurlexProp = `https://eur-lex.europa.eu/legal-content/${L_UP}/TXT/?uri=CELEX:${x.com}`;
    const eurlexAct = x.act ? `https://eur-lex.europa.eu/legal-content/${L_UP}/TXT/?uri=CELEX:${x.act}` : null;
    const ojDate = ev.find(([, c]) => c === 'PUB_OJ')?.[0] || (x.act ? x.ld : '');

    const isNleNoEp = x.id.endsWith('/NLE') && !lastEP;
    const directRegNoPl = isReg && !firstWp && !firstSj;

    // Interactive Track 1: EU Steps 1–6 (or unified 7 steps for direct-application EU regulations with no PL bill!)
    const trackEu = [
      {
        idx: 1, n: 'Konsultacje KE',
        s: hys ? (hys.st === 'OPEN' ? 'cur' : 'done') : 'na',
        meta: hys ? (hys.fb ? `${hys.fb.toLocaleString('pl-PL')} opinii` : 'Have Your Say') : 'brak konsultacji',
        d: hys?.cd || '',
        url: hys ? hysUrl(hys.id, L_LO) : '',
        linkLabel: hys ? `Have Your Say` : '',
        ext: true,
      },
      {
        idx: 2, n: 'Wniosek KE',
        s: x.d ? 'done' : 'pend',
        meta: comHuman(x.com),
        d: x.d,
        url: eurlexProp,
        linkLabel: 'Tekst COM',
        ext: true,
      },
      {
        idx: 3, n: 'Rada UE',
        s: hasOJ || hasTrilogueAgree ? 'done' : (lastCouncil ? 'cur' : 'pend'),
        meta: lastCouncil ? evShort(lastCouncil[1]) : 'oczekuje',
        d: lastCouncil ? lastCouncil[0] : '',
        url: x.cdoc ? councilRegUrl(x.cdoc) : (ltUrl || procUrl || ''),
        linkLabel: x.cdoc ? x.cdoc.replace(/\s+INIT$/, '') : (lastCouncil ? 'Rada UE' : ''),
        ext: true,
      },
      {
        idx: 4, n: 'Parlament UE',
        s: isNleNoEp ? 'na' : (hasOJ || hasTrilogueAgree ? 'done' : (lastEP ? 'cur' : 'pend')),
        meta: isNleNoEp ? 'bez udziału PE' : (lastEP ? evShort(lastEP[1]) : 'oczekuje'),
        d: lastEP ? lastEP[0] : '',
        url: (!isNleNoEp && (lastEP || x.id.endsWith('/COD'))) ? (oeil || '') : '',
        linkLabel: (!isNleNoEp && lastEP) ? 'Karta PE' : '',
        ext: true,
      },
      {
        idx: 5, n: 'Trilogi i przyjęcie',
        s: hasOJ ? 'done' : (hasTrilogueAgree || hasMandate ? 'cur' : 'pend'),
        meta: lastTri ? evShort(lastTri[1]) : (isNleNoEp ? 'przyjęcie w Radzie' : 'przed trilogiem'),
        d: lastTri ? lastTri[0] : '',
        url: x.tdoc ? councilRegUrl(x.tdoc) : (eurlexAct || procUrl || ltUrl || ''),
        linkLabel: (hasTrilogueAgree || hasMandate || hasOJ) ? (x.tdoc ? 'Tekst poroz.' : 'Teksty i etap') : '',
        ext: true,
      },
      {
        idx: 6, n: 'Dz.Urz. UE',
        s: hasOJ ? 'done' : 'pend',
        meta: x.act ? actHuman(x.act).replace(/^(Rozporządzenie|Dyrektywa|Decyzja)\s+/, '') : (hasOJ ? 'opublikowany' : 'przed publikacją'),
        d: ojDate,
        url: eurlexAct || '',
        linkLabel: eurlexAct ? 'Dz.Urz. UE' : '',
        ext: true,
      },
    ];

    if (directRegNoPl) {
      trackEu.push({
        idx: 7, n: 'Stosowanie w Polsce',
        s: hasOJ ? 'done' : 'pend',
        meta: hasOJ ? 'bezpośrednie' : 'po Dz.Urz. UE',
        d: x.eif?.[0] || '',
        url: eurlexAct || '',
        linkLabel: eurlexAct ? 'Tekst UE' : '',
        ext: true,
      });
    }

    // Interactive Track 2: Polish Steps 7–12 (only rendered for directives, decisions with PL action, or regulations with a linked PL enforcement bill!)
    const plDone = !!(firstSj?.du || (isDir && x.nim > 0) || (directRegNoPl && hasOJ));
    const sn = firstSj?.sn || null;
    const plSenDone = !!(sn?.senDone || sn?.toPrez || sn?.prez || firstSj?.du);
    const plPingPong = !!(sn && (sn.sen || sn.senBack) && sn.senBack && !plSenDone);
    const plInSen = !!(sn && (sn.inSen || (sn.sen && !sn.senBack && !plSenDone)));

    const trackPl = directRegNoPl ? [] : [
      {
        idx: 7, n: 'Wykaz RM',
        s: firstWp || firstSj ? 'done' : (isLate ? 'late' : 'pend'),
        meta: firstWp ? firstWp.n : 'brak wpisu',
        d: firstWp?.d || '',
        url: firstWp ? '#/wp/' + encodeURIComponent(firstWp.n) : '',
        linkLabel: firstWp ? firstWp.n : '',
      },
      {
        idx: 8, n: 'Konsultacje i RCL',
        s: firstSj || firstWp?.st === 'Zrealizowany' ? 'done' : (firstWp ? 'cur' : (isLate ? 'late' : 'pend')),
        meta: sn?.rcl || (firstWp?.pl ? trunc(firstWp.pl, 18) : ''),
        url: sn?.rclU || (firstWp ? `https://legislacja.rcl.gov.pl/lista?search=${encodeURIComponent(firstWp.n)}` : ''),
        linkLabel: (sn?.rclU || firstWp) ? 'RCL' : '',
        ext: true,
      },
      {
        idx: 9, n: 'Sejm',
        s: plPingPong ? 'amend' : (firstSj ? (firstSj.p || plInSen || plSenDone ? 'done' : 'cur') : 'pend'),
        meta: plPingPong ? (/odrzucił/i.test(sn?.senPos || '') ? 'Weto Senatu w Sejmie' : 'Poprawki Senatu') : (firstSj ? `Druk ${firstSj.n}` : ''),
        d: firstSj?.cd || firstSj?.d || '',
        url: firstSj ? '#/sejm/' + encodeURIComponent(firstSj.n) : '',
        linkLabel: firstSj ? `Druk ${firstSj.n}` : '',
      },
      {
        idx: 10, n: 'Senat',
        s: plPingPong ? 'sen-back' : (plSenDone ? 'done' : (plInSen ? 'cur' : 'pend')),
        meta: plPingPong ? (/odrzucił/i.test(sn?.senPos || '') ? 'Odrzucił ustawę' : 'Wprowadził poprawki') : (sn?.senBack ? 'Poprawki rozpatrzone' : (/nie wniósł/i.test(sn?.senPos || '') ? 'Bez poprawek' : (plInSen ? 'W Senacie' : (plSenDone ? 'Zakończony' : '')))),
        d: sn?.sen || '',
        url: firstSj && (sn?.sen || plInSen) ? `https://www.sejm.gov.pl/Sejm10.nsf/PrzebiegProc.xsp?nr=${firstSj.n}` : '',
        linkLabel: firstSj && (sn?.sen || plInSen) ? 'Stanowisko' : '',
        ext: true,
      },
      {
        idx: 11, n: 'Prezydent',
        s: sn?.veto ? 'late' : (sn?.prez || firstSj?.du ? 'done' : (sn?.toPrez || (plSenDone && !sn?.prez && !firstSj?.du) ? 'cur' : 'pend')),
        meta: sn?.veto ? 'Weto / TK' : (sn?.prez || firstSj?.du ? 'Podpisana' : (sn?.toPrez || plSenDone ? 'Czeka na podpis' : '')),
        d: sn?.prez || sn?.toPrez || '',
        url: (sn?.prez || firstSj?.du) ? 'https://www.prezydent.pl/prawo/ustawy-podpisane' : '',
        linkLabel: (sn?.prez || firstSj?.du) ? 'Prezydent' : '',
        ext: true,
      },
      {
        idx: 12, n: 'Dziennik Ustaw',
        s: plDone ? 'done' : (isLate ? 'late' : 'pend'),
        meta: firstSj?.du || (x.nim > 0 ? `Zgłoszenia NIM: ${x.nim}` : (dl ? 'do ' + fmt(dl) : '')),
        d: firstSj?.prom || '',
        url: firstSj?.eli ? `https://eli.gov.pl/eli/${firstSj.eli}/ogl` : '',
        linkLabel: firstSj?.eli ? 'Dz.U.' : '',
        ext: true,
      },
    ];

    const st = euStatus(x);
    const lastEv = ev.length ? ev[ev.length - 1] : null;
    const latestDate = firstSj?.prom || firstSj?.cd || x.ld || x.d;
    const lastSummary = firstSj?.du
      ? `${fmt(firstSj.prom || firstSj.cd)} · Ogłoszono polską ustawę wdrażającą (${firstSj.du}).`
      : (lastEv ? `${fmt(lastEv[0])} · ${evShort(lastEv[1])}.` : `Wniosek złożony ${fmt(x.d)}.`);

    const icsEvents = [];
    (x.dl || []).forEach(d => icsEvents.push({ d, t: `Termin transpozycji: ${x.t.slice(0, 100)}`, u: eurlexAct || eurlexProp }));
    (x.eif || []).forEach(d => icsEvents.push({ d, t: `Stosowanie aktu UE: ${x.t.slice(0, 100)}`, u: eurlexAct || eurlexProp }));
    if (hys && hys.st === 'OPEN' && hys.ce) icsEvents.push({ d: hys.ce, t: `Koniec konsultacji KE: ${hys.t.slice(0, 100)}`, u: hysUrl(hys.id) });
    window.__docICS = icsEvents;

    setTimeout(() => { loadLiveVotesSidebar(x.id); }, 0);

    const displayTitle = isEn ? (x.te || x.t) : x.t;
    const altTitle = isEn ? x.t : (x.te && x.te !== x.t ? x.te : '');

    return `<div class="view"><div class="wrap">
      <div class="doc-head">
        <a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a>
        <div class="doc-top-bar">
          <div class="doc-ids">UNIA EUROPEJSKA · ${esc(x.id)} · ${esc(comHuman(x.com))}${x.act ? ' · ' + esc(actHuman(x.act)) : ''}</div>
          <div class="filter-group">
            ${x.te ? `<div class="lang-sw" role="group" aria-label="Język tytułu i linków UE">
              <button type="button" class="${!isEn ? 'on' : ''}" onclick="window.__setEuLang('pl')">PL</button>
              <button type="button" class="${isEn ? 'on' : ''}" onclick="window.__setEuLang('en')">EN</button>
            </div>` : ''}
            ${icsEvents.length ? `<button type="button" class="btn sm" onclick="window.__dlDocICS()">${ICO_CAL} Terminy (.ics)</button>` : ''}
            <button type="button" class="btn sm ${isWatched(uid) ? 'dark' : ''}" data-w="${esc(uid)}" onclick="window.__toggleWatch('${esc(uid)}')">${isWatched(uid) ? 'Obserwowane ✓' : '+ Obserwuj'}</button>
          </div>
        </div>
        ${renderDocTitle(displayTitle, isEn ? 'PL' : 'EN', altTitle)}

        <!-- 4 COMPACT SUMMARY CARDS -->
        <div class="sum-cards">
          <div class="scard ${hys ? 'accent' : ''}">
            <div class="scard-k">Konsultacje KE (Have Your Say)</div>
            <div class="scard-v">${hys ? (hys.st === 'OPEN' ? `Otwarte do ${fmt(hys.ce)}` : `${hys.fb ? hys.fb.toLocaleString('pl-PL') + ' opinii' : 'Zarejestrowana inicjatywa'}`) : 'Brak w Have Your Say'}</div>
            <div class="scard-s">${hys ? `<a href="${esc(hysUrl(hys.id, L_LO))}" target="_blank" rel="noopener">Karta konsultacji #${hys.id} ${ICO_EXT}</a>` : 'Brak osobnych konsultacji dla tego wniosku.'}</div>
          </div>
          <div class="scard">
            <div class="scard-k">Charakter aktu</div>
            <div class="scard-v">${esc(nature.label)}</div>
            <div class="scard-s">${esc(nature.note)}</div>
          </div>
          <div class="scard ${isLate || linkedCj.length ? 'warn' : ''}">
            <div class="scard-k">Etap bieżący</div>
            <div class="scard-v">${esc(st.txt)}</div>
            <div class="scard-s">Ostatni ruch: ${fmt(latestDate)}</div>
          </div>
          <div class="scard">
            <div class="scard-k">Kto prowadzi</div>
            <div class="scard-v">${esc(hys?.dg ? dgName(hys.dg) : 'Komisja, Rada UE i PE')}</div>
            <div class="scard-s">${secActs.length + linkedComit.length ? `<a href="javascript:void(0)" onclick="document.getElementById('eu-sec')?.scrollIntoView({behavior:'smooth'})">Akty del./wyk. (${secActs.length + linkedComit.length}) ↓</a>` : `Procedura ${esc(x.id)}`}</div>
          </div>
        </div>

        <!-- INTERACTIVE ADAPTIVE STEPPER: 7 steps for direct-application EU regulations, 12 steps when PL transposition/enforcement bill applies! -->
        <div class="atoz-card">
          <div class="track-block">
            <div class="track-head">
              <span class="track-title eu">${directRegNoPl ? 'Ścieżka unijna · 7 etapów (stosowanie bezpośrednie w Polsce)' : 'Tor Unijny · Etapy 1–6 (kliknij link pod etapem, aby otworzyć dokument)'}</span>
              <span class="track-note">Procedura ${esc(x.id)}</span>
            </div>
            ${renderStepTrack(trackEu)}
          </div>

          ${!directRegNoPl ? `<div class="track-block">
            <div class="track-head">
              <span class="track-title">Tor Polski · Etapy 7–12 (${isReg ? 'ustawa uzupełniająca — organy nadzoru / kary' : 'wdrożenie krajowe'})</span>
              <span class="track-note">${firstSj ? `Powiązano z drukiem Sejmu nr ${firstSj.n}` : (firstWp ? `W Wykazie prac RM: ${firstWp.n}` : (dl ? 'Termin wdrożenia: ' + fmt(dl) : 'Oczekuje na wdrożenie'))}</span>
            </div>
            ${renderStepTrack(trackPl)}
          </div>` : ''}

          <div class="atoz-foot">
            <span><b>Ostatni krok:</b> ${esc(lastSummary)}${directRegNoPl ? ' Rozporządzenie obowiązuje w Polsce bezpośrednio — jeśli rząd doda ustawę uzupełniającą, ścieżka polska rozwinie się automatycznie.' : ''}${isLate ? ` <span style="color:var(--red);font-weight:700">Termin wdrożenia minął ${fmt(dl)} (${diffDays(dl, TODAY)} dni temu).</span>` : ''}</span>
            ${plPingPong ? '<span class="pingpong-note">↩ Ustawa była w Senacie i wróciła do Sejmu z poprawkami</span>' : ''}
          </div>
        </div>
      </div>

      ${linkedCj.length ? `<div class="box alert mb-2 small"><b>Skarga Komisji Europejskiej przeciwko Polsce w TSUE:</b> ${linkedCj.map(c => `<a class="ext-link" href="${esc(c.url)}" target="_blank" rel="noopener"><b>${esc(c.caseNo)}</b> (${fmt(c.date)}) ${ICO_EXT}</a>`).join(', ')}</div>` : ''}

      <!-- 2-COLUMN CLEAN DETAIL BODY (NO "Przebieg prac" wall, Votes moved to right sidebar!) -->
      <div class="detail-grid">
        <div>
          <section class="dsec">
            <div class="dsec-head"><h2>Opis projektu</h2>${hys ? '<span class="xs muted">Oficjalne streszczenie KE (Have Your Say)</span>' : ''}</div>
            ${hys?.sum
              ? renderDescription(hys.sum, hysUrl(hys.id, L_LO), 'Pełny opis w Have Your Say')
              : renderDescription(`Akt w procedurze ${x.id} (${comHuman(x.com)}, złożony ${fmt(x.d)}). ${nature.note}. Pełny tekst oraz uzasadnienie Komisji Europejskiej dostępne są w oficjalnym rejestrze EUR-Lex.`, eurlexAct || eurlexProp, 'Otwórz pełny tekst w EUR-Lex')}
            ${hys ? `<p class="xs muted mt-1" style="margin-bottom:0">Pakiet konsultacyjny Have Your Say: <b>${esc(isEn && hys.te ? hys.te : hys.t)}</b> (#${hys.id}).</p>` : ''}
          </section>

          <section class="dsec" id="eu-sec">
            <div class="dsec-head">
              <h2>Akty delegowane i wykonawcze UE</h2>
              <span class="mono xs muted">${secActs.length + linkedComit.length} powiązanych</span>
            </div>
            ${(secActs.length || linkedComit.length) ? `<div class="doc-list">
              ${secActs.map((sa, idx) => `<a class="doc-item ${idx >= 6 ? 'hide sec-more' : ''}" href="https://eur-lex.europa.eu/legal-content/${L_UP}/TXT/?uri=CELEX:${esc(sa.c)}" target="_blank" rel="noopener">
                <div>
                  <div class="doc-item-t">${esc(isEn && sa.te ? sa.te : sa.t)}</div>
                  <div class="doc-item-m">${fmt(sa.d)} · CELEX ${esc(sa.c)} · EUR-Lex</div>
                </div>
                <span class="sec-tag ${sa.k}">${sa.k === 'del' ? 'Delegowany' : 'Wykonawczy'} ${ICO_EXT}</span>
              </a>`).join('')}
              ${linkedComit.slice(0, 5).map(c => `<a class="doc-item" href="${esc(c.u)}" target="_blank" rel="noopener">
                <div>
                  <div class="doc-item-t">${esc(c.t)}</div>
                  <div class="doc-item-m">${fmt(c.d)} · Projekt w Komitologii (${esc(c.cm)}) · ${esc(c.op || 'w toku')}</div>
                </div>
                <span class="sec-tag impl">Projekt wyk. ${ICO_EXT}</span>
              </a>`).join('')}
            </div>
            ${secActs.length > 6 ? `<button type="button" class="btn sm mt-2" onclick="this.remove();document.querySelectorAll('.sec-more').forEach(el=>el.classList.remove('hide'))">Pokaż wszystkie akty del./wyk. (${secActs.length})</button>` : ''}`
            : `<p class="small muted" style="margin:0">${x.act ? 'Dla tego aktu nie opublikowano jeszcze powiązanych rozporządzeń ani dyrektyw delegowanych/wykonawczych w bazie EUR-Lex.' : 'Akty delegowane i wykonawcze Komisji pojawią się po przyjęciu i publikacji aktu podstawowego w Dzienniku Urzędowym UE.'} <a class="ext-link" href="#/konsultacje">Sprawdź otwarte projekty aktów wykonawczych KE →</a></p>`}
          </section>
        </div>

        <!-- RIGHT SIDEBAR (Terms -> PL Implementation -> Registry IDs -> Compact Votes below!) -->
        <aside>
          <div class="side-card">
            <h3>Terminy i tempo prac</h3>
            <div class="kv-list">
              <div class="kv-row"><span class="k">Termin transpozycji</span><span class="v" style="color:${isLate ? 'var(--red)' : 'inherit'}">${x.dl?.length ? x.dl.map(fmt).join(', ') : (isReg ? 'stos. bezp.' : 'po przyjęciu')}</span></div>
              <div class="kv-row"><span class="k">Zgłoszenia Polski (NIM)</span><span class="v">${x.nim == null ? '—' : (x.nim > 0 ? x.nim + ' aktów' : '0 (brak)')}</span></div>
              <div class="kv-row"><span class="k">Daty stosowania UE</span><span class="v">${x.eif?.length ? x.eif.map(fmt).join(', ') : '—'}</span></div>
              <div class="kv-row"><span class="k">Mediana COD w UE</span><span class="v">${D.stats.epCodDur ? `~${Math.round(D.stats.epCodDur.median / 30)} mies.` : '—'}</span></div>
              <div class="kv-row"><span class="k">Mediana Sejm (UE)</span><span class="v">${D.stats.sejmUeDur?.median || 44} dni</span></div>
            </div>
            ${icsEvents.length ? `<button type="button" class="btn sm mt-2" style="width:100%" onclick="window.__dlDocICS()">${ICO_CAL} Eksportuj terminy (.ics)</button>` : ''}
          </div>

          <div class="side-card">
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
            </div>` : `<p class="xs muted" style="margin:0">${directRegNoPl ? 'Rozporządzenie UE nie wymaga krajowej ustawy wdrażającej (chyba że Polska uchwali ustawę o organach nadzoru i karach).' : 'Nie znaleziono jeszcze w Wykazie prac RM ani w Sejmie RP ustawy cytującej ten akt.'}</p>`}
          </div>

          <div class="side-card subtle">
            <h3>Oznaczenia w rejestrach</h3>
            <div class="kv-list">
              <div class="kv-row"><span class="k">Procedura UE</span><span class="v">${esc(x.id)}</span></div>
              <div class="kv-row"><span class="k">Wniosek COM</span><span class="v">${esc(comHuman(x.com))}</span></div>
              <div class="kv-row"><span class="k">CELEX wniosku</span><span class="v">${esc(x.com)}</span></div>
              ${x.act ? `<div class="kv-row"><span class="k">CELEX aktu</span><span class="v">${esc(x.act)}</span></div>` : ''}
              ${hys ? `<div class="kv-row"><span class="k">Have Your Say</span><span class="v">#${hys.id}</span></div>` : ''}
            </div>
          </div>

          <!-- Compact Vote Visualization tucked cleanly below Oznaczenia w rejestrach -->
          <div id="eu-side-vote"></div>
        </aside>
      </div>
    </div></div>`;
  }

  /* Compact Live HowTheyVote card rendered in right sidebar only when a vote exists */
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
      const pl = (d.member_votes || []).filter(v => v.member?.country?.code === 'POL');
      const tot = { FOR: 0, AGAINST: 0, ABSTENTION: 0, DID_NOT_VOTE: 0 };
      const byP = {};
      for (const v of pl) {
        const pos = v.position || 'DID_NOT_VOTE';
        tot[pos] = (tot[pos] || 0) + 1;
        const p = v.member?.national_party?.short_label || v.member?.national_party?.label || v.member?.group?.short_label || 'Inni';
        if (!byP[p]) byP[p] = { party: p, FOR: 0, AGAINST: 0, ABSTENTION: 0 };
        if (byP[p][pos] != null) byP[p][pos]++;
      }
      const parties = Object.values(byP).sort((a, b) => (b.FOR + b.AGAINST + b.ABSTENTION) - (a.FOR + a.AGAINST + a.ABSTENTION));
      const detailsHtml = `<details class="cmt-details">
        <summary>Polscy europosłowie wg partii (${parties.length})</summary>
        <div class="kv-list mt-1">${parties.map(p => `<div class="kv-row" style="padding-bottom:4px">
          <span class="k" style="color:var(--ink)"><b>${esc(p.party)}</b></span>
          <span class="v xs"><span style="color:var(--green)">+${p.FOR}</span> / <span style="color:var(--red)">-${p.AGAINST}</span>${p.ABSTENTION ? ' / ~' + p.ABSTENTION : ''}</span>
        </div>`).join('')}</div>
      </details>`;
      const html = renderVoteCardHTML({
        title: `Głosowanie w PE (PL · ${pl.length})`,
        date: (d.timestamp || '').slice(0, 10),
        yes: tot.FOR, no: tot.AGAINST, abstain: tot.ABSTENTION, notPart: tot.DID_NOT_VOTE,
        extUrl: `https://howtheyvote.eu/votes/${d.id}`, extLabel: 'HowTheyVote',
        detailsHtml,
      });
      voteCache.set(procId, html);
      const curSlot = $('#eu-side-vote');
      if (curSlot) curSlot.innerHTML = html;
    } catch { /* quietly omit if offline */ }
  }

  /* ---------- VIEW 4: SEJM BILL / RESOLUTION DETAIL (#/sejm/:num) — 0ms SNAPSHOT + SMART PING-PONG ---------- */
  function buildPolishSteps({ x, sn, isGov, isRes, ini, linkedWp, sejmUrl, eliUrl }) {
    const hasDU = !!(x.du);
    if (isRes) {
      // Sejm resolutions (projekt uchwały, e.g. Druk 3395) do NOT go to Senat, Prezydent, or Dz.U.!
      return {
        pingPong: false,
        steps: [
          { idx: 1, n: ini.step1, s: 'done', meta: `Druk ${x.n}`, d: x.d, url: `https://api.sejm.gov.pl/sejm/term10/prints/${x.n}/${x.n}.pdf`, linkLabel: 'Druk PDF', ext: true },
          { idx: 2, n: 'Uchwała Sejmu', s: x.p ? 'done' : 'cur', meta: x.p ? 'Uchwała podjęta' : 'Prace w Sejmie', d: x.cd || sn?.ld || '', url: sejmUrl, linkLabel: 'Sejm.gov.pl', ext: true },
        ],
      };
    }

    const hasSen = !!sn?.sen;
    const senPos = sn?.senPos || '';
    const hasSenBack = !!sn?.senBack;
    const senDone = !!(sn?.senDone || sn?.toPrez || sn?.prez || hasDU);
    const pingPong = !!(hasSenBack && !senDone);
    const inSen = !!(sn?.inSen || (hasSen && !hasSenBack && !senDone));
    const prezDone = !!(sn?.prez || hasDU);
    const veto = !!sn?.veto;
    const senRejected = /odrzucił/i.test(senPos);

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
        url: sn?.rclU || (linkedWp ? `https://legislacja.rcl.gov.pl/lista?search=${encodeURIComponent(linkedWp.n)}` : ''),
        linkLabel: (sn?.rclU || linkedWp) ? 'RCL' : '',
        ext: true,
      });
    } else {
      steps.push({
        idx: 1, n: ini.step1, s: 'done',
        meta: `Druk ${x.n}`, d: x.d,
        url: `https://api.sejm.gov.pl/sejm/term10/prints/${x.n}/${x.n}.pdf`,
        linkLabel: 'Druk PDF', ext: true,
      });
    }
    const b = steps.length;
    steps.push({
      idx: b + 1, n: 'Sejm',
      s: pingPong ? 'amend' : (hasSen || inSen || senDone || x.p ? 'done' : 'cur'),
      meta: pingPong ? (senRejected ? 'Weto Senatu w Sejmie' : 'Poprawki Senatu w Sejmie') : (x.p || hasSen || inSen || senDone ? 'Uchwalona' : 'Prace w Sejmie'),
      d: x.cd || x.d,
      url: sejmUrl,
      linkLabel: 'Przebieg Sejm',
      ext: true,
    });
    steps.push({
      idx: b + 2, n: 'Senat',
      s: pingPong ? 'sen-back' : (senDone ? 'done' : (inSen ? 'cur' : 'pend')),
      meta: pingPong
        ? (senRejected ? 'Odrzucił ustawę' : 'Wprowadził poprawki')
        : (hasSenBack ? 'Poprawki rozpatrzone' : (/nie wniósł/i.test(senPos) ? 'Bez poprawek' : (inSen ? 'W Senacie' : (senDone ? 'Zakończony' : 'oczekuje')))),
      d: sn?.sen || '',
      url: (hasSen || inSen) ? sejmUrl : '',
      linkLabel: (hasSen || inSen) ? 'Stanowisko' : '',
      ext: true,
    });
    steps.push({
      idx: b + 3, n: 'Prezydent',
      s: veto ? 'late' : (prezDone ? 'done' : (senDone && !prezDone ? 'cur' : 'pend')),
      meta: veto ? 'Weto / skier. do TK' : (prezDone ? 'Podpisana' : (sn?.toPrez || (senDone && !prezDone) ? 'Czeka na podpis' : 'oczekuje')),
      d: sn?.prez || sn?.toPrez || '',
      url: prezDone ? 'https://www.prezydent.pl/prawo/ustawy-podpisane' : '',
      linkLabel: prezDone ? 'Prezydent' : '',
      ext: true,
    });
    steps.push({
      idx: b + 4, n: 'Dziennik Ustaw',
      s: hasDU ? 'done' : 'pend',
      meta: x.du || 'przed publikacją',
      d: x.prom || '',
      url: eliUrl || '',
      linkLabel: eliUrl ? 'Tekst Dz.U.' : '',
      ext: true,
    });
    return { pingPong, steps };
  }

  function vSejm(numEnc) {
    const num = decodeURIComponent(numEnc || '');
    const x = sjByNum.get(num);
    if (!x) return `<div class="wrap-narrow"><div class="page-head"><a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a><h1>Nie znaleziono druku ${esc(num)}</h1></div></div>`;

    const uid = 'sejm:' + x.n;
    const ini = INI_PL[x.ini] || INI_PL.i;
    const isGov = x.ini === 'r';
    const isRes = (x.typ || '').toLowerCase().includes('uchwał') || (x.typ || '').toLowerCase().includes('informacj');
    const sejmUrl = `https://www.sejm.gov.pl/Sejm10.nsf/PrzebiegProc.xsp?nr=${x.n}`;
    const eliUrl = x.eli ? `https://eli.gov.pl/eli/${x.eli}/ogl` : null;
    const linkedEu = (x.eu || []).map(id => euById.get(id)).filter(Boolean);
    const linkedWp = x.wp ? wpByNum.get(x.wp) : null;
    const sn = x.sn || null;
    const st = sejmStatus(x);

    const { pingPong, steps: initSteps } = buildPolishSteps({ x, sn, isGov, isRes, ini, linkedWp, sejmUrl, eliUrl });
    const initDesc = sn?.desc
      ? renderDescription(sn.desc, sejmUrl, 'Pełna karta na sejm.gov.pl')
      : `<p class="small" style="margin:0;color:var(--ink-2)">Oficjalny dokument Sejmu X kadencji (${esc(x.typ || 'projekt ustawy')}, druk nr ${esc(x.n)}), złożony ${fmt(x.d)}. Pełna treść i uzasadnienie znajdują się w pliku PDF druku poniżej.</p>`;

    const initVoteHtml = sn?.v ? renderVoteCardHTML({
      title: `Głosowanie w Sejmie (nr ${sn.v.num})`,
      date: sn.v.d || x.cd,
      yes: sn.v.y, no: sn.v.n, abstain: sn.v.a, notPart: sn.v.np,
      pdfUrl: sn.v.pdf,
      detailsHtml: `<div class="xs muted mt-1">Posiedzenie nr ${sn.v.sit} · głosowanie nad całością / kluczowe</div>`,
    }) : '';

    const initDocsHtml = `<div class="doc-list">
      <a class="doc-item" href="https://api.sejm.gov.pl/sejm/term10/prints/${esc(x.n)}/${esc(x.n)}.pdf" target="_blank" rel="noopener">
        <div><div class="doc-item-t">Druk sejmowy nr ${esc(x.n)} (PDF)</div><div class="doc-item-m">Oficjalny tekst projektu z uzasadnieniem · Sejm RP</div></div>
        <span class="doc-ext-tag">PDF ${ICO_EXT}</span>
      </a>
      ${sn?.rclU ? `<a class="doc-item" href="${esc(sn.rclU)}" target="_blank" rel="noopener">
        <div><div class="doc-item-t">Dokumentacja rządowa i konsultacje w RCL (${esc(sn.rcl || 'RCL')})</div><div class="doc-item-m">Rządowy Proces Legislacyjny · OSR i uwagi</div></div>
        <span class="doc-ext-tag">RCL ${ICO_EXT}</span>
      </a>` : ''}
      ${eliUrl ? `<a class="doc-item" href="${esc(eliUrl)}" target="_blank" rel="noopener">
        <div><div class="doc-item-t">Ogłoszony tekst w Dzienniku Ustaw (${esc(x.du)})</div><div class="doc-item-m">System ELI · ${esc(x.eli)}</div></div>
        <span class="doc-ext-tag">Dz.U. ${ICO_EXT}</span>
      </a>` : ''}
      <a class="doc-item" href="${esc(sejmUrl)}" target="_blank" rel="noopener">
        <div><div class="doc-item-t">Karta procesu na sejm.gov.pl</div><div class="doc-item-m">Sejm X kadencji · Druk nr ${esc(x.n)}</div></div>
        <span class="doc-ext-tag">Sejm.gov.pl ${ICO_EXT}</span>
      </a>
    </div>`;

    const icsEvents = [];
    if (x.eif && x.eif >= TODAY) icsEvents.push({ d: x.eif, t: `Wejście w życie ustawy (${x.du || 'Druk ' + x.n}): ${x.t.slice(0, 100)}`, u: eliUrl || sejmUrl });
    window.__docICS = icsEvents;

    // Quiet background live hydration (8s timeout, safe against HTTP 204 & invalid committeeCode="Sejm", NEVER hangs!)
    setTimeout(async () => {
      try {
        const [procRes, printRes] = await Promise.all([
          fetchTimeout(`https://api.sejm.gov.pl/sejm/term10/processes/${x.n}`, 8000),
          fetchTimeout(`https://api.sejm.gov.pl/sejm/term10/prints/${x.n}`, 8000).catch(() => null),
        ]);
        if (!procRes.ok || procRes.status === 204) throw new Error('HTTP ' + procRes.status);
        const d = await procRes.json();
        const pr = (printRes && printRes.ok && printRes.status !== 204) ? await printRes.json().catch(() => null) : null;

        const flat = [];
        const cmtCodes = new Set();
        const reports = [];
        let lastVote = null;
        for (const stg of d.stages || []) {
          if (stg.committeeCode && stg.committeeCode !== 'Sejm') cmtCodes.add(stg.committeeCode);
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
        const stInSen = !!(st3rd && !stSen && !stSenDone && !x.eli && !isRes);
        const stPrez = findLast(/Prezydent podpisał|Prezydent skierował|weto|odmówił podpisania/i);
        const stToPrez = find(/przekazano Prezydentowi/i);
        const liveSn = {
          desc: d.description || sn?.desc || '',
          rcl: d.rclNum || sn?.rcl || '',
          rclU: d.rclLink || sn?.rclU || '',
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

        const built = buildPolishSteps({ x, sn: liveSn, isGov, isRes, ini, linkedWp, sejmUrl, eliUrl });
        if ($('#sejm-pipe')) $('#sejm-pipe').innerHTML = renderStepTrack(built.steps);
        const curName = x.du ? `Ogłoszono · ${x.du}` : (built.pingPong ? 'Poprawki Senatu w Sejmie' : (liveSn.ls || st.txt));
        if ($('#sj-stage-v')) $('#sj-stage-v').textContent = curName;
        if ($('#sj-stage-s')) $('#sj-stage-s').textContent = liveSn.ld ? `Ostatni ruch: ${fmt(liveSn.ld)}` : `Wpływ: ${fmt(x.d)}`;
        if ($('#sj-foot')) $('#sj-foot').innerHTML = `<span><b>Aktualny stan:</b> ${esc(curName)}${liveSn.dec ? ' · ' + esc(liveSn.dec) : ''}.</span>${built.pingPong ? '<span class="pingpong-note">↩ Ustawa była w Senacie i wróciła do Sejmu z poprawkami</span>' : ''}`;
        if (liveSn.desc && $('#sj-desc')) $('#sj-desc').innerHTML = renderDescription(liveSn.desc, sejmUrl, 'Pełna karta na sejm.gov.pl');
        if (liveSn.rcl && $('#sj-rcl-row')) { $('#sj-rcl-row').classList.remove('hide'); $('#sj-rcl-v').textContent = liveSn.rcl; }

        // Update right-sidebar vote visualization
        if (lastVote && $('#sj-side-vote')) {
          const vPdf = (lastVote.links || []).find(l => l.rel === 'pdf' || /pdf$/i.test(l.href || ''))?.href || '';
          $('#sj-side-vote').innerHTML = renderVoteCardHTML({
            title: `Głosowanie w Sejmie (nr ${lastVote.votingNumber || ''})`,
            date: (lastVote.date || '').slice(0, 10),
            yes: lastVote.yes, no: lastVote.no, abstain: lastVote.abstain, notPart: lastVote.notParticipating,
            pdfUrl: vPdf,
            detailsHtml: `<div class="xs muted mt-1">Posiedzenie nr ${lastVote.sitting || ''}${lastVote.topic ? ' · ' + esc(lastVote.topic) : ''}</div>`,
          });
        }

        // Update Documents with full print attachments + committee reports
        if ($('#sj-docs')) {
          const docItems = [];
          const atts = pr?.attachments || [`${x.n}.pdf`];
          for (const att of atts) {
            const url = `https://api.sejm.gov.pl/sejm/term10/prints/${x.n}/${encodeURIComponent(att)}`;
            const ext = att.split('.').pop().toUpperCase();
            docItems.push(`<a class="doc-item" href="${esc(url)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">${esc(att)}</div><div class="doc-item-m">Załącznik druku sejmowego nr ${esc(x.n)} · Sejm RP</div></div>
              <span class="doc-ext-tag">${esc(ext)} ${ICO_EXT}</span>
            </a>`);
          }
          const seenRep = new Set();
          for (const rep of reports) {
            if (seenRep.has(rep.file)) continue;
            seenRep.add(rep.file);
            docItems.push(`<a class="doc-item" href="${esc(rep.file)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">${esc(rep.name)}${rep.num ? ' · Druk nr ' + esc(rep.num) : ''}</div><div class="doc-item-m">Sprawozdanie komisji${rep.date ? ' · ' + fmt(rep.date) : ''}</div></div>
              <span class="doc-ext-tag">PDF ${ICO_EXT}</span>
            </a>`);
          }
          if (liveSn.rclU) {
            docItems.push(`<a class="doc-item" href="${esc(liveSn.rclU)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Dokumentacja rządowa i konsultacje w RCL (${esc(liveSn.rcl || 'RCL')})</div><div class="doc-item-m">Rządowy Proces Legislacyjny · OSR i uwagi</div></div>
              <span class="doc-ext-tag">RCL ${ICO_EXT}</span>
            </a>`);
          }
          if (eliUrl) {
            docItems.push(`<a class="doc-item" href="${esc(eliUrl)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Ogłoszony tekst w Dzienniku Ustaw (${esc(x.du)})</div><div class="doc-item-m">System ELI · ${esc(x.eli)}</div></div>
              <span class="doc-ext-tag">Dz.U. ${ICO_EXT}</span>
            </a>`);
          }
          $('#sj-docs').innerHTML = `<div class="doc-list">${docItems.join('')}</div>`;
        }

        // Committees (skip invalid "Sejm" code, handle HTTP 204 safely)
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
        // Clean non-blocking fallback: NEVER leave any "Pobieranie..." stuck!
        if ($('#sj-cmts') && $('#sj-cmts').textContent.includes('Sprawdzanie')) {
          $('#sj-cmts').innerHTML = `<p class="small muted" style="margin:0">Składy i kontakty komisji dostępne są bezpośrednio w <a class="ext-link" href="${esc(sejmUrl)}" target="_blank" rel="noopener">karcie druku nr ${esc(x.n)} na sejm.gov.pl ${ICO_EXT}</a>.</p>`;
        }
      }
    }, 0);

    return `<div class="view"><div class="wrap">
      <div class="doc-head">
        <a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a>
        <div class="doc-top-bar">
          <div class="doc-ids">SEJM RP · X KADENCJA · DRUK NR ${esc(x.n)}${x.ue ? ' · WDRAŻA PRAWO UE' : ''}${x.du ? ' · ' + esc(x.du) : ''}</div>
          <div class="filter-group">
            ${icsEvents.length ? `<button type="button" class="btn sm" onclick="window.__dlDocICS()">${ICO_CAL} Data wejścia (.ics)</button>` : ''}
            <button type="button" class="btn sm ${isWatched(uid) ? 'dark' : ''}" data-w="${esc(uid)}" onclick="window.__toggleWatch('${esc(uid)}')">${isWatched(uid) ? 'Obserwowane ✓' : '+ Obserwuj'}</button>
          </div>
        </div>
        ${renderDocTitle(x.t)}

        <div class="sum-cards">
          <div class="scard accent">
            <div class="scard-k">Udział w pracach</div>
            <div class="scard-v">${x.du ? 'Ustawa ogłoszona (Dz.U.)' : (x.p && isRes ? 'Uchwała podjęta' : 'Posiedzenia są jawne')}</div>
            <div class="scard-s" id="sj-part-s">${x.du ? `<a href="${esc(eliUrl)}" target="_blank" rel="noopener">Tekst ${esc(x.du)} ${ICO_EXT}</a>` : (sn?.rclU ? `<a href="${esc(sn.rclU)}" target="_blank" rel="noopener">Konsultacje RCL ${ICO_EXT}</a>` : `<a href="javascript:void(0)" onclick="document.getElementById('sj-kontakt')?.scrollIntoView({behavior:'smooth'})">Komisje i kontakt ↓</a>`)}</div>
          </div>
          <div class="scard">
            <div class="scard-k">Charakter i wnioskodawca</div>
            <div class="scard-v">${x.ue ? 'Ustawa wdrażająca UE' : (isRes ? 'Uchwała Sejmu RP' : esc(ini.label))}</div>
            <div class="scard-s">${esc(ini.who)}${x.ue ? ' · powiązana z prawem UE' : ''}</div>
          </div>
          <div class="scard ${sn?.veto || pingPong ? 'warn' : ''}">
            <div class="scard-k">Etap bieżący</div>
            <div class="scard-v" id="sj-stage-v">${esc(x.du ? `Ogłoszono · ${x.du}` : (pingPong ? 'Poprawki Senatu w Sejmie' : (sn?.ls || st.txt)))}</div>
            <div class="scard-s" id="sj-stage-s">Ostatni ruch: ${fmt(sn?.ld || x.prom || x.cd || x.d)}</div>
          </div>
          <div class="scard">
            <div class="scard-k">Kto prowadzi</div>
            <div class="scard-v" id="sj-who-v">${sn?.cmts?.length ? `Komisja ${esc(sn.cmts[0])}` : 'Sejm RP · X kadencja'}</div>
            <div class="scard-s"><a href="javascript:void(0)" onclick="document.getElementById('sj-kontakt')?.scrollIntoView({behavior:'smooth'})">Skład i dokumenty ↓</a></div>
          </div>
        </div>

        <!-- INTERACTIVE POLISH STEPPER (NO Komisje/uchwalenie, SPLIT Senat & Prezydent, SMART ping-pong!) -->
        <div class="atoz-card">
          <div class="track-head">
            <span class="track-title">Ścieżka legislacyjna w Polsce (${initSteps.length} ${initSteps.length === 2 ? 'etapy · uchwała Sejmu' : 'etapów · ' + esc(ini.label)})</span>
            <span class="track-note">${linkedEu.length ? `Wdrażany akt UE: ${linkedEu.map(e => e.id).join(', ')}` : 'Kliknij link pod etapem, aby przejść do źródła'}</span>
          </div>
          <div id="sejm-pipe">${renderStepTrack(initSteps)}</div>
          <div class="atoz-foot" id="sj-foot">
            <span><b>Aktualny stan:</b> ${esc(x.du ? `Ogłoszono · ${x.du}` : (pingPong ? 'Poprawki Senatu w Sejmie' : (sn?.ls || st.txt)))}${sn?.dec ? ' · ' + esc(sn.dec) : ''}.</span>
            ${pingPong ? '<span class="pingpong-note">↩ Ustawa była w Senacie i wróciła do Sejmu z poprawkami</span>' : ''}
          </div>
        </div>
      </div>

      <!-- 2-COLUMN CLEAN DETAIL BODY (NO Przebieg prac wall, Vote visualization in right sidebar!) -->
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
            <div class="dsec-head"><h2>Dokumenty do pobrania</h2><span class="xs muted">PDF · DOCX · Dz.U.</span></div>
            <div id="sj-docs">${initDocsHtml}</div>
          </section>
        </div>

        <aside>
          <div class="side-card">
            <h3>Daty i tempo prac</h3>
            <div class="kv-list">
              <div class="kv-row"><span class="k">Wpływ do Sejmu</span><span class="v">${fmt(x.d)}</span></div>
              ${x.cd ? `<div class="kv-row"><span class="k">Zakończenie w Sejmie</span><span class="v">${fmt(x.cd)}</span></div>` : ''}
              ${x.prom ? `<div class="kv-row"><span class="k">Ogłoszenie w Dz.U.</span><span class="v">${fmt(x.prom)}</span></div>` : ''}
              ${x.eif ? `<div class="kv-row"><span class="k">Wejście w życie</span><span class="v" style="color:var(--green)">${fmt(x.eif)}</span></div>` : ''}
              <div class="kv-row"><span class="k">Mediana Sejmu</span><span class="v">${x.ue ? (D.stats.sejmUeDur?.median || 44) + ' d (UE)' : (D.stats.sejmPlDur?.median || 56) + ' d'}</span></div>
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
              <div class="kv-row"><span class="k">Druk sejmowy</span><span class="v">nr ${esc(x.n)} (X kad.)</span></div>
              <div class="kv-row ${sn?.rcl ? '' : 'hide'}" id="sj-rcl-row"><span class="k">Numer RCL</span><span class="v" id="sj-rcl-v">${esc(sn?.rcl || '')}</span></div>
              ${linkedWp ? `<div class="kv-row"><span class="k">Wykaz prac RM</span><span class="v">${esc(linkedWp.n)}</span></div>` : ''}
              ${x.du ? `<div class="kv-row"><span class="k">Dziennik Ustaw</span><span class="v">${esc(x.du)}</span></div>` : ''}
              ${x.eli ? `<div class="kv-row"><span class="k">Identyfikator ELI</span><span class="v">${esc(x.eli)}</span></div>` : ''}
            </div>
          </div>

          <!-- Compact Sejm Vote Visualization tucked cleanly below Oznaczenia w rejestrach! -->
          <div id="sj-side-vote">${initVoteHtml}</div>
        </aside>
      </div>
    </div></div>`;
  }

  /* ---------- VIEW 5: WPLiP GOVERNMENT DRAFT DETAIL (#/wp/:num) — 6-STEP POLISH TRACK ---------- */
  function vWplip(numEnc) {
    const num = decodeURIComponent(numEnc || '');
    const x = wpByNum.get(num);
    if (!x) return `<div class="wrap-narrow"><div class="page-head"><a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a><h1>Nie znaleziono projektu ${esc(num)}</h1></div></div>`;
    const uid = 'wp:' + x.n;
    const isDone = x.st === 'Zrealizowany';
    const isWithdrawn = x.st === 'Wycofany';
    const linkedEu = (x.eu || []).map(id => euById.get(id)).filter(Boolean);
    const linkedSj = x.sj ? sjByNum.get(x.sj) : null;
    const sn = linkedSj?.sn || null;
    const wpSenDone = !!(sn?.senDone || sn?.toPrez || sn?.prez || linkedSj?.du);
    const pingPong = !!(sn?.senBack && !wpSenDone);
    const wpInSen = !!(sn?.inSen || (sn?.sen && !sn?.senBack && !wpSenDone));

    const steps = [
      { idx: 1, n: 'Wykaz RM', s: 'done', meta: x.n, d: x.d, url: x.u || '', linkLabel: x.u ? 'gov.pl' : '', ext: true },
      { idx: 2, n: 'Konsultacje i RCL', s: isDone || linkedSj ? 'done' : (isWithdrawn ? 'na' : 'cur'), meta: sn?.rcl || (x.pl ? trunc(x.pl, 20) : 'prace w RCL'), url: sn?.rclU || `https://legislacja.rcl.gov.pl/lista?search=${encodeURIComponent(x.n)}`, linkLabel: 'RCL', ext: true },
      { idx: 3, n: 'Sejm', s: pingPong ? 'amend' : (linkedSj ? (linkedSj.p || wpInSen || wpSenDone ? 'done' : 'cur') : 'pend'), meta: pingPong ? 'Poprawki Senatu' : (linkedSj ? `Druk ${linkedSj.n}` : 'oczekuje'), d: linkedSj?.cd || linkedSj?.d || '', url: linkedSj ? '#/sejm/' + encodeURIComponent(linkedSj.n) : '', linkLabel: linkedSj ? `Druk ${linkedSj.n}` : '' },
      { idx: 4, n: 'Senat', s: pingPong ? 'sen-back' : (wpSenDone ? 'done' : (wpInSen ? 'cur' : 'pend')), meta: pingPong ? 'Wprowadził poprawki' : (sn?.senBack ? 'Poprawki rozpatrzone' : (/nie wniósł/i.test(sn?.senPos || '') ? 'Bez poprawek' : (wpInSen ? 'W Senacie' : ''))), d: sn?.sen || '', url: linkedSj && (sn?.sen || wpInSen) ? `https://www.sejm.gov.pl/Sejm10.nsf/PrzebiegProc.xsp?nr=${linkedSj.n}` : '', linkLabel: linkedSj && (sn?.sen || wpInSen) ? 'Stanowisko' : '', ext: true },
      { idx: 5, n: 'Prezydent', s: sn?.veto ? 'late' : (sn?.prez || linkedSj?.du ? 'done' : (sn?.toPrez || (wpSenDone && !sn?.prez && !linkedSj?.du) ? 'cur' : 'pend')), meta: sn?.veto ? 'Weto / TK' : (sn?.prez || linkedSj?.du ? 'Podpisana' : (sn?.toPrez || wpSenDone ? 'Czeka na podpis' : '')), d: sn?.prez || sn?.toPrez || '', url: (sn?.prez || linkedSj?.du) ? 'https://www.prezydent.pl/prawo/ustawy-podpisane' : '', linkLabel: (sn?.prez || linkedSj?.du) ? 'Prezydent' : '', ext: true },
      { idx: 6, n: 'Dziennik Ustaw', s: linkedSj?.du ? 'done' : 'pend', meta: linkedSj?.du || '', d: linkedSj?.prom || '', url: linkedSj?.eli ? `https://eli.gov.pl/eli/${linkedSj.eli}/ogl` : '', linkLabel: linkedSj?.eli ? 'Dz.U.' : '', ext: true },
    ];

    return `<div class="view"><div class="wrap">
      <div class="doc-head">
        <a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a>
        <div class="doc-top-bar">
          <div class="doc-ids">RZĄD · WYKAZ PRAC RM · ${esc(x.n)} · ${esc(x.org)}</div>
          <button type="button" class="btn sm ${isWatched(uid) ? 'dark' : ''}" data-w="${esc(uid)}" onclick="window.__toggleWatch('${esc(uid)}')">${isWatched(uid) ? 'Obserwowane ✓' : '+ Obserwuj'}</button>
        </div>
        ${renderDocTitle(x.t)}

        <div class="sum-cards">
          <div class="scard accent">
            <div class="scard-k">Konsultacje rządowe (RCL)</div>
            <div class="scard-v">${isDone ? 'Zakończony etap RM' : 'Prace w RCL / resorcie'}</div>
            <div class="scard-s"><a href="https://legislacja.rcl.gov.pl/lista?search=${encodeURIComponent(x.n)}" target="_blank" rel="noopener">Szukaj ${esc(x.n)} w RCL ${ICO_EXT}</a></div>
          </div>
          <div class="scard">
            <div class="scard-k">Charakter projektu</div>
            <div class="scard-v">${x.typ === 'C' || linkedEu.length ? 'Projekt wdrażający prawo UE' : 'Projekt krajowy RM'}</div>
            <div class="scard-s">Symbol w Wykazie RM: ${esc(x.n)}</div>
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
            <span class="track-title">Ścieżka projektu rządowego (6 etapów)</span>
            <span class="track-note">${linkedSj ? `Skierowany do Sejmu jako druk nr ${linkedSj.n}` : 'Etap rządowy (KPRM / RCL)'}</span>
          </div>
          ${renderStepTrack(steps)}
          <div class="atoz-foot"><span><b>Status w KPRM:</b> ${esc(x.st || 'w toku prac rządowych')} · <b>Planowane przyjęcie RM:</b> ${esc((x.pl || 'nie podano').replace(/\.+$/, ''))}.</span></div>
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
    const secTop = (D.secondaryActs || []).slice(0, 120);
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
      <div class="page-head"><h1>Konsultacje KE oraz akty delegowane i wykonawcze</h1><p class="subtitle small">Otwarte okna Have Your Say, przyjęte akty delegowane i wykonawcze UE, Rejestr komitologii oraz głosy polskich organizacji.</p></div>
      <div class="dtabs" id="co-tabs">
        <button type="button" class="dtab on" data-t="open">Otwarte konsultacje KE (${D.openConsultations.length})</button>
        <button type="button" class="dtab" data-t="sec">Akty del. i wyk. UE (${(D.secondaryActs || []).length})</button>
        <button type="button" class="dtab" data-t="comit">Komitologia 2025–2026 (${D.comitology.length})</button>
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
          <input type="text" id="sec-q" placeholder="Filtruj PL lub EN: CBAM, baterie, CELEX, delegowane…" style="flex:1;min-width:240px">
          <a class="btn sm" href="#/projekty?scope=sec">Szukaj wśród wszystkich ${(D.secondaryActs || []).length} →</a>
        </div>
        <div class="tablewrap"><table class="ed"><thead><tr><th>Data</th><th>Typ</th><th>Akt delegowany / wykonawczy UE</th><th>Akt bazowy</th></tr></thead><tbody id="co-sb">
          ${secTop.map(s => `<tr>
            <td class="mono small" style="white-space:nowrap">${fmt(s.d)}</td>
            <td style="white-space:nowrap"><span class="sec-tag ${s.k}">${s.k === 'del' ? 'Delegowany' : 'Wykonawczy'}</span></td>
            <td class="small"><a class="ext-link" href="https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:${esc(s.c)}" target="_blank" rel="noopener">${esc(trunc(s.t, 130))} ${ICO_EXT}</a>${s.te ? `<div class="xs muted mt-1">${esc(trunc(s.te, 110))}</div>` : ''}</td>
            <td class="mono xs" style="white-space:nowrap">${s.proc ? `<a class="ext-link" href="#/eu/${encodeURIComponent(s.proc)}">${esc(s.proc)} →</a>` : esc(s.base)}</td>
          </tr>`).join('')}
        </tbody></table></div>
      </div>
      <div id="co-comit" class="hide">
        <div class="fbar"><input type="text" id="cm-q" placeholder="Filtruj: temat, kod komitetu, akt podstawowy…" style="flex:1;min-width:240px"></div>
        <div class="tablewrap"><table class="ed"><thead><tr><th>Data</th><th>Komitet</th><th>Wynik</th><th>Projekt aktu wykonawczego</th></tr></thead><tbody id="co-cb">
          ${D.comitology.map(c => `<tr><td class="mono small" style="white-space:nowrap">${fmt(c.d)}</td><td class="mono small">${esc(c.cm)}</td><td class="small">${esc(c.op || '—')}</td><td class="small"><a class="ext-link" href="${esc(c.u)}" target="_blank" rel="noopener"><b>${esc(trunc(c.t, 140))}</b> ${ICO_EXT}</a><div class="xs muted">${esc(c.ba)}</div></td></tr>`).join('')}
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
    return `<div class="view"><div class="wrap-narrow">
      <div class="page-head"><h1>Źródła danych, metodologia i RODO</h1><p class="subtitle small">Wszystkie dane pochodzą bezpośrednio z oficjalnych rejestrów UE i Polski.</p></div>
      <div class="kv-grid mb-3">
        <div class="box subtle"><div class="xs muted">Procedury UE (2021–2026)</div><div style="font-size:22px;font-weight:800;margin-top:4px">${s.euTotal.toLocaleString('pl-PL')}</div><div class="xs muted">akty del./wyk.: ${s.secTotal || 0} · HYS: ${s.euWithHys || 0}</div></div>
        <div class="box subtle"><div class="xs muted">Wykaz prac RM (KPRM)</div><div style="font-size:22px;font-weight:800;margin-top:4px">${s.wplipTotal.toLocaleString('pl-PL')}</div><div class="xs muted">otwartych projektów: ${s.wplipOpen}</div></div>
        <div class="box subtle"><div class="xs muted">Sejm RP (X kadencja)</div><div style="font-size:22px;font-weight:800;margin-top:4px">${s.sejmTotal.toLocaleString('pl-PL')}</div><div class="xs muted">mediana UE: ${s.sejmUeDur?.median} d · krajowe: ${s.sejmPlDur?.median} d</div></div>
      </div>
      <div class="tablewrap mb-3"><table class="ed"><thead><tr><th>Źródło</th><th>Zakres</th><th>Licencja</th></tr></thead><tbody>
        <tr><td><b>Urząd Publikacji UE (CELLAR SPARQL)</b></td><td class="small">Procedury UE 2021–2026 (oficjalne tytuły PL i EN aktów przyjętych i wniosków), dokumenty Rady, akty delegowane i wykonawcze UE, terminy transpozycji, NIM, skargi TSUE</td><td class="small">CC0 / CC BY 4.0</td></tr>
        <tr><td><b>Komisja Europejska · Have Your Say</b></td><td class="small">Deterministyczne mapowanie COM → inicjatywa (ID, DG, pełne streszczenie PL, liczba opinii), otwarte konsultacje i głosy polskich organizacji</td><td class="small">Decyzja 2011/833/UE</td></tr>
        <tr><td><b>Rejestr komitologii (KE)</b></td><td class="small">Projekty aktów wykonawczych i wyniki głosowań komitetów (CSV)</td><td class="small">Decyzja 2011/833/UE</td></tr>
        <tr><td><b>HowTheyVote.eu (dane PE)</b></td><td class="small">Głosowania imienne polskich europosłów z podziałem na partie (ładowane na żywo)</td><td class="small">Otwarta licencja</td></tr>
        <tr><td><b>KPRM · Wykaz prac legislacyjnych RM</b></td><td class="small">Wszystkie ${s.wplipTotal} wpisów UC/UD/UDER/RD z oficjalnego pliku CSV</td><td class="small">Informacja publiczna</td></tr>
        <tr><td><b>Sejm RP · API Sejmu i ELI</b></td><td class="small">Wszystkie ${s.sejmTotal} procesów X kadencji, składy komisji, wyniki głosowań, załączniki PDF/DOCX oraz powiązania ELI z aktami UE</td><td class="small">Art. 4 pr. aut.</td></tr>
      </tbody></table></div>
      <div class="box small">
        <p style="margin-top:0"><b>Zastrzeżenie prawne:</b> ${esc(CFG.brand)} ma charakter wyłącznie informacyjny i nie stanowi porady prawnej. Wiążące są wyłącznie akty opublikowane w Dzienniku Urzędowym UE i Dzienniku Ustaw RP.</p>
        <p style="margin-bottom:0"><b>Operator / RODO:</b> ${esc(CFG.operator?.name || '[UZUPEŁNIJ]')} · ${esc(CFG.contactEmail || '[UZUPEŁNIJ]')}. Serwis nie używa ciasteczek śledzących ani zewnętrznych czcionek CDN; lista „Obserwowane” zapisuje się wyłącznie w przeglądarce użytkownika.</p>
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
  window.__setEuLang = lang => { euViewLang = lang; route(); };
  window.__openDrawer = () => { renderDrawer(); $('#overlay').classList.add('open'); $('#drawer').classList.add('open'); };
  window.__closeDrawer = () => { $('#overlay').classList.remove('open'); $('#drawer').classList.remove('open'); };
  window.__dlDocICS = () => downloadICS(window.__docICS || [], 'nowalegislacja-terminy.ics');
  window.__dlOpenICS = () => downloadICS(D.openConsultations.map(o => ({ d: o.end, t: 'Koniec konsultacji KE: ' + o.t, u: o.u })), 'konsultacje-ke.ics');
  window.__dlCalOne = i => { const e = (window.__calList || D.calendar)[i]; if (e) downloadICS([e], `termin-${e.d}.ics`); };
  window.__dlCalAll = () => downloadICS(window.__calList || D.calendar, 'nowalegislacja-kalendarz.ics');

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
    else if (r === 'wp') html = vWplip(parts.slice(1).join('/'));
    else if (r === 'sejm') html = vSejm(parts.slice(1).join('/'));
    else if (r === 'opoznienia') html = vOverdue(q);
    else if (r === 'konsultacje') html = vConsult();
    else if (r === 'kalendarz') html = vCalendar();
    else if (r === 'zrodla') html = vSources();
    else html = vLanding();

    $('#app').innerHTML = html;
    window.scrollTo(0, 0);
    const navKey = ['eu', 'wp', 'sejm'].includes(r) ? 'projekty' : r;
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
