/* EU & PL Law Monitoring (v3)
 * Light, fluid One-Pager + Universal Search (5,450+ real records) + Monitor-Legislacyjny-inspired A-to-Z Detail Views.
 * 100% real data from EU CELLAR, Have Your Say (deterministic COM matching), Comitology, HowTheyVote, WPLiP & Sejm/ELI API.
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

  const ICO_EXT = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17L17 7M9 7h8v8"/></svg>';
  const ICO_CAL = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="17" rx="1"/><path d="M3 9h18M8 2v4M16 2v4"/></svg>';
  const ICO_SEARCH = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
  const TECH_DIR = /wykonawcza Komisji|delegowana Komisji/i;

  /* ---------- Official Polish Dictionaries ---------- */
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
    r: { label: 'Inicjatywa rządu', step1: 'Wykaz RM / RCL', who: 'Rada Ministrów' },
    s: { label: 'Inicjatywa Senatu', step1: 'Inicjatywa Senatu', who: 'Senat RP' },
    p: { label: 'Inicjatywa poselska', step1: 'Inicjatywa posłów', who: 'Grupa posłów' },
    o: { label: 'Inicjatywa obywatelska', step1: 'Inicjatywa obywateli', who: 'Komitet obywatelski' },
    pr: { label: 'Inicjatywa Prezydenta', step1: 'Inicjatywa Prezydenta', who: 'Prezydent RP' },
    k: { label: 'Inicjatywa komisji Sejmu', step1: 'Inicjatywa komisji', who: 'Komisja Sejmu' },
    u: { label: 'Projekt uchwały', step1: 'Wpływ projektu', who: 'Wnioskodawca' },
    i: { label: 'Projekt w Sejmie', step1: 'Wpływ do Sejmu', who: 'Wnioskodawca' },
  };

  const EV_MAP = {
    ADP_PROPLEG_byCOM: ['Komisja Europejska', 'Przyjęcie wniosku legislacyjnego KE'],
    ADP_byCOM: ['Komisja Europejska', 'Przyjęcie dokumentu przez KE'],
    DISP_byCOM: ['Komisja Europejska', 'Przekazanie wniosku do PE i Rady'],
    DELIB_WP_byCONSIL: ['Rada UE · grupa robocza', 'Obrady grupy roboczej Rady UE'],
    DELIB_COREPER_byCONSIL: ['Rada UE · COREPER', 'Obrady Komitetu Stałych Przedstawicieli (COREPER)'],
    DELIB_byCONSIL: ['Rada UE', 'Obrady Rady Unii Europejskiej'],
    ADP_MAND_NGT_INST_COREPER_byCONSIL: ['Rada UE · COREPER', 'Przyjęcie mandatu negocjacyjnego przez COREPER'],
    ADP_GENAPP_byCONSIL: ['Rada UE', 'Podejście ogólne Rady UE (General Approach)'],
    ADP_POS_R1_byCONSIL: ['Rada UE', 'Stanowisko Rady w I czytaniu'],
    ADP_ACT_byCONSIL: ['Rada UE', 'Przyjęcie aktu przez Radę UE'],
    ENDORS_AGREE_PROVIS_COREPER_byCONSIL: ['Rada UE · COREPER', 'Zatwierdzenie wstępnego porozumienia z trilogów (COREPER)'],
    REF_OF_byEP: ['Parlament Europejski', 'Skierowanie do komisji wiodącej PE'],
    REP_R1_byEP_CMT: ['Komisja PE', 'Sprawozdanie komisji wiodącej PE (I czytanie)'],
    OPI_R1_byEP_CMT: ['Komisja PE', 'Opinia komisji opiniodawczej PE'],
    TABLAMEND_byEP_CMT: ['Komisja PE', 'Złożenie poprawek w komisji PE'],
    ADP_DEC_NGT_INST_byEP_CMT: ['Komisja PE', 'Decyzja komisji PE o rozpoczęciu trilogów'],
    ENDORS_DEC_NGT_INST_byEP: ['Parlament Europejski', 'Zatwierdzenie mandatu PE do trilogów'],
    ADP_AGREE_1ST_byEP_CMT: ['Komisja PE', 'Zatwierdzenie porozumienia z trilogów w komisji PE'],
    ADP_R1_byEP: ['Parlament Europejski', 'Przyjęcie stanowiska PE w I czytaniu'],
    ADP_R2_byEP: ['Parlament Europejski', 'Przyjęcie stanowiska PE w II czytaniu'],
    ADP_POS_byEP: ['Parlament Europejski', 'Przyjęcie stanowiska przez PE'],
    DEB_byEP: ['Parlament Europejski', 'Debata plenarna PE'],
    VOTE_byEP: ['Parlament Europejski', 'Głosowanie w Parlamencie Europejskim'],
    VOTE_byEP_CMT: ['Komisja PE', 'Głosowanie w komisji PE'],
    OPI_byEESC: ['EKES', 'Opinia Europejskiego Komitetu Ekonomiczno-Społecznego'],
    OPI_byCOR: ['Komitet Regionów', 'Opinia Komitetu Regionów'],
    OPI_byECB: ['EBC', 'Opinia Europejskiego Banku Centralnego'],
    OPI_byECA: ['ETO', 'Opinia Europejskiego Trybunału Obrachunkowego'],
    SIGN_byEP_CONSIL: ['PE i Rada UE', 'Podpisanie aktu przez PE i Radę'],
    PUB_OJ: ['Dziennik Urzędowy UE', 'Publikacja aktu w Dzienniku Urzędowym UE'],
    WITHDRAW_byCOM: ['Komisja Europejska', 'Wycofanie wniosku przez KE'],
  };
  function evInfo(code) {
    if (EV_MAP[code]) return EV_MAP[code];
    const who = code.includes('CONSIL') ? 'Rada UE' : (code.includes('EP') ? 'Parlament Europejski' : (code.includes('COM') ? 'Komisja Europejska' : 'Instytucja UE'));
    if (code.includes('COREPER')) return ['Rada UE · COREPER', 'Prace COREPER'];
    if (code.includes('WP_')) return ['Rada UE · grupa robocza', 'Prace grupy roboczej Rady'];
    if (code.includes('VOTE')) return [who, 'Głosowanie'];
    if (code.includes('MAND')) return [who, 'Mandat negocjacyjny'];
    if (code.includes('AGREE')) return [who, 'Porozumienie z trilogów'];
    if (code.includes('PUB')) return ['Dziennik Urzędowy UE', 'Publikacja w Dz.Urz. UE'];
    if (code.includes('SIGN')) return ['PE i Rada UE', 'Podpisanie aktu'];
    if (code.includes('OPI')) return [who, 'Opinia instytucji doradczej / komisji'];
    if (code.includes('ADP')) return [who, 'Przyjęcie stanowiska / aktu'];
    if (code.includes('DELIB')) return [who, 'Obrady nad projektem'];
    return [who, code.replace(/_/g, ' ')];
  }

  const ACT_TYPE_L = {
    REG_IMPL: 'Akt wykonawczy', REG_DEL: 'Akt delegowany', DIR_IMPL: 'Dyrektywa wyk.', DIR_DEL: 'Dyrektywa del.',
    DEC_IMPL: 'Decyzja wyk.', DEC_DEL: 'Decyzja del.', PROP_REG: 'Wniosek (rozp.)', PROP_DIR: 'Wniosek (dyr.)',
    PROP_DEC: 'Wniosek (dec.)', COMMUNIC: 'Komunikat KE', ACT: 'Wytyczne KE', REG: 'Rozporządzenie KE', OTHER: 'Inicjatywa KE',
  };
  const USER_TYPE_L = {
    COMPANY: 'Firma', BUSINESS_ASSOCIATION: 'Organizacja pracodawców / branżowa', NGO: 'NGO / fundacja',
    PUBLIC_AUTHORITY: 'Organ publiczny', ACADEMIC_RESEARCH_INSTITTUTION: 'Uczelnia / instytut',
    TRADE_UNION: 'Związek zawodowy', EU_CITIZEN: 'Obywatel', OTHER: 'Inny podmiot',
  };

  /* ---------- Build Unified Real Search Index ---------- */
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
    const tl = (x.t || '').toLowerCase();
    if (tl.includes('dyrektyw') || tl.includes('directive')) return { kind: 'dir', label: 'Projekt dyrektywy UE', note: 'Po przyjęciu wymaga wdrożenia w Polsce' };
    if (tl.includes('rozporządzeni') || tl.includes('regulation')) return { kind: 'reg', label: 'Projekt rozporządzenia UE', note: 'Po przyjęciu stosowane bezpośrednio w PL' };
    return { kind: 'dec', label: 'Wniosek legislacyjny UE', note: `Procedura ${x.id.split('/').pop()}` };
  }
  function lawTrackerUrl(procId) {
    const m = (procId || '').match(/^(\d{4})\/(\d+)\/COD$/);
    return m ? `https://law-tracker.europa.eu/procedure/${m[1]}_${parseInt(m[2], 10)}?lang=pl` : null;
  }
  function oeilUrl(procId) {
    const m = (procId || '').match(/^(\d{4}\/\d+)\/([A-Z]+)$/);
    return m ? `https://oeil.secure.europarl.europa.eu/oeil/pl/procedure-file?reference=${m[1]}(${m[2]})` : null;
  }
  function hysUrl(id) {
    return `https://ec.europa.eu/info/law/better-regulation/have-your-say/initiatives/${id}_pl`;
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
    if (lastCode.includes('COREPER')) return { txt: 'W toku · COREPER', dot: 'blue', open: true };
    if (lastCode.includes('WP_')) return { txt: 'W toku · grupa robocza Rady', dot: 'blue', open: true };
    if (lastCode.includes('CONSIL')) return { txt: 'W toku · Rada UE', dot: 'blue', open: true };
    if (lastCode.includes('EP')) return { txt: 'W toku · Parlament Europejski', dot: 'blue', open: true };
    return { txt: 'W toku · Komisja / UE', dot: 'blue', open: true };
  }

  const ALL = [];
  for (const x of D.eu) {
    const st = euStatus(x);
    const actNum = x.act ? actHuman(x.act) : '';
    ALL.push({
      uid: 'eu:' + x.id,
      kind: 'eu',
      href: '#/eu/' + encodeURIComponent(x.id),
      code: x.id,
      sub: [comHuman(x.com), x.act || ''].filter(Boolean).join(' · '),
      title: x.t,
      date: x.ld || x.d || '',
      stTxt: st.txt,
      stDot: st.dot,
      open: st.open,
      hasHys: !!x.hys,
      hasPl: !!(x.wp?.length || x.sj?.length),
      hay: norm(`${x.id} ${x.id.replace('/COD', '(COD)')} ${x.com} ${comHuman(x.com)} ${x.act} ${actNum} ${x.t} ${x.hys?.t || ''} ${x.hys?.dg || ''} ${(x.wp || []).join(' ')} ${(x.sj || []).map(n => 'druk ' + n).join(' ')}`),
      raw: x,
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
      date: x.d || '',
      stTxt: isWithdrawn ? 'Wycofany' : (x.sj ? `W Sejmie · Druk ${x.sj}` : (x.st ? 'Przyjęty przez RM' : 'Etap rządowy')),
      stDot: isWithdrawn ? '' : (x.sj ? 'blue' : (x.st ? 'green' : 'amber')),
      open: isOpen,
      hasHys: false,
      hasPl: true,
      hay: norm(`${x.n} ${x.org} ${x.t} ${x.g} ${(x.eu || []).join(' ')} ${x.sj || ''}`),
      raw: x,
    });
  }
  for (const x of D.sejm) {
    ALL.push({
      uid: 'sejm:' + x.n,
      kind: 'sejm',
      href: '#/sejm/' + encodeURIComponent(x.n),
      code: 'Druk ' + x.n,
      sub: [x.typ, x.ue ? 'wdraża UE' : '', x.du || ''].filter(Boolean).join(' · '),
      title: x.t,
      date: x.prom || x.cd || x.d || '',
      stTxt: x.du ? x.du : (x.p ? 'Uchwalony' : 'W Sejmie'),
      stDot: x.p ? 'green' : 'blue',
      open: !x.p,
      hasHys: false,
      hasPl: true,
      hay: norm(`druk ${x.n} ${x.t} ${x.du} ${x.eli} ${x.wp || ''} ${(x.eu || []).join(' ')} ${x.ue ? 'ue unia europejska' : ''}`),
      raw: x,
    });
  }
  ALL.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  /* ---------- Persistent Watchlist ---------- */
  const STORE_KEY = 'eupl_watch_v3';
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

  /* ---------- Fast Search Engine across all 5,450+ real records ---------- */
  const searchState = { q: '', scope: 'all', openOnly: false, hysOnly: false, limit: 25 };

  function runSearch(q, scope = 'all', openOnly = false, hysOnly = false) {
    const nq = norm(q);
    const tokens = nq ? nq.split(/\s+/).filter(Boolean) : [];
    const out = [];
    for (let i = 0; i < ALL.length; i++) {
      const it = ALL[i];
      if (scope !== 'all' && it.kind !== scope) continue;
      if (openOnly && !it.open) continue;
      if (hysOnly && !it.hasHys) continue;
      if (!tokens.length) { out.push({ it, score: 0 }); continue; }
      let ok = true;
      for (let j = 0; j < tokens.length; j++) {
        if (!it.hay.includes(tokens[j])) { ok = false; break; }
      }
      if (!ok) continue;
      let score = 1;
      const nCode = norm(it.code);
      const nTitle = norm(it.title);
      if (nCode === nq || norm(it.raw.com || '') === nq || norm(it.raw.act || '') === nq || norm(it.raw.n || '') === nq) score += 120;
      else if (nTitle.includes(nq)) score += 45;
      else if (tokens.every(tk => nTitle.includes(tk))) score += 22;
      if (it.hasHys) score += 3;
      out.push({ it, score });
    }
    if (tokens.length) out.sort((a, b) => b.score - a.score || (b.it.date || '').localeCompare(a.it.date || ''));
    return out.map(x => x.it);
  }

  /* ---------- Helper: Stepper Track Renderer ---------- */
  function renderStepTrack(steps) {
    return `<div class="pipeline" style="--cols:${steps.length}">${steps.map(s => {
      const node = s.s === 'done' ? '✓' : (s.s === 'late' ? '!' : (s.s === 'na' ? '–' : s.idx));
      const dtHtml = s.href
        ? `<a href="${s.href}">${esc(s.d)}</a>`
        : esc(/^\d{4}-\d{2}-\d{2}$/.test(s.d || '') ? fmt(s.d) : (s.d || ''));
      return `<div class="pstep ${s.s}">
        <div class="pnode">${node}</div>
        <div class="pnm">${esc(s.n)}</div>
        <div class="pdt">${dtHtml}</div>
      </div>`;
    }).join('')}</div>`;
  }

  /* ---------- VIEW 1: LIGHT, FLUID PROMOTIONAL ONE-PAGER (#/) ---------- */
  /* ---------- VIEW 1: LIGHT, BREATHABLE ONE-PAGER (#/) ---------- */
  function vLanding() {
    const overdueNT = D.overdue.filter(o => !TECH_DIR.test(o.t)).length;
    const openTop = D.openConsultations.slice(0, 3);
    const recentEu = ALL.filter(a => a.kind === 'eu').slice(0, 2);
    const recentSejm = ALL.filter(a => a.kind === 'sejm' && a.raw.typ === 'projekt ustawy').slice(0, 1);
    const recentFeed = [...recentEu, ...recentSejm].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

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
          dd.innerHTML = top.map(it => `<a class="live-dd-item" href="${it.href}">
            <div style="min-width:0">
              <div class="rrow-meta" style="margin-bottom:2px">
                <span class="rrow-src ${it.kind === 'eu' ? 'eu' : 'pl'}">${it.kind === 'eu' ? 'UE' : (it.kind === 'wp' ? 'Wykaz RM' : 'Sejm RP')}</span>
                <span>·</span><span>${esc(it.code)}</span>
                ${it.hasHys ? '<span class="rrow-chip">Have Your Say</span>' : ''}
              </div>
              <div class="small" style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(it.title)}</div>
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
    const plSteps = ['Wykaz RM', 'RCL', 'Sejm · I czytanie', 'Komisje', 'Senat i Prezydent', 'Dziennik Ustaw'];

    return `<div class="view">
      <!-- HERO: minimal copy, instant real search -->
      <section class="lp-hero">
        <div class="wrap">
          <div class="lp-hero-inner">
            <div class="eyebrow"><span class="eyebrow-dot"></span>${ALL.length.toLocaleString('pl-PL')} spraw z UE i Polski · ${fmt(TODAY)}</div>
            <h1 class="lp-title">Sprawdź, na jakim etapie jest ustawa.</h1>
            <p class="subtitle">Od konsultacji w Brukseli po polski Dziennik Ustaw.</p>

            <div class="lp-search-wrap">
              <div class="search-box">
                <span class="muted">${ICO_SEARCH}</span>
                <input id="lp-q" type="text" placeholder="Wpisz nazwę, temat, nr UE, COM, UC lub druk Sejmu…" autocomplete="off">
                <button type="button" id="lp-clr" class="search-clear hide" aria-label="Wyczyść">×</button>
                <a class="btn dark sm" href="#/projekty" onclick="const v=document.getElementById('lp-q').value.trim();if(v){this.href='#/projekty?q='+encodeURIComponent(v)}">Szukaj</a>
              </div>
              <div id="lp-dd" class="live-dd hide"></div>
            </div>

            <div class="quick-hints">
              <span>Sprawdź teraz:</span>
              <a class="hint-chip" href="#/eu/2025%2F0395%2FCOD">Baterie i opakowania (EPR)</a>
              <a class="hint-chip" href="#/eu/2026%2F0363%2FCOD">Ukraina 2027</a>
              <a class="hint-chip" href="#/eu/2021%2F0214%2FCOD">CBAM (UE → Dz.U.)</a>
              <a class="hint-chip" href="#/sejm/2080">Druk 2080 (Sejm)</a>
            </div>
          </div>

          <!-- Clean 2-line visual map of all 12 stages (no verbose cards) -->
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

      <!-- LIVE PULSE: only 3 crisp rows per side -->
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
                <a class="xs ext-link" href="#/projekty">Wszystkie ${ALL.length.toLocaleString('pl-PL')} →</a>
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

      <!-- ASYMMETRIC REAL-DATA SIGNALS (No boxy card grid, no 01/02/03 filler) -->
      <section class="band">
        <div class="wrap">
          <div class="stat-split">
            <div>
              <div class="eyebrow mb-1">Sejm X kadencji · mediana</div>
              <div class="big-stat">${D.stats.sejmUeDur?.median || '44'}<span>dni</span></div>
              <p class="small muted mt-2" style="max-width:42ch;line-height:1.6">Tyle mija średnio od wpływu do uchwalenia w Sejmie ustawy wdrażającej prawo UE. W Brukseli prace nad tym samym aktem trwają średnio ~${D.stats.epCodDur ? Math.round(D.stats.epCodDur.median / 30) : '17'} mies.</p>
            </div>
            <div class="signal-list">
              <a class="signal-row" href="#/opoznienia">
                <span class="signal-num red">${overdueNT}</span>
                <span class="signal-lbl">dyrektyw UE po terminie wdrożenia w Polsce</span>
                <span class="muted">→</span>
              </a>
              <a class="signal-row" href="#/opoznienia?tab=tsue">
                <span class="signal-num">${D.infringements.length}</span>
                <span class="signal-lbl">skarg Komisji Europejskiej przeciw Polsce w TSUE</span>
                <span class="muted">→</span>
              </a>
              <a class="signal-row" href="#/projekty?scope=eu&hys=1">
                <span class="signal-num brand">${(D.stats.euWithHys || 0).toLocaleString('pl-PL')}</span>
                <span class="signal-lbl">projektów UE z bezpośrednim linkiem do Have Your Say</span>
                <span class="muted">→</span>
              </a>
              <a class="signal-row" href="#/kalendarz">
                <span class="signal-num">${D.calendar.length}</span>
                <span class="signal-lbl">terminów gotowych do eksportu .ics</span>
                <span class="muted">→</span>
              </a>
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

  /* ---------- VIEW 2: FULL UNIVERSAL SEARCH (#/projekty) ---------- */
  function vSearch(qStr) {
    const params = new URLSearchParams(qStr || '');
    if (params.has('q')) searchState.q = params.get('q') || '';
    if (params.has('scope')) searchState.scope = params.get('scope') || 'all';
    if (params.has('hys')) searchState.hysOnly = params.get('hys') === '1';

    setTimeout(() => {
      const inp = $('#q-input');
      const clearBtn = $('#q-clear');
      const listEl = $('#q-list');
      const barEl = $('#q-bar');
      const moreWrap = $('#q-more');

      function renderResults() {
        const res = runSearch(searchState.q, searchState.scope, searchState.openOnly, searchState.hysOnly);
        clearBtn.classList.toggle('hide', !searchState.q);
        const shown = res.slice(0, searchState.limit);
        barEl.innerHTML = searchState.q
          ? `<span>Znaleziono <b style="color:var(--ink)">${res.length.toLocaleString('pl-PL')}</b> wyników dla „${esc(searchState.q)}”</span><span>Sortowanie: trafność i data</span>`
          : `<span>Wszystkie realne sprawy · <b style="color:var(--ink)">${res.length.toLocaleString('pl-PL')}</b> w bieżącym filtrze</span><span>Dane z ${fmt(TODAY)}</span>`;

        if (!shown.length) {
          listEl.innerHTML = `<div class="box subtle mt-2"><p class="small" style="margin:0">Brak wyników dla „<b>${esc(searchState.q)}</b>” w bieżącym filtrze. Spróbuj krótszej frazy, numeru procedury (<code>2026/0363</code>), numeru COM (<code>COM(2025) 982</code>), numeru <code>UC</code>/<code>UD</code> lub numeru druku Sejmu.</p></div>`;
          moreWrap.innerHTML = '';
          return;
        }
        listEl.innerHTML = shown.map(it => `<a class="rrow" href="${it.href}">
          <div>
            <div class="rrow-meta">
              <span class="rrow-src ${it.kind === 'eu' ? 'eu' : 'pl'}">${it.kind === 'eu' ? 'UE' : (it.kind === 'wp' ? 'Rząd · Wykaz RM' : 'Sejm RP')}</span>
              <span>·</span><span>${esc(it.code)}</span>
              ${it.sub ? `<span>·</span><span>${esc(it.sub)}</span>` : ''}
              ${it.date ? `<span>·</span><span>${fmt(it.date)}</span>` : ''}
              ${it.kind === 'eu' && it.hasHys ? '<span class="rrow-chip">Have Your Say</span>' : ''}
              ${it.kind === 'eu' && it.hasPl ? '<span class="rrow-chip pl">Wdrożenie PL</span>' : ''}
            </div>
            <div class="rrow-title">${esc(it.title)}</div>
          </div>
          <div class="rrow-right">
            <span class="status-txt"><span class="sdot ${it.stDot}"></span>${esc(it.stTxt)}</span>
            <span class="muted">→</span>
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
        <h1 class="hero-title">Wyszukiwarka projektów i ustaw</h1>
        <p class="subtitle small">${ALL.length.toLocaleString('pl-PL')} realnych procedur UE (2021–2026), projektów z Wykazu prac RM i druków Sejmu X kadencji.</p>

        <div class="search-box mt-2">
          <span class="muted">${ICO_SEARCH}</span>
          <input id="q-input" type="text" value="${esc(searchState.q)}" placeholder="Wpisz nazwę, temat, numer procedury (2025/0395), COM, CELEX, UC/UD lub druk Sejmu…" autocomplete="off">
          <button type="button" id="q-clear" class="search-clear hide" aria-label="Wyczyść">×</button>
        </div>

        <div class="filter-strip">
          <div class="filter-group" id="scope-pills">
            <button type="button" class="pill ${searchState.scope === 'all' ? 'on' : ''}" data-scope="all">Wszystko <span class="cnt">${ALL.length.toLocaleString('pl-PL')}</span></button>
            <button type="button" class="pill ${searchState.scope === 'eu' ? 'on' : ''}" data-scope="eu">Unia Europejska <span class="cnt">${D.eu.length.toLocaleString('pl-PL')}</span></button>
            <button type="button" class="pill ${searchState.scope === 'wp' ? 'on' : ''}" data-scope="wp">Rząd · Wykaz RM <span class="cnt">${D.wplip.length.toLocaleString('pl-PL')}</span></button>
            <button type="button" class="pill ${searchState.scope === 'sejm' ? 'on' : ''}" data-scope="sejm">Sejm RP <span class="cnt">${D.sejm.length.toLocaleString('pl-PL')}</span></button>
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

  /* ---------- VIEW 3: RICH EU PROCEDURE DETAIL (#/eu/:id) — 12 STEPS A-TO-Z ---------- */
  function vEU(procIdEnc) {
    const procId = decodeURIComponent(procIdEnc || '');
    const x = euById.get(procId);
    if (!x) return `<div class="wrap-narrow"><div class="page-head"><a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a><h1>Nie znaleziono procedury ${esc(procId)}</h1></div></div>`;

    const uid = 'eu:' + x.id;
    const ev = x.ev || [];
    const nature = actNature(x);
    const hasCouncil = ev.some(([, c]) => c.includes('CONSIL') || c.includes('COREPER'));
    const hasMandate = ev.some(([, c]) => c.includes('MAND') || c.includes('GENAPP') || c.includes('NGT_INST'));
    const hasTrilogueAgree = ev.some(([, c]) => c.includes('AGREE') || c.includes('SIGN') || c === 'ADP_ACT_byCONSIL');
    const hasEP = ev.some(([, c]) => c.includes('EP'));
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

    const firstSj = linkedSj[0] || null;
    const firstWp = linkedWp[0] || null;
    const hys = x.hys || null;

    // Track 1: EU Steps 1-6
    const councilDate = ev.filter(([, c]) => c.includes('CONSIL') || c.includes('COREPER')).slice(-1)[0]?.[0] || '';
    const epDate = ev.filter(([, c]) => c.includes('EP')).slice(-1)[0]?.[0] || '';
    const triDate = ev.filter(([, c]) => c.includes('AGREE') || c.includes('SIGN') || c === 'ADP_ACT_byCONSIL' || c.includes('MAND')).slice(-1)[0]?.[0] || '';
    const ojDate = ev.find(([, c]) => c === 'PUB_OJ')?.[0] || (x.act ? x.ld : '');

    const trackEu = [
      { idx: 1, n: 'Konsultacje KE', s: hys ? (hys.st === 'OPEN' ? 'cur' : 'done') : 'na', d: hys ? (hys.cd || 'Have Your Say') : 'brak w HYS' },
      { idx: 2, n: 'Wniosek KE (COM)', s: x.d ? 'done' : 'pend', d: x.d },
      { idx: 3, n: 'Rada UE (GR / COREPER)', s: hasOJ || hasTrilogueAgree ? 'done' : (hasCouncil ? 'cur' : 'pend'), d: councilDate },
      { idx: 4, n: 'Parlament Europejski', s: hasOJ || hasTrilogueAgree ? 'done' : (hasEP ? 'cur' : 'pend'), d: epDate },
      { idx: 5, n: 'Trilogi i przyjęcie', s: hasOJ ? 'done' : (hasTrilogueAgree || hasMandate ? 'cur' : 'pend'), d: triDate },
      { idx: 6, n: 'Dz.Urz. UE i akty wyk.', s: hasOJ ? 'done' : 'pend', d: ojDate || (linkedComit.length ? `${linkedComit.length} aktów wyk.` : '') },
    ];

    // Track 2: Polish Steps 7-12
    const directRegNoPl = isReg && !firstWp && !firstSj;
    const plDone = !!(firstSj?.du || (isDir && x.nim > 0) || (directRegNoPl && hasOJ));
    const trackPl = directRegNoPl ? [
      { idx: 7, n: 'Wykaz prac RM', s: 'na', d: 'nie wymagane' },
      { idx: 8, n: 'Konsultacje i RCL', s: 'na', d: 'bezp. w UE' },
      { idx: 9, n: 'Sejm · I czytanie', s: 'na', d: 'rozporządzenie' },
      { idx: 10, n: 'Komisje i uchwalenie', s: 'na', d: 'bezp. w PL' },
      { idx: 11, n: 'Senat i Prezydent', s: 'na', d: 'bezp. w PL' },
      { idx: 12, n: 'Stosowanie w Polsce', s: hasOJ ? 'done' : 'pend', d: x.eif?.[0] ? fmt(x.eif[0]) : (hasOJ ? 'stosowane bezp.' : 'po Dz.Urz. UE') },
    ] : [
      { idx: 7, n: 'Wykaz prac RM', s: firstWp || firstSj ? 'done' : (isLate ? 'late' : 'pend'), d: firstWp ? firstWp.n : '', href: firstWp ? '#/wp/' + encodeURIComponent(firstWp.n) : '' },
      { idx: 8, n: 'Konsultacje i RCL', s: firstSj || firstWp?.st === 'Zrealizowany' ? 'done' : (firstWp ? 'cur' : (isLate ? 'late' : 'pend')), d: firstWp?.pl ? trunc(firstWp.pl, 14) : '' },
      { idx: 9, n: 'Sejm · I czytanie', s: firstSj ? (firstSj.p ? 'done' : 'cur') : 'pend', d: firstSj ? 'Druk ' + firstSj.n : '', href: firstSj ? '#/sejm/' + encodeURIComponent(firstSj.n) : '' },
      { idx: 10, n: 'Komisje i uchwalenie', s: firstSj?.p ? 'done' : (firstSj ? 'cur' : 'pend'), d: firstSj?.cd ? fmt(firstSj.cd) : '' },
      { idx: 11, n: 'Senat i Prezydent', s: firstSj?.du ? 'done' : (firstSj?.p ? 'cur' : 'pend'), d: firstSj?.prom ? fmt(firstSj.prom) : '' },
      { idx: 12, n: 'Dziennik Ustaw', s: plDone ? 'done' : (isLate ? 'late' : 'pend'), d: firstSj?.du || (x.nim > 0 ? `NIM: ${x.nim}` : (dl ? 'do ' + fmt(dl) : '')) },
    ];

    const st = euStatus(x);
    const ltUrl = lawTrackerUrl(x.id);
    const oeil = oeilUrl(x.id);
    const eurlexProp = `https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:${x.com}`;
    const eurlexAct = x.act ? `https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:${x.act}` : null;

    // Combined rich timeline (Have Your Say + CELLAR + Polish WPLiP/Sejm milestones)
    const tlItems = [];
    if (hys && hys.cd) {
      tlItems.push({ d: hys.cd, who: 'Komisja Europejska · Have Your Say', title: `Konsultacje publiczne: ${hys.t}`, sub: `${hys.fb ? hys.fb.toLocaleString('pl-PL') + ' zgłoszonych opinii' : 'Otwarcie inicjatywy'}${hys.ce ? ' · termin do ' + fmt(hys.ce) : ''}`, eu: true });
    }
    for (const [d, code] of ev) {
      const [who, lbl] = evInfo(code);
      tlItems.push({ d, who, title: lbl, sub: '', eu: true });
    }
    for (const w of linkedWp) {
      if (w.d) tlItems.push({ d: w.d, who: `Polska · Wykaz RM (${w.n})`, title: `Wpis projektu wdrażającego do Wykazu prac RM`, sub: `${w.org}${w.pl ? ' · plan RM: ' + w.pl : ''}`, eu: false, href: '#/wp/' + encodeURIComponent(w.n) });
    }
    for (const s of linkedSj) {
      if (s.d) tlItems.push({ d: s.d, who: `Sejm RP · Druk ${s.n}`, title: `Wpływ projektu ustawy wdrażającej do Sejmu`, sub: trunc(s.t, 120), eu: false, href: '#/sejm/' + encodeURIComponent(s.n) });
      if (s.prom) tlItems.push({ d: s.prom, who: `Dziennik Ustaw · ${s.du}`, title: `Ogłoszenie polskiej ustawy wdrażającej w Dzienniku Ustaw`, sub: s.eif ? `Wejście w życie: ${fmt(s.eif)}` : '', eu: false, href: '#/sejm/' + encodeURIComponent(s.n) });
    }
    tlItems.sort((a, b) => (b.d || '').localeCompare(a.d || ''));

    const latestMove = tlItems[0] || null;
    const lastEvText = latestMove ? `${fmt(latestMove.d)} – ${latestMove.title} (${latestMove.who}).` : `Wniosek złożony ${fmt(x.d)}.`;

    const icsEvents = [];
    (x.dl || []).forEach(d => icsEvents.push({ d, t: `Termin transpozycji: ${x.t.slice(0, 100)}`, u: eurlexAct || eurlexProp }));
    (x.eif || []).forEach(d => icsEvents.push({ d, t: `Stosowanie aktu UE: ${x.t.slice(0, 100)}`, u: eurlexAct || eurlexProp }));
    if (hys && hys.st === 'OPEN' && hys.ce) icsEvents.push({ d: hys.ce, t: `Koniec konsultacji KE: ${hys.t.slice(0, 100)}`, u: hysUrl(hys.id) });
    window.__docICS = icsEvents;

    setTimeout(() => { loadLiveVotes(x.id); }, 0);

    return `<div class="view"><div class="wrap">
      <div class="doc-head">
        <a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a>
        <div class="doc-top-bar">
          <div class="doc-ids">UNIA EUROPEJSKA · ${esc(x.id)} · ${esc(comHuman(x.com))}${x.act ? ' · ' + esc(actHuman(x.act)) : ''}</div>
          <div class="filter-group">
            ${icsEvents.length ? `<button type="button" class="btn sm" onclick="window.__dlDocICS()">${ICO_CAL} Dodaj terminy (.ics)</button>` : ''}
            <button type="button" class="btn sm ${isWatched(uid) ? 'dark' : ''}" data-w="${esc(uid)}" onclick="window.__toggleWatch('${esc(uid)}')">${isWatched(uid) ? 'Obserwowane ✓' : '+ Obserwuj'}</button>
          </div>
        </div>
        <h1 class="doc-title">${esc(x.t)}</h1>

        <!-- 4 EXECUTIVE SUMMARY CARDS (Monitor Legislacyjny clarity) -->
        <div class="sum-cards">
          <div class="scard ${hys ? 'accent' : ''}">
            <div class="scard-k">Konsultacje KE (Have Your Say)</div>
            <div class="scard-v">${hys ? (hys.st === 'OPEN' ? `Otwarte do ${fmt(hys.ce)}` : `${hys.fb ? hys.fb.toLocaleString('pl-PL') + ' opinii' : 'Zarejestrowana inicjatywa'}`) : 'Brak w portalu Have Your Say'}</div>
            <div class="scard-s">${hys ? `<a href="${esc(hysUrl(hys.id))}" target="_blank" rel="noopener">Karta konsultacji #${hys.id} ${ICO_EXT}</a>` : 'Brak osobnych konsultacji dla tego wniosku.'}</div>
          </div>

          <div class="scard">
            <div class="scard-k">Charakter aktu</div>
            <div class="scard-v">${esc(nature.label)}</div>
            <div class="scard-s">${esc(nature.note)}</div>
          </div>

          <div class="scard ${isLate || linkedCj.length ? 'warn' : ''}">
            <div class="scard-k">Etap bieżący</div>
            <div class="scard-v">${esc(st.txt)}</div>
            <div class="scard-s">Ostatni ruch: ${fmt(latestMove?.d || x.ld || x.d)}</div>
          </div>

          <div class="scard">
            <div class="scard-k">Kto prowadzi</div>
            <div class="scard-v">${esc(hys?.dg ? dgName(hys.dg) : 'Komisja, Rada UE i PE')}</div>
            <div class="scard-s"><a href="javascript:void(0)" onclick="document.getElementById('eu-who')?.scrollIntoView({behavior:'smooth'})">Instytucje i głosowania PL ↓</a></div>
          </div>
        </div>

        <!-- FULL 12-STEP A-TO-Z DUAL-TRACK STEPPER -->
        <div class="atoz-card">
          <div class="track-block">
            <div class="track-head">
              <span class="track-title eu">Tor Unijny · Etapy 1–6</span>
              <span class="track-note">${hys ? `Inicjatywa Have Your Say #${hys.id} → ` : ''}Procedura ${esc(x.id)}</span>
            </div>
            ${renderStepTrack(trackEu)}
          </div>

          <div class="track-block">
            <div class="track-head">
              <span class="track-title">Tor Polski · Etapy 7–12 (${directRegNoPl ? 'stosowanie bezpośrednie' : 'wdrożenie krajowe'})</span>
              <span class="track-note">${firstSj ? `Powiązano z drukiem Sejmu nr ${firstSj.n}` : (firstWp ? `W Wykazie prac RM: ${firstWp.n}` : (directRegNoPl ? 'Rozporządzenie obowiązuje w PL bez ustawy wdrażającej' : (dl ? 'Termin wdrożenia: ' + fmt(dl) : 'Oczekiwanie na akt / wdrożenie')))}</span>
            </div>
            ${renderStepTrack(trackPl)}
          </div>

          <div class="atoz-foot">
            <span><b>Ostatni krok:</b> ${esc(lastEvText)}${isLate ? ` <span style="color:var(--red);font-weight:600">Termin wdrożenia w Polsce minął ${fmt(dl)} (${diffDays(dl, TODAY)} dni temu).</span>` : ''}</span>
          </div>
        </div>
      </div>

      ${linkedCj.length ? `<div class="box alert mb-2 small"><b>Skarga Komisji Europejskiej przeciwko Polsce w TSUE:</b> ${linkedCj.map(c => `<a class="ext-link" href="${esc(c.url)}" target="_blank" rel="noopener"><b>${esc(c.caseNo)}</b> (${fmt(c.date)}) ${ICO_EXT}</a>`).join(', ')}</div>` : ''}

      <!-- 2-COLUMN RICH DETAIL BODY -->
      <div class="detail-grid">
        <div>
          <section class="dsec">
            <div class="dsec-head"><h2>Opis projektu</h2>${hys ? `<span class="xs muted">Oficjalne streszczenie KE (Have Your Say)</span>` : ''}</div>
            ${hys?.sum
              ? `<p class="small" style="margin:0 0 8px;color:var(--ink-2)">${esc(hys.sum)}</p><p class="xs muted" style="margin:0">Inicjatywa nadrzędna w Have Your Say: <b>${esc(hys.t)}</b> (ID ${hys.id}).</p>`
              : `<p class="small" style="margin:0;color:var(--ink-2)">Wniosek legislacyjny Komisji Europejskiej <b>${esc(comHuman(x.com))}</b> w procedurze <b>${esc(x.id)}</b>, złożony ${fmt(x.d)}. ${esc(nature.note)}. Pełny tekst uzasadnienia i ocena skutków regulacji znajdują się w dokumencie COM w bazie EUR-Lex poniżej.</p>`}
          </section>

          <section class="dsec" id="eu-who">
            <div class="dsec-head"><h2>Głosowania polskich europosłów i instytucje</h2></div>
            <div id="live-votes" class="box subtle"><p class="small muted" style="margin:0">Sprawdzam jawne głosowania imienne polskich europosłów w HowTheyVote.eu…</p></div>
          </section>

          <section class="dsec">
            <div class="dsec-head"><h2>Przebieg prac</h2><span class="mono xs muted">${tlItems.length} zdarzeń</span></div>
            ${tlItems.length ? `<ul class="rtl" id="eu-tl-list">${tlItems.map((it, idx) => `<li class="${idx === 0 ? 'first' : ''} ${it.eu ? 'eu-dot' : ''} ${idx >= 5 ? 'hide eu-tl-more' : ''}">
              <div class="rtl-top"><span>${fmt(it.d)}</span><span>·</span><span>${esc(it.who)}</span></div>
              <div class="rtl-title">${it.href ? `<a class="ext-link" href="${it.href}">${esc(it.title)} →</a>` : esc(it.title)}</div>
              ${it.sub ? `<div class="rtl-sub">${esc(it.sub)}</div>` : ''}
            </li>`).join('')}</ul>${tlItems.length > 5 ? `<button type="button" class="btn sm mt-1" onclick="this.remove();document.querySelectorAll('.eu-tl-more').forEach(el=>el.classList.remove('hide'))">Pokaż całą historię (${tlItems.length} zdarzeń)</button>` : ''}` : '<p class="small muted">W bazie CELLAR zarejestrowano złożenie wniosku.</p>'}
          </section>

          <section class="dsec">
            <div class="dsec-head"><h2>Dokumenty i oficjalne rejestry</h2></div>
            <div class="doc-list">
              ${hys ? `<a class="doc-item" href="${esc(hysUrl(hys.id))}" target="_blank" rel="noopener">
                <div><div class="doc-item-t">Konsultacje publiczne KE: ${esc(hys.t)}</div><div class="doc-item-m">Have Your Say · ID ${hys.id}${hys.fb ? ' · ' + hys.fb.toLocaleString('pl-PL') + ' opinii' : ''}</div></div>
                <span class="doc-ext-tag" style="background:var(--brand-soft);color:var(--brand)">Have Your Say ${ICO_EXT}</span>
              </a>` : ''}
              ${eurlexAct ? `<a class="doc-item" href="${esc(eurlexAct)}" target="_blank" rel="noopener">
                <div><div class="doc-item-t">Przyjęty akt w Dzienniku Urzędowym UE (${esc(actHuman(x.act))})</div><div class="doc-item-m">EUR-Lex · CELEX ${esc(x.act)}</div></div>
                <span class="doc-ext-tag">EUR-Lex ${ICO_EXT}</span>
              </a>` : ''}
              <a class="doc-item" href="${esc(eurlexProp)}" target="_blank" rel="noopener">
                <div><div class="doc-item-t">Wniosek legislacyjny Komisji Europejskiej (${esc(comHuman(x.com))})</div><div class="doc-item-m">EUR-Lex · CELEX ${esc(x.com)} · złożony ${fmt(x.d)}</div></div>
                <span class="doc-ext-tag">EUR-Lex ${ICO_EXT}</span>
              </a>
              ${ltUrl ? `<a class="doc-item" href="${esc(ltUrl)}" target="_blank" rel="noopener">
                <div><div class="doc-item-t">Śledzenie procedury w EU Law Tracker</div><div class="doc-item-m">Wspólny portal KE, Rady UE i PE · ${esc(x.id)}</div></div>
                <span class="doc-ext-tag">EU Law Tracker ${ICO_EXT}</span>
              </a>` : ''}
              ${oeil ? `<a class="doc-item" href="${esc(oeil)}" target="_blank" rel="noopener">
                <div><div class="doc-item-t">Karta procedury w Parlamencie Europejskim (OEIL)</div><div class="doc-item-m">Sprawozdawcy, komisje PE i poprawki</div></div>
                <span class="doc-ext-tag">OEIL ${ICO_EXT}</span>
              </a>` : ''}
            </div>
            ${linkedComit.length ? `<h3 class="small mt-2 mb-1" style="font-weight:600">Powiązane projekty aktów wykonawczych (Rejestr komitologii · ${linkedComit.length})</h3>
              <div class="doc-list">${linkedComit.slice(0, 6).map(c => `<a class="doc-item" href="${esc(c.u)}" target="_blank" rel="noopener">
                <div><div class="doc-item-t">${esc(trunc(c.t, 120))}</div><div class="doc-item-m">${fmt(c.d)} · Komitet ${esc(c.cm)} · ${esc(c.op)}</div></div>
                <span class="doc-ext-tag">Komitologia ${ICO_EXT}</span>
              </a>`).join('')}</div>` : ''}
          </section>
        </div>

        <!-- RIGHT CALM SIDEBAR -->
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
            </div>` : `<p class="xs muted" style="margin:0">${directRegNoPl ? 'Rozporządzenie UE nie wymaga krajowej ustawy wdrażającej (chyba że Polska uchwali ustawę uzupełniającą o organach nadzoru i karach).' : 'Nie znaleziono jeszcze w Wykazie prac RM ani w Sejmie RP ustawy bezpośrednio cytującej ten akt.'}</p>`}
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
        </aside>
      </div>
    </div></div>`;
  }

  /* Live CORS fetch of Polish MEP votes from HowTheyVote.eu */
  const voteCache = new Map();
  async function loadLiveVotes(procId) {
    const box = $('#live-votes');
    if (!box) return;
    if (voteCache.has(procId)) { box.innerHTML = voteCache.get(procId); return; }
    const q = procId.replace(/\/([A-Z]+)$/, '($1)');
    try {
      const r1 = await fetch(`https://howtheyvote.eu/api/votes?q=${encodeURIComponent(q)}&page_size=5`);
      if (!r1.ok) throw new Error('HTTP ' + r1.status);
      const j1 = await r1.json();
      const main = (j1.results || []).find(v => v.is_main) || (j1.results || [])[0];
      if (!main) {
        const msg = '<p class="small muted" style="margin:0">Brak zarejestrowanego głosowania imiennego PE dla tej procedury (projekt jest przed głosowaniem plenarnym lub głosowano bez imiennego rejestru).</p>';
        voteCache.set(procId, msg); box.innerHTML = msg; return;
      }
      const r2 = await fetch(`https://howtheyvote.eu/api/votes/${main.id}`);
      const d = await r2.json();
      const pl = (d.member_votes || []).filter(v => v.member?.country?.code === 'POL');
      const tot = { FOR: 0, AGAINST: 0, ABSTENTION: 0, DID_NOT_VOTE: 0 };
      const byP = {};
      for (const v of pl) {
        const pos = v.position || 'DID_NOT_VOTE';
        tot[pos] = (tot[pos] || 0) + 1;
        const p = v.member?.national_party?.short_label || v.member?.national_party?.label || v.member?.group?.short_label || 'Inni';
        if (!byP[p]) byP[p] = { party: p, group: v.member?.group?.short_label || '', FOR: 0, AGAINST: 0, ABSTENTION: 0, DID_NOT_VOTE: 0 };
        byP[p][pos]++;
      }
      const parties = Object.values(byP).sort((a, b) => (b.FOR + b.AGAINST + b.ABSTENTION + b.DID_NOT_VOTE) - (a.FOR + a.AGAINST + a.ABSTENTION + a.DID_NOT_VOTE));
      const n = pl.length || 1;
      const html = `<div class="row-between small"><b>Głosowanie plenarne PE (${fmt((d.timestamp || '').slice(0, 10))}) · polscy europosłowie (${pl.length})</b><a class="ext-link mono xs" href="https://howtheyvote.eu/votes/${d.id}" target="_blank" rel="noopener">HowTheyVote.eu ${ICO_EXT}</a></div>
        <div class="vbar"><span class="v-for" style="width:${(tot.FOR / n * 100).toFixed(1)}%"></span><span class="v-ag" style="width:${(tot.AGAINST / n * 100).toFixed(1)}%"></span><span class="v-ab" style="width:${(tot.ABSTENTION / n * 100).toFixed(1)}%"></span><span class="v-no" style="width:${(tot.DID_NOT_VOTE / n * 100).toFixed(1)}%"></span></div>
        <div class="small muted">Za: <b style="color:var(--green)">${tot.FOR}</b> · Przeciw: <b style="color:var(--red)">${tot.AGAINST}</b> · Wstrzymało się: <b>${tot.ABSTENTION}</b> · Brak głosu: ${tot.DID_NOT_VOTE}</div>
        <details class="cmt-details">
          <summary>Pokaż głosowania według polskich partii (${parties.length})</summary>
          <div class="tablewrap mt-1"><table class="ed"><thead><tr><th>Partia (PL)</th><th>Grupa PE</th><th>Za</th><th>Przeciw</th><th>Wstrz.</th><th>Brak</th></tr></thead><tbody>
            ${parties.map(p => `<tr><td><b>${esc(p.party)}</b></td><td class="mono xs muted">${esc(p.group)}</td><td class="mono" style="color:var(--green);font-weight:600">${p.FOR}</td><td class="mono" style="color:var(--red);font-weight:600">${p.AGAINST}</td><td class="mono">${p.ABSTENTION}</td><td class="mono muted">${p.DID_NOT_VOTE}</td></tr>`).join('')}
          </tbody></table></div>
        </details>`;
      voteCache.set(procId, html);
      box.innerHTML = html;
    } catch {
      box.innerHTML = `<p class="small muted" style="margin:0">Podgląd głosowań na żywo wymaga dostępu do internetu (<a class="ext-link" href="https://howtheyvote.eu/votes?q=${encodeURIComponent(q)}" target="_blank" rel="noopener">zobacz w HowTheyVote.eu ${ICO_EXT}</a>).</p>`;
    }
  }

  /* ---------- VIEW 4: RICH SEJM BILL DETAIL (#/sejm/:num) — MONITOR LEGISLACYJNY INSPIRED + LIVE API ---------- */
  function vSejm(numEnc) {
    const num = decodeURIComponent(numEnc || '');
    const x = sjByNum.get(num);
    if (!x) return `<div class="wrap-narrow"><div class="page-head"><a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a><h1>Nie znaleziono druku ${esc(num)}</h1></div></div>`;
    const uid = 'sejm:' + x.n;
    const ini = INI_PL[x.ini] || INI_PL.i;
    const isGov = x.ini === 'r';
    const sejmUrl = `https://www.sejm.gov.pl/Sejm10.nsf/PrzebiegProc.xsp?nr=${x.n}`;
    const eliUrl = x.eli ? `https://eli.gov.pl/eli/${x.eli}/ogl` : null;
    const linkedEu = (x.eu || []).map(id => euById.get(id)).filter(Boolean);
    const linkedWp = x.wp ? wpByNum.get(x.wp) : null;

    const icsEvents = [];
    if (x.eif && x.eif >= TODAY) icsEvents.push({ d: x.eif, t: `Wejście w życie ustawy (${x.du || 'Druk ' + x.n}): ${x.t.slice(0, 100)}`, u: eliUrl || sejmUrl });
    window.__docICS = icsEvents;

    setTimeout(async () => {
      try {
        const [procRes, printRes] = await Promise.all([
          fetch(`https://api.sejm.gov.pl/sejm/term10/processes/${x.n}`),
          fetch(`https://api.sejm.gov.pl/sejm/term10/prints/${x.n}`).catch(() => null),
        ]);
        if (!procRes.ok) throw new Error('HTTP ' + procRes.status);
        const d = await procRes.json();
        const pr = printRes && printRes.ok ? await printRes.json() : null;

        // Flatten stages + children preserving full order & extracting committee codes, reports & votes
        const rawStages = d.stages || [];
        const flat = [];
        const cmtCodes = new Set();
        const reports = [];
        for (const st of rawStages) {
          if (st.committeeCode) cmtCodes.add(st.committeeCode);
          if (st.reportFile) reports.push({ num: st.printNumber || '', file: st.reportFile, name: st.stageName || 'Sprawozdanie komisji', date: st.date || '' });
          if (st.date) flat.push({ date: st.date, stageName: st.stageName, decision: st.decision, committeeCode: st.committeeCode, voting: st.voting, reportFile: st.reportFile, printNumber: st.printNumber, comment: st.comment });
          for (const ch of st.children || []) {
            if (ch.committeeCode) cmtCodes.add(ch.committeeCode);
            if (ch.reportFile) reports.push({ num: ch.printNumber || '', file: ch.reportFile, name: ch.stageName || 'Sprawozdanie komisji', date: ch.date || st.date || '' });
            const dt = ch.date || st.date;
            if (dt) flat.push({ date: dt, stageName: ch.stageName || st.stageName, decision: ch.decision, committeeCode: ch.committeeCode, voting: ch.voting, reportFile: ch.reportFile, printNumber: ch.printNumber, comment: ch.comment });
          }
        }

        // Compute Adaptive Full A-to-Z Polish Stepper
        const findSt = rx => flat.find(s => rx.test(s.stageName || ''));
        const st1 = findSt(/I czytanie/i);
        const stCmt = findSt(/komisj/i);
        const st23 = findSt(/III czytanie|II czytanie/i);
        const stSen = findSt(/Senat/i);
        const stPrez = findSt(/Prezydent podpisał|Prezydent skierował|weto/i);
        const stProm = x.prom || (d.ELI ? d.closureDate : '');
        const hasDU = !!(d.displayAddress || x.du);
        const isClosed = !!(d.passed || d.closureDate);

        const steps = [];
        if (isGov) {
          steps.push({ idx: 1, n: 'Wykaz RM / RCL', s: 'done', d: linkedWp ? linkedWp.n : (d.rclNum || 'Rząd'), href: linkedWp ? '#/wp/' + encodeURIComponent(linkedWp.n) : '' });
          steps.push({ idx: 2, n: 'Wpływ do Sejmu', s: 'done', d: d.processStartDate || x.d });
        } else {
          steps.push({ idx: 1, n: ini.step1, s: 'done', d: d.processStartDate || x.d });
        }
        const base = steps.length;
        const stSenDone = !!(findSt(/stanowiska Senatu|przekazano Prezydentowi/i) || (d.passed && stSen));
        const stPrezDone = !!(stPrez || hasDU);
        steps.push({ idx: base + 1, n: 'I czytanie', s: stCmt || st23 || isClosed ? 'done' : (st1 ? 'cur' : 'pend'), d: st1?.date || '' });
        steps.push({ idx: base + 2, n: 'Komisje', s: st23 || isClosed ? 'done' : (stCmt ? 'cur' : 'pend'), d: stCmt?.date || '' });
        steps.push({ idx: base + 3, n: 'II i III czytanie', s: stSen || stPrezDone || d.passed ? 'done' : (st23 ? 'cur' : 'pend'), d: st23?.date || '' });
        steps.push({ idx: base + 4, n: 'Senat', s: stPrezDone || stSenDone ? 'done' : (stSen ? 'cur' : 'pend'), d: stSen?.date || '' });
        steps.push({ idx: base + 5, n: 'Prezydent', s: stPrezDone ? 'done' : ((stSenDone || (d.passed && !stSen)) && !hasDU ? 'cur' : 'pend'), d: stPrez?.date || '' });
        steps.push({ idx: base + 6, n: 'Dziennik Ustaw', s: hasDU ? 'done' : 'pend', d: d.displayAddress || x.du || (stProm ? fmt(stProm) : '') });

        const pipeEl = $('#sejm-pipe');
        if (pipeEl) pipeEl.innerHTML = renderStepTrack(steps);

        const lastFlat = flat.length ? flat[flat.length - 1] : null;
        const curName = hasDU ? `Ogłoszono · ${d.displayAddress || x.du}` : (lastFlat?.stageName || (x.p ? 'Uchwalono' : 'W Sejmie'));
        if ($('#sj-stage-v')) $('#sj-stage-v').textContent = curName;
        if ($('#sj-stage-s')) $('#sj-stage-s').textContent = lastFlat?.date ? `Ostatni ruch: ${fmt(lastFlat.date)}` : `Wpływ: ${fmt(x.d)}`;
        if ($('#sj-foot')) $('#sj-foot').innerHTML = `<span><b>Aktualny stan:</b> ${esc(curName)}${lastFlat?.decision ? ' · ' + esc(lastFlat.decision) : ''}.</span>`;

        // Update participation card if RCL link exists
        if (d.rclLink && $('#sj-part-s')) {
          $('#sj-part-s').innerHTML = `<a href="${esc(d.rclLink)}" target="_blank" rel="noopener">Konsultacje i przebieg w RCL (${esc(d.rclNum || 'RCL')}) ${ICO_EXT}</a>`;
        }
        if (d.rclNum && $('#sj-rcl-row')) {
          $('#sj-rcl-row').classList.remove('hide');
          $('#sj-rcl-v').textContent = d.rclNum;
        }

        // Description
        if ($('#sj-desc')) {
          $('#sj-desc').innerHTML = d.description
            ? `<p class="small" style="margin:0;color:var(--ink-2)">${esc(d.description)}</p>`
            : `<p class="small muted" style="margin:0">Oficjalny projekt (${esc(x.typ || 'projekt ustawy')}) złożony w Sejmie X kadencji ${fmt(d.processStartDate || x.d)}. Pełne uzasadnienie dostępne jest w plikach druku nr ${esc(x.n)} poniżej.</p>`;
        }

        // Timeline with inline Sejm vote breakdowns & committee report links (progressive disclosure: 6 latest + expand)
        if ($('#sj-tl')) {
          const rev = [...flat].reverse();
          $('#sj-tl-cnt').textContent = `${rev.length} zdarzeń`;
          $('#sj-tl').innerHTML = rev.length ? `<ul class="rtl">${rev.map((s, idx) => {
            let voteHtml = '';
            if (s.voting) {
              const v = s.voting;
              const tot = (v.yes || 0) + (v.no || 0) + (v.abstain || 0) + (v.notParticipating || 0) || 1;
              const vPdf = (v.links || []).find(l => l.href && l.href.endsWith('.pdf'))?.href || '';
              voteHtml = `<div class="rtl-vote">
                <div class="row-between">
                  <span><b>Głosowanie nr ${v.votingNumber || ''}</b> (pos. ${v.sitting || ''})</span>
                  ${vPdf ? `<a class="ext-link mono xs" href="${esc(vPdf)}" target="_blank" rel="noopener">Wyniki PDF ${ICO_EXT}</a>` : ''}
                </div>
                <div class="vbar"><span class="v-for" style="width:${((v.yes || 0) / tot * 100).toFixed(1)}%"></span><span class="v-ag" style="width:${((v.no || 0) / tot * 100).toFixed(1)}%"></span><span class="v-ab" style="width:${((v.abstain || 0) / tot * 100).toFixed(1)}%"></span><span class="v-no" style="width:${((v.notParticipating || 0) / tot * 100).toFixed(1)}%"></span></div>
                <div class="mono xs muted">Za: <b style="color:var(--green)">${v.yes ?? 0}</b> · Przeciw: <b style="color:var(--red)">${v.no ?? 0}</b> · Wstrz.: <b>${v.abstain ?? 0}</b> · Nie głos.: ${v.notParticipating ?? 0}</div>
              </div>`;
            }
            const repHtml = s.reportFile ? `<div class="mt-1"><a class="ext-link xs" href="${esc(s.reportFile)}" target="_blank" rel="noopener">Pobierz sprawozdanie ${s.printNumber ? '(druk nr ' + esc(s.printNumber) + ')' : '(PDF)'} ${ICO_EXT}</a></div>` : '';
            return `<li class="${idx === 0 ? 'first' : ''} ${idx >= 6 ? 'hide sj-tl-more' : ''}">
              <div class="rtl-top"><span>${fmt(s.date)}</span>${s.committeeCode ? `<span>·</span><span>Komisja ${esc(s.committeeCode)}</span>` : ''}</div>
              <div class="rtl-title">${esc(s.stageName)}</div>
              ${s.decision || s.comment ? `<div class="rtl-sub">${esc([s.decision, s.comment].filter(Boolean).join(' · '))}</div>` : ''}
              ${repHtml}${voteHtml}
            </li>`;
          }).join('')}</ul>${rev.length > 6 ? `<button type="button" class="btn sm mt-1" onclick="this.remove();document.querySelectorAll('.sj-tl-more').forEach(el=>el.classList.remove('hide'))">Pokaż całą historię (${rev.length} zdarzeń)</button>` : ''}` : '<p class="small muted">Brak zarejestrowanych szczegółowych etapów w API Sejmu.</p>';
        }

        // Documents (Print PDF/DOCX + Committee reports + RCL + Sejm + ELI)
        if ($('#sj-docs')) {
          const docItems = [];
          for (const att of (pr?.attachments || [])) {
            const url = `https://api.sejm.gov.pl/sejm/term10/prints/${x.n}/${encodeURIComponent(att)}`;
            const ext = att.split('.').pop().toUpperCase();
            docItems.push(`<a class="doc-item" href="${esc(url)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">${esc(att)}</div><div class="doc-item-m">Załącznik druku sejmowego nr ${esc(x.n)} · oficjalny plik Sejmu RP</div></div>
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
          if (d.rclLink) {
            docItems.push(`<a class="doc-item" href="${esc(d.rclLink)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Dokumentacja rządowa i konsultacje w RCL (${esc(d.rclNum || 'RCL')})</div><div class="doc-item-m">Rządowy Proces Legislacyjny · OSR i uwagi z konsultacji</div></div>
              <span class="doc-ext-tag">RCL ${ICO_EXT}</span>
            </a>`);
          }
          if (eliUrl) {
            docItems.push(`<a class="doc-item" href="${esc(eliUrl)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Ogłoszony tekst ustawy w Dzienniku Ustaw (${esc(d.displayAddress || x.du)})</div><div class="doc-item-m">System ELI · ${esc(x.eli)}</div></div>
              <span class="doc-ext-tag">Dz.U. ${ICO_EXT}</span>
            </a>`);
          }
          docItems.push(`<a class="doc-item" href="${esc(sejmUrl)}" target="_blank" rel="noopener">
            <div><div class="doc-item-t">Karta procesu legislacyjnego na sejm.gov.pl</div><div class="doc-item-m">Sejm X kadencji · Druk nr ${esc(x.n)}</div></div>
            <span class="doc-ext-tag">Sejm.gov.pl ${ICO_EXT}</span>
          </a>`);
          $('#sj-docs').innerHTML = `<div class="doc-list">${docItems.join('')}</div>`;
        }

        // Live fetch Committees (Chair, Deputies, Phone!)
        const cmtWrap = $('#sj-cmts');
        if (cmtWrap) {
          const codes = [...cmtCodes].slice(0, 4);
          if (!codes.length) {
            cmtWrap.innerHTML = `<p class="small muted" style="margin:0">Projekt nie został jeszcze skierowany do stałej lub nadzwyczajnej komisji Sejmu (lub rozpatrywany jest wyłącznie plenarnie).</p>`;
          } else {
            const cmts = await Promise.all(codes.map(c => fetch(`https://api.sejm.gov.pl/sejm/term10/committees/${c}`).then(r => r.ok ? r.json() : null).catch(() => null)));
            const okCmts = cmts.filter(Boolean);
            if (okCmts.length && $('#sj-who-v')) {
              $('#sj-who-v').textContent = okCmts[0].name;
            }
            cmtWrap.innerHTML = okCmts.map(c => {
              const members = c.members || [];
              const chair = members.find(m => (m.function || '').toLowerCase() === 'przewodniczący');
              const deputies = members.filter(m => (m.function || '').toLowerCase().includes('zastępca'));
              const phone = (c.phone || '').split(',')[0].trim();
              return `<div class="cmt-card">
                <div class="row-between">
                  <div class="cmt-name">${esc(c.name)}</div>
                  <span class="mono xs muted">${esc(c.code)}</span>
                </div>
                <div class="cmt-meta">
                  ${chair ? `<span><b>Przewodniczący:</b> ${esc(chair.lastFirstName || (chair.firstName + ' ' + chair.lastName))} <span class="muted">(${esc(chair.club || '')})</span></span>` : ''}
                  ${phone ? `<span><b>Sekretariat:</b> <a class="ext-link mono" href="tel:${esc(phone.replace(/[^\d+]/g, ''))}">${esc(phone)}</a></span>` : ''}
                  <span class="muted">Członków: ${members.length}</span>
                </div>
                ${deputies.length ? `<details class="cmt-details">
                  <summary>Pokaż prezydium i zastępców przewodniczącego (${deputies.length})</summary>
                  <ul class="cmt-members">${deputies.map(m => `<li>${esc(m.lastFirstName || (m.firstName + ' ' + m.lastName))} <span class="muted">(${esc(m.club || '')}) · ${esc(m.function || '')}</span></li>`).join('')}</ul>
                </details>` : ''}
              </div>`;
            }).join('') || `<p class="small muted">Skierowano do komisji: ${codes.join(', ')}.</p>`;
          }
        }
      } catch {
        if ($('#sj-tl')) $('#sj-tl').innerHTML = `<p class="small muted">Pełny przebieg, głosowania i składy komisji pobierane są na żywo z API Sejmu (<a class="ext-link" href="${esc(sejmUrl)}" target="_blank" rel="noopener">otwórz druk ${esc(x.n)} na sejm.gov.pl ${ICO_EXT}</a>).</p>`;
      }
    }, 0);

    // Initial pre-hydration stepper
    const initSteps = isGov ? [
      { idx: 1, n: 'Wykaz RM / RCL', s: 'done', d: linkedWp?.n || 'Rząd' },
      { idx: 2, n: 'Wpływ do Sejmu', s: 'done', d: x.d },
      { idx: 3, n: 'I czytanie', s: x.p ? 'done' : 'cur', d: '' },
      { idx: 4, n: 'Komisje', s: x.p ? 'done' : 'pend', d: '' },
      { idx: 5, n: 'II i III czytanie', s: x.p ? 'done' : 'pend', d: x.cd || '' },
      { idx: 6, n: 'Senat', s: x.du ? 'done' : 'pend', d: '' },
      { idx: 7, n: 'Prezydent', s: x.du ? 'done' : 'pend', d: '' },
      { idx: 8, n: 'Dziennik Ustaw', s: x.du ? 'done' : 'pend', d: x.du || '' },
    ] : [
      { idx: 1, n: ini.step1, s: 'done', d: x.d },
      { idx: 2, n: 'I czytanie', s: x.p ? 'done' : 'cur', d: '' },
      { idx: 3, n: 'Komisje', s: x.p ? 'done' : 'pend', d: '' },
      { idx: 4, n: 'II i III czytanie', s: x.p ? 'done' : 'pend', d: x.cd || '' },
      { idx: 5, n: 'Senat', s: x.du ? 'done' : 'pend', d: '' },
      { idx: 6, n: 'Prezydent', s: x.du ? 'done' : 'pend', d: '' },
      { idx: 7, n: 'Dziennik Ustaw', s: x.du ? 'done' : 'pend', d: x.du || '' },
    ];

    return `<div class="view"><div class="wrap">
      <div class="doc-head">
        <a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a>
        <div class="doc-top-bar">
          <div class="doc-ids">SEJM RP · X KADENCJA · DRUK NR ${esc(x.n)}${x.ue ? ' · WDRAŻA PRAWO UE' : ''}${x.du ? ' · ' + esc(x.du) : ''}</div>
          <div class="filter-group">
            ${icsEvents.length ? `<button type="button" class="btn sm" onclick="window.__dlDocICS()">${ICO_CAL} Dodaj datę wejścia (.ics)</button>` : ''}
            <button type="button" class="btn sm ${isWatched(uid) ? 'dark' : ''}" data-w="${esc(uid)}" onclick="window.__toggleWatch('${esc(uid)}')">${isWatched(uid) ? 'Obserwowane ✓' : '+ Obserwuj'}</button>
          </div>
        </div>
        <h1 class="doc-title">${esc(x.t)}</h1>

        <!-- 4 EXECUTIVE SUMMARY CARDS (Directly inspired by Monitor Legislacyjny) -->
        <div class="sum-cards">
          <div class="scard accent">
            <div class="scard-k">Udział w pracach</div>
            <div class="scard-v">${x.du ? 'Proces zakończony (Dz.U.)' : 'Posiedzenia komisji są jawne'}</div>
            <div class="scard-s" id="sj-part-s">${x.du ? `<a href="${esc(eliUrl)}" target="_blank" rel="noopener">Zobacz ogłoszony tekst ${esc(x.du)} ${ICO_EXT}</a>` : `<a href="javascript:void(0)" onclick="document.getElementById('sj-kontakt')?.scrollIntoView({behavior:'smooth'})">Skład i telefon komisji ↓</a>`}</div>
          </div>

          <div class="scard">
            <div class="scard-k">Charakter i wnioskodawca</div>
            <div class="scard-v">${x.ue ? 'Ustawa wdrażająca UE' : esc(ini.label)}</div>
            <div class="scard-s">${esc(ini.who)}${x.ue ? ' · powiązana z prawem UE' : ''}</div>
          </div>

          <div class="scard">
            <div class="scard-k">Etap bieżący</div>
            <div class="scard-v" id="sj-stage-v">${x.du ? esc(x.du) : (x.p ? 'Uchwalony w Sejmie' : 'Prace w Sejmie')}</div>
            <div class="scard-s" id="sj-stage-s">Wpływ: ${fmt(x.d)}</div>
          </div>

          <div class="scard">
            <div class="scard-k">Kto prowadzi</div>
            <div class="scard-v" id="sj-who-v">Sejm RP · X kadencja</div>
            <div class="scard-s"><a href="javascript:void(0)" onclick="document.getElementById('sj-kontakt')?.scrollIntoView({behavior:'smooth'})">Kontakt i komisje ↓</a></div>
          </div>
        </div>

        <!-- FULL ADAPTIVE A-TO-Z POLISH STEPPER -->
        <div class="atoz-card">
          <div class="track-head">
            <span class="track-title">Ścieżka legislacyjna w Polsce (${initSteps.length} etapów · ${esc(ini.label)})</span>
            <span class="track-note">${linkedEu.length ? `Wdrażany akt UE: ${linkedEu.map(e => e.id).join(', ')}` : 'Dane na żywo z API Sejmu RP'}</span>
          </div>
          <div id="sejm-pipe">${renderStepTrack(initSteps)}</div>
          <div class="atoz-foot" id="sj-foot"><span>Ładowanie szczegółowych dat etapów z API Sejmu…</span></div>
        </div>
      </div>

      <!-- 2-COLUMN RICH DETAIL BODY -->
      <div class="detail-grid">
        <div>
          <section class="dsec">
            <div class="dsec-head"><h2>Opis projektu</h2><span class="xs muted">API Sejmu RP</span></div>
            <div id="sj-desc"><p class="small muted" style="margin:0">Pobieranie oficjalnego opisu druku nr ${esc(x.n)}…</p></div>
          </section>

          <section class="dsec" id="sj-kontakt">
            <div class="dsec-head"><h2>Kto się tym zajmuje w Sejmie</h2><span class="xs muted">Składy i telefony komisji</span></div>
            <div id="sj-cmts"><p class="small muted" style="margin:0">Pobieranie danych komisji wiodących z API Sejmu…</p></div>
          </section>

          <section class="dsec">
            <div class="dsec-head"><h2>Przebieg prac i głosowania</h2><span class="mono xs muted" id="sj-tl-cnt"></span></div>
            <div id="sj-tl"><p class="small muted" style="margin:0">Pobieranie szczegółowego przebiegu i wyników głosowań z API Sejmu…</p></div>
          </section>

          <section class="dsec">
            <div class="dsec-head"><h2>Dokumenty do pobrania</h2><span class="xs muted">PDF · DOCX · Dz.U.</span></div>
            <div id="sj-docs"><p class="small muted" style="margin:0">Pobieranie listy załączników druku nr ${esc(x.n)}…</p></div>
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
              <div class="kv-row hide" id="sj-rcl-row"><span class="k">Numer RCL</span><span class="v" id="sj-rcl-v"></span></div>
              ${linkedWp ? `<div class="kv-row"><span class="k">Wykaz prac RM</span><span class="v">${esc(linkedWp.n)}</span></div>` : ''}
              ${x.du ? `<div class="kv-row"><span class="k">Dziennik Ustaw</span><span class="v">${esc(x.du)}</span></div>` : ''}
              ${x.eli ? `<div class="kv-row"><span class="k">Identyfikator ELI</span><span class="v">${esc(x.eli)}</span></div>` : ''}
            </div>
          </div>
        </aside>
      </div>
    </div></div>`;
  }

  /* ---------- VIEW 5: RICH WPLiP GOVERNMENT DRAFT DETAIL (#/wp/:num) ---------- */
  function vWplip(numEnc) {
    const num = decodeURIComponent(numEnc || '');
    const x = wpByNum.get(num);
    if (!x) return `<div class="wrap-narrow"><div class="page-head"><a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a><h1>Nie znaleziono projektu ${esc(num)}</h1></div></div>`;
    const uid = 'wp:' + x.n;
    const isDone = x.st === 'Zrealizowany';
    const isWithdrawn = x.st === 'Wycofany';
    const linkedEu = (x.eu || []).map(id => euById.get(id)).filter(Boolean);
    const linkedSj = x.sj ? sjByNum.get(x.sj) : null;

    const steps = [
      { idx: 1, n: 'Wykaz prac RM', s: 'done', d: x.d },
      { idx: 2, n: 'Konsultacje i RCL', s: isDone || linkedSj ? 'done' : (isWithdrawn ? 'na' : 'cur'), d: x.n },
      { idx: 3, n: 'Przyjęcie przez RM', s: isDone || linkedSj ? 'done' : 'pend', d: x.pl ? trunc(x.pl, 14) : '' },
      { idx: 4, n: 'Sejm · I czytanie', s: linkedSj ? (linkedSj.p ? 'done' : 'cur') : 'pend', d: linkedSj ? 'Druk ' + linkedSj.n : '', href: linkedSj ? '#/sejm/' + encodeURIComponent(linkedSj.n) : '' },
      { idx: 5, n: 'Komisje i uchwalenie', s: linkedSj?.p ? 'done' : 'pend', d: linkedSj?.cd ? fmt(linkedSj.cd) : '' },
      { idx: 6, n: 'Senat i Prezydent', s: linkedSj?.du ? 'done' : 'pend', d: '' },
      { idx: 7, n: 'Dziennik Ustaw', s: linkedSj?.du ? 'done' : 'pend', d: linkedSj?.du || '' },
    ];

    return `<div class="view"><div class="wrap">
      <div class="doc-head">
        <a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a>
        <div class="doc-top-bar">
          <div class="doc-ids">RZĄD · WYKAZ PRAC RM · ${esc(x.n)} · ${esc(x.org)}</div>
          <button type="button" class="btn sm ${isWatched(uid) ? 'dark' : ''}" data-w="${esc(uid)}" onclick="window.__toggleWatch('${esc(uid)}')">${isWatched(uid) ? 'Obserwowane ✓' : '+ Obserwuj'}</button>
        </div>
        <h1 class="doc-title">${esc(x.t)}</h1>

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
            <span class="track-title">Ścieżka projektu rządowego od Wykazu RM do Dziennika Ustaw</span>
            <span class="track-note">${linkedSj ? `Skierowany do Sejmu jako druk nr ${linkedSj.n}` : 'Etap rządowy (KPRM / RCL)'}</span>
          </div>
          ${renderStepTrack(steps)}
          <div class="atoz-foot"><span><b>Status w KPRM:</b> ${esc(x.st || 'w toku prac rządowych')} · <b>Planowane przyjęcie przez RM:</b> ${esc(x.pl || 'nie podano')}.</span></div>
        </div>
      </div>

      <div class="detail-grid">
        <div>
          ${x.g ? `<section class="dsec"><div class="dsec-head"><h2>Cel projektu i potrzeba zmian</h2><span class="xs muted">KPRM</span></div><p class="small" style="margin:0;color:var(--ink-2)">${esc(x.g)}</p></section>` : ''}
          ${x.es ? `<section class="dsec"><div class="dsec-head"><h2>Istota planowanych rozwiązań</h2></div><p class="small" style="margin:0;color:var(--ink-2)">${esc(x.es)}</p></section>` : ''}
          <section class="dsec">
            <div class="dsec-head"><h2>Dokumenty i rejestry</h2></div>
            <div class="doc-list">
              ${x.u ? `<a class="doc-item" href="${esc(x.u)}" target="_blank" rel="noopener"><div><div class="doc-item-t">Karta projektu ${esc(x.n)} w Wykazie prac RM (gov.pl)</div><div class="doc-item-m">Kancelaria Prezesa Rady Ministrów</div></div><span class="doc-ext-tag">gov.pl ${ICO_EXT}</span></a>` : ''}
              <a class="doc-item" href="https://legislacja.rcl.gov.pl/lista?search=${encodeURIComponent(x.n)}" target="_blank" rel="noopener"><div><div class="doc-item-t">Projekt w Rządowym Procesie Legislacyjnym (RCL)</div><div class="doc-item-m">Projekty ustaw, OSR i tabele uwag z konsultacji</div></div><span class="doc-ext-tag">RCL ${ICO_EXT}</span></a>
            </div>
          </section>
        </div>

        <aside>
          ${(linkedEu.length || linkedSj) ? `<div class="side-card">
            <h3>Powiązane sprawy (UE ↔ Sejm)</h3>
            <div class="doc-list">
              ${linkedSj ? `<a class="doc-item" style="padding:10px 12px" href="#/sejm/${encodeURIComponent(linkedSj.n)}"><div><div class="doc-item-t xs"><b>Sejm · Druk ${esc(linkedSj.n)}</b></div><div class="doc-item-m">${esc(linkedSj.du || (linkedSj.p ? 'Uchwalony' : 'W Sejmie'))}</div></div><span class="muted">→</span></a>` : ''}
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

  /* ---------- SECONDARY VIEWS: OVERDUE/TSUE, CONSULTATIONS+VOICES+COMITOLOGY, CALENDAR, SOURCES ---------- */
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
        ${D.infringements.map(i => `<tr><td class="mono small" style="white-space:nowrap"><a class="ext-link" href="${esc(i.url)}" target="_blank" rel="noopener"><b>${esc(i.caseNo)}</b> ${ICO_EXT}</a><div class="xs muted">${fmt(i.date)}</div></td><td class="small">${i.actTitles.map(a => a.proc ? `<a href="#/eu/${encodeURIComponent(a.proc)}"><b>${esc(a.celex)}</b> – ${esc(trunc(a.title, 110))}</a>` : `<a class="ext-link" href="https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:${a.celex}" target="_blank" rel="noopener"><b>${esc(a.celex)}</b> – ${esc(trunc(a.title, 110))} ${ICO_EXT}</a>`).join('<br>')}</td><td class="small muted">${esc(trunc(i.title, 130))}</td></tr>`).join('')}
      </tbody></table></div>
    </div></div>`;
  }

  function vConsult() {
    const voices = D.plVoices || [];
    setTimeout(() => {
      const setTab = t => {
        ['open', 'pl', 'comit'].forEach(k => $('#co-' + k)?.classList.toggle('hide', k !== t));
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
      $('#cm-q')?.addEventListener('input', e => {
        const q = norm(e.target.value);
        $$('#co-cb tr').forEach(r => r.classList.toggle('hide', !!q && !norm(r.textContent).includes(q)));
      });
    }, 0);

    return `<div class="view"><div class="wrap">
      <div class="page-head"><h1>Otwarte konsultacje KE, polskie głosy i komitologia</h1><p class="subtitle small">Aktywne okna Have Your Say otwarte dziś na opinie firm, ostatnie zgłoszenia z Polski oraz projekty aktów wykonawczych z Rejestru komitologii.</p></div>
      <div class="dtabs" id="co-tabs">
        <button type="button" class="dtab on" data-t="open">Otwarte konsultacje KE (${D.openConsultations.length})</button>
        <button type="button" class="dtab" data-t="pl">Kto z Polski zabiera głos (${voices.length})</button>
        <button type="button" class="dtab" data-t="comit">Rejestr komitologii 2025–2026 (${D.comitology.length})</button>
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
      <div id="co-pl" class="hide">
        ${voices.length ? `<div class="tablewrap"><table class="ed"><thead><tr><th>Data</th><th>Podmiot z Polski</th><th>Inicjatywa KE i streszczenie uwagi</th></tr></thead><tbody>
          ${voices.map(v => `<tr><td class="mono small" style="white-space:nowrap">${fmt(v.d)}</td><td class="small"><b>${esc(v.who)}</b><div class="xs muted">${esc(USER_TYPE_L[v.ut] || v.ut || 'Polska')}</div></td><td class="small"><a class="ext-link" href="${esc(v.u)}" target="_blank" rel="noopener"><b>${esc(v.initTitle)}</b> ${ICO_EXT}</a>${v.excerpt ? `<div class="xs muted mt-1">${esc(v.excerpt)}</div>` : ''}</td></tr>`).join('')}
        </tbody></table></div>` : '<p class="small muted">W bieżącej turze otwartych konsultacji nie opublikowano jeszcze nowych zgłoszeń z Polski.</p>'}
      </div>
      <div id="co-comit" class="hide">
        <div class="fbar"><input type="text" id="cm-q" placeholder="Filtruj: temat, kod komitetu, akt podstawowy…" style="flex:1;min-width:240px"></div>
        <div class="tablewrap"><table class="ed"><thead><tr><th>Data</th><th>Komitet</th><th>Wynik</th><th>Projekt aktu wykonawczego</th></tr></thead><tbody id="co-cb">
          ${D.comitology.map(c => `<tr><td class="mono small" style="white-space:nowrap">${fmt(c.d)}</td><td class="mono small">${esc(c.cm)}</td><td class="small">${esc(c.op || '—')}</td><td class="small"><a class="ext-link" href="${esc(c.u)}" target="_blank" rel="noopener"><b>${esc(trunc(c.t, 140))}</b> ${ICO_EXT}</a><div class="xs muted">${esc(c.ba)}</div></td></tr>`).join('')}
        </tbody></table></div>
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
        <div class="box subtle"><div class="xs muted">Procedury UE (2021–2026)</div><div style="font-size:22px;font-weight:600;margin-top:4px">${s.euTotal.toLocaleString('pl-PL')}</div><div class="xs muted">dopasowane do Have Your Say: ${s.euWithHys || 0}</div></div>
        <div class="box subtle"><div class="xs muted">Wykaz prac RM (KPRM)</div><div style="font-size:22px;font-weight:600;margin-top:4px">${s.wplipTotal.toLocaleString('pl-PL')}</div><div class="xs muted">otwartych projektów: ${s.wplipOpen}</div></div>
        <div class="box subtle"><div class="xs muted">Sejm RP (X kadencja)</div><div style="font-size:22px;font-weight:600;margin-top:4px">${s.sejmTotal.toLocaleString('pl-PL')}</div><div class="xs muted">mediana UE: ${s.sejmUeDur?.median} d · krajowe: ${s.sejmPlDur?.median} d</div></div>
      </div>
      <div class="tablewrap mb-3"><table class="ed"><thead><tr><th>Źródło</th><th>Zakres</th><th>Licencja</th></tr></thead><tbody>
        <tr><td><b>Urząd Publikacji UE (CELLAR SPARQL)</b></td><td class="small">Wszystkie procedury UE 2021–2026, pełne zdarzenia Rady (GR, COREPER, mandaty), PE, Dz.Urz. UE, terminy transpozycji, zgłoszenia PL (NIM), skargi KE w TSUE</td><td class="small">CC0 / CC BY 4.0</td></tr>
        <tr><td><b>Komisja Europejska – Have Your Say</b></td><td class="small">Deterministyczne mapowanie COM(YYYY)NNN → inicjatywa (ID, DG, polskie streszczenie, liczba opinii), otwarte konsultacje i głosy z Polski</td><td class="small">Decyzja 2011/833/UE</td></tr>
        <tr><td><b>Rejestr komitologii (KE)</b></td><td class="small">Projekty aktów wykonawczych i zbiorcze wyniki głosowań komitetów (CSV)</td><td class="small">Decyzja 2011/833/UE</td></tr>
        <tr><td><b>HowTheyVote.eu (dane PE)</b></td><td class="small">Głosowania imienne polskich europosłów z podziałem na partie (ładowane na żywo)</td><td class="small">Otwarta licencja</td></tr>
        <tr><td><b>KPRM – Wykaz prac legislacyjnych RM</b></td><td class="small">Wszystkie ${s.wplipTotal} wpisów UC/UD/UDER/RD z oficjalnego pliku CSV</td><td class="small">Informacja publiczna</td></tr>
        <tr><td><b>Sejm RP – API Sejmu i ELI</b></td><td class="small">Wszystkie ${s.sejmTotal} procesów X kadencji; na żywo pobierane są etapy, głosowania imienne, składy i telefony komisji, załączniki PDF/DOCX oraz powiązania ELI z aktami UE</td><td class="small">Art. 4 pr. aut.</td></tr>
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
      <div class="row-between"><a href="${it.href}" onclick="window.__closeDrawer()" class="small" style="font-weight:550">${esc(trunc(it.title, 90))}</a><button type="button" class="btn sm" onclick="window.__toggleWatch('${esc(it.uid)}')">Usuń</button></div>
      <div class="mono xs muted mt-1">${esc(it.code)} · ${esc(it.stTxt)}</div>
    </div>`).join('') : '<p class="small muted">Kliknij „+ Obserwuj” na dowolnym projekcie, aby dodać go tutaj.</p>'}
    <hr style="border:0;border-top:1px solid var(--line);margin:18px 0">
    <div style="font-weight:600;font-size:14px;margin-bottom:6px">Alerty e-mail (plan Pro · 499 zł netto/mies.)</div>
    <p class="xs muted" style="margin-top:0">Powiadomienia o zmianach w obserwowanych projektach, otwartych konsultacjach KE i zbliżających się terminach.</p>
    <form onsubmit="event.preventDefault();document.getElementById('am').classList.remove('hide')">
      <input type="email" required placeholder="twoj@firma.pl" style="width:100%;height:36px;padding:0 12px;border-radius:10px;border:1px solid var(--line-strong);margin-bottom:8px">
      <button type="submit" class="btn dark sm" style="width:100%">Zapisz na powiadomienia</button>
    </form>
    <p id="am" class="xs mt-1 hide" style="color:var(--green);font-weight:500">Zapisano lokalnie (prototyp – wysyłka e-mail po podpięciu Resend/Brevo).</p>`;
  }

  window.__toggleWatch = toggleWatch;
  window.__openDrawer = () => { renderDrawer(); $('#overlay').classList.add('open'); $('#drawer').classList.add('open'); };
  window.__closeDrawer = () => { $('#overlay').classList.remove('open'); $('#drawer').classList.remove('open'); };
  window.__dlDocICS = () => downloadICS(window.__docICS || [], 'terminy-aktu.ics');
  window.__dlOpenICS = () => downloadICS(D.openConsultations.map(o => ({ d: o.end, t: 'Koniec konsultacji KE: ' + o.t, u: o.u })), 'konsultacje-ke.ics');
  window.__dlCalOne = i => { const e = (window.__calList || D.calendar)[i]; if (e) downloadICS([e], `termin-${e.d}.ics`); };
  window.__dlCalAll = () => downloadICS(window.__calList || D.calendar, 'kalendarz-ue-pl.ics');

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
