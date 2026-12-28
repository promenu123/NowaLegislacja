/* Signa (v9)
 * Radar Regulacji Unii Europejskiej i Polski
 * Bilingual PL+EN search, interactive link-embedded A-to-Z stepper, smart Polish Senate ping-pong states,
 * adopted EU delegated/implementing acts, 27-state EU voting visualizations, and 0ms Sejm hydration.
 */
window.__BOOT_APP__ = function () {
  'use strict';
  if (window.__APP_BOOTED__) return;
  window.__APP_BOOTED__ = true;

  const D = window.__LAW_DATA__;
  const CFG = window.__SITE_CONFIG__ || { brand: 'Signa', tagline: 'Radar Regulacji Unii Europejskiej i Polski' };
  const TODAY = (() => {
    try {
      if (D.generated) {
        const dt = new Date(D.generated);
        if (!Number.isNaN(dt.getTime())) return dt.toLocaleDateString('sv-SE', { timeZone: 'Europe/Warsaw' });
      }
    } catch {}
    return D.today || new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Warsaw' });
  })();
  const $ = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => [...ctx.querySelectorAll(s)];
  let routeSeq = 0;

  const SIGNA_LOGO_SVG = `<svg width="34" height="34" viewBox="0 0 42 42" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <polygon points="19.50,5.25 20.26,7.15 22.31,7.29 20.74,8.60 21.23,10.59 19.50,9.50 17.77,10.59 18.26,8.60 16.69,7.29 18.74,7.15" fill="#1E3A8A"/>
    <polygon points="31.45,12.15 32.22,14.05 34.26,14.19 32.69,15.50 33.19,17.49 31.45,16.40 29.72,17.49 30.21,15.50 28.65,14.19 30.69,14.05" fill="#1E3A8A"/>
    <polygon points="33.30,19.05 34.06,20.95 36.11,21.09 34.54,22.40 35.03,24.39 33.30,23.30 31.57,24.39 32.06,22.40 30.49,21.09 32.54,20.95" fill="#1E3A8A"/>
    <polygon points="31.45,25.95 32.22,27.85 34.26,27.99 32.69,29.30 33.19,31.29 31.45,30.20 29.72,31.29 30.21,29.30 28.65,27.99 30.69,27.85" fill="#1E3A8A"/>
    <polygon points="26.40,31.00 27.16,32.90 29.21,33.04 27.64,34.35 28.13,36.34 26.40,35.25 24.67,36.34 25.16,34.35 23.59,33.04 25.64,32.90" fill="#1E3A8A"/>
    <polygon points="19.50,32.85 20.26,34.75 22.31,34.89 20.74,36.20 21.23,38.19 19.50,37.10 17.77,38.19 18.26,36.20 16.69,34.89 18.74,34.75" fill="#1E3A8A"/>
    <polygon points="12.60,31.00 13.36,32.90 15.41,33.04 13.84,34.35 14.33,36.34 12.60,35.25 10.87,36.34 11.36,34.35 9.79,33.04 11.84,32.90" fill="#1E3A8A"/>
    <polygon points="7.55,25.95 8.31,27.85 10.35,27.99 8.79,29.30 9.28,31.29 7.55,30.20 5.81,31.29 6.31,29.30 4.74,27.99 6.78,27.85" fill="#1E3A8A"/>
    <polygon points="5.70,19.05 6.46,20.95 8.51,21.09 6.94,22.40 7.43,24.39 5.70,23.30 3.97,24.39 4.46,22.40 2.89,21.09 4.94,20.95" fill="#1E3A8A"/>
    <polygon points="7.55,12.15 8.31,14.05 10.35,14.19 8.79,15.50 9.28,17.49 7.55,16.40 5.81,17.49 6.31,15.50 4.74,14.19 6.78,14.05" fill="#1E3A8A"/>
    <polygon points="12.60,7.10 13.36,9.00 15.41,9.14 13.84,10.45 14.33,12.44 12.60,11.35 10.87,12.44 11.36,10.45 9.79,9.14 11.84,9.00" fill="#1E3A8A"/>
    <circle cx="26.40" cy="10.05" r="2.8" fill="#0284C7"/>
    <path d="M 24.82 5.20 A 5.10 5.10 0 0 1 31.39 8.99" stroke="#0284C7" stroke-width="2" stroke-linecap="round"/>
    <path d="M 24.14 2.17 A 8.20 8.20 0 0 1 34.36 8.07" stroke="#0284C7" stroke-width="1.8" stroke-linecap="round" stroke-opacity="0.52"/>
  </svg>`;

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
  function isIndividualNoise(text, code) {
    const s = String(text || '');
    const c = String(code || '');
    if (/(?:1907\/2006|\breach\b|\bC34200\b)/i.test(s + ' ' + c)) {
      if (/(?:partially\s+)?granting\s+an?\s+authorisation|refusing\s+an?\s+authorisation|authorising\s+a\s+provisional\s+measure|compliance\s+check\s+of\s+a\s+registration|amending\s+Implementing\s+Decisions?\s+C\(\d{4}\)|zezwoleni[ae]\s+na\s+stosowanie.*(?:1907\/2006|spółce|przedsiębiorstwu)/i.test(s)) {
        return true;
      }
    }
    if (/^(?:2026\/0223\/NLE|2026\/0179\/NLE)$/i.test(c)) return true;
    if (/\/NLE$/i.test(c) && /(?:Wspólnego Komitetu EOG|EEA Joint Committee|Porozumienia EOG|EEA Agreement)/i.test(s)) return true;
    return false;
  }
  const PL_SECTOR_EXCL = /\b(?:UD416|UD147|UD276|UD213|UC13|UD85|UC22|UPRO5|RD171|RD35|UD22|UD83|UD210|UD39|UD249|Druk\s+3078)\b|wyrob[óo]w tytoniow|papieros|alkohol|trzeźwoś|narkomani|przychod.*nfz|kodeks.*pracy|instytut.*ideas|system.*informacji w ochronie zdrowia|e-zdrowi|przydomow.*ukry|usuwani.*skutk.*powodzi|pomocy obywatelom Ukrainy|świadczeni.*osobist.*obron/i;
  function fmtFreshness() {
    if (!D.generated) return fmt(TODAY);
    try {
      const dt = new Date(D.generated);
      if (Number.isNaN(dt.getTime())) return fmt(TODAY);
      const d = new Intl.DateTimeFormat('pl-PL', { timeZone: 'Europe/Warsaw', day: '2-digit', month: '2-digit', year: 'numeric' }).format(dt);
      const t = new Intl.DateTimeFormat('pl-PL', { timeZone: 'Europe/Warsaw', hour: '2-digit', minute: '2-digit' }).format(dt);
      return `${d}, ${t}`;
    } catch { return fmt(TODAY); }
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
    const cut = str.slice(0, n - 1).replace(/\s+\S*$/, '').replace(/\s+(?:i|a|w|z|o|u|do|od|na|po|za|ze|we|dla|lub|oraz|czy|że|by|się)$/i, '').replace(/[,;:\-–]+$/, '').trimEnd();
    return (cut || str.slice(0, n - 1).trimEnd()) + '…';
  }
  function splitSentencesPl(str) {
    const out = [];
    let start = 0;
    const rx = /([.!?][”"')]*)\s+(?=[A-ZĄĆĘŁŃÓŚŹŻ„"(])/g;
    let m;
    while ((m = rx.exec(str)) !== null) {
      const endDot = m.index + 1;
      const before = str.slice(Math.max(0, endDot - 12), endDot);
      // Skip Polish abbreviations (r., art., ust., poz., nr., np., m.in., zał., rozp., dyr.) and numeric dates/ordinals unless closing quote follows
      const hasCloseQuote = /[”"')]$/.test(m[1]);
      if (!hasCloseQuote && /(?:\b(?:r|art|ust|poz|nr|np|pkt|lit|dn|ok|tzw|tj|ws|ds|dr|prof|gen|m\.in|dot|zm|zał|rozp|dyr|wyd|tys|mln|mld)\.|(?:^|[\s(„])\d{1,2}\.)$/i.test(before)) {
        continue;
      }
      out.push(str.slice(start, m.index + m[1].length).trim());
      start = m.index + m[0].length;
    }
    const tail = str.slice(start).trim();
    if (tail) out.push(tail);
    return out;
  }
  function truncSentences(s, maxLen) {
    const str = String(s || '').trim();
    if (str.length <= maxLen) return str;
    const sentences = splitSentencesPl(str);
    let acc = '';
    for (const sent of sentences) {
      const next = (acc ? acc + ' ' : '') + sent;
      if (next.length <= maxLen || !acc) acc = next;
      else break;
    }
    return acc.length <= maxLen + 80 ? acc : trunc(str, maxLen);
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

  function formatProseSentence(raw) {
    let s = String(raw || '').trim();
    if (!s) return '';
    if (/^[a-ząćęłńóśźż]/.test(s) && !/^e[A-Z]/.test(s)) {
      s = s[0].toLocaleUpperCase('pl-PL') + s.slice(1);
    }
    if (s.length >= 20 && !/[.!?…)"”»]$/.test(s)) s += '.';
    return s;
  }

  /* Clean expandable full description (NEVER ends mid-sentence with "…", always capitalized) */
  function renderDescription(fullText, sourceUrl, sourceLabel) {
    const txt = formatProseSentence(fullText);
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
      <div class="mt-1"><button type="button" class="desc-toggle" onclick="document.getElementById('${uid}-s').classList.add('hide');document.getElementById('${uid}-f').classList.remove('hide')">Rozwiń ↓</button>${linkHtml}</div>
    </div>
    <div id="${uid}-f" class="hide"><p class="small" style="margin:0;color:var(--ink-2)">${esc(txt)}</p>
      <div class="mt-1"><button type="button" class="desc-toggle" onclick="document.getElementById('${uid}-f').classList.add('hide');document.getElementById('${uid}-s').classList.remove('hide')">Zwiń ↑</button>${linkHtml}</div>
    </div>`;
  }

  function renderStdPillsHtml(stds, stdTotal, terms = [], maxShow = 4) {
    if (!Array.isArray(stds) || !stds.length) return '';
    const total = Math.max(stds.length, Number(stdTotal) || 0);
    let ordered = stds;
    const cleanTerms = (Array.isArray(terms) ? terms : []).map(t => norm(t)).filter(t => t.length >= 2);
    if (cleanTerms.length) {
      const matched = [];
      const rest = [];
      for (const code of stds) {
        const nc = norm(code);
        if (cleanTerms.some(t => nc.includes(t))) matched.push(code);
        else rest.push(code);
      }
      if (matched.length) ordered = [...matched, ...rest];
    }
    const visible = ordered.slice(0, maxShow);
    const hidden = Math.max(0, total - visible.length);
    return `<div class="std-pills">${visible.map(code => `<span class="std-pill">${cleanTerms.length ? highlightMatch(code, terms) : esc(code)}</span>`).join('')}${hidden > 0 ? `<span class="std-pill more">+${hidden} więcej</span>` : ''}</div>`;
  }

  const ICO_EXT = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M7 17L17 7M9 7h8v8"/></svg>';
  const ICO_SEARCH = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
  const ICO_ARROW_R = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M13 5l7 7-7 7"/></svg>';
  const TECH_DIR = /wykonawcza Komisji|delegowana Komisji/i;

  /* ---------- Official Polish Dictionaries & Common EU Legal Aliases ---------- */
  const EU_ALIASES = {
    '2021/0106/COD': 'AI Act Artificial Intelligence Act akt o sztucznej inteligencji GPAI',
    '2021/0214/COD': 'CBAM Carbon Border Adjustment Mechanism podatek graniczny CO2 ceny na granicach',
    '2022/0104/COD': 'IED IED 2.0 Industrial Emissions Directive emisje przemysłowe',
    '2022/0396/COD': 'PPWR ROP EPR Packaging and Packaging Waste Regulation opakowania kaucja kaucyjny',
    '2026/0399/COD': 'CEA Circular Economy Act ROP EPR gospodarka o obiegu zamkniętym rozszerzona odpowiedzialność producenta',
    '2021/0104/COD': 'CSRD Corporate Sustainability Reporting Directive raportowanie ESG',
    '2022/0051/COD': 'CSDDD CS3D Corporate Sustainability Due Diligence należyta staranność',
    '2020/0359/COD': 'NIS2 NIS 2 KSC cybersecurity cyberbezpieczeństwo dyrektywa NIS2',
    '2020/0266/COD': 'DORA Digital Operational Resilience Act operacyjna odporność cyfrowa finanse',
    '2020/0353/COD': 'Baterie Batteries Regulation rozporządzenie bateryjne baterie i zużyte baterie',
    '2020/0365/COD': 'CER Critical Entities Resilience odporność podmiotów krytycznych',
    '2020/0361/COD': 'DSA Digital Services Act akt o usługach cyfrowych',
    '2020/0374/COD': 'DMA Digital Markets Act akt o rynkach cyfrowych',
    '2022/0272/COD': 'CRA Cyber Resilience Act cyberodporność SBOM IoT',
    '2021/0366/COD': 'EUDR Deforestation Regulation wylesianie degradacja lasów',
    '2022/0095/COD': 'ESPR Ecodesign ekoprojekt paszport produktu DPP',
    '2021/0426/COD': 'EPBD Energy Performance of Buildings dyrektywa budynkowa',
    '2021/0218/COD': 'RED III Renewable Energy Directive OZE energia odnawialna',
    '2022/0140/COD': 'EHDS European Health Data Space przestrzeń danych zdrowotnych',
    '2025/0395/COD': 'EPR ROP Omnibus Environment baterie opakowania authorized representative',
    '2025/0045/COD': 'Omnibus I CSRD CSDDD CBAM uproszczenia ESG',
    '2025/0039/COD': 'Omnibus CBAM 2025/2083 próg 50 ton uproszczenie CBAM',
    '2022/0432/COD': 'CLP Classification Labelling Packaging klasyfikacja oznakowanie pakowanie chemikalia 2024/2865',
    '2022/0099/COD': 'F-gazy F-gaz F-gas F-gases fluorowane gazy cieplarniane 2024/573',
    '2021/0211/COD': 'ETS ETS2 EU ETS system handlu uprawnieniami do emisji CO2 2023/959',
    '2021/0203/COD': 'EED Energy Efficiency Directive efektywność energetyczna 2023/1791',
    '2023/0077/COD': 'EMD reforma rynku energii elektrycznej electricity market design 2024/1711',
    '2020/0265/COD': 'MiCA MiCAR Markets in Crypto-Assets kryptoaktywa rynek kryptoaktywów CASP 2023/1114',
    '2021/0239/COD': 'AMLR Anti-Money Laundering Regulation przeciwdziałanie praniu pieniędzy 2024/1624',
    '2021/0240/COD': 'AMLA Anti-Money Laundering Authority Urząd ds. Przeciwdziałania Praniu Pieniędzy 2024/1620',
    '2021/0250/COD': 'AMLD6 6AMLD dyrektywa AML przeciwdziałanie praniu pieniędzy 2024/1640',
    '2023/0209/COD': 'PSD3 Payment Services Directive usługi płatnicze płatności',
    '2023/0210/COD': 'PSR Payment Services Regulation rozporządzenie o usługach płatniczych Open Banking VoP',
    '2023/0205/COD': 'FiDA FIDA Open Finance dostęp do danych finansowych Financial Data Access',
    '2022/0341/COD': 'Instant Payments IPR płatności natychmiastowe przelewy natychmiastowe euro 2024/886',
    '2021/0342/COD': 'CRR3 CRR III Basel III Bazylea III wymogi kapitałowe banki 2024/1623',
    '2021/0341/COD': 'CRD6 CRD VI Basel III Bazylea VI nadzór bankowy oddziały banków 2024/1619',
    '2023/0081/COD': 'NZIA Net-Zero Industry Act przemysł neutralny emisyjnie technologie zeroemisyjne 2024/1735',
    '2021/0170/COD': 'GPSR General Product Safety Regulation ogólne bezpieczeństwo produktów 2023/988',
    '2026/0363/COD': 'Ukraine Facility 2027 wsparcie dla Ukrainy',
    '2025/0238/COD': 'ERDF Interreg Cohesion Fund EFRR Fundusz Spójności MFF 2028-2034',
    '2025/0847/COD': 'Military Mobility mobilność wojskowa transport sprzętu wojskowego',
  };

  /* ---------- Unified Bilingual B2B Concept Graph (Single Source of Truth for PL ↔ EN Search) ---------- */
  const LEGAL_CONCEPTS = [
    {
      id: 'ppwr', short: 'PPWR / Opakowania', label: 'PPWR — Opakowania i ROP', radar: 'przemysl',
      primaryUids: ['eu:2022/0396/COD'],
      relatedUids: ['wp:UC100', 'sejm:3310', 'wp:UD45', 'sejm:760', 'eu:2026/0399/COD'],
      baseCelex: ['32025R0040'],
      prefixes: ['ppw', 'opak', 'pack', 'rop', 'epr'],
      terms: ['ppwr', 'rop', 'epr', '2025/40', '32025r0040', '2022/0396', 'opakowania', 'opakowanie', 'opakowan', 'packaging', 'rozszerzonej odpowiedzialnosci producenta', 'extended producer responsibility'],
    },
    {
      id: 'cea', short: 'Circular Economy Act', label: 'Circular Economy Act (Gospodarka o obiegu zamkniętym)', radar: 'przemysl',
      primaryUids: ['eu:2026/0399/COD'],
      relatedUids: ['eu:2022/0396/COD', 'eu:2022/0095/COD'],
      baseCelex: [],
      prefixes: ['cea', 'circ'],
      terms: ['cea', 'circular economy act', 'circular economy', 'gospodarce o obiegu zamknietym', '2026/0399'],
    },
    {
      id: 'kaucja', short: 'System kaucyjny', label: 'System kaucyjny i ROP', radar: 'przemysl',
      primaryUids: ['sejm:760', 'wp:UD45', 'wp:UC100'],
      relatedUids: ['sejm:3310', 'eu:2022/0396/COD'],
      baseCelex: [],
      prefixes: ['kauc', 'butel', 'drs', 'depos'],
      terms: ['system kaucyjny', 'kaucja', 'kaucyjny', 'kaucyjn', 'butelkomaty', 'deposit return scheme', 'drs'],
    },
    {
      id: 'cbam', short: 'CBAM', label: 'CBAM — Podatek graniczny CO₂', radar: 'przemysl',
      primaryUids: ['eu:2021/0214/COD'],
      relatedUids: ['eu:2025/0039/COD', 'wp:UC38', 'sejm:1855'],
      baseCelex: ['32023R0956', '32025R2083'],
      prefixes: ['cba', 'carb'],
      terms: ['cbam', '2023/956', '32023r0956', '2021/0214', '2025/2083', 'carbon border adjustment', 'podatek graniczny', 'dostosowywania cen na granicach'],
    },
    {
      id: 'espr', short: 'ESPR / DPP', label: 'ESPR i Cyfrowy Paszport Produktu (DPP)', radar: 'przemysl',
      primaryUids: ['eu:2022/0095/COD'],
      relatedUids: ['sec:32026R1778', 'eu:2020/0353/COD'],
      baseCelex: ['32024R1781'],
      prefixes: ['esp', 'ekop', 'ecod', 'dpp', 'pasz'],
      terms: ['espr', '2024/1781', '32024r1781', '2022/0095', 'ekoprojekt', 'ecodesign', 'dpp', 'cyfrowy paszport produktu', 'digital product passport', 'paszport produktu'],
    },
    {
      id: 'eudr', short: 'EUDR / Wylesianie', label: 'EUDR — Przeciwdziałanie wylesianiu', radar: 'przemysl',
      primaryUids: ['eu:2021/0366/COD'],
      relatedUids: ['eu:2024/0249/COD', 'eu:2025/0329/COD', 'wp:UC101', 'sejm:3444'],
      baseCelex: ['32023R1115'],
      prefixes: ['eud', 'wyle', 'defo'],
      terms: ['eudr', '2023/1115', '32023r1115', '2021/0366', 'wylesianie', 'wylesiania', 'wylesian', 'deforestation'],
    },
    {
      id: 'baterie', short: 'Baterie', label: 'Rozporządzenie bateryjne (Baterie i zużyte baterie)', radar: 'przemysl',
      primaryUids: ['eu:2020/0353/COD'],
      relatedUids: ['wp:UC107', 'sejm:3262'],
      baseCelex: ['32023R1542'],
      prefixes: ['bat', 'akum'],
      terms: ['baterie', 'bateria', 'bater', 'battery', 'batteries', '2023/1542', '32023r1542', '2020/0353', 'paszport baterii', 'akumulatory'],
    },
    {
      id: 'reach', short: 'REACH / PFAS', label: 'REACH, PFAS i mikroplastik', radar: 'przemysl',
      primaryUids: ['sec:32025R1988', 'sec:32024R2462', 'sec:32021R1297', 'sec:comit-D102503-03', 'eu:2023/0373/COD'],
      relatedUids: [],
      baseCelex: ['32006R1907'],
      prefixes: ['rea', 'pfa', 'pfh', 'mikr', 'micr'],
      terms: ['reach', '1907/2006', '32006r1907', 'pfas', 'pfhxa', 'substancje perfluoroalkilowe', 'wieczne chemikalia', 'forever chemicals', 'mikroplastik', 'microplastics'],
    },
    {
      id: 'clp', short: 'CLP', label: 'CLP — Klasyfikacja i oznakowanie chemikaliów', radar: 'przemysl',
      primaryUids: ['eu:2022/0432/COD'],
      relatedUids: [],
      baseCelex: ['32008R1272', '32024R2865'],
      prefixes: ['clp'],
      terms: ['clp', '1272/2008', '32008r1272', '2024/2865', '32024r2865', '2022/0432'],
    },
    {
      id: 'fgazy', short: 'F-gazy / ODS', label: 'F-gazy i substancje zubożające ozon (ODS)', radar: 'esg',
      primaryUids: ['eu:2022/0099/COD', 'eu:2022/0100/COD'],
      relatedUids: [],
      baseCelex: ['32024R0573', '32024R0590'],
      prefixes: ['f-g', 'fga', 'fluo', 'ods'],
      terms: ['f-gazy', 'f-gaz', 'fgazy', 'fgaz', 'f-gas', 'fluorowane gazy cieplarniane', 'fluorowan', 'czynniki chlodnicze', 'ozon', 'ods', '2024/573', '32024r0573', '2024/590', '32024r0590'],
    },
    {
      id: 'maszyny', short: 'Maszyny (Machinery)', label: 'Rozporządzenie maszynowe (Machinery Regulation)', radar: 'przemysl',
      primaryUids: ['eu:2021/0105/COD'],
      relatedUids: [],
      baseCelex: ['32023R1230'],
      prefixes: ['masz', 'mach'],
      terms: ['rozporzadzenie maszynowe', 'dyrektywa maszynowa', 'maszynowe', 'maszyny', 'maszyn', 'machinery', 'machinery regulation', '2023/1230', '32023r1230'],
    },
    {
      id: 'gpsr', short: 'GPSR', label: 'GPSR — Ogólne bezpieczeństwo produktów', radar: 'przemysl',
      primaryUids: ['eu:2021/0170/COD'],
      relatedUids: [],
      baseCelex: ['32023R0988'],
      prefixes: ['gps'],
      terms: ['gpsr', '2023/988', '32023r0988', '2021/0170', 'ogolne bezpieczenstwo produktow', 'general product safety'],
    },
    {
      id: 'pld', short: 'PLD', label: 'PLD — Odpowiedzialność za produkt wadliwy', radar: 'przemysl',
      primaryUids: ['eu:2022/0302/COD'],
      relatedUids: [],
      baseCelex: ['32024L2853'],
      prefixes: ['pld'],
      terms: ['pld', '2024/2853', '32024l2853', '2022/0302', 'odpowiedzialnosc za produkt wadliwy', 'product liability', 'szkody wyrzadzone przez produkt'],
    },
    {
      id: 'cpr', short: 'CPR (Budownictwo)', label: 'CPR — Wyroby budowlane', radar: 'przemysl',
      primaryUids: ['eu:2022/0094/COD'],
      relatedUids: [],
      baseCelex: ['32024R3110'],
      prefixes: ['cpr', 'budow'],
      terms: ['cpr', '2024/3110', '32024r3110', '2022/0094', 'wyroby budowlane', 'construction products', 'oznakowanie ce budownictwo'],
    },
    {
      id: 'nzia', short: 'NZIA', label: 'NZIA — Przemysł neutralny emisyjnie', radar: 'esg',
      primaryUids: ['eu:2023/0081/COD'],
      relatedUids: [],
      baseCelex: ['32024R1735'],
      prefixes: ['nzi', 'net-z'],
      terms: ['nzia', '2024/1735', '32024r1735', '2023/0081', 'net-zero industry', 'net-zero industry act', 'przemysl neutralny emisyjnie', 'czysta energia'],
    },
    {
      id: 'crma', short: 'CRMA', label: 'CRMA — Surowce krytyczne', radar: 'przemysl',
      primaryUids: ['eu:2023/0079/COD'],
      relatedUids: ['wp:UC83'],
      baseCelex: ['32024R1252'],
      prefixes: ['crm', 'suro'],
      terms: ['crma', '2024/1252', '32024r1252', '2023/0079', 'critical raw materials', 'surowce krytyczne'],
    },
    {
      id: 'elv', short: 'ELV (Pojazdy)', label: 'ELV — Pojazdy wycofane z eksploatacji', radar: 'przemysl',
      primaryUids: ['eu:2023/0284/COD'],
      relatedUids: [],
      baseCelex: ['32026R1738'],
      prefixes: ['elv'],
      terms: ['elv', '2026/1738', '32026r1738', '2023/0284', 'end-of-life vehicles', 'pojazdy wycofane z eksploatacji', 'recykling pojazdow'],
    },
    {
      id: 'r2r', short: 'Prawo do naprawy', label: 'Prawo do naprawy (Right to Repair)', radar: 'przemysl',
      primaryUids: ['eu:2023/0083/COD'],
      relatedUids: ['wp:UC154'],
      baseCelex: ['32024L1799'],
      prefixes: ['r2r', 'napr'],
      terms: ['r2r', '2024/1799', '32024l1799', '2023/0083', 'right to repair', 'prawo do naprawy', 'naprawa towarow'],
    },
    {
      id: 'green_claims', short: 'Green Claims', label: 'Green Claims i walka z greenwashingiem', radar: 'esg',
      primaryUids: ['eu:2023/0085/COD', 'eu:2022/0092/COD'],
      relatedUids: [],
      baseCelex: ['32024L0825'],
      prefixes: ['gree', 'ekos'],
      terms: ['green claims', 'greenwashing', 'oswiadczenia srodowiskowe', 'ekosciema', '2023/0085', '2024/825', '32024l0825'],
    },
    {
      id: 'carbon_footprint', short: 'Ślad węglowy', label: 'Ślad węglowy (CBAM · Baterie · ESPR)', radar: 'esg',
      primaryUids: ['eu:2021/0214/COD', 'eu:2020/0353/COD', 'eu:2022/0095/COD'],
      relatedUids: ['sec:32026R1778'],
      baseCelex: [],
      prefixes: ['slad', 'carb'],
      terms: ['slad weglowy', 'carbon footprint'],
    },
    {
      id: 'cra', short: 'CRA / Podatności', label: 'CRA — Cyberodporność, podatności i SBOM', radar: 'cyber',
      primaryUids: ['eu:2022/0272/COD'],
      relatedUids: ['eu:2020/0359/COD', 'eu:2023/0109/COD', 'eu:2022/0032/COD'],
      baseCelex: ['32024R2847'],
      prefixes: ['cra', 'poda', 'vuln', 'sbom', 'cve', 'chip'],
      terms: ['cra', '2024/2847', '32024r2847', '2022/0272', 'cyber resilience', 'odpornosci cybernetycznej', 'podatnosc', 'podatnosci', 'vulnerability', 'vulnerabilities', 'cve', 'sbom', 'cyber solidarity', 'chips act', 'polprzewodniki'],
    },
    {
      id: 'nis2', short: 'NIS2 / KSC', label: 'NIS2 i Krajowy System Cyberbezpieczeństwa (KSC)', radar: 'cyber',
      primaryUids: ['eu:2020/0359/COD'],
      relatedUids: ['wp:UC32', 'sejm:1955'],
      baseCelex: ['32022L2555'],
      prefixes: ['nis', 'ksc', 'cybe'],
      terms: ['nis2', 'nis 2', 'nis', 'ksc', '2022/2555', '32022l2555', '2020/0359', 'krajowego systemu cyberbezpieczenstwa', 'cyberbezpieczenstwo', 'cybersecurity', 'uc32'],
    },
    {
      id: 'ai_act', short: 'AI Act', label: 'AI Act — Akt o sztucznej inteligencji', radar: 'cyber',
      primaryUids: ['eu:2021/0106/COD'],
      relatedUids: ['wp:UC71'],
      baseCelex: ['32024R1689'],
      prefixes: ['ai ', 'gpai', 'sztu'],
      terms: ['ai act', 'ai-act', 'ai', '2024/1689', '32024r1689', '2021/0106', 'sztucznej inteligencji', 'artificial intelligence', 'gpai', 'ai office', 'uc71'],
    },
    {
      id: 'dora', short: 'DORA', label: 'DORA — Operacyjna odporność cyfrowa', radar: 'cyber',
      primaryUids: ['eu:2020/0266/COD'],
      relatedUids: ['wp:UC11', 'sejm:1262'],
      baseCelex: ['32022R2554'],
      prefixes: ['dor'],
      terms: ['dora', '2022/2554', '32022r2554', '2020/0266', 'operacyjnej odpornosci cyfrowej', 'digital operational resilience'],
    },
    {
      id: 'eidas', short: 'eIDAS 2.0 / EUDI', label: 'eIDAS 2.0 i Portfel Tożsamości Cyfrowej (EUDI)', radar: 'cyber',
      primaryUids: ['eu:2021/0136/COD'],
      relatedUids: ['wp:UC122', 'wp:UD352', 'sejm:3400'],
      baseCelex: ['32024R1183'],
      prefixes: ['eida', 'e-id', 'eudi'],
      terms: ['eidas', 'e-idas', 'eidas 2', 'eudi', 'eudi wallet', '2024/1183', '32024r1183', '2021/0136', 'portfel tozsamosci cyfrowej', 'digital identity wallet', 'uslugi zaufania'],
    },
    {
      id: 'csrd', short: 'CSRD / ESG', label: 'CSRD i Omnibus I — Raportowanie ESG', radar: 'esg',
      primaryUids: ['eu:2021/0104/COD'],
      relatedUids: ['eu:2025/0045/COD', 'wp:UC155', 'sejm:3261', 'wp:UC136', 'sejm:2277'],
      baseCelex: ['32022L2464'],
      prefixes: ['csr', 'esg', 'esrs', 'omni'],
      terms: ['csrd', '2022/2464', '32022l2464', '2021/0104', 'esg', 'esrs', 'sprawozdawczosci w zakresie zrownowazonego rozwoju'],
    },
    {
      id: 'csddd', short: 'CSDDD', label: 'CSDDD — Należyta staranność w łańcuchu wartości', radar: 'esg',
      primaryUids: ['eu:2022/0051/COD'],
      relatedUids: ['eu:2025/0045/COD'],
      baseCelex: ['32024L1760'],
      prefixes: ['csdd', 'cs3d'],
      terms: ['csddd', 'cs3d', '2024/1760', '32024l1760', '2022/0051', 'nalezytej starannosci'],
    },
    {
      id: 'ets', short: 'ETS / ETS2', label: 'EU ETS i ETS2 — Handel emisjami CO₂', radar: 'esg',
      primaryUids: ['eu:2021/0211/COD'],
      relatedUids: ['wp:UC39'],
      baseCelex: ['32023L0959'],
      prefixes: ['ets'],
      terms: ['ets', 'ets2', '2023/959', '32023l0959', '2021/0211', 'handlu uprawnieniami do emisji'],
    },
    {
      id: 'red3', short: 'RED III / OZE', label: 'RED III — Energia odnawialna (OZE)', radar: 'esg',
      primaryUids: ['eu:2021/0218/COD'],
      relatedUids: ['wp:UC84', 'wp:UC106', 'wp:UC118'],
      baseCelex: ['32023L2413'],
      prefixes: ['red ', 'oze'],
      terms: ['red iii', 'oze', '2023/2413', '32023l2413', '2021/0218', 'odnawialnych zrodel energii', 'odnawialn', 'renewable'],
    },
    {
      id: 'epbd', short: 'EPBD / EED', label: 'EPBD i EED — Budynki i efektywność energetyczna', radar: 'esg',
      primaryUids: ['eu:2021/0426/COD', 'eu:2021/0203/COD'],
      relatedUids: ['wp:UC77'],
      baseCelex: ['32024L1275', '32023L1791'],
      prefixes: ['epb', 'eed'],
      terms: ['epbd', '2024/1275', '32024l1275', '2021/0426', 'charakterystyki energetycznej budynkow', 'energy performance of buildings', 'eed', '2023/1791', '32023l1791', '2021/0203', 'efektywnosci energetycznej'],
    },
    {
      id: 'mica', short: 'MiCA / Krypto', label: 'MiCA — Rynek kryptoaktywów', radar: 'finanse',
      primaryUids: ['eu:2020/0265/COD'],
      relatedUids: ['wp:UC2', 'wp:UC131', 'wp:UC152', 'sejm:1424', 'sejm:2064', 'sejm:2529'],
      baseCelex: ['32023R1114'],
      prefixes: ['mic', 'kryp'],
      terms: ['mica', 'micar', '2023/1114', '32023r1114', '2020/0265', 'kryptoaktywa', 'kryptoaktyw', 'crypto-assets'],
    },
    {
      id: 'aml', short: 'AML / AMLA', label: 'Pakiet AML / AMLR / AMLA — Przeciwdziałanie praniu pieniędzy', radar: 'finanse',
      primaryUids: ['eu:2021/0239/COD', 'eu:2021/0240/COD', 'eu:2021/0250/COD'],
      relatedUids: ['wp:UC75', 'sejm:3163'],
      baseCelex: ['32024R1624', '32024R1620', '32024L1640'],
      prefixes: ['aml'],
      terms: ['aml', 'amlr', 'amla', 'amld6', '2024/1624', '32024r1624', '2024/1620', '32024r1620', '2024/1640', '32024l1640', '2021/0239', '2021/0240', '2021/0250', 'praniu pieniedzy'],
    },
    {
      id: 'psd3', short: 'PSD3 / PSR', label: 'PSD3, PSR i Płatności natychmiastowe', radar: 'finanse',
      primaryUids: ['eu:2023/0209/COD', 'eu:2023/0210/COD'],
      relatedUids: ['eu:2022/0341/COD'],
      baseCelex: ['32024R0886'],
      prefixes: ['psd', 'psr'],
      terms: ['psd3', 'psr', '2023/0209', '2023/0210', '2024/886', 'uslug platniczych', 'payment services', 'instant payments'],
    },
    {
      id: 'crr3', short: 'CRR3 / CRD6', label: 'CRR3 / CRD6 — Pakiet bankowy Bazylea III', radar: 'finanse',
      primaryUids: ['eu:2021/0342/COD', 'eu:2021/0341/COD'],
      relatedUids: ['wp:UC96'],
      baseCelex: ['32024R1623', '32024L1619'],
      prefixes: ['crr', 'crd'],
      terms: ['crr3', 'crd6', '2024/1623', '32024r1623', '2024/1619', '32024l1619', '2021/0342', '2021/0341', 'wymogow kapitalowych', 'basel iii'],
    },
    {
      id: 'fida', short: 'FiDA', label: 'FiDA — Open Finance (dostęp do danych finansowych)', radar: 'finanse',
      primaryUids: ['eu:2023/0205/COD'],
      relatedUids: [],
      baseCelex: [],
      prefixes: ['fid'],
      terms: ['fida', '2023/0205', 'open finance', 'dostepu do danych finansowych'],
    },
  ];
  const CONCEPT_BY_ID = new Map(LEGAL_CONCEPTS.map(c => [c.id, c]));

  const SEARCH_SYNONYMS = {
    ied: ['ied', '2022/0104', 'emisji przemyslowych', 'industrial emissions'],
    dsa: ['dsa', '2020/0361', 'uslugach cyfrowych', 'digital services'],
    dma: ['dma', '2020/0374', 'rynkach cyfrowych', 'digital markets'],
    cer: ['cer', '2020/0365', 'podmiotow krytycznych', 'critical entities'],
    ehds: ['ehds', '2022/0140', '2025/327', 'przestrzeni danych dotyczacych zdrowia', 'health data space'],
    paliwa: ['paliw', 'fuel', 'fuels'],
    paliwo: ['paliw', 'fuel', 'fuels'],
    fuel: ['paliw', 'fuel', 'fuels'],
    fuels: ['paliw', 'fuel', 'fuels'],
    enisa: ['enisa', 'cyberbezpieczenstw', 'cra', 'nis2'],
  };
  for (const con of LEGAL_CONCEPTS) {
    const coreTerms = con.terms.slice(0, 10);
    for (const term of con.terms) {
      if (!SEARCH_SYNONYMS[term]) SEARCH_SYNONYMS[term] = [];
      for (const ct of coreTerms) {
        if (!SEARCH_SYNONYMS[term].includes(ct)) SEARCH_SYNONYMS[term].push(ct);
      }
    }
  }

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
    ADP_R3_byCONSIL: 'Przyjęcie przez Radę UE',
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
    RJ_POS_CONSIL_byEP: 'Odrzucenie stanowiska Rady (PE)',
    RJ_PROP_byEP: 'Odrzucenie wniosku przez PE',
    RJ_PROP_byCONSIL: 'Odrzucenie wniosku przez Radę',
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
    if (/CONC/.test(code)) return 'Komitet Pojednawczy';
    if (/LAPSE|RJ_PROP|RJ_POS/.test(code)) return 'Odrzucony / wygasły';
    if (code.includes('COREPER')) return 'COREPER';
    if (code.includes('WP_')) return 'Grupa robocza Rady';
    if (code.includes('MAND') || code.includes('GENAPP') || code.includes('APPRGEN')) return 'Mandat Rady UE';
    if (code.includes('AGREE') || code.includes('AGRPROV')) return 'Porozumienie trilogów';
    if (code.includes('SIGN')) return 'Podpis PE i Rady';
    if (code.includes('PUB')) return 'Dz.Urz. UE';
    if (code.includes('VOTE')) return 'Głosowanie PE';
    if (code.includes('REP')) return 'Sprawozdanie PE';
    if (/(^|_)(by|to)CONSIL(_|$)/.test(code)) return 'Rada UE';
    if (/(^|_)(by|to)EP(_CMT|_PLEN|_PLENARY)?$|^EP_/.test(code)) return 'Parlament Europejski';
    return code.replace(/_/g, ' ');
  }

  const ACT_TYPE_L = {
    REG_IMPL: 'Rozp. wykonawcze', REG_DEL: 'Rozp. delegowane', DIR_IMPL: 'Dyrektywa wyk.', DIR_DEL: 'Dyrektywa del.',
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
    const yr = parseInt(m[2], 10);
    // Pre-2012 Dz.U./M.P. PDFs used 3-digit volume numbers; use Sejm ELI API PDF endpoint for older acts
    if (yr < 2012) return `https://api.sejm.gov.pl/eli/acts/${pub}/${m[2]}/${m[3]}/text.pdf`;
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
  function sejmPrintPdfUrl(num) {
    const s = String(num || '').trim();
    if (!s || /-z$/i.test(s) || !/^\d/.test(s)) return '';
    return `https://api.sejm.gov.pl/sejm/term10/prints/${encodeURIComponent(s)}/${encodeURIComponent(s)}.pdf`;
  }
  function senateStepLink(sn) {
    if (sn?.senU && /^https:\/\/(www\.)?senat\.gov\.pl\//i.test(sn.senU)) {
      return { url: sn.senU, label: 'Karta w Senacie', isSenatSite: true };
    }
    if (sn?.senPr) {
      const pdf = sejmPrintPdfUrl(sn.senPr);
      if (pdf) return { url: pdf, label: 'Uchwała Senatu (PDF)', isSenatSite: false };
    }
    return { url: '', label: '', isSenatSite: false };
  }
  function sejmPassedActUrl(num, t3Url) {
    const m = String(t3Url || '').match(/\/(\d+)_u\d*\.pdf/i);
    const s = m ? m[1] : String(num || '').trim();
    if (!s || /-z$/i.test(s) || !/^\d/.test(s)) return '';
    return `https://orka.sejm.gov.pl/proc10.nsf/ustawy/${encodeURIComponent(s)}_u.htm`;
  }
  function consiliumShortRef(stCode) {
    const m = String(stCode || '').match(/ST\s+(\d+)\s+(\d{4})/i);
    return m ? `ST ${m[1]}/${m[2].slice(-2)}` : '';
  }
  function consiliumRegUrl(stCode) {
    const m = String(stCode || '').match(/ST\s+(\d+)\s+(\d{4})/i);
    if (!m) return '';
    return `https://www.consilium.europa.eu/en/documents-publications/public-register/public-register-search/?DocumentNumber=${encodeURIComponent(m[1] + '/' + m[2].slice(-2))}`;
  }
  function epDoceoUrl(ref) {
    const m = String(ref || '').trim().match(/^A(\d+)-(\d+)\/(\d{4})$/i);
    if (!m) return '';
    return `https://www.europarl.europa.eu/doceo/document/A-${m[1]}-${m[3]}-${m[2].padStart(4, '0')}_PL.html`;
  }
  function sejmHasAcceptedSenAmendments(sn, hasDU) {
    if (!sn) return false;
    if (!/wniósł poprawk|poprawki/i.test(sn.senPos || '')) return false;
    if (/odrzucono\s+(wszystkie\s+)?poprawk/i.test(sn.senDec || '')) return false;
    if (/przyjęto/i.test(sn.senDec || '')) return true;
    return !!(sn.toPrez || sn.prez || hasDU);
  }
  function renderRegistryBar(items) {
    const seen = new Set();
    const valid = (items || []).filter(i => {
      if (!i || !i.url || !i.label || seen.has(i.url)) return false;
      seen.add(i.url);
      return true;
    });
    if (!valid.length) return '';
    return `<div class="reg-bar"><span class="reg-bar-k">Rejestry procedury:</span>${valid.map(i =>
      i.ext === false
        ? `<a class="reg-pill" href="${esc(i.url)}">${esc(i.label)}</a>`
        : `<a class="reg-pill" href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.label)} ${ICO_EXT}</a>`
    ).join('')}</div>`;
  }
  function prezTextLink(sj, sn, opts) {
    const allowT3 = opts?.allowT3 !== false;
    if (sn?.veto) {
      const vp = sn.vetoPr ? sejmPrintPdfUrl(sn.vetoPr) : '';
      return vp ? { url: vp, label: 'Weto (PDF)' } : { url: '', label: '' };
    }
    if (sn?.tk) return { url: '', label: '' };
    if (sn?.prez && sn?.prezInfoU) {
      return { url: sn.prezInfoU, label: 'KPRP (PDF)' };
    }
    // P0-2: accept ONLY statutory Dz.U. (DU/...) ELIs — never Monitor Polski (MP/...)!
    if (sj?.eli && /^DU\//i.test(sj.eli)) return { url: dzuPdfUrl(sj.eli), label: 'Tekst (PDF)' };
    // Hybrid A+B: never leak a Sejm committee report (Druk XXXX) onto the Prezydent tile;
    // accepted Senate amendments + base III-reading text are surfaced in the upper "Najnowsza wersja po pracach" bar.
    if (sejmHasAcceptedSenAmendments(sn, false)) {
      return { url: '', label: '' };
    }
    if (allowT3 && sn?.t3 && sj?.n) {
      const u = sejmPassedActUrl(sj.n, sn.t3);
      if (u) return { url: u, label: sn?.prez ? 'Podpisany tekst' : 'Tekst po III czyt.' };
    }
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
  function actShortNum(celex) {
    const m = (celex || '').match(/^3(\d{4})([LRD])(\d{4})$/);
    return m ? `${m[1]}/${parseInt(m[3], 10)}` : '';
  }
  function euProcCode(procId) {
    return String(procId || '').split('/').pop().toUpperCase();
  }
  function procTypeMeta(procId) {
    const tp = euProcCode(procId);
    if (tp === 'COD') return { tp, short: 'COD · zwykła procedura (art. 294 TFUE)', label: 'Zwykła procedura ustawodawcza (COD)', hasTrilogue: true };
    if (tp === 'CNS') return { tp, short: 'CNS · konsultacja z PE (art. 289 ust. 2 TFUE)', label: 'Specjalna procedura — konsultacja (CNS)', hasTrilogue: false };
    if (tp === 'APP') return { tp, short: 'APP · zgoda PE (art. 289 ust. 2 TFUE / TUE)', label: 'Procedura zgody PE (APP)', hasTrilogue: false };
    if (tp === 'BUD') return { tp, short: 'BUD · procedura budżetowa (art. 314 TFUE)', label: 'Procedura budżetowa UE (BUD)', hasTrilogue: false };
    return { tp: tp || 'NLE', short: 'NLE · procedura nieustawodawcza (szczeg. podstawy TFUE, m.in. art. 218)', label: 'Procedura nieustawodawcza UE (NLE)', hasTrilogue: false };
  }
  function polishActKind(x) {
    const typ = (x.typ || '').toLowerCase();
    const isMP = !!(x.eli && x.eli.startsWith('MP/'));
    const isBill = typ === 'projekt ustawy' && !isMP && !/^uchwała sejmu\b/i.test(x.t || '');
    const tFull = `${x.t || ''} ${x.to || ''}`;
    if (!isBill) {
      const needsSenConsent = (typ.includes('kandydat') || typ.includes('wniosek')) &&
        /powołani|kandydat|za zgodą Senatu/i.test(tFull) &&
        /Prezesa Najwyższej Izby Kontroli|Rzecznika Praw Obywatelskich|Rzecznika Praw Dziecka|Prezesa Urzędu Ochrony Danych|Prezesa Instytutu Pamięci|za zgodą Senatu/i.test(tFull) &&
        !/informacj|sprawozd|odwołani|odpowiedzialności karnej|immunitet|pociągnięci|zatrzymani|aresztowani/i.test(tFull);
      if (typ.includes('uchwał') || /^uchwała sejmu\b/i.test(x.t || '')) {
        return { isBill: false, isMP, needsSenConsent, short: 'Uchwała Sejmu RP', note: isMP ? 'Podejmowana przez Sejm i ogłaszana w Monitorze Polskim' : (x.eli?.startsWith('DU/') ? 'Uchwała Sejmu ogłoszona w Dzienniku Ustaw' : 'Podejmowana wyłącznie przez Sejm (bez Senatu i Prezydenta)') };
      }
      if (typ.includes('informacj')) return { isBill: false, isMP, needsSenConsent: false, short: 'Informacja dla Sejmu RP', note: 'Dokument informacyjny (bez ścieżki ustawodawczej)' };
      if (typ.includes('sprawozd')) return { isBill: false, isMP, needsSenConsent: false, short: 'Sprawozdanie dla Sejmu RP', note: 'Dokument sprawozdawczy (bez ścieżki ustawodawczej)' };
      if (typ.includes('kandydat') || needsSenConsent) {
        return {
          isBill: false, isMP, needsSenConsent,
          short: needsSenConsent ? 'Powołanie za zgodą Senatu' : 'Powołanie / lista kandydatów',
          note: needsSenConsent ? 'Powołanie organu przez Sejm za zgodą Senatu (m.in. NIK, RPO, RPD, UODO, IPN)' : (isMP ? 'Uchwała personalna Sejmu ogłoszona w Monitorze Polskim' : 'Procedura personalna w Sejmie RP (bez ścieżki ustawodawczej)'),
        };
      }
      return { isBill: false, isMP, needsSenConsent: false, short: x.typ ? x.typ[0].toUpperCase() + x.typ.slice(1) : 'Sprawa sejmowa', note: isMP ? 'Sprawa sejmowa ogłoszona w Monitorze Polskim (bez ścieżki ustawodawczej)' : 'Procedura wewnętrzna Sejmu RP (bez ścieżki ustawodawczej)' };
    }
    const isUrgent = !!x.sn?.urgent;
    const isConstChange = /o zmianie Konstytucji Rzeczypospolitej Polskiej/i.test(tFull);
    if (isConstChange) {
      return { isBill: true, isConstChange: true, short: 'Zmiana Konstytucji RP', note: 'Art. 235 Konstytucji RP · Sejm 2/3 głosów, Senat 60 dni (bezwzględna większość, jednakowe brzmienie), bez weta Prezydenta; możliwe referendum (rozdz. I, II, XII)' };
    }
    const isBudget = (/^(rządowy projekt )?ustaw[ay](\s+budżetow|\s+.*o zmianie ustawy budżetowej)|prowizorium budżetow/i.test(x.t || '')) &&
      !/służących realizacji ustawy budżetowej|okołobudżet|sfery budżetowej/i.test(tFull);
    if (isBudget) {
      return { isBill: true, isBudget: true, short: 'Ustawa budżetowa', note: 'Art. 221–224 Konstytucji RP · wyłączna inicjatywa RM, 20 dni dla Senatu, 7 dni dla Prezydenta (bez prawa weta; TK ma 2 mies.)' };
    }
    if (isUrgent) {
      return { isBill: true, isUrgent: true, short: x.ue ? 'Ustawa (tryb pilny · UE)' : 'Ustawa (tryb pilny)', note: 'Art. 123 Konstytucji RP · tryb pilny RM: 14 dni dla Senatu, 7 dni dla Prezydenta (zakaz dla podatków, kodeksów, wyborów i ustroju)' };
    }
    if (/ratyfikacj/i.test(tFull)) {
      return { isBill: true, isRatification: true, short: 'Ustawa ratyfikacyjna', note: 'Art. 89 / art. 90 Konstytucji RP · zgoda na ratyfikację umowy międzynarodowej (po Dz.U. ratyfikacja przez Prezydenta RP)' };
    }
    // Restrict tryb kodeksowy strictly to statutory Polish codes in the bill title (x.t), never "kodeks dobrych praktyk" in x.to!
    const tTitleClean = String(x.t || '').replace(/mieszkaniowym zasobie gminy i o zmianie kodeksu cywilnego/gi, '');
    const isCode = /\bustaw[ay]\s*[-–—]\s*Kodeks\b|\bKodeks(?:u|em|ie|ów)?\s+(?:cywiln|karn|pracy|rodzinn|spółek handlowych|postępowania|wyborcz|wykroczeń|morski|celn|lotnicz|handlow|administracyjn)/i.test(tTitleClean);
    if (isCode) {
      const isNewCode = !/o zmianie|zmieniając/i.test(tTitleClean);
      return {
        isBill: true, isCode: true,
        short: isNewCode ? 'Projekt kodeksu' : (x.ue ? 'Zmiana kodeksu (UE)' : 'Zmiana kodeksu'),
        note: 'Art. 87–95 Reg. Sejmu + art. 123 ust. 1 Konstytucji · zakaz trybu pilnego, I czytanie na posiedzeniu Sejmu (min. 14/30 dni), Komisja Nadzwyczajna, II czytanie min. 14 dni',
      };
    }
    const euNote = 'Rozdz. 5a (art. 95a–95f) Reg. Sejmu + ustawa o współpracy (DU/2024/1379) · kalendarz prac Marszałka, poprawki w komisji min. 3 posłów';
    if (/o zmianie ustawy/i.test(tFull)) return { isBill: true, short: x.ue ? 'Nowelizacja (wdraża UE)' : 'Nowelizacja ustawy', note: x.ue ? euNote : 'Pełna ścieżka ustawodawcza: Sejm → Senat → Prezydent → Dz.U.' };
    if (/uchyleni|uchylając/i.test(tFull)) return { isBill: true, short: 'Ustawa uchylająca', note: x.ue ? euNote : 'Pełna ścieżka ustawodawcza: Sejm → Senat → Prezydent → Dz.U.' };
    return { isBill: true, short: x.ue ? 'Ustawa wdrażająca UE' : 'Projekt nowej ustawy', note: x.ue ? euNote : 'Pełna ścieżka ustawodawcza: Sejm → Senat → Prezydent → Dz.U.' };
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
  function isRtsAct(s) {
    if (!s || s.k !== 'del') return false;
    return /regulatory technical standards|regulacyjnych standardów technicznych/i.test(`${s.t || ''} ${s.te || ''}`);
  }
  function isItsAct(s) {
    if (!s || s.k !== 'impl' || s.isComit || isCouncilImplAct(s)) return false;
    return /implementing technical standards|wykonawczych standardów technicznych/i.test(`${s.t || ''} ${s.te || ''}`);
  }
  function secActFormInfo(s) {
    const c = String(s?.c || '').trim();
    const tPl = String(s?.t || '').trim();
    const tEn = String(s?.te || '').trim();
    const isDel = s?.k === 'del';
    const isComit = !!s?.isComit;
    const isCouncilImpl = !isDel && !isComit && isCouncilImplAct(s);
    const isRps = isComit && comitProcInfo(s).kind === 'rps';

    let form = 'act'; // 'reg' | 'dir' | 'dec' | 'act'
    // 1. Authoritative CELEX code strictly wins (never combine with title regex via ||!)
    if (/^3\d{4}R/i.test(c)) form = 'reg';
    else if (/^3\d{4}L/i.test(c)) form = 'dir';
    else if (/^3\d{4}D/i.test(c)) form = 'dec';
    else {
      // 2. Drafts / RegDel / Comitology without CELEX: check anchored start of title first
      const mapWord = w => {
        const lw = String(w || '').toLowerCase();
        if (lw.startsWith('reg') || lw.startsWith('rozp')) return 'reg';
        if (lw.startsWith('dir') || lw.startsWith('dyr')) return 'dir';
        if (lw.startsWith('dec')) return 'dec';
        return 'act';
      };
      const startEnRx = /^(?:["'„”(\[]\s*)?(?:Draft\s+(?:of\s+(?:a\s+)?)?)?(?:Commission|Council)?\s*(?:Delegated|Implementing)?\s*(Regulation|Directive|Decision)\b/i;
      const startPlRx = /^(?:["'„”(\[]\s*)?(?:Projekt\s*[–—:-]?\s*)?(Rozporządzeni[ae]|Dyrektyw[ay]|Decyzj[ai])\b/i;
      for (const candidate of [tPl, tEn]) {
        if (!candidate || form !== 'act') break;
        const mPl = candidate.match(startPlRx);
        if (mPl) { form = mapWord(mPl[1]); break; }
        const mEn = candidate.match(startEnRx);
        if (mEn) { form = mapWord(mEn[1]); break; }
      }
      // 3. Fallback inside title: require explicit institutional/delegated/implementing phrase and pick the EARLIEST match
      // so cited base acts later in the title ("under Regulation...", "odstępstwa od rozporządzenia...") never override primary form.
      if (form === 'act') {
        const phraseRxList = [
          /\b(?:Commission|Council|Delegated|Implementing)\s+(?:(?:Delegated|Implementing)\s+)?(Regulation|Directive|Decision)\b/gi,
          /\b(Rozporządzeni[ae]|Dyrektyw[ay]|Decyzj[ai])\s+(?:delegowan\w*|wykonawcz\w*|Komisji|Rady)\b/gi,
        ];
        for (const candidate of [tPl, tEn]) {
          if (!candidate || form !== 'act') break;
          let bestIdx = Infinity;
          let bestForm = 'act';
          for (const rx of phraseRxList) {
            rx.lastIndex = 0;
            let m;
            while ((m = rx.exec(candidate)) !== null) {
              if (m.index < bestIdx) {
                bestIdx = m.index;
                bestForm = mapWord(m[1]);
              }
            }
          }
          if (bestForm !== 'act') form = bestForm;
        }
      }
    }

    if (isComit) {
      if (form === 'dec') return { form, badge: 'Projekt decyzji wyk.', full: 'Projekt decyzji wykonawczej', upper: 'PROJEKT DECYZJI WYKONAWCZEJ KE', shortTag: 'Decyzja wyk.', pubNoun: 'decyzja wykonawcza' };
      if (form === 'reg') return { form, badge: 'Projekt rozp. wyk.', full: 'Projekt rozporządzenia wykonawczego', upper: 'PROJEKT ROZPORZĄDZENIA WYKONAWCZEGO KE', shortTag: 'Rozp. wyk.', pubNoun: 'rozporządzenie wykonawcze' };
      if (form === 'dir') return { form, badge: 'Projekt dyrektywy wyk.', full: 'Projekt dyrektywy wykonawczej', upper: 'PROJEKT DYREKTYWY WYKONAWCZEJ KE', shortTag: 'Dyrektywa wyk.', pubNoun: 'dyrektywa wykonawcza' };
      return { form, badge: isRps ? 'Projekt aktu RPS' : 'Projekt aktu wyk.', full: isRps ? 'Projekt aktu wykonawczego (RPS)' : 'Projekt aktu wykonawczego', upper: isRps ? 'PROJEKT AKTU WYKONAWCZEGO KE (RPS)' : 'PROJEKT AKTU WYKONAWCZEGO KE', shortTag: 'Akt wyk.', pubNoun: 'akt wykonawczy' };
    }
    if (isDel) {
      if (form === 'reg') return { form, badge: 'Rozp. delegowane', full: 'Rozporządzenie delegowane', upper: 'ROZPORZĄDZENIE DELEGOWANE UE', shortTag: 'Rozp. del.', pubNoun: 'rozporządzenie delegowane' };
      if (form === 'dir') return { form, badge: 'Dyrektywa delegowana', full: 'Dyrektywa delegowana', upper: 'DYREKTYWA DELEGOWANA UE', shortTag: 'Dyr. del.', pubNoun: 'dyrektywa delegowana' };
      if (form === 'dec') return { form, badge: 'Decyzja delegowana', full: 'Decyzja delegowana', upper: 'DECYZJA DELEGOWANA UE', shortTag: 'Dec. del.', pubNoun: 'decyzja delegowana' };
      return { form, badge: 'Akt delegowany', full: 'Akt delegowany', upper: 'AKT DELEGOWANY UE', shortTag: 'Akt del.', pubNoun: 'akt delegowany' };
    }
    if (form === 'reg') return { form, badge: 'Rozp. wykonawcze', full: isCouncilImpl ? 'Rozporządzenie wykonawcze Rady' : 'Rozporządzenie wykonawcze', upper: isCouncilImpl ? 'ROZPORZĄDZENIE WYKONAWCZE RADY UE' : 'ROZPORZĄDZENIE WYKONAWCZE KE', shortTag: 'Rozp. wyk.', pubNoun: isCouncilImpl ? 'rozporządzenie wykonawcze Rady' : 'rozporządzenie wykonawcze' };
    if (form === 'dir') return { form, badge: 'Dyrektywa wykonawcza', full: 'Dyrektywa wykonawcza', upper: 'DYREKTYWA WYKONAWCZA KE', shortTag: 'Dyr. wyk.', pubNoun: 'dyrektywa wykonawcza' };
    if (form === 'dec') return { form, badge: 'Decyzja wykonawcza', full: isCouncilImpl ? 'Decyzja wykonawcza Rady' : 'Decyzja wykonawcza', upper: isCouncilImpl ? 'DECYZJA WYKONAWCZA RADY UE' : 'DECYZJA WYKONAWCZA KE', shortTag: 'Dec. wyk.', pubNoun: isCouncilImpl ? 'decyzja wykonawcza Rady' : 'decyzja wykonawcza' };
    return { form, badge: 'Akt wykonawczy', full: isCouncilImpl ? 'Akt wykonawczy Rady' : 'Akt wykonawczy', upper: isCouncilImpl ? 'AKT WYKONAWCZY RADY UE' : 'AKT WYKONAWCZY KE', shortTag: 'Akt wyk.', pubNoun: isCouncilImpl ? 'akt wykonawczy Rady' : 'akt wykonawczy' };
  }
  function isSecPublished(s) {
    if (!s || s.isComit) return false;
    return /^3\d{4}[RLD]/.test(s.c || '') || /^PUBLISHED/.test(s.st || '');
  }

  function addMonthsIso(iso, months) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return '';
    const d = new Date(iso.slice(0, 10) + 'T00:00:00Z');
    d.setUTCMonth(d.getUTCMonth() + (months || 2));
    return d.toISOString().slice(0, 10);
  }
  function parseScrutinyMonths(sc) {
    const m = String(sc || '').match(/(\d+)/);
    return m ? Math.max(1, parseInt(m[1], 10)) : 2;
  }
  function comitProcInfo(s) {
    const pt = String(typeof s === 'string' ? s : (s?.pt || '')).trim();
    if (/^Art\.\s*4\b/i.test(pt)) return { kind: 'advisory', short: 'Art. 4 · doradcza', label: 'Procedura doradcza (art. 4 rozp. 182/2011)', binding: false };
    if (/5a|RPS/i.test(pt)) return { kind: 'rps', short: 'Art. 5a · RPS', label: 'Procedura regulacyjna połączona z kontrolą (RPS · art. 5a)', binding: true };
    if (/Art\.\s*6|Appeal/i.test(pt)) return { kind: 'appeal', short: 'Art. 6 · odwoławczy', label: 'Komitet Odwoławczy (art. 6 rozp. 182/2011)', binding: true };
    return { kind: 'examination', short: 'Art. 5 · sprawdzająca', label: 'Procedura sprawdzająca (art. 5 rozp. 182/2011)', binding: true };
  }
  function comitOpPl(op, pt, stTxt = '') {
    const s = String(op || '').trim();
    const st = String(stTxt || '').trim();
    const pStr = String(pt || '');
    const isAdv = /^Art\.\s*4\b/i.test(pStr);
    const isRps = /5a|RPS/i.test(pStr);
    if (!/not\s+adopted/i.test(st) && /adopted\s+by\s+commission/i.test(st)) {
      if (/favourable|positive/i.test(s)) return 'Przyjęty przez KE (po pozytywnej opinii)';
      if (/no\s+opinion/i.test(s)) return 'Przyjęty przez KE (brak opinii komitetu)';
      return 'Przyjęty przez KE';
    }
    if (/withdrawn/i.test(st)) return 'Wycofany';
    if (!s) return 'W komitecie (komitologia)';
    if (/favourable|positive opinion/i.test(s)) return 'Pozytywna opinia komitetu';
    if (/unfavourable|negative/i.test(s)) return isAdv ? 'Negatywna opinia (niewiążąca · art. 4)' : (isRps ? 'Negatywna opinia (wniosek KE do Rady i PE · art. 5a)' : 'Negatywna opinia (możliwy Komitet Odwoławczy)');
    if (/no opinion/i.test(s)) return isRps ? 'Brak opinii (wniosek KE do Rady i PE · art. 5a ust. 4)' : 'Brak opinii (KE może przyjąć · wyj. art. 5 ust. 4)';
    if (/no opposition/i.test(s)) return 'Brak sprzeciwu PE i Rady';
    if (/adoption|adopted/i.test(s)) return 'Przyjęty przez KE';
    if (/postponed/i.test(s)) return 'Odłożone na kolejne posiedzenie';
    if (/submitted|sent to committee/i.test(s)) return 'Skierowano do komitetu';
    if (/withdrawn/i.test(s)) return 'Wycofany';
    return s;
  }
  function secActStatus(s) {
    if (s.isComit) {
      const done = /adoption|adopted/i.test(s.op || '') || (!/not\s+adopted/i.test(s.stTxt || '') && /adopted\s+by\s+commission/i.test(s.stTxt || ''));
      const fav = /favourable|positive opinion|no opposition/i.test(s.op || '');
      const noOp = /no opinion/i.test(s.op || '');
      const neg = /unfavourable|negative/i.test(s.op || '');
      const pi = comitProcInfo(s);
      return { txt: comitOpPl(s.op, s.pt, s.stTxt), dot: done ? 'green' : (neg && pi.binding ? 'red' : ((fav || noOp) ? 'blue' : 'amber')), open: !done };
    }
    if (s.st === 'OBJECTED') return { txt: 'Sprzeciw PE / Rady (weto)', dot: 'red', open: false };
    if (s.st === 'PUBLISHED_URGENCY_PROCEDURE' || s.st === 'ADOPTED_URGENCY_PROCEDURE') {
      const adpD = (s.ev || []).find(([, tp]) => /DA_URGENT_ADOPTION|DA_ADOPTION/.test(tp))?.[0] || (s.d && s.d <= TODAY ? s.d : '');
      const scrEnd = addMonthsIso(adpD, parseScrutinyMonths(s.sc));
      const fin = (s.ev || []).some(([, tp]) => /SCRUTINY_FINISHED|DA_EARLY_NON_OBJECTION/.test(tp));
      if (!fin && (!scrEnd || scrEnd > TODAY)) {
        return { txt: scrEnd ? `Tryb pilny · kontrola następcza do ${fmt(scrEnd)}` : `Tryb pilny · trwa kontrola (${s.sc || '2 mies.'})`, dot: 'amber', open: true };
      }
      return { txt: 'Opublikowany · akt delegowany (tryb pilny)', dot: 'green', open: false };
    }
    if (s.st === 'ADOPTED') return { txt: `Okres kontroli PE/Rady (${s.sc || (isRtsAct(s) ? '1/3 mies.' : '2 mies.')})`, dot: 'amber', open: true };
    if (s.st === 'PLANNED') {
      const fbD = (s.ev || []).find(([, tp]) => /DA_PUBLIC_FEEDBACK/.test(tp))?.[0] || '';
      if (fbD && diffDays(fbD, TODAY) >= 0 && diffDays(fbD, TODAY) <= 28) {
        return { txt: 'Konsultacje publiczne KE (4 tyg.)', dot: 'blue', open: true };
      }
      return { txt: isRtsAct(s) ? 'Planowany (ESA / KE)' : 'Planowany (KE / grupa eksp.)', dot: 'blue', open: true };
    }
    if (s.st === 'ON_HOLD') return { txt: 'Wstrzymany w KE', dot: 'amber', open: true };
    if (s.st === 'SCRUTINY_FINISHED') return { txt: 'Po kontroli · czeka na Dz.Urz.', dot: 'blue', open: true };
    if (isSecPublished(s)) {
      const fi = secActFormInfo(s);
      const verb = fi.form === 'reg' ? 'Opublikowane' : (fi.form === 'dir' || fi.form === 'dec' ? 'Opublikowana' : 'Opublikowany');
      return { txt: `${verb} · ${fi.pubNoun}`, dot: 'green', open: false };
    }
    if (s.ph === 'SCRUTINY') return { txt: `Okres kontroli PE/Rady (${s.sc || (isRtsAct(s) ? '1/3 mies.' : '2 mies.')})`, dot: 'amber', open: true };
    if (s.ph === 'PLANNING' || (s.d && s.d > TODAY) || /plans to\b/i.test(s.sum || '')) return { txt: isRtsAct(s) ? 'Planowany (ESA / KE)' : 'Planowany (KE / grupa eksp.)', dot: 'blue', open: true };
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
    const cleanT = cleanWorkTitle(c.t || c.doc);
    const obj = {
      id: cid,
      baseDoc: c.baseDoc || (c.doc || '').replace(/\/\d+$/, ''),
      c: c.doc || cid,
      k: 'impl',
      isComit: true,
      d: c.d || '',
      t: cleanT,
      te: cleanT,
      base: c.ba || '',
      bTitle: c.ba || '',
      proc: c.proc || '',
      cm: c.cm || '',
      cmName: c.cmName || '',
      op: c.op || '',
      pt: c.pt || '',
      stTxt: c.stTxt || '',
      srv: c.srv || '',
      u: c.u || '',
      revs: Array.isArray(c.revs) ? c.revs : [],
      annexes: Array.isArray(c.annexes) ? c.annexes : [],
      st: (/adoption/i.test(c.op || '') || (!/not\s+adopted/i.test(c.stTxt || '') && /adopted\s+by\s+commission/i.test(c.stTxt || ''))) ? 'ADOPTED' : 'COMMITTEE',
    };
    secById.set(cid, obj);
    return obj;
  });

  // Strict actor detectors — NEVER match COR*EP*ER, SIGN_byEP_CONSIL, NGT_INST_byEP_CONSIL_COM, or _EP_byCONSIL!
  const isEpEv = c => /(^|_)(by|to)EP(_CMT|_PLEN|_PLENARY)?$|^EP_/.test(String(c || ''));
  const isCouncilEv = c => /(^|_)(by|to)(CONSIL|COREPER)(_|$)/.test(String(c || '')) && c !== 'SIGN_byEP_CONSIL' && c !== 'NGT_INST_byEP_CONSIL_COM';

  // Multi-deadline directive overdue classifier (distinguishes partial early deadlines like AMLD6 2024/1640 from full overdue!)
  function directiveDelayInfo(x) {
    const dls = [...(x.dl || [])].filter(Boolean).sort();
    if (!dls.length) return { fullOverdue: false, partialOverdue: false, dlMain: '', dlFirstPast: '', dlNextFuture: '' };
    const past = dls.filter(d => d < TODAY);
    const fut = dls.filter(d => d >= TODAY);
    if (x.nim > 0) return { fullOverdue: false, partialOverdue: false, dlMain: fut[0] || past[past.length - 1], dlFirstPast: '', dlNextFuture: fut[0] || '' };
    if (past.length && !fut.length) return { fullOverdue: true, partialOverdue: false, dlMain: past[past.length - 1], dlFirstPast: past[0], dlNextFuture: '' };
    if (past.length && fut.length) return { fullOverdue: false, partialOverdue: true, dlMain: fut[0], dlFirstPast: past[0], dlNextFuture: fut[0] };
    return { fullOverdue: false, partialOverdue: false, dlMain: fut[0], dlFirstPast: '', dlNextFuture: fut[0] };
  }

  function analyzeEuState(x) {
    const ev = x.ev || [];
    const tp = euProcCode(x.id);
    // Published in Official Journal ONLY when CELEX act exists or PUB_OJ event occurred (never solely from st === 'adopted'!)
    const hasOJ = !!x.act || ev.some(([, c]) => c === 'PUB_OJ');
    const isWithdrawn = x.st === 'withdrawn' || ev.some(([, c]) => c === 'WDW_byCOM' || c === 'WITHDRAW_byCOM');
    const isRejected = ev.some(([, c]) => /^(RJ_POS_CONSIL_byEP|RJ_PROP_byEP|RJ_PROP_byCONSIL|LAPSE_)/.test(c));
    const councilEvs = ev.filter(([, c]) => isCouncilEv(c));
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

    // Pre-trilogue Council mandate (never overwritten by post-trilogue ADP_R1_POS_byCONSIL when mandate already exists!)
    const preCouncilMandateEv = [...ev].reverse().find(([, c]) => /^(ADP_MAND_NGT_INST_COREPER_byCONSIL|ADP_APPRGEN_byCONSIL|ADP_GENAPP_byCONSIL|ADP_NEGMAN_SPCOM_byCONSIL)$/.test(c)) || null;
    const councilR1PosEv = [...ev].reverse().find(([, c]) => c === 'ADP_R1_POS_byCONSIL') || null;
    const councilMandateEv = preCouncilMandateEv || councilR1PosEv;
    const partCouncilMandateEv = [...ev].reverse().find(([, c]) => /^(PART_APPRGEN_byCONSIL|ADP_PARNEGM_byCOREPER)$/.test(c)) || null;
    const fullCouncilMandate = !!councilMandateEv;
    const partCouncilMandate = !!partCouncilMandateEv;
    const hasCouncilMandate = fullCouncilMandate;

    // Chronological PRE-trilogue EP mandate tracking: plenary rejection (RJ_CMTDEC_NGTINST_byEP_PLEN) rolls back mandate until re-granted!
    // Keeps ADP_R1_POS_byEP separate so post-trilogue formal EP vote never overwrites pre-trilogue mandate date!
    let epMandateIdx = -1;
    let epMandateEv = null;
    let epMandateRejected = false;
    let epR1PosEv = null;
    ev.forEach((e, i) => {
      if (e[1] === 'RJ_CMTDEC_NGTINST_byEP_PLEN') {
        epMandateIdx = -1;
        epMandateEv = null;
        epMandateRejected = true;
      } else if (/^(ENDORSE_CMT_DEC_NGTINST_byEP_PLEN|ENDORS_DEC_NGT_INST_byEP|REF_toCMT_NGTINST_byEP_PLEN)$/.test(e[1])) {
        epMandateIdx = i;
        epMandateEv = e;
        epMandateRejected = false;
      } else if (e[1] === 'ADP_R1_POS_byEP') {
        epR1PosEv = e;
      }
    });
    const hasEpMandate = epMandateIdx >= 0 || !!epR1PosEv;
    const epStepMandateEv = epMandateEv || (!triAgrEvs.length ? epR1PosEv : null);
    const hasEpDecision = ev.some(([, c]) => /^(DEC_byEP|ADP_R1_POS_byEP|POS_BUDACT_byEP|SIGN_BUD_byEP)$/.test(c));
    const inSecondReading = ev.some(([, c]) => /^(ADP_R1_POS_byCONSIL|ANN_POSR1CONSIL_byEP|REP_R2_byEP_CMT|AMEND_R2_byEP|APR_R2_POS_CONSIL_byEP)$/.test(c));
    const inConciliation = ev.some(([, c]) => /CONC/.test(c));

    const hasTrilogueNeg = triNegEvs.length > 0;
    const hasTrilogueAgree = triAgrEvs.length > 0;
    const hasTrueSign = ev.some(([, c]) => /^(SIGN_byEP_CONSIL|SIGN_BUD_byEP)$/.test(c));
    // Under art. 294(4) TFUE, Council approval of EP 1st reading (APR_R1_byCONSIL) only adopts the act AFTER EP vote/position or trilogue agreement and when not superseded by a later EP trilogue mandate (fixes 2023/0439/COD)
    const idxAprR1 = ev.findIndex(([, c]) => c === 'APR_R1_byCONSIL');
    const epVoteBeforeAprR1 = idxAprR1 >= 0 && ev.slice(0, idxAprR1).some(([, c]) => /^(VOTE_byEP|ADP_R1_POS_byEP|APR_AGRPROV_CONSIL_byEP_CMT|ENDORSE_AGRPROV_COREPER_byCONSIL|ENDORSE_AGRPROV_byCONSIL)$/.test(c));
    const epMandateAfterAprR1 = idxAprR1 >= 0 && ev.slice(idxAprR1 + 1).some(([, c]) => /^(ENDORSE_CMT_DEC_NGTINST_byEP_PLEN|ADP_REP_byEP_CMT)$/.test(c));
    const validAprR1 = idxAprR1 >= 0 && (tp !== 'COD' || (epVoteBeforeAprR1 && !epMandateAfterAprR1));
    const hasCouncilAdopt = ev.some(([, c]) => /^(ADP_ACT_byCONSIL|ADP_FRM_byCONSIL|APR_DEC_byCONSIL|ADP_R3_byCONSIL)$/.test(c)) || validAprR1 || (x.st === 'adopted' && !hasOJ);
    const hasSigned = hasTrueSign || hasCouncilAdopt;

    // Formal adoption phase: requires valid Council approval/2nd reading/signature OR EP 1st-reading position AFTER trilogue agreement
    // (EP 1st-reading position ALONE without trilogue agreement or Council vote stays in chamber_work awaiting Council!)
    const hasCouncilFormal = validAprR1 || ev.some(([, c]) => /^(SIGN_byEP_CONSIL|SIGN_BUD_byEP|ADP_R3_byCONSIL|ADP_R1_POS_byCONSIL|ANN_POSR1CONSIL_byEP|REP_R2_byEP_CMT|AMEND_R2_byEP|APR_R2_POS_CONSIL_byEP)$/.test(c));
    const hasFormalStep = hasCouncilFormal || (!!epR1PosEv && hasTrilogueAgree);

    let phase = 'proposal';
    if (isWithdrawn) phase = 'withdrawn';
    else if (isRejected) phase = 'rejected';
    else if (hasOJ) phase = 'oj';
    else if (hasTrueSign) phase = 'signed';
    else if (hasCouncilAdopt) phase = 'adopted_unsigned';
    else if (tp === 'COD') {
      if (hasFormalStep) phase = 'formal';
      else if (hasTrilogueAgree) phase = 'agree';
      else if (hasTrilogueNeg || inConciliation) phase = 'trilogue';
      else if (fullCouncilMandate && hasEpMandate) phase = 'ready_trilogue';
      else if (lastCouncil || lastEP) phase = 'chamber_work';
    } else if (lastCouncil || lastEP) {
      phase = 'chamber_work';
    }

    return {
      tp, hasOJ, isWithdrawn, isRejected, hasSigned, hasTrueSign, hasCouncilAdopt, phase, inSecondReading, inConciliation, hasEpDecision,
      lastCouncil, lastEP, lastTriNeg, lastTriAgr, triCouncilAgr, triEpAgr, lastFormal,
      councilMandateEv, preCouncilMandateEv, partCouncilMandateEv, fullCouncilMandate, partCouncilMandate, hasCouncilMandate,
      epMandateEv: epStepMandateEv, epR1PosEv, epMandateRejected, hasEpMandate, hasTrilogueNeg, hasTrilogueAgree, hasFormalStep,
    };
  }

  function euStatus(x) {
    if (x.cj?.length) return { txt: `Skarga TSUE · ${D.infringements[x.cj[0]]?.caseNo || ''}`, dot: 'red', open: true };
    const dli = directiveDelayInfo(x);
    if (dli.fullOverdue) return { txt: `Brak zgłoszeń NIM · ${plPlural(diffDays(dli.dlMain, TODAY), 'dzień', 'dni', 'dni')} po terminie`, dot: 'red', open: true };
    if (dli.partialOverdue) return { txt: `Po częściowym terminie · główny do ${fmt(dli.dlNextFuture)}`, dot: 'amber', open: true };
    const eu = analyzeEuState(x);
    if (eu.phase === 'withdrawn') return { txt: 'Wycofany przez KE', dot: '', open: false };
    if (eu.phase === 'rejected') return { txt: 'Odrzucony / wygasły', dot: 'red', open: false };
    if (eu.phase === 'oj') {
      const nat = actNature(x);
      // P0-1 & P0-2: Only count statutory bills (isBill) with DU/ ELI as enacted; do not claim "Wdrożony" while any linked implementing bill/UC* remains pending!
      const billSj = (x.sj || []).map(n => sjByNum.get(n)).filter(s => s && polishActKind(s).isBill);
      const enactedSj = billSj.filter(s => /^DU\//i.test(s.eli || ''));
      const pendingSj = billSj.filter(s => !/^DU\//i.test(s.eli || '') && !sejmStoppedReason(s, s.sn) && !(s.sn?.veto && s.sn?.vetoRes === 'rejected'));
      const pendingWp = (x.wp || []).map(n => wpByNum.get(n)).filter(w => {
        if (!w || w.st === 'Wycofany' || wplipKind(w).kind !== 'bill') return false;
        const wsj = w.sj ? sjByNum.get(w.sj) : null;
        if (wsj && /^DU\//i.test(wsj.eli || '')) return false;
        if (wsj && (sejmStoppedReason(wsj, wsj.sn) || (wsj.sn?.veto && wsj.sn?.vetoRes === 'rejected'))) return false;
        return true;
      });
      // Art. 288 TFUE: Published EU Regulations apply directly — NEVER label PPWR/CBAM/AI Act as merely "W Wykazie RM · UC100"!
      if (nat.kind === 'reg') {
        const eifDates = [...(x.eif || [])].filter(Boolean).sort();
        const appDates = [...(x.app || [])].filter(Boolean).sort();
        const futureApp = appDates.filter(d => d > TODAY);
        const pastApp = appDates.filter(d => d <= TODAY);
        const futureEif = eifDates.filter(d => d > TODAY);
        const plNote = pendingSj.length
          ? ` · ustawa PL (Druk ${pendingSj[0].n})`
          : (pendingWp.length ? ` · ustawa PL (${pendingWp[0].n})` : '');
        if (eifDates[0] && eifDates[0] > TODAY) {
          return { txt: `Opublikowane · wejście ${fmt(eifDates[0])}`, dot: 'blue', open: true };
        }
        if (futureApp.length) {
          return { txt: pastApp.length ? `Obowiązuje (kolejny etap ${fmt(futureApp[0])})` : `Opublikowane · stosowanie od ${fmt(futureApp[0])}`, dot: pastApp.length ? 'green' : 'blue', open: true };
        }
        if (futureEif.length && !pastApp.length) {
          return { txt: `Opublikowane · stosowanie od ${fmt(futureEif[0])}`, dot: 'blue', open: true };
        }
        return { txt: `Obowiązuje bezpośrednio${plNote}`, dot: 'green', open: false };
      }
      if (enactedSj.length && !pendingSj.length && !pendingWp.length) {
        return { txt: `Wdrożony · ${enactedSj[0].du}`, dot: 'green', open: false };
      }
      if (enactedSj.length && (pendingSj.length || pendingWp.length)) {
        const nextLbl = pendingSj[0] ? `Druk ${pendingSj[0].n}` : pendingWp[0].n;
        return { txt: `Częściowo wdrożony · w toku ${nextLbl}`, dot: 'blue', open: true };
      }
      if (pendingSj.length) {
        const sj = pendingSj[0];
        const sjSt = sejmStatus(sj);
        return { txt: `${sjSt.txt} · Druk ${sj.n}`, dot: sjSt.dot || 'blue', open: true };
      }
      if (pendingWp.length) return { txt: `W Wykazie RM · ${pendingWp[0].n}`, dot: 'blue', open: true };
      if (dli.dlNextFuture) return { txt: `Wdrożenie do ${fmt(dli.dlNextFuture)}`, dot: 'amber', open: true };
      return { txt: 'Opublikowany w Dz.Urz. UE', dot: 'green', open: false };
    }
    if (eu.phase === 'signed') return { txt: 'Podpisany · czeka na Dz.Urz. UE', dot: 'green', open: true };
    if (eu.phase === 'adopted_unsigned') return { txt: 'Przyjęty · czeka na podpis / Dz.Urz. UE', dot: 'green', open: true };
    if (eu.tp === 'COD') {
      if (eu.phase === 'formal') {
        if (eu.inConciliation) return { txt: 'Komitet Pojednawczy / III czytanie', dot: 'blue', open: true };
        if (eu.inSecondReading) return { txt: 'II czytanie w PE / Radzie', dot: 'blue', open: true };
        if (eu.epR1PosEv) return { txt: 'Po głosowaniu PE · czeka na przyjęcie Rady', dot: 'blue', open: true };
        return { txt: 'W trakcie przyjęcia formalnego (PE i Rada)', dot: 'blue', open: true };
      }
      if (eu.phase === 'agree') {
        if (eu.triCouncilAgr && eu.triEpAgr) return { txt: 'Porozumienie wstępne (Rada i PE) · czeka na przyjęcie', dot: 'blue', open: true };
        if (eu.triCouncilAgr) return { txt: 'Porozumienie wstępne (COREPER) · czeka na przyjęcie', dot: 'blue', open: true };
        if (eu.triEpAgr) return { txt: 'Porozumienie wstępne (komisja PE) · czeka na przyjęcie', dot: 'blue', open: true };
        return { txt: 'Porozumienie wstępne · czeka na przyjęcie formalne', dot: 'blue', open: true };
      }
      if (eu.phase === 'trilogue') return { txt: eu.inConciliation ? 'Komitet Pojednawczy (6 tyg.)' : 'Trilogi w toku', dot: 'blue', open: true };
      if (eu.phase === 'ready_trilogue') return { txt: 'Gotowy do trilogów', dot: 'blue', open: true };
      if (eu.phase === 'chamber_work') {
        if (eu.epR1PosEv && !eu.fullCouncilMandate) return { txt: 'Stanowisko PE (I czyt.) · czeka na Radę', dot: 'blue', open: true };
        if (eu.fullCouncilMandate && !eu.hasEpMandate) return { txt: 'W toku · Parlament Europejski', dot: 'blue', open: true };
        if (eu.hasEpMandate && !eu.fullCouncilMandate) return { txt: eu.partCouncilMandate ? 'W toku · Rada UE (mandat częściowy)' : 'W toku · Rada UE', dot: 'blue', open: true };
        if (eu.lastCouncil && eu.lastEP) return { txt: 'Prace w PE i Radzie UE', dot: 'blue', open: true };
        if (eu.lastCouncil) return { txt: 'W toku · Rada UE', dot: 'blue', open: true };
        if (eu.lastEP) return { txt: 'W toku · Parlament Europejski', dot: 'blue', open: true };
      }
      return { txt: 'W toku · wniosek KE', dot: 'blue', open: true };
    }
    // Stale NLE check (>12 months without any movement)
    const lastMove = x.ld || x.d || '';
    const isStaleNle = eu.tp === 'NLE' && lastMove && diffDays(lastMove, TODAY) > 365;
    if (isStaleNle) return { txt: 'Brak ruchu > 12 mies. · Rada UE', dot: '', open: true };
    const lastCode = x.ev?.length ? x.ev[x.ev.length - 1][1] : '';
    if (lastCode.includes('COREPER')) return { txt: 'W toku · COREPER', dot: 'blue', open: true };
    if (lastCode.includes('WP_')) return { txt: 'W toku · grupa robocza Rady', dot: 'blue', open: true };
    if (isCouncilEv(lastCode)) return { txt: 'W toku · Rada UE', dot: 'blue', open: true };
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
        note: 'Art. 93 Konstytucji RP lub dokument programowy RM (bez Sejmu i Senatu; wybrane uchwały ogłaszane w M.P.)',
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
    if (x?.du || sn?.senEli) return '';
    if (sn?.veto && sn?.vetoRes === 'rejected') return ''; // handled explicitly as fallen veto!
    const txt = `${sn?.ls || ''} ${sn?.dec || ''}`;
    if (/wycofan/i.test(txt)) return 'Wycofany';
    if (/odrzucon|odrzuceni/i.test(txt) && !/Senat|Prezydent/i.test(txt)) return 'Odrzucony';
    const typ = (x?.typ || '').toLowerCase();
    const pk = x ? polishActKind(x) : null;
    if (!pk?.isBill && (typ.includes('kandydat') || typ.includes('lista') || pk?.needsSenConsent) && !x?.p && x?.cd) {
      return 'Nie powołano (postępowanie zamknięte)';
    }
    return '';
  }

  function sejmVetoSummary(x, sn) {
    if (!sn) return '';
    if (sn.veto) {
      if (sn.vetoRes === 'rejected') return `Weto ${fmt(sn.veto)} — Sejm nie odrzucił (${fmt(sn.vetoResD)}), ustawa upadła`;
      if (sn.vetoRes === 'overridden') return `Weto odrzucone większością 3/5 (${fmt(sn.vetoResD)}) — Prezydent podpisuje w 7 dni`;
      if (sn.vetoRes === 'committee_ready') return `Weto ${fmt(sn.veto)} — jest sprawozdanie komisji${sn.vetoRepPr ? ' (Druk ' + sn.vetoRepPr + ')' : ''}, czeka na głosowanie 3/5`;
      return `Weto Prezydenta (${fmt(sn.veto)}) — czeka na rozpatrzenie przez Sejm (większość 3/5)`;
    }
    if (sn.tk && !x?.du && !sn.prez) return `Skierowana do TK w trybie prewencyjnym (${fmt(sn.tk)}, art. 122 ust. 3 Konstytucji)`;
    if (sn.tkPost) return `Podpisana i skierowana do TK w trybie następczym (${fmt(sn.tkPost)}, art. 191 Konstytucji)`;
    return '';
  }

  function sejmStatus(x) {
    const sn = x.sn;
    if (x.du) {
      if (sn?.tkPost) return { txt: `${x.du} · kontrola następcza TK`, dot: 'green', open: false };
      return { txt: x.du, dot: 'green', open: false };
    }
    const stopped = sejmStoppedReason(x, sn);
    if (stopped) return { txt: stopped, dot: '', open: false };
    const pk = polishActKind(x);
    if (!pk.isBill) {
      if (pk.needsSenConsent && sn?.senEli) return { txt: `Powołany · zgoda Senatu (${sn.senDu || sn.senEli})`, dot: 'green', open: false };
      if (pk.needsSenConsent && x.p) return { txt: 'Uchwała Sejmu · wymaga zgody Senatu', dot: 'blue', open: true };
      return x.p ? { txt: 'Rozpatrzone / podjęta', dot: 'green', open: false } : { txt: 'W Sejmie', dot: 'blue', open: true };
    }
    if (sn?.veto) {
      if (sn.vetoRes === 'rejected') return { txt: 'Weto · ustawa upadła', dot: 'red', open: false };
      if (sn.vetoRes === 'overridden') return { txt: 'Weto odrzucone (3/5) · podpis 7 dni', dot: 'blue', open: true };
      if (sn.vetoRes === 'committee_ready') return { txt: 'Weto · czeka na głosowanie Sejmu', dot: 'red', open: true };
      return { txt: 'Weto Prezydenta (w Sejmie)', dot: 'red', open: true };
    }
    if (sn?.tk) return { txt: 'Skierowana do TK (prewencyjna)', dot: 'amber', open: true };
    if (sn?.senBack && !sn?.senDone && !sn?.toPrez && !sn?.prez) return { txt: /odrzucił/i.test(sn?.senPos || '') ? 'Uchwała Senatu o odrzuceniu w Sejmie' : 'Poprawki Senatu w Sejmie', dot: 'amber', open: true };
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

  function computeSejmStageKey(x) {
    const pk = polishActKind(x);
    const sn = x.sn;
    const stopped = sejmStoppedReason(x, sn);
    return x.du ? 'published'
      : (stopped ? 'stopped'
      : (!pk.isBill ? (x.p ? 'published' : 'pl_sejm')
      : (sn?.veto ? (sn.vetoRes === 'rejected' ? 'stopped' : (sn.vetoRes === 'overridden' ? 'pl_prez' : 'pl_sejm'))
      : (sn?.tk ? 'pl_prez'
      : (((sn?.senBack && !sn?.senDone && !sn?.toPrez && !sn?.prez) || sn?.inSen || (sn?.sen && !sn?.senBack && !sn?.senDone)) ? 'pl_senat'
      : (sn?.prez ? 'published'
      : ((sn?.toPrez || sn?.senDone) ? 'pl_prez' : 'pl_sejm')))))));
  }

  function parseWplipQuarterDeadline(plStr) {
    const m = String(plStr || '').match(/\b(IV|III|II|I)\s+kwarta[łl]\s+(20\d{2})/i);
    if (!m) return '';
    const qEnd = { I: '03-31', II: '06-30', III: '09-30', IV: '12-31' }[m[1].toUpperCase()];
    if (!qEnd) return '';
    const iso = `${m[2]}-${qEnd}`;
    return iso >= TODAY ? iso : '';
  }

  const activeOpenConsults = (D.openConsultations || []).filter(o => o.end && o.end >= TODAY);
  const openHysById = new Map(activeOpenConsults.map(o => [Number(o.id), o]));
  const matchedOpenHysIds = new Set();

  const ALL = [];
  for (const x of D.eu) {
    const st = euStatus(x);
    const eu = analyzeEuState(x);
    const nat = actNature(x);
    const dli = directiveDelayInfo(x);
    const actNum = x.act ? actHuman(x.act) : '';
    const alias = EU_ALIASES[x.id] || '';
    const isLate = !!(x.cj?.length || dli.fullOverdue);
    const hysOpenObj = x.hys?.id ? openHysById.get(Number(x.hys.id)) : null;
    if (hysOpenObj) matchedOpenHysIds.add(Number(x.hys.id));
    const isOpenConsult = !!(hysOpenObj || (x.hys?.st === 'OPEN' && (!x.hys.ce || x.hys.ce >= TODAY)));
    const isVacatio = eu.phase === 'oj' && !isLate && st.open;
    const stageKey = isLate ? 'late'
      : ((eu.phase === 'withdrawn' || eu.phase === 'rejected') ? 'stopped'
      : (isVacatio ? 'vacatio'
      : (eu.phase === 'oj' ? 'published'
      : (['trilogue', 'agree', 'formal', 'signed', 'adopted_unsigned'].includes(eu.phase) ? 'eu_trilogue'
      : (isOpenConsult ? 'consult' : 'eu_work')))));
    const dt = x.ld || x.d || '';
    const isEnacted = !!x.act;
    const isSignedOnly = !isEnacted && (eu.phase === 'signed' || eu.phase === 'adopted_unsigned');
    const typeLabel = nat.kind === 'dir'
      ? (isEnacted ? 'Dyrektywa UE' : (isSignedOnly ? 'Dyrektywa (przyjęta)' : 'Projekt dyrektywy'))
      : (nat.kind === 'reg'
        ? (isEnacted ? 'Rozporządzenie UE' : (isSignedOnly ? 'Rozporządzenie (przyjęte)' : 'Projekt rozporządzenia'))
        : (isEnacted ? 'Decyzja UE' : (isSignedOnly ? 'Decyzja (przyjęta)' : 'Projekt decyzji UE')));
    // Pure legislative openness: published OJ acts in vacatio legis belong to stageKey='vacatio', NOT open legislative drafts!
    const isLegOpen = eu.phase !== 'oj' && st.open;
    ALL.push({
      uid: 'eu:' + x.id,
      kind: 'eu',
      href: '#/eu/' + encodeURIComponent(x.id),
      code: x.id,
      ownActShort: actShortNum(x.act),
      typeLabel,
      typeCls: (isEnacted || isSignedOnly) ? 'eu-law' : 'eu-prop',
      sub: [comHuman(x.com), x.act || ''].filter(Boolean).join(' · '),
      title: x.t,
      titleEn: x.te || x.hys?.te || '',
      date: dt,
      year: (dt || x.id || '').slice(0, 4),
      deadline: nextUpcomingDate([...(x.dl || []), ...(x.eif || []), ...(x.app || []), hysOpenObj?.end || (x.hys?.st === 'OPEN' ? x.hys.ce : '')]),
      stageKey,
      actTypeKey: nat.kind,
      dg: x.hys?.dg || '',
      stTxt: st.txt,
      stDot: st.dot,
      open: isLegOpen,
      isOpenConsult,
      hasHys: !!x.hys,
      hasPl: !!(x.wp?.length || x.sj?.length),
      hasEuPlLink: !!(x.wp?.length || x.sj?.length),
      secCount: (x.sec || []).length,
      hayPl: norm(`${x.id} ${x.id.replace('/COD', '(COD)')} ${x.com} ${comHuman(x.com)} ${x.act} ${actNum} ${x.t} ${x.hys?.t || ''} ${x.hys?.dg || ''} ${alias} ${(x.wp || []).join(' ')} ${(x.sj || []).map(n => 'druk ' + n).join(' ')}`),
      hayEn: norm(`${x.te || ''} ${x.hys?.te || ''} ${alias}`),
      aliasNorm: norm(alias),
      isNoise: isIndividualNoise(`${x.t} ${x.te || ''}`, x.id),
      raw: x,
    });
  }
  for (const s of (D.secondaryActs || [])) {
    const sid = s.id || s.c;
    const st = secActStatus(s);
    const isPub = isSecPublished(s);
    const isCouncilImpl = isCouncilImplAct(s);
    const isRts = isRtsAct(s);
    const isIts = isItsAct(s);
    const evList = s.ev || [];
    const fbEv = evList.find(e => e[1] === 'DA_PUBLIC_FEEDBACK');
    const hasAdoptedEv = evList.some(e => e[1] === 'DA_ADOPTED' || e[1] === 'DA_PUBLIC_FEEDBACK_END');
    const hysOpenObj = s.hysId ? openHysById.get(Number(s.hysId)) : null;
    if (hysOpenObj) matchedOpenHysIds.add(Number(s.hysId));
    const isRegDelConsult = !isPub && s.st !== 'OBJECTED' && !hasAdoptedEv && !!(hysOpenObj || s.fbOpen || (fbEv && fbEv[0] && ((Date.parse(TODAY) - Date.parse(fbEv[0])) / 86400000) <= 35));
    const stageKey = s.st === 'OBJECTED' ? 'stopped' : (isPub ? 'published' : (isRegDelConsult ? 'consult' : 'sec_work'));
    const pastEvDates = evList.map(e => e[0]).filter(dt => dt && dt <= TODAY);
    const safeDate = (!isPub && s.d && s.d > TODAY) ? (pastEvDates[pastEvDates.length - 1] || '') : (s.d || '');
    const futurePlanDate = s.planD || (!isPub && s.d && s.d > TODAY ? s.d : '');
    const baseEu = s.proc ? euById.get(s.proc) : null;
    const baseHasPl = !!(baseEu && (baseEu.wp?.length || baseEu.sj?.length));
    const fi = secActFormInfo(s);
    const isHStd = !!s.isHarmonisedStd;
    const stdCodes = Array.isArray(s.stds) ? s.stds : [];
    const stdCodesHay = stdCodes.length ? stdCodes.join(' ') : '';
    const subStr = isHStd
      ? [s.stdArea ? 'Normy CE · ' + s.stdArea : 'Normy CE · rozp. 1025/2012', s.proc ? 'akt bazowy: ' + s.proc : (s.base && s.base !== '32012R1025' ? actHuman(s.base) : '')].filter(Boolean).join(' · ')
      : [s.k === 'del' ? (isRts ? 'Art. 290 TFUE · RTS (ESA)' : 'Art. 290 TFUE') : (isIts ? 'Art. 291 TFUE · ITS (ESA)' : (isCouncilImpl ? 'Art. 291 ust. 2 TFUE · Rada UE' : 'Art. 291 TFUE')), s.proc ? 'akt bazowy: ' + s.proc : (s.bCode || s.base || '')].filter(Boolean).join(' · ');
    ALL.push({
      uid: 'sec:' + sid,
      kind: 'sec',
      href: '#/akt/' + encodeURIComponent(sid),
      ext: false,
      code: s.cc || s.c,
      ownActShort: actShortNum(s.c),
      typeLabel: fi.badge,
      typeCls: s.k === 'del' ? 'del' : 'impl',
      sub: subStr,
      title: s.t,
      titleEn: s.te || '',
      date: safeDate,
      year: (safeDate || futurePlanDate || '').slice(0, 4),
      deadline: nextUpcomingDate([hysOpenObj?.end, s.sEnd, futurePlanDate]),
      stageKey,
      actTypeKey: s.k === 'del' ? 'del' : 'impl',
      isHarmonisedStd: isHStd,
      stdArea: s.stdArea || '',
      stdSectors: Array.isArray(s.stdSectors) ? s.stdSectors : [],
      stds: stdCodes,
      dg: s.dg || baseEu?.hys?.dg || '',
      stTxt: st.txt,
      stDot: st.dot,
      open: st.open,
      isOpenConsult: isRegDelConsult,
      hasHys: !!hysOpenObj,
      hasPl: baseHasPl,
      hasEuPlLink: baseHasPl,
      hayPl: norm(`${sid} ${s.c} ${s.cc || ''} ${actHuman(s.c)} ${fi.full} ${s.base} ${s.bCode || ''} ${s.proc} ${s.dg || ''} ${s.t} delegowany wykonawczy rady regdel komitologia ${isRts ? 'rts standard techniczny esa eba esma eiopa lamfalussy' : ''} ${isIts ? 'its standard techniczny esa eba esma eiopa lamfalussy' : ''} ${isHStd ? 'normy zharmonizowane norma zharmonizowana ce cen cenelec etsi 1025/2012 domniemanie zgodnosci ' + (s.stdArea || '') + ' ' + stdCodesHay : ''}`),
      hayEn: norm(`${s.te || ''} ${s.bTitle || ''} ${s.sum || ''} delegated implementing council ${isRts ? 'rts technical standards esa eba esma eiopa' : ''} ${isIts ? 'its technical standards esa eba esma eiopa' : ''} ${isHStd ? 'harmonised standards harmonized standard ce presumption of conformity ' + stdCodesHay : ''}`),
      isNoise: isHStd ? false : isIndividualNoise(`${s.t} ${s.te || ''} ${s.bTitle || ''}`, s.c || sid),
      raw: s,
    });
  }
  for (const c of comitNormalized) {
    const st = secActStatus(c);
    const pi = comitProcInfo(c);
    const fi = secActFormInfo(c);
    const baseEu = c.proc ? euById.get(c.proc) : null;
    const baseHasPl = !!(baseEu && (baseEu.wp?.length || baseEu.sj?.length));
    const comitStage = !st.open ? (/sprzeciw|negatywn|wycof/i.test(st.txt || '') ? 'stopped' : 'published') : 'sec_work';
    ALL.push({
      uid: 'sec:' + c.id,
      kind: 'sec',
      href: '#/akt/' + encodeURIComponent(c.id),
      ext: false,
      code: c.c,
      typeLabel: fi.badge,
      typeCls: 'comit',
      sub: [`Komitologia · ${c.pt || 'art. 291 TFUE'}`, c.cm ? 'komitet ' + c.cm : ''].filter(Boolean).join(' · '),
      title: c.t,
      titleEn: c.te || '',
      date: c.d || '',
      year: (c.d || '').slice(0, 4),
      deadline: '',
      stageKey: comitStage,
      actTypeKey: 'impl',
      dg: baseEu?.hys?.dg || '',
      stTxt: st.txt,
      stDot: st.dot,
      open: st.open,
      isOpenConsult: false,
      hasHys: false,
      hasPl: baseHasPl,
      hasEuPlLink: baseHasPl,
      hayPl: norm(`${c.c} ${c.cm} ${c.pt || ''} ${c.proc} ${fi.full} ${c.t} ${c.base} wykonawczy komitologia`),
      hayEn: norm(`${c.t} ${c.base} implementing comitology`),
      isNoise: isIndividualNoise(`${c.c} ${c.cm} ${c.t} ${c.base}`, c.c),
      raw: c,
    });
  }
  // Index remaining live open Have Your Say consultations not yet bound to an eu/sec record so stage='consult' matches Start & #/konsultacje (40/40)
  for (const o of activeOpenConsults) {
    if (matchedOpenHysIds.has(Number(o.id))) continue;
    const at = o.actType || '';
    const actTypeKey = /DEL/.test(at) ? 'del'
      : (/IMPL/.test(at) ? 'impl'
      : (at === 'PROP_REG' ? 'reg' : (at === 'PROP_DIR' ? 'dir' : 'dec')));
    const left = diffDays(TODAY, o.end);
    const leftTxt = left === 0 ? 'ostatni dzień' : (left === 1 ? 'został 1 dzień' : `do ${fmt(o.end)}`);
    ALL.push({
      uid: 'hys:' + o.id,
      kind: 'hys',
      href: '#/hys/' + encodeURIComponent(o.id),
      ext: false,
      code: 'HYS #' + o.id,
      typeLabel: 'Konsultacje KE',
      typeCls: 'comit',
      sub: [ACT_TYPE_L[at] || at || 'Have Your Say', o.dg || ''].filter(Boolean).join(' · '),
      title: o.t || o.te || '',
      titleEn: o.te || '',
      date: o.pub || o.start || '',
      year: TODAY.slice(0, 4),
      deadline: o.end,
      stageKey: 'consult',
      actTypeKey,
      dg: o.dg || '',
      stTxt: `Konsultacje otwarte · ${leftTxt}`,
      stDot: left <= 14 ? 'red' : 'blue',
      open: true,
      isOpenConsult: true,
      hasHys: true,
      hasPl: false,
      hasEuPlLink: false,
      hayPl: norm(`hys ${o.id} konsultacje have your say ${o.t || ''} ${o.dg || ''} ${(o.topics || []).join(' ')}`),
      hayEn: norm(`${o.te || ''} ${o.dg || ''} ${(o.topics || []).join(' ')} consultation feedback`),
      isNoise: isIndividualNoise(`${o.t || ''} ${o.te || ''}`, String(o.id)),
      raw: o,
    });
  }
  for (const x of D.wplip) {
    const wk = wplipKind(x);
    const isWithdrawn = x.st === 'Wycofany';
    const linkedSj = x.sj ? sjByNum.get(x.sj) : null;
    const sjSt = linkedSj ? sejmStatus(linkedSj) : null;
    const sjSn = linkedSj?.sn;
    const sjDt = linkedSj ? (linkedSj.prom || sjSn?.vetoResD || sjSn?.veto || sjSn?.tk || sjSn?.ld || sjSn?.toPrez || sjSn?.sen || linkedSj.cd || linkedSj.d || '') : '';
    const wpHasDu = !!(wk.kind === 'reg' && x.eli && /^DU\//i.test(x.eli));
    const stageKey = isWithdrawn ? 'stopped'
      : (linkedSj ? computeSejmStageKey(linkedSj) : ((wpHasDu || x.st) ? 'published' : 'pl_gov'));
    const isOpen = isWithdrawn ? false : (linkedSj ? sjSt.open : !(wpHasDu || x.st));
    const wpStTxt = isWithdrawn ? 'Wycofany'
      : (linkedSj
        ? (linkedSj.du ? `Ustawa · ${linkedSj.du}` : `${sjSt.txt} · Druk ${x.sj}`)
        : (wpHasDu ? `Ogłoszone · ${x.du || x.eli}` : (x.st ? 'Przyjęty przez RM' : 'Etap rządowy')));
    const wpStDot = isWithdrawn ? '' : (linkedSj ? sjSt.dot : ((wpHasDu || x.st) ? 'green' : 'amber'));
    const bestDate = (linkedSj && sjDt && (!x.d || sjDt > x.d)) ? sjDt : (wpHasDu && x.prom ? x.prom : (x.d || ''));
    const wpDeadline = linkedSj ? nextUpcomingDate([linkedSj.eif]) : (isOpen ? parseWplipQuarterDeadline(x.pl) : '');
    ALL.push({
      uid: 'wp:' + x.n,
      kind: 'wp',
      href: '#/wp/' + encodeURIComponent(x.n),
      code: x.n,
      typeLabel: wk.badge,
      typeCls: wk.badgeCls,
      sub: [x.org, x.typ === 'C' ? 'wdraża UE' : '', wpHasDu ? (x.du || x.eli) : (x.pl ? 'plan RM: ' + x.pl : '')].filter(Boolean).join(' · '),
      title: x.t,
      titleEn: '',
      date: bestDate,
      year: (bestDate || x.d || '').slice(0, 4),
      deadline: wpDeadline,
      stageKey,
      actTypeKey: wk.kind === 'reg' ? 'pl_reg' : (wk.kind === 'other' ? 'pl_other' : 'pl_bill'),
      dg: '',
      org: x.org || '',
      stTxt: wpStTxt,
      stDot: wpStDot,
      open: isOpen,
      isOpenConsult: false,
      hasHys: false,
      hasPl: true,
      hasEuPlLink: !!(x.eu?.length || x.typ === 'C'),
      hayPl: norm(`${x.n} ${x.org} ${x.t} ${x.g} ${x.du || ''} ${x.eli || ''} ${(x.eu || []).join(' ')} ${x.sj ? 'druk ' + x.sj + ' ' + x.sj : ''}`),
      hayEn: '',
      raw: x,
    });
  }
  for (const x of D.sejm) {
    const st = sejmStatus(x);
    const pk = polishActKind(x);
    const sn = x.sn;
    const isMP = !!(x.eli && x.eli.startsWith('MP/'));
    const stageKey = computeSejmStageKey(x);
    const dt = x.prom || sn?.vetoResD || sn?.veto || sn?.tk || sn?.ld || sn?.toPrez || sn?.sen || x.cd || x.d || '';
    const isUchwala = (x.typ || '').toLowerCase().includes('uchwał');
    const typeLabel = x.du
      ? (isMP ? 'Uchwała (M.P.)' : 'Ustawa (Dz.U.)')
      : (pk.isBill ? 'Projekt ustawy' : (isUchwala ? 'Projekt uchwały' : 'Sprawa sejmowa'));
    const typeCls = x.du
      ? (isMP ? 'pl-other' : 'pl-law')
      : (pk.isBill ? 'pl-bill' : 'pl-other');
    const linkedWp = x.wp ? wpByNum.get(x.wp) : null;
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
      org: linkedWp?.org || '',
      stTxt: st.txt,
      stDot: st.dot,
      open: st.open,
      isOpenConsult: false,
      hasHys: false,
      hasPl: true,
      hasEuPlLink: !!(x.ue || x.eu?.length),
      hayPl: norm(`druk ${x.n} ${x.t} ${x.to || ''} ${x.du} ${x.eli} ${x.wp || ''} ${(x.eu || []).join(' ')} ${x.ue ? 'ue unia europejska' : ''} ${sn?.veto ? 'weto prezydenta' : ''} ${sn?.tk || sn?.tkPost ? 'trybunal konstytucyjny tk' : ''}`),
      hayEn: '',
      raw: x,
    });
  }
  for (const m of (D.ministerial || [])) {
    const isOrd = m.kind === 'ordinance';
    const yMatch = (m.d || '').slice(0, 4) || (String(m.t || '').match(/\b(202\d)\b/) || [])[1] || 'ongoing';
    ALL.push({
      uid: 'min:' + m.id,
      kind: 'min',
      href: '#/min/' + encodeURIComponent(m.id),
      ext: false,
      code: m.code || m.org,
      typeLabel: isOrd ? `Rozporządzenie ${m.org}` : `Projekt ${m.org}`,
      typeCls: isOrd ? 'pl-law' : 'pl-reg',
      sub: [m.org, m.sector || ''].filter(Boolean).join(' · '),
      title: cleanWorkTitle(m.t || ''),
      titleEn: '',
      date: m.d || '',
      year: yMatch,
      deadline: nextUpcomingDate([m.eif]),
      stageKey: isOrd ? 'published' : 'pl_gov',
      actTypeKey: 'pl_reg',
      dg: '',
      org: m.org || '',
      stTxt: m.st || (isOrd ? 'Opublikowane (Dz.U.)' : 'Projekt resortowy'),
      stDot: isOrd ? 'green' : 'amber',
      open: !isOrd,
      isOpenConsult: false,
      hasHys: false,
      hasPl: true,
      hasEuPlLink: false,
      hayPl: norm(`${m.code || ''} ${m.org || ''} ${m.t || ''} ${m.st || ''} rozporzadzenie ministerialne projekt`),
      hayEn: '',
      raw: m,
    });
  }
  for (const g of (D.guidance || [])) {
    const yMatch = (g.d || '').slice(0, 4) || (String(g.t || '').match(/\b(202\d)\b/) || [])[1] || 'ongoing';
    ALL.push({
      uid: 'guid:' + g.id,
      kind: 'guid',
      href: '#/wytyczne/' + encodeURIComponent(g.id),
      ext: false,
      code: g.org || 'UE',
      typeLabel: 'Wytyczne UE',
      typeCls: 'impl',
      sub: [g.org, g.tag || ''].filter(Boolean).join(' · '),
      title: g.t || '',
      titleEn: g.t || '',
      date: g.d || '',
      year: yMatch,
      deadline: '',
      stageKey: 'published',
      actTypeKey: 'guidance',
      dg: g.org || '',
      stTxt: g.st || 'Wytyczne oficjalne',
      stDot: 'blue',
      open: false,
      isOpenConsult: false,
      hasHys: false,
      hasPl: false,
      hasEuPlLink: false,
      hayPl: norm(`${g.org || ''} ${g.tag || ''} ${g.t || ''} ${g.sum || ''} wytyczne guidance`),
      hayEn: norm(`${g.org || ''} ${g.tag || ''} ${g.t || ''} ${g.sum || ''} guidance guidelines`),
      raw: g,
    });
  }
  const PL_ALIASES = {
    'wp:UC100': 'ROP PPWR EPR opakowania kaucja kaucyjny rozszerzona odpowiedzialność producenta',
    'wp:UC101': 'EUDR wylesianie deforestation',
    'wp:UC107': 'Baterie battery paszport baterii',
    'wp:UC32': 'NIS2 KSC krajowy system cyberbezpieczeństwa',
    'wp:UC11': 'DORA operacyjna odporność cyfrowa',
    'sejm:1955': 'KSC NIS2 krajowy system cyberbezpieczeństwa',
    'sejm:1262': 'DORA operacyjna odporność cyfrowa',
    'sejm:3444': 'EUDR wylesianie deforestation',
    'sejm:3262': 'Baterie battery paszport baterii',
    'sejm:3310': 'PPWR ROP kaucja kaucyjny opakowania',
  };
  const padNorm = s => {
    const t = norm(s).replace(/[/.\-]+/g, ' ').replace(/\s+/g, ' ').trim();
    return t ? ` ${t} ` : '';
  };

  // Pre-build lookup maps from LEGAL_CONCEPTS for unified alias & primary-act injection
  const primaryConceptsByUid = new Map();
  const relatedConceptsByUid = new Map();
  const conceptsByBaseCelex = new Map();
  for (const con of LEGAL_CONCEPTS) {
    for (const u of con.primaryUids || []) {
      if (!primaryConceptsByUid.has(u)) primaryConceptsByUid.set(u, []);
      primaryConceptsByUid.get(u).push(con);
    }
    for (const u of con.relatedUids || []) {
      if (!relatedConceptsByUid.has(u)) relatedConceptsByUid.set(u, []);
      relatedConceptsByUid.get(u).push(con);
    }
    for (const bx of con.baseCelex || []) {
      const k = String(bx).toUpperCase();
      if (!conceptsByBaseCelex.has(k)) conceptsByBaseCelex.set(k, []);
      conceptsByBaseCelex.get(k).push(con);
    }
  }

  for (const it of ALL) {
    it.ownPadAlias = it.aliasNorm ? padNorm(it.aliasNorm) : (PL_ALIASES[it.uid] ? padNorm(PL_ALIASES[it.uid]) : '');
    const extraAlias = [];
    if (!it.aliasNorm && PL_ALIASES[it.uid]) extraAlias.push(PL_ALIASES[it.uid]);
    const pCons = primaryConceptsByUid.get(it.uid) || [];
    const rCons = relatedConceptsByUid.get(it.uid) || [];
    const bKey = String(it.raw?.base || '').toUpperCase();
    const bCons = bKey ? (conceptsByBaseCelex.get(bKey) || []) : [];
    it.primaryConcepts = new Set(pCons.map(c => c.id));
    it.conceptIds = new Set([...pCons, ...rCons, ...bCons].map(c => c.id));
    for (const c of [...pCons, ...rCons]) extraAlias.push(c.terms.join(' '));
    if (extraAlias.length) {
      const addNorm = norm(extraAlias.join(' '));
      it.aliasNorm = it.aliasNorm ? `${it.aliasNorm} ${addNorm}` : addNorm;
      it.hayPl = `${it.hayPl} ${addNorm}`;
      if (it.hayEn) it.hayEn = `${it.hayEn} ${addNorm}`;
    }
    if (bCons.length) {
      const bNorm = norm(bCons.map(c => c.terms.slice(0, 6).join(' ')).join(' '));
      if (bNorm) {
        it.hayPl = `${it.hayPl} ${bNorm}`;
        if (it.hayEn) it.hayEn = `${it.hayEn} ${bNorm}`;
      }
    }
    it.nCode = norm(it.code);
    it.nCodeCompact = it.nCode.replace(/[^a-z0-9]/g, '');
    it.nTitle = norm(it.title);
    it.nTitleEn = norm(it.titleEn);
    it.padTitle = padNorm(it.title);
    it.padTitleEn = it.titleEn ? padNorm(it.titleEn) : '';
    it.padPl = padNorm(it.hayPl);
    it.padEn = it.hayEn ? padNorm(it.hayEn) : '';
    it.padAll = it.padEn ? (it.padPl + it.padEn.slice(1)) : it.padPl;
    it.rawAll = it.hayPl + (it.hayEn ? ' ' + it.hayEn : '');
    it.padAlias = it.aliasNorm ? padNorm(it.aliasNorm) : '';
  }
  ALL.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  /* ---------- Inverted Prefix-3/4 & Word Index (Zero-Lag < 3 ms Search Engine) ---------- */
  const uidToIdx = new Map();
  const wordIdxRaw = new Map();
  const pref3IdxRaw = new Map();
  const pref4IdxRaw = new Map();
  const conceptDocRaw = new Map();
  const addIdxHit = (map, key, docIdx) => {
    let arr = map.get(key);
    if (!arr) { arr = [docIdx]; map.set(key, arr); }
    else if (arr[arr.length - 1] !== docIdx) arr.push(docIdx);
  };
  for (let i = 0; i < ALL.length; i++) {
    const it = ALL[i];
    uidToIdx.set(it.uid, i);
    if (it.conceptIds) {
      for (const cid of it.conceptIds) addIdxHit(conceptDocRaw, cid, i);
    }
    const ws = it.padAll.trim().split(' ');
    for (let j = 0; j < ws.length; j++) {
      const w = ws[j];
      if (!w) continue;
      addIdxHit(wordIdxRaw, w, i);
      if (w.length >= 3) addIdxHit(pref3IdxRaw, w.slice(0, 3), i);
      if (w.length >= 4) addIdxHit(pref4IdxRaw, w.slice(0, 4), i);
    }
    if (it.nCodeCompact && it.nCodeCompact.length >= 3) {
      addIdxHit(wordIdxRaw, it.nCodeCompact, i);
      addIdxHit(pref3IdxRaw, it.nCodeCompact.slice(0, 3), i);
      if (it.nCodeCompact.length >= 4) addIdxHit(pref4IdxRaw, it.nCodeCompact.slice(0, 4), i);
    }
    if (it.ownActShort) {
      const parts = it.ownActShort.split('/');
      for (const p of parts) {
        if (p.length >= 3) addIdxHit(pref3IdxRaw, p.slice(0, 3), i);
        if (p.length >= 4) addIdxHit(pref4IdxRaw, p.slice(0, 4), i);
        if (p) addIdxHit(wordIdxRaw, p, i);
      }
    }
  }
  const wordIndex = new Map();
  for (const [k, arr] of wordIdxRaw.entries()) wordIndex.set(k, Int32Array.from(arr));
  const prefix3Index = new Map();
  for (const [k, arr] of pref3IdxRaw.entries()) prefix3Index.set(k, Int32Array.from(arr));
  const prefix4Index = new Map();
  for (const [k, arr] of pref4IdxRaw.entries()) prefix4Index.set(k, Int32Array.from(arr));
  const conceptDocSets = new Map();
  for (const [k, arr] of conceptDocRaw.entries()) conceptDocSets.set(k, Int32Array.from(arr));
  const prefBucket = w => (w.length >= 4 ? prefix4Index.get(w.slice(0, 4)) : (w.length === 3 ? prefix3Index.get(w) : null)) || null;

  /* ---------- Persistent Watchlist & Alert Subscriptions ---------- */
  const STORE_KEY = 'nl_watch_v5';
  const ALERT_STORE_KEY = 'nl_alerts_v1';
  let watchlist = [];
  let alertSubs = [];
  try { const r = JSON.parse(localStorage.getItem(STORE_KEY) || '[]'); if (Array.isArray(r)) watchlist = r; } catch {}
  try { const a = JSON.parse(localStorage.getItem(ALERT_STORE_KEY) || '[]'); if (Array.isArray(a)) alertSubs = a; } catch {}
  function resolveWatchItem(uid) {
    if (!uid) return null;
    const hit = ALL.find(a => a.uid === uid);
    if (hit) return hit;
    if (uid.startsWith('min:')) {
      const mid = uid.slice(4);
      const m = (D.ministerial || []).find(x => String(x.id) === mid);
      if (m) {
        return {
          uid,
          kind: 'min',
          href: '#/min/' + encodeURIComponent(m.id),
          ext: false,
          code: m.code,
          title: cleanWorkTitle(m.t || ''),
          date: m.d || '',
          stTxt: `${m.org} · ${m.st}`,
          org: m.org,
          raw: m,
        };
      }
    }
    return null;
  }
  function saveWatch() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(watchlist)); } catch {}
    const c = $('#watch-count'); if (c) c.textContent = watchlist.length;
  }
  function isWatched(uid) { return watchlist.includes(uid); }
  function watchAreaFromItem(it) {
    const hay = `${it?.title || ''} ${it?.code || ''}`;
    if (/PPWR|CBAM|ESPR|EUDR|REACH|bateri|opakow|kaucyjn|odpad/i.test(hay)) return 'Przemysł & Produkt';
    if (/\bCRA\b|AI Act|NIS2|DORA|KSC|cyber|sztuczn.*inteligencj|ENISA/i.test(hay)) return 'Cyber & AI';
    if (/CSRD|CSDDD|ESG|ETS|RED III|EPBD|F-gaz|klimat|energi|zrównoważon/i.test(hay)) return 'ESG & Energia';
    if (/MiCA|AML|PSD3|PSR|CRR3|CRD6|FiDA|kryptoaktyw|płatnicz|bankow|kapitałow/i.test(hay)) return 'Finanse';
    return 'Cały serwis';
  }
  function toggleWatch(uid) {
    if (!isWatched(uid) && !isAccessUnlocked()) {
      const it = resolveWatchItem(uid);
      const label = it ? `${it.code} — ${trunc(it.title, 90)}` : uid;
      openContactModal({
        mode: 'access',
        title: 'Obserwuj sprawy i otrzymuj alerty',
        sub: 'Zostaw e-mail, aby dodać sprawę do obserwowanych i odblokować pełny dostęp do list w Signa.',
        source: 'Obserwuj (bramka dostępu)',
        area: watchAreaFromItem(it),
        note: `Chcę obserwować i dostawać alerty w sprawie: ${label}.`,
        onUnlock: () => toggleWatch(uid),
      });
      return;
    }
    watchlist = isWatched(uid) ? watchlist.filter(k => k !== uid) : [uid, ...watchlist];
    saveWatch();
    renderDrawer();
    $$(`[data-w="${CSS.escape(uid)}"]`).forEach(b => {
      const on = isWatched(uid);
      if (b.classList.contains('rrow-watch-btn')) b.classList.toggle('on', on);
      else b.classList.toggle('dark', on);
      b.textContent = on ? 'Obserwujesz ✓' : (b.dataset.wLabel || 'Obserwuj');
    });
  }
  function addWatchMany(uids, opts = {}) {
    if (!isAccessUnlocked()) {
      if (typeof window !== 'undefined' && window.__closeDrawer) window.__closeDrawer();
      const areaLbl = opts.area || 'Cały serwis';
      openContactModal({
        mode: 'access',
        title: 'Obserwuj pakiet i otrzymuj alerty',
        sub: 'Zostaw e-mail, aby zapisać wybrany pakiet spraw i odblokować pełny dostęp do list w Signa.',
        source: opts.source || 'Obserwuj pakiet (bramka dostępu)',
        area: areaLbl,
        note: opts.note || (areaLbl !== 'Cały serwis' ? `Chcę obserwować pakiet regulacji: ${areaLbl}.` : ''),
        onUnlock: () => addWatchMany(uids, opts),
      });
      return 0;
    }
    let added = 0;
    for (const uid of uids || []) {
      if (uid && !watchlist.includes(uid) && resolveWatchItem(uid)) {
        watchlist.unshift(uid);
        added++;
      }
    }
    saveWatch();
    renderDrawer();
    for (const uid of uids || []) {
      $$(`[data-w="${CSS.escape(uid)}"]`).forEach(b => {
        if (b.classList.contains('rrow-watch-btn')) b.classList.add('on');
        else b.classList.add('dark');
        b.textContent = 'Obserwujesz ✓';
      });
    }
    return added;
  }

  /* ---------- Recent Searches, Source Badges & Contextual Regulatory Package Banners ---------- */
  const RECENT_Q_KEY = 'signa_recent_q_v1';
  const QUICK_TOPICS = [
    { label: 'PPWR', q: 'PPWR' },
    { label: 'CBAM', q: 'CBAM' },
    { label: 'ESPR / DPP', q: 'ESPR' },
    { label: 'EUDR', q: 'EUDR' },
    { label: 'CRA', q: 'CRA' },
    { label: 'AI Act', q: 'AI Act' },
    { label: 'NIS2 / KSC', q: 'NIS2' },
    { label: 'DORA', q: 'DORA' },
    { label: 'CSRD / ESG', q: 'CSRD' },
    { label: 'MiCA', q: 'MiCA' },
    { label: 'F-gazy', q: 'F-gazy' },
    { label: 'Maszyny', q: 'Maszynowe' },
  ];
  function getRecentSearches() {
    try {
      const arr = JSON.parse(localStorage.getItem(RECENT_Q_KEY) || '[]');
      return Array.isArray(arr) ? arr.filter(x => typeof x === 'string' && x.trim().length >= 2).slice(0, 5) : [];
    } catch { return []; }
  }
  function pushRecentSearch(q) {
    const clean = String(q || '').trim().slice(0, 64);
    if (clean.length < 2) return;
    const prev = getRecentSearches().filter(x => x.toLowerCase() !== clean.toLowerCase());
    try { localStorage.setItem(RECENT_Q_KEY, JSON.stringify([clean, ...prev].slice(0, 5))); } catch {}
  }
  function clearRecentSearches() {
    try { localStorage.removeItem(RECENT_Q_KEY); } catch {}
  }
  function itemSourceLabel(it, compact = false) {
    if (it.kind === 'eu') return compact ? 'UE' : 'Unia Europejska';
    if (it.kind === 'sec') {
      const fi = secActFormInfo(it.raw);
      return compact ? fi.badge : fi.full;
    }
    if (it.kind === 'hys') return compact ? 'Konsultacje KE' : 'KE · Have Your Say';
    if (it.kind === 'wp') return compact ? 'Wykaz RM' : 'Rząd · Wykaz RM';
    if (it.kind === 'sejm') return 'Sejm RP';
    if (it.kind === 'min') return compact ? (it.raw?.org || 'Resort PL') : `Resort PL · ${it.raw?.org || 'projekt'}`;
    if (it.kind === 'guid') return compact ? `Wytyczne ${it.raw?.org || 'UE'}` : `Wytyczne UE · ${it.raw?.org || 'agencja'}`;
    return 'Rejestr';
  }
  function itemSourceCls(it) {
    return (it.kind === 'eu' || it.kind === 'sec' || it.kind === 'guid' || it.kind === 'hys') ? 'eu' : 'pl';
  }
  function renderConceptBanner(concept, compact = false) {
    if (!concept) return '';
    const byUid = u => {
      const idx = uidToIdx.get(u);
      return idx != null ? ALL[idx] : null;
    };
    const primaryItem = (concept.primaryUids || []).map(byUid).find(Boolean) || null;
    const plCandidates = [...(concept.primaryUids || []), ...(concept.relatedUids || [])];
    const plItem = plCandidates.filter(u => u.startsWith('sejm:') || u.startsWith('wp:')).map(byUid).find(Boolean) || null;
    const docIdxArr = conceptDocSets.get(concept.id);
    let l2Count = 0;
    if (docIdxArr) {
      for (let i = 0; i < docIdxArr.length; i++) {
        if (ALL[docIdxArr[i]]?.kind === 'sec') l2Count++;
      }
    }
    const radarMeta = concept.radar ? RADAR_DEFS[concept.radar] : null;
    if (compact) {
      return `<div class="dd-concept">
        <div class="dd-concept-l">
          <span class="dd-concept-k">Pakiet</span>
          <strong>${esc(concept.label)}</strong>
        </div>
        <div class="dd-concept-links">
          ${primaryItem ? `<a href="${esc(primaryItem.href)}" ${primaryItem.ext ? 'target="_blank" rel="noopener"' : ''}>${esc(primaryItem.code)}</a>` : ''}
          ${plItem && plItem.uid !== primaryItem?.uid ? `<a href="${esc(plItem.href)}">${esc(plItem.code)}</a>` : ''}
          ${radarMeta ? `<a href="#/radar/${esc(concept.radar)}">Radar →</a>` : ''}
        </div>
      </div>`;
    }
    return `<div class="concept-banner">
      <div class="concept-banner-main">
        <span class="concept-banner-eyebrow">Pakiet regulacyjny UE ↔ PL</span>
        <div class="concept-banner-title">${esc(concept.label)}</div>
        <div class="concept-banner-meta">
          ${primaryItem ? `<span>Akt bazowy: <a href="${esc(primaryItem.href)}" ${primaryItem.ext ? 'target="_blank" rel="noopener"' : ''}>${esc(primaryItem.code)}</a></span>` : ''}
          ${plItem && plItem.uid !== primaryItem?.uid ? `<span>Polska: <a href="${esc(plItem.href)}">${esc(plItem.code)}</a></span>` : ''}
          ${l2Count ? `<span>Akty wyk./del.: <b>${l2Count}</b></span>` : ''}
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        ${primaryItem ? `<a class="btn sm" href="${esc(primaryItem.href)}" ${primaryItem.ext ? 'target="_blank" rel="noopener"' : ''}>Otwórz akt główny</a>` : ''}
        ${radarMeta ? `<a class="btn dark sm" href="#/radar/${esc(concept.radar)}">Radar: ${esc(radarMeta.shortTitle)} →</a>` : ''}
      </div>
    </div>`;
  }

  function renderBreadcrumbs(items, rightHtml = '') {
    const trail = (items || []).map((it, idx) => {
      const isLast = idx === items.length - 1;
      const part = (!isLast && it.href)
        ? `<a href="${esc(it.href)}">${esc(it.label)}</a>`
        : `<span class="bc-cur">${esc(it.label)}</span>`;
      return idx > 0 ? `<span class="bc-sep" aria-hidden="true">›</span>${part}` : part;
    }).join('');
    return `<nav class="breadcrumbs no-print" aria-label="Ścieżka nawigacji"><div class="bc-trail">${trail}</div>${rightHtml ? `<div>${rightHtml}</div>` : ''}</nav>`;
  }

  function renderTimeSubnav(active) {
    return `<div class="subnav-bar" role="navigation" aria-label="Widoki terminów">
      <a href="#/kalendarz" class="${active === 'kalendarz' ? 'on' : ''}">Terminy</a>
      <a href="#/konsultacje" class="${active === 'konsultacje' ? 'on' : ''}">Konsultacje KE</a>
      <a href="#/opoznienia" class="${active === 'opoznienia' ? 'on' : ''}">Opóźnienia i TSUE</a>
    </div>`;
  }

  function renderSignalCards(list, { expanded = false, openId = '' } = {}) {
    if (!list || !list.length) return '';
    return `<div class="sig-list">${list.map(sig => {
      const sev = sig.severity || 'info';
      const tagCls = sev === 'critical' ? 'red' : (sev === 'warn' ? 'rev' : '');
      const isOpen = expanded || (openId && sig.id === openId);
      return `<details class="sig-acc ${esc(sev)}" data-sig-id="${esc(sig.id || '')}" ${isOpen ? 'open' : ''}>
        <summary>
          <span class="sig-sum-left">
            <span class="sig-dot" aria-hidden="true"></span>
            <span class="ltag ${tagCls}">${esc(sig.tag || 'Sygnał')}</span>
            <span class="sig-sum-title">${esc(sig.title)}</span>
          </span>
          <span class="sig-sum-right">
            <span class="mono xs muted">${fmt(sig.date)}</span>
            <span class="sig-chev" aria-hidden="true"></span>
          </span>
        </summary>
        <div class="sig-acc-body">
          <p>${esc(sig.summary)}</p>
          ${sig.action ? `<div class="sig-acc-note"><b>Co warto zrobić:</b> ${esc(sig.action)}</div>` : ''}
          <div class="sig-links">
            ${(sig.sources || []).map(src => `<a class="ext-link" href="${esc(src.url)}" target="_blank" rel="noopener">${esc(src.label)} ${ICO_EXT}</a>`).join('')}
            ${sig.checked ? `<span class="mono xs muted">Zweryfikowano: ${fmt(sig.checked)}</span>` : ''}
          </div>
        </div>
      </details>`;
    }).join('')}</div>`;
  }
  function renderSignalsForUid(uid) {
    const hits = (D.signals || []).filter(s => (s.targets || []).includes(uid));
    return renderSignalCards(hits, { expanded: true });
  }

  /* ---------- Session UTM Attribution, Cookieless Analytics & Contact Form (Web3Forms -> operator inbox) ---------- */
  const ATTR_KEY = 'signa_attr_v1';
  const LEAD_STORE_KEY = 'signa_leads_v1';
  const CONTACT_AREAS = ['Przemysł & Produkt', 'Cyber & AI', 'ESG & Energia', 'Finanse', 'Cały serwis'];

  function captureAttribution() {
    let saved = {};
    try { saved = JSON.parse((typeof sessionStorage !== 'undefined' && sessionStorage.getItem(ATTR_KEY)) || '{}') || {}; } catch {}
    const out = { ...saved };
    try {
      const searchStr = (typeof location !== 'undefined' && location.search) ? location.search : '';
      const hashQ = (typeof location !== 'undefined' && location.hash && location.hash.includes('?')) ? location.hash.slice(location.hash.indexOf('?')) : '';
      for (const qs of [searchStr, hashQ]) {
        if (!qs) continue;
        const p = new URLSearchParams(qs);
        for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'ref']) {
          const v = (p.get(k) || '').trim().slice(0, 80);
          if (v) out[k] = v;
        }
      }
      if (!out.referrer && typeof document !== 'undefined' && document.referrer) {
        try {
          const refHost = new URL(document.referrer).hostname.replace(/^www\./, '');
          const curHost = (typeof location !== 'undefined' && location.hostname) ? location.hostname.replace(/^www\./, '') : '';
          if (refHost && refHost !== curHost) out.referrer = refHost;
        } catch {}
      }
      if (!out.landingHash && typeof location !== 'undefined') out.landingHash = location.hash || '#/';
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(ATTR_KEY, JSON.stringify(out));
    } catch {}
    return out;
  }
  const SESSION_ATTR = captureAttribution();

  function formatAttribution() {
    const a = captureAttribution();
    const parts = [a.utm_source, a.utm_medium, a.utm_campaign, a.utm_content, a.ref ? `ref=${a.ref}` : ''].filter(Boolean);
    const refPart = a.referrer ? `referrer: ${a.referrer}` : '';
    if (parts.length && refPart) return `${parts.join(' / ')} (${refPart})`;
    if (parts.length) return parts.join(' / ');
    if (refPart) return refPart;
    return 'wejście bezpośrednie';
  }

  function trackEvent(name, data) {
    try {
      if (typeof window !== 'undefined' && window.umami && typeof window.umami.track === 'function') {
        window.umami.track(name, data || undefined);
      }
    } catch {}
  }

  const ACCESS_UNLOCKED_KEY = 'signa_access_unlocked_v1';
  const VIEWED_DOCS_KEY = 'signa_viewed_docs_v1';
  const FREE_DOC_LIMIT = 4;
  const TEAM_BYPASS_TOKEN = 'signa-team';
  const DOC_ROUTES = new Set(['eu', 'akt', 'wp', 'sejm', 'hys', 'min', 'wytyczne']);
  let pendingAccessUnlockCb = null;
  let hasInitialPageTracked = false;

  function isAccessUnlocked() {
    try { return localStorage.getItem(ACCESS_UNLOCKED_KEY) === '1'; } catch { return false; }
  }
  function unlockAccess() {
    try { localStorage.setItem(ACCESS_UNLOCKED_KEY, '1'); } catch {}
  }
  function getViewedDocs() {
    try {
      const raw = JSON.parse(localStorage.getItem(VIEWED_DOCS_KEY) || '[]');
      return Array.isArray(raw) ? raw.filter(x => typeof x === 'string' && x) : [];
    } catch { return []; }
  }
  function recordViewedDoc(docKey) {
    if (!docKey) return;
    try {
      const prev = getViewedDocs();
      if (!prev.includes(docKey)) {
        localStorage.setItem(VIEWED_DOCS_KEY, JSON.stringify([...prev, docKey].slice(0, 50)));
      }
    } catch {}
  }
  function processAccessParam() {
    try {
      if (typeof location === 'undefined') return;
      const searchParams = new URLSearchParams(location.search || '');
      let token = searchParams.get('dostep') || '';
      let fromHash = false;
      const rawHash = location.hash || '';
      const qIdx = rawHash.indexOf('?');
      let hashParams = null;
      if (!token && qIdx >= 0) {
        hashParams = new URLSearchParams(rawHash.slice(qIdx + 1));
        token = hashParams.get('dostep') || '';
        if (token) fromHash = true;
      }
      if (!token) return;
      const norm = token.trim().toLowerCase();
      if (norm === TEAM_BYPASS_TOKEN) {
        unlockAccess();
      } else if (norm === 'reset') {
        localStorage.removeItem(ACCESS_UNLOCKED_KEY);
        localStorage.removeItem(VIEWED_DOCS_KEY);
      } else {
        return;
      }
      // Strip ?dostep=... silently from URL so sharing/copying the bar never leaks the team link
      if (typeof history !== 'undefined' && typeof history.replaceState === 'function') {
        if (!fromHash) {
          searchParams.delete('dostep');
          const qs = searchParams.toString();
          const cleanUrl = `${location.pathname}${qs ? '?' + qs : ''}${rawHash}`;
          history.replaceState(null, '', cleanUrl);
        } else if (hashParams) {
          hashParams.delete('dostep');
          const hq = hashParams.toString();
          const cleanHash = rawHash.slice(0, qIdx) + (hq ? '?' + hq : '');
          history.replaceState(null, '', `${location.pathname}${location.search}${cleanHash}`);
        }
      }
    } catch {}
  }

  function trackVirtualPage(routePath) {
    try {
      if (typeof window !== 'undefined' && window.goatcounter && typeof window.goatcounter.count === 'function') {
        window.goatcounter.count({ path: routePath || '/' });
      }
      if (hasInitialPageTracked && typeof window !== 'undefined' && window.umami && typeof window.umami.track === 'function') {
        window.umami.track(props => ({ ...props, url: routePath || '/', title: document.title }));
      }
      hasInitialPageTracked = true;
    } catch {}
  }

  function renderContactFormHtml({ idPrefix = 'cf', sourceLabel = 'Serwis', defaultArea = 'Cały serwis', defaultNote = '', context = '', compact = false } = {}) {
    const activeArea = CONTACT_AREAS.includes(defaultArea) ? defaultArea : 'Cały serwis';
    const uidAttr = esc(idPrefix);
    return `<form class="contact-form ${compact ? 'compact' : ''}" id="${uidAttr}-form" onsubmit="event.preventDefault();window.__submitContact(this)" novalidate>
      <input type="checkbox" name="botcheck" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px;opacity:0;pointer-events:none" aria-hidden="true">
      <input type="hidden" name="source" value="${esc(sourceLabel)}">
      <input type="hidden" name="context" value="${esc(context)}">
      <input type="hidden" name="area" value="${esc(activeArea)}">

      <div class="cf-grid">
        <div class="cf-field">
          <label class="cf-lbl" for="${uidAttr}-email">E-mail <span class="cf-req">*</span></label>
          <input class="cf-input" id="${uidAttr}-email" name="email" type="email" required autocomplete="email" placeholder="imie@firma.pl">
        </div>
        <div class="cf-field">
          <label class="cf-lbl" for="${uidAttr}-name">Imię lub firma <span class="cf-opt">(opcjonalnie)</span></label>
          <input class="cf-input" id="${uidAttr}-name" name="name" type="text" autocomplete="name" placeholder="Np. Anna, dział compliance">
        </div>
      </div>

      <div class="cf-field">
        <span class="cf-lbl">Obszar regulacji</span>
        <div class="cf-pills" role="group" aria-label="Wybierz obszar regulacji">
          ${CONTACT_AREAS.map(a => `<button type="button" class="cf-pill ${a === activeArea ? 'on' : ''}" data-area="${esc(a)}" onclick="window.__pickContactArea(this)">${esc(a)}</button>`).join('')}
        </div>
      </div>

      <div class="cf-field">
        <label class="cf-lbl" for="${uidAttr}-msg">Zostaw wiadomość <span class="cf-opt">(opcjonalnie)</span></label>
        <textarea class="cf-textarea" id="${uidAttr}-msg" name="message" rows="${compact ? 2 : 3}" placeholder="Np. interesuje mnie PPWR, testy dla zespołu albo krótki feedback">${esc(defaultNote)}</textarea>
      </div>

      <label class="cf-consent">
        <input type="checkbox" name="consent" required>
        <span>Zgadzam się na kontakt e-mail oraz przesyłanie alertów i informacji o ${esc(CFG.brand || 'Signa')} (art. 398 PKE · <a href="#/zrodla?sekcja=rodo">Prywatność</a>).</span>
      </label>

      <div class="cf-foot">
        <button type="submit" class="btn dark cf-submit" data-orig="Wyślij wiadomość →">Wyślij wiadomość →</button>
      </div>
      <div class="cf-status hide" data-contact-msg role="status" aria-live="polite"></div>
    </form>`;
  }

  window.__pickContactArea = btn => {
    const form = btn?.closest('form');
    if (!form) return;
    const val = btn.dataset.area || 'Cały serwis';
    const inp = form.querySelector('input[name="area"]');
    if (inp) inp.value = val;
    form.querySelectorAll('.cf-pill').forEach(b => b.classList.toggle('on', b === btn));
  };

  async function handleContactSubmit(form) {
    if (!form) return;
    if (form.querySelector('input[name="botcheck"]')?.checked) return;
    const email = (form.querySelector('input[name="email"]')?.value || '').trim();
    const name = (form.querySelector('input[name="name"]')?.value || '').trim();
    const area = (form.querySelector('input[name="area"]')?.value || 'Cały serwis').trim();
    const message = (form.querySelector('textarea[name="message"]')?.value || '').trim();
    const source = (form.querySelector('input[name="source"]')?.value || 'Serwis').trim();
    const context = (form.querySelector('input[name="context"]')?.value || '').trim();
    const consent = !!form.querySelector('input[name="consent"]')?.checked;
    const msgEl = form.querySelector('[data-contact-msg]');
    const submitBtn = form.querySelector('button[type="submit"]');
    const origBtnText = submitBtn?.dataset.orig || 'Wyślij wiadomość →';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (msgEl) { msgEl.className = 'cf-status err'; msgEl.textContent = 'Podaj poprawny adres e-mail.'; }
      form.querySelector('input[name="email"]')?.focus();
      return;
    }
    if (!consent) {
      if (msgEl) { msgEl.className = 'cf-status err'; msgEl.textContent = 'Zaznacz zgodę na kontakt e-mail, aby wysłać wiadomość.'; }
      return;
    }

    const attrStr = formatAttribution();
    const attrObj = captureAttribution();
    const createdAt = new Date().toISOString();
    const payload = { email, name, area, message, source, context, attrStr, createdAt };
    try {
      const prev = JSON.parse(localStorage.getItem(LEAD_STORE_KEY) || '[]');
      localStorage.setItem(LEAD_STORE_KEY, JSON.stringify([payload, ...(Array.isArray(prev) ? prev : [])].slice(0, 10)));
    } catch {}

    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Wysyłanie…'; }
    if (msgEl) { msgEl.className = 'cf-status'; msgEl.textContent = 'Wysyłam zgłoszenie…'; }

    let remoteOk = false;
    let timedOut = false;
    const provider = CFG.alertsProvider || {};
    const webhook = provider.webhookUrl;
    if (webhook) {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => { timedOut = true; ctrl.abort(); }, 10000) : null;
      try {
        const isWeb3 = provider.type === 'web3forms' || /web3forms\.com/i.test(webhook);
        const subjPrefix = context ? `Signa — korekta (${context})` : `Signa — zainteresowanie (${area}${name ? ' · ' + name : ''})`;
        const bodyObj = isWeb3 ? {
          access_key: provider.accessKey || '',
          subject: subjPrefix,
          from_name: 'Signa Kontakt',
          replyto: email,
          email,
          imie_lub_firma: name || '(nie podano)',
          obszar: area,
          wiadomosc: message || '(zostawiono sam kontakt e-mail)',
          kampania_utm: attrStr,
          miejsce_formularza: source,
          kontekst_karty: context || '—',
          strona: typeof location !== 'undefined' ? location.href : '',
          zgoda_RODO_PKE: 'TAK (art. 398 PKE / art. 6 ust. 1 lit. a RODO)',
          data_zgloszenia: createdAt,
        } : {
          email, name, area, message, source, context, kampania_utm: attrStr, createdAt,
        };
        const res = await fetch(webhook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          signal: ctrl?.signal,
          body: JSON.stringify(bodyObj),
        });
        const j = await res.json().catch(() => null);
        remoteOk = res.ok && (!j || j.success === true || j.success === 'true' || j.ok === true);
      } catch {}
      finally { if (timer) clearTimeout(timer); }
    }

    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = remoteOk ? 'Wysłano ✓' : origBtnText; }
    if (remoteOk) {
      unlockAccess();
      trackEvent('contact_submit', { area, source, campaign: attrObj.utm_campaign || attrObj.utm_source || 'direct' });
    }
    const unlockCb = (remoteOk && form.closest && form.closest('#contact-modal') && typeof pendingAccessUnlockCb === 'function')
      ? pendingAccessUnlockCb
      : null;
    if (msgEl) {
      if (remoteOk) {
        msgEl.className = 'cf-status ok';
        msgEl.innerHTML = unlockCb
          ? `Dziękujemy! Pełny dostęp został odblokowany dla <b>${esc(email)}</b> — realizuję akcję…`
          : `Dziękujemy! Zgłoszenie dla <b>${esc(email)}</b> trafiło bezpośrednio do twórców Signa — odezwiemy się wkrótce.`;
        const emailInp = form.querySelector('input[name="email"]');
        const nameInp = form.querySelector('input[name="name"]');
        const textInp = form.querySelector('textarea[name="message"]');
        if (emailInp) emailInp.value = '';
        if (nameInp) nameInp.value = '';
        if (textInp) textInp.value = '';
      } else {
        msgEl.className = 'cf-status warn';
        msgEl.textContent = timedOut
          ? 'Bramka wysyłki nie odpowiedziała w 10 s — spróbuj ponownie za chwilę.'
          : 'Nie udało się teraz połączyć z serwerem wysyłki — spróbuj ponownie za chwilę.';
      }
    }
    if (unlockCb) {
      pendingAccessUnlockCb = null;
      setTimeout(() => {
        closeContactModal();
        try { unlockCb(); } catch {}
      }, 900);
    }
  }

  function openContactModal(opts = {}) {
    const ov = $('#contact-overlay');
    const mod = $('#contact-modal');
    const body = $('#contact-modal-body');
    const titleEl = $('#contact-modal-title');
    const subEl = $('#contact-modal-sub');
    if (!ov || !mod || !body) return;
    const isFix = opts.mode === 'correction';
    const isAccess = opts.mode === 'access';
    pendingAccessUnlockCb = (isAccess && typeof opts.onUnlock === 'function') ? opts.onUnlock : null;
    if (titleEl) {
      titleEl.textContent = opts.title || (isFix ? 'Zgłoś korektę danych' : (isAccess ? 'Odblokuj pełny dostęp' : 'Porozmawiajmy o Signa'));
    }
    if (subEl) {
      subEl.textContent = opts.sub || (isFix
        ? 'Wskaż nieścisłość w etapach, datach lub linkach — sprawdzimy i poprawimy bazę.'
        : (isAccess
          ? 'Aby zobaczyć pełną listę spraw i otrzymywać alerty, wypełnij krótki formularz.'
          : 'Zostaw kontakt — odezwiemy się bezpośrednio w sprawie dostępu, alertów lub konkretnego sektora.'));
    }
    body.innerHTML = renderContactFormHtml({
      idPrefix: 'modal-c',
      sourceLabel: opts.source || (isFix ? 'Zgłoszenie korekty' : (isAccess ? 'Pokaż więcej (bramka dostępu)' : 'Okno kontaktowe')),
      defaultArea: opts.area || 'Cały serwis',
      defaultNote: opts.note || '',
      context: opts.context || '',
      compact: true,
    });
    ov.classList.add('open');
    mod.classList.add('open');
    trackEvent(isAccess ? 'access_gate_open' : 'contact_modal_open', { source: opts.source || 'modal', area: opts.area || 'Cały serwis' });
    setTimeout(() => body.querySelector('input[name="email"]')?.focus(), 50);
  }
  function closeContactModal() {
    pendingAccessUnlockCb = null;
    $('#contact-overlay')?.classList.remove('open');
    $('#contact-modal')?.classList.remove('open');
  }
  window.__openContactModal = opts => openContactModal(opts || {});
  window.__closeContactModal = () => closeContactModal();
  window.__submitContact = form => handleContactSubmit(form);

  async function handleAlertSubmit(form, scopeLabel) {
    const email = (form.querySelector('input[type="email"]')?.value || '').trim();
    const consent = !!form.querySelector('input[type="checkbox"]')?.checked;
    const freq = (form.querySelector('select[name="freq"]')?.value || '').trim();
    const msgEl = form.querySelector('.alert-msg');
    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn && !submitBtn.dataset.orig) submitBtn.dataset.orig = submitBtn.textContent.trim();
    const origBtnText = submitBtn?.dataset.orig || 'Zapisz na alerty';
    if (!email || !consent) {
      if (msgEl) { msgEl.classList.remove('hide'); msgEl.style.color = 'var(--red)'; msgEl.textContent = 'Podaj służbowy adres e-mail i zaznacz zgodę na kontakt.'; }
      return;
    }
    const scope = scopeLabel || 'Watchlista własna';
    const briefSlug = scope === 'Przemysł & Produkt' ? 'przemysl'
      : (scope === 'Cyber & Produkty Cyfrowe' ? 'cyber'
      : (scope === 'ESG & Energia' ? 'esg'
      : (scope === 'Finanse & Płatności' ? 'finanse' : 'watch')));
    const attrStr = formatAttribution();
    const attrObj = captureAttribution();
    const payload = {
      email,
      scope,
      freq: freq || 'Raz w tygodniu',
      watched: watchlist.slice(0, 20),
      consentPkeRodo: true,
      createdAt: new Date().toISOString(),
    };
    alertSubs = [payload, ...alertSubs.filter(x => !(x.email === email && x.scope === scope))].slice(0, 15);
    try { localStorage.setItem(ALERT_STORE_KEY, JSON.stringify(alertSubs)); } catch {}

    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Wysyłanie…'; }
    if (msgEl) { msgEl.classList.remove('hide'); msgEl.style.color = 'var(--muted)'; msgEl.textContent = 'Przekazuję zgłoszenie do systemu alertów Signa…'; }

    let remoteOk = false;
    let timedOut = false;
    const provider = CFG.alertsProvider || {};
    const webhook = provider.webhookUrl;
    if (webhook) {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => { timedOut = true; ctrl.abort(); }, 10000) : null;
      try {
        const watchedTxt = watchlist.length ? watchlist.slice(0, 20).join(', ') : '(domyślny pakiet sektora)';
        const isWeb3 = provider.type === 'web3forms' || /web3forms\.com/i.test(webhook);
        const isFormspree = provider.type === 'formspree' || /formspree\.io/i.test(webhook);
        const bodyObj = isWeb3 ? {
          access_key: provider.accessKey || '',
          subject: `Signa — nowe zgłoszenie alertów (${scope})`,
          from_name: 'Signa Alerty',
          replyto: email,
          email,
          zakres: scope,
          czestotliwosc: payload.freq,
          obserwowane: watchedTxt,
          kampania_utm: attrStr,
          zgoda_RODO_PKE: 'TAK (art. 398 PKE / art. 6 ust. 1 lit. a RODO)',
          zrodlo: location.href,
          data_zgloszenia: payload.createdAt,
        } : (isFormspree ? {
          email,
          _subject: `Signa — nowe zgłoszenie alertów (${scope})`,
          zakres: scope,
          czestotliwosc: payload.freq,
          obserwowane: watchedTxt,
          kampania_utm: attrStr,
          zgoda_RODO_PKE: 'TAK (art. 398 PKE / art. 6 ust. 1 lit. a RODO)',
          zrodlo: location.href,
          data_zgloszenia: payload.createdAt,
        } : {
          email,
          _replyto: email,
          _subject: `Signa — nowe zgłoszenie alertów (${scope})`,
          _template: 'table',
          _captcha: 'false',
          zakres: scope,
          czestotliwosc: payload.freq,
          obserwowane: watchedTxt,
          kampania_utm: attrStr,
          zgoda_RODO_PKE: 'TAK (art. 398 PKE / art. 6 ust. 1 lit. a RODO)',
          zrodlo: location.href,
          data_zgloszenia: payload.createdAt,
        });
        const res = await fetch(webhook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          signal: ctrl?.signal,
          body: JSON.stringify(bodyObj),
        });
        const j = await res.json().catch(() => null);
        remoteOk = res.ok && (!j || j.success === true || j.success === 'true' || j.ok === true);
      } catch {}
      finally {
        if (timer) clearTimeout(timer);
      }
    }
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = remoteOk ? 'Zapisano ✓' : origBtnText; }
    if (remoteOk) {
      unlockAccess();
      trackEvent('alert_submit', { scope, campaign: attrObj.utm_campaign || attrObj.utm_source || 'direct' });
    }
    if (msgEl) {
      msgEl.classList.remove('hide');
      if (remoteOk) {
        msgEl.style.color = 'var(--green)';
        msgEl.innerHTML = `Zapisano na alerty dla <b>${esc(email)}</b> (${esc(scope)}${freq ? ', ' + esc(freq.toLowerCase()) : ''}). Możesz też od razu otworzyć <a class="ext-link" href="#/brief/${encodeURIComponent(briefSlug)}">PDF →</a>`;
      } else {
        msgEl.style.color = '#B45309';
        const reason = timedOut ? 'Bramka wysyłki nie odpowiedziała w 10 s' : 'Nie udało się teraz połączyć z serwerem wysyłki';
        msgEl.innerHTML = `${reason} (kopia zgłoszenia została zapisana w przeglądarce). Spróbuj ponownie za chwilę albo otwórz <a class="ext-link" href="#kontakt" onclick="event.preventDefault();window.__openContactModal({source:'Alerty fallback'})">formularz kontaktowy →</a>.`;
      }
    }
  }

  /* ---------- Bilingual Search Engine (PL + EN across ALL records, Word-Boundary & Synonym Aware) ---------- */
  const searchState = { q: '', topic: '', scope: 'all', stage: '', actType: '', year: '', sort: 'newest', org: '', dg: '', limit: 25 };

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

  function rxEscape(s) { return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  const STRICT_ACRONYMS = new Set([
    'rop', 'epr', 'cra', 'dora', 'ai', 'ksc', 'cbam', 'eudr', 'espr', 'reach', 'clp',
    'ied', 'nis', 'nis2', 'dsa', 'dma', 'cer', 'csrd', 'csddd', 'cs3d', 'epbd', 'ehds',
    'cea', 'vat', 'cit', 'pit', 'oze', 'bdo', 'kpo', 'tk', 'ue', 'ke', 'pe', 'rm',
    'gpsr', 'pld', 'cpr', 'nzia', 'crma', 'elv', 'r2r', 'dpp', 'drs', 'ods', 'cve',
    'sbom', 'eudi', 'aml', 'amlr', 'amla', 'psd3', 'psr', 'crr3', 'crd6', 'fida', 'mica',
    'ets', 'ets2', 'eed', 'esg',
  ]);
  const LEGAL_STOP_WORDS = new Set([
    'rozporzadzenie', 'rozporzadzenia', 'rozporzadzeniu', 'dyrektywa', 'dyrektywy', 'dyrektywie',
    'decyzja', 'decyzji', 'projekt', 'projekty', 'projektu', 'ustawa', 'ustawy', 'ustawie', 'ustaw',
    'uchwala', 'uchwaly', 'zmiana', 'zmianie', 'zmieniajace', 'zmieniajaca', 'sprawie', 'niektorych',
    'innych', 'parlamentu', 'europejskiego', 'rady', 'komisji', 'realizacji', 'realizacja', 'realizacje',
    'artykul', 'artykulu', 'art', 'drogowym', 'drogowego', 'droga', 'drogi', 'macedonia', 'macedonii',
    'regulation', 'directive', 'decision', 'proposal', 'amending', 'concerning', 'parliament', 'council', 'commission',
  ]);
  const AMEND_CLAUSE_RX = /\s(?:zmieniajac\w*|o zmianie|uchylajac\w*|amending|repealing)\s/;
  const PL_OSC_SUFFIXES = ['osciami', 'osciach', 'osciom', 'oscia', 'osci', 'osc'];
  const PL_SUFFIXES = [
    'iami', 'iach', 'iego', 'iemu', 'nymi', 'nych', 'nego', 'nemu',
    'owych', 'owymi', 'owego', 'owemu', 'owej', 'owym',
    'acji', 'acje', 'acja', 'enia', 'eniu', 'enie', 'ami', 'ach', 'owi',
    'owe', 'owy', 'owa',
    'ych', 'ego', 'emu', 'ich', 'ow', 'om', 'em', 'ej', 'im', 'ym', 'ch', 'ie', 'ii', 'ia', 'iu',
    'ek', 'ka', 'ki', 'ku', 'y', 'i', 'a', 'e', 'o', 'u',
  ];
  function plStem(tok) {
    if (!/^[a-z]{5,}$/.test(tok) || STRICT_ACRONYMS.has(tok)) return '';
    for (const suf of PL_OSC_SUFFIXES) {
      if (tok.endsWith(suf) && tok.length - suf.length >= 3) {
        return tok.slice(0, tok.length - suf.length) + 'osc';
      }
    }
    for (const suf of PL_SUFFIXES) {
      if (tok.endsWith(suf) && tok.length - suf.length >= 4) {
        return tok.slice(0, tok.length - suf.length);
      }
    }
    return '';
  }
  function enStem(tok) {
    if (!/^[a-z]{5,}$/.test(tok) || STRICT_ACRONYMS.has(tok)) return '';
    if (tok.endsWith('ies') && tok.length >= 6) return tok.slice(0, -3);
    if (/[bcdfghjklmnpqrstvwxz]y$/.test(tok) && tok.length >= 6) return tok.slice(0, -1);
    if (tok.endsWith('ing') && tok.length >= 7) return tok.slice(0, -3);
    if (tok.endsWith('es') && tok.length >= 6) return tok.slice(0, -2);
    if (tok.endsWith('s') && !tok.endsWith('ss') && tok.length >= 5) return tok.slice(0, -1);
    return '';
  }

  function compileSynTerm(term) {
    if (!term) return null;
    if (/\d|\//.test(term)) {
      return { kind: 2, raw: term, pad: ` ${term.replace(/[/.\-]+/g, ' ')}` };
    }
    if (STRICT_ACRONYMS.has(term)) {
      return { kind: 1, pad: ` ${term} ` };
    }
    return { kind: 1, pad: ` ${term}` };
  }

  function makeTokenSpec(tok) {
    const isCodeLike = /\d/.test(tok);
    const isStrictAcr = STRICT_ACRONYMS.has(tok);
    const hasHyphen = !isCodeLike && tok.includes('-');
    const compact = tok.replace(/[^a-z0-9]/g, '');
    const tokSpaced = tok.replace(/[/.\-]+/g, ' ').trim();
    const stem = !isCodeLike && !isStrictAcr && !hasHyphen ? plStem(tok) : '';
    const estem = !isCodeLike && !isStrictAcr && !hasHyphen ? enStem(tok) : '';
    const syns = SEARCH_SYNONYMS[tok] || (hasHyphen ? (SEARCH_SYNONYMS[compact] || SEARCH_SYNONYMS[tokSpaced] || null) : null);
    const synsPre = syns ? syns.map(compileSynTerm).filter(Boolean) : null;
    return {
      tok, isCodeLike, isStrictAcr, hasHyphen, stem, estem, syns, synsPre, compact, tokSpaced,
      padExact: ` ${tok} `,
      padPref: ` ${tok}`,
      padCompactExact: (hasHyphen && compact.length >= 3) ? ` ${compact} ` : '',
      padCompactPref: (hasHyphen && compact.length >= 3) ? ` ${compact}` : '',
      padSpacedExact: tokSpaced ? ` ${tokSpaced} ` : '',
      padSpacedPref: tokSpaced ? ` ${tokSpaced}` : '',
      padStem: stem ? ` ${stem}` : '',
      padEstem: (estem && estem !== stem) ? ` ${estem}` : '',
    };
  }

  function matchSynsPre(synsPre, padStr, rawStr) {
    for (let i = 0; i < synsPre.length; i++) {
      const s = synsPre[i];
      if (s.kind === 2) {
        if ((rawStr && rawStr.includes(s.raw)) || (padStr && padStr.includes(s.pad))) return true;
      } else if (padStr && padStr.includes(s.pad)) {
        return true;
      }
    }
    return false;
  }

  // Returns tier: 4=exact word, 3=word-start prefix / code, 2=stem, 1=synonym, 0=no match
  function matchSpecIn(spec, padStr, rawStr, codeCompact) {
    if (!padStr && !rawStr) return 0;
    const { tok, isCodeLike, isStrictAcr, hasHyphen, synsPre, compact, padExact, padPref, padCompactExact, padCompactPref, padSpacedExact, padSpacedPref, padStem, padEstem } = spec;
    if (isCodeLike) {
      if (padStr && padSpacedExact && padStr.includes(padSpacedExact)) return 4;
      if (rawStr && rawStr.includes(tok)) return 3;
      if (codeCompact && compact.length >= 3 && codeCompact.includes(compact)) return 3;
      if (padStr && padSpacedPref && padStr.includes(padSpacedPref)) return 3;
      if (synsPre && matchSynsPre(synsPre, padStr, rawStr)) return 1;
      return 0;
    }
    if (isStrictAcr) {
      if (padStr && padStr.includes(padExact)) return 4;
      if (synsPre && matchSynsPre(synsPre, padStr, rawStr)) return 1;
      return 0;
    }
    if (hasHyphen) {
      if (padStr && padSpacedExact && padStr.includes(padSpacedExact)) return 4;
      if (padStr && padCompactExact && padStr.includes(padCompactExact)) return 4;
      if (rawStr && rawStr.includes(tok)) return 3;
      if (padStr && padCompactPref && padStr.includes(padCompactPref)) return 3;
      if (padStr && padSpacedPref && padStr.includes(padSpacedPref)) return 3;
      if (synsPre && matchSynsPre(synsPre, padStr, rawStr)) return 1;
      return 0;
    }
    if (padStr) {
      if (padStr.includes(padExact)) return 4;
      if (padStr.includes(padPref)) return 3;
      if (padStem && padStr.includes(padStem)) return 2;
      if (padEstem && padStr.includes(padEstem)) return 2;
    }
    if (synsPre && matchSynsPre(synsPre, padStr, rawStr)) return 1;
    return 0;
  }

  function isStopOnlyTitleHit(tok, padTitle, padTitleEn) {
    if (!tok || tok.length < 2 || tok.length > 4 || !/^[a-z]+$/.test(tok) || STRICT_ACRONYMS.has(tok)) return false;
    const needle = ` ${tok}`;
    let matchedAny = false;
    for (const hay of [padTitle, padTitleEn]) {
      if (!hay) continue;
      let pos = 0;
      while ((pos = hay.indexOf(needle, pos)) !== -1) {
        const ws = pos + 1;
        let we = ws + tok.length;
        while (we < hay.length && hay[we] !== ' ') we++;
        const word = hay.slice(ws, we);
        matchedAny = true;
        if (!LEGAL_STOP_WORDS.has(word)) return false;
        pos = we;
      }
    }
    return matchedAny;
  }

  function matchConceptsForQuery(nq, tokens) {
    if (!nq || nq.length < 2) return [];
    const nqClean = nq.replace(/[/.\-]+/g, ' ').replace(/\s+/g, ' ').trim();
    const hits = [];
    for (const con of LEGAL_CONCEPTS) {
      let bestRank = 0;
      for (const term of con.terms) {
        if (term === nq || term === nqClean) { bestRank = Math.max(bestRank, 4); break; }
        if (tokens.length === 1 && term === tokens[0]) bestRank = Math.max(bestRank, 3);
        else if (tokens.length > 1 && tokens.includes(term) && term.length >= 3) bestRank = Math.max(bestRank, 2);
        else if (nq.length >= 3 && term.startsWith(nq) && !/\s/.test(nq)) bestRank = Math.max(bestRank, 1);
      }
      if (!bestRank && nq.length >= 3 && con.prefixes) {
        for (const pref of con.prefixes) {
          if (pref.startsWith(nq) || (pref.length >= 3 && nq.startsWith(pref))) {
            bestRank = Math.max(bestRank, 1);
            break;
          }
        }
      }
      if (bestRank > 0) hits.push({ con, rank: bestRank });
    }
    hits.sort((a, b) => b.rank - a.rank);
    return hits.map(h => h.con);
  }

  const EMPTY_I32 = new Int32Array(0);
  function addArrToSet(arr, targetSet) {
    if (!arr) return;
    for (let i = 0; i < arr.length; i++) targetSet.add(arr[i]);
  }

  // Picks the smallest inverted-index bucket across all words of a synonym/phrase
  // (e.g. '2023/956' picks '956' [~12 docs] instead of '2023' [~1,200 docs] or '202' [~4,800 docs])
  function narrowestBucketForTerm(term) {
    const parts = term.replace(/[/.\-]+/g, ' ').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return null;
    let best = null;
    for (let i = 0; i < parts.length; i++) {
      const w = parts[i];
      let arr = null;
      if (STRICT_ACRONYMS.has(w) || /^\d+$/.test(w)) {
        arr = wordIndex.get(w) || null;
        if (!arr && w.length >= 3 && !/^(?:202|201|199|320)/.test(w)) {
          arr = prefBucket(w);
        }
      } else if (/\d/.test(w) && w.length >= 4) {
        arr = wordIndex.get(w) || null;
        if (!arr && !/^(?:202|201|199|320)/.test(w)) {
          arr = prefBucket(w);
        }
      } else if (w.length >= 3) {
        arr = prefBucket(w);
      } else {
        continue;
      }
      if (!arr) return EMPTY_I32;
      if (!best || arr.length < best.length) best = arr;
    }
    return best;
  }

  function collectCandidates(specs, matchedConcepts, phraseSynRaw) {
    if (!specs.length) return null;
    // Build one candidate Set per token; if any token cannot be indexed (<3 chars without exact/concept hits), fall back cleanly to full scan
    const perTokSets = [];
    for (let t = 0; t < specs.length; t++) {
      const sp = specs[t];
      const s = new Set();
      let indexable = false;

      if (sp.isCodeLike) {
        // Pick narrowest bucket among code segments (e.g. 2024/2847 -> '2847' ~5 docs, never '202' 4,800 docs!)
        const parts = sp.tokSpaced.split(/\s+/).filter(Boolean);
        let bestArr = null;
        for (const p of parts) {
          if (p.length < 2) continue;
          let a = null;
          if (/^20\d\d$/.test(p) || /^19\d\d$/.test(p)) {
            a = wordIndex.get(p) || null;
          } else if (p.length >= 3 && !/^(?:202|201|320)/.test(p)) {
            a = prefBucket(p) || wordIndex.get(p) || null;
          } else {
            a = wordIndex.get(p) || null;
          }
          if (a && (!bestArr || a.length < bestArr.length)) bestArr = a;
        }
        if (bestArr) { addArrToSet(bestArr, s); indexable = true; }
        if (sp.compact.length >= 3 && parts.length === 1) {
          const ca = wordIndex.get(sp.compact) || (!/^(?:202|201|320)/.test(sp.compact) ? prefBucket(sp.compact) : null);
          if (ca) { addArrToSet(ca, s); indexable = true; }
        } else if (sp.compact.length >= 3 && wordIndex.has(sp.compact)) {
          addArrToSet(wordIndex.get(sp.compact), s);
          indexable = true;
        }
      } else if (sp.isStrictAcr) {
        addArrToSet(wordIndex.get(sp.tok), s);
        indexable = true;
      } else if (sp.hasHyphen) {
        if (sp.compact.length >= 3) { addArrToSet(prefBucket(sp.compact), s); indexable = true; }
        const parts = sp.tokSpaced.split(/\s+/).filter(p => p.length >= 3);
        for (const p of parts) { addArrToSet(prefBucket(p), s); indexable = true; }
      } else if (sp.tok.length >= 3) {
        addArrToSet(prefBucket(sp.tok), s);
        if (sp.stem && sp.stem.length >= 3) addArrToSet(prefBucket(sp.stem), s);
        if (sp.estem && sp.estem.length >= 3) addArrToSet(prefBucket(sp.estem), s);
        indexable = true;
      }

      if (sp.syns) {
        for (const syn of sp.syns) {
          const b = narrowestBucketForTerm(syn);
          if (b && b.length) addArrToSet(b, s);
        }
        if (sp.syns.length) indexable = true;
      }
      if (matchedConcepts.length) {
        for (const mc of matchedConcepts) addArrToSet(conceptDocSets.get(mc.id), s);
        indexable = true;
      }
      if (!indexable) return null;
      perTokSets.push(s);
    }

    // Intersect smallest-first for O(min(|S_i|)) speed
    perTokSets.sort((a, b) => a.size - b.size);
    let result = perTokSets[0];
    for (let i = 1; i < perTokSets.length; i++) {
      const next = new Set();
      const other = perTokSets[i];
      for (const id of result) { if (other.has(id)) next.add(id); }
      result = next;
    }

    // Union multi-word phrase synonym docs & matched concept docs so phrase queries never miss
    if (phraseSynRaw) {
      for (const syn of phraseSynRaw) {
        const b = narrowestBucketForTerm(syn);
        if (b && b.length) addArrToSet(b, result);
      }
    }
    if (matchedConcepts.length && specs.length === 1) {
      for (const mc of matchedConcepts) addArrToSet(conceptDocSets.get(mc.id), result);
    }
    return [...result];
  }

  let searchVocabByFirst = null;
  function getSearchVocab() {
    if (searchVocabByFirst) return searchVocabByFirst;
    const freq = new Map();
    for (let i = 0; i < ALL.length; i++) {
      const ws = ALL[i].padAll.trim().split(' ');
      for (let j = 0; j < ws.length; j++) {
        const w = ws[j];
        if (w.length >= 4 && /^[a-z]+$/.test(w)) freq.set(w, (freq.get(w) || 0) + 1);
      }
    }
    const byFirst = Object.create(null);
    for (const [w, cnt] of freq.entries()) {
      const ch = w[0];
      if (!byFirst[ch]) byFirst[ch] = [];
      byFirst[ch].push([w, cnt]);
    }
    for (const ch in byFirst) byFirst[ch].sort((a, b) => b[1] - a[1]);
    searchVocabByFirst = byFirst;
    return byFirst;
  }

  function damerauDist(a, b, maxD) {
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > maxD) return maxD + 1;
    const d = Array.from({ length: la + 1 }, () => new Array(lb + 1));
    for (let i = 0; i <= la; i++) d[i][0] = i;
    for (let j = 0; j <= lb; j++) d[0][j] = j;
    for (let i = 1; i <= la; i++) {
      let rowMin = maxD + 1;
      for (let j = 1; j <= lb; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          v = Math.min(v, d[i - 2][j - 2] + 1);
        }
        d[i][j] = v;
        if (v < rowMin) rowMin = v;
      }
      if (rowMin > maxD) return maxD + 1;
    }
    return d[la][lb];
  }

  function suggestFuzzyTokens(tokens, rawTokens = []) {
    const vocab = getSearchVocab();
    let changed = false;
    const fixed = tokens.map((tok, idx) => {
      const rawTok = String(rawTokens[idx] || '').replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '');
      const isUpperAcronym = rawTok.length >= 2 && /^[A-Z]+$/.test(rawTok);
      if (tok.length < 5 || !/^[a-z]+$/.test(tok) || STRICT_ACRONYMS.has(tok) || isUpperAcronym) return tok;
      const bucket = vocab[tok[0]];
      if (!bucket) return tok;
      for (let i = 0; i < bucket.length; i++) {
        if (bucket[i][0].startsWith(tok)) return tok;
      }
      const maxD = tok.length >= 8 ? 2 : 1;
      let best = '', bestDist = maxD + 1, bestFreq = -1;
      for (let i = 0; i < bucket.length; i++) {
        const [cand, cnt] = bucket[i];
        if (Math.abs(cand.length - tok.length) > maxD) continue;
        const dist = damerauDist(tok, cand, maxD);
        if (dist === 2 && cand.slice(0, 2) !== tok.slice(0, 2)) continue;
        if (dist <= maxD && (dist < bestDist || (dist === bestDist && cnt > bestFreq))) {
          best = cand; bestDist = dist; bestFreq = cnt;
        }
      }
      if (best) { changed = true; return best; }
      return tok;
    });
    return changed ? fixed : null;
  }

  const CONCEPT_TO_RADAR_TAG = {
    ppwr: ['przemysl', 'PPWR / ROP'],
    cea: ['przemysl', 'PPWR / ROP'],
    kaucja: ['przemysl', 'PPWR / ROP'],
    cbam: ['przemysl', 'CBAM'],
    espr: ['przemysl', 'ESPR'],
    eudr: ['przemysl', 'EUDR'],
    baterie: ['przemysl', 'Baterie'],
    reach: ['przemysl', 'REACH / CLP'],
    clp: ['przemysl', 'REACH / CLP'],
    cra: ['cyber', 'CRA'],
    ai_act: ['cyber', 'AI Act'],
    nis2: ['cyber', 'NIS2 / KSC'],
    dora: ['cyber', 'DORA'],
    csrd: ['esg', 'CSRD / Omnibus'],
    csddd: ['esg', 'CSDDD'],
    ets: ['esg', 'ETS / ETS2'],
    red3: ['esg', 'RED III / OZE'],
    epbd: ['esg', 'EPBD / EED'],
    fgazy: ['esg', 'F-gazy'],
    mica: ['finanse', 'MiCA'],
    aml: ['finanse', 'AML / AMLA'],
    psd3: ['finanse', 'PSD3 / PSR'],
    crr3: ['finanse', 'CRR3 / CRD6'],
    fida: ['finanse', 'FiDA / RIS'],
  };
  const TOPIC_FACET_VALUES = [
    'sector:przemysl', 'sector:cyber', 'sector:esg', 'sector:finanse',
    'concept:ppwr', 'concept:cbam', 'concept:espr', 'concept:eudr', 'concept:baterie', 'concept:reach',
    'concept:cra', 'concept:ai_act', 'concept:nis2', 'concept:dora',
    'concept:csrd', 'concept:csddd', 'concept:ets', 'concept:red3', 'concept:epbd', 'concept:fgazy',
    'concept:mica', 'concept:aml', 'concept:psd3', 'concept:crr3', 'concept:fida',
  ];
  const sectorUidCache = new Map();
  const conceptTopicUidCache = new Map();
  let uidToTopicKeysCache = null;

  function getSectorUidSet(slug) {
    if (sectorUidCache.has(slug)) return sectorUidCache.get(slug);
    const set = new Set();
    const rd = getRadarData(slug);
    for (const it of rd.items || []) set.add(it.uid);
    for (const m of rd.ministerial || []) set.add('min:' + m.id);
    for (const g of rd.guidance || []) set.add('guid:' + g.id);
    for (const o of rd.openCons || []) {
      set.add('hys:' + o.id);
      for (const it of ALL) {
        if ((it.kind === 'eu' && Number(it.raw?.hys?.id) === Number(o.id)) || (it.kind === 'sec' && Number(it.raw?.hysId) === Number(o.id))) {
          set.add(it.uid);
        }
      }
    }
    sectorUidCache.set(slug, set);
    return set;
  }

  function getConceptTopicUidSet(cid) {
    if (conceptTopicUidCache.has(cid)) return conceptTopicUidCache.get(cid);
    const set = new Set();
    const idxArr = conceptDocSets.get(cid);
    if (idxArr) {
      for (let i = 0; i < idxArr.length; i++) set.add(ALL[idxArr[i]].uid);
    }
    const rMap = CONCEPT_TO_RADAR_TAG[cid];
    if (rMap) {
      const [slug, tagName] = rMap;
      const rd = getRadarData(slug);
      const td = rd.cfg.tags.find(t => t.id === tagName);
      for (const it of rd.items || []) {
        if ((it.rTags || [it.rTag]).includes(tagName)) set.add(it.uid);
      }
      for (const m of rd.ministerial || []) {
        if (td?.rx && td.rx.test(`${m.org} ${m.code} ${m.t}`)) set.add('min:' + m.id);
      }
      for (const g of rd.guidance || []) {
        if (g.tag === tagName || (td?.rx && td.rx.test(`${g.tag} ${g.org} ${g.t}`))) set.add('guid:' + g.id);
      }
      for (const o of rd.openCons || []) {
        if ((o.rTags || [o.rTag]).includes(tagName)) {
          set.add('hys:' + o.id);
          for (const it of ALL) {
            if ((it.kind === 'eu' && Number(it.raw?.hys?.id) === Number(o.id)) || (it.kind === 'sec' && Number(it.raw?.hysId) === Number(o.id))) {
              set.add(it.uid);
            }
          }
        }
      }
    } else {
      const con = CONCEPT_BY_ID.get(cid);
      if (con) {
        const compiled = (con.terms || []).map(compileSynTerm).filter(Boolean);
        for (const it of ALL) {
          if ((it.kind === 'wp' || it.kind === 'sejm') && PL_SECTOR_EXCL.test(`${it.code} ${it.title}`)) continue;
          if (matchSynsPre(compiled, it.padAll, it.rawAll)) set.add(it.uid);
        }
      }
    }
    conceptTopicUidCache.set(cid, set);
    return set;
  }

  function getUidToTopicKeys() {
    if (uidToTopicKeysCache) return uidToTopicKeysCache;
    const map = new Map();
    for (const key of TOPIC_FACET_VALUES) {
      const set = key.startsWith('sector:') ? getSectorUidSet(key.slice(7)) : getConceptTopicUidSet(key.slice(8));
      for (const uid of set) {
        let arr = map.get(uid);
        if (!arr) { arr = []; map.set(uid, arr); }
        arr.push(key);
      }
    }
    uidToTopicKeysCache = map;
    return map;
  }

  function matchesTopic(it, topic) {
    if (!topic) return true;
    if (topic.startsWith('sector:')) return getSectorUidSet(topic.slice(7)).has(it.uid);
    if (topic.startsWith('concept:')) return getConceptTopicUidSet(topic.slice(8)).has(it.uid);
    return true;
  }

  function isHotItem(it) {
    return (it.kind === 'sejm' && isHotSejm(it.raw))
      || (it.kind === 'wp' && (it.stageKey === 'pl_senat' || it.stageKey === 'pl_prez'));
  }

  function matchesSearchFacets(it, opts, skipField = '') {
    if (skipField !== 'topic' && opts.topic && !matchesTopic(it, opts.topic)) return false;
    const scope = opts.scope || 'all';
    if (skipField !== 'scope' && scope !== 'all') {
      if (scope === 'eu_all') {
        if (it.kind !== 'eu' && it.kind !== 'sec' && it.kind !== 'guid' && it.kind !== 'hys') return false;
      } else if (scope === 'pl_all') {
        if (it.kind !== 'wp' && it.kind !== 'sejm' && it.kind !== 'min') return false;
      } else if (scope === 'eu_pl') {
        if (!it.hasEuPlLink) return false;
      } else if (scope === 'ref') {
        if (it.kind !== 'min' && it.kind !== 'guid') return false;
      } else if (it.kind !== scope) {
        return false;
      }
    }
    const stage = opts.stage || '';
    if (skipField !== 'stage' && stage) {
      if (stage === 'open') { if (!it.open) return false; }
      else if (stage === 'hot') { if (!isHotItem(it)) return false; }
      else if (stage === 'consult') { if (!it.isOpenConsult && it.stageKey !== 'consult') return false; }
      else if (it.stageKey !== stage) return false;
    }
    const actType = opts.actType || '';
    if (skipField !== 'actType' && actType) {
      if (actType === 'eu_pl') { if (!it.hasEuPlLink) return false; }
      else if (actType === 'hstd') { if (!it.isHarmonisedStd) return false; }
      else if (it.actTypeKey !== actType) return false;
    }
    const year = opts.year || '';
    if (skipField !== 'year' && year) {
      if (year === 'ongoing') { if (it.year && it.year !== 'ongoing') return false; }
      else if (year === '2020-2023' || year === '2021-2023') { if (!it.year || it.year === 'ongoing' || it.year > '2023') return false; }
      else if (it.year !== year) return false;
    }
    if (skipField !== 'org' && opts.org) {
      if (!((it.kind === 'wp' || it.kind === 'sejm' || it.kind === 'min') && (it.org || it.raw?.org || '') === opts.org)) return false;
    }
    if (skipField !== 'dg' && opts.dg) {
      if ((it.dg || '') !== opts.dg) return false;
    }
    return true;
  }

  function computeFacetCounts(qBaseItems, state) {
    const uidTopics = getUidToTopicKeys();
    const counts = {
      topic: { '': 0 },
      topicBase: { '': 0 },
      scope: { all: 0, eu_all: 0, eu: 0, sec: 0, pl_all: 0, wp: 0, sejm: 0, eu_pl: 0, ref: 0 },
      scopeBase: { all: 0, eu_all: 0, eu: 0, sec: 0, pl_all: 0, wp: 0, sejm: 0, eu_pl: 0, ref: 0 },
      stage: { '': 0, open: 0, hot: 0, consult: 0, vacatio: 0, eu_work: 0, eu_trilogue: 0, sec_work: 0, pl_gov: 0, pl_sejm: 0, pl_senat: 0, pl_prez: 0, published: 0, late: 0, stopped: 0 },
      actType: { '': 0, dir: 0, reg: 0, dec: 0, del: 0, impl: 0, hstd: 0, guidance: 0, pl_bill: 0, pl_reg: 0, pl_other: 0 },
      year: { '': 0, '2026': 0, '2025': 0, '2024': 0, '2020-2023': 0, ongoing: 0 },
    };
    const incScope = (bag, it) => {
      bag.all++;
      if (it.kind === 'eu' || it.kind === 'sec' || it.kind === 'guid' || it.kind === 'hys') bag.eu_all++;
      if (it.kind === 'eu') bag.eu++;
      if (it.kind === 'sec') bag.sec++;
      if (it.kind === 'wp' || it.kind === 'sejm' || it.kind === 'min') bag.pl_all++;
      if (it.kind === 'wp') bag.wp++;
      if (it.kind === 'sejm') bag.sejm++;
      if (it.hasEuPlLink) bag.eu_pl++;
      if (it.kind === 'min' || it.kind === 'guid') bag.ref++;
    };

    for (let i = 0; i < qBaseItems.length; i++) {
      const it = qBaseItems[i];
      const tKeys = uidTopics.get(it.uid);
      counts.topicBase['']++;
      if (tKeys) {
        for (let j = 0; j < tKeys.length; j++) counts.topicBase[tKeys[j]] = (counts.topicBase[tKeys[j]] || 0) + 1;
      }
      if (matchesTopic(it, state.topic)) incScope(counts.scopeBase, it);

      if (matchesSearchFacets(it, state, 'topic')) {
        counts.topic['']++;
        if (tKeys) {
          for (let j = 0; j < tKeys.length; j++) counts.topic[tKeys[j]] = (counts.topic[tKeys[j]] || 0) + 1;
        }
      }
      if (matchesSearchFacets(it, state, 'scope')) incScope(counts.scope, it);
      if (matchesSearchFacets(it, state, 'stage')) {
        counts.stage['']++;
        if (it.open) counts.stage.open++;
        if (isHotItem(it)) counts.stage.hot++;
        if (it.isOpenConsult || it.stageKey === 'consult') counts.stage.consult++;
        if (it.stageKey && it.stageKey !== 'consult') counts.stage[it.stageKey] = (counts.stage[it.stageKey] || 0) + 1;
      }
      if (matchesSearchFacets(it, state, 'actType')) {
        counts.actType['']++;
        if (it.actTypeKey) counts.actType[it.actTypeKey] = (counts.actType[it.actTypeKey] || 0) + 1;
        if (it.isHarmonisedStd) counts.actType.hstd++;
      }
      if (matchesSearchFacets(it, state, 'year')) {
        counts.year['']++;
        if (!it.year || it.year === 'ongoing') counts.year.ongoing++;
        else if (it.year <= '2023') counts.year['2020-2023']++;
        else counts.year[it.year] = (counts.year[it.year] || 0) + 1;
      }
    }
    return counts;
  }

  function executeSearchPass(tokens, opts) {
    const { sort, nq } = opts;
    const specs = tokens.map(makeTokenSpec);
    const matchedConcepts = matchConceptsForQuery(nq, tokens);
    const matchedConceptIds = new Set(matchedConcepts.map(c => c.id));
    const topConcept = matchedConcepts[0] || null;
    const phraseSynRaw = specs.length > 1 ? (SEARCH_SYNONYMS[nq] || null) : null;
    const phraseSynPre = phraseSynRaw ? phraseSynRaw.map(compileSynTerm).filter(Boolean) : null;
    const hasAcrSyn = !!(phraseSynPre || specs.some(s => s.isStrictAcr && s.synsPre));
    const nqCompact = nq.replace(/[^a-z0-9]/g, '');
    const nqSpaced = nq.replace(/[/.\-]+/g, ' ').replace(/\s+/g, ' ').trim();
    const stemPhraseRx = specs.length >= 2 && specs.length <= 5
      ? new RegExp(' ' + specs.map(sp => rxEscape(sp.stem || sp.estem || sp.tok) + '[a-z0-9]*').join(' '))
      : null;

    const candList = tokens.length ? collectCandidates(specs, matchedConcepts, phraseSynRaw) : null;
    const iterLen = candList ? candList.length : ALL.length;
    const out = [];

    for (let k = 0; k < iterLen; k++) {
      const it = candList ? ALL[candList[k]] : ALL[k];
      if (!matchesSearchFacets(it, opts)) continue;

      if (!tokens.length) {
        out.push({ it, score: 0, matchedEn: false });
        continue;
      }

      let allMatch = true;
      let tokScoreSum = 0;
      let titleHitCnt = 0;
      let plHitCnt = 0;
      let enHitCnt = 0;
      let onlySyn = true;
      let stopDamped = false;

      for (let t = 0; t < specs.length; t++) {
        const sp = specs[t];
        const mAll = matchSpecIn(sp, it.padAll, it.rawAll, it.nCodeCompact);
        if (!mAll) { allMatch = false; break; }
        if (mAll >= 2) onlySyn = false;

        const mTitle = Math.max(
          matchSpecIn(sp, it.padTitle, it.nTitle, ''),
          it.padTitleEn ? matchSpecIn(sp, it.padTitleEn, it.nTitleEn, '') : 0
        );
        if (mTitle) {
          if (specs.length === 1 && isStopOnlyTitleHit(sp.tok, it.padTitle, it.padTitleEn)) {
            stopDamped = true;
            tokScoreSum += 2;
          } else {
            titleHitCnt++;
            tokScoreSum += mTitle === 4 ? 28 : (mTitle === 3 ? 25 : (mTitle === 2 ? 22 : 14));
          }
        } else {
          tokScoreSum += mAll === 4 ? 13 : (mAll === 3 ? 11 : (mAll === 2 ? 9 : 6));
        }
        if (matchSpecIn(sp, it.padPl, it.hayPl, it.nCodeCompact)) plHitCnt++;
        if (it.padEn && matchSpecIn(sp, it.padEn, it.hayEn, '')) enHitCnt++;
      }

      // Prefix-driven concept expansion (e.g. 'cba' -> CBAM, 'ppw' -> PPWR, 'f-g' -> F-gazy, 'rea' -> REACH)
      let conceptHit = false;
      if (!allMatch && matchedConceptIds.size && specs.length === 1 && it.conceptIds) {
        for (const cid of matchedConceptIds) {
          if (it.conceptIds.has(cid)) { conceptHit = true; break; }
        }
        if (conceptHit) {
          allMatch = true;
          tokScoreSum = 22;
          plHitCnt = 1;
        }
      }

      let phraseSynHit = false;
      if (!allMatch && phraseSynPre) {
        phraseSynHit = matchSynsPre(phraseSynPre, it.padAll, it.rawAll);
        if (phraseSynHit) {
          allMatch = true;
          tokScoreSum = 22;
          if (matchSynsPre(phraseSynPre, it.padPl, it.hayPl)) plHitCnt = specs.length;
          if (it.padEn && matchSynsPre(phraseSynPre, it.padEn, it.hayEn)) enHitCnt = specs.length;
        }
      }
      if (!allMatch) continue;
      if ((onlySyn || phraseSynHit || hasAcrSyn) && (it.kind === 'wp' || it.kind === 'sejm') && PL_SECTOR_EXCL.test(`${it.code} ${it.title}`)) continue;

      // Base legislative weight (substantive laws slightly ahead of minor NLE / non-bills on equal text score)
      let score = 0;
      if (it.kind === 'eu') {
        const isNle = /\/(NLE|BUD)$/.test(it.code);
        score += isNle ? 3 : 8;
      } else if (it.kind === 'sejm') {
        score += it.actTypeKey === 'pl_bill' ? 7 : 2;
      } else if (it.kind === 'wp') {
        score += 6;
      } else if (it.kind === 'min' || it.kind === 'guid' || it.kind === 'hys') {
        score += 5;
      } else {
        score += 3;
      }

      // Exact & prefix code match (including canonical own EU act number e.g. 2024/2847, 2023/1542, 2025/40)
      const rawCom = it.raw?.com ? norm(it.raw.com) : '';
      const rawAct = it.raw?.act ? norm(it.raw.act) : '';
      const rawN = it.raw?.n ? norm(it.raw.n) : '';
      const isGuidOrgMatch = it.kind === 'guid' && it.nCode === nq;
      const isExactCode = !isGuidOrgMatch && !!(it.nCode === nq || rawCom === nq || rawAct === nq || (it.ownActShort && it.ownActShort === nq) || rawN === nq || (nqCompact.length >= 3 && it.nCodeCompact === nqCompact));
      if (isExactCode) {
        score += 250;
      } else if (isGuidOrgMatch) {
        score += 145;
      } else if (nqCompact.length >= 3 && (it.nCode.startsWith(nq) || it.nCodeCompact.startsWith(nqCompact))) {
        score += 155;
      }
      if (it.isHarmonisedStd && it.stds?.length && nq.length >= 4 && it.stds.some(sc => norm(sc).includes(nq))) {
        score += 190;
      }

      // Concept & primary foundational act boost (+130 top concept primary, +90 any matched concept primary)
      let isPrimaryForQuery = false;
      if (matchedConceptIds.size && it.primaryConcepts) {
        if (topConcept && it.primaryConcepts.has(topConcept.id)) {
          score += 130;
          isPrimaryForQuery = true;
        } else {
          for (const cid of matchedConceptIds) {
            if (it.primaryConcepts.has(cid)) { score += 90; isPrimaryForQuery = true; break; }
          }
        }
      }

      // Alias match (own flagship alias breaks ties inside multi-act packages like AMLA vs AMLR, PSD3 vs PSR, CRR3 vs CRD6)
      if (it.ownPadAlias && it.ownPadAlias.startsWith(` ${nqSpaced} `)) {
        score += 230;
      } else if (it.padAlias && (it.padAlias.includes(` ${nqSpaced} `) || (specs.length === 1 && it.padAlias.includes(` ${specs[0].tok}`)) || (specs.length === 1 && specs[0].padCompactPref && it.padAlias.includes(specs[0].padCompactPref)))) {
        score += (isPrimaryForQuery || it.padAlias.startsWith(` ${nqSpaced} `)) ? 195 : 155;
      } else if (conceptHit) {
        score += 120;
      }

      // Contiguous phrase match directly in title (suppressed if 2-4 char prefix only hit boilerplate stop-word)
      if (nqSpaced.length >= 3 && !stopDamped) {
        if (it.padTitle.includes(` ${nqSpaced} `) || (it.padTitleEn && it.padTitleEn.includes(` ${nqSpaced} `))) {
          score += 95;
        } else if (it.padTitle.includes(` ${nqSpaced}`) || (it.padTitleEn && it.padTitleEn.includes(` ${nqSpaced}`))) {
          score += 72;
        } else if (stemPhraseRx && (stemPhraseRx.test(it.padTitle) || (it.padTitleEn && stemPhraseRx.test(it.padTitleEn)))) {
          score += 55;
        }
      }

      // Penalize hits that appear ONLY inside an amending/repealing clause ("zmieniające rozporządzenie (UE) 2024/2847")
      if (!isExactCode && !isPrimaryForQuery && titleHitCnt > 0 && nqSpaced.length >= 3) {
        const hayT = it.padTitle.includes(` ${nqSpaced}`) ? it.padTitle : (it.padTitleEn && it.padTitleEn.includes(` ${nqSpaced}`) ? it.padTitleEn : '');
        if (hayT) {
          const amIdx = hayT.search(AMEND_CLAUSE_RX);
          const hitIdx = hayT.indexOf(` ${nqSpaced}`);
          if (amIdx >= 0 && hitIdx > amIdx) score -= 35;
        }
      }

      // Averaged per-token relevance + bonus when ALL tokens hit inside the title itself
      score += Math.round(tokScoreSum / specs.length) * 2;
      if (titleHitCnt === specs.length) score += 26;

      // Recency & importance tie-breakers (gentle, never overrides exact/phrase relevance)
      if (it.year === '2026') score += 10;
      else if (it.year === '2025') score += 7;
      else if (it.year === '2024') score += 4;
      else if (it.year === '2023') score += 2;
      if (it.open) score += 3;
      if (it.kind === 'eu' && it.raw.act && it.aliasNorm) score += 12;
      if (it.hasHys) score += 2;
      if (it.isNoise) score -= 60;

      out.push({ it, score, matchedEn: plHitCnt < specs.length && enHitCnt > 0 });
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
      out.sort((a, b) => b.score - a.score || (b.it.date || '').localeCompare(a.it.date || '') || (a.it.deadline || '9999-99-99').localeCompare(b.it.deadline || '9999-99-99'));
    } else {
      out.sort((a, b) => (b.it.date || '').localeCompare(a.it.date || '') || (a.it.deadline || '9999-99-99').localeCompare(b.it.deadline || '9999-99-99'));
    }
    out.concept = topConcept;
    return out;
  }

  function runSearch(opts = {}) {
    const q = opts.q || '';
    const rawGlued = String(q || '').trim().replace(/\b(uc|ud|rd|rc|id|ic|uder|rder|upro|rpro|ipro)\s+(\d+[a-z]?)\b/gi, '$1$2');
    const rawTokens = rawGlued ? rawGlued.split(/\s+/).filter(Boolean) : [];
    const nq = norm(rawGlued);
    const tokens = nq ? nq.split(/\s+/).filter(Boolean) : [];
    const passOpts = {
      topic: opts.topic || '',
      scope: opts.scope || 'all',
      stage: opts.stage || '',
      actType: opts.actType || '',
      year: opts.year || '',
      sort: opts.sort || 'auto',
      org: opts.org || '',
      dg: opts.dg || '',
      nq,
    };
    let out = executeSearchPass(tokens, passOpts);
    out.correctedQuery = '';
    out.matchTerms = [];

    if (!out.length && tokens.length && tokens.some(t => t.length >= 5 && /^[a-z]+$/.test(t))) {
      const fixedTokens = suggestFuzzyTokens(tokens, rawTokens);
      if (fixedTokens) {
        const fixedQ = fixedTokens.join(' ');
        const fuzzyOut = executeSearchPass(fixedTokens, { ...passOpts, nq: fixedQ });
        if (fuzzyOut.length) {
          out = fuzzyOut;
          out.correctedQuery = fixedQ;
          out.matchTerms = fixedTokens;
        }
      }
    }
    if (!out.matchTerms.length && tokens.length) {
      const terms = [];
      for (const tok of tokens) {
        terms.push(tok);
        const st = plStem(tok);
        if (st) terms.push(st);
        const est = enStem(tok);
        if (est) terms.push(est);
      }
      out.matchTerms = [...new Set(terms)].sort((a, b) => b.length - a.length);
    }
    return out;
  }

  const PL_FOLD_1TO1 = {
    ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z',
    ä: 'a', ö: 'o', ü: 'u', é: 'e', è: 'e', ê: 'e', á: 'a', à: 'a', í: 'i', ú: 'u', ñ: 'n', ç: 'c',
  };
  function fold1to1(s) {
    const lo = String(s || '').toLowerCase();
    let out = '';
    for (let i = 0; i < lo.length; i++) out += PL_FOLD_1TO1[lo[i]] || lo[i];
    return out;
  }

  function findMatchRanges(text, terms) {
    if (!text || !terms || !terms.length) return [];
    const folded = fold1to1(text);
    const ranges = [];
    for (const term of terms) {
      if (!term || term.length < 2) continue;
      const isCode = /\d|\//.test(term);
      const isStrict = STRICT_ACRONYMS.has(term);
      let pos = 0;
      while ((pos = folded.indexOf(term, pos)) !== -1) {
        const prev = pos > 0 ? folded[pos - 1] : ' ';
        const next = pos + term.length < folded.length ? folded[pos + term.length] : ' ';
        const okStart = isCode || !/[a-z0-9]/.test(prev);
        const okEnd = !isStrict || !/[a-z0-9]/.test(next);
        if (okStart && okEnd) {
          let end = pos + term.length;
          if (!isCode && !isStrict) {
            while (end < folded.length && /[a-z0-9]/.test(folded[end])) end++;
          }
          ranges.push([pos, end]);
          pos = end;
        } else {
          pos += term.length;
        }
      }
    }
    if (!ranges.length) return [];
    ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    const merged = [ranges[0]];
    for (let i = 1; i < ranges.length; i++) {
      const prev = merged[merged.length - 1];
      if (ranges[i][0] <= prev[1]) prev[1] = Math.max(prev[1], ranges[i][1]);
      else merged.push(ranges[i]);
    }
    return merged;
  }

  function highlightMatch(text, terms) {
    const str = String(text || '');
    const ranges = findMatchRanges(str, terms);
    if (!ranges.length) return esc(str);
    let html = '';
    let cur = 0;
    for (const [a, b] of ranges) {
      if (a > cur) html += esc(str.slice(cur, a));
      html += `<mark class="hl">${esc(str.slice(a, b))}</mark>`;
      cur = b;
    }
    if (cur < str.length) html += esc(str.slice(cur));
    return html;
  }

  function buildMatchSnippet(it, terms, visibleLimit = 100) {
    if (!terms || !terms.length) return '';
    // Check if the match is already visible near the start of the primary title
    const titleRanges = findMatchRanges(it.title, terms);
    if (titleRanges.length && titleRanges[0][0] < visibleLimit) return '';
    // If match is deeper inside the long title, extract a crisp centered window
    if (titleRanges.length) {
      const idx = titleRanges[0][0];
      const start = Math.max(0, it.title.lastIndexOf(' ', Math.max(0, idx - 32)));
      const end = Math.min(it.title.length, start + 120);
      const frag = (start > 0 ? '…' : '') + it.title.slice(start, end).trim() + (end < it.title.length ? '…' : '');
      return highlightMatch(frag, terms);
    }
    // Otherwise check secondary text (English title, original title, WPLiP goal)
    const fallbacks = [it.titleEn, it.raw?.to, it.raw?.g, it.raw?.bTitle].filter(Boolean);
    for (const fb of fallbacks) {
      const r = findMatchRanges(fb, terms);
      if (r.length) {
        const idx = r[0][0];
        const start = idx > 40 ? Math.max(0, fb.lastIndexOf(' ', idx - 30)) : 0;
        const end = Math.min(fb.length, start + 120);
        const frag = (start > 0 ? '…' : '') + fb.slice(start, end).trim() + (end < fb.length ? '…' : '');
        return highlightMatch(frag, terms);
      }
    }
    return '';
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

  /* ---------- Interactive Stepper Renderer (Direct links + smart ping-pong states + WCAG 2.1 AA ARIA) ---------- */
  const STEP_STATE_ARIA = {
    done: 'zakończony',
    cur: 'w toku',
    pend: 'oczekujący',
    na: 'nie dotyczy',
    nodata: 'brak danych w rejestrze',
    late: 'wymaga uwagi lub blokada',
    amend: 'powrót do Sejmu z uwagami',
    'sen-back': 'przekazane z powrotem do Sejmu',
  };
  const PL_MONTH_MAP = {
    stycznia: '01', lutego: '02', marca: '03', kwietnia: '04', maja: '05', czerwca: '06',
    lipca: '07', sierpnia: '08', wrzesnia: '09', września: '09', pazdziernika: '10', października: '10',
    listopada: '11', grudnia: '12',
  };
  function parsePlTextDate(str) {
    const m = String(str || '').match(/(\d{1,2})\s+(stycznia|lutego|marca|kwietnia|maja|czerwca|lipca|sierpnia|wrze[sś]nia|pa[zź]dziernika|listopada|grudnia)\s+(\d{4})/i);
    if (!m) return '';
    const mm = PL_MONTH_MAP[m[2].toLowerCase()];
    return mm ? `${m[3]}-${mm}-${String(m[1]).padStart(2, '0')}` : '';
  }
  function isRmRegRecentDone(w) {
    if (!w || w.st !== 'Zrealizowany') return false;
    const adpD = parsePlTextDate(w.pl) || w.d || '';
    if (!adpD) return false;
    const age = diffDays(adpD, TODAY);
    return age >= -7 && age <= 30;
  }
  function renderStepTrack(steps) {
    return `<div class="pipeline ${steps.length >= 7 ? 'cols-wide' : ''}" role="list" aria-label="Ścieżka legislacyjna" style="--cols:${steps.length}">${steps.map(s => {
      const node = s.s === 'done' ? '✓'
        : (s.s === 'sen-back' ? '↩'
        : (s.s === 'amend' ? '!'
        : (s.s === 'late' ? '!'
        : (s.s === 'nodata' ? '?'
        : (s.s === 'na' ? '–' : s.idx)))));
      const dtText = /^\d{4}-\d{2}-\d{2}$/.test(s.d || '') ? fmt(s.d) : (s.d || '');
      const stateTxt = STEP_STATE_ARIA[s.s] || s.s;
      const ariaLbl = `Etap ${s.idx}: ${s.n} — ${stateTxt}${s.meta ? ', ' + s.meta : ''}${dtText ? ', ' + dtText : ''}`;
      const linkHtml = s.url
        ? `<div class="plink-wrap"><a class="plink" href="${esc(s.url)}" ${s.ext ? 'target="_blank" rel="noopener"' : ''}>${esc(s.linkLabel || 'Zobacz')} ${s.ext ? ICO_EXT : '→'}</a></div>`
        : '';
      return `<div class="pstep ${s.s} ${s.url ? 'clickable' : ''}" role="listitem" aria-label="${esc(ariaLbl)}">
        <div class="pnode" aria-hidden="true">${node}</div>
        <div class="pnm">${esc(s.n)}</div>
        ${s.meta ? `<div class="pmeta">${esc(s.meta)}</div>` : ''}
        ${dtText ? `<div class="pdt">${esc(dtText)}</div>` : ''}
        ${linkHtml}
      </div>`;
    }).join('')}</div>`;
  }

  function renderStepTrackVertical(steps) {
    return `<div class="vpath" role="list" aria-label="Ścieżka legislacyjna — oś pionowa">${steps.map(s => {
      const node = s.s === 'done' ? '✓'
        : (s.s === 'sen-back' ? '↩'
        : (s.s === 'amend' ? '!'
        : (s.s === 'late' ? '!'
        : (s.s === 'nodata' ? '?'
        : (s.s === 'na' ? '–' : s.idx)))));
      const dtText = /^\d{4}-\d{2}-\d{2}$/.test(s.d || '') ? fmt(s.d) : (s.d || '');
      const linkHtml = s.url
        ? `<a class="vstep-link" href="${esc(s.url)}" ${s.ext ? 'target="_blank" rel="noopener"' : ''}>${esc(s.linkLabel || 'Dokument')} ${s.ext ? '↗' : '→'}</a>`
        : '';
      return `<div class="vstep ${s.s}" role="listitem">
        <div class="vnode" aria-hidden="true">${node}</div>
        <div class="vstep-body">
          <div class="vstep-main">
            <div class="vstep-head">
              <span class="vstep-nm">${esc(s.n)}</span>
              ${dtText ? `<span class="vstep-dt">${esc(dtText)}</span>` : ''}
            </div>
            ${s.meta ? `<div class="vstep-meta">${esc(s.meta)}</div>` : ''}
          </div>
          ${linkHtml}
        </div>
      </div>`;
    }).join('')}</div>`;
  }

  let pathModePref = 'horizontal';
  try { pathModePref = localStorage.getItem('signa_path_mode') || 'horizontal'; } catch {}
  window.__setPathMode = (btn, mode) => {
    pathModePref = mode === 'vertical' ? 'vertical' : 'horizontal';
    try { localStorage.setItem('signa_path_mode', pathModePref); } catch {}
    const sec = btn.closest('.ed-sec');
    if (!sec) return;
    sec.querySelectorAll('.path-mode-btn').forEach(b => b.classList.toggle('on', b.dataset.mode === pathModePref));
    sec.querySelectorAll('.track-horiz').forEach(el => el.classList.toggle('hide', pathModePref !== 'horizontal'));
    sec.querySelectorAll('.track-vert').forEach(el => el.classList.toggle('hide', pathModePref !== 'vertical'));
  };

  function renderProvenancePill(level, reason = '') {
    const isVer = level === 'verified';
    const verTips = {
      curated: 'Potwierdzone weryfikacją redakcyjną (Golden Set) oraz zgodnością z oficjalnym rejestrem.',
      eli: 'Potwierdzone urzędowym identyfikatorem ELI (Dziennik Ustaw) lub klauzulą wdrożeniową.',
      nim: 'Potwierdzone urzędowym zgłoszeniem krajowym Polski w EUR-Lex NIM.',
      single: 'Potwierdzone jednym oficjalnym kluczem rejestrowym (CELEX / ELI / based_on_resource_legal).',
      rcl: 'Potwierdzone oficjalnym przekierowaniem API Sejmu (RM → RCL) i zgodnością tytułu.',
    };
    const tip = isVer
      ? (verTips[reason] || 'Potwierdzone urzędowym identyfikatorem CELEX / ELI / EUR-Lex NIM lub weryfikacją redakcyjną.')
      : 'Powiązano automatycznie na podstawie zbieżności tytułów, dat przyjęcia przez RM lub cytowania aktu UE w opisie — zweryfikuj w dokumencie źródłowym.';
    const label = isVer ? '✓ Zweryfikowane' : '⚡ Automatyczne';
    return `<span class="prov-pill ${isVer ? 'verified' : 'heuristic'}" tabindex="0" data-tip="${esc(tip)}" aria-label="${esc(label)}: ${esc(tip)}">${label}</span>`;
  }

  function renderCardProvenanceFoot({ code = '', routeHash = '', registry = '', rawStatus = '' }) {
    const baseDomain = CFG.domain || 'signaradar.pl';
    const cardUrl = `https://${baseDomain}/${routeHash || (typeof location !== 'undefined' ? (location.hash || '') : '')}`;
    const ctxVal = `${code || 'karta'} (${registry || 'rejestr'})`;
    const preNote = `Dotyczy karty: ${code || 'sprawa'} (${cardUrl})\nOpis nieścisłości: `;
    return `<div class="card-prov-foot">
      <div class="card-prov-meta">
        <span>Synchronizacja: <b>${fmtFreshness()}</b></span>
        ${rawStatus ? `<span>·</span><span>Surowy status (${esc(registry)}): <code class="card-prov-raw">${esc(rawStatus)}</code></span>` : ''}
      </div>
      <div class="card-prov-fix no-print">Widzisz nieścisłość w etapach lub linkach? <button type="button" class="card-prov-btn" data-code="${esc(ctxVal)}" data-note="${esc(preNote)}" onclick="window.__openContactModal({mode:'correction',source:'Karta sprawy',context:this.dataset.code,note:this.dataset.note})">Zgłoś korektę →</button></div>
    </div>`;
  }

  function renderPathSection({ title = 'Ścieżka legislacyjna', regBarHtml = '', tracks = [], footHtml = '', pipeId = '', footId = '' }) {
    const mode = pathModePref === 'vertical' ? 'vertical' : 'horizontal';
    const allSteps = tracks.flatMap(tr => tr.steps || []);
    const hasState = st => allSteps.some(s => s.s === st);
    const hasParallelEu = tracks.some(tr => {
      const ep = (tr.steps || []).find(s => s.n === 'Parlament UE');
      const con = (tr.steps || []).find(s => s.n === 'Rada UE');
      return ep && con && ((ep.s === 'cur' && con.s === 'cur') || (ep.s === 'cur' && con.s === 'done') || (ep.s === 'done' && con.s === 'cur'));
    });
    const legendItems = [
      `<span class="pl-key"><i class="pl-dot done" aria-hidden="true">✓</i>Zakończony</span>`,
      `<span class="pl-key"><i class="pl-dot cur" aria-hidden="true"></i>W toku</span>`,
      `<span class="pl-key"><i class="pl-dot pend" aria-hidden="true"></i>Oczekuje</span>`,
    ];
    if (hasState('amend') || hasState('sen-back')) legendItems.push(`<span class="pl-key"><i class="pl-dot amend" aria-hidden="true">↩</i>Poprawki / zwrot</span>`);
    if (hasState('late')) legendItems.push(`<span class="pl-key"><i class="pl-dot late" aria-hidden="true">!</i>Opóźnienie / blokada</span>`);
    if (hasState('nodata')) legendItems.push(`<span class="pl-key"><i class="pl-dot nodata" aria-hidden="true">?</i>Poza zakresem rejestru</span>`);
    if (hasState('na')) legendItems.push(`<span class="pl-key"><i class="pl-dot na" aria-hidden="true">–</i>Nie dotyczy</span>`);

    return `<section class="ed-sec">
      <div class="ed-sec-head">
        <div class="ed-sec-title"><h2>${esc(title)}</h2></div>
        <div class="seg-group path-mode-seg no-print" role="group" aria-label="Układ ścieżki">
          <button type="button" class="seg-btn path-mode-btn ${mode === 'horizontal' ? 'on' : ''}" data-mode="horizontal" onclick="window.__setPathMode(this,'horizontal')">Poziomo</button>
          <button type="button" class="seg-btn path-mode-btn ${mode === 'vertical' ? 'on' : ''}" data-mode="vertical" onclick="window.__setPathMode(this,'vertical')">Pionowo</button>
        </div>
      </div>
      <div class="atoz-card" style="margin-top:0">
        ${regBarHtml}
        ${tracks.map((tr, i) => {
          const noteStr = String(tr.note || '').trim();
          const inlineNote = noteStr && noteStr.length <= 36 ? noteStr : '';
          const subNote = noteStr && noteStr.length > 36 ? noteStr : '';
          return `<div class="track-block" ${i === 0 ? 'style="margin-top:0;padding-top:0;border-top:0"' : ''}>
          ${tr.title || inlineNote || tr.provHtml ? `<div class="track-head">
            <span class="track-title ${tr.eu ? 'eu' : ''}">${esc(tr.title || '')}</span>
            ${(tr.provHtml || inlineNote) ? `<span class="track-head-right">${tr.provHtml || ''}${inlineNote ? `<span class="track-note">${esc(inlineNote)}</span>` : ''}</span>` : ''}
          </div>` : ''}
          ${subNote ? `<div class="track-subnote">${esc(subNote)}</div>` : ''}
          <div ${pipeId && i === 0 ? `id="${esc(pipeId)}"` : ''}>
            <div class="track-horiz ${mode === 'horizontal' ? '' : 'hide'}">${renderStepTrack(tr.steps)}</div>
            <div class="track-vert ${mode === 'vertical' ? '' : 'hide'}">${renderStepTrackVertical(tr.steps)}</div>
          </div>
        </div>`;
        }).join('')}
        <div class="path-legend" aria-label="Legenda etapów">
          <div class="path-legend-keys">${legendItems.join('')}</div>
          ${hasParallelEu ? `<span class="path-legend-hint">PE i Rada pracują równolegle w I czytaniu</span>` : ''}
        </div>
        ${footHtml ? `<div class="atoz-foot" ${footId ? `id="${esc(footId)}"` : ''}>${footHtml}</div>` : ''}
      </div>
    </section>`;
  }

  function enhanceVerdictExpands(root = document) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('.verdict-fv').forEach(el => {
      const box = el.closest('.verdict-fact');
      if (!box) return;
      let btn = box.querySelector('.verdict-more-btn');
      const isExpanded = el.classList.contains('expanded');
      if (isExpanded) return;
      const overflows = el.scrollHeight > el.clientHeight + 2;
      el.classList.toggle('is-clamped', overflows);
      if (overflows && !btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'verdict-more-btn';
        btn.textContent = 'Rozwiń ↓';
        btn.addEventListener('click', () => {
          const open = el.classList.toggle('expanded');
          btn.textContent = open ? 'Zwiń ↑' : 'Rozwiń ↓';
        });
        el.insertAdjacentElement('afterend', btn);
      } else if (!overflows && btn) {
        btn.remove();
      }
    });
  }

  function renderVerdictCard({ tone = '', status = '', statusId = '', sub = '', subId = '', facts = [] }) {
    return `<div class="verdict-card">
      <div class="verdict-top">
        <div>
          <div class="verdict-k ${esc(tone)}"><span class="verdict-dot" aria-hidden="true"></span>Etap bieżący</div>
          <div class="verdict-v" ${statusId ? `id="${esc(statusId)}"` : ''}>${esc(status)}</div>
        </div>
        ${sub ? `<div class="verdict-sub" ${subId ? `id="${esc(subId)}"` : ''}>${esc(sub)}</div>` : ''}
      </div>
      ${facts.length ? `<div class="verdict-facts">
        ${facts.map(f => `<div class="verdict-fact">
          <div class="verdict-fk">${esc(f.k)}</div>
          <div class="verdict-fv" ${f.vid ? `id="${esc(f.vid)}"` : ''} title="${esc(f.v)}">${esc(f.v)}</div>
          <div class="verdict-fs" ${f.sid ? `id="${esc(f.sid)}"` : ''}>${f.sHtml != null ? f.sHtml : esc(f.s || '')}</div>
        </div>`).join('')}
      </div>` : ''}
    </div>`;
  }

  function renderCurrentTextBar({ id = '', tone = '', kLabel = '', version = '', date = '', note = '', links = [] }) {
    const seen = new Set();
    const valid = (links || []).filter(l => {
      if (!l || !l.url || !l.label || seen.has(l.url)) return false;
      seen.add(l.url);
      return true;
    });
    if (!valid.length) return id ? `<div id="${esc(id)}"></div>` : '';
    const dtTxt = /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? fmt(date) : (date || '');
    const headLbl = kLabel || (tone === 'ok' ? 'Tekst opublikowany' : (tone === 'warn' ? 'Najnowsza wersja po pracach' : 'Aktualna treść'));
    const inner = `<div class="curtext-bar ${esc(tone)}" role="region" aria-label="${esc(headLbl)}">
      <div class="curtext-main">
        <div class="curtext-k"><span>${esc(headLbl)}</span>${dtTxt ? `<span class="curtext-date">· ${esc(dtTxt)}</span>` : ''}</div>
        <div class="curtext-v">${esc(version)}</div>
        ${note ? `<div class="curtext-note">${esc(note)}</div>` : ''}
      </div>
      <div class="curtext-links">
        ${valid.map((l, idx) => `<a class="curtext-btn ${l.primary ?? idx === 0 ? 'primary' : ''}" href="${esc(l.url)}" ${l.ext === false ? '' : 'target="_blank" rel="noopener"'}>${esc(l.label)} ${l.ext === false ? '→' : ICO_EXT}</a>`).join('')}
      </div>
    </div>`;
    return id ? `<div id="${esc(id)}">${inner}</div>` : inner;
  }

  function renderRadarSignalsV2(list, openId = '') {
    if (!list || !list.length) return '';
    return `<div class="ed-sig-list">${list.map(sig => {
      const sev = sig.severity || 'info';
      const sevLbl = sev === 'critical' ? 'Pilne' : (sev === 'warn' ? 'Termin' : 'Nowe');
      const isOpen = !!(openId && sig.id === openId);
      const shortSum = truncSentences(sig.summary || '', 190);
      const hasMoreSum = shortSum.length < String(sig.summary || '').trim().length;
      return `<article class="ed-sig ${esc(sev)}" data-sig-id="${esc(sig.id || '')}">
        <div class="ed-sig-meta">
          <div class="ed-sig-meta-l">
            <span class="ed-sev"><span class="ed-sev-dot" aria-hidden="true"></span>${sevLbl}</span>
            <span class="muted">·</span>
            <span class="ed-sig-tag">${esc(sig.tag || 'Sygnał')}</span>
          </div>
          <span class="mono xs muted">${fmt(sig.date)}</span>
        </div>
        <h3 class="ed-sig-title">${esc(sig.title)}</h3>
        <p class="ed-sig-sum">${esc(shortSum)}</p>
        ${sig.action ? `<div class="ed-sig-act"><b>Zalecenie:</b> ${esc(sig.action)}</div>` : ''}
        <details class="ed-sig-more" ${isOpen ? 'open' : ''}>
          <summary>Źródła (${(sig.sources || []).length})</summary>
          <div class="ed-sig-more-body">
            ${hasMoreSum ? `<p>${esc(sig.summary)}</p>` : ''}
            <div class="sig-links">
              ${(sig.sources || []).map(src => `<a class="ext-link" href="${esc(src.url)}" target="_blank" rel="noopener">${esc(src.label)} ${ICO_EXT}</a>`).join('')}
              ${sig.checked ? `<span class="mono xs muted">Zweryfikowano: ${fmt(sig.checked)}</span>` : ''}
            </div>
          </div>
        </details>
      </article>`;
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

  const SECTOR_META = {
    industry: { slug: 'przemysl', short: 'Przemysł' },
    cyber: { slug: 'cyber', short: 'Cyber' },
    esg: { slug: 'esg', short: 'ESG i Energia' },
    finance: { slug: 'finanse', short: 'Finanse' },
  };

  /* ---------- VIEW 1: SERENE, DRAMATIC START PAGE (#/ — Signa Cobalt & Cyan) ---------- */
  function vLanding() {
    const overdueNT = D.overdue.filter(o => {
      if (TECH_DIR.test(o.t)) return false;
      const eu = o.proc ? euById.get(o.proc) : null;
      if (eu && directiveDelayInfo(eu).partialOverdue) return false;
      return true;
    });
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

    const fmtInt = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
    const openActive = (D.openConsultations || []).filter(o => o.end && o.end >= TODAY);
    const openTop = openActive.slice(0, 4);
    const seenSigSector = new Set();
    const topSignals = [...(D.signals || [])]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .filter(s => {
        if (seenSigSector.has(s.sector)) return false;
        seenSigSector.add(s.sector);
        return true;
      })
      .slice(0, 4);
    const totalAll = ALL.length;

    setTimeout(() => {
      const inp = $('#lp-q');
      const clr = $('#lp-clr');
      const dd = $('#lp-dd');
      if (!inp || !dd) return;

      let selIdx = -1;
      function syncSel() {
        const rows = $$('.live-dd-item', dd);
        rows.forEach((el, i) => el.classList.toggle('sel', i === selIdx));
      }

      function renderDiscoverDD() {
        const recents = getRecentSearches();
        dd.innerHTML = `<div class="dd-discover">
          ${recents.length ? `<div class="dd-disc-sec">
            <div class="dd-disc-head"><span>Ostatnio wyszukiwane</span><button type="button" class="dd-disc-clr" id="lp-clr-rec">Wyczyść</button></div>
            <div class="live-dd-chips">${recents.map(s => `<button type="button" class="live-dd-chip" data-sugg="${esc(s)}">${esc(s)}</button>`).join('')}</div>
          </div>` : ''}
          <div class="dd-disc-sec">
            <div class="dd-disc-head"><span>Szybki wybór pakietów UE ↔ PL</span><span class="mono xs muted">Ctrl+K / /</span></div>
            <div class="live-dd-chips">${QUICK_TOPICS.map(t => `<button type="button" class="live-dd-chip" data-sugg="${esc(t.q)}">${esc(t.label)}</button>`).join('')}</div>
          </div>
        </div>`;
        $('#lp-clr-rec', dd)?.addEventListener('click', e => {
          e.stopPropagation();
          clearRecentSearches();
          renderDiscoverDD();
        });
        $$('[data-sugg]', dd).forEach(b => b.addEventListener('click', e => {
          e.stopPropagation();
          inp.value = b.dataset.sugg;
          updateDD();
          inp.focus();
        }));
        dd.classList.remove('hide');
      }

      function updateDD() {
        const val = inp.value.trim();
        clr.classList.toggle('hide', !val);
        selIdx = -1;
        if (!val) {
          if (document.activeElement === inp) renderDiscoverDD();
          else { dd.classList.add('hide'); dd.innerHTML = ''; }
          return;
        }
        const hits = runSearch({ q: val, scope: 'all', sort: 'relevance' });
        const terms = hits.matchTerms || [];
        const top = hits.slice(0, 7);
        if (!top.length) {
          const sugg = ['CBAM', 'PPWR', 'NIS2', 'CRA', 'F-gazy', 'Maszynowe', 'UC100'];
          dd.innerHTML = `<div class="live-dd-empty">
            <div class="small muted">Brak wyników dla „${esc(val)}”. Spróbuj krótszego hasła, numeru procedury UE, symbolu UC/UD albo jednego z przykładów:</div>
            <div class="live-dd-chips">${sugg.map(s => `<button type="button" class="live-dd-chip" data-sugg="${esc(s)}">${esc(s)}</button>`).join('')}</div>
          </div>`;
          $$('[data-sugg]', dd).forEach(b => b.addEventListener('click', e => {
            e.stopPropagation();
            inp.value = b.dataset.sugg;
            updateDD();
            inp.focus();
          }));
        } else {
          const conceptHtml = hits.concept ? renderConceptBanner(hits.concept, true) : '';
          const noteHtml = hits.correctedQuery
            ? `<div class="live-dd-note">Najbliższe trafienia (korekta literówki: „${esc(hits.correctedQuery)}”)</div>`
            : '';
          dd.innerHTML = conceptHtml + noteHtml + top.map(({ it, matchedEn }) => {
            const titleHtml = highlightMatch(it.title, terms);
            const snipHtml = buildMatchSnippet(it, terms, 105);
            const codeHtml = highlightMatch(it.code, terms);
            return `<a class="live-dd-item" href="${esc(it.href)}" ${it.ext ? 'target="_blank" rel="noopener"' : ''}>
              <div style="min-width:0;flex:1">
                <div class="rrow-meta" style="margin-bottom:3px">
                  <span class="rrow-src ${itemSourceCls(it)}">${esc(itemSourceLabel(it, true))}</span>
                  <span>·</span><span>${codeHtml}</span>
                  ${it.date ? `<span>·</span><span>${fmt(it.date)}</span>` : ''}
                </div>
                <div class="live-dd-title">${titleHtml}${it.ext ? ' ' + ICO_EXT : ''}</div>
                ${snipHtml ? `<div class="live-dd-snip">${snipHtml}</div>` : (matchedEn && it.titleEn ? `<div class="rrow-en">EN: ${highlightMatch(it.titleEn, terms)}</div>` : '')}
              </div>
              <span class="status-txt xs" style="flex-shrink:0;padding-top:2px"><span class="sdot ${it.stDot}"></span>${esc(it.stTxt)}</span>
            </a>`;
          }).join('') +
            `<a class="live-dd-foot" href="#/projekty?q=${encodeURIComponent(val)}"><span>Wszystkie wyniki (${fmtInt(hits.length)}) dla „${esc(val)}”</span><span>Enter →</span></a>`;
          $$('a.live-dd-item, a.live-dd-foot', dd).forEach(a => a.addEventListener('click', () => pushRecentSearch(val)));
        }
        dd.classList.remove('hide');
      }

      inp.addEventListener('input', updateDD);
      inp.addEventListener('focus', () => {
        if (inp.value.trim()) { if (dd.classList.contains('hide')) updateDD(); }
        else renderDiscoverDD();
      });
      inp.addEventListener('keydown', e => {
        const rows = $$('.live-dd-item', dd);
        if (e.key === 'ArrowDown' && rows.length && !dd.classList.contains('hide')) {
          e.preventDefault();
          selIdx = (selIdx + 1) % rows.length;
          syncSel();
        } else if (e.key === 'ArrowUp' && rows.length && !dd.classList.contains('hide')) {
          e.preventDefault();
          selIdx = selIdx <= 0 ? rows.length - 1 : selIdx - 1;
          syncSel();
        } else if (e.key === 'Enter') {
          const curVal = inp.value.trim();
          if (selIdx >= 0 && rows[selIdx]) {
            e.preventDefault();
            if (curVal) pushRecentSearch(curVal);
            const href = rows[selIdx].getAttribute('href') || '#/';
            if (rows[selIdx].target === '_blank') window.open(href, '_blank', 'noopener');
            else location.hash = href;
          } else if (curVal) {
            e.preventDefault();
            pushRecentSearch(curVal);
            location.hash = '#/projekty?q=' + encodeURIComponent(curVal);
          }
        } else if (e.key === 'Escape') {
          dd.classList.add('hide');
          selIdx = -1;
        }
      });
      clr.addEventListener('click', e => { e.stopPropagation(); inp.value = ''; inp.focus(); renderDiscoverDD(); });
      if (!window.__lpDocClickWired) {
        window.__lpDocClickWired = true;
        document.addEventListener('click', e => {
          const curDd = $('#lp-dd');
          if (curDd && !e.target.closest('.lp-search-wrap')) curDd.classList.add('hide');
        });
      }
    }, 0);

    return `<div class="view">
      <section class="lp-hero">
        <div class="lp-hero-bg" aria-hidden="true">
          <video class="lp-hero-video" autoplay muted loop playsinline preload="auto" poster="assets/media/hero-eu-poster.jpg?v=4" tabindex="-1">
            <source src="assets/media/hero-eu.mp4?v=4" type="video/mp4">
          </video>
          <div class="lp-hero-scrim"></div>
        </div>
        <div class="wrap">
          <div class="lp-hero-inner">
            <h1 class="lp-title"><span class="lp-title-line">Prawo UE i Polski.</span><span class="lp-title-line">Od projektu do ustawy.</span></h1>
            <p class="subtitle">Wyszukaj dowolny projekt albo otwórz radar dla swojego sektora.</p>

            <div class="lp-search-wrap">
              <div class="search-box">
                <span class="muted">${ICO_SEARCH}</span>
                <input id="lp-q" type="text" aria-label="Wyszukaj sprawę prawną w UE lub Polsce" placeholder="Szukaj" autocomplete="off">
                <button type="button" id="lp-clr" class="search-clear hide" aria-label="Wyczyść">×</button>
                <a class="search-go-btn" href="#/projekty" aria-label="Szukaj" title="Szukaj" onclick="const v=document.getElementById('lp-q').value.trim();if(v){this.href='#/projekty?q='+encodeURIComponent(v)}">${ICO_ARROW_R}</a>
              </div>
              <div id="lp-dd" class="live-dd hide"></div>
            </div>

            <div class="lp-radar-strip" aria-label="Wybierz radar branżowy">
              <a class="lp-radar-card" href="#/radar/przemysl">
                <div class="lp-radar-card-head">
                  <span class="lp-radar-title">Przemysł &amp; Produkt</span>
                  <span class="lp-radar-arrow">Otwórz →</span>
                </div>
                <div class="lp-radar-topics">CBAM · PPWR / ROP · ESPR · EUDR · REACH · Baterie</div>
              </a>
              <a class="lp-radar-card cyber" href="#/radar/cyber">
                <div class="lp-radar-card-head">
                  <span class="lp-radar-title">Cyber &amp; Produkty Cyfrowe</span>
                  <span class="lp-radar-arrow">Otwórz →</span>
                </div>
                <div class="lp-radar-topics">CRA · AI Act · NIS2 / KSC · DORA · ENISA</div>
              </a>
              <a class="lp-radar-card esg" href="#/radar/esg">
                <div class="lp-radar-card-head">
                  <span class="lp-radar-title">ESG &amp; Energia</span>
                  <span class="lp-radar-arrow">Otwórz →</span>
                </div>
                <div class="lp-radar-topics">CSRD / Omnibus · CSDDD · ETS / ETS2 · RED III · EPBD · F-gazy</div>
              </a>
              <a class="lp-radar-card finanse" href="#/radar/finanse">
                <div class="lp-radar-card-head">
                  <span class="lp-radar-title">Finanse &amp; Płatności</span>
                  <span class="lp-radar-arrow">Otwórz →</span>
                </div>
                <div class="lp-radar-topics">MiCA · AML / AMLA · PSD3 / PSR · CRR3 / CRD6 · FiDA · DORA</div>
              </a>
            </div>
          </div>
        </div>
      </section>

      <section class="band paper">
        <div class="wrap">
          <div class="row-between">
            <h2 class="sec-title" style="margin:0">Dziś najważniejsze</h2>
            <a class="small quiet-link" href="#/projekty">Wszystkie ${fmtInt(totalAll)} →</a>
          </div>
          <div class="two-col">
            <div>
              <div class="feed-col-head">
                <h3>Kluczowe sygnały</h3>
                <a class="xs quiet-link" href="#/radar/przemysl">Radary →</a>
              </div>
              ${topSignals.map(sig => {
                const sm = SECTOR_META[sig.sector] || SECTOR_META.industry;
                const targetHref = `#/radar/${sm.slug}?sig=${encodeURIComponent(sig.id || '')}`;
                const tagCls = sig.severity === 'critical' ? 'urgent' : 'info';
                return `<a class="feed-row" href="${targetHref}" title="${esc(sig.title)}">
                  <div style="min-width:0">
                    <div class="feed-row-t">${esc(sig.title)}</div>
                    <div class="feed-row-m">${esc(sig.tag)} · ${fmt(sig.date)} · ${esc(sm.short)}</div>
                  </div>
                  <span class="feed-tag ${tagCls}">${sig.severity === 'critical' ? 'Pilne' : 'Info'}</span>
                </a>`;
              }).join('')}
            </div>

            <div>
              <div class="feed-col-head">
                <h3>Zamykają się konsultacje KE</h3>
                <a class="xs quiet-link" href="#/konsultacje">Wszystkie ${openActive.length} →</a>
              </div>
              ${openTop.map(o => {
                const left = diffDays(TODAY, o.end);
                const lbl = left === 0 ? 'dziś' : (left === 1 ? '1 dzień' : `${left} dni`);
                return `<a class="feed-row" href="#/hys/${encodeURIComponent(o.id)}" title="${esc(o.t)}">
                  <div style="min-width:0">
                    <div class="feed-row-t">${esc(o.t)}</div>
                    <div class="feed-row-m">${esc(o.dg || 'KE')} · do ${fmt(o.end)}</div>
                  </div>
                  <span class="feed-tag">${lbl}</span>
                </a>`;
              }).join('')}
            </div>
          </div>
        </div>
      </section>

      <section class="band">
        <div class="wrap">
          <div class="lp-pillars">
            <div class="lp-pillar">
              <div class="lp-pillar-num">${fmtInt(avgOverdueDays || 402)}<span>dni</span></div>
              <div class="lp-pillar-lbl">Średnie opóźnienie wdrożeń <b>${overdueNT.length} dyrektyw UE</b> w Polsce (${D.infringements.length} skarg w TSUE).</div>
              <a class="lp-pillar-link" href="#/opoznienia">Opóźnienia →</a>
            </div>
            <div class="lp-pillar">
              <div class="lp-pillar-num">${fmtInt(cntDel + cntImpl + cntComit)}</div>
              <div class="lp-pillar-lbl">Aktów delegowanych, wykonawczych i projektów w Komitologii KE (Poziom 2).</div>
              <a class="lp-pillar-link" href="#/projekty?scope=sec">Akty UE →</a>
            </div>
            <div class="lp-pillar">
              <div class="lp-pillar-num">${fmtInt(openActive.length)}</div>
              <div class="lp-pillar-lbl">Otwartych konsultacji publicznych KE, w których firmy mogą jeszcze zgłosić uwagi.</div>
              <a class="lp-pillar-link" href="#/konsultacje">Konsultacje →</a>
            </div>
          </div>

          <details class="quiet-disclosure">
            <summary>Statystyki instytucji (KE i Polska)</summary>
            <div class="quiet-disclosure-body">
              <div class="stats-pair" style="margin-top:0;padding-top:0;border-top:0">
                <div>
                  <div class="feed-col-head" style="margin-bottom:6px">
                    <h3>Najaktywniejsze dyrekcje Komisji Europejskiej</h3>
                    <a class="xs ext-link" href="#/projekty?scope=eu">Sprawy UE →</a>
                  </div>
                  <p class="xs muted" style="margin:0 0 10px">Zebrano ${(totalHysFb / 1e6).toFixed(2).replace('.', ',')} mln opinii w Have Your Say. Kliknij dyrekcję, aby odfiltrować projekty.</p>
                  <div class="min-bars">
                    ${topDg.map(([dg, cnt]) => `<a class="min-row" href="#/projekty?scope=eu&dg=${encodeURIComponent(dg)}">
                      <span class="min-name">${esc(dgName(dg))}</span>
                      <span class="min-track"><span class="min-fill eu" style="width:${Math.round((cnt / maxDg) * 100)}%"></span></span>
                      <span class="min-cnt">${cnt}</span>
                    </a>`).join('')}
                  </div>
                </div>
                <div>
                  <div class="feed-col-head" style="margin-bottom:6px">
                    <h3>Gdzie powstaje najwięcej przepisów w Polsce</h3>
                    <a class="xs ext-link" href="#/projekty?scope=wp">Wykaz RM →</a>
                  </div>
                  <p class="xs muted" style="margin:0 0 10px">Mediana prac nad ustawami UE w Sejmie: <b>${D.stats.sejmUeDur?.median || '44'} dni</b>. Kliknij resort, aby zobaczyć otwarte projekty.</p>
                  <div class="min-bars">
                    ${topMin.map(([org, cnt]) => `<a class="min-row" href="#/projekty?scope=wp&org=${encodeURIComponent(org)}&stage=open">
                      <span class="min-name">${esc(org)}</span>
                      <span class="min-track"><span class="min-fill" style="width:${Math.round((cnt / maxMin) * 100)}%"></span></span>
                      <span class="min-cnt">${cnt}</span>
                    </a>`).join('')}
                  </div>
                </div>
              </div>
            </div>
          </details>
        </div>
      </section>

      <section class="band paper lead-band">
        <div class="wrap">
          <div class="lead-card">
            <div class="lead-copy">
              <div class="lead-eyebrow">Aby uzyskać pełny dostęp, wypełnij formularz</div>
              <h2>Zainteresowany?</h2>
              <p>Zostaw e-mail, jeśli chcesz dostawać alerty regulacyjne, przetestować platformę w zespole lub porozmawiać o konkretnym obszarze prawa UE i Polski.</p>
              <a class="lead-about-link" href="#/o-nas">Poznaj twórców →</a>
            </div>
            <div class="lead-form-col">
              ${renderContactFormHtml({ idPrefix: 'home-c', sourceLabel: 'Strona startowa', compact: true })}
            </div>
          </div>
        </div>
      </section>
    </div>`;
  }

  function formatStageHtml(stTxt) {
    const raw = String(stTxt || '').trim();
    if (!raw) return '';
    const keepUnits = s => esc(s).replace(/\b(do|od|za|w|z|na)\s+(\d)/gi, '$1&nbsp;$2');
    const sepIdx = raw.indexOf(' · ');
    if (sepIdx > 0) {
      const main = raw.slice(0, sepIdx).trim();
      const sub = raw.slice(sepIdx + 3).trim();
      return `<span class="stage-lines"><span class="stage-main">${keepUnits(main)}</span><span class="stage-sub">${keepUnits(sub)}</span></span>`;
    }
    const doMatch = raw.match(/^(.+?)\s+((?:do|od)\s+\d{2}\.\d{2}\.\d{4}.*)$/i);
    if (doMatch) {
      return `<span class="stage-lines"><span class="stage-main">${keepUnits(doMatch[1].trim())}</span><span class="stage-sub">${keepUnits(doMatch[2].trim())}</span></span>`;
    }
    return `<span class="stage-lines"><span class="stage-main">${keepUnits(raw)}</span></span>`;
  }

  /* ---------- VIEW 2: FULL BILINGUAL FACETED SEARCH (#/projekty) ---------- */
  function vSearch(qStr) {
    const params = new URLSearchParams(qStr || '');
    if (qStr) {
      searchState.q = params.get('q') || '';
      searchState.topic = params.get('topic') || '';
      let sc = params.get('scope') || 'all';
      let tp = params.get('type') || '';
      if (tp === 'eu_pl' && sc === 'all') { sc = 'eu_pl'; tp = ''; }
      searchState.scope = sc;
      searchState.stage = params.get('stage') || (params.get('open') === '1' ? 'open' : '');
      searchState.actType = tp;
      searchState.year = params.get('year') || '';
      const rawSort = params.get('sort') || (searchState.q.trim() ? 'relevance' : 'newest');
      searchState.sort = (!searchState.q.trim() && rawSort === 'relevance') ? 'newest' : rawSort;
      searchState.org = params.get('org') || '';
      searchState.dg = params.get('dg') || '';
      searchState.limit = 25;
    } else {
      Object.assign(searchState, { q: '', topic: '', scope: 'all', stage: '', actType: '', year: '', sort: 'newest', org: '', dg: '', limit: 25 });
    }

    if (searchState.q.trim()) pushRecentSearch(searchState.q.trim());

    setTimeout(() => {
      const inp = $('#q-input');
      const clearBtn = $('#q-clear');
      const listEl = $('#q-list');
      const barEl = $('#q-bar');
      const conceptEl = $('#q-concept');
      const moreWrap = $('#q-more');
      const activeWrap = $('#q-active-chips');
      const selTopic = $('#f-topic');
      const selScope = $('#f-scope');
      const selStage = $('#f-stage');
      const selType = $('#f-type');
      const selYear = $('#f-year');
      const selSort = $('#f-sort');
      if (!inp || !listEl || !selScope) return;

      // Snapshot clean base labels for live facet count formatting
      [selTopic, selScope, selStage, selType, selYear].forEach(sel => {
        if (!sel) return;
        Array.from(sel.options).forEach(o => { if (!o.dataset.base) o.dataset.base = o.textContent.trim(); });
      });

      const getOptBase = (sel, val) => {
        if (!sel) return val;
        const opt = Array.from(sel.options).find(o => o.value === val);
        return opt ? (opt.dataset.base || opt.textContent.trim()) : val;
      };

      let resetNotice = '';

      function syncUrl(push = false) {
        const sp = new URLSearchParams();
        if (searchState.q.trim()) sp.set('q', searchState.q.trim());
        if (searchState.topic) sp.set('topic', searchState.topic);
        if (searchState.scope && searchState.scope !== 'all') sp.set('scope', searchState.scope);
        if (searchState.stage) sp.set('stage', searchState.stage);
        if (searchState.actType) sp.set('type', searchState.actType);
        if (searchState.year) sp.set('year', searchState.year);
        const defSort = searchState.q.trim() ? 'relevance' : 'newest';
        if (searchState.sort && searchState.sort !== defSort) sp.set('sort', searchState.sort);
        if (searchState.org) sp.set('org', searchState.org);
        if (searchState.dg) sp.set('dg', searchState.dg);
        const nextHash = '#/projekty' + (sp.toString() ? '?' + sp.toString() : '');
        if (location.hash !== nextHash) {
          try {
            if (push) history.pushState(null, '', nextHash);
            else history.replaceState(null, '', nextHash);
            lastRoutedHash = nextHash;
          } catch {}
        }
      }

      function syncSelectValuesAndStyles() {
        if (selTopic) { selTopic.value = searchState.topic; selTopic.classList.toggle('active', !!searchState.topic); }
        if (selScope) { selScope.value = searchState.scope; selScope.classList.toggle('active', searchState.scope !== 'all'); }
        if (selStage) { selStage.value = searchState.stage; selStage.classList.toggle('active', !!searchState.stage); }
        if (selType) { selType.value = searchState.actType; selType.classList.toggle('active', !!searchState.actType); }
        if (selYear) { selYear.value = searchState.year; selYear.classList.toggle('active', !!searchState.year); }
        if (selSort) {
          const relOpt = Array.from(selSort.options).find(o => o.value === 'relevance');
          if (relOpt) relOpt.disabled = !searchState.q.trim();
          if (!searchState.q.trim() && searchState.sort === 'relevance') searchState.sort = 'newest';
          selSort.value = searchState.sort;
          selSort.classList.toggle('active', searchState.sort !== (searchState.q.trim() ? 'relevance' : 'newest'));
        }
      }

      function updateFacetDropdowns(qBaseItems) {
        const counts = computeFacetCounts(qBaseItems, searchState);
        const fmtN = n => Number(n || 0).toLocaleString('pl-PL');

        if (selTopic) {
          Array.from(selTopic.options).forEach(o => {
            const v = o.value;
            const c = counts.topic[v] || 0;
            const cb = counts.topicBase[v] || 0;
            const shownC = c > 0 ? c : cb;
            o.textContent = `${o.dataset.base} (${fmtN(shownC)})`;
            o.disabled = !!v && cb === 0 && v !== searchState.topic;
          });
        }
        if (selScope) {
          Array.from(selScope.options).forEach(o => {
            const v = o.value;
            const c = counts.scope[v] || 0;
            const cb = counts.scopeBase[v] || 0;
            const shownC = c > 0 ? c : cb;
            o.textContent = `${o.dataset.base} (${fmtN(shownC)})`;
            o.disabled = v !== 'all' && cb === 0 && v !== searchState.scope;
          });
        }
        if (selStage) {
          Array.from(selStage.options).forEach(o => {
            const v = o.value;
            const c = counts.stage[v] || 0;
            o.textContent = `${o.dataset.base} (${fmtN(c)})`;
            o.disabled = !!v && c === 0 && v !== searchState.stage;
          });
        }
        if (selType) {
          Array.from(selType.options).forEach(o => {
            const v = o.value;
            const c = counts.actType[v] || 0;
            o.textContent = `${o.dataset.base} (${fmtN(c)})`;
            o.disabled = !!v && c === 0 && v !== searchState.actType;
          });
        }
        if (selYear) {
          Array.from(selYear.options).forEach(o => {
            const v = o.value;
            const c = counts.year[v] || 0;
            o.textContent = `${o.dataset.base} (${fmtN(c)})`;
            o.disabled = !!v && c === 0 && v !== searchState.year;
          });
        }
      }

      function reconcileConflicts(changedKey) {
        resetNotice = '';
        if (runSearch(searchState).length > 0) return;
        const orders = {
          scope: ['org', 'dg', 'stage', 'actType', 'year'],
          topic: ['org', 'dg', 'stage', 'actType', 'year', 'scope'],
          stage: ['org', 'dg', 'actType', 'year', 'scope'],
          actType: ['org', 'dg', 'stage', 'year', 'scope'],
          year: ['stage', 'actType', 'org', 'dg'],
        };
        const candidates = (orders[changedKey] || []).filter(k => {
          if (k === 'scope') return searchState.scope !== 'all';
          return !!searchState[k];
        });
        if (!candidates.length) return;

        const describeDrop = k => {
          if (k === 'org') return `Resort (${searchState.org})`;
          if (k === 'dg') return `Dyrekcja KE (${dgName(searchState.dg)})`;
          if (k === 'scope') return `Źródło (${getOptBase(selScope, searchState.scope)})`;
          if (k === 'stage') return `Etap (${getOptBase(selStage, searchState.stage)})`;
          if (k === 'actType') return `Rodzaj (${getOptBase(selType, searchState.actType)})`;
          if (k === 'year') return `Rok (${getOptBase(selYear, searchState.year)})`;
          return k;
        };

        // 1) Prefer dropping a single conflicting filter if that restores results
        for (const k of candidates) {
          const trial = { ...searchState, [k]: k === 'scope' ? 'all' : '' };
          if (runSearch(trial).length > 0) {
            const lbl = describeDrop(k);
            searchState[k] = k === 'scope' ? 'all' : '';
            resetNotice = `Dopasowano filtry — wyzerowano: ${lbl}`;
            return;
          }
        }
        // 2) Otherwise drop conflicting filters progressively; rollback if even all dropped gives 0
        const snap = { ...searchState };
        const dropped = [];
        for (const k of candidates) {
          dropped.push(describeDrop(k));
          searchState[k] = k === 'scope' ? 'all' : '';
          if (runSearch(searchState).length > 0) {
            resetNotice = `Dopasowano filtry — wyzerowano: ${dropped.join(', ')}`;
            return;
          }
        }
        Object.assign(searchState, snap);
      }

      function renderResults(pushHistory = false) {
        syncSelectValuesAndStyles();
        syncUrl(pushHistory);

        const qTrim = searchState.q.trim();
        const qBaseItems = qTrim
          ? runSearch({ q: qTrim, scope: 'all', sort: 'newest' }).map(r => r.it)
          : ALL;
        updateFacetDropdowns(qBaseItems);

        const res = runSearch(searchState);
        clearBtn.classList.toggle('hide', !searchState.q);

        if (conceptEl) {
          const activeConcept = (qTrim && res.concept)
            ? res.concept
            : (searchState.topic.startsWith('concept:') ? CONCEPT_BY_ID.get(searchState.topic.slice(8)) : null);
          conceptEl.innerHTML = activeConcept ? renderConceptBanner(activeConcept, false) : '';
        }

        const hasAnyFilter = !!(qTrim || searchState.topic || searchState.scope !== 'all' || searchState.stage || searchState.actType || searchState.year || searchState.org || searchState.dg);
        if (activeWrap) {
          const chips = [];
          if (searchState.topic) chips.push(`<button type="button" class="pill on" data-clr="topic">Temat: ${esc(getOptBase(selTopic, searchState.topic))} ×</button>`);
          if (searchState.scope !== 'all') chips.push(`<button type="button" class="pill on" data-clr="scope">Źródło: ${esc(getOptBase(selScope, searchState.scope))} ×</button>`);
          if (searchState.stage) chips.push(`<button type="button" class="pill on" data-clr="stage">Etap: ${esc(getOptBase(selStage, searchState.stage))} ×</button>`);
          if (searchState.actType) chips.push(`<button type="button" class="pill on" data-clr="actType">Rodzaj: ${esc(getOptBase(selType, searchState.actType))} ×</button>`);
          if (searchState.year) chips.push(`<button type="button" class="pill on" data-clr="year">Rok: ${esc(getOptBase(selYear, searchState.year))} ×</button>`);
          if (searchState.org) chips.push(`<button type="button" class="pill on" data-clr="org">Resort: ${esc(searchState.org)} ×</button>`);
          if (searchState.dg) chips.push(`<button type="button" class="pill on" data-clr="dg">Dyrekcja KE: ${esc(dgName(searchState.dg))} ×</button>`);
          if (hasAnyFilter) chips.push(`<button type="button" class="btn sm" id="clr-all-f">Wyczyść filtry</button>`);
          if (resetNotice) chips.push(`<span class="f-reset-note">${esc(resetNotice)}</span>`);
          activeWrap.innerHTML = chips.join('');

          $$('#q-active-chips [data-clr]').forEach(btn => btn.addEventListener('click', () => {
            const k = btn.dataset.clr;
            resetNotice = '';
            searchState[k] = k === 'scope' ? 'all' : '';
            searchState.limit = 25;
            renderResults(true);
          }));
          $('#clr-all-f')?.addEventListener('click', () => {
            resetNotice = '';
            Object.assign(searchState, { q: '', topic: '', scope: 'all', stage: '', actType: '', year: '', sort: 'newest', org: '', dg: '', limit: 25 });
            if (inp) inp.value = '';
            renderResults(true);
          });
        }

        const shown = res.slice(0, searchState.limit);
        const terms = res.matchTerms || [];
        barEl.innerHTML = qTrim
          ? `<span>Znaleziono <b style="color:var(--ink)">${res.length.toLocaleString('pl-PL')}</b> wyników dla „${esc(qTrim)}”${res.correctedQuery ? ` <span class="muted">(korekta: „${esc(res.correctedQuery)}”)</span>` : ''}</span><span class="results-bar-dot" aria-hidden="true">·</span><span>PL + EN</span>`
          : `<span>Sprawy: <b style="color:var(--ink)">${res.length.toLocaleString('pl-PL')}</b></span><span class="results-bar-dot" aria-hidden="true">·</span><span>aktualizacja: ${fmtFreshness()}</span>`;

        const inferSearchArea = () => {
          const tp = searchState.topic || '';
          if (tp === 'sector:przemysl') return 'Przemysł & Produkt';
          if (tp === 'sector:cyber') return 'Cyber & AI';
          if (tp === 'sector:esg') return 'ESG & Energia';
          if (tp === 'sector:finanse') return 'Finanse';
          const cId = res.concept?.id || (tp.startsWith('concept:') ? tp.slice(8) : '');
          if (['ppwr', 'cbam', 'espr', 'eudr', 'baterie', 'reach'].includes(cId)) return 'Przemysł & Produkt';
          if (['cra', 'ai_act', 'nis2', 'dora'].includes(cId)) return 'Cyber & AI';
          if (['csrd', 'csddd', 'ets', 'red3', 'epbd', 'fgazy'].includes(cId)) return 'ESG & Energia';
          if (['mica', 'aml', 'psd3', 'crr3', 'fida'].includes(cId)) return 'Finanse';
          return 'Cały serwis';
        };
        const detectedArea = inferSearchArea();
        const shortQ = qTrim ? trunc(qTrim, 28) : '';
        const prefillNote = qTrim
          ? `Interesuje mnie monitoring i alerty dla tematu: „${qTrim}”.`
          : (detectedArea !== 'Cały serwis' ? `Interesuje mnie pełny dostęp i alerty dla obszaru: ${detectedArea}.` : '');
        const openSmartForm = src => window.__openContactModal({
          source: src,
          area: detectedArea,
          note: prefillNote,
        });

        const topCtaBtn = $('#q-cta-top');
        if (topCtaBtn) {
          topCtaBtn.textContent = shortQ
            ? `Alerty dla „${shortQ}” →`
            : (detectedArea !== 'Cały serwis' ? `Dostęp: ${detectedArea} →` : 'Pełny dostęp i alerty →');
          topCtaBtn.onclick = () => openSmartForm('Wyszukiwarka (nagłówek)');
        }
        const footCtaWrap = $('#q-cta-foot');
        if (footCtaWrap) {
          const footTitle = shortQ
            ? `Chcesz dostawać powiadomienia o zmianach dla „${esc(shortQ)}”?`
            : (detectedArea !== 'Cały serwis'
              ? `Chcesz stały monitoring dla sektora ${esc(detectedArea)}?`
              : 'Chcesz uzyskać pełny dostęp lub alerty e-mail dla swojego zespołu?');
          const footSub = shortQ
            ? 'Zostaw kontakt w formularzu — przygotujemy dostęp i alerty dopasowane do tego tematu.'
            : 'Wypełnij krótki formularz — odezwiemy się bezpośrednio i dopasujemy zakres regulacji.';
          footCtaWrap.innerHTML = `<div class="search-cta-bar">
            <div class="search-cta-copy">
              <div class="search-cta-t">${footTitle}</div>
              <div class="search-cta-s">${footSub}</div>
            </div>
            <button type="button" class="btn dark sm" id="q-cta-foot-btn">Wypełnij formularz →</button>
          </div>`;
          $('#q-cta-foot-btn')?.addEventListener('click', () => openSmartForm('Wyszukiwarka (dół)'));
        }

        const headEl = $('#q-head');
        if (!shown.length) {
          if (headEl) headEl.classList.add('hide');
          listEl.innerHTML = `<div class="box subtle mt-2">
            <p class="small" style="margin:0 0 12px">Brak wyników w bieżącym zestawie filtrów. Kliknij „Wyczyść wszystko” powyżej albo wpisz polską lub angielską nazwę (np. <code>CBAM</code>, <code>NIS2</code>, <code>PPWR</code>, <code>CRA</code>, <code>F-gazy</code>, <code>Maszynowe</code>), numer procedury, CELEX, <code>UC</code>/<code>UD</code> lub druk Sejmu.</p>
            <button type="button" class="btn sm" id="q-cta-empty-btn">${shortQ ? `Zgłoś temat „${esc(shortQ)}” przez formularz →` : 'Nie widzisz swojej regulacji? Wypełnij formularz →'}</button>
          </div>`;
          $('#q-cta-empty-btn')?.addEventListener('click', () => openSmartForm('Wyszukiwarka (brak wyników)'));
          moreWrap.innerHTML = '';
          return;
        }
        if (headEl) headEl.classList.remove('hide');
        listEl.innerHTML = shown.map(({ it, matchedEn }) => {
          const showEnSub = !!(it.titleEn && it.titleEn.trim() !== it.title.trim() && (matchedEn || searchState.scope === 'sec'));
          const titleHtml = terms.length ? highlightMatch(it.title, terms) : esc(it.title);
          const codeHtml = terms.length ? highlightMatch(it.code, terms) : esc(it.code);
          const stdPillsHtml = it.isHarmonisedStd && it.stds?.length ? renderStdPillsHtml(it.stds, it.raw?.stdTotal, terms, 4) : '';
          const snipHtml = terms.length && !showEnSub && !stdPillsHtml ? buildMatchSnippet(it, terms, 145) : '';
          const watched = isWatched(it.uid);
          return `<a class="rrow" href="${esc(it.href)}" ${it.ext ? 'target="_blank" rel="noopener"' : ''}>
          <div class="rtype-col">
            <span class="rtype-badge ${esc(it.typeCls || '')}">${esc(it.typeLabel || 'Sprawa')}</span>
            <span class="rtype-code">${codeHtml}</span>
          </div>
          <div class="rrow-main">
            <div class="rrow-title">${titleHtml}</div>
            ${showEnSub ? `<div class="rrow-en">EN: ${terms.length ? highlightMatch(it.titleEn, terms) : esc(it.titleEn)}</div>` : ''}
            ${stdPillsHtml}
            ${snipHtml ? `<div class="rrow-snip">${snipHtml}</div>` : ''}
            <div class="rrow-meta">
              <span class="rrow-src ${itemSourceCls(it)}">${esc(itemSourceLabel(it, false))}</span>
              ${it.sub ? `<span>·</span><span>${esc(it.sub)}</span>` : ''}
              ${it.date ? `<span>·</span><span>${fmt(it.date)}</span>` : ''}
              ${searchState.sort === 'deadline' && it.deadline ? `<span class="rrow-chip">Termin: ${fmt(it.deadline)}</span>` : ''}
              ${it.kind === 'eu' && it.secCount ? `<span class="rrow-chip pl">${plPlural(it.secCount, 'akt wyk./del.', 'akty wyk./del.', 'aktów wyk./del.')}</span>` : ''}
              ${it.kind === 'eu' && it.hasPl ? '<span class="rrow-chip pl">Wdrożenie w Polsce</span>' : ''}
            </div>
          </div>
          <div class="rrow-stage">
            <span class="status-txt"><span class="sdot ${it.stDot}"></span>${formatStageHtml(it.stTxt)}</span>
          </div>
          <div class="rrow-actions">
            <button type="button" class="rrow-watch-btn ${watched ? 'on' : ''}" data-w="${esc(it.uid)}" data-w-label="+ Obserwuj" onclick="event.preventDefault();event.stopPropagation();window.__toggleWatch('${esc(it.uid)}')">${watched ? 'Obserwujesz ✓' : '+ Obserwuj'}</button>
          </div>
        </a>`;
        }).join('');

        moreWrap.innerHTML = res.length > searchState.limit
          ? `<button type="button" class="btn" id="btn-more">Pokaż więcej (wyświetlono ${shown.length.toLocaleString('pl-PL')} z ${res.length.toLocaleString('pl-PL')})</button>`
          : '';
        $('#btn-more')?.addEventListener('click', () => {
          const loadMore = () => { searchState.limit += 30; renderResults(); };
          if (isAccessUnlocked()) { loadMore(); return; }
          window.__openContactModal({
            mode: 'access',
            source: 'Wyszukiwarka — Pokaż więcej',
            area: detectedArea,
            note: prefillNote,
            onUnlock: loadMore,
          });
        });
      }

      let qTimer = null;
      inp.addEventListener('input', () => {
        const hadQ = !!searchState.q.trim();
        searchState.q = inp.value;
        resetNotice = '';
        if (searchState.q.trim() && !hadQ && searchState.sort === 'newest') {
          searchState.sort = 'relevance';
        } else if (!searchState.q.trim() && searchState.sort === 'relevance') {
          searchState.sort = 'newest';
        }
        searchState.limit = 25;
        if (qTimer) clearTimeout(qTimer);
        if (!searchState.q.trim()) renderResults(false);
        else qTimer = setTimeout(() => { renderResults(false); pushRecentSearch(searchState.q.trim()); }, 60);
      });
      clearBtn.addEventListener('click', () => {
        if (qTimer) clearTimeout(qTimer);
        inp.value = '';
        searchState.q = '';
        resetNotice = '';
        if (searchState.sort === 'relevance') searchState.sort = 'newest';
        searchState.limit = 25;
        inp.focus();
        renderResults(true);
      });
      selTopic?.addEventListener('change', () => {
        searchState.topic = selTopic.value;
        searchState.limit = 25;
        reconcileConflicts('topic');
        renderResults(true);
      });
      selScope.addEventListener('change', () => {
        searchState.scope = selScope.value;
        searchState.limit = 25;
        reconcileConflicts('scope');
        renderResults(true);
      });
      selStage.addEventListener('change', () => {
        searchState.stage = selStage.value;
        searchState.limit = 25;
        reconcileConflicts('stage');
        renderResults(true);
      });
      selType.addEventListener('change', () => {
        searchState.actType = selType.value;
        searchState.limit = 25;
        reconcileConflicts('actType');
        renderResults(true);
      });
      selYear.addEventListener('change', () => {
        searchState.year = selYear.value;
        searchState.limit = 25;
        reconcileConflicts('year');
        renderResults(true);
      });
      selSort.addEventListener('change', () => {
        searchState.sort = selSort.value;
        resetNotice = '';
        searchState.limit = 25;
        renderResults(true);
      });
      renderResults(false);
    }, 0);

    return `<div class="view"><div class="wrap">
      ${renderBreadcrumbs([{ label: 'Start', href: '#/' }, { label: 'Wyszukiwarka' }])}
      <section class="search-hero" style="padding-top:16px">
        <div class="search-head-row">
          <h1 class="hero-title" style="margin-bottom:0">Wyszukiwarka</h1>
          <button type="button" class="search-top-cta" id="q-cta-top">Pełny dostęp i alerty →</button>
        </div>
        <p class="subtitle small" style="margin-top:8px">Wpisz nazwę (PL lub EN), skrót regulacji, numer procedury UE, symbol UC/UD albo druk Sejmu.</p>

        <div class="search-box mt-2">
          <span class="muted">${ICO_SEARCH}</span>
          <input id="q-input" type="text" aria-label="Szukaj sprawy prawnej w bazie UE i Polski" value="${esc(searchState.q)}" placeholder="Szukaj PL lub EN: nazwa, temat, 2025/0395, CELEX, UC/UD lub druk Sejmu…" autocomplete="off">
          <button type="button" id="q-clear" class="search-clear hide" aria-label="Wyczyść">×</button>
        </div>

        <div class="filter-panel">
          <div class="filter-toolbar" aria-label="Filtry wyszukiwania">
            <label class="fctrl">
              <span class="fctrl-lbl">Sektor / Pakiet</span>
              <select id="f-topic" class="fselect">
                <option value="" ${!searchState.topic ? 'selected' : ''}>Wszystkie tematy</option>
                <optgroup label="Sektory (Radary Signa)">
                  <option value="sector:przemysl" ${searchState.topic === 'sector:przemysl' ? 'selected' : ''}>Przemysł &amp; Produkt</option>
                  <option value="sector:cyber" ${searchState.topic === 'sector:cyber' ? 'selected' : ''}>Cyber &amp; Produkty Cyfrowe</option>
                  <option value="sector:esg" ${searchState.topic === 'sector:esg' ? 'selected' : ''}>ESG &amp; Energia</option>
                  <option value="sector:finanse" ${searchState.topic === 'sector:finanse' ? 'selected' : ''}>Finanse &amp; Płatności</option>
                </optgroup>
                <optgroup label="Kluczowe pakiety regulacyjne">
                  <option value="concept:ppwr" ${searchState.topic === 'concept:ppwr' ? 'selected' : ''}>PPWR / Opakowania i ROP</option>
                  <option value="concept:cbam" ${searchState.topic === 'concept:cbam' ? 'selected' : ''}>CBAM (Podatek graniczny CO₂)</option>
                  <option value="concept:espr" ${searchState.topic === 'concept:espr' ? 'selected' : ''}>ESPR / Paszport produktu</option>
                  <option value="concept:eudr" ${searchState.topic === 'concept:eudr' ? 'selected' : ''}>EUDR (Wylesianie)</option>
                  <option value="concept:baterie" ${searchState.topic === 'concept:baterie' ? 'selected' : ''}>Baterie</option>
                  <option value="concept:reach" ${searchState.topic === 'concept:reach' ? 'selected' : ''}>REACH / PFAS / CLP</option>
                  <option value="concept:cra" ${searchState.topic === 'concept:cra' ? 'selected' : ''}>CRA (Cyberodporność)</option>
                  <option value="concept:ai_act" ${searchState.topic === 'concept:ai_act' ? 'selected' : ''}>AI Act</option>
                  <option value="concept:nis2" ${searchState.topic === 'concept:nis2' ? 'selected' : ''}>NIS2 / KSC</option>
                  <option value="concept:dora" ${searchState.topic === 'concept:dora' ? 'selected' : ''}>DORA</option>
                  <option value="concept:csrd" ${searchState.topic === 'concept:csrd' ? 'selected' : ''}>CSRD / Omnibus ESG</option>
                  <option value="concept:csddd" ${searchState.topic === 'concept:csddd' ? 'selected' : ''}>CSDDD</option>
                  <option value="concept:ets" ${searchState.topic === 'concept:ets' ? 'selected' : ''}>ETS / ETS2</option>
                  <option value="concept:red3" ${searchState.topic === 'concept:red3' ? 'selected' : ''}>RED III / OZE</option>
                  <option value="concept:epbd" ${searchState.topic === 'concept:epbd' ? 'selected' : ''}>EPBD / EED (Budynki)</option>
                  <option value="concept:fgazy" ${searchState.topic === 'concept:fgazy' ? 'selected' : ''}>F-gazy</option>
                  <option value="concept:mica" ${searchState.topic === 'concept:mica' ? 'selected' : ''}>MiCA (Kryptoaktywa)</option>
                  <option value="concept:aml" ${searchState.topic === 'concept:aml' ? 'selected' : ''}>AML / AMLA</option>
                  <option value="concept:psd3" ${searchState.topic === 'concept:psd3' ? 'selected' : ''}>PSD3 / PSR</option>
                  <option value="concept:crr3" ${searchState.topic === 'concept:crr3' ? 'selected' : ''}>CRR3 / CRD6</option>
                  <option value="concept:fida" ${searchState.topic === 'concept:fida' ? 'selected' : ''}>FiDA (Open Finance)</option>
                </optgroup>
              </select>
            </label>
            <label class="fctrl">
              <span class="fctrl-lbl">Źródło</span>
              <select id="f-scope" class="fselect">
                <option value="all" ${searchState.scope === 'all' ? 'selected' : ''}>Wszystkie źródła</option>
                <optgroup label="Unia Europejska">
                  <option value="eu_all" ${searchState.scope === 'eu_all' ? 'selected' : ''}>UE — wszystkie poziomy</option>
                  <option value="eu" ${searchState.scope === 'eu' ? 'selected' : ''}>Procedury główne UE</option>
                  <option value="sec" ${searchState.scope === 'sec' ? 'selected' : ''}>Akty del. / wyk. i Komitologia</option>
                </optgroup>
                <optgroup label="Polska">
                  <option value="pl_all" ${searchState.scope === 'pl_all' ? 'selected' : ''}>Polska — Rząd, Sejm i resorty</option>
                  <option value="wp" ${searchState.scope === 'wp' ? 'selected' : ''}>Wykaz prac RM (Rząd / RCL)</option>
                  <option value="sejm" ${searchState.scope === 'sejm' ? 'selected' : ''}>Sejm RP (druki i ustawy)</option>
                </optgroup>
                <optgroup label="Przekrojowe">
                  <option value="eu_pl" ${searchState.scope === 'eu_pl' ? 'selected' : ''}>Powiązane UE ↔ Polska</option>
                  <option value="ref" ${searchState.scope === 'ref' ? 'selected' : ''}>Wytyczne UE i rozp. min.</option>
                </optgroup>
              </select>
            </label>
            <label class="fctrl">
              <span class="fctrl-lbl">Etap</span>
              <select id="f-stage" class="fselect">
                <option value="" ${!searchState.stage ? 'selected' : ''}>Wszystkie etapy</option>
                <optgroup label="Przekrojowe">
                  <option value="open" ${searchState.stage === 'open' ? 'selected' : ''}>W toku legislacyjnym</option>
                  <option value="hot" ${searchState.stage === 'hot' ? 'selected' : ''}>Ostatnia prosta (Senat / Prezydent)</option>
                  <option value="consult" ${searchState.stage === 'consult' ? 'selected' : ''}>Konsultacje KE (otwarte)</option>
                  <option value="vacatio" ${searchState.stage === 'vacatio' ? 'selected' : ''}>Opublikowane · przed stosowaniem</option>
                  <option value="published" ${searchState.stage === 'published' ? 'selected' : ''}>Przyjęte / obowiązujące</option>
                  <option value="late" ${searchState.stage === 'late' ? 'selected' : ''}>Po terminie / skarga TSUE</option>
                  <option value="stopped" ${searchState.stage === 'stopped' ? 'selected' : ''}>Wycofane / weto / sprzeciw</option>
                </optgroup>
                <optgroup label="Tor UE">
                  <option value="eu_work" ${searchState.stage === 'eu_work' ? 'selected' : ''}>Wniosek KE · Rada / PE</option>
                  <option value="eu_trilogue" ${searchState.stage === 'eu_trilogue' ? 'selected' : ''}>Trilogi i przyjęcie w UE</option>
                  <option value="sec_work" ${searchState.stage === 'sec_work' ? 'selected' : ''}>Kontrola aktów / Komitologia</option>
                </optgroup>
                <optgroup label="Tor Polski">
                  <option value="pl_gov" ${searchState.stage === 'pl_gov' ? 'selected' : ''}>Etap rządowy (RM / RCL)</option>
                  <option value="pl_sejm" ${searchState.stage === 'pl_sejm' ? 'selected' : ''}>Sejm RP</option>
                  <option value="pl_senat" ${searchState.stage === 'pl_senat' ? 'selected' : ''}>Senat / poprawki Senatu</option>
                  <option value="pl_prez" ${searchState.stage === 'pl_prez' ? 'selected' : ''}>Prezydent RP</option>
                </optgroup>
              </select>
            </label>
            <label class="fctrl">
              <span class="fctrl-lbl">Rodzaj</span>
              <select id="f-type" class="fselect">
                <option value="" ${!searchState.actType ? 'selected' : ''}>Każdy rodzaj</option>
                <optgroup label="Prawo UE">
                  <option value="dir" ${searchState.actType === 'dir' ? 'selected' : ''}>Dyrektywy UE</option>
                  <option value="reg" ${searchState.actType === 'reg' ? 'selected' : ''}>Rozporządzenia UE</option>
                  <option value="dec" ${searchState.actType === 'dec' ? 'selected' : ''}>Decyzje i inne akty UE</option>
                  <option value="del" ${searchState.actType === 'del' ? 'selected' : ''}>Rozporządzenia i akty delegowane (art. 290)</option>
                  <option value="impl" ${searchState.actType === 'impl' ? 'selected' : ''}>Rozporządzenia i decyzje wykonawcze (art. 291)</option>
                  <option value="hstd" ${searchState.actType === 'hstd' ? 'selected' : ''}>Normy zharmonizowane UE (CE / EN)</option>
                  <option value="guidance" ${searchState.actType === 'guidance' ? 'selected' : ''}>Wytyczne agencji UE</option>
                </optgroup>
                <optgroup label="Prawo polskie">
                  <option value="pl_bill" ${searchState.actType === 'pl_bill' ? 'selected' : ''}>Ustawy i projekty ustaw (PL)</option>
                  <option value="pl_reg" ${searchState.actType === 'pl_reg' ? 'selected' : ''}>Rozporządzenia RM i resortowe</option>
                  <option value="pl_other" ${searchState.actType === 'pl_other' ? 'selected' : ''}>Uchwały i inne sprawy PL</option>
                </optgroup>
              </select>
            </label>
            <label class="fctrl">
              <span class="fctrl-lbl">Rok</span>
              <select id="f-year" class="fselect">
                <option value="" ${!searchState.year ? 'selected' : ''}>Wszystkie lata</option>
                <option value="2026" ${searchState.year === '2026' ? 'selected' : ''}>2026</option>
                <option value="2025" ${searchState.year === '2025' ? 'selected' : ''}>2025</option>
                <option value="2024" ${searchState.year === '2024' ? 'selected' : ''}>2024</option>
                <option value="2020-2023" ${searchState.year === '2020-2023' || searchState.year === '2021-2023' ? 'selected' : ''}>2020–2023</option>
                <option value="ongoing" ${searchState.year === 'ongoing' ? 'selected' : ''}>Stałe / bez daty</option>
              </select>
            </label>
          </div>
          <div id="q-active-chips" class="active-filter-row"></div>
        </div>
      </section>

      <div id="q-concept"></div>
      <div class="results-bar results-toolbar">
        <div class="results-bar-info" id="q-bar"></div>
        <div class="sort-bar">
          <label class="sort-ctrl" for="f-sort">
            <span class="sort-ctrl-lbl">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h13"/><path d="M3 12h9"/><path d="M3 18h5"/><path d="M18 9v10"/><path d="M15 16l3 3 3-3"/></svg>
              Sortuj
            </span>
            <select id="f-sort" class="fselect sort-select" aria-label="Sortowanie wyników">
              <option value="newest" ${searchState.sort === 'newest' ? 'selected' : ''}>Od najnowszych</option>
              <option value="oldest" ${searchState.sort === 'oldest' ? 'selected' : ''}>Od najstarszych</option>
              <option value="deadline" ${searchState.sort === 'deadline' ? 'selected' : ''}>Najbliższy termin</option>
              <option value="relevance" ${searchState.sort === 'relevance' ? 'selected' : ''} ${!searchState.q.trim() ? 'disabled' : ''}>Trafność</option>
            </select>
          </label>
        </div>
      </div>
      <div class="list-panel">
        <div class="results-head" id="q-head"><span>Typ dokumentu</span><span>Sprawa</span><span>Aktualny etap</span><span>Obserwuj</span></div>
        <div class="results-list" id="q-list"></div>
      </div>
      <div class="load-more" id="q-more"></div>
      <div id="q-cta-foot"></div>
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
    const { lastCouncil, lastEP, lastTriNeg, lastTriAgr, lastFormal, hasOJ, isWithdrawn, isRejected, hasSigned, hasTrueSign, hasTrilogueAgree, hasTrilogueNeg, inSecondReading, inConciliation } = eu;
    const isDir = nature.kind === 'dir';
    const isReg = nature.kind === 'reg';
    const dli = directiveDelayInfo(x);
    const dl = dli.dlMain || x.dl?.[0] || null;
    const isLate = !!(isDir && dli.fullOverdue);
    const isPartialLate = !!(isDir && dli.partialOverdue);

    const linkedWp = (x.wp || []).map(n => wpByNum.get(n)).filter(Boolean);
    // P0-1 & P0-2: Strictly exclude non-bills and Monitor Polski resolutions from EU->Sejm statutory tracks!
    const linkedSj = (x.sj || []).map(n => sjByNum.get(n)).filter(s => s && polishActKind(s).isBill);
    const linkedCj = (x.cj || []).map(i => D.infringements[i]).filter(Boolean);
    const actNum = x.act ? actHuman(x.act).split(' ').pop() : null;
    const linkedComit = comitNormalized.filter(c => c.proc === x.id || (actNum && c.base.includes(actNum)));
    const secSeen = new Set();
    const secActs = [];
    for (const sa of [...(x.sec || []), ...(D.secondaryActs || []).filter(s => (x.act && s.base === x.act) || s.proc === x.id)]) {
      const k = sa.id || sa.c;
      if (!k || secSeen.has(k)) continue;
      secSeen.add(k);
      secActs.push(sa);
    }
    secActs.sort((a, b) => (b.d || '').localeCompare(a.d || ''));

    // P0-1: Pair Polish WPLiP and Sejm records ONLY via authoritative links (wp.sj === sj.n, sj.wp === wp.n, or identical direct RCL URL).
    // Never stitch unrelated WPLiP and Sejm records into one linear Franken-track — render unlinked processes as parallel sub-tracks!
    const plPairs = [];
    const usedWpN = new Set();
    const usedSjN = new Set();
    for (const sj of linkedSj) {
      let matchedWp = linkedWp.find(w =>
        !usedWpN.has(w.n) && (w.sj === sj.n || sj.wp === w.n || (w.rclU && sj.sn?.rclU && w.rclU === sj.sn.rclU))
      ) || null;
      if (!matchedWp && sj.wp) {
        const directWp = wpByNum.get(sj.wp);
        if (directWp && !usedWpN.has(directWp.n)) matchedWp = directWp;
      }
      if (matchedWp) usedWpN.add(matchedWp.n);
      usedSjN.add(sj.n);
      plPairs.push({ wp: matchedWp, sj });
    }
    for (const w of linkedWp) {
      if (usedWpN.has(w.n)) continue;
      const wsjRaw = w.sj ? sjByNum.get(w.sj) : null;
      const wsj = (wsjRaw && polishActKind(wsjRaw).isBill && !usedSjN.has(wsjRaw.n)) ? wsjRaw : null;
      if (wsj) usedSjN.add(wsj.n);
      usedWpN.add(w.n);
      plPairs.push({ wp: w, sj: wsj });
    }
    // Primary Polish pair (for summary text / sidebar convenience)
    const firstPair = plPairs[0] || null;
    const firstSj = firstPair?.sj || linkedSj[0] || null;
    const firstWp = firstPair?.wp || linkedWp[0] || null;
    const hys = x.hys || null;

    const ltUrl = lawTrackerUrl(x.id, L_LO);
    const procUrl = eurlexProcUrl(x.id, L_UP);
    // Avoid dead OEIL links on NLE procedures that have zero EP involvement
    const oeil = (pm.tp === 'NLE' && !lastEP) ? null : oeilUrl(x.id);
    const eurlexProp = `https://eur-lex.europa.eu/legal-content/${L_UP}/TXT/?uri=CELEX:${x.com}`;
    const eurlexAct = x.act ? `https://eur-lex.europa.eu/legal-content/${L_UP}/TXT/?uri=CELEX:${x.act}` : null;
    const eurlexEpAp = x.epAp ? `https://eur-lex.europa.eu/legal-content/${L_UP}/TXT/?uri=CELEX:${encodeURIComponent(x.epAp)}` : '';
    const eurlexNimUrl = x.act ? `https://eur-lex.europa.eu/legal-content/PL/NIM/?uri=CELEX:${encodeURIComponent(x.act)}` : '';
    const ojDate = ev.find(([, c]) => c === 'PUB_OJ')?.[0] || (x.act ? x.ld : '');
    // Live OEIL check confirmed x.d (work_date_document) is the official Commission proposal adoption date (ADP_PROPLEG_byCOM is +1d interinstitutional transmission)
    const propEv = ev.find(([, c]) => c === 'ADP_PROPLEG_byCOM' || c === 'ADP_byCOM');
    const propDate = x.d || (propEv ? propEv[0] : '');

    // P1-1 & v6.1: Step links hold stage-specific primary documents (Consilium PDF or honest Public Register ST ref, EP adopted text 5YYYYAP, COM/OJ CELEX, HYS).
    // Generic trackers (Law Tracker, OEIL, EUR-Lex procedure) serve as non-duplicate fallbacks ONLY on active ('cur') stages that lack a dedicated document yet.
    const inTrilogueOrLater = ['ready_trilogue', 'trilogue', 'agree', 'formal', 'signed', 'adopted_unsigned', 'oj'].includes(eu.phase);
    const pastTrilogue = ['agree', 'formal', 'signed', 'adopted_unsigned', 'oj'].includes(eu.phase);
    const triShareCount = councilShareCount(x.tdoc);
    const triShared = triShareCount >= 2;
    const councilShared = isSharedCouncilDoc(x.cdoc);
    const hasUniqueCouncilPdf = !!(x.cdoc && x.cpdf && !councilShared);
    const hasUniqueTriPdf = !!(x.tdoc && x.tpdf && !triShared && (hasTrilogueAgree || pastTrilogue));
    const councilRegFallback = (!hasUniqueCouncilPdf && x.cdoc && !councilShared) ? consiliumRegUrl(x.cdoc) : '';
    const councilDocUrl = hasUniqueCouncilPdf ? consiliumPdfUrl(x.cdoc) : councilRegFallback;
    const councilDocLabel = hasUniqueCouncilPdf
      ? ((pm.tp === 'COD' && (eu.fullCouncilMandate || eu.partCouncilMandate)) ? 'Mandat Rady (PDF)' : 'Dokument Rady (PDF)')
      : (councilRegFallback ? `Rejestr Rady (${consiliumShortRef(x.cdoc)})` : '');
    const triRegFallback = (!hasUniqueTriPdf && x.tdoc && !triShared && (hasTrilogueAgree || pastTrilogue)) ? consiliumRegUrl(x.tdoc) : '';
    const rawTriUrl = hasUniqueTriPdf ? consiliumPdfUrl(x.tdoc) : triRegFallback;
    // Avoid duplicating exact same Consilium URL on both Council step and Trilogue step
    const triLinkUrl = (rawTriUrl && rawTriUrl !== councilDocUrl) ? rawTriUrl : '';
    const triLinkLabel = triLinkUrl ? (hasUniqueTriPdf ? 'Tekst poroz. (PDF)' : `Rejestr Rady (${consiliumShortRef(x.tdoc)})`) : '';
    const { triCouncilAgr, triEpAgr } = eu;
    const triAgreeMeta = (triCouncilAgr && triEpAgr)
      ? `Rada ${fmt(triCouncilAgr[0])} · PE ${fmt(triEpAgr[0])}`
      : (triCouncilAgr ? 'Zatw. COREPER/Rada'
      : (triEpAgr ? 'Zatw. komisja PE' : 'Porozumienie wstępne'));
    const triAgreeDate = (triCouncilAgr && triEpAgr)
      ? (triCouncilAgr[0] >= triEpAgr[0] ? triCouncilAgr[0] : triEpAgr[0])
      : (triCouncilAgr?.[0] || triEpAgr?.[0] || lastTriAgr?.[0] || '');

    // P0-4: Separate CELLAR entry-into-force (x.eif / EV) from date-of-applicability (x.app / MA)!
    const directRegNoPl = isReg && plPairs.length === 0;
    const showPlTrack = !directRegNoPl && ((isDir && !isWithdrawn && !isRejected) || plPairs.length > 0);
    const eifDates = [...(x.eif || [])].filter(Boolean).sort();
    const appDates = [...(x.app || [])].filter(Boolean).sort();
    const eifFirst = eifDates[0] || '';
    const eifFuture = !!(eifFirst && eifFirst > TODAY);
    const futureAppDates = appDates.filter(d => d > TODAY);
    const futureEifDates = eifDates.filter(d => d > TODAY);
    const nextFutureApp = futureAppDates[0] || futureEifDates[0] || '';
    const hasFutureApp = !!nextFutureApp;
    const pastAppDates = appDates.filter(d => d <= TODAY);
    const appVerified = appDates.length > 0;
    const directRegStep = (idx) => {
      let s = 'pend';
      let meta = 'po Dz.Urz. UE';
      let d = eifFirst;
      if (hasOJ) {
        if (eifFuture) {
          s = 'cur';
          meta = `vacatio legis · wejście ${fmt(eifFirst)}`;
          d = eifFirst;
        } else if (hasFutureApp) {
          s = 'cur';
          meta = pastAppDates.length
            ? `Stosowane od ${fmt(pastAppDates[0])} · kolejny etap ${fmt(nextFutureApp)}`
            : `Weszło w życie · stosowanie od ${fmt(nextFutureApp)}`;
          d = nextFutureApp;
        } else if (appVerified) {
          s = 'done';
          meta = `obowiązuje bezpośrednio (stos. od ${fmt(appDates[appDates.length - 1])})`;
          d = appDates[appDates.length - 1];
        } else {
          s = 'done';
          meta = 'Weszło w życie (sprawdź datę stosowania)';
          d = eifFirst || ojDate;
        }
      }
      return { idx, n: 'Wejście w życie i stosowanie', s, meta, d, url: '', linkLabel: '' };
    };

    // Build Treaty-Accurate Track 1 based on EU procedure code (COD vs CNS/APP vs NLE vs BUD)
    let trackEu = [];
    let trackEuTitle = '';
    const hysStillOpen = !!(hys && hys.st === 'OPEN' && (!hys.ce || hys.ce >= TODAY));
    const hysStep1State = hys ? (propDate ? 'done' : (hysStillOpen ? 'cur' : 'done')) : 'na';
    const hysStep1Meta = !hys
      ? 'brak konsultacji'
      : (hysStillOpen && propDate && hys.ce
        ? `${hys.fb ? hys.fb.toLocaleString('pl-PL') + ' opinii' : 'Have Your Say'} · uwagi do ${fmt(hys.ce)}`
        : (hys.fb ? `${hys.fb.toLocaleString('pl-PL')} opinii` : 'Have Your Say'));
    const euOpenAfterProp = !!(propDate && !isWithdrawn && !isRejected && !hasOJ && !hasSigned);
    if (pm.tp === 'COD') {
      // Art. 294 TFUE — Ordinary Legislative Procedure (EP 1st reading -> Council -> Trilogues/Conciliation -> Formal adoption -> OJ)
      const councilDone = inTrilogueOrLater || eu.fullCouncilMandate;
      const epDone = inTrilogueOrLater || eu.hasEpMandate;
      const triCutDate = lastTriAgr?.[0] || lastTriNeg?.[0] || lastFormal?.[0] || '';
      const preTriEpEv = (ev.filter(([dt, c]) => isEpEv(c) && (!triCutDate || dt <= triCutDate)).slice(-1)[0]) || lastEP;
      const preTriConEv = (ev.filter(([dt, c]) => isCouncilEv(c) && (!triCutDate || dt <= triCutDate)).slice(-1)[0]) || lastCouncil;
      const epStepEv = epDone ? (eu.epMandateEv || preTriEpEv) : lastEP;
      const conStepEv = councilDone ? (eu.preCouncilMandateEv || eu.councilMandateEv || preTriConEv) : (eu.partCouncilMandateEv || lastCouncil);
      const triSkipped = pastTrilogue && !hasTrilogueNeg && !hasTrilogueAgree && !inConciliation;
      const formalDone = eu.phase === 'oj' || eu.phase === 'signed' || eu.phase === 'adopted_unsigned';
      const formalActive = eu.phase === 'formal' || eu.phase === 'agree';
      const justProposed = !!(euOpenAfterProp && !epDone && !councilDone && !lastEP && !lastCouncil && !inTrilogueOrLater && !formalActive && !formalDone);
      trackEu = [
        {
          idx: 1, n: 'Konsultacje KE',
          s: hysStep1State,
          meta: hysStep1Meta,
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
          idx: 3, n: 'Parlament UE',
          s: epDone ? 'done' : ((lastEP || justProposed) ? 'cur' : 'pend'),
          meta: epDone
            ? (epStepEv ? evShort(epStepEv[1]) : 'Mandat PE')
            : (eu.epMandateRejected ? 'Mandat odrzucony na plenarnej' : (lastEP ? evShort(lastEP[1]) : (justProposed ? 'Przekazano do I czytania' : 'oczekuje'))),
          d: epStepEv ? epStepEv[0] : '',
          url: eurlexEpAp || '',
          linkLabel: eurlexEpAp ? 'Tekst przyjęty PE' : '',
          ext: true,
        },
        {
          idx: 4, n: 'Rada UE',
          s: councilDone ? 'done' : (lastCouncil ? 'cur' : 'pend'),
          meta: councilDone
            ? (conStepEv ? evShort(conStepEv[1]) : 'Mandat Rady UE')
            : (eu.partCouncilMandateEv ? 'Mandat częściowy Rady' : (lastCouncil ? evShort(lastCouncil[1]) : 'oczekuje')),
          d: conStepEv ? conStepEv[0] : '',
          url: councilDocUrl,
          linkLabel: councilDocLabel,
          ext: true,
        },
        {
          idx: 5, n: inConciliation ? 'Komitet Pojednawczy' : 'Trilogi (poroz.)',
          s: triSkipped ? 'na' : (pastTrilogue ? 'done' : ((eu.phase === 'trilogue' || eu.phase === 'ready_trilogue') ? 'cur' : 'pend')),
          meta: triSkipped
            ? 'brak wpisu w rejestrze CELLAR'
            : (hasTrilogueAgree
              ? triAgreeMeta
              : (inConciliation
                ? '6 tyg. · art. 294 ust. 10'
                : (eu.phase === 'trilogue'
                  ? 'Negocjacje w toku'
                  : (eu.phase === 'ready_trilogue' ? 'Gotowe do trilogów' : 'przed trilogiem')))),
          d: triSkipped ? '' : (hasTrilogueAgree ? triAgreeDate : (lastTriNeg ? lastTriNeg[0] : '')),
          url: (!triSkipped && triLinkUrl) ? triLinkUrl : '',
          linkLabel: (!triSkipped && triLinkUrl) ? triLinkLabel : '',
          ext: true,
        },
        {
          idx: 6, n: 'Przyjęcie formalne',
          s: formalDone ? 'done' : (formalActive ? 'cur' : 'pend'),
          meta: hasTrueSign
            ? 'Podpis PE i Rady'
            : (eu.phase === 'adopted_unsigned'
              ? 'Przyjęty · czeka na podpis'
              : (eu.phase === 'formal' && lastFormal
                ? evShort(lastFormal[1])
                : (eu.phase === 'agree' ? 'Czeka na głosowanie PE i Rady' : (eu.phase === 'oj' ? 'Przyjęty' : 'oczekuje')))),
          d: (eu.phase === 'formal' || formalDone) && lastFormal ? lastFormal[0] : '',
          url: '',
          linkLabel: '',
        },
        {
          idx: 7, n: 'Dz.Urz. UE',
          s: eu.phase === 'oj' ? 'done' : ((eu.phase === 'signed' || eu.phase === 'adopted_unsigned') ? 'cur' : 'pend'),
          meta: x.act ? actHuman(x.act).replace(/^(Rozporządzenie|Dyrektywa|Decyzja)\s+/, '') : (eu.phase === 'oj' ? 'opublikowany' : ((eu.phase === 'signed' || eu.phase === 'adopted_unsigned') ? 'czeka na publikację' : 'przed publikacją')),
          d: ojDate,
          url: eurlexAct || '',
          linkLabel: eurlexAct ? 'Dz.Urz. UE' : '',
          ext: true,
        },
      ];
      if (directRegNoPl) trackEu.push(directRegStep(8));
      trackEuTitle = directRegNoPl
        ? `Ścieżka unijna · COD (art. 294 TFUE · 8 etapów · rozporządzenie)`
        : (showPlTrack
          ? `Tor Unijny · COD (art. 294 TFUE · etapy 1–7)`
          : `Ścieżka unijna · COD (art. 294 TFUE · 7 etapów)`);
    } else if (pm.tp === 'CNS' || pm.tp === 'APP') {
      // Art. 289(2) TFUE — Special Legislative Procedure: NO trilogues! Council decides after EP opinion (CNS) or consent (APP)
      const epStepName = pm.tp === 'APP' ? 'Zgoda PE (APP)' : 'Opinia PE (CNS)';
      const councilAdoptEv = ev.find(([, c]) => /ADP_FRM_byCONSIL|ADP_ACT_byCONSIL|APR_DEC_byCONSIL/.test(c));
      const cnsEpDone = !!(eu.hasEpDecision || hasOJ || hasSigned || councilAdoptEv);
      const cnsWaitEp = !!(euOpenAfterProp && !cnsEpDone && !lastCouncil);
      const cnsWaitCon = !!(euOpenAfterProp && cnsEpDone && !councilAdoptEv);
      trackEu = [
        {
          idx: 1, n: 'Konsultacje KE',
          s: hysStep1State,
          meta: hysStep1Meta,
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
          s: cnsEpDone ? 'done' : ((lastEP || cnsWaitEp) ? 'cur' : 'pend'),
          meta: lastEP ? evShort(lastEP[1]) : (pm.tp === 'APP' ? 'wymagana zgoda PE' : 'konsultacja (niewiążąca)'),
          d: lastEP ? lastEP[0] : '',
          url: eurlexEpAp || '',
          linkLabel: eurlexEpAp ? 'Stanowisko PE' : '',
          ext: true,
        },
        {
          idx: 4, n: 'Przyjęcie w Radzie UE',
          s: hasOJ || hasSigned || councilAdoptEv ? 'done' : ((lastCouncil || cnsWaitCon) ? 'cur' : 'pend'),
          meta: councilAdoptEv || hasSigned ? 'Przyjęty przez Radę UE' : (lastCouncil ? evShort(lastCouncil[1]) : (cnsWaitCon ? 'Czeka na decyzję Rady UE' : 'decyduje Rada UE')),
          d: councilAdoptEv ? councilAdoptEv[0] : (lastCouncil ? lastCouncil[0] : ''),
          url: councilDocUrl,
          linkLabel: councilDocLabel,
          ext: true,
        },
        {
          idx: 5, n: 'Dz.Urz. UE',
          s: hasOJ ? 'done' : ((eu.phase === 'signed' || eu.phase === 'adopted_unsigned') ? 'cur' : 'pend'),
          meta: x.act ? actHuman(x.act).replace(/^(Rozporządzenie|Dyrektywa|Decyzja)\s+/, '') : (hasOJ ? 'opublikowany' : ((eu.phase === 'signed' || eu.phase === 'adopted_unsigned') ? 'czeka na publikację' : 'przed publikacją')),
          d: ojDate,
          url: eurlexAct || '',
          linkLabel: eurlexAct ? 'Dz.Urz. UE' : '',
          ext: true,
        },
      ];
      if (directRegNoPl) trackEu.push(directRegStep(6));
      trackEuTitle = `Specjalna procedura (${pm.tp} · bez trilogów · ${plPlural(trackEu.length, 'etap', 'etapy', 'etapów')})`;
    } else if (pm.tp === 'BUD') {
      // Art. 314 TFUE — Distinguish annual EU budgets from non-annual EGF / Solidarity Fund mobilizations
      const budCon = ev.find(([, c]) => /DEC_BUDACT_byCONSIL|APR_DEC_byCONSIL|RECPN_PROP_COM_byCONSIL/.test(c));
      const budEp = ev.find(([, c]) => /POS_BUDACT_byEP|SIGN_BUD_byEP/.test(c));
      const budSign = ev.find(([, c]) => c === 'SIGN_BUD_byEP');
      const isAnnualBud = /budżet ogólny|general budget/i.test(`${x.t} ${x.te}`) && !/korygując|amending budget|uruchomieni|mobilisation/i.test(`${x.t} ${x.te}`);
      const budWaitCon = !!(euOpenAfterProp && !budCon && !budEp && !lastEP && !inConciliation);
      const budWaitEp = !!(euOpenAfterProp && budCon && !budEp && !inConciliation);
      let bIdx = 1;
      trackEu.push({ idx: bIdx++, n: isAnnualBud ? 'Projekt budżetu KE' : 'Wniosek KE (środki UE)', s: propDate ? 'done' : 'pend', meta: comHuman(x.com), d: propDate, url: eurlexProp, linkLabel: 'Tekst COM', ext: true });
      trackEu.push({ idx: bIdx++, n: 'Stanowisko Rady UE', s: hasOJ || hasSigned || budCon ? 'done' : ((lastCouncil || budWaitCon) ? 'cur' : 'pend'), meta: budCon ? 'Stanowisko Rady' : 'Rada UE', d: budCon ? budCon[0] : '', url: councilDocUrl, linkLabel: councilDocLabel, ext: true });
      if (inConciliation || isAnnualBud) {
        trackEu.push({ idx: bIdx++, n: 'Komitet Pojednawczy', s: hasOJ || hasSigned || budSign ? 'done' : (inConciliation ? 'cur' : 'pend'), meta: '21 dni · wspólny projekt PE i Rady', d: '', url: '', linkLabel: '' });
      }
      trackEu.push({ idx: bIdx++, n: isAnnualBud ? 'Zatwierdzenie i podpis PE' : 'Decyzja PE i Rady', s: hasOJ || hasSigned || budEp ? 'done' : ((lastEP || budWaitEp) ? 'cur' : 'pend'), meta: budSign ? 'Podpis przewodniczącego PE' : (budEp ? 'Zatwierdzenie PE/Rady' : (isAnnualBud ? 'PE i Rada (14 dni)' : 'PE i Rada UE')), d: (budSign || budEp)?.[0] || '', url: eurlexEpAp || '', linkLabel: eurlexEpAp ? 'Tekst PE' : '', ext: true });
      trackEu.push({ idx: bIdx++, n: 'Dz.Urz. UE', s: hasOJ ? 'done' : ((eu.phase === 'signed' || eu.phase === 'adopted_unsigned') ? 'cur' : 'pend'), meta: x.act ? actHuman(x.act) : ((eu.phase === 'signed' || eu.phase === 'adopted_unsigned') ? 'czeka na publikację' : (isAnnualBud ? 'Publikacja budżetu' : 'Publikacja decyzji')), d: ojDate, url: eurlexAct || '', linkLabel: eurlexAct ? 'Dz.Urz. UE' : '', ext: true });
      trackEuTitle = isAnnualBud
        ? `Procedura budżetu rocznego UE (BUD · art. 314 TFUE · ${plPlural(trackEu.length, 'etap', 'etapy', 'etapów')})`
        : `Procedura budżetowa UE · uruchomienie środków / zmiana (BUD · art. 314 TFUE · ${plPlural(trackEu.length, 'etap', 'etapy', 'etapów')})`;
    } else {
      // NLE — Non-Legislative Council Procedure (specific TFUE bases e.g. art. 218(6)(a) consent; NO trilogues; OEIL only when EP participates!)
      const councilAdoptEv = ev.find(([, c]) => /ADP_FRM_byCONSIL|ADP_ACT_byCONSIL|APR_DEC_byCONSIL/.test(c));
      const hasEpInNle = !!lastEP;
      const isTreatyConsent = hasEpInNle && /zawarcia\s+(umowy|porozumienia|protokołu|konwencji|traktatu)|przystąpienia\s+unii|conclusion of (the |an )?(agreement|protocol|convention)|accession of the union/i.test(`${x.t || ''} ${x.te || ''}`);
      const nleEpActive = !!(hasEpInNle && !eu.hasEpDecision && !hasOJ && !hasSigned && !councilAdoptEv);
      const nleCouncilActive = !!(euOpenAfterProp && !councilAdoptEv && !nleEpActive);
      let idx = 1;
      trackEu.push({ idx: idx++, n: 'Wniosek KE', s: propDate ? 'done' : 'pend', meta: comHuman(x.com), d: propDate, url: eurlexProp, linkLabel: 'Tekst COM', ext: true });
      if (hasEpInNle) {
        trackEu.push({ idx: idx++, n: isTreatyConsent ? 'Zgoda PE (art. 218 TFUE)' : 'Zgoda / opinia PE', s: eu.hasEpDecision || hasOJ || hasSigned || councilAdoptEv ? 'done' : 'cur', meta: isTreatyConsent && !eu.hasEpDecision ? 'zgoda PE bez poprawek' : evShort(lastEP[1]), d: lastEP[0], url: eurlexEpAp || '', linkLabel: eurlexEpAp ? 'Stanowisko PE' : '', ext: true });
      }
      trackEu.push({
        idx: idx++, n: 'Prace w Radzie UE',
        s: hasOJ || hasSigned || councilAdoptEv ? 'done' : ((lastCouncil || nleCouncilActive) ? 'cur' : 'pend'),
        meta: lastCouncil ? evShort(lastCouncil[1]) : 'Grupa robocza / COREPER',
        d: lastCouncil ? lastCouncil[0] : '',
        url: councilDocUrl,
        linkLabel: councilDocLabel,
        ext: true,
      });
      trackEu.push({
        idx: idx++, n: 'Przyjęcie przez Radę',
        s: hasOJ || hasSigned || councilAdoptEv ? 'done' : 'pend',
        meta: councilAdoptEv || hasSigned ? 'Decyzja Rady UE' : (hasOJ ? 'Przyjęty' : 'oczekuje'),
        d: councilAdoptEv ? councilAdoptEv[0] : '',
        url: '',
        linkLabel: '',
      });
      trackEu.push({
        idx: idx++, n: 'Dz.Urz. UE',
        s: hasOJ ? 'done' : ((eu.phase === 'signed' || eu.phase === 'adopted_unsigned') ? 'cur' : 'pend'),
        meta: x.act ? actHuman(x.act).replace(/^(Rozporządzenie|Dyrektywa|Decyzja)\s+/, '') : (hasOJ ? 'opublikowany' : ((eu.phase === 'signed' || eu.phase === 'adopted_unsigned') ? 'czeka na publikację' : 'przed publikacją')),
        d: ojDate,
        url: eurlexAct || '',
        linkLabel: eurlexAct ? 'Dz.Urz. UE' : '',
        ext: true,
      });
      if (directRegNoPl) trackEu.push(directRegStep(idx++));
      trackEuTitle = `Procedura nieustawodawcza Rady UE (NLE · ${isTreatyConsent ? 'zgoda PE · art. 218 TFUE' : (hasEpInNle ? 'z udziałem PE' : 'bez zdarzeń PE w rejestrze')} · ${plPlural(trackEu.length, 'etap', 'etapy', 'etapów')})`;
    }

    // Withdrawn or Rejected EU procedure: freeze all uncompleted stages as 'na'
    const wdwEv = isWithdrawn ? [...ev].reverse().find(([, c]) => /WDW_byCOM|WITHDRAW_byCOM/.test(c)) : null;
    if (isWithdrawn || isRejected) {
      const stopTxt = isWithdrawn ? 'wycofany' : 'odrzucony / wygasły';
      for (const st of trackEu) {
        if (st.s === 'cur') {
          st.s = 'na';
          st.meta = st.meta ? `${st.meta} (przerwane)` : stopTxt;
        } else if (st.s === 'pend') {
          st.s = 'na';
          st.meta = `nie dotyczy (${stopTxt})`;
          st.d = '';
        }
      }
    } else {
      // v6.1: Ensure zero empty active ('cur') stages on EU track without repeating the same href across steps
      const usedEuUrls = new Set(trackEu.map(st => st.url).filter(Boolean));
      const claimEu = u => (u && !usedEuUrls.has(u) ? (usedEuUrls.add(u), u) : '');
      for (const st of trackEu) {
        if (st.s !== 'cur' || st.url) continue;
        if (/Parlament|PE/i.test(st.n)) {
          const u = claimEu(oeil) || claimEu(procUrl) || claimEu(ltUrl);
          if (u) { st.url = u; st.linkLabel = u === oeil ? 'Prace w PE (OEIL)' : 'Karta procedury'; st.ext = true; }
        } else if (/Rada|Radzie/i.test(st.n)) {
          const u = claimEu(ltUrl) || claimEu(procUrl);
          if (u) { st.url = u; st.linkLabel = u === ltUrl ? 'Prace w Radzie' : 'Procedura EUR-Lex'; st.ext = true; }
        } else if (/Trilogi|Pojednawczy/i.test(st.n)) {
          const u = claimEu(ltUrl) || claimEu(procUrl);
          if (u) { st.url = u; st.linkLabel = 'Przebieg trilogów'; st.ext = true; }
        } else if (/Przyjęcie formalne/i.test(st.n)) {
          const u = claimEu(procUrl) || claimEu(ltUrl) || claimEu(oeil);
          if (u) { st.url = u; st.linkLabel = u === procUrl ? 'Procedura EUR-Lex' : 'Karta procedury'; st.ext = true; }
        } else if (/Dz\.Urz\.|Wejście w życie/i.test(st.n)) {
          const u = claimEu(eurlexAct) || claimEu(ltUrl) || claimEu(procUrl);
          if (u) { st.url = u; st.linkLabel = u === eurlexAct ? 'Tekst (EUR-Lex)' : 'Status publikacji'; st.ext = true; }
        }
      }
    }

    // Track 2 (+ parallel Polish sub-tracks when multiple independent Polish implementing processes exist!)
    const plStartIdx = trackEu.length + 1;
    const plPriorDone = !!(isDir && x.nim > 0 && plPairs.length === 0);
    const usedPlUrls = new Set(trackEu.map(st => st.url).filter(Boolean));
    const claimUrl = u => {
      if (!u || usedPlUrls.has(u)) return '';
      usedPlUrls.add(u);
      return u;
    };

    function buildPlBlock(pair, blockIdx, totalBlocks) {
      const wp = pair?.wp || null;
      const sj = pair?.sj || null;
      const sn = sj?.sn || null;
      const wpKind = wp ? wplipKind(wp) : null;
      const wpIsDone = wp?.st === 'Zrealizowany';
      const wpIsWdw = wp?.st === 'Wycofany';
      const sjHasDu = !!(sj?.eli && /^DU\//i.test(sj.eli));
      const vetoFallen = !!(sn?.veto && sn?.vetoRes === 'rejected');
      const vetoActive = !!(sn?.veto && (sn?.vetoRes === 'pending' || sn?.vetoRes === 'committee_ready'));
      const tkPre = !!(sn?.tk && !sjHasDu && !sn?.prez);
      const senDone = !!(sn?.senDone || sn?.toPrez || sn?.prez || sn?.veto || sn?.tk || sjHasDu);
      const pingPong = !!(sn && (sn.sen || sn.senBack) && sn.senBack && !senDone);
      const stoppedSj = sj ? sejmStoppedReason(sj, sn) : '';
      const inSen = !!(sn && (sn.inSen || (sn.sen && !sn.senBack && !senDone))) || !!(sj && sj.p && !senDone && !pingPong && !sjHasDu && !stoppedSj);
      const rawRclUrl = (!sj && !wpIsDone && !wpIsWdw && wp?.rclStageU) ? wp.rclStageU : (sn?.rclU || wp?.rclU || '');
      const rclIsDirect = /\/projekt\/|getIdFromLegislacja/i.test(rawRclUrl);
      const rclUrl = claimUrl(rawRclUrl);
      const rclLbl = (!sj && !wpIsDone && !wpIsWdw && wp?.rclStageU && rclUrl === wp.rclStageU) ? 'Etap w RCL' : 'Karta RCL';
      const rawSen = senateStepLink(sn);
      const senPrUrl = rawSen.url ? claimUrl(rawSen.url) : '';
      const senPrLbl = senPrUrl ? rawSen.label : '';
      const senActiveUrl = (!senPrUrl && inSen && sj && sn?.t3) ? claimUrl(sejmPassedActUrl(sj.n, sn.t3)) : '';
      const rawPrez = prezTextLink(sj, sn);
      const prezUrl = claimUrl(rawPrez.url);
      const prezLabel = prezUrl ? rawPrez.label : '';
      const dzuLink = sjHasDu ? claimUrl(dzuUrl(sj.eli)) : '';
      const nimFallbackUrl = (!dzuLink && blockIdx === 0 && x.nim > 0) ? claimUrl(eurlexNimUrl) : '';
      const subTag = totalBlocks > 1 ? ` · projekt ${blockIdx + 1}/${totalBlocks}` : '';

      const wpProv = wp ? (() => {
        const pi = x.plLc?.[`wp:${wp.n}`];
        return renderProvenancePill(pi?.c || (wp.euLc || 'heuristic'), pi?.r || '');
      })() : '';

      if (!sj && wp && wpKind?.kind === 'reg') {
        const regHasDu = !!(wp.eli && /^DU\//i.test(wp.eli));
        const regRecent = isRmRegRecentDone(wp);
        const regDirectDzu = regHasDu ? claimUrl(dzuPdfUrl(wp.eli) || dzuUrl(wp.eli)) : '';
        const dzuRegUrl = regDirectDzu || nimFallbackUrl || (wpIsDone ? claimUrl('https://dziennikustaw.gov.pl/DU') : '');
        const dzuRegLbl = regDirectDzu ? (dzuPdfUrl(wp.eli) ? 'Dz.U. (PDF)' : 'Dz.U. (RCL)') : (nimFallbackUrl ? 'EUR-Lex NIM' : (dzuRegUrl ? 'Sprawdź w Dz.U.' : ''));
        const steps = [
          { idx: plStartIdx, n: 'Wykaz RM', s: 'done', meta: wp.n, d: wp.d || '', url: claimUrl('#/wp/' + encodeURIComponent(wp.n)), linkLabel: wp.n },
          { idx: plStartIdx + 1, n: 'Konsultacje i RCL', s: (regHasDu || wpIsDone) ? 'done' : (wpIsWdw ? 'na' : 'cur'), meta: wpIsWdw ? 'Wycofany' : (wp.rclStage || (rclIsDirect ? 'uzgodnienia w RCL' : 'brak wpisu w RCL')), d: '', url: rclUrl, linkLabel: rclUrl ? rclLbl : '', ext: true },
          { idx: plStartIdx + 2, n: 'Przyjęcie przez RM', s: (regHasDu || wpIsDone) ? 'done' : (wpIsWdw ? 'na' : 'pend'), meta: (regHasDu || wpIsDone) ? 'Rozporządzenie przyjęte' : (wpIsWdw ? 'Wycofany' : (wp.pl ? 'plan: ' + trunc(wp.pl, 18) : 'w pracach RM')), d: parsePlTextDate(wp.pl) || '', url: '', linkLabel: '' },
          { idx: plStartIdx + 3, n: 'Dziennik Ustaw', s: (regHasDu || (isDir && x.nim > 0)) ? 'done' : (wpIsWdw ? 'na' : (isLate ? 'late' : (wpIsDone ? (regRecent ? 'cur' : 'nodata') : 'pend'))), meta: regHasDu ? (wp.du || wp.eli) : ((isDir && x.nim > 0) ? `Zgłoszenia NIM: ${x.nim}` : (wpIsDone ? (regRecent ? 'Czeka na ogłoszenie w Dz.U.' : 'Ogłaszane w Dz.U. · poza WPLiP') : (dl ? 'do ' + fmt(dl) : 'po podpisie Prezesa RM'))), d: regHasDu ? (wp.prom || '') : '', url: dzuRegUrl, linkLabel: dzuRegLbl, ext: true },
        ];
        return {
          title: `Tor Polski${subTag} · Etapy ${plStartIdx}–${plStartIdx + steps.length - 1} (rozporządzenie RM — art. 92 Konstytucji RP)`,
          note: regHasDu ? `W Wykazie prac RM: ${wp.n} · ${wp.du || wp.eli}` : `W Wykazie prac RM: ${wp.n}`,
          provHtml: wpProv,
          steps, pingPong: false,
        };
      }
      if (!sj && wp && wpKind?.kind === 'other' && !isDir) {
        const steps = [
          { idx: plStartIdx, n: 'Wykaz RM', s: 'done', meta: wp.n, d: wp.d || '', url: claimUrl('#/wp/' + encodeURIComponent(wp.n)), linkLabel: wp.n },
          { idx: plStartIdx + 1, n: 'Uzgodnienia RM', s: wpIsDone ? 'done' : (wpIsWdw ? 'na' : 'cur'), meta: wpIsWdw ? 'Wycofany' : 'uzgodnienia międzyresortowe', d: '', url: claimUrl(wp.u || ''), linkLabel: wp.u ? 'Karta KPRM' : '', ext: true },
          { idx: plStartIdx + 2, n: 'Przyjęcie przez RM', s: wpIsDone ? 'done' : (wpIsWdw ? 'na' : 'pend'), meta: wpIsDone ? 'Dokument RM przyjęty' : (wpIsWdw ? 'Wycofany' : (wp.pl ? 'plan: ' + trunc(wp.pl, 18) : 'w pracach RM')), d: '', url: '', linkLabel: '' },
        ];
        return {
          title: `Tor Polski${subTag} · Etapy ${plStartIdx}–${plStartIdx + steps.length - 1} (dokument / uchwała RM — art. 93 Konstytucji RP)`,
          note: `W Wykazie prac RM: ${wp.n}`,
          provHtml: wpProv,
          steps, pingPong: false,
        };
      }
      // P1-5: 7-step statutory Polish track aligned with vWplip & buildPolishSteps (Wykaz RM → Konsultacje i RCL → Przyjęcie przez RM → Sejm → Senat → Prezydent → Dziennik Ustaw)
      const wdwNoBill = wpIsWdw && !sj;
      const rmDone = !!(sj || wpIsDone);
      const plBlockDone = !!(sjHasDu || (blockIdx === 0 && !sj && !wp && isDir && x.nim > 0));
      const waitPlStart = !!(hasOJ && !wp && !sj && !plBlockDone && !isLate);
      const waitSejmPrint = !!(!sj && wpIsDone && !wdwNoBill && !stoppedSj);
      const steps = [
        {
          idx: plStartIdx, n: 'Wykaz RM',
          s: (wp || sj) ? 'done' : (isLate ? 'late' : (waitPlStart ? 'cur' : 'pend')),
          meta: wp ? wp.n : (sj ? (sj.ini === 'r' ? 'Projekt rządu' : (INI_PL[sj.ini]?.label || 'Inicjatywa pozarządowa')) : (waitPlStart ? 'Oczekuje na projekt w Polsce' : 'brak wpisu')),
          d: wp?.d || '',
          url: wp ? claimUrl('#/wp/' + encodeURIComponent(wp.n)) : '',
          linkLabel: wp ? wp.n : '',
        },
        {
          idx: plStartIdx + 1, n: 'Konsultacje i RCL',
          s: (sj && sj.ini !== 'r' && !wp) ? 'na' : (rmDone ? 'done' : (wpIsWdw ? 'na' : (wp ? 'cur' : (isLate ? 'late' : 'pend')))),
          meta: (sj && sj.ini !== 'r' && !wp) ? 'poza RCL (projekt pozarządowy)' : (sn?.rcl || (wpIsWdw ? 'Wycofany' : (wp ? (wp.rclStage || (rclIsDirect ? 'uzgodnienia w RCL' : 'brak wpisu w RCL')) : ''))),
          d: '',
          url: (sj && sj.ini !== 'r' && !wp) ? '' : rclUrl,
          linkLabel: ((sj && sj.ini !== 'r' && !wp) || !rclUrl) ? '' : rclLbl,
          ext: true,
        },
        {
          idx: plStartIdx + 2, n: 'Przyjęcie przez RM',
          s: (sj && sj.ini !== 'r' && !wp) ? 'na' : (rmDone ? 'done' : (wpIsWdw ? 'na' : 'pend')),
          meta: (sj && sj.ini !== 'r' && !wp) ? 'nie dotyczy' : (sj ? 'Skierowany do Sejmu' : (wpIsDone ? 'Przyjęty przez RM' : (wpIsWdw ? 'nie dotyczy' : (wp?.pl ? 'plan: ' + trunc(wp.pl, 18) : (wp ? 'w pracach RM' : ''))))),
          d: (sj && (sj.ini === 'r' || wp)) ? (sj.d || '') : (wpIsDone ? parsePlTextDate(wp?.pl) : ''),
          url: '',
          linkLabel: '',
        },
        {
          idx: plStartIdx + 3, n: 'Sejm',
          s: (wdwNoBill || stoppedSj) ? 'na' : ((pingPong || vetoActive) ? 'amend' : (sj ? (sj.p || inSen || senDone ? 'done' : 'cur') : (waitSejmPrint ? 'cur' : 'pend'))),
          meta: wdwNoBill ? 'nie dotyczy' : (stoppedSj || (vetoActive ? 'Weto w Sejmie (3/5)' : (pingPong ? (/odrzucił/i.test(sn?.senPos || '') ? 'Uchwała Senatu o odrzuceniu' : 'Poprawki Senatu') : (sj ? `Druk ${sj.n}` : (waitSejmPrint ? 'Skierowany · czeka na druk' : ''))))),
          d: (wdwNoBill || stoppedSj) ? (sj?.cd || '') : (sn?.d3 || sj?.d || ''),
          url: sj ? claimUrl('#/sejm/' + encodeURIComponent(sj.n)) : '',
          linkLabel: sj ? `Druk ${sj.n}` : '',
        },
        {
          idx: plStartIdx + 4, n: 'Senat',
          s: (wdwNoBill || stoppedSj) ? 'na' : (pingPong ? 'sen-back' : (senDone ? 'done' : (inSen ? 'cur' : 'pend'))),
          meta: (wdwNoBill || stoppedSj) ? 'nie dotyczy' : (pingPong ? (/odrzucił/i.test(sn?.senPos || '') ? 'Uchwała o odrzuceniu' : 'Wprowadził poprawki') : (sn?.senBack ? 'Poprawki rozpatrzone' : (/nie wniósł/i.test(sn?.senPos || '') ? 'Bez poprawek' : (inSen ? 'W Senacie' : (senDone ? 'Zakończony' : ''))))),
          d: (wdwNoBill || stoppedSj) ? '' : (sn?.sen || ''),
          url: (wdwNoBill || stoppedSj) ? '' : (senPrUrl || senActiveUrl),
          linkLabel: (!wdwNoBill && !stoppedSj) ? (senPrUrl ? senPrLbl : (senActiveUrl ? 'Tekst w Senacie' : '')) : '',
          ext: true,
        },
        {
          idx: plStartIdx + 5, n: 'Prezydent',
          s: (wdwNoBill || stoppedSj) ? 'na' : ((sn?.veto || tkPre) ? 'late' : (sn?.prez || sjHasDu ? 'done' : (sn?.toPrez || (senDone && !sn?.prez && !sjHasDu) ? 'cur' : 'pend'))),
          meta: (wdwNoBill || stoppedSj) ? 'nie dotyczy' : (sn?.veto ? (vetoFallen ? 'Weto (ustawa upadła)' : 'Weto Prezydenta') : (tkPre ? 'Wniosek do TK (prewencyjny)' : (sn?.prez || sjHasDu ? 'Podpisana' : (sn?.toPrez || senDone ? 'Czeka na podpis' : '')))),
          d: (wdwNoBill || stoppedSj) ? '' : (sn?.veto || (tkPre ? sn.tk : '') || sn?.prez || sn?.toPrez || ''),
          url: (wdwNoBill || stoppedSj) ? '' : prezUrl,
          linkLabel: (wdwNoBill || stoppedSj) ? '' : prezLabel,
          ext: true,
        },
        {
          idx: plStartIdx + 6, n: 'Dziennik Ustaw',
          s: (wdwNoBill || stoppedSj || vetoFallen) ? 'na' : (plBlockDone ? 'done' : (isLate ? 'late' : ((sn?.prez && !sn?.veto && !tkPre) ? 'cur' : 'pend'))),
          meta: vetoFallen ? 'Ustawa upadła (weto)' : ((wdwNoBill || stoppedSj) ? 'nie dotyczy' : (sjHasDu ? sj.du : (nimFallbackUrl ? `Zgłoszenia NIM: ${x.nim}` : ((sn?.prez && !sn?.veto && !tkPre) ? 'Czeka na ogłoszenie' : (dl ? 'do ' + fmt(dl) : ''))))),
          d: vetoFallen ? (sn?.vetoResD || '') : ((wdwNoBill || stoppedSj) ? '' : (sjHasDu ? (sj.prom || '') : '')),
          url: (wdwNoBill || stoppedSj || vetoFallen) ? '' : (dzuLink || nimFallbackUrl),
          linkLabel: (wdwNoBill || stoppedSj || vetoFallen) ? '' : (dzuLink ? 'Dz.U.' : (nimFallbackUrl ? 'EUR-Lex NIM' : '')),
          ext: true,
        },
      ];
      const subLbl = isReg ? 'ustawa uzupełniająca — organy nadzoru / kary' : 'wdrożenie krajowe';
      const noteParts = [];
      if (wp) noteParts.push(`Wykaz RM: ${wp.n}`);
      if (sj) noteParts.push(`Druk Sejmu nr ${sj.n}${sjHasDu ? ' (' + sj.du + ')' : ''}`);
      if (!noteParts.length) noteParts.push(dl ? 'Termin wdrożenia: ' + fmt(dl) : 'Oczekuje na wdrożenie');
      let provHtml = '';
      if (wp || sj) {
        const pInfo = (sj && x.plLc?.[`sj:${sj.n}`]) || (wp && x.plLc?.[`wp:${wp.n}`]) || null;
        const pLevel = pInfo?.c || (x.linkConfidence === 'verified' ? 'verified' : ((sj?.eli && /^DU\//i.test(sj.eli) && sj.ue) ? 'verified' : 'heuristic'));
        const pReason = pInfo?.r || (pLevel === 'verified' ? 'eli' : '');
        provHtml = renderProvenancePill(pLevel, pReason);
      }
      return {
        title: `Tor Polski${subTag} · Etapy ${plStartIdx}–${plStartIdx + steps.length - 1} (${subLbl})`,
        note: noteParts.join(' → '),
        provHtml,
        steps, pingPong,
      };
    }

    const plBlocks = !showPlTrack ? [] : (plPriorDone ? [{
      title: `Tor Polski · Etapy ${plStartIdx}–${plStartIdx + 1} (wdrożono w Polsce — zgłoszenia NIM)`,
      note: `Zgłoszenia Polski w EUR-Lex: ${plPlural(x.nim, 'akt', 'akty', 'aktów')}`,
      provHtml: renderProvenancePill('verified', 'nim'),
      steps: [
        { idx: plStartIdx, n: 'Prace krajowe w Polsce', s: 'done', meta: 'Wdrożono wcześniej (przed X kad. Sejmu)', d: '', url: '', linkLabel: '' },
        { idx: plStartIdx + 1, n: 'Zgłoszenia wdrożenia (NIM)', s: 'done', meta: plPlural(x.nim, 'zgłoszony akt', 'zgłoszone akty', 'zgłoszonych aktów'), d: '', url: claimUrl(eurlexNimUrl), linkLabel: eurlexNimUrl ? 'Lista aktów (EUR-Lex)' : '', ext: true },
      ],
      pingPong: false,
    }] : (plPairs.length ? plPairs.map((pair, i) => buildPlBlock(pair, i, plPairs.length)) : [buildPlBlock(null, 0, 1)]));

    const anyPingPong = plBlocks.some(b => b.pingPong);
    const sn = firstSj?.sn || null;
    const plTkPre = !!(sn?.tk && !firstSj?.du && !sn?.prez);
    const st = euStatus(x);
    const lastEv = ev.length ? ev[ev.length - 1] : null;
    const latestDate = firstSj?.prom || firstSj?.cd || x.ld || x.d;
    const firstSjHasDu = !!(firstSj?.eli && /^DU\//i.test(firstSj.eli));
    const lastSummary = firstSjHasDu
      ? `${fmt(firstSj.prom || firstSj.cd)} · Ogłoszono polską ustawę wdrażającą (${firstSj.du}).`
      : (sn && (sn.veto || plTkPre) ? sejmVetoSummary(firstSj, sn) + '.'
      : (isWithdrawn ? 'Wniosek został wycofany przez Komisję Europejską.'
      : (isRejected ? 'Procedura została odrzucona lub wygasła.'
      : (lastEv ? `${fmt(lastEv[0])} · ${evShort(lastEv[1])}.` : `Wniosek złożony ${fmt(x.d)}.`))));

    setTimeout(() => { if (pm.tp === 'COD' || lastEP) loadLiveVotesSidebar(x.id); }, 0);

    const altTitle = x.te && x.te !== x.t ? x.te : '';
    const euRegBarHtml = renderRegistryBar([
      ltUrl ? { url: ltUrl, label: 'EU Law Tracker' } : null,
      oeil ? { url: oeil, label: 'OEIL (Parlament UE)' } : null,
      procUrl ? { url: procUrl, label: 'EUR-Lex Procedura' } : null,
      (isDir && x.act && eurlexNimUrl) ? { url: eurlexNimUrl, label: 'EUR-Lex NIM (PL)' } : null,
    ]);

    const euVerdictTone = (isLate || linkedCj.length) ? 'critical' : (isPartialLate ? 'warn' : (st.dot === 'green' ? 'ok' : ''));
    const euTracks = [
      { title: trackEuTitle, note: `Procedura ${x.id}`, provHtml: renderProvenancePill('verified', 'single'), eu: true, steps: trackEu },
      ...plBlocks.map(blk => ({ title: blk.title, note: blk.note, provHtml: blk.provHtml || '', eu: false, steps: blk.steps })),
    ];
    const euFootHtml = `<span><b>Ostatni krok:</b> ${esc(lastSummary)}${isWithdrawn ? ` Wniosek wycofany przez KE${wdwEv?.[0] ? ' (' + fmt(wdwEv[0]) + ')' : ''}.` : (isRejected ? ' Procedura zakończona bez przyjęcia.' : (directRegNoPl ? (hasOJ ? (eifFuture ? ` Wejście w życie ${fmt(eifFirst)} (vacatio legis).` : (hasFutureApp ? (pastAppDates.length ? ` Stosowane od ${fmt(pastAppDates[0])}; kolejny etap: ${fmt(nextFutureApp)}.` : ` Weszło w życie (${fmt(eifFirst)}); stosowanie od ${fmt(nextFutureApp)}.`) : (appVerified ? ` Stosowanie bezpośrednie od ${fmt(appDates[appDates.length - 1])}.` : ' Sprawdź datę stosowania w EUR-Lex.'))) : ' Po Dz.Urz. UE obowiązuje bezpośrednio w Polsce.') : ''))}${inSecondReading && !hasOJ && !isWithdrawn && !isRejected ? ' <span class="muted">(II czytanie · art. 294 ust. 7 TFUE: 3+1 mies., w PE wymagane 361 z 720 głosów.)</span>' : ''}${isLate ? ` <span style="color:var(--red);font-weight:700">Brak zgłoszeń NIM po terminie ${fmt(dl)} (${diffDays(dl, TODAY)} dni temu).</span>` : (isPartialLate ? ` <span style="color:#8A530B;font-weight:700">Minął termin częściowy (${fmt(dli.dlFirstPast)}); kolejny: ${fmt(dli.dlNextFuture)}.</span>` : '')}</span>${anyPingPong ? '<span class="pingpong-note">↩ Wróciła z Senatu do Sejmu z uwagami</span>' : ''}`;

    const euDocsPrimary = [
      eurlexAct ? { t: `Opublikowany tekst aktu (${actHuman(x.act)})`, m: 'EUR-Lex · Dz.Urz. UE (wersja PL)', u: eurlexAct, b: 'EUR-Lex' } : null,
      eurlexEpAp ? { t: `Tekst przyjęty przez Parlament Europejski (${x.epAp})`, m: `EUR-Lex · rezolucja ustawodawcza PE${x.epApD ? ' · ' + fmt(x.epApD) : ''}`, u: eurlexEpAp, b: 'Tekst PE' } : null,
      { t: `Wniosek Komisji Europejskiej (${comHuman(x.com)})`, m: 'EUR-Lex · tekst pierwotny wniosku KE', u: eurlexProp, b: 'EUR-Lex' },
      hasUniqueCouncilPdf ? { t: `${councilDocLabel} — ${x.cdoc}`, m: 'Rada UE · plik PDF', u: consiliumPdfUrl(x.cdoc), b: 'PDF' } : (councilRegFallback ? { t: `Dokument Rady UE w rejestrze publicznym (${x.cdoc})`, m: 'Rejestr Publiczny Rady UE · consilium.europa.eu', u: councilRegFallback, b: 'Rada UE' } : null),
      hasUniqueTriPdf && (!hasUniqueCouncilPdf || x.tdoc !== x.cdoc) ? { t: `Tekst porozumienia — ${x.tdoc}`, m: 'Rada UE · plik PDF', u: consiliumPdfUrl(x.tdoc), b: 'PDF' } : (triRegFallback && triRegFallback !== councilRegFallback ? { t: `Porozumienie trilogów w rejestrze Rady (${x.tdoc})`, m: 'Rejestr Publiczny Rady UE · consilium.europa.eu', u: triRegFallback, b: 'Rada UE' } : null),
      hys ? { t: `Konsultacje publiczne #${hys.id} (${hys.fb ? hys.fb.toLocaleString('pl-PL') + ' opinii' : 'Have Your Say'})`, m: hys.t, u: hysUrl(hys.id, L_LO), b: 'HYS' } : null,
      ltUrl ? { t: `Karta procedury ${x.id} w EU Law Tracker`, m: 'Oficjalny rejestr międzyinstytucjonalny UE', u: ltUrl, b: 'Rejestr' } : null,
      oeil ? { t: `Karta procedury ${x.id} w OEIL (Parlament UE)`, m: 'Posiedzenia komisji, poprawki i głosowania PE', u: oeil, b: 'OEIL' } : null,
    ].filter(Boolean);

    // Model Dwóch Warstw: pasek „Tekst opublikowany / Najnowsza wersja po pracach” — ukrywamy, gdy dostępny jest wyłącznie pierwotny wniosek KE (jest już na Etapie 2 i w Dokumentach)
    const euCurTextCfg = (() => {
      if (hasOJ && eurlexAct) {
        return {
          tone: 'ok',
          kLabel: 'Tekst opublikowany',
          version: `Opublikowany akt w Dzienniku Urzędowym UE (${actHuman(x.act)})`,
          date: ojDate,
          note: isReg ? 'Rozporządzenie obowiązuje bezpośrednio w Polsce — sprawdź datę stosowania poniżej.' : (isDir ? 'Dyrektywa wymaga wdrożenia w Polsce w terminie transpozycji.' : ''),
          links: [
            { url: eurlexAct, label: 'Tekst w Dz.Urz. UE (PL)', primary: true },
            (isDir && eurlexNimUrl) ? { url: eurlexNimUrl, label: 'Zgłoszenia PL (NIM)' } : null,
          ],
        };
      }
      if (eurlexEpAp) {
        return {
          kLabel: 'Najnowsza wersja po pracach',
          version: `Tekst przyjęty przez Parlament Europejski (${x.epAp})`,
          date: x.epApD || lastFormal?.[0] || '',
          note: hasSigned ? 'Akt podpisany przez PE i Radę — oczekuje na numer i publikację w Dz.Urz. UE.' : 'Najnowsza przyjęta wersja tekstu z głosowania plenarnego PE w EUR-Lex.',
          links: [
            { url: eurlexEpAp, label: 'Tekst przyjęty PE (PL)', primary: true },
            triLinkUrl ? { url: triLinkUrl, label: triLinkLabel } : { url: eurlexProp, label: 'Wniosek pierwotny (COM)' },
          ],
        };
      }
      if (triLinkUrl) {
        return {
          tone: 'warn',
          kLabel: 'Najnowsza wersja po pracach',
          version: `Porozumienie wstępne trilogów (${x.tdoc})`,
          date: triAgreeDate,
          note: 'Uzgodniony tekst po trilogach — przed formalnym głosowaniem lub publikacją w Dz.Urz. UE.',
          links: [
            { url: triLinkUrl, label: triLinkLabel, primary: true },
            { url: eurlexProp, label: 'Wniosek pierwotny (COM)' },
          ],
        };
      }
      if (councilDocUrl) {
        return {
          kLabel: 'Najnowsza wersja po pracach',
          version: `${councilDocLabel || 'Stanowisko Rady UE'} (${x.cdoc})`,
          date: lastCouncil?.[0] || '',
          note: 'Stanowisko / mandat Rady UE względem pierwotnego wniosku Komisji Europejskiej.',
          links: [
            { url: councilDocUrl, label: councilDocLabel, primary: true },
            { url: eurlexProp, label: 'Wniosek pierwotny (COM)' },
          ],
        };
      }
      return { links: [] };
    })();

    const secTotalCnt = secActs.length + linkedComit.length;

    return `<div class="view"><div class="ed-wrap">
      ${renderBreadcrumbs([{ label: 'Start', href: '#/' }, { label: 'Wyszukiwarka', href: '#/projekty' }, { label: x.id }])}
      <div class="ed-stack">
        <section class="ed-hero">
          <div class="doc-top-bar" style="margin-top:0">
            <div class="doc-ids">UE · ${esc(x.id)} · ${esc(comHuman(x.com))}${x.act ? ' · ' + esc(actHuman(x.act)) : ''}</div>
            <div class="filter-group">
              <button type="button" class="btn sm ${isWatched(uid) ? 'dark' : ''}" data-w="${esc(uid)}" onclick="window.__toggleWatch('${esc(uid)}')">${isWatched(uid) ? 'Obserwujesz ✓' : 'Obserwuj'}</button>
            </div>
          </div>
          ${renderDocTitle(x.t, 'Tytuł oryginalny (EN)', altTitle)}

          ${renderVerdictCard({
            tone: euVerdictTone,
            status: st.txt,
            sub: `Ostatni ruch: ${fmt(latestDate)}`,
            facts: [
              { k: 'Forma aktu', v: nature.label, s: isReg ? 'stosowanie bezpośrednie' : (isDir ? 'wymaga polskiej ustawy' : 'akt UE') },
              {
                k: 'Procedura',
                v: pm.tp === 'COD' ? 'COD · zwykła procedura' : (pm.tp === 'CNS' ? 'CNS · konsultacja z PE' : (pm.tp === 'APP' ? 'APP · zgoda PE' : (pm.tp === 'BUD' ? 'BUD · budżetowa' : 'NLE · nieustawodawcza'))),
                s: pm.tp === 'COD' ? 'art. 294 TFUE' : (pm.tp === 'CNS' || pm.tp === 'APP' ? 'art. 289 ust. 2 TFUE' : (pm.tp === 'BUD' ? 'art. 314 TFUE' : 'szczególne podstawy TFUE')),
              },
              {
                k: 'Prowadzący',
                v: hys?.dg ? dgName(hys.dg) : (pm.tp === 'NLE' && !lastEP ? 'Komisja i Rada UE' : 'Komisja, PE i Rada UE'),
                sHtml: hys ? `<a href="${esc(hysUrl(hys.id, L_LO))}" target="_blank" rel="noopener">${hys.st === 'OPEN' ? `Konsultacje do ${fmt(hys.ce)}` : (hys.fb ? hys.fb.toLocaleString('pl-PL') + ' opinii HYS' : `Have Your Say #${hys.id}`)} ↗</a>` : (secTotalCnt ? `<a href="javascript:void(0)" onclick="document.getElementById('eu-sec')?.scrollIntoView({behavior:'smooth'})">${plPlural(secTotalCnt, 'akt wykonawczy', 'akty wykonawcze', 'aktów wykonawczych')} ↓</a>` : `Procedura ${esc(x.id)}`),
              },
            ],
          })}
          ${renderCurrentTextBar({ id: 'eu-curtext', ...euCurTextCfg })}
          ${renderSignalsForUid(uid)}
        </section>

        ${linkedCj.length ? `<div class="box alert small"><b>Skarga Komisji Europejskiej przeciwko Polsce w TSUE:</b> ${linkedCj.map(c => `<a class="ext-link" href="${esc(c.url)}" target="_blank" rel="noopener"><b>${esc(c.caseNo)}</b> (${fmt(c.date)}) ${ICO_EXT}</a>`).join(', ')}</div>` : ''}

        ${renderPathSection({
          title: 'Ścieżka legislacyjna',
          regBarHtml: euRegBarHtml,
          tracks: euTracks,
          footHtml: euFootHtml,
        })}

        <section class="ed-sec">
          <div class="ed-sec-head">
            <div class="ed-sec-title"><h2>W skrócie</h2></div>
            ${hys ? '<span class="xs muted">Have Your Say · KE</span>' : '<span class="xs muted">EUR-Lex</span>'}
          </div>
          <div class="ed-prose">
            ${hys?.sum
              ? renderDescription(hys.sum, hysUrl(hys.id, L_LO), 'Pełny opis w Have Your Say')
              : renderDescription(`Akt w procedurze ${x.id} (${pm.label}, ${comHuman(x.com)}, złożony ${fmt(propDate)}). ${nature.note}.`, eurlexAct || eurlexProp, 'Otwórz tekst w EUR-Lex')}
          </div>
        </section>

        <section class="ed-sec">
          <div class="ed-sec-head">
            <div class="ed-sec-title"><h2>Terminy i wpływ</h2></div>
          </div>
          <div class="ed-kv">
            <div class="ed-kv-row"><div class="ed-kv-k">Zastosowanie w Polsce</div><div class="ed-kv-v" style="color:${isLate ? 'var(--red)' : (isPartialLate ? '#8A530B' : 'inherit')}">${x.dl?.length ? 'Termin wdrożenia dyrektywy: <b>' + x.dl.map(fmt).join(', ') + '</b>' : (isReg ? 'Stosowanie bezpośrednie (bez polskiej ustawy)' : (showPlTrack ? 'Termin transpozycji zostanie ustalony po przyjęciu' : 'Nie wymaga transpozycji'))}</div></div>
            ${isDir || x.nim != null ? `<div class="ed-kv-row"><div class="ed-kv-k">Zgłoszenia Polski (NIM)</div><div class="ed-kv-v">${x.nim == null ? 'Brak danych w EUR-Lex' : (x.nim > 0 ? plPlural(x.nim, 'zgłoszony akt', 'zgłoszone akty', 'zgłoszonych aktów') : 'Brak zgłoszeń (0 aktów)')}</div></div>` : ''}
            <div class="ed-kv-row"><div class="ed-kv-k">Wejście w życie</div><div class="ed-kv-v mono-v">${x.eif?.length ? x.eif.map(fmt).join(', ') : (x.act ? '20. dzień po publikacji (art. 297 TFUE)' : 'Po publikacji w Dz.Urz. UE')}</div></div>
            ${appDates.length ? `<div class="ed-kv-row"><div class="ed-kv-k">Data stosowania (EUR-Lex)</div><div class="ed-kv-v mono-v" style="color:${hasFutureApp && !pastAppDates.length ? '#8A530B' : 'var(--green)'}">${appDates.map(fmt).join(', ')}</div></div>` : ''}
            ${pm.tp === 'COD' && D.stats.epCodDur ? `<div class="ed-kv-row"><div class="ed-kv-k">Czas prac w UE (mediana)</div><div class="ed-kv-v">ok. ${plPlural(Math.round(D.stats.epCodDur.median / 30), 'miesiąc', 'miesiące', 'miesięcy')}</div></div>` : ''}
            ${showPlTrack ? `<div class="ed-kv-row"><div class="ed-kv-k">Czas w Sejmie RP (mediana)</div><div class="ed-kv-v">${plPlural(D.stats.sejmUeDur?.median || 44, 'dzień', 'dni', 'dni')} (ustawy wdrażające prawo UE)</div></div>` : ''}
          </div>
          ${(showPlTrack || linkedSj.length || linkedWp.length) ? `<div style="margin-top:14px">
            <div class="xs muted" style="font-weight:700;margin-bottom:8px">Powiązane projekty w Polsce (${linkedWp.length + linkedSj.length})</div>
            ${(linkedSj.length || linkedWp.length) ? `<div class="doc-list">
              ${linkedSj.map(s => {
                const pi = x.plLc?.[`sj:${s.n}`];
                const prov = renderProvenancePill(pi?.c || (s.eli && /^DU\//i.test(s.eli) && s.ue ? 'verified' : 'heuristic'), pi?.r || 'eli');
                return `<a class="doc-item" href="#/sejm/${encodeURIComponent(s.n)}">
                  <div><div class="doc-item-t doc-item-head"><b>Sejm · Druk ${esc(s.n)}</b>${s.du ? ' · ' + esc(s.du) : ''} ${prov}</div><div class="doc-item-m">${esc(trunc(s.t, 95))}</div></div>
                  <span class="muted">→</span>
                </a>`;
              }).join('')}
              ${linkedWp.map(w => {
                const pi = x.plLc?.[`wp:${w.n}`];
                const prov = renderProvenancePill(pi?.c || (w.euLc || 'heuristic'), pi?.r || '');
                return `<a class="doc-item" href="#/wp/${encodeURIComponent(w.n)}">
                  <div><div class="doc-item-t doc-item-head"><b>Wykaz RM · ${esc(w.n)}</b> ${prov}</div><div class="doc-item-m">${esc(w.org)}${w.pl ? ' · ' + esc(w.pl) : ''}</div></div>
                  <span class="muted">→</span>
                </a>`;
              }).join('')}
            </div>` : `<p class="xs muted" style="margin:0">Brak jeszcze projektu ustawy wdrażającej w Wykazie RM i Sejmie RP.</p>`}
          </div>` : ''}
          <div id="eu-side-vote" style="margin-top:14px"></div>
        </section>

        <section class="ed-sec" id="eu-sec">
          <div class="ed-sec-head">
            <div class="ed-sec-title"><h2>Dokumenty${secTotalCnt ? ` i akty wykonawcze (${secTotalCnt})` : ''}</h2></div>
          </div>
          <div class="doc-list" id="eu-docs-list">
            ${euDocsPrimary.map(doc => `<a class="doc-item" href="${esc(doc.u)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">${esc(doc.t)}</div><div class="doc-item-m">${esc(doc.m)}</div></div>
              <span class="doc-ext-tag">${esc(doc.b)} ${ICO_EXT}</span>
            </a>`).join('')}
          </div>

          ${(secActs.length || linkedComit.length) ? `<div style="margin-top:18px">
            <div class="xs muted" style="font-weight:700;margin-bottom:8px">Akty delegowane (art. 290) i wykonawcze (art. 291 TFUE) · ${secTotalCnt}</div>
            <div class="doc-list">
              ${secActs.map((sa, idx) => {
                const sid = sa.id || sa.c;
                const fullSec = secById.get(sid) || sa;
                const sst = secActStatus(fullSec);
                const fi = secActFormInfo(fullSec);
                return `<a class="doc-item ${idx >= 6 ? 'hide sec-more' : ''}" href="#/akt/${encodeURIComponent(sid)}">
                  <div>
                    <div class="doc-item-t">${esc(sa.t)}</div>
                    <div class="doc-item-m">${fmt(sa.d)} · ${esc(fullSec.cc || sa.c)} · ${esc(sst.txt)}</div>
                  </div>
                  <span class="sec-tag ${sa.k}">${esc(fi.shortTag)} →</span>
                </a>`;
              }).join('')}
              ${linkedComit.slice(0, 5).map(c => {
                const cfi = secActFormInfo(c);
                return `<a class="doc-item" href="#/akt/${encodeURIComponent(c.id)}">
                <div>
                  <div class="doc-item-t">${esc(c.t)}</div>
                  <div class="doc-item-m">${fmt(c.d)} · ${esc(cfi.full)} (${esc(c.cm)}${c.pt ? ' · ' + esc(c.pt) : ''}) · ${esc(comitOpPl(c.op, c.pt))}</div>
                </div>
                <span class="sec-tag impl">${esc(cfi.shortTag)} →</span>
              </a>`;
              }).join('')}
            </div>
            ${secActs.length > 6 ? `<button type="button" class="btn sm mt-2" onclick="this.remove();document.querySelectorAll('.sec-more').forEach(el=>el.classList.remove('hide'))">Wszystkie akty (${secActs.length})</button>` : ''}
          </div>` : `<p class="xs muted mt-2" style="margin-bottom:0">Brak opublikowanych aktów delegowanych ani wykonawczych dla tego aktu. <a class="ext-link" href="#/projekty?scope=sec">Wszystkie akty UE →</a></p>`}

          <details class="ed-tech-details">
            <summary>Oznaczenia w rejestrach</summary>
            <div class="ed-tech-grid">
              <div><span>Procedura:</span>${esc(x.id)}</div>
              <div><span>Wniosek:</span>${esc(x.com)} (${esc(comHuman(x.com))})</div>
              ${x.act ? `<div><span>CELEX aktu:</span>${esc(x.act)}</div>` : ''}
              ${x.cdoc ? `<div><span>Rada UE:</span>${esc(x.cdoc)}</div>` : ''}
              ${x.tdoc ? `<div><span>Porozumienie:</span>${esc(x.tdoc)}${triShared ? ` (wspólny: ${triShareCount})` : ''}</div>` : ''}
              ${hys ? `<div><span>Have Your Say:</span>#${hys.id}</div>` : ''}
            </div>
          </details>
        </section>
        ${renderCardProvenanceFoot({
          code: x.id,
          routeHash: '#/eu/' + encodeURIComponent(x.id),
          registry: 'CELLAR / EUR-Lex',
          rawStatus: `st=${x.st || '—'}${x.act ? ' · CELEX=' + x.act : ''}${lastEv ? ' · ' + lastEv[1] + ' (' + fmt(lastEv[0]) + ')' : ''}`,
        })}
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
    const isRts = isRtsAct(s);
    const isIts = isItsAct(s);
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

    const safeBaseCelexUrl = (baseCelexUrl && baseCelexUrl !== eurlexUrl) ? baseCelexUrl : '';
    const fi = secActFormInfo(s);
    if (isRts) {
      // LAMFALUSSY LEVEL 2 — REGULATORY TECHNICAL STANDARDS (RTS: Art. 10–14 ESA Regs 1093/2010, 1094/2010, 1095/2010 + Art. 290 TFUE)
      const dPlan = evDate(/DA_PLAN|DA_EG_MEETING/);
      const dAdp = evDate(/DA_ADOPTION|DA_URGENT_ADOPTION/);
      const dObj = evDate(/DA_OBJECTION/);
      const dExt = evDate(/DA_EXTENSION|DA_EARLY_NON_OBJECTION/);
      const dPubEv = evDate(/DA_PUBLICATION|DA_URGENT_PUB/);
      const isUrgentPub = s.st === 'PUBLISHED_URGENCY_PROCEDURE' || s.st === 'ADOPTED_URGENCY_PROCEDURE';
      const scrFinEv = ev.some(([, tp]) => /SCRUTINY_FINISHED|DA_EARLY_NON_OBJECTION/.test(tp));
      const scrEndIso = isUrgentPub ? addMonthsIso(dAdp || pastDate, parseScrutinyMonths(s.sc)) : '';
      const urgentScrutinyActive = !!(isUrgentPub && !scrFinEv && (!scrEndIso || scrEndIso > TODAY));
      const isScrutinyDone = !!(s.st === 'SCRUTINY_FINISHED' || s.ph === 'PUBLICATION');
      const notYetAdopted = isPlanned || (!isPublished && !isObjected && !isScrutiny && !dAdp && !isScrutinyDone);
      const waitOj = !!(isScrutinyDone && !isPublished && !isObjected);
      steps.push(
        {
          idx: 1, n: 'Projekt i konsultacje ESA',
          s: notYetAdopted ? 'cur' : 'done',
          meta: 'EBA / ESMA / EIOPA (konsultacje ESA)',
          d: dPlan,
          url: safeBaseCelexUrl,
          linkLabel: safeBaseCelexUrl ? 'Akt bazowy' : '',
          ext: true,
        },
        {
          idx: 2, n: 'Przyjęcie przez KE',
          s: notYetAdopted ? 'pend' : 'done',
          meta: s.cc ? `${s.cc} (3 mies. na decyzję KE)` : (isPublished ? 'Przyjęty przez KE' : '3 mies. (lub zwrot ESA · 6 tyg.)'),
          d: dAdp || (isPublished ? pastDate : (notYetAdopted && planDate ? planDate : '')),
          url: '',
          linkLabel: '',
        },
        {
          idx: 3, n: 'Kontrola PE i Rady (RTS)',
          s: isObjected ? 'late' : ((isScrutiny || urgentScrutinyActive) ? 'cur' : (isPublished || isScrutinyDone ? 'done' : 'pend')),
          meta: isObjected
            ? 'Sprzeciw (weto) PE/Rady'
            : (urgentScrutinyActive
              ? (scrEndIso ? `Tryb pilny — trwa kontrola następcza do ${fmt(scrEndIso)}` : 'Tryb pilny — trwa kontrola następcza')
              : (isScrutiny
                ? `Okres sprzeciwu (${s.sc || '1+1 / 3+3 mies.'})`
                : (isPublished || isScrutinyDone ? (isUrgentPub ? 'Tryb pilny — okres kontroli upłynął' : `Brak sprzeciwu (${s.sc || '1/3 mies.'})`) : `Okno ${s.sc || '1+1 / 3+3 mies.'}`))),
          d: dObj || dExt || '',
          url: '',
          linkLabel: '',
        },
        {
          idx: 4, n: 'Dz.Urz. UE i stosowanie',
          s: isObjected ? 'na' : (isPublished ? 'done' : (waitOj ? 'cur' : 'pend')),
          meta: isObjected ? 'Nie wchodzi w życie' : (isPublished ? actHuman(s.c).replace(/^(Rozporządzenie|Dyrektywa|Decyzja)\s+/, '') : (waitOj ? 'Czeka na publikację w Dz.Urz. UE' : 'po okresie kontroli')),
          d: isObjected ? '' : (dPubEv || (isPublished ? pastDate : '')),
          url: isObjected ? '' : (eurlexUrl || (waitOj ? regUrl : '')),
          linkLabel: (!isObjected && eurlexUrl) ? 'Dz.Urz. UE' : (waitOj && regUrl ? 'Rejestr RegDel' : ''),
          ext: true,
        }
      );
      trackTitle = `${fi.full} · tryb ESA/RTS (4 etapy)`;
      legalNote = 'Regulacyjny standard techniczny (RTS — art. 10–14 rozp. 1093/2010 EBA, 1094/2010 EIOPA, 1095/2010 ESMA): projekt przygotowuje i konsultuje publicznie właściwy europejski urząd nadzoru (ESA) — 4-tygodniowe konsultacje Have Your Say i grupy eksperckie KE nie mają tu zastosowania. Komisja ma 3 miesiące na zatwierdzenie lub zwrot do ESA (6 tyg.). Okres sprzeciwu PE i Rady wynosi 1+1 mies. (gdy KE zatwierdzi projekt bez zmian) albo 3+3 mies. (gdy KE wprowadzi zmiany).';
    } else if (isDel) {
      // EXACT ART. 290 TFUE PATHWAY (verified against RegDel & Consilium)
      const dPlan = evDate(/DA_PLAN|DA_EG_MEETING/);
      const dFb = evDate(/DA_PUBLIC_FEEDBACK/);
      const dAdp = evDate(/DA_ADOPTION|DA_URGENT_ADOPTION/);
      const dObj = evDate(/DA_OBJECTION/);
      const dExt = evDate(/DA_EXTENSION|DA_EARLY_NON_OBJECTION/);
      const dPubEv = evDate(/DA_PUBLICATION|DA_URGENT_PUB/);
      const isUrgentPub = s.st === 'PUBLISHED_URGENCY_PROCEDURE' || s.st === 'ADOPTED_URGENCY_PROCEDURE';
      const scrFinEv = ev.some(([, tp]) => /SCRUTINY_FINISHED|DA_EARLY_NON_OBJECTION/.test(tp));
      const scrEndIso = isUrgentPub ? addMonthsIso(dAdp || pastDate, parseScrutinyMonths(s.sc)) : '';
      const urgentScrutinyActive = !!(isUrgentPub && !scrFinEv && (!scrEndIso || scrEndIso > TODAY));
      const isScrutinyDone = !!(s.st === 'SCRUTINY_FINISHED' || s.ph === 'PUBLICATION');
      const notYetAdopted = isPlanned || (!isPublished && !isObjected && !isScrutiny && !dAdp && !isScrutinyDone);
      const waitOj = !!(isScrutinyDone && !isPublished && !isObjected);
      const hasOpenHys = !!(s.hysU && (!s.hysEnd || s.hysEnd >= TODAY) && notYetAdopted);
      const fbOpen = !!(hasOpenHys || (dFb && notYetAdopted && diffDays(dFb, TODAY) >= 0 && diffDays(dFb, TODAY) <= 35));

      steps.push(
        {
          idx: 1, n: 'Planowanie i eksperci',
          s: (notYetAdopted && !fbOpen) ? 'cur' : 'done',
          meta: s.eg ? `Grupa ${s.eg}` : 'Grupa ekspertów państw UE',
          d: dPlan,
          url: egUrl || '',
          linkLabel: egUrl ? `Grupa ${s.eg}` : '',
          ext: true,
        },
        {
          idx: 2, n: 'Konsultacje (4 tyg.)',
          s: fbOpen ? 'cur' : (dFb ? 'done' : (notYetAdopted ? 'pend' : 'na')),
          meta: fbOpen ? (s.hysEnd ? `Trwają konsultacje do ${fmt(s.hysEnd)}` : 'Trwają konsultacje (Have Your Say)') : (dFb ? 'Have Your Say' : (isUrgentPub ? 'tryb pilny (wyłączenie)' : (notYetAdopted ? 'przed przyjęciem' : 'brak wpisu / wyłączenie'))),
          d: dFb,
          url: s.hysU || '',
          linkLabel: s.hysU ? 'Projekt w Have Your Say' : '',
          ext: true,
        },
        {
          idx: 3, n: 'Przyjęcie przez KE',
          s: notYetAdopted ? 'pend' : 'done',
          meta: s.cc || (isPublished ? 'Przyjęty przez KE' : (planDate ? 'planowane' : 'Projekt KE')),
          d: dAdp || (isPublished ? pastDate : (notYetAdopted && planDate ? planDate : '')),
          url: '',
          linkLabel: '',
        },
        {
          idx: 4, n: 'Kontrola PE i Rady',
          s: isObjected ? 'late' : ((isScrutiny || urgentScrutinyActive) ? 'cur' : (isPublished || isScrutinyDone ? 'done' : 'pend')),
          meta: isObjected
            ? 'Sprzeciw (weto) PE/Rady'
            : (urgentScrutinyActive
              ? (scrEndIso ? `Tryb pilny — trwa kontrola następcza do ${fmt(scrEndIso)}` : 'Tryb pilny — trwa kontrola następcza')
              : (isScrutiny
                ? `Okres sprzeciwu (${s.sc || '2 mies.'})`
                : (isPublished || isScrutinyDone ? (isUrgentPub ? 'Tryb pilny — okres kontroli upłynął' : `Brak sprzeciwu (${s.sc || '2 mies.'})`) : `Okno ${s.sc || '2 mies.'}`))),
          d: dObj || dExt || '',
          url: '',
          linkLabel: '',
        },
        {
          idx: 5, n: 'Dz.Urz. UE i stosowanie',
          s: isObjected ? 'na' : (isPublished ? 'done' : (waitOj ? 'cur' : 'pend')),
          meta: isObjected ? 'Nie wchodzi w życie' : (isPublished ? actHuman(s.c).replace(/^(Rozporządzenie|Dyrektywa|Decyzja)\s+/, '') : (waitOj ? 'Czeka na publikację w Dz.Urz. UE' : 'po okresie kontroli')),
          d: isObjected ? '' : (dPubEv || (isPublished ? pastDate : '')),
          url: isObjected ? '' : (eurlexUrl || (waitOj ? regUrl : '')),
          linkLabel: (!isObjected && eurlexUrl) ? 'Dz.Urz. UE' : (waitOj && regUrl ? 'Rejestr RegDel' : ''),
          ext: true,
        }
      );
      trackTitle = `${fi.full} · art. 290 TFUE (5 etapów)`;
      legalNote = 'Akt delegowany (art. 290 TFUE): Komisja uzupełnia lub zmienia inne niż istotne elementy aktu podstawowego po konsultacji z ekspertami państw członkowskich. Parlament Europejski i Rada UE nie mogą wprowadzać poprawek — w okresie kontroli (zwykle 2+2 mies.) mogą wyłącznie wnieść sprzeciw (weto). W trybie pilnym akt publikowany jest niezwłocznie, lecz kontrola PE i Rady trwa nadal następczo (sprzeciw zobowiązuje KE do uchylenia aktu).';
    } else if (isCouncilImpl) {
      // EXACT ART. 291 UST. 2 TFUE PATHWAY — COUNCIL IMPLEMENTING ACT (CFSP / sanctions / special cases: NO Comitology, NO Reg. 182/2011, NO 4-week consultations!)
      steps.push(
        {
          idx: 1, n: 'Inicjatywa / wniosek',
          s: 'done',
          meta: 'Rada UE / WPZiB lub KE',
          d: '',
          url: safeBaseCelexUrl,
          linkLabel: safeBaseCelexUrl ? 'Akt bazowy' : '',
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
      trackTitle = `${fi.full} · art. 291 ust. 2 TFUE (3 etapy)`;
      legalNote = 'Akt wykonawczy Rady UE (art. 291 ust. 2 TFUE): w szczególnie uzasadnionych przypadkach oraz w obszarze wspólnej polityki zagranicznej i bezpieczeństwa (m.in. środki ograniczające/sankcje) uprawnienia wykonawcze wykonuje bezpośrednio Rada Unii Europejskiej — bez komitetu komitologicznego (rozporządzenie 182/2011 dotyczy wyłącznie Komisji) i bez 4-tygodniowych konsultacji publicznych.';
    } else if (isIts) {
      // LAMFALUSSY LEVEL 2 — IMPLEMENTING TECHNICAL STANDARDS (ITS: Art. 15 ESA Regs 1093/2010, 1094/2010, 1095/2010 + Art. 291 TFUE — NO Comitology & NO EP/Council veto!)
      steps.push(
        {
          idx: 1, n: 'Projekt i konsultacje ESA',
          s: 'done',
          meta: 'EBA / ESMA / EIOPA (konsultacje ESA)',
          d: '',
          url: safeBaseCelexUrl,
          linkLabel: safeBaseCelexUrl ? 'Akt bazowy' : '',
          ext: true,
        },
        {
          idx: 2, n: 'Przyjęcie przez KE',
          s: isPublished ? 'done' : 'cur',
          meta: 'Art. 15 rozp. ESA · 3+1 mies. (bez komitologii)',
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
      trackTitle = `${fi.full} · tryb ESA/ITS (3 etapy)`;
      legalNote = 'Wykonawczy standard techniczny (ITS — art. 15 rozp. 1093/2010 EBA, 1094/2010 EIOPA, 1095/2010 ESMA): projekt opracowuje i konsultuje publicznie właściwy urząd ESA, a Komisja Europejska przyjmuje go w ciągu 3 mies. (+1 mies.) bez głosowania w komitecie komitologicznym (rozp. 182/2011 nie stosuje się) oraz bez prawa sprzeciwu PE i Rady.';
    } else {
      // EXACT ART. 291 TFUE + REG. 182/2011 COMMISSION COMITOLOGY PATHWAY (differentiates Art. 4 Advisory, Art. 5 Examination, Art. 5a RPS, and No Opinion!)
      const isComit = !!s.isComit;
      const pi = comitProcInfo(s);
      const favVote = /favourable|adoption/i.test(s.op || '');
      const noOpinion = /no opinion/i.test(s.op || '');
      const negVote = /unfavourable|negative/i.test(s.op || '');
      const adoptedByKe = !isComit || /adoption/i.test(s.op || '') || (!/not\s+adopted/i.test(s.stTxt || '') && /adopted\s+by\s+commission/i.test(s.stTxt || ''));
      const committeeDone = isPublished || favVote || noOpinion || (negVote && !pi.binding) || adoptedByKe;
      const keActive = !isPublished && !adoptedByKe && (favVote || noOpinion || (negVote && !pi.binding));

      const firstRevDate = (s.revs && s.revs.length && s.revs[0].d && s.revs[0].d <= TODAY) ? s.revs[0].d : '';
      const prevRevDate = (s.revs && s.revs.length > 1 && s.revs[s.revs.length - 2].d && s.revs[s.revs.length - 2].d <= TODAY) ? s.revs[s.revs.length - 2].d : '';
      const isRpsAdopted = pi.kind === 'rps' && adoptedByKe && !isPublished;

      let idx = 1;
      steps.push({
        idx: idx++, n: 'Projekt KE',
        s: 'done',
        meta: isComit ? s.c : 'Inicjatywa KE',
        d: isComit ? (firstRevDate || (isRpsAdopted ? '' : pastDate)) : '',
        url: safeBaseCelexUrl,
        linkLabel: safeBaseCelexUrl ? 'Akt bazowy' : '',
        ext: true,
      });
      steps.push({
        idx: idx++, n: 'Komitet komitologiczny',
        s: (negVote && pi.binding) ? 'late' : (committeeDone ? 'done' : 'cur'),
        meta: isComit ? `${s.cm ? 'Komitet ' + s.cm + ' · ' : ''}${comitOpPl(s.op, s.pt, s.stTxt)}` : 'Głosowanie państw UE (27)',
        d: isComit ? (isRpsAdopted ? prevRevDate : pastDate) : '',
        url: s.u || '',
        linkLabel: s.u ? 'Karta w Rejestrze' : '',
        ext: true,
      });
      if (pi.kind === 'rps') {
        const rpsActive = !isPublished && !adoptedByKe && (favVote || noOpinion || negVote);
        steps.push({
          idx: idx++, n: 'Kontrola PE i Rady (RPS)',
          s: isPublished || adoptedByKe ? 'done' : (rpsActive ? 'cur' : 'pend'),
          meta: (isPublished || adoptedByKe)
            ? 'Brak sprzeciwu PE i Rady (3 mies.)'
            : ((noOpinion || negVote) ? 'Wniosek KE do Rady i PE · art. 5a ust. 4' : 'Trwa kontrola (3 mies. · art. 5a)'),
          d: '',
          url: '',
          linkLabel: '',
        });
      }
      steps.push({
        idx: idx++, n: 'Przyjęcie przez KE',
        s: isPublished || adoptedByKe ? 'done' : ((pi.kind !== 'rps' && keActive) ? 'cur' : 'pend'),
        meta: isPublished || adoptedByKe
          ? (pi.kind === 'rps' ? 'Przyjęty po kontroli PE i Rady' : 'Przyjęty przez Komisję')
          : (pi.kind === 'rps'
            ? 'Po zakończeniu kontroli PE i Rady (RPS)'
            : (noOpinion
              ? 'KE może przyjąć (wyj. art. 5 ust. 4 → Komitet Odwoławczy)'
              : (negVote && pi.binding ? 'Wymaga zmiany lub Komitetu Odwoławczego (art. 6)' : (negVote && !pi.binding ? 'Opinia doradcza niewiążąca (art. 4)' : 'Po opinii komitetu')))),
        d: (isPublished || adoptedByKe) ? pastDate : '',
        url: '',
        linkLabel: '',
      });
      const comitWaitOj = !isPublished && adoptedByKe;
      steps.push({
        idx: idx++, n: 'Dz.Urz. UE i stosowanie',
        s: isPublished ? 'done' : (comitWaitOj ? 'cur' : 'pend'),
        meta: isPublished ? actHuman(s.c).replace(/^(Rozporządzenie|Dyrektywa|Decyzja)\s+/, '') : (comitWaitOj ? 'Czeka na publikację w Dz.Urz. UE' : 'przed publikacją'),
        d: isPublished ? pastDate : '',
        url: eurlexUrl,
        linkLabel: eurlexUrl ? 'Dz.Urz. UE' : '',
        ext: true,
      });
      trackTitle = pi.kind === 'rps'
        ? `${fi.full} · RPS art. 5a (${steps.length} etapów)`
        : `${fi.full} · ${pi.short || pi.label} (${steps.length} etapy)`;
      legalNote = pi.kind === 'advisory'
        ? 'Procedura doradcza (art. 4 rozporządzenia 182/2011): opinia komitetu państw członkowskich nie jest dla Komisji wiążąca (KE ma obowiązek uwzględnić ją w jak największym stopniu, lecz sama decyduje o przyjęciu aktu).'
        : (pi.kind === 'rps'
          ? 'Procedura regulacyjna połączona z kontrolą (RPS, art. 5a decyzji 1999/468/WE — tryb przejściowy sprzed Traktatu z Lizbony): przy pozytywnej opinii komitetu PE i Rada mają 3 miesiące na sprzeciw (ust. 3); przy braku opinii lub opinii negatywnej KE przekazuje wniosek Radzie i PE (ust. 4).'
          : 'Procedura sprawdzająca (art. 5 rozporządzenia 182/2011): przy pozytywnej opinii komitetu KE przyjmuje akt; przy braku opinii (no opinion) KE co do zasady może go przyjąć (z wyjątkami z art. 5 ust. 4 — m.in. podatki, usługi finansowe, zdrowie/bezpieczeństwo — które kieruje się do Komitetu Odwoławczego z art. 6); opinia negatywna blokuje przyjęcie bez zmiany projektu lub odwołania.');
    }

    // v6.1: Ensure zero empty active ('cur') stages on secondary-act tracks without duplicating hrefs across steps
    const usedSecUrls = new Set(steps.map(st => st.url).filter(Boolean));
    const claimSec = u => (u && !usedSecUrls.has(u) ? (usedSecUrls.add(u), u) : '');
    const revs = s.revs || [];
    const latestRevU = revs.length ? (revs[revs.length - 1]?.u || '') : '';
    for (const stStep of steps) {
      if (stStep.s !== 'cur' || stStep.url) continue;
      if (/Konsultacje/i.test(stStep.n) && s.hysU) {
        const u = claimSec(s.hysU);
        if (u) { stStep.url = u; stStep.linkLabel = 'Projekt w Have Your Say'; stStep.ext = true; continue; }
      }
      const u = claimSec(regUrl) || claimSec(latestRevU) || claimSec(s.u) || claimSec(eurlexUrl) || claimSec(safeBaseCelexUrl);
      if (u) {
        stStep.url = u;
        stStep.linkLabel = u === regUrl ? 'Karta RegDel' : (u === eurlexUrl ? 'Dz.Urz. UE' : (u === safeBaseCelexUrl ? 'Akt bazowy' : 'Karta w Rejestrze'));
        stStep.ext = true;
      }
    }

    const secRegBarHtml = renderRegistryBar([
      s.hysU ? { url: s.hysU, label: `Have Your Say #${s.hysId || ''}`.trim() } : null,
      regUrl ? { url: regUrl, label: `Rejestr RegDel #${s.regId}` } : null,
      s.u ? { url: s.u, label: 'Rejestr Komitologii' } : null,
      eurlexUrl ? { url: eurlexUrl, label: 'EUR-Lex (Dz.Urz. UE)' } : null,
      parentEu ? { url: `#/eu/${encodeURIComponent(parentEu.id)}`, label: `Akt podstawowy ${parentEu.id}`, ext: false } : (baseCelexUrl ? { url: baseCelexUrl, label: `Akt bazowy (${s.base})` } : null),
    ]);

    const isRpsAct = !isDel && !isCouncilImpl && !isIts && s.isComit && comitProcInfo(s).kind === 'rps';
    const headerKindLabel = isDel
      ? `${fi.upper} · ART. 290 TFUE`
      : (isCouncilImpl
        ? `${fi.upper} · ART. 291 UST. 2 TFUE`
        : (isIts
          ? `${fi.upper} · ART. 291 TFUE`
          : (isRpsAct ? `${fi.upper} · ART. 5A` : `${fi.upper} · ART. 291 TFUE (KOMITOLOGIA)`)));
    const docIdPart = s.cc || s.c;
    const regSuffix = (s.regId && !new RegExp(`regdel\\s*#?${s.regId}`, 'i').test(docIdPart || '')) ? ` · REGDEL #${s.regId}` : '';

    const annexes = s.annexes || [];
    const siblings = (s.isComit && s.base && s.base.length > 25)
      ? comitNormalized.filter(o => o.id !== s.id && o.cm === s.cm && o.base.slice(0, 60) === s.base.slice(0, 60)).slice(0, 5)
      : [];

    const secCurTextCfg = (() => {
      if (isPublished && eurlexUrl) {
        return {
          tone: 'ok',
          kLabel: 'Tekst opublikowany',
          version: `Opublikowany tekst w Dzienniku Urzędowym UE (${actHuman(s.c)})`,
          date: pastDate,
          links: [
            { url: eurlexUrl, label: 'Tekst w Dz.Urz. UE (PL)', primary: true },
            regUrl ? { url: regUrl, label: `Karta RegDel #${s.regId}` } : null,
          ],
        };
      }
      if (s.hysU) {
        return {
          tone: 'warn',
          kLabel: 'Projekt w konsultacjach KE',
          version: `Projekt aktu w konsultacjach publicznych Have Your Say${s.hysId ? ' (#' + s.hysId + ')' : ''}`,
          date: evDate(/DA_PUBLIC_FEEDBACK/) || pastDate,
          note: s.hysEnd ? `Konsultacje otwarte do ${fmt(s.hysEnd)} — pełny projekt aktu i załączniki dostępne w karcie Have Your Say.` : 'Pełny projekt aktu i załączniki dostępne w karcie Have Your Say.',
          links: [
            { url: s.hysU, label: 'Projekt w Have Your Say', primary: true },
            regUrl ? { url: regUrl, label: `Karta RegDel #${s.regId}` } : null,
          ],
        };
      }
      if (s.isComit && latestRevU) {
        const latestRev = revs.length ? revs[revs.length - 1] : null;
        return {
          kLabel: 'Najnowsza rewizja w komitecie',
          version: latestRev ? `Najnowsza rewizja projektu w komitecie (${latestRev.doc})` : `${fi.full} w Rejestrze Komitologii (${s.c})`,
          date: latestRev?.d || pastDate,
          note: s.cm ? `Komitet ${s.cm} · ${comitOpPl(s.op, s.pt, s.stTxt)}.` : '',
          links: [
            { url: latestRevU, label: 'Otwórz rewizję w Komitologii', primary: true },
            (s.u && latestRevU !== s.u) ? { url: s.u, label: 'Karta główna projektu' } : null,
          ],
        };
      }
      return { links: [] };
    })();

    const isHStd = !!s.isHarmonisedStd;
    const hStdCodes = Array.isArray(s.stds) ? s.stds : [];
    const hStdTotal = Math.max(hStdCodes.length, Number(s.stdTotal) || 0);
    if (isHStd && hStdCodes.length > 0) {
      setTimeout(() => {
        const gridEl = $('#act-std-grid');
        const filterInp = $('#act-std-filter');
        const toggleBtn = $('#act-std-more');
        const cntEl = $('#act-std-cnt');
        if (!gridEl) return;
        let showAll = hStdCodes.length <= 24;
        const paint = () => {
          const q = (filterInp?.value || '').trim();
          const nq = norm(q);
          const matched = nq ? hStdCodes.filter(c => norm(c).includes(nq)) : hStdCodes;
          const visible = (nq || showAll) ? matched : matched.slice(0, 24);
          gridEl.innerHTML = visible.length
            ? visible.map(c => `<span class="std-pill">${q ? highlightMatch(c, q.split(/\s+/).filter(Boolean)) : esc(c)}</span>`).join('')
            : '<span class="xs muted">Brak sygnatur pasujących do filtra.</span>';
          if (cntEl) cntEl.textContent = nq ? `${matched.length} z ${hStdTotal}` : `${hStdTotal}`;
          if (toggleBtn) {
            toggleBtn.classList.toggle('hide', !!nq || matched.length <= 24);
            toggleBtn.textContent = showAll ? 'Zwiń listę ↑' : `Pokaż wszystkie (${matched.length}) ↓`;
          }
        };
        if (filterInp) filterInp.addEventListener('input', paint);
        if (toggleBtn) toggleBtn.addEventListener('click', () => { showAll = !showAll; paint(); });
      }, 0);
    }

    return `<div class="view"><div class="ed-wrap">
      ${renderBreadcrumbs([{ label: 'Start', href: '#/' }, { label: isHStd ? 'Normy zharmonizowane UE' : 'Akty Poziomu 2', href: isHStd ? '#/projekty?type=hstd' : '#/projekty?scope=sec' }, { label: docIdPart }])}
      <div class="ed-stack">
        <section class="ed-hero">
          <div class="doc-top-bar" style="margin-top:0">
            <div class="doc-ids">${headerKindLabel} · ${esc(docIdPart)}${regSuffix}</div>
            <button type="button" class="btn sm ${isWatched(uid) ? 'dark' : ''}" data-w="${esc(uid)}" onclick="window.__toggleWatch('${esc(uid)}')">${isWatched(uid) ? 'Obserwujesz ✓' : 'Obserwuj'}</button>
          </div>
          ${renderDocTitle(s.t, s.te && s.te !== s.t ? 'Tytuł oryginalny (EN)' : '', s.te && s.te !== s.t ? s.te : '')}

          ${renderVerdictCard({
            tone: isObjected ? 'critical' : (isPublished ? 'ok' : ''),
            status: st.txt,
            sub: pastDate ? `Data etapu: ${fmt(pastDate)}` : (planDate ? `Plan: ${fmt(planDate)}` : 'Rejestr UE'),
            facts: [
              {
                k: 'Forma i podstawa',
                v: fi.full,
                s: isHStd ? 'art. 10 ust. 6 rozp. (UE) 1025/2012 · normy CE' : (isRts ? 'art. 290 TFUE · standard RTS (ESA)' : (isIts ? 'art. 291 TFUE · standard ITS (ESA)' : (isDel ? 'art. 290 TFUE · sprzeciw PE i Rady' : (isCouncilImpl ? 'art. 291 ust. 2 TFUE · Rada UE' : (isRpsAct ? 'art. 5a RPS · komitologia' : 'art. 291 TFUE · komitet 27 państw'))))),
              },
              {
                k: isHStd ? 'Obszar / domniemanie CE' : (isDel || isRts ? 'Kontrola PE i Rady' : (isCouncilImpl ? 'Organ przyjmujący' : 'Komitet / organ')),
                v: isHStd ? (s.stdArea || 'Normy zharmonizowane CE') : (isDel || isRts ? (s.sc || '2 mies.') : (isCouncilImpl ? 'Rada Unii Europejskiej' : (isIts ? 'ESA (EBA/ESMA/EIOPA)' : (s.cm ? 'Komitet ' + s.cm : 'Komitet komitologiczny')))),
                sHtml: isHStd
                  ? esc(hStdTotal ? `${plPlural(hStdTotal, 'norma EN/ISO/IEC', 'normy EN/ISO/IEC', 'norm EN/ISO/IEC')} w Dz.Urz. UE` : 'Wykaz odniesień w Dz.Urz. UE')
                  : (isDel && s.eg ? `<a href="${esc(egUrl)}" target="_blank" rel="noopener">Grupa ekspertów ${esc(s.eg)} ↗</a>` : (s.u ? `<a href="${esc(s.u)}" target="_blank" rel="noopener">Rejestr Komitologii ↗</a>` : esc(isCouncilImpl ? 'WPZiB / uprawnienia Rady' : 'rozp. (UE) 182/2011'))),
              },
              {
                k: 'Akt podstawowy',
                v: isCouncilImpl ? 'Rada UE' : (s.dg ? dgName(s.dg) : 'Komisja Europejska'),
                sHtml: parentEu ? `<a href="#/eu/${encodeURIComponent(parentEu.id)}">Procedura ${esc(parentEu.id)} →</a>` : (baseCelexUrl ? `<a href="${esc(baseCelexUrl)}" target="_blank" rel="noopener">${esc(actHuman(s.base) || s.base)} ↗</a>` : esc(s.bCode || s.base || 'Akt podstawowy UE')),
              },
            ],
          })}
          ${renderCurrentTextBar(secCurTextCfg)}
        </section>

        ${renderPathSection({
          title: 'Ścieżka legislacyjna',
          regBarHtml: secRegBarHtml,
          tracks: [{ title: trackTitle, note: isDel ? 'Rejestr RegDel KE' : (isCouncilImpl || isHStd ? 'EUR-Lex' : 'Komitologia / EUR-Lex'), provHtml: renderProvenancePill('verified', 'single'), eu: true, steps }],
          footHtml: `<span><b>Zasada trybu:</b> ${esc(isHStd ? 'Decyzja wykonawcza Komisji Europejskiej wydana na podstawie art. 10 ust. 6 rozporządzenia (UE) nr 1025/2012 w sprawie normalizacji europejskiej. Publikacja odniesienia do normy zharmonizowanej w Dzienniku Urzędowym UE nadaje producentowi domniemanie zgodności z wymaganiami zasadniczymi (CE); wycofanie odniesienia znosi to domniemanie od wskazanej daty.' : legalNote)}</span>`,
        })}

        ${isHStd ? `<section class="ed-sec" id="sec-stds">
          <div class="ed-sec-head">
            <div class="ed-sec-title"><h2>Wykaz norm zharmonizowanych (CE / EN)</h2></div>
            <span class="mono xs muted" id="act-std-cnt">${hStdTotal ? plPlural(hStdTotal, 'norma', 'normy', 'norm') : 'Dz.Urz. UE'}</span>
          </div>
          ${hStdCodes.length ? `
            ${hStdCodes.length > 12 ? `<div class="std-filter-bar"><input type="search" id="act-std-filter" class="field-input" placeholder="Filtruj sygnaturę normy (np. EN 18031, ISO 13849, 301 489)…"></div>` : ''}
            <div class="std-grid" id="act-std-grid">${hStdCodes.slice(0, 24).map(c => `<span class="std-pill">${esc(c)}</span>`).join('')}</div>
            ${hStdCodes.length > 24 ? `<div class="mt-2"><button type="button" class="btn sm" id="act-std-more">Pokaż wszystkie (${hStdCodes.length}) ↓</button></div>` : ''}
            ${hStdTotal > hStdCodes.length ? `<div class="xs muted mt-2">Wykaz obejmuje pierwsze ${hStdCodes.length} z ${hStdTotal} sygnatur; pełną tabelę i daty wycofania zawiera tekst decyzji w EUR-Lex.</div>` : ''}
          ` : `<p class="small muted" style="margin:0">Szczegółowy wykaz i załącznik z datami wycofania odniesień znajdują się w opublikowanym tekście decyzji w Dzienniku Urzędowym UE powyżej.</p>`}
          <p class="std-legal-note">Wykaz urzędowy sygnatur wyodrębniony z Dziennika Urzędowego UE (rozp. 1025/2012). Pełne treści norm technicznych chronione są prawem autorskim i dystrybuowane przez PKN oraz CEN/CENELEC/ETSI.</p>
        </section>` : ''}

        <section class="ed-sec">
          <div class="ed-sec-head">
            <div class="ed-sec-title"><h2>W skrócie</h2></div>
          </div>
          <div class="ed-prose">
            ${s.sum
              ? renderDescription(s.sum, regUrl || eurlexUrl, regUrl ? 'Pełna karta w RegDel' : 'Tekst w EUR-Lex')
              : renderDescription(`${isHStd ? 'Decyzja wykonawcza Komisji Europejskiej publikująca lub aktualizująca odniesienia do norm zharmonizowanych (EN / ISO / IEC) w Dzienniku Urzędowym UE na podstawie rozporządzenia (UE) nr 1025/2012.' : (isRts ? 'Regulacyjny standard techniczny (RTS) opracowany przez europejski urząd nadzoru (EBA/EIOPA/ESMA) i przyjęty przez KE jako akt delegowany.' : (isIts ? 'Wykonawczy standard techniczny (ITS) przyjęty przez KE bez procedury komitologicznej (art. 15 rozp. ESA).' : (isDel ? 'Akt delegowany Komisji Europejskiej wydawany na podstawie upoważnienia w akcie podstawowym (art. 290 TFUE).' : (isCouncilImpl ? 'Akt wykonawczy Rady UE przyjmowany bezpośrednio przez Radę (art. 291 ust. 2 TFUE).' : 'Akt wykonawczy Komisji Europejskiej procedowany w trybie komitologii (rozp. 182/2011).'))))} ${s.bTitle ? 'Akt podstawowy: ' + s.bTitle + '.' : ''}`, regUrl || s.u || eurlexUrl, regUrl ? 'Otwórz w RegDel' : (s.u ? 'Otwórz w Rejestrze Komitologii' : 'Otwórz w EUR-Lex'))}
          </div>
          ${parentEu ? `<div class="doc-list mt-2"><a class="doc-item" href="#/eu/${encodeURIComponent(parentEu.id)}">
            <div><div class="doc-item-t doc-item-head"><b style="color:var(--brand)">Akt podstawowy: ${esc(parentEu.id)}</b>${parentEu.act ? ' · ' + esc(parentEu.act) : ''} ${renderProvenancePill('verified', 'single')}</div><div class="doc-item-m">${esc(trunc(parentEu.t, 110))}</div></div>
            <span class="muted">→</span>
          </a></div>` : ''}
        </section>

        ${(ev.length || revs.length > 1 || annexes.length || siblings.length) ? `<section class="ed-sec">
          <div class="ed-sec-head">
            <div class="ed-sec-title"><h2>Historia zmian i załączniki</h2></div>
            <span class="mono xs muted">${ev.length ? `${ev.length} zdarzeń` : `${plPlural(revs.length, 'rewizja', 'rewizje', 'rewizji')}${annexes.length ? ` · ${annexes.length} zał.` : ''}`}</span>
          </div>
          ${ev.length ? `<div class="doc-list">
            ${ev.map(([dt, tp, , inst]) => `<div class="doc-item" style="cursor:default">
              <div><div class="doc-item-t">${esc(REGDEL_EV_PL[tp] || tp)}</div><div class="doc-item-m">${fmt(dt)}${inst ? ' · ' + esc(inst) : ''}</div></div>
              <span class="doc-ext-tag">${esc(tp.replace(/^DA_/, ''))}</span>
            </div>`).join('')}
          </div>` : ''}
          ${revs.length > 1 ? `<div class="rev-timeline mb-2">${revs.map((rv, idx) => {
            const prev = idx > 0 ? revs[idx - 1] : null;
            const isLatest = idx === revs.length - 1;
            const prevOp = prev ? comitOpPl(prev.op) : '';
            const curOp = comitOpPl(rv.op);
            const delta = prev
              ? (prevOp !== curOp ? `Zmiana opinii: ${prevOp} → ${curOp}` : (rv.t !== prev.t ? 'Zmiana tytułu / zakresu' : `Nowa rewizja (${prev.doc} → ${rv.doc})`))
              : 'Pierwsza wersja w komitecie';
            return `<div class="rev-item ${isLatest ? 'latest' : ''}">
              <div>
                <div style="font-weight:700;font-size:14px">${esc(rv.doc)} ${isLatest ? '<span class="ltag">Najnowsza</span>' : ''}</div>
                <div class="xs muted mt-1">${fmt(rv.d)} · ${esc(curOp)}</div>
                <div class="rev-delta">${esc(delta)}</div>
              </div>
              ${rv.u ? `<a class="ext-link mono xs" style="flex-shrink:0" href="${esc(rv.u)}" target="_blank" rel="noopener">Otwórz ${ICO_EXT}</a>` : ''}
            </div>`;
          }).join('')}</div>` : ''}
          ${annexes.length ? `<div style="margin-top:12px">
            <div class="xs muted" style="font-weight:700;margin-bottom:6px">Załączniki techniczne (${annexes.length})</div>
            <div class="doc-list">${annexes.map(a => `<a class="doc-item" href="${esc(a.u || s.u)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">${esc(a.doc)} · ${esc(a.t)}</div><div class="doc-item-m">${fmt(a.d)} · Rejestr Komitologii</div></div>
              <span class="doc-ext-tag">Załącznik ${ICO_EXT}</span>
            </a>`).join('')}</div>
          </div>` : ''}
          ${siblings.length ? `<div style="margin-top:14px">
            <div class="xs muted" style="font-weight:700;margin-bottom:6px">Powiązane projekty w tym samym komitecie (${siblings.length})</div>
            <div class="doc-list">${siblings.map(o => `<a class="doc-item" href="#/akt/${encodeURIComponent(o.id)}">
              <div><div class="doc-item-t">${esc(o.c)} · ${esc(trunc(o.t, 110))}</div><div class="doc-item-m">${fmt(o.d)} · ${esc(comitOpPl(o.op))}</div></div>
              <span class="muted">→</span>
            </a>`).join('')}</div>
          </div>` : ''}
        </section>` : ''}

        <section class="ed-sec">
          <div class="ed-sec-head">
            <div class="ed-sec-title"><h2>Dokumenty</h2></div>
          </div>
          <div class="doc-list">
            ${s.hysU ? `<a class="doc-item" href="${esc(s.hysU)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Projekt aktu w konsultacjach Have Your Say${s.hysId ? ' (#' + s.hysId + ')' : ''}</div><div class="doc-item-m">${s.hysEnd ? 'Otwarte konsultacje do ' + fmt(s.hysEnd) : 'Komisja Europejska · Have Your Say'}</div></div>
              <span class="doc-ext-tag">HYS ${ICO_EXT}</span>
            </a>` : ''}
            ${regUrl ? `<a class="doc-item" href="${esc(regUrl)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Rejestr Aktów Delegowanych (RegDel #${s.regId})</div><div class="doc-item-m">KE · PE · Rada UE</div></div>
              <span class="doc-ext-tag">RegDel ${ICO_EXT}</span>
            </a>` : ''}
            ${s.u ? `<a class="doc-item" href="${esc(s.u)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Dokument ${esc(s.c)} w Rejestrze Komitologii</div><div class="doc-item-m">Komitet ${esc(s.cm || 'KE')} · ${esc(comitOpPl(s.op, s.pt, s.stTxt))}</div></div>
              <span class="doc-ext-tag">Komitologia ${ICO_EXT}</span>
            </a>` : ''}
            ${eurlexUrl ? `<a class="doc-item" href="${esc(eurlexUrl)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Tekst opublikowany w Dz.Urz. UE (${esc(s.c)})</div><div class="doc-item-m">EUR-Lex · wersja polska</div></div>
              <span class="doc-ext-tag">EUR-Lex ${ICO_EXT}</span>
            </a>` : ''}
            ${egUrl ? `<a class="doc-item" href="${esc(egUrl)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Grupa ekspertów KE (${esc(s.eg)})</div><div class="doc-item-m">Rejestr grup ekspertów</div></div>
              <span class="doc-ext-tag">Eksperci ${ICO_EXT}</span>
            </a>` : ''}
          </div>
          <details class="ed-tech-details">
            <summary>Oznaczenia w rejestrach</summary>
            <div class="ed-tech-grid">
              <div><span>Typ aktu:</span>${isDel ? 'Delegowany (art. 290)' : (isCouncilImpl ? 'Wykonawczy Rady (art. 291 ust. 2)' : 'Wykonawczy KE (art. 291)')}</div>
              ${s.cc ? `<div><span>Sygnatura KE:</span>${esc(s.cc)}</div>` : ''}
              ${/^3\d{4}[RLD]/.test(s.c || '') ? `<div><span>CELEX:</span>${esc(s.c)}</div>` : ''}
              ${s.regId ? `<div><span>RegDel ID:</span>#${s.regId}</div>` : ''}
              ${s.cm ? `<div><span>Komitet:</span>${esc(s.cm)}</div>` : ''}
              ${s.bCode || s.base ? `<div><span>Akt bazowy:</span>${esc(s.bCode || s.base)}</div>` : ''}
            </div>
          </details>
        </section>
        ${renderCardProvenanceFoot({
          code: docIdPart,
          routeHash: '#/akt/' + encodeURIComponent(id),
          registry: s.isComit ? 'Rejestr Komitologii KE' : (s.regId ? 'RegDel KE' : 'CELLAR / EUR-Lex'),
          rawStatus: s.isComit
            ? `op=${s.op || '—'}${s.stTxt ? ' · ' + s.stTxt : ''}${s.pt ? ' · ' + s.pt : ''}`
            : `st=${s.st || '—'}${s.ph ? ' · ph=' + s.ph : ''}${s.c ? ' · ' + s.c : ''}`,
        })}
      </div>
    </div></div>`;
  }

  /* Enhanced Live HowTheyVote card rendered in right sidebar: 27 EU Member States grid + Poland highlight + EP groups */
  const voteCache = new Map();
  function injectEpDoceoLink(procId, ref, refUrl, dt) {
    if (!ref || !refUrl) return;
    const rec = euById.get(procId);
    const docsEl = $('#eu-docs-list');
    if (docsEl && !docsEl.querySelector(`a[href="${refUrl}"]`)) {
      const a = document.createElement('a');
      a.className = 'doc-item';
      a.href = refUrl;
      a.target = '_blank';
      a.rel = 'noopener';
      a.innerHTML = `<div><div class="doc-item-t">Sprawozdanie Parlamentu Europejskiego (${esc(ref)})</div><div class="doc-item-m">Europarl Doceo · tekst sprawozdania komisji / PE (PL)${dt ? ' · ' + fmt(dt) : ''}</div></div><span class="doc-ext-tag">Europarl ${ICO_EXT}</span>`;
      docsEl.prepend(a);
    }
    const ctEl = $('#eu-curtext');
    if (ctEl && rec && !rec.act && !rec.epAp && !ctEl.querySelector(`a[href="${refUrl}"]`)) {
      const linksWrap = ctEl.querySelector('.curtext-links');
      if (linksWrap) {
        const btn = document.createElement('a');
        btn.className = 'curtext-btn';
        btn.href = refUrl;
        btn.target = '_blank';
        btn.rel = 'noopener';
        btn.innerHTML = `Sprawozdanie PE (${esc(ref)}) ${ICO_EXT}`;
        linksWrap.appendChild(btn);
      }
    }
  }
  async function loadLiveVotesSidebar(procId) {
    const mySeq = routeSeq;
    const slot = $('#eu-side-vote');
    if (!slot) return;
    if (voteCache.has(procId)) {
      const cached = voteCache.get(procId);
      if (cached && typeof cached === 'object') {
        slot.innerHTML = cached.html || '';
        if (cached.ref && cached.refUrl) injectEpDoceoLink(procId, cached.ref, cached.refUrl, cached.dt);
      } else {
        slot.innerHTML = cached || '';
      }
      return;
    }
    const q = procId.replace(/\/([A-Z]+)$/, '($1)');
    try {
      const r1 = await fetchTimeout(`https://howtheyvote.eu/api/votes?q=${encodeURIComponent(q)}&page_size=5`, 7000);
      if (mySeq !== routeSeq || !r1.ok) return;
      const j1 = await r1.json();
      if (mySeq !== routeSeq) return;
      const main = (j1.results || []).find(v => v.is_main) || (j1.results || [])[0];
      if (!main) { voteCache.set(procId, { html: '' }); return; }
      const r2 = await fetchTimeout(`https://howtheyvote.eu/api/votes/${main.id}`, 7000);
      if (mySeq !== routeSeq || !r2.ok) return;
      const d = await r2.json();
      if (mySeq !== routeSeq) return;

      const ref = String(main.reference || d.reference || '').trim();
      const refUrl = epDoceoUrl(ref);
      const voteDt = (d.timestamp || '').slice(0, 10);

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
        date: voteDt,
        yes: useTotal ? allTot.FOR : plTot.FOR,
        no: useTotal ? allTot.AGAINST : plTot.AGAINST,
        abstain: useTotal ? allTot.ABSTENTION : plTot.ABSTENTION,
        notPart: useTotal ? allTot.DID_NOT_VOTE : plTot.DID_NOT_VOTE,
        extUrl: `https://howtheyvote.eu/votes/${d.id}`, extLabel: 'HowTheyVote',
        detailsHtml: countryGridHtml + partiesHtml + groupsHtml,
      });
      voteCache.set(procId, { html, ref, refUrl, dt: voteDt });
      const curSlot = $('#eu-side-vote');
      if (curSlot) curSlot.innerHTML = html;
      if (ref && refUrl) injectEpDoceoLink(procId, ref, refUrl, voteDt);
    } catch { /* quietly omit if offline */ }
  }

  /* ---------- VIEW 4: SEJM BILL / RESOLUTION DETAIL (#/sejm/:num) — 0ms SNAPSHOT + RELIABLE OFFICIAL LINKS ---------- */
  function buildPolishSteps({ x, sn, isGov, pk, ini, linkedWp, sejmUrl }) {
    const isMP = !!(x.eli && x.eli.startsWith('MP/'));
    const hasBillDU = !!(x.eli && /^DU\//i.test(x.eli));
    const hasDU = pk.isBill ? hasBillDU : !!(x.du);
    const pubName = isMP ? 'Monitor Polski' : 'Dziennik Ustaw';
    const pubShort = isMP ? 'M.P.' : 'Dz.U.';
    const dzuPage = hasDU ? dzuUrl(x.eli) : '';
    const printUrl = sejmPrintUrl(x.n);
    const stopped = sejmStoppedReason(x, sn);

    if (!pk.isBill) {
      // Non-bill Sejm matters (uchwała, informacja, lista kandydatów, sprawozdanie, wniosek)
      const isUchwala = (x.typ || '').toLowerCase().includes('uchwał') || /^uchwała sejmu\b/i.test(x.t || '');
      const hasSenMp = !!(sn?.senEli && /^(DU|MP)\/\d{4}\/\d+$/i.test(sn.senEli));
      const senMpUrl = hasSenMp ? dzuUrl(sn.senEli) : '';
      const step2State = stopped ? 'na' : (x.p || hasDU ? 'done' : 'cur');
      const steps = [
        { idx: 1, n: ini.step1, s: 'done', meta: printUrl ? `Druk ${x.n}` : `Sprawa ${x.n}`, d: x.d, url: printUrl || '', linkLabel: printUrl ? `Druk ${x.n}` : '', ext: true },
        { idx: 2, n: isUchwala ? 'Uchwała Sejmu' : 'Rozpatrzenie w Sejmie', s: step2State, meta: stopped || (x.p || hasDU ? (isUchwala ? 'Uchwała podjęta' : 'Zakończono') : 'Prace w Sejmie'), d: x.cd || sn?.ld || '', url: step2State === 'cur' ? sejmUrl : '', linkLabel: step2State === 'cur' ? 'Przebieg i druki' : '', ext: true },
      ];
      if (pk.needsSenConsent) {
        const senConsentDone = hasSenMp || hasDU;
        const senStepState = stopped ? 'na' : (senConsentDone ? 'done' : (x.p ? 'cur' : 'pend'));
        const senFallbackUrl = (senStepState === 'cur' && !senMpUrl && step2State !== 'cur') ? sejmUrl : '';
        steps.push({
          idx: steps.length + 1, n: 'Zgoda Senatu',
          s: senStepState,
          meta: stopped ? 'nie dotyczy' : (hasSenMp ? `Zgoda wyrażona (${sn.senDu})` : (hasDU ? 'Zakończone (ogłoszono)' : 'wymagana zgoda Senatu RP')),
          d: stopped ? '' : (sn?.senProm || x.prom || ''),
          url: (!stopped && (senMpUrl || senFallbackUrl)) ? (senMpUrl || senFallbackUrl) : '',
          linkLabel: (!stopped && senMpUrl) ? 'Uchwała Senatu (M.P.)' : (senFallbackUrl ? 'Przebieg sprawy' : ''),
          ext: true,
        });
      }
      if (hasDU && (isMP || x.eli?.startsWith('DU/'))) {
        const pubUrl = (dzuPage && dzuPage !== senMpUrl) ? dzuPage : '';
        steps.push({ idx: steps.length + 1, n: pubName, s: 'done', meta: x.du, d: x.prom || '', url: pubUrl, linkLabel: pubUrl ? `${pubShort} (RCL)` : '', ext: true });
      }
      return { pingPong: false, vetoActive: false, vetoFallen: false, tkPre: false, stopped, steps };
    }

    const isBudget = !!pk.isBudget;
    const isUrgent = !!pk.isUrgent;
    const isConstChange = !!pk.isConstChange;
    const hasSen = !!sn?.sen;
    const senPos = sn?.senPos || '';
    const hasSenBack = !!sn?.senBack;
    const vetoDate = sn?.veto || '';
    const vetoRes = sn?.vetoRes || '';
    const vetoFallen = !!(vetoDate && vetoRes === 'rejected');
    const vetoOverridden = !!(vetoDate && vetoRes === 'overridden');
    const vetoActive = !!(vetoDate && !vetoFallen && !vetoOverridden && !hasDU);
    const tkPre = !!(sn?.tk && !hasDU && !sn?.prez);
    const tkPost = !!(sn?.tkPost);
    const senDone = !!(sn?.senDone || sn?.toPrez || sn?.prez || vetoDate || tkPre || hasDU);
    const pingPong = !stopped && !!(hasSenBack && !senDone);
    const inSen = !stopped && !!(sn?.inSen || (hasSen && !hasSenBack && !senDone) || (x.p && !senDone && !pingPong && !hasDU));
    const prezDone = !!(sn?.prez || hasDU);
    const senRejected = /odrzucił/i.test(senPos);
    const senAmended = sejmHasAcceptedSenAmendments(sn, hasDU);
    const passedActUrl = sn?.t3 ? sejmPassedActUrl(x.n, sn.t3) : '';
    const repPrintUrl = (sn?.repPr && String(sn.repPr) !== String(x.n)) ? sejmPrintUrl(sn.repPr) : '';
    const senRepPrintUrl = (sn?.senRepPr && String(sn.senRepPr) !== String(x.n)) ? sejmPrintUrl(sn.senRepPr) : '';
    const senLinkObj = senateStepLink(sn);
    const senPrintUrl = (senLinkObj.url && senLinkObj.url !== printUrl) ? senLinkObj.url : '';
    const senPrintLbl = senPrintUrl ? senLinkObj.label : '';
    // Keep t3 on Prezydent (when no Senate amendments and not yet in Dz.U.) OR on Senat (when currently inSen), moving Sejm to CommitteeReport so zero duplicate hrefs occur!
    const prezUsesT3 = !stopped && !hasDU && !vetoDate && !tkPre && !senAmended && (prezDone || sn?.toPrez || senDone) && !!passedActUrl;
    const senUsesT3 = !stopped && inSen && !senPrintUrl && !!passedActUrl;
    const pLink = prezTextLink(x, sn, { allowT3: prezUsesT3 || !passedActUrl });
    const sejmPassDate = sn?.d3 || (!hasSen && !senDone && !vetoDate && !tkPre ? (x.cd || sn?.ld || x.d) : x.d);
    const eifFuture = !!(x.eif && x.eif > TODAY);
    const rawRclUrl = sn?.rclU || linkedWp?.rclU || '';
    const isRatNoWpRcl = !!(isGov && pk.isRatification && !linkedWp && !sn?.rcl && !rawRclUrl);

    const steps = [];
    if (isGov) {
      steps.push({
        idx: 1, n: 'Wykaz RM', s: isRatNoWpRcl ? 'na' : 'done',
        meta: isRatNoWpRcl ? 'poza WPLiP (ratyfikacja)' : (linkedWp ? linkedWp.n : 'Projekt rządu'),
        d: isRatNoWpRcl ? '' : (linkedWp?.d || ''),
        url: (!isRatNoWpRcl && linkedWp) ? '#/wp/' + encodeURIComponent(linkedWp.n) : '',
        linkLabel: (!isRatNoWpRcl && linkedWp) ? linkedWp.n : '',
      });
      steps.push({
        idx: 2, n: 'Konsultacje i RCL', s: isRatNoWpRcl ? 'na' : 'done',
        meta: isRatNoWpRcl ? 'poza RCL (ratyfikacja)' : (sn?.rcl || 'RCL'),
        url: isRatNoWpRcl ? '' : rawRclUrl,
        linkLabel: (!isRatNoWpRcl && rawRclUrl) ? 'Karta RCL' : '',
        ext: true,
      });
      steps.push({
        idx: 3, n: 'Przyjęcie przez RM', s: 'done',
        meta: isRatNoWpRcl ? 'Wniosek ratyfikacyjny RM' : 'Projekt skierowany do Sejmu',
        d: x.d || '',
        url: printUrl || '',
        linkLabel: printUrl ? `Druk ${x.n}` : '',
        ext: true,
      });
    } else {
      const isArt34a = !!(pk.isBill && ['p', 'k', 'o'].includes(x.ini) && (x.d || '') >= '2024-10-31');
      steps.push({
        idx: 1, n: ini.step1, s: 'done',
        meta: sn?.consult ? `Druk ${x.n} · konsultacje art. 34a (${fmt(sn.consult)})` : (isArt34a ? `Druk ${x.n} · tryb art. 34a (konsultacje)` : (printUrl ? `Druk ${x.n}` : `Sprawa ${x.n}`)),
        d: x.d,
        url: printUrl || '',
        linkLabel: printUrl ? `Druk ${x.n}` : '', ext: true,
      });
    }
    const b = steps.length;
    const isCode = !!pk.isCode;
    const senWaitMeta = isConstChange ? '60 dni · bezwzgl. większość (art. 235)' : (isBudget ? 'termin 20 dni (art. 223)' : (isUrgent ? 'termin 14 dni (art. 123)' : 'oczekuje'));
    const prezWaitOverdue = !!(sn?.toPrez && !prezDone && !vetoDate && !tkPre && diffDays(sn.toPrez, TODAY) > 30);
    const prezWaitMeta = prezWaitOverdue
      ? 'W KPRP / możliwy wniosek do TK'
      : (isConstChange
        ? ((sn?.toPrez || senDone) ? 'Podpis 21 dni (bez weta · art. 235)' : 'bez prawa weta (art. 235)')
        : (isBudget
          ? ((sn?.toPrez || senDone) ? 'Podpis 7 dni / TK (art. 224)' : 'bez prawa weta (art. 224)')
          : (isUrgent
            ? ((sn?.toPrez || senDone) ? 'Podpis 7 dni (tryb pilny · art. 123)' : 'termin 7 dni (art. 123)')
            : (sn?.toPrez || (senDone && !prezDone) ? 'Czeka na podpis (21 dni)' : 'oczekuje'))));

    const sejmStepState = stopped ? 'na' : ((pingPong || vetoActive) ? 'amend' : (hasSen || inSen || senDone || x.p ? 'done' : 'cur'));
    let sejmStepUrl = '';
    let sejmStepLbl = '';
    if (!stopped) {
      if (vetoActive) {
        const vetoRepUrl = sn?.vetoRepPr ? sejmPrintUrl(sn.vetoRepPr) : '';
        if (vetoRepUrl) { sejmStepUrl = vetoRepUrl; sejmStepLbl = `Komisja · Druk ${sn.vetoRepPr}`; }
        else if (passedActUrl) { sejmStepUrl = passedActUrl; sejmStepLbl = 'Po III czyt.'; }
        else { sejmStepUrl = sejmUrl; sejmStepLbl = 'Przebieg i druki'; }
      } else if (pingPong) {
        if (senRepPrintUrl) { sejmStepUrl = senRepPrintUrl; sejmStepLbl = `Komisja · Druk ${sn.senRepPr}`; }
        else if (passedActUrl) { sejmStepUrl = passedActUrl; sejmStepLbl = 'Po III czyt.'; }
        else { sejmStepUrl = sejmUrl; sejmStepLbl = 'Przebieg i druki'; }
      } else if (sejmStepState === 'cur') {
        if (repPrintUrl) { sejmStepUrl = repPrintUrl; sejmStepLbl = `Sprawozdanie · Druk ${sn.repPr}`; }
        else { sejmStepUrl = sejmUrl; sejmStepLbl = 'Przebieg i druki'; }
      } else if (senUsesT3 || prezUsesT3) {
        if (repPrintUrl) { sejmStepUrl = repPrintUrl; sejmStepLbl = `Komisja · Druk ${sn.repPr}`; }
      } else if (passedActUrl) {
        sejmStepUrl = passedActUrl; sejmStepLbl = 'Po III czyt.';
      }
    }

    steps.push({
      idx: b + 1, n: 'Sejm',
      s: sejmStepState,
      meta: stopped || (vetoActive
        ? (vetoRes === 'committee_ready' ? 'Weto w Sejmie · sprawozdanie komisji' : 'Rozpatrzenie weta (większość 3/5)')
        : (pingPong
          ? (senRejected ? 'Uchwała Senatu o odrzuceniu' : 'Poprawki Senatu w Sejmie')
          : (x.p || hasSen || inSen || senDone
            ? (isConstChange ? 'Uchwalona (większość 2/3)' : 'Uchwalona (III czyt.)')
            : (isConstChange ? 'Wymagana większość 2/3 (art. 235)' : (isCode ? 'Tryb kodeksowy (art. 87–95 Reg. Sejmu)' : 'Prace w Sejmie'))))),
      d: vetoActive ? (sn?.veto || sejmPassDate) : sejmPassDate,
      url: sejmStepUrl,
      linkLabel: sejmStepLbl,
      ext: true,
    });

    const senStepUrl = stopped ? '' : (senPrintUrl || (senUsesT3 ? passedActUrl : (inSen && sejmStepUrl !== sejmUrl ? sejmUrl : '')));
    const senStepLbl = stopped ? '' : (senPrintUrl ? senPrintLbl : (senUsesT3 ? 'Tekst w Senacie' : (senStepUrl ? 'Przebieg w Senacie' : '')));
    steps.push({
      idx: b + 2, n: 'Senat',
      s: stopped ? 'na' : (pingPong ? 'sen-back' : (senDone ? 'done' : (inSen ? 'cur' : 'pend'))),
      meta: stopped ? 'nie dotyczy' : (pingPong
        ? (senRejected ? 'Uchwała o odrzuceniu' : 'Wprowadził poprawki')
        : (hasSenBack ? 'Poprawki rozpatrzone' : (/nie wniósł/i.test(senPos) ? 'Bez poprawek' : (inSen ? 'W Senacie' : (senDone ? 'Zakończony' : senWaitMeta))))),
      d: stopped ? '' : (sn?.sen || ''),
      url: senStepUrl,
      linkLabel: senStepLbl,
      ext: true,
    });

    const prezStepState = stopped ? 'na' : ((vetoFallen || vetoActive || tkPre) ? 'late' : (prezDone ? 'done' : ((vetoOverridden || (senDone && !prezDone)) ? 'cur' : 'pend')));
    const safePrezUrl = (pLink.url && pLink.url !== printUrl && pLink.url !== senPrintUrl && pLink.url !== sejmStepUrl && pLink.url !== senStepUrl && pLink.url !== dzuPage) ? pLink.url : '';
    const finalPrezUrl = (!stopped && (prezDone || sn?.toPrez || vetoDate || tkPre || senDone)) ? safePrezUrl : '';
    const finalPrezLbl = finalPrezUrl ? pLink.label : '';
    steps.push({
      idx: b + 3, n: 'Prezydent',
      s: prezStepState,
      meta: stopped ? 'nie dotyczy' : (vetoFallen
        ? 'Weto (Sejm nie odrzucił)'
        : (vetoActive
          ? 'Weto Prezydenta (w Sejmie)'
          : (vetoOverridden
            ? 'Weto odrzucone 3/5 · podpis 7 dni'
            : (tkPre
              ? 'Skierowana do TK (art. 122 ust. 3)'
              : (prezDone ? (tkPost ? 'Podpisana · TK następcza' : 'Podpisana') : prezWaitMeta))))),
      d: stopped ? '' : (vetoDate || (tkPre ? sn.tk : '') || sn?.prez || sn?.toPrez || ''),
      url: finalPrezUrl,
      linkLabel: finalPrezLbl,
      ext: true,
    });
    const waitingForPub = !!(prezDone && !hasDU && !stopped && !vetoFallen && !vetoActive && !tkPre);
    steps.push({
      idx: b + 4, n: pubName,
      s: (stopped || vetoFallen) ? 'na' : (hasDU ? 'done' : (waitingForPub ? 'cur' : 'pend')),
      meta: vetoFallen
        ? 'Ustawa upadła (nie wchodzi w życie)'
        : (stopped ? 'nie dotyczy'
        : (hasDU ? (eifFuture ? `${x.du} · wejście ${fmt(x.eif)}` : x.du)
        : (tkPre ? 'czeka na wyrok TK' : (vetoActive ? 'czeka na głosowanie 3/5' : (waitingForPub ? 'Czeka na ogłoszenie' : 'przed publikacją'))))),
      d: vetoFallen ? (sn?.vetoResD || '') : (stopped ? '' : (x.prom || '')),
      url: (stopped || vetoFallen) ? '' : dzuPage,
      linkLabel: (!stopped && !vetoFallen && dzuPage) ? `${pubShort} (RCL)` : '',
      ext: true,
    });
    return { pingPong, vetoActive, vetoFallen, tkPre, stopped, steps };
  }

  function buildSejmCurrentText({ x, sn, pk, built, sejmUrl, printUrl, dzuPage, dzuPdf }) {
    const isMP = !!(x.eli && x.eli.startsWith('MP/'));
    const hasBillDU = !!(x.eli && /^DU\//i.test(x.eli));
    const hasDU = pk.isBill ? hasBillDU : !!(x.du);
    const pubLoc = isMP ? 'Monitorze Polskim' : 'Dzienniku Ustaw';
    const pubShort = isMP ? 'M.P.' : 'Dz.U.';
    const passedActUrl = sn?.t3 ? sejmPassedActUrl(x.n, sn.t3) : '';
    const senStepObj = senateStepLink(sn);
    const senPrUrl = senStepObj.url || '';
    const senPrLbl = senStepObj.isSenatSite ? 'Karta i uchwała w Senacie' : 'Uchwała Senatu (PDF)';
    const senRepUrl = sn?.senRepPr ? sejmPrintUrl(sn.senRepPr) : '';
    const repUrl = (sn?.repPr && String(sn.repPr) !== String(x.n)) ? sejmPrintUrl(sn.repPr) : '';
    const vetoPrUrl = sn?.vetoPr ? sejmPrintPdfUrl(sn.vetoPr) : '';
    const vetoRepUrl = sn?.vetoRepPr ? sejmPrintUrl(sn.vetoRepPr) : '';
    const senAmended = sejmHasAcceptedSenAmendments(sn, hasDU);
    const senDone = !!(sn?.senDone || sn?.toPrez || sn?.prez || sn?.veto || built.tkPre || hasDU);
    const inSen = !built.stopped && !!(sn?.inSen || (sn?.sen && !sn?.senBack && !senDone));

    if (hasDU && (dzuPage || dzuPdf)) {
      return {
        tone: 'ok',
        kLabel: 'Tekst opublikowany',
        version: `Ogłoszony tekst w ${pubLoc} (${x.du})`,
        date: x.prom || '',
        note: x.eif ? (x.eif > TODAY ? `Wejście w życie: ${fmt(x.eif)} (vacatio legis).` : `Obowiązuje od ${fmt(x.eif)}.`) : '',
        links: dzuPdf
          ? [
              { url: dzuPdf, label: `${pubShort} — tekst PDF`, primary: true },
              dzuPage ? { url: dzuPage, label: `Karta ${pubShort}` } : null,
            ]
          : [
              { url: dzuPage, label: `${pubShort} — tekst oficjalny`, primary: true },
            ],
      };
    }
    if (pk.isBill && (built.vetoActive || built.vetoFallen)) {
      return {
        tone: 'warn',
        kLabel: 'Najnowsza wersja po pracach',
        version: built.vetoFallen ? 'Ustawa zawetowana (weto podtrzymane przez Sejm)' : `Weto Prezydenta RP${sn?.vetoPr ? ' (Druk ' + sn.vetoPr + ')' : ''}`,
        date: sn?.veto || '',
        note: built.vetoFallen ? 'Sejm nie odrzucił weta większością 3/5 — ustawa nie wchodzi w życie.' : 'Sejm może odrzucić weto Prezydenta większością 3/5 głosów.',
        links: [
          vetoPrUrl ? { url: vetoPrUrl, label: 'Weto Prezydenta (PDF)', primary: true } : null,
          vetoRepUrl ? { url: vetoRepUrl, label: `Sprawozdanie (Druk ${sn.vetoRepPr})` } : null,
          passedActUrl ? { url: passedActUrl, label: 'Tekst po III czytaniu' } : null,
        ],
      };
    }
    if (pk.isBill && built.pingPong) {
      return {
        tone: 'warn',
        kLabel: 'Najnowsza wersja po pracach',
        version: 'Tekst po III czytaniu + poprawki Senatu (w Sejmie)',
        date: sn?.senRepD || sn?.senBack || sn?.sen || '',
        note: 'Sejm rozpatruje uchwałę Senatu — tekst końcowy powstanie dopiero po głosowaniu nad poprawkami.',
        links: [
          passedActUrl ? { url: passedActUrl, label: 'Tekst po III czytaniu', primary: true } : null,
          senPrUrl ? { url: senPrUrl, label: senPrLbl } : null,
          senRepUrl ? { url: senRepUrl, label: `Sprawozdanie komisji (Druk ${sn.senRepPr})` } : null,
        ],
      };
    }
    if (pk.isBill && !built.stopped && !inSen && (sn?.toPrez || sn?.prez || senDone) && senAmended) {
      const amendPrintLabel = sn?.senRepPr
        ? `Przyjęte poprawki (Druk ${sn.senRepPr})`
        : (senPrUrl ? senPrLbl : '');
      const amendPrintUrl = senRepUrl || senPrUrl;
      const bothRef = (sn?.senPr && sn?.senRepPr && sn.senPr !== sn.senRepPr)
        ? ` (uchwała Senatu: Druk ${sn.senPr}, sprawozdanie komisji: Druk ${sn.senRepPr})`
        : '';
      return {
        tone: 'warn',
        kLabel: 'Najnowsza wersja po pracach',
        version: sn?.prez
          ? 'Ustawa podpisana: tekst po III czytaniu + przyjęte poprawki Senatu'
          : 'U Prezydenta RP: tekst po III czytaniu + przyjęte poprawki Senatu',
        date: sn?.prez || sn?.toPrez || sn?.senRepD || sn?.senBack || sn?.sen || sn?.d3 || '',
        note: `Plik po III czytaniu nie zawiera późniejszych poprawek Senatu${bothRef} — tekst ujednolicony ogłasza RCL w Dzienniku Ustaw.`,
        links: [
          passedActUrl ? { url: passedActUrl, label: 'Tekst bazowy po III czyt.', primary: true } : null,
          amendPrintUrl ? { url: amendPrintUrl, label: amendPrintLabel } : null,
          (senPrUrl && senRepUrl && senPrUrl !== senRepUrl) ? { url: senPrUrl, label: senPrLbl } : null,
        ],
      };
    }
    if (pk.isBill && !built.stopped && (inSen || sn?.toPrez || sn?.prez || senDone) && passedActUrl) {
      return {
        kLabel: 'Najnowsza wersja po pracach',
        version: sn?.prez
          ? 'Podpisany tekst ustawy (po III czytaniu · bez poprawek Senatu)'
          : (inSen ? 'Tekst ustawy przekazany Senatowi (po III czytaniu)' : 'Tekst ustawy u Prezydenta RP (po III czytaniu · bez poprawek Senatu)'),
        date: sn?.prez || sn?.toPrez || sn?.d3 || '',
        note: inSen ? 'Ustawa uchwalona przez Sejm w III czytaniu — oczekuje na stanowisko Senatu RP.' : 'Senat nie wprowadził poprawek — plik po III czytaniu odpowiada treści przekazanej Prezydentowi.',
        links: [
          { url: passedActUrl, label: 'Tekst ustawy po III czytaniu', primary: true },
        ],
      };
    }
    if (pk.isBill && repUrl) {
      return {
        kLabel: 'Najnowsza wersja po pracach',
        version: `Tekst po komisji sejmowej — Sprawozdanie komisji (Druk ${sn.repPr})`,
        date: sn?.repD || sn?.ld || '',
        note: 'Sprawozdanie komisji zawiera tekst jednolity projektu z poprawkami przyjętymi w komisji.',
        links: [
          { url: repUrl, label: `Sprawozdanie (Druk ${sn.repPr})`, primary: true },
          printUrl ? { url: printUrl, label: `Tekst pierwotny (Druk ${x.n})` } : null,
        ],
      };
    }
    return { links: [] };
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
    const initVetoPrUrl = sn?.vetoPr ? sejmPrintPdfUrl(sn.vetoPr) : '';
    const initVetoRepUrl = sn?.vetoRepPr ? sejmPrintUrl(sn.vetoRepPr) : '';

    const { pingPong, vetoActive, vetoFallen, tkPre, stopped: stoppedInit, steps: initSteps } = buildPolishSteps({ x, sn, isGov, pk, ini, linkedWp, sejmUrl });
    const vetoTxtInit = sejmVetoSummary(x, sn);
    const initCurName = x.du
      ? (sn?.tkPost ? `Ogłoszono · ${x.du} (TK następcza)` : `Ogłoszono · ${x.du}`)
      : (vetoTxtInit || stoppedInit || (pingPong ? (/odrzucił/i.test(sn?.senPos || '') ? 'Uchwała Senatu o odrzuceniu w Sejmie' : 'Poprawki Senatu w Sejmie') : (sn?.ls && !/^(Skierowanie|Głosowanie|Sprawozdanie komisji)$/i.test(sn.ls) ? sn.ls : st.txt)));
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
        <div><div class="doc-item-t">Tekst ustawy uchwalony przez Sejm (po III czytaniu)</div><div class="doc-item-m">Oficjalny tekst przekazany Senatowi / Prezydentowi · orka.sejm.gov.pl</div></div>
        <span class="doc-ext-tag">Tekst ${ICO_EXT}</span>
      </a>` : ''}
      ${sn?.senU ? `<a class="doc-item" href="${esc(sn.senU)}" target="_blank" rel="noopener">
        <div><div class="doc-item-t">Karta druku i przebieg prac w Senacie RP</div><div class="doc-item-m">Oficjalny rejestr prac Senatu XI kadencji · senat.gov.pl</div></div>
        <span class="doc-ext-tag">Senat.gov.pl ${ICO_EXT}</span>
      </a>` : ''}
      ${sn?.senPr ? `<a class="doc-item" href="${esc(sejmPrintPdfUrl(sn.senPr))}" target="_blank" rel="noopener">
        <div><div class="doc-item-t">Uchwała Senatu RP — plik PDF (Druk nr ${esc(sn.senPr)})</div><div class="doc-item-m">Bezpośredni dokument PDF uchwały Senatu · api.sejm.gov.pl</div></div>
        <span class="doc-ext-tag">Senat PDF ${ICO_EXT}</span>
      </a>` : ''}
      ${sn?.senEli ? `<a class="doc-item" href="${esc(dzuUrl(sn.senEli))}" target="_blank" rel="noopener">
        <div><div class="doc-item-t">Uchwała Senatu w sprawie wyrażenia zgody (${esc(sn.senDu || sn.senEli)})</div><div class="doc-item-m">Oficjalny tekst w Monitorze Polskim · monitorpolski.gov.pl</div></div>
        <span class="doc-ext-tag">Senat M.P. ${ICO_EXT}</span>
      </a>` : ''}
      ${sn?.prezInfoU ? `<a class="doc-item" href="${esc(sn.prezInfoU)}" target="_blank" rel="noopener">
        <div><div class="doc-item-t">Informacja KPRP o podpisanej ustawie (PDF)</div><div class="doc-item-m">Oficjalny komunikat Kancelarii Prezydenta RP · prezydent.pl</div></div>
        <span class="doc-ext-tag">KPRP PDF ${ICO_EXT}</span>
      </a>` : ''}
      ${initVetoPrUrl ? `<a class="doc-item" href="${esc(initVetoPrUrl)}" target="_blank" rel="noopener">
        <div><div class="doc-item-t">Wniosek Prezydenta RP o ponowne rozpatrzenie ustawy — weto (PDF, Druk nr ${esc(sn.vetoPr)})</div><div class="doc-item-m">Bezpośredni dokument PDF uzasadnienia weta Prezydenta · api.sejm.gov.pl</div></div>
        <span class="doc-ext-tag">Weto PDF ${ICO_EXT}</span>
      </a>` : ''}
      ${initVetoRepUrl ? `<a class="doc-item" href="${esc(initVetoRepUrl)}" target="_blank" rel="noopener">
        <div><div class="doc-item-t">Sprawozdanie komisji Sejmu ws. weta Prezydenta (Druk nr ${esc(sn.vetoRepPr)})</div><div class="doc-item-m">Rekomendacja komisji przed głosowaniem większością 3/5 · sejm.gov.pl</div></div>
        <span class="doc-ext-tag">Komisja ${ICO_EXT}</span>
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

    // Quiet background live hydration using exact Sejm API stageType (Veto, PresidentToTribunal, PresidentMotionConsideration, PresidentSignature!)
    const mySeq = routeSeq;
    setTimeout(async () => {
      if (mySeq !== routeSeq) return;
      try {
        const [procRes, printRes] = await Promise.all([
          fetchTimeout(`https://api.sejm.gov.pl/sejm/term10/processes/${encodeURIComponent(x.n)}`, 8000),
          printUrl ? fetchTimeout(`https://api.sejm.gov.pl/sejm/term10/prints/${encodeURIComponent(x.n)}`, 8000).catch(() => null) : Promise.resolve(null),
        ]);
        if (mySeq !== routeSeq) return;
        if (!procRes.ok || procRes.status === 204) throw new Error('HTTP ' + procRes.status);
        const d = await procRes.json();
        const pr = (printRes && printRes.ok && printRes.status !== 204) ? await printRes.json().catch(() => null) : null;
        if (mySeq !== routeSeq) return;

        const flat = [];
        const cmtCodes = new Set();
        const reports = [];
        let lastVote = null;
        let textAfter3 = sn?.t3 || '', senPrint = sn?.senPr || '', d3 = sn?.d3 || '', consultD = sn?.consult || '';
        let repPr = sn?.repPr || '', repD = sn?.repD || '', senRepPr = sn?.senRepPr || '', senRepD = sn?.senRepD || '', senDec = sn?.senDec || '';
        let prezSignD = '', toPrezD = '', vetoD = '', vetoPr = '', vetoRepPr = '', vetoRes = '', vetoResD = '', tkD = '', tkPostD = '';
        let inVetoCommittee = false, inSenCmt = false, hasSenPos = false, senDate = '', senPos = '', senBackDate = '', senDone = false, has3rd = false, endStageName = '';
        let urgent = sn?.urgent || (d.urgencyStatus === 'URGENT' ? 1 : 0);

        for (const stg of d.stages || []) {
          const tp = stg.stageType || '', nm = stg.stageName || '', dec = stg.decision || '', pos = stg.position || '', dt = (stg.date || '').slice(0, 10);
          if (stg.committeeCode && stg.committeeCode !== 'Sejm') cmtCodes.add(stg.committeeCode);
          if (stg.textAfter3) textAfter3 = stg.textAfter3;
          if (stg.reportFile) reports.push({ num: stg.printNumber || '', file: stg.reportFile, name: nm || 'Sprawozdanie komisji', date: dt });
          if (dt) flat.push([dt, nm, dec, pos, tp]);
          if (stg.voting) lastVote = stg.voting;
          if (tp === 'End') endStageName = nm || dec || '';
          if (/tryb pilny|pilnego/i.test(nm)) urgent = 1;
          if (tp === 'PublicConsultations' || tp === 'SocialConsultations' || /konsultacj.*społeczn/i.test(nm)) { if (dt && !consultD) consultD = dt; }
          if (/III czytanie/i.test(nm) && /uchwalono/i.test(dec)) { has3rd = true; if (dt) d3 = dt; }
          if (tp === 'SenatePosition' || /Stanowisko Senatu/i.test(nm)) {
            hasSenPos = true;
            if (dt) senDate = dt; if (pos) senPos = pos; if (stg.printNumber) senPrint = String(stg.printNumber);
            if (/wniósł poprawk|odrzucił/i.test(pos)) senBackDate = dt || senBackDate;
            if (/nie wniósł poprawek/i.test(pos)) senDone = true;
          }
          if (/przekazano Senatowi/i.test(nm) && !senDate && dt) senDate = dt;
          if (/komisjach nad stanowiskiem Senatu|stanowiska Senatu|uchwałą Senatu|poprawk.*Senat/i.test(nm)) { inSenCmt = true; if (dt) senBackDate = dt; }
          if (tp === 'SenatePositionConsideration' || /Rozpatrywanie na forum Sejmu stanowiska Senatu/i.test(nm)) {
            if (dt) senBackDate = dt;
            if (dec) senDec = dec;
            if (/przyjęto|odrzucono|uchwalono/i.test(dec)) senDone = true;
          }
          if (tp === 'ToPresident' || /przekazano Prezydentowi/i.test(nm)) { inSenCmt = false; if (dt) toPrezD = dt; senDone = true; }
          if (tp === 'PresidentSignature' || /Prezydent podpisał/i.test(nm)) { inSenCmt = false; if (dt) prezSignD = dt; senDone = true; }
          if (tp === 'Veto' || /Wniosek Prezydenta \(weto\)|odmówił podpisania/i.test(nm)) { inSenCmt = false; if (dt) vetoD = dt; if (stg.printNumber) vetoPr = String(stg.printNumber); senDone = true; }
          if (tp === 'PresidentToTribunal' || /skierował ustawę do Trybunału Konstytucyjnego/i.test(nm)) { if (prezSignD || x.eli) tkPostD = dt || tkPostD; else tkD = dt || tkD; senDone = true; }
          if (/nad wnioskiem Prezydenta/i.test(nm)) inVetoCommittee = true;
          if ((tp === 'CommitteeReport' || /Sprawozdanie komisji/i.test(nm)) && stg.printNumber) {
            if (inVetoCommittee) vetoRepPr = String(stg.printNumber);
            else if (hasSenPos || inSenCmt || senBackDate) { senRepPr = String(stg.printNumber); if (dt) senRepD = dt; }
            else { repPr = String(stg.printNumber); if (dt) repD = dt; }
          }
          if (tp === 'PresidentMotionConsideration' || (/wniosku Prezydenta/i.test(nm) && /forum Sejmu/i.test(nm))) {
            if (dt) vetoResD = dt;
            if (/nie uchwalon|odrzucon/i.test(dec)) vetoRes = 'rejected';
            else if (/uchwalon.*ponownie|przyjęto/i.test(dec)) vetoRes = 'overridden';
          }
          for (const ch of stg.children || []) {
            const ctp = ch.stageType || '', cnm = ch.stageName || nm, cdec = ch.decision || '', cpos = ch.position || '', cdt = (ch.date || dt).slice(0, 10);
            if (ch.committeeCode && ch.committeeCode !== 'Sejm') cmtCodes.add(ch.committeeCode);
            if (ch.reportFile) reports.push({ num: ch.printNumber || '', file: ch.reportFile, name: cnm || 'Sprawozdanie komisji', date: cdt });
            if (cdt) flat.push([cdt, cnm, cdec, cpos, ctp]);
            if (ch.voting) lastVote = ch.voting;
            if ((ctp === 'CommitteeReport' || /Sprawozdanie komisji/i.test(cnm)) && ch.printNumber) {
              if (inVetoCommittee) vetoRepPr = String(ch.printNumber);
              else if (hasSenPos || inSenCmt || senBackDate) { senRepPr = String(ch.printNumber); if (cdt) senRepD = cdt; }
              else { repPr = String(ch.printNumber); if (cdt) repD = cdt; }
            }
            if (/nie uchwalona ponownie/i.test(cdec) || /nie uchwalona ponownie/i.test(cnm)) { vetoRes = 'rejected'; if (cdt) vetoResD = cdt; }
          }
          if (/nad wnioskiem Prezydenta/i.test(nm)) inVetoCommittee = false;
        }
        if (vetoD && !vetoRes) {
          if (/nie uchwalona ponownie/i.test(endStageName)) vetoRes = 'rejected';
          else if (vetoRepPr) vetoRes = 'committee_ready';
          else vetoRes = 'pending';
        }
        if ((prezSignD || x.eli || d.ELI) && tkD) { tkPostD = tkD; tkD = ''; }
        if (d.ELI && !x.eli) {
          const em = String(d.ELI).match(/^(DU|MP)\/(\d{4})\/(\d+)/i);
          if (em) {
            x.eli = `${em[1].toUpperCase()}/${em[2]}/${em[3]}`;
            x.du = d.displayAddress || `${em[1].toUpperCase() === 'MP' ? 'M.P.' : 'Dz.U.'} ${em[2]} poz. ${em[3]}`;
            if (d.passed) x.p = 1;
            if (!x.prom && d.closureDate && d.closureDate >= '1990-01-01') x.prom = String(d.closureDate).slice(0, 10);
          }
        }

        const liveSn = {
          desc: d.description || sn?.desc || '',
          rcl: d.rclNum || sn?.rcl || '',
          rclU: (sn?.rclU && /\/projekt\/\d+/.test(sn.rclU)) ? sn.rclU : (d.rclLink || sn?.rclU || ''),
          t3: textAfter3,
          repPr, repD, senRepPr, senRepD, senDec,
          senPr: senPrint,
          senU: sn?.senU || '',
          senEli: sn?.senEli || '',
          senDu: sn?.senDu || '',
          senProm: sn?.senProm || '',
          ld: flat.length ? flat[flat.length - 1][0] : (x.cd || x.d),
          ls: flat.length ? flat[flat.length - 1][1] : '',
          dec: flat.length ? (flat[flat.length - 1][2] || flat[flat.length - 1][3] || '') : '',
          d3, consult: consultD, urgent,
          sen: senDate, senPos,
          inSen: (has3rd && !senDate && !senDone && !x.eli && pk.isBill && !vetoD && !tkD) ? 1 : 0,
          senBack: senBackDate, senDone: senDone ? 1 : 0,
          toPrez: toPrezD, prez: prezSignD,
          prezInfoU: sn?.prezInfoU || '',
          veto: vetoD, vetoPr, vetoRepPr, vetoRes, vetoResD,
          tk: tkD || ((!prezSignD && !x.eli && !vetoD) ? (sn?.tk || '') : ''), tkPost: tkPostD,
          gap: (pk.isBill && (x.eli || x.p) && !has3rd) ? 1 : 0,
        };

        const livePk = (liveSn.urgent && !pk.isUrgent) ? polishActKind({ ...x, sn: liveSn }) : pk;
        const built = buildPolishSteps({ x, sn: liveSn, isGov, pk: livePk, ini, linkedWp, sejmUrl });
        if ($('#sejm-pipe')) {
          const mode = pathModePref === 'vertical' ? 'vertical' : 'horizontal';
          $('#sejm-pipe').innerHTML = `<div class="track-horiz ${mode === 'horizontal' ? '' : 'hide'}">${renderStepTrack(built.steps)}</div><div class="track-vert ${mode === 'vertical' ? '' : 'hide'}">${renderStepTrackVertical(built.steps)}</div>`;
        }
        if ($('#sj-curtext')) {
          const liveDzuPage = dzuUrl(x.eli);
          const liveDzuPdf = dzuPdfUrl(x.eli);
          $('#sj-curtext').innerHTML = renderCurrentTextBar(buildSejmCurrentText({ x, sn: liveSn, pk: livePk, built, sejmUrl, printUrl, dzuPage: liveDzuPage, dzuPdf: liveDzuPdf }));
        }
        const liveVetoTxt = sejmVetoSummary(x, liveSn);
        const curName = x.du
          ? (liveSn.tkPost ? `Ogłoszono · ${x.du} (TK następcza)` : `Ogłoszono · ${x.du}`)
          : (liveVetoTxt || built.stopped || (built.pingPong ? (/odrzucił/i.test(liveSn.senPos || '') ? 'Uchwała Senatu o odrzuceniu w Sejmie' : 'Poprawki Senatu w Sejmie') : (liveSn.ls && !/^(Skierowanie|Głosowanie|Sprawozdanie komisji)$/i.test(liveSn.ls) ? liveSn.ls : st.txt)));
        if ($('#sj-stage-v')) $('#sj-stage-v').textContent = curName;
        if ($('#sj-stage-s')) $('#sj-stage-s').textContent = liveSn.ld ? `Ostatni ruch: ${fmt(liveSn.ld)}` : `Wpływ: ${fmt(x.d)}`;
        const liveExtraNote = [
          x.ini === 'o' && livePk.isBill ? 'Inicjatywa obywatelska (art. 118 ust. 2 Konstytucji): I czytanie w 3 mies., wyjątek od zasady dyskontynuacji między kadencjami oraz obowiązkowe 30-dniowe konsultacje społeczne (art. 34a Reg. Sejmu).' : '',
          built.tkPre ? 'Kontrola prewencyjna TK (art. 122 ust. 3–4 Konstytucji): przy zgodności Prezydent podpisuje ustawę; przy częściowej niezgodności (bez nierozerwalnego związku) podpisuje z pominięciem zakwestionowanych przepisów albo zwraca Sejmowi do usunięcia niezgodności (bez udziału Senatu).' : '',
        ].filter(Boolean).join(' ');
        if ($('#sj-foot')) $('#sj-foot').innerHTML = `<span><b>Aktualny stan:</b> ${esc(curName)}${(!liveVetoTxt && liveSn.dec) ? ' · ' + esc(liveSn.dec) : ''}.${liveExtraNote ? ' <span class="muted">' + esc(liveExtraNote) + '</span>' : ''}${liveSn.gap ? ' <span class="muted">(Źródłowe API Sejmu pominęło część etapów pośrednich — status uzupełniono z danych końcowych procesu.)</span>' : ''}</span>${built.pingPong ? '<span class="pingpong-note">↩ Ustawa była w Senacie i wróciła do Sejmu z uwagami</span>' : (built.vetoActive ? '<span class="pingpong-note">↩ Weto Prezydenta — Sejm może je odrzucić większością 3/5</span>' : '')}`;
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
              <div><div class="doc-item-t">Tekst ustawy uchwalony przez Sejm (po III czytaniu)</div><div class="doc-item-m">Oficjalny tekst przekazany Senatowi / Prezydentowi · orka.sejm.gov.pl</div></div>
              <span class="doc-ext-tag">Tekst ${ICO_EXT}</span>
            </a>`);
          }
          if (liveSn.senU) {
            docItems.push(`<a class="doc-item" href="${esc(liveSn.senU)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Karta druku i przebieg prac w Senacie RP</div><div class="doc-item-m">Oficjalny rejestr prac Senatu XI kadencji · senat.gov.pl</div></div>
              <span class="doc-ext-tag">Senat.gov.pl ${ICO_EXT}</span>
            </a>`);
          }
          const liveSenPdfUrl = liveSn.senPr ? sejmPrintPdfUrl(liveSn.senPr) : '';
          if (liveSenPdfUrl) {
            docItems.push(`<a class="doc-item" href="${esc(liveSenPdfUrl)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Uchwała Senatu RP — plik PDF (Druk nr ${esc(liveSn.senPr)})</div><div class="doc-item-m">Bezpośredni dokument PDF uchwały Senatu · api.sejm.gov.pl</div></div>
              <span class="doc-ext-tag">Senat PDF ${ICO_EXT}</span>
            </a>`);
          }
          if (liveSn.prezInfoU) {
            docItems.push(`<a class="doc-item" href="${esc(liveSn.prezInfoU)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Informacja KPRP o podpisanej ustawie (PDF)</div><div class="doc-item-m">Oficjalny komunikat Kancelarii Prezydenta RP · prezydent.pl</div></div>
              <span class="doc-ext-tag">KPRP PDF ${ICO_EXT}</span>
            </a>`);
          }
          const liveVetoUrl = liveSn.vetoPr ? sejmPrintPdfUrl(liveSn.vetoPr) : '';
          if (liveVetoUrl) {
            docItems.push(`<a class="doc-item" href="${esc(liveVetoUrl)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Wniosek Prezydenta RP o ponowne rozpatrzenie — weto (PDF, Druk nr ${esc(liveSn.vetoPr)})</div><div class="doc-item-m">Bezpośredni dokument PDF uzasadnienia weta Prezydenta · api.sejm.gov.pl</div></div>
              <span class="doc-ext-tag">Weto PDF ${ICO_EXT}</span>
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
            if (mySeq !== routeSeq) return;
            const okCmts = cmts.filter(Boolean);
            if (okCmts.length && $('#sj-who-v')) {
              $('#sj-who-v').textContent = okCmts[0].name;
              $('#sj-who-v').title = okCmts[0].name;
              enhanceVerdictExpands($('#sj-who-v').closest('.verdict-card'));
            }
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
        if (mySeq !== routeSeq) return;
        if ($('#sj-cmts') && $('#sj-cmts').textContent.includes('Sprawdzanie')) {
          $('#sj-cmts').innerHTML = `<p class="small muted" style="margin:0">Składy i kontakty komisji dostępne są bezpośrednio w <a class="ext-link" href="${esc(sejmUrl)}" target="_blank" rel="noopener">karcie druku nr ${esc(x.n)} na sejm.gov.pl ${ICO_EXT}</a>.</p>`;
        }
      }
    }, 0);

    const initExtraNote = [
      x.ini === 'o' && pk.isBill ? 'Inicjatywa obywatelska (art. 118 ust. 2 Konstytucji): I czytanie w 3 mies., wyjątek od zasady dyskontynuacji między kadencjami oraz obowiązkowe 30-dniowe konsultacje społeczne (art. 34a Reg. Sejmu).' : '',
      tkPre ? 'Kontrola prewencyjna TK (art. 122 ust. 3–4 Konstytucji): przy zgodności Prezydent podpisuje ustawę; przy częściowej niezgodności (bez nierozerwalnego związku) podpisuje z pominięciem zakwestionowanych przepisów albo zwraca Sejmowi do usunięcia niezgodności (bez udziału Senatu).' : '',
    ].filter(Boolean).join(' ');

    const isArt34aBill = !!(pk.isBill && ['p', 'k', 'o'].includes(x.ini) && (x.d || '') >= '2024-10-31');
    const sjTone = (sn?.veto || tkPre) ? 'critical' : (pingPong ? 'warn' : (x.du ? 'ok' : ''));
    const sjRegBarHtml = renderRegistryBar([
      { url: sejmUrl, label: 'Karta procesu (Sejm.gov.pl)' },
      printUrl ? { url: printUrl, label: `Druk nr ${x.n}` } : null,
      (sn?.rclU || linkedWp?.rclU) ? { url: sn?.rclU || linkedWp?.rclU, label: 'Karta RCL' } : null,
      linkedWp?.u ? { url: linkedWp.u, label: `Wykaz RM (${linkedWp.n})` } : null,
    ]);
    const sjTrackTitle = pk.isBill
      ? `Ścieżka w Polsce · ${plPlural(initSteps.length, 'etap', 'etapy', 'etapów')} (${pk.isBudget ? 'ustawa budżetowa' : (pk.isConstChange ? 'zmiana Konstytucji' : (pk.isUrgent ? 'tryb pilny' : (pk.isCode ? 'tryb kodeksowy' : (pk.isRatification ? 'ratyfikacja umowy' : ini.label))))})`
      : `Przebieg w Sejmie RP · ${plPlural(initSteps.length, 'etap', 'etapy', 'etapów')} (tryb nieustawodawczy)`;
    const sjFootHtml = `<span><b>Aktualny stan:</b> ${esc(initCurName)}${(!vetoTxtInit && sn?.dec) ? ' · ' + esc(sn.dec) : ''}.${initExtraNote ? ` <span class="muted">${esc(initExtraNote)}</span>` : ''}${sn?.gap ? ' <span class="muted">(API Sejmu pominęło część etapów pośrednich — status uzupełniono z danych końcowych.)</span>' : ''}</span>${pingPong ? '<span class="pingpong-note">↩ Ustawa wróciła z Senatu do Sejmu z uwagami</span>' : (vetoActive ? '<span class="pingpong-note">↩ Weto Prezydenta — Sejm może je odrzucić większością 3/5</span>' : '')}`;
    const initBuiltObj = { pingPong, vetoActive, vetoFallen, tkPre, stopped: stoppedInit, steps: initSteps };
    const initCurTextCfg = buildSejmCurrentText({ x, sn, pk, built: initBuiltObj, sejmUrl, printUrl, dzuPage, dzuPdf });

    return `<div class="view"><div class="ed-wrap">
      ${renderBreadcrumbs([{ label: 'Start', href: '#/' }, { label: 'Wyszukiwarka', href: '#/projekty' }, { label: `Sejm · ${printUrl ? 'Druk' : 'Sprawa'} ${x.n}` }])}
      <div class="ed-stack">
        <section class="ed-hero">
          <div class="doc-top-bar" style="margin-top:0">
            <div class="doc-ids">SEJM RP · X KADENCJA · ${printUrl ? 'DRUK' : 'SPRAWA'} NR ${esc(x.n)}${x.ue ? ' · WDRAŻA UE' : ''}${x.du ? ' · ' + esc(x.du) : ''}</div>
            <div class="filter-group">
              <button type="button" class="btn sm ${isWatched(uid) ? 'dark' : ''}" data-w="${esc(uid)}" onclick="window.__toggleWatch('${esc(uid)}')">${isWatched(uid) ? 'Obserwujesz ✓' : 'Obserwuj'}</button>
            </div>
          </div>
          ${renderDocTitle(x.t)}

          ${renderVerdictCard({
            tone: sjTone,
            status: initCurName,
            statusId: 'sj-stage-v',
            sub: `Ostatni ruch: ${fmt(sn?.ld || x.prom || x.cd || x.d)}`,
            subId: 'sj-stage-s',
            facts: [
              {
                k: 'Charakter',
                v: pk.short,
                s: pk.isBill ? (pk.isConstChange ? 'art. 235 Konstytucji' : (pk.isBudget ? 'art. 223–224 Konstytucji' : (pk.isUrgent ? 'tryb pilny · art. 123' : (pk.isCode ? 'tryb kodeksowy' : (x.ue ? 'wdraża prawo UE' : ini.label))))) : (pk.needsSenConsent ? 'wymaga zgody Senatu' : 'bez Senatu i Prezydenta'),
              },
              {
                k: 'Wnioskodawca',
                v: ini.who,
                sHtml: dzuPage ? `<a href="${esc(dzuPage)}" target="_blank" rel="noopener">Tekst ${esc(x.du)} ↗</a>` : (sn?.rclU ? `<a href="${esc(sn.rclU)}" target="_blank" rel="noopener">Konsultacje RCL ↗</a>` : `<a href="javascript:void(0)" onclick="document.getElementById('sj-kontakt')?.scrollIntoView({behavior:'smooth'})">Komisje i kontakt ↓</a>`),
              },
              {
                k: 'Prowadzący',
                v: sn?.cmts?.length ? `Komisja ${sn.cmts[0]}` : 'Sejm RP · X kadencja',
                vid: 'sj-who-v',
                sHtml: `<a href="javascript:void(0)" onclick="document.getElementById('sj-docs')?.scrollIntoView({behavior:'smooth'})">Dokumenty i druki ↓</a>`,
              },
            ],
          })}
          ${renderCurrentTextBar({ id: 'sj-curtext', ...initCurTextCfg })}
          ${renderSignalsForUid(uid)}
        </section>

        ${renderPathSection({
          title: 'Ścieżka legislacyjna',
          regBarHtml: sjRegBarHtml,
          tracks: [{
            title: sjTrackTitle,
            note: linkedEu.length ? `Wdrażany akt UE: ${linkedEu.map(e => e.id).join(', ')}` : pk.note,
            provHtml: renderProvenancePill(linkedWp ? (x.wpLc || 'heuristic') : 'verified', linkedWp ? (x.wpLc === 'verified' ? 'rcl' : '') : 'single'),
            eu: false,
            steps: initSteps,
          }],
          footHtml: sjFootHtml,
          pipeId: 'sejm-pipe',
          footId: 'sj-foot',
        })}

        <section class="ed-sec">
          <div class="ed-sec-head">
            <div class="ed-sec-title"><h2>W skrócie</h2></div>
            <span class="xs muted">Sejm RP</span>
          </div>
          <div class="ed-prose" id="sj-desc">${initDesc}</div>
        </section>

        <section class="ed-sec" id="sj-kontakt">
          <div class="ed-sec-head">
            <div class="ed-sec-title"><h2>Terminy i komisje</h2></div>
          </div>
          <div class="ed-kv">
            <div class="ed-kv-row"><div class="ed-kv-k">Wpływ do Sejmu</div><div class="ed-kv-v mono-v">${fmt(x.d)}</div></div>
            ${isArt34aBill ? `<div class="ed-kv-row"><div class="ed-kv-k">Konsultacje (art. 34a)</div><div class="ed-kv-v">${sn?.consult ? fmt(sn.consult) : 'Projekt podlega 30-dniowym konsultacjom społecznym z art. 34a Reg. Sejmu (API Sejmu nie udostępnia ich daty — sprawdź w karcie procesu na sejm.gov.pl).'}</div></div>` : ''}
            ${sn?.d3 ? `<div class="ed-kv-row"><div class="ed-kv-k">Uchwalenie (III czyt.)</div><div class="ed-kv-v mono-v">${fmt(sn.d3)}</div></div>` : ''}
            ${sn?.veto ? `<div class="ed-kv-row"><div class="ed-kv-k">Weto Prezydenta RP</div><div class="ed-kv-v mono-v" style="color:var(--red)">${fmt(sn.veto)}</div></div>` : ''}
            ${sn?.tk ? `<div class="ed-kv-row"><div class="ed-kv-k">Wniosek do TK</div><div class="ed-kv-v mono-v" style="color:#8A530B">${fmt(sn.tk)}</div></div>` : ''}
            ${x.cd ? `<div class="ed-kv-row"><div class="ed-kv-k">Zakończenie prac w Sejmie</div><div class="ed-kv-v mono-v">${fmt(x.cd)}</div></div>` : ''}
            ${x.prom ? `<div class="ed-kv-row"><div class="ed-kv-k">Ogłoszenie (${esc(pubShort)})</div><div class="ed-kv-v mono-v">${fmt(x.prom)}</div></div>` : ''}
            ${x.eif ? `<div class="ed-kv-row"><div class="ed-kv-k">Wejście w życie</div><div class="ed-kv-v mono-v" style="color:${x.eif > TODAY ? '#8A530B' : 'var(--green)'}">${fmt(x.eif)}${x.eif > TODAY ? ' (vacatio legis)' : ''}</div></div>` : ''}
            ${pk.isBill ? `<div class="ed-kv-row"><div class="ed-kv-k">Typowy czas prac (mediana)</div><div class="ed-kv-v">${x.ue ? plPlural(D.stats.sejmUeDur?.median || 44, 'dzień', 'dni', 'dni') + ' (ustawy UE)' : plPlural(D.stats.sejmPlDur?.median || 56, 'dzień', 'dni', 'dni') + ' (ustawy krajowe)'}</div></div>` : ''}
          </div>
          <div style="margin-top:14px" id="sj-cmts"><p class="small muted" style="margin:0">${sn?.cmts?.length ? `Sprawdzanie składu komisji (${esc(sn.cmts.join(', '))})…` : (sn ? 'Projekt rozpatrywany na posiedzeniu plenarnym Sejmu.' : 'Sprawdzanie danych komisji w API Sejmu…')}</p></div>
          <div style="margin-top:14px" id="sj-side-vote">${initVoteHtml}</div>
          ${(linkedEu.length || linkedWp) ? `<div style="margin-top:14px">
            <div class="xs muted" style="font-weight:700;margin-bottom:8px">Powiązane sprawy (UE ↔ Rząd)</div>
            <div class="doc-list">
              ${linkedEu.map(e => {
                const pi = e.plLc?.['sj:' + x.n];
                const prov = renderProvenancePill(pi?.c || x.euLc || 'heuristic', pi?.r || (x.eli && /^DU\//i.test(x.eli) ? 'eli' : ''));
                return `<a class="doc-item" href="#/eu/${encodeURIComponent(e.id)}">
                <div><div class="doc-item-t doc-item-head"><b style="color:var(--brand)">UE · ${esc(e.id)}</b>${e.act ? ' · ' + esc(e.act) : ''} ${prov}</div><div class="doc-item-m">${esc(trunc(e.t, 95))}</div></div>
                <span class="muted">→</span>
              </a>`;
              }).join('')}
              ${linkedWp ? `<a class="doc-item" href="#/wp/${encodeURIComponent(linkedWp.n)}">
                <div><div class="doc-item-t doc-item-head"><b>Wykaz prac RM · ${esc(linkedWp.n)}</b> ${renderProvenancePill(x.wpLc || 'heuristic', x.wpLc === 'verified' ? 'rcl' : '')}</div><div class="doc-item-m">${esc(linkedWp.org)}</div></div>
                <span class="muted">→</span>
              </a>` : ''}
            </div>
          </div>` : ''}
        </section>

        <section class="ed-sec">
          <div class="ed-sec-head">
            <div class="ed-sec-title"><h2>Dokumenty</h2></div>
            <span class="xs muted">PDF · DOCX · ${esc(pubShort)}</span>
          </div>
          <div id="sj-docs">${initDocsHtml}</div>
          <details class="ed-tech-details">
            <summary>Oznaczenia w rejestrach</summary>
            <div class="ed-tech-grid">
              <div><span>${printUrl ? 'Druk sejmowy:' : 'Sprawa:'}</span>nr ${esc(x.n)} (X kad.)</div>
              <div class="${sn?.rcl ? '' : 'hide'}" id="sj-rcl-row"><span>Numer RCL:</span><b id="sj-rcl-v" style="font-weight:500">${esc(sn?.rcl || '')}</b></div>
              ${linkedWp ? `<div><span>Wykaz RM:</span>${esc(linkedWp.n)}</div>` : ''}
              ${x.du ? `<div><span>${esc(pubName)}:</span>${esc(x.du)}</div>` : ''}
              ${x.eli ? `<div><span>ELI:</span>${esc(x.eli)}</div>` : ''}
            </div>
          </details>
        </section>
        ${renderCardProvenanceFoot({
          code: (printUrl ? 'Druk ' : 'Sprawa ') + x.n,
          routeHash: '#/sejm/' + encodeURIComponent(x.n),
          registry: 'API Sejmu RP (X kad.)',
          rawStatus: [x.eli ? 'ELI=' + x.eli : '', sn?.ls || (x.p ? 'passed=true' : 'w toku'), sn?.dec || ''].filter(Boolean).join(' · '),
        })}
      </div>
    </div></div>`;
  }

  /* ---------- VIEW 5: WPLiP GOVERNMENT DRAFT DETAIL (#/wp/:num) — CONSTITUTIONALLY ACCURATE 7 / 4 / 3-STEP TRACKS ---------- */
  function vWplip(numEnc) {
    const num = decodeURIComponent(numEnc || '');
    const x = wpByNum.get(num);
    if (!x) return `<div class="wrap-narrow"><div class="page-head"><a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a><h1>Nie znaleziono projektu ${esc(num)}</h1></div></div>`;
    const uid = 'wp:' + x.n;
    const wk = wplipKind(x);
    const isDone = x.st === 'Zrealizowany';
    const isWithdrawn = x.st === 'Wycofany';
    const linkedEu = (x.eu || []).map(id => euById.get(id)).filter(Boolean);
    const linkedSjRaw = x.sj ? sjByNum.get(x.sj) : null;
    const linkedSj = (linkedSjRaw && polishActKind(linkedSjRaw).isBill) ? linkedSjRaw : null;
    const sn = linkedSj?.sn || null;
    const wpSjHasDu = !!(linkedSj?.eli && /^DU\//i.test(linkedSj.eli));
    const wpVetoFallen = !!(sn?.veto && sn?.vetoRes === 'rejected');
    const wpVetoActive = !!(sn?.veto && (sn?.vetoRes === 'pending' || sn?.vetoRes === 'committee_ready'));
    const wpTkPre = !!(sn?.tk && !wpSjHasDu && !sn?.prez);
    const wpSenDone = !!(sn?.senDone || sn?.toPrez || sn?.prez || sn?.veto || wpTkPre || wpSjHasDu);
    const pingPong = !!(sn?.senBack && !wpSenDone);
    const wpInSen = !!(sn?.inSen || (sn?.sen && !sn?.senBack && !wpSenDone) || (linkedSj && linkedSj.p && !wpSenDone && !pingPong && !wpSjHasDu));
    const sjSejmUrl = linkedSj ? `https://www.sejm.gov.pl/Sejm10.nsf/PrzebiegProc.xsp?nr=${encodeURIComponent(linkedSj.n)}` : '';
    const wpSenLink = senateStepLink(sn);
    const wpSenPrUrl = wpSenLink.url || '';
    const wpSenPrLbl = wpSenPrUrl ? wpSenLink.label : '';
    const wpPrezLink = prezTextLink(linkedSj, sn);
    const wpDzuUrl = wpSjHasDu ? dzuUrl(linkedSj.eli) : '';
    const wpRclDirectUrl = sn?.rclU || x.rclU || '';
    const wpRclIsDirect = /\/projekt\/|getIdFromLegislacja/i.test(wpRclDirectUrl);
    const wpRclIsVerified = !!(wpRclIsDirect && ((sn?.rclU && wpRclDirectUrl === sn.rclU) ? sn.rclVerified === true : x.rclVerified === true));
    const wpRclStageUrl = (!linkedSj && !isDone && !isWithdrawn && x.rclStageU) ? x.rclStageU : '';
    const wpRclStepUrl = wpRclStageUrl || wpRclDirectUrl;
    const wpRclStepLbl = wpRclStageUrl ? 'Etap w RCL' : (wpRclIsDirect ? 'Karta RCL' : '');
    const wpPassedUrl = (linkedSj && sn?.t3) ? sejmPassedActUrl(linkedSj.n, sn.t3) : '';
    const wpSenActiveUrl = (!wpSenPrUrl && wpInSen && wpPassedUrl) ? wpPassedUrl : '';

    const wpRegHasDu = !!(wk.kind === 'reg' && x.eli && /^DU\//i.test(x.eli));
    const wpRegDzuPage = wpRegHasDu ? dzuUrl(x.eli) : '';
    const wpRegDzuPdf = wpRegHasDu ? dzuPdfUrl(x.eli) : '';

    let steps = [];
    if (wk.kind === 'reg') {
      // Art. 92 & 146(4)(2) Konstytucji RP: Rozporządzenie RM (4 etapy — bez Sejmu, Senatu i Prezydenta!)
      const regRecent = isRmRegRecentDone(x);
      steps = [
        { idx: 1, n: 'Wykaz RM', s: 'done', meta: x.n, d: x.d, url: x.u || '', linkLabel: x.u ? 'Wpis KPRM' : '', ext: true },
        { idx: 2, n: 'Konsultacje i RCL', s: (wpRegHasDu || isDone) ? 'done' : (isWithdrawn ? 'na' : 'cur'), meta: isWithdrawn ? 'Wycofany' : (x.rclStage || (wpRclIsDirect ? 'uzgodnienia w RCL' : 'brak wpisu w RCL')), url: wpRclStepUrl, linkLabel: wpRclStepLbl, ext: true },
        { idx: 3, n: 'Przyjęcie przez RM', s: (wpRegHasDu || isDone) ? 'done' : (isWithdrawn ? 'na' : 'pend'), meta: (wpRegHasDu || isDone) ? 'Rozporządzenie przyjęte' : (isWithdrawn ? 'nie dotyczy' : (x.pl ? 'plan: ' + trunc(x.pl, 18) : 'w pracach RM')), d: parsePlTextDate(x.pl) || '', url: '', linkLabel: '' },
        { idx: 4, n: 'Dziennik Ustaw', s: isWithdrawn ? 'na' : (wpRegHasDu ? 'done' : (isDone ? (regRecent ? 'cur' : 'nodata') : 'pend')), meta: wpRegHasDu ? (x.du || x.eli) : (isDone ? (regRecent ? 'Czeka na ogłoszenie w Dz.U.' : 'Ogłaszane w Dz.U. · poza WPLiP') : (isWithdrawn ? 'nie dotyczy' : 'po podpisie Prezesa RM')), d: wpRegHasDu ? (x.prom || '') : '', url: wpRegHasDu ? (wpRegDzuPdf || wpRegDzuPage) : (isDone ? 'https://dziennikustaw.gov.pl/DU' : ''), linkLabel: wpRegHasDu ? (wpRegDzuPdf ? 'Dz.U. (PDF)' : 'Dz.U. (RCL)') : (isDone ? 'Sprawdź w Dz.U.' : ''), ext: true },
      ];
    } else if (wk.kind === 'other') {
      // Art. 93 Konstytucji RP / dokument programowy RM (3 etapy — dokumenty I* zwykle nie trafiają do RCL!)
      steps = [
        { idx: 1, n: 'Wykaz RM', s: 'done', meta: x.n, d: x.d, url: x.u || '', linkLabel: x.u ? 'Wpis KPRM' : '', ext: true },
        { idx: 2, n: 'Uzgodnienia RM', s: isDone ? 'done' : (isWithdrawn ? 'na' : 'cur'), meta: isWithdrawn ? 'Wycofany' : (x.rclStage || 'uzgodnienia międzyresortowe'), url: wpRclStepUrl, linkLabel: wpRclStepLbl, ext: true },
        { idx: 3, n: 'Przyjęcie przez RM', s: isDone ? 'done' : (isWithdrawn ? 'na' : 'pend'), meta: isDone ? 'Uchwała / dokument przyjęty' : (isWithdrawn ? 'nie dotyczy' : (x.pl ? 'plan: ' + trunc(x.pl, 18) : 'w pracach RM')), d: parsePlTextDate(x.pl) || '', url: '', linkLabel: '' },
      ];
    } else {
      // Art. 118–122 Konstytucji RP: Rządowy projekt ustawy (7 etapów: Wykaz RM → Konsultacje i RCL → Przyjęcie przez RM → Sejm → Senat → Prezydent → Dz.U.)
      const wdwNoBill = isWithdrawn && !linkedSj;
      const rmDone = isDone || !!linkedSj;
      const wpPrezState = wdwNoBill ? 'na' : ((sn?.veto || wpTkPre) ? 'late' : (sn?.prez || wpSjHasDu ? 'done' : (sn?.toPrez || (wpSenDone && !sn?.prez && !wpSjHasDu) ? 'cur' : 'pend')));
      const wpPrezCanLink = wpPrezState !== 'pend' && wpPrezState !== 'na';
      const safeWpPrezUrl = (wpPrezCanLink && wpPrezLink.url && wpPrezLink.url !== wpSenPrUrl && wpPrezLink.url !== wpSenActiveUrl && wpPrezLink.url !== wpDzuUrl) ? wpPrezLink.url : '';
      const wpPrezOverdue = !!(sn?.toPrez && !sn?.prez && !wpSjHasDu && !sn?.veto && !wpTkPre && diffDays(sn.toPrez, TODAY) > 30);
      const wpPrezSigned = !!(sn?.prez && !sn?.veto && !wpTkPre);
      const wpWaitSejm = !!(!linkedSj && isDone && !wdwNoBill);
      steps = [
        { idx: 1, n: 'Wykaz RM', s: 'done', meta: x.n, d: x.d, url: x.u || '', linkLabel: x.u ? 'Wpis KPRM' : '', ext: true },
        { idx: 2, n: 'Konsultacje i RCL', s: rmDone ? 'done' : (isWithdrawn ? 'na' : 'cur'), meta: sn?.rcl || (isWithdrawn ? 'Wycofany' : (x.rclStage || (wpRclIsDirect ? 'uzgodnienia w RCL' : 'brak wpisu w RCL'))), url: wpRclStepUrl, linkLabel: wpRclStepLbl, ext: true },
        { idx: 3, n: 'Przyjęcie przez RM', s: rmDone ? 'done' : (isWithdrawn ? 'na' : 'pend'), meta: rmDone ? 'Przyjęty przez RM' : (isWithdrawn ? 'nie dotyczy' : (x.pl ? 'plan: ' + trunc(x.pl, 18) : 'w pracach RM')), d: linkedSj?.d || parsePlTextDate(x.pl) || '', url: '', linkLabel: '' },
        { idx: 4, n: 'Sejm', s: wdwNoBill ? 'na' : ((pingPong || wpVetoActive) ? 'amend' : (linkedSj ? (linkedSj.p || wpInSen || wpSenDone ? 'done' : 'cur') : (wpWaitSejm ? 'cur' : 'pend'))), meta: wdwNoBill ? 'nie dotyczy' : (wpVetoActive ? 'Weto w Sejmie (3/5)' : (pingPong ? (/odrzucił/i.test(sn?.senPos || '') ? 'Uchwała Senatu o odrzuceniu' : 'Poprawki Senatu') : (linkedSj ? `Druk ${linkedSj.n}` : (wpWaitSejm ? 'Skierowany · czeka na druk' : 'oczekuje')))), d: sn?.d3 || linkedSj?.d || '', url: linkedSj ? '#/sejm/' + encodeURIComponent(linkedSj.n) : '', linkLabel: linkedSj ? `Druk ${linkedSj.n}` : '' },
        { idx: 5, n: 'Senat', s: wdwNoBill ? 'na' : (pingPong ? 'sen-back' : (wpSenDone ? 'done' : (wpInSen ? 'cur' : 'pend'))), meta: wdwNoBill ? 'nie dotyczy' : (pingPong ? (/odrzucił/i.test(sn?.senPos || '') ? 'Uchwała o odrzuceniu' : 'Wprowadził poprawki') : (sn?.senBack ? 'Poprawki rozpatrzone' : (/nie wniósł/i.test(sn?.senPos || '') ? 'Bez poprawek' : (wpInSen ? 'W Senacie' : '')))), d: sn?.sen || '', url: wdwNoBill ? '' : (wpSenPrUrl || wpSenActiveUrl), linkLabel: (!wdwNoBill) ? (wpSenPrUrl ? wpSenPrLbl : (wpSenActiveUrl ? 'Tekst w Senacie' : '')) : '', ext: true },
        { idx: 6, n: 'Prezydent', s: wpPrezState, meta: wdwNoBill ? 'nie dotyczy' : (sn?.veto ? (wpVetoFallen ? 'Weto (ustawa upadła)' : 'Weto Prezydenta') : (wpTkPre ? 'Wniosek do TK (prewencyjny)' : (sn?.prez || wpSjHasDu ? 'Podpisana' : (wpPrezOverdue ? 'W KPRP / możliwy wniosek do TK' : (sn?.toPrez || wpSenDone ? 'Czeka na podpis' : ''))))), d: sn?.veto || (wpTkPre ? sn.tk : '') || sn?.prez || sn?.toPrez || '', url: safeWpPrezUrl, linkLabel: safeWpPrezUrl ? wpPrezLink.label : '', ext: true },
        { idx: 7, n: 'Dziennik Ustaw', s: (wdwNoBill || wpVetoFallen) ? 'na' : (wpSjHasDu ? 'done' : (wpPrezSigned ? 'cur' : 'pend')), meta: wpVetoFallen ? 'Ustawa upadła (weto)' : (wdwNoBill ? 'nie dotyczy' : (wpSjHasDu ? linkedSj.du : (wpPrezSigned ? 'Czeka na ogłoszenie' : ''))), d: wpVetoFallen ? (sn?.vetoResD || '') : (wpSjHasDu ? (linkedSj.prom || '') : ''), url: (wdwNoBill || wpVetoFallen) ? '' : wpDzuUrl, linkLabel: (!wdwNoBill && !wpVetoFallen && wpDzuUrl) ? 'Dz.U. (RCL)' : '', ext: true },
      ];
    }

    const wpRegBarHtml = renderRegistryBar([
      wpRegDzuPage ? { url: wpRegDzuPage, label: `Dziennik Ustaw (${x.du || x.eli})` } : null,
      x.u ? { url: x.u, label: `Wpis KPRM (${x.n})` } : null,
      wpRclStageUrl ? { url: wpRclStageUrl, label: `RCL: ${trunc(x.rclStage, 28)}` } : null,
      wpRclDirectUrl ? { url: wpRclDirectUrl, label: `Karta RCL${sn?.rcl ? ' (' + sn.rcl + ')' : ''}` } : null,
      sjSejmUrl ? { url: sjSejmUrl, label: `Karta procesu (Sejm nr ${linkedSj.n})` } : null,
    ]);

    const wpCurTextCfg = (() => {
      if (wpRegHasDu && (wpRegDzuPdf || wpRegDzuPage)) {
        return {
          tone: 'ok',
          kLabel: 'Tekst opublikowany',
          version: `Ogłoszone rozporządzenie w Dzienniku Ustaw (${x.du || x.eli})`,
          date: x.prom || '',
          note: 'Oficjalny tekst rozporządzenia powiązany z bazą ELI Sejmu RP.',
          links: wpRegDzuPdf
            ? [
                { url: wpRegDzuPdf, label: 'Dz.U. — tekst PDF', primary: true },
                wpRegDzuPage ? { url: wpRegDzuPage, label: 'Karta Dz.U.' } : null,
              ]
            : [{ url: wpRegDzuPage, label: 'Dz.U. — tekst oficjalny', primary: true }],
        };
      }
      if (linkedSj) {
        const sjPk = polishActKind(linkedSj);
        const sjBuilt = buildPolishSteps({ x: linkedSj, sn, isGov: true, pk: sjPk, ini: INI_PL.r, linkedWp: x, sejmUrl: sjSejmUrl });
        const baseCfg = buildSejmCurrentText({
          x: linkedSj, sn, pk: sjPk, built: sjBuilt,
          sejmUrl: sjSejmUrl, printUrl: sejmPrintUrl(linkedSj.n),
          dzuPage: wpDzuUrl, dzuPdf: wpSjHasDu ? dzuPdfUrl(linkedSj.eli) : '',
        });
        if (!baseCfg.links?.length) return { links: [] };
        return {
          ...baseCfg,
          links: [...(baseCfg.links || []), { url: '#/sejm/' + encodeURIComponent(linkedSj.n), label: `Karta Sejmu (Druk ${linkedSj.n})`, ext: false }],
        };
      }
      if (wpRclStageUrl && x.rclStage) {
        return {
          kLabel: 'Aktualny etap w RCL',
          version: `Najnowszy aktywny etap w RCL: ${x.rclStage}`,
          date: x.d || '',
          note: 'Katalog w Rządowym Procesie Legislacyjnym zawierający najnowszą wersję projektu, OSR i uwagi z uzgodnień.',
          links: [
            { url: wpRclStageUrl, label: `Otwórz etap w RCL (${trunc(x.rclStage, 30)})`, primary: true },
            wpRclDirectUrl ? { url: wpRclDirectUrl, label: 'Główna karta RCL' } : null,
          ],
        };
      }
      return { links: [] };
    })();

    const trackRightNote = linkedSj
      ? `Skierowany do Sejmu jako druk nr ${linkedSj.n}`
      : (wk.kind === 'reg'
        ? (wpRegHasDu ? `Ogłoszone w Dz.U. (${x.du || x.eli})` : 'Wydaje Rada Ministrów (bez Sejmu, Senatu i Prezydenta)')
        : (wk.kind === 'other' ? 'Dokument / uchwała RM (bez Sejmu i Senatu)' : (x.rclStage ? `RCL: ${x.rclStage}` : 'Etap rządowy (KPRM / RCL)')));

    const wpSjSt = linkedSj ? sejmStatus(linkedSj) : null;
    const wpSignedNoDu = !!(linkedSj && sn?.prez && !sn?.veto && !wpTkPre && !wpSjHasDu);
    const wpStatusTxt = isWithdrawn ? 'Projekt wycofany'
      : (linkedSj
        ? (linkedSj.du ? `Ustawa · ${linkedSj.du}` : (wpSignedNoDu ? 'Podpisana przez Prezydenta · czeka na Dz.U.' : `${wpSjSt.txt} · Druk ${linkedSj.n}`))
        : (wpRegHasDu ? `Ogłoszone · ${x.du || x.eli}` : (isDone ? 'Przyjęty przez RM' : (x.rclStage ? `RCL · ${x.rclStage}` : (wpRclIsDirect ? 'Prace w RCL / resorcie' : 'Wpis w Wykazie RM')))));
    const wpTone = isWithdrawn ? 'critical' : (linkedSj?.du || wpSignedNoDu || wpRegHasDu || isDone ? 'ok' : '');

    return `<div class="view"><div class="ed-wrap">
      ${renderBreadcrumbs([{ label: 'Start', href: '#/' }, { label: 'Wyszukiwarka', href: '#/projekty' }, { label: `Wykaz RM · ${x.n}` }])}
      <div class="ed-stack">
        <section class="ed-hero">
          <div class="doc-top-bar" style="margin-top:0">
            <div class="doc-ids">RZĄD · WYKAZ PRAC RM · ${esc(x.n)} · ${esc(wk.badge.toUpperCase())}</div>
            <button type="button" class="btn sm ${isWatched(uid) ? 'dark' : ''}" data-w="${esc(uid)}" onclick="window.__toggleWatch('${esc(uid)}')">${isWatched(uid) ? 'Obserwujesz ✓' : 'Obserwuj'}</button>
          </div>
          ${renderDocTitle(x.t)}

          ${renderVerdictCard({
            tone: wpTone,
            status: wpStatusTxt,
            sub: `Wpis w wykazie: ${fmt(x.d)}`,
            facts: [
              { k: 'Forma aktu', v: `${wk.short}${x.typ === 'C' || linkedEu.length ? ' (UE)' : ''}`, s: wk.kind === 'reg' ? 'art. 92 Konstytucji · bez Sejmu' : (wk.kind === 'other' ? 'art. 93 Konstytucji · uchwała RM' : `Symbol: ${x.n}`) },
              { k: 'Planowane przyjęcie RM', v: x.pl || 'nie podano', s: x.st || 'w toku prac rządowych' },
              { k: 'Organ odpowiedzialny', v: x.org, sHtml: wpRclIsDirect ? `<a href="${esc(wpRclDirectUrl)}" target="_blank" rel="noopener">Karta RCL (${esc(sn?.rcl || x.n)}) ↗</a>` : (x.u ? `<a href="${esc(x.u)}" target="_blank" rel="noopener">Wpis ${esc(x.n)} na gov.pl ↗</a>` : 'Brak wpisu w RCL') },
            ],
          })}
          ${renderCurrentTextBar(wpCurTextCfg)}
          ${renderSignalsForUid(uid)}
        </section>

        ${renderPathSection({
          title: 'Ścieżka legislacyjna',
          regBarHtml: wpRegBarHtml,
          tracks: [{
            title: `Ścieżka projektu rządowego (${plPlural(steps.length, 'etap', 'etapy', 'etapów')} · ${wk.short})`,
            note: trackRightNote,
            provHtml: renderProvenancePill(
              linkedSj ? (x.sjLc || 'heuristic') : (wpRclIsDirect ? (wpRclIsVerified ? 'verified' : 'heuristic') : 'verified'),
              linkedSj ? (x.sjLc === 'verified' ? 'rcl' : '') : (wpRclIsDirect ? (wpRclIsVerified ? 'rcl' : '') : 'single')
            ),
            eu: false,
            steps,
          }],
          footHtml: `<span><b>Podstawa trybu:</b> ${esc(wk.note)} · <b>Status KPRM:</b> ${esc(x.st || 'w toku prac rządowych')} (${esc((x.pl || 'nie podano').replace(/\.+$/, ''))}).</span>`,
        })}

        ${(x.g || x.es) ? `<section class="ed-sec">
          <div class="ed-sec-head">
            <div class="ed-sec-title"><h2>W skrócie</h2></div>
            <span class="xs muted">KPRM</span>
          </div>
          <div class="ed-prose">
            ${x.g ? renderDescription(x.g, x.u, 'Pełny wpis w Wykazie prac RM (gov.pl)') : ''}
            ${x.es ? `<div style="margin-top:12px">${renderDescription(x.es, '', '')}</div>` : ''}
          </div>
        </section>` : ''}

        <section class="ed-sec">
          <div class="ed-sec-head">
            <div class="ed-sec-title"><h2>Dokumenty i powiązania</h2></div>
          </div>
          <div class="doc-list">
            ${wpRegHasDu && (wpRegDzuPdf || wpRegDzuPage) ? `<a class="doc-item" href="${esc(wpRegDzuPdf || wpRegDzuPage)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t doc-item-head">Opublikowany tekst rozporządzenia (${esc(x.du || x.eli)}) ${renderProvenancePill('verified', 'eli')}</div><div class="doc-item-m">dziennikustaw.gov.pl · ${x.prom ? `ogłoszono ${fmt(x.prom)}` : 'oficjalny Dziennik Ustaw RP'}</div></div>
              <span class="doc-ext-tag">${wpRegDzuPdf ? 'Dz.U. PDF' : 'Dz.U.'} ${ICO_EXT}</span>
            </a>` : ''}
            ${wpRclStageUrl ? `<a class="doc-item" href="${esc(wpRclStageUrl)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Najnowszy katalog etapu w RCL: ${esc(x.rclStage)}</div><div class="doc-item-m">legislacja.rcl.gov.pl · najnowsza wersja projektu i załączniki</div></div>
              <span class="doc-ext-tag">Etap RCL ${ICO_EXT}</span>
            </a>` : ''}
            ${x.u ? `<a class="doc-item" href="${esc(x.u)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t">Wpis ${esc(x.n)} w Wykazie prac RM</div><div class="doc-item-m">gov.pl · ${esc(x.org)}</div></div>
              <span class="doc-ext-tag">KPRM ${ICO_EXT}</span>
            </a>` : ''}
            ${wpRclIsDirect ? `<a class="doc-item" href="${esc(wpRclDirectUrl)}" target="_blank" rel="noopener">
              <div><div class="doc-item-t doc-item-head">Dokumentacja rządowa i OSR w RCL ${renderProvenancePill(wpRclIsVerified ? 'verified' : 'heuristic', wpRclIsVerified ? 'rcl' : '')}</div><div class="doc-item-m">legislacja.rcl.gov.pl</div></div>
              <span class="doc-ext-tag">RCL ${ICO_EXT}</span>
            </a>` : ''}
            ${linkedSj ? `<a class="doc-item" href="#/sejm/${encodeURIComponent(linkedSj.n)}">
              <div><div class="doc-item-t doc-item-head"><b>Sejm RP · Druk ${esc(linkedSj.n)}</b> ${renderProvenancePill(x.sjLc || 'heuristic', x.sjLc === 'verified' ? 'rcl' : '')}</div><div class="doc-item-m">${esc(linkedSj.du || (linkedSj.p ? 'Uchwalona' : 'W Sejmie'))}</div></div>
              <span class="muted">→</span>
            </a>` : ''}
            ${linkedEu.map(e => {
              const pi = e.plLc?.['wp:' + x.n];
              const prov = renderProvenancePill(pi?.c || x.euLc || 'heuristic', pi?.r || '');
              return `<a class="doc-item" href="#/eu/${encodeURIComponent(e.id)}">
              <div><div class="doc-item-t doc-item-head"><b style="color:var(--brand)">UE · ${esc(e.id)}</b> ${prov}</div><div class="doc-item-m">${esc(trunc(e.t, 95))}</div></div>
              <span class="muted">→</span>
            </a>`;
            }).join('')}
          </div>
          <details class="ed-tech-details">
            <summary>Oznaczenia w rejestrach</summary>
            <div class="ed-tech-grid">
              <div><span>Numer Wykazu RM:</span>${esc(x.n)}</div>
              <div><span>Data wpisu:</span>${fmt(x.d)}</div>
              <div><span>Organ:</span>${esc(x.org)}</div>
              ${x.pl ? `<div><span>Plan RM:</span>${esc(x.pl)}</div>` : ''}
            </div>
          </details>
        </section>
        ${renderCardProvenanceFoot({
          code: x.n,
          routeHash: '#/wp/' + encodeURIComponent(x.n),
          registry: 'KPRM (WPLiP CSV)',
          rawStatus: [x.st || 'w toku prac RM', x.pl ? 'plan: ' + x.pl : '', linkedSj ? 'Sejm=' + linkedSj.n : ''].filter(Boolean).join(' · '),
        })}
      </div>
    </div></div>`;
  }

  function vHys(rawId) {
    const idStr = decodeURIComponent(rawId || '');
    const o = (D.openConsultations || []).find(x => String(x.id) === idStr);
    if (!o) return `<div class="wrap-narrow"><div class="page-head"><a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a><h1>Nie znaleziono konsultacji HYS #${esc(idStr)}</h1></div></div>`;
    const uid = 'hys:' + o.id;
    const at = o.actType || '';
    const actLbl = ACT_TYPE_L[at] || at || 'Inicjatywa KE';
    const left = o.end ? diffDays(TODAY, o.end) : null;
    const isOpen = !!(o.end && o.end >= TODAY);
    const leftTxt = !isOpen ? 'Zakończone' : (left === 0 ? 'ostatni dzień' : (left === 1 ? 'został 1 dzień' : `zostało ${left} dni`));
    const linkedEu = (D.eu || []).find(e => e.hys && String(e.hys.id) === String(o.id));
    const linkedSec = !linkedEu ? (D.secondaryActs || []).find(s => s.hysId && String(s.hysId) === String(o.id)) : null;

    const isProp = /^PROP_/.test(at);
    const isDel = /DEL/.test(at);
    const isImpl = /IMPL/.test(at);
    let trackTitle = 'Ścieżka inicjatywy KE (2 etapy · konsultacje i dokument KE)';
    let basisNote = 'Konsultacje publiczne Komisji Europejskiej w portalu Have Your Say (Better Regulation).';
    let steps = [];
    const step1 = {
      idx: 1,
      n: (isDel || isImpl) ? 'Konsultacje projektu' : 'Konsultacje KE',
      s: isOpen ? 'cur' : 'done',
      meta: isOpen ? (left === 0 ? 'Ostatni dzień' : `Otwarte do ${fmt(o.end)}`) : `Zakończone ${fmt(o.end)}`,
      d: o.end || '',
      url: o.u || '',
      linkLabel: 'Have Your Say',
      ext: true,
    };
    if (isProp) {
      trackTitle = 'Ścieżka procedury UE (6 etapów · projektowany wniosek ustawodawczy)';
      basisNote = 'Art. 294 TFUE (zwykła procedura ustawodawcza) — konsultacje Have Your Say poprzedzają publikację formalnego wniosku KE.';
      steps = [
        step1,
        { idx: 2, n: 'Wniosek KE', s: linkedEu ? 'done' : 'pend', meta: linkedEu ? linkedEu.id : 'przed wnioskiem', d: linkedEu?.d || '', url: linkedEu ? '#/eu/' + encodeURIComponent(linkedEu.id) : '', linkLabel: linkedEu ? 'Karta UE' : '' },
        { idx: 3, n: 'Rada UE', s: 'pend', meta: 'oczekuje' },
        { idx: 4, n: 'Parlament UE', s: 'pend', meta: 'oczekuje' },
        { idx: 5, n: 'Trilogi i przyjęcie', s: 'pend', meta: 'oczekuje' },
        { idx: 6, n: 'Dz.Urz. UE', s: 'pend', meta: 'oczekuje' },
      ];
    } else if (isDel) {
      trackTitle = 'Ścieżka aktu delegowanego (4 etapy · art. 290 TFUE)';
      basisNote = 'Art. 290 TFUE — po 4-tygodniowych konsultacjach projektu w Have Your Say Komisja przyjmuje akt i przekazuje go do kontroli PE i Rady.';
      steps = [
        step1,
        { idx: 2, n: 'Przyjęcie przez KE', s: 'pend', meta: 'po konsultacjach' },
        { idx: 3, n: 'Kontrola PE i Rady', s: 'pend', meta: 'art. 290 TFUE (2+2 mies.)' },
        { idx: 4, n: 'Dz.Urz. UE', s: 'pend', meta: 'oczekuje' },
      ];
    } else if (isImpl) {
      trackTitle = 'Ścieżka aktu wykonawczego (4 etapy · art. 291 TFUE)';
      basisNote = 'Art. 291 TFUE i rozporządzenie (UE) nr 182/2011 — po 4-tygodniowych konsultacjach projekt głosowany jest w komitecie komitologicznym.';
      steps = [
        step1,
        { idx: 2, n: 'Komitet komitologiczny', s: 'pend', meta: 'rozp. 182/2011' },
        { idx: 3, n: 'Przyjęcie przez KE', s: 'pend', meta: 'po opinii komitetu' },
        { idx: 4, n: 'Dz.Urz. UE', s: 'pend', meta: 'oczekuje' },
      ];
    } else {
      steps = [
        step1,
        { idx: 2, n: 'Publikacja dokumentu KE', s: 'pend', meta: 'po zamknięciu konsultacji' },
      ];
    }

    const regBarHtml = renderRegistryBar([
      o.u ? { url: o.u, label: `Have Your Say (#${o.id})` } : null,
      linkedEu ? { url: '#/eu/' + encodeURIComponent(linkedEu.id), label: `Procedura UE (${linkedEu.id})`, ext: false } : null,
      linkedSec ? { url: '#/akt/' + encodeURIComponent(linkedSec.id || linkedSec.c), label: `Karta aktu (${linkedSec.c || linkedSec.id})`, ext: false } : null,
    ]);

    const curTextCfg = {
      tone: isOpen && left !== null && left <= 14 ? 'warn' : '',
      version: isOpen ? `Otwarte konsultacje publiczne KE — termin zgłoszeń do ${fmt(o.end)}` : `Zakończone konsultacje KE (${fmt(o.end)})`,
      date: o.end || '',
      note: isOpen
        ? 'Projekt aktu lub zaproszenie do zgłaszania uwag jest udostępnione bezpośrednio w portalu Have Your Say Komisji Europejskiej.'
        : 'Okno zgłaszania uwag w portalu Have Your Say zostało zamknięte — dostępne są opublikowane opinie i podsumowanie KE.',
      links: [
        o.u ? { url: o.u, label: isOpen ? 'Zgłoś uwagi w Have Your Say' : 'Otwórz w Have Your Say', primary: true } : null,
        linkedEu ? { url: '#/eu/' + encodeURIComponent(linkedEu.id), label: `Pełna ścieżka UE (${linkedEu.id})`, ext: false } : null,
        linkedSec ? { url: '#/akt/' + encodeURIComponent(linkedSec.id || linkedSec.c), label: `Pełna ścieżka aktu`, ext: false } : null,
      ],
    };

    const statusTxt = isOpen ? `Konsultacje otwarte · ${leftTxt}` : `Konsultacje zakończone (${fmt(o.end)})`;
    const tone = !isOpen ? 'ok' : (left !== null && left <= 14 ? 'critical' : '');
    const altTitle = o.te && o.te.trim() !== (o.t || '').trim() ? o.te : '';

    return `<div class="view"><div class="ed-wrap">
      ${renderBreadcrumbs([{ label: 'Start', href: '#/' }, { label: 'Wyszukiwarka', href: '#/projekty' }, { label: `HYS #${o.id}` }])}
      <div class="ed-stack">
        <section class="ed-hero">
          <div class="doc-top-bar" style="margin-top:0">
            <div class="doc-ids">KOMISJA EUROPEJSKA · HAVE YOUR SAY · HYS #${esc(o.id)}</div>
            <button type="button" class="btn sm ${isWatched(uid) ? 'dark' : ''}" data-w="${esc(uid)}" onclick="window.__toggleWatch('${esc(uid)}')">${isWatched(uid) ? 'Obserwujesz ✓' : 'Obserwuj'}</button>
          </div>
          ${renderDocTitle(o.t || o.te || `Inicjatywa KE #${o.id}`, altTitle ? 'Tytuł angielski' : '', altTitle)}

          ${renderVerdictCard({
            tone,
            status: statusTxt,
            sub: o.end ? `Koniec konsultacji: ${fmt(o.end)}` : '',
            facts: [
              { k: 'Planowana forma aktu', v: actLbl, s: isProp ? 'art. 294 TFUE' : (isDel ? 'art. 290 TFUE' : (isImpl ? 'art. 291 TFUE' : 'dokument KE')) },
              { k: 'Dyrekcja wiodąca', v: o.dg ? dgName(o.dg) : 'Komisja Europejska', s: o.dg ? `DG ${o.dg}` : 'Have Your Say' },
              { k: 'Zgłoszone opinie', v: typeof o.fb === 'number' ? o.fb.toLocaleString('pl-PL') : 'brak danych', s: (o.plOrgs && o.plOrgs.length) ? `w tym z Polski: ${o.plOrgs.length}` : 'otwarte dla firm i organizacji z UE' },
            ],
          })}
          ${renderCurrentTextBar(curTextCfg)}
          ${renderSignalsForUid(uid)}
        </section>

        ${renderPathSection({
          title: 'Ścieżka legislacyjna',
          regBarHtml,
          tracks: [{
            title: trackTitle,
            note: isOpen ? `Aktywne okno konsultacji do ${fmt(o.end)}` : `Zakończone ${fmt(o.end)}`,
            provHtml: renderProvenancePill('verified', 'single'),
            eu: true,
            steps,
          }],
          footHtml: `<span><b>Podstawa trybu:</b> ${esc(basisNote)}</span>`,
        })}

        <section class="ed-sec">
          <div class="ed-sec-head">
            <div class="ed-sec-title"><h2>Szczegóły konsultacji</h2></div>
            <a class="xs quiet-link" href="#/konsultacje">Wszystkie konsultacje KE →</a>
          </div>
          <div class="ed-kv">
            <div class="ed-kv-row"><div class="ed-kv-k">Identyfikator Have Your Say</div><div class="ed-kv-v mono">HYS #${esc(o.id)}</div></div>
            <div class="ed-kv-row"><div class="ed-kv-k">Termin zgłaszania uwag</div><div class="ed-kv-v">${o.end ? `${fmt(o.end)} (${esc(leftTxt)})` : 'nie podano'}</div></div>
            ${(o.topics && o.topics.length) ? `<div class="ed-kv-row"><div class="ed-kv-k">Obszary tematyczne KE</div><div class="ed-kv-v">${esc(o.topics.join(' · '))}</div></div>` : ''}
            ${(o.plOrgs && o.plOrgs.length) ? `<div class="ed-kv-row"><div class="ed-kv-k">Polskie podmioty w konsultacjach</div><div class="ed-kv-v">${esc(o.plOrgs.slice(0, 10).join(', '))}${o.plOrgs.length > 10 ? ` (+${o.plOrgs.length - 10})` : ''}</div></div>` : ''}
          </div>
        </section>

        ${renderCardProvenanceFoot({
          code: 'HYS #' + o.id,
          routeHash: '#/hys/' + encodeURIComponent(o.id),
          registry: 'Komisja Europejska (Have Your Say API)',
          rawStatus: [actLbl, isOpen ? 'OPEN' : 'CLOSED', o.end ? 'end=' + o.end : '', o.dg ? 'DG=' + o.dg : ''].filter(Boolean).join(' · '),
        })}
      </div>
    </div></div>`;
  }

  function vMinisterial(rawId) {
    const idStr = decodeURIComponent(rawId || '');
    const m = (D.ministerial || []).find(x => String(x.id) === idStr);
    if (!m) return `<div class="wrap-narrow"><div class="page-head"><a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a><h1>Nie znaleziono aktu resortowego ${esc(idStr)}</h1></div></div>`;
    const uid = 'min:' + m.id;
    const isOrd = m.kind === 'ordinance';
    const isSched = m.kind === 'schedule';
    const title = cleanWorkTitle(m.t || '');
    const sm = SECTOR_META[m.sector] || null;
    const eifFuture = !!(m.eif && m.eif > TODAY);

    let steps = [];
    let trackTitle = 'Ścieżka aktu wykonawczego ministra (4 etapy · art. 92 Konstytucji RP)';
    let basisNote = 'Art. 92 Konstytucji RP — rozporządzenie wydaje właściwy minister na podstawie szczegółowego upoważnienia w ustawie, bez udziału Sejmu, Senatu i Prezydenta.';
    if (isSched) {
      trackTitle = `Oficjalny wykaz prac legislacyjnych (${m.org})`;
      basisNote = 'Wykaz prac legislacyjnych ministra prowadzony na podstawie art. 4 ustawy o działalności lobbingowej w procesie stanowienia prawa.';
      steps = [
        { idx: 1, n: 'Wykaz resortowy', s: 'cur', meta: m.org || 'Ministerstwo', url: m.u || '', linkLabel: 'Otwórz wykaz', ext: true },
        { idx: 2, n: 'Projekty w RCL / Dz.U.', s: 'pend', meta: 'wg harmonogramu resortu' },
      ];
    } else if (isOrd) {
      steps = [
        { idx: 1, n: 'Prace w resorcie', s: 'done', meta: m.org || 'Minister' },
        { idx: 2, n: 'Konsultacje i RCL', s: 'done', meta: 'uzgodnienia resortowe' },
        { idx: 3, n: 'Podpis ministra', s: 'done', meta: m.org || 'Minister' },
        { idx: 4, n: 'Dziennik Ustaw', s: 'done', meta: m.code || 'Ogłoszone', d: m.d || '', url: m.u || '', linkLabel: 'Dz.U.', ext: true },
      ];
    } else {
      steps = [
        { idx: 1, n: 'Prace w resorcie', s: 'cur', meta: m.st || `W pracach (${m.org})`, d: m.d || '', url: m.u || '', linkLabel: 'Strona resortu', ext: true },
        { idx: 2, n: 'Konsultacje i RCL', s: 'pend', meta: 'uzgodnienia i konsultacje' },
        { idx: 3, n: 'Podpis ministra', s: 'pend', meta: m.org || 'Minister' },
        { idx: 4, n: 'Dziennik Ustaw', s: 'pend', meta: 'przed ogłoszeniem' },
      ];
    }

    const regBarHtml = renderRegistryBar([
      m.u ? { url: m.u, label: isOrd ? `Dziennik Ustaw (${m.code || m.eli || 'Dz.U.'})` : `Strona resortu (${m.org})` } : null,
      sm ? { url: '#/radar/' + sm.slug, label: `Radar: ${sm.short}`, ext: false } : null,
    ]);

    const curTextCfg = {
      tone: isOrd ? 'ok' : '',
      version: isOrd
        ? `Ogłoszone rozporządzenie w Dzienniku Ustaw (${m.code || m.eli})`
        : (isSched ? `Wykaz aktów prawnych i projektów (${m.org})` : `Dokument / projekt w pracach resortu (${m.org})`),
      date: m.d || '',
      note: isOrd
        ? (m.eif ? (eifFuture ? `Wejście w życie: ${fmt(m.eif)} (vacatio legis).` : `Obowiązuje od ${fmt(m.eif)}.`) : 'Opublikowany tekst rozporządzenia dostępny bezpośrednio w Dzienniku Ustaw.')
        : 'Aktualna wersja dokumentu i komunikaty resortu dostępne są bezpośrednio na oficjalnej stronie gov.pl.',
      links: [
        m.u ? { url: m.u, label: isOrd ? 'Otwórz w Dzienniku Ustaw' : `Otwórz na gov.pl (${m.org})`, primary: true } : null,
        sm ? { url: '#/radar/' + sm.slug, label: `Radar: ${sm.short}`, ext: false } : null,
      ],
    };

    const statusTxt = isOrd
      ? (eifFuture ? `Ogłoszone · wejście ${fmt(m.eif)}` : (m.st || 'Obowiązuje (Dz.U.)'))
      : (m.st || `Prace w resorcie (${m.org})`);

    return `<div class="view"><div class="ed-wrap">
      ${renderBreadcrumbs([{ label: 'Start', href: '#/' }, { label: 'Wyszukiwarka', href: '#/projekty' }, { label: m.code || m.org }])}
      <div class="ed-stack">
        <section class="ed-hero">
          <div class="doc-top-bar" style="margin-top:0">
            <div class="doc-ids">POLSKA · ${esc(m.org || 'RESORT')} · ${esc(m.code || 'AKT RESORTOWY')}</div>
            <button type="button" class="btn sm ${isWatched(uid) ? 'dark' : ''}" data-w="${esc(uid)}" onclick="window.__toggleWatch('${esc(uid)}')">${isWatched(uid) ? 'Obserwujesz ✓' : 'Obserwuj'}</button>
          </div>
          ${renderDocTitle(title)}

          ${renderVerdictCard({
            tone: isOrd ? 'ok' : '',
            status: statusTxt,
            sub: m.d ? `Data ogłoszenia / wpisu: ${fmt(m.d)}` : '',
            facts: [
              { k: 'Forma aktu', v: isOrd ? 'Rozporządzenie ministra' : (isSched ? 'Wykaz prac resortu' : 'Projekt / dokument resortowy'), s: 'art. 92 Konstytucji · bez Sejmu' },
              { k: 'Organ wydający', v: m.org || 'Ministerstwo', s: m.code || 'gov.pl / Dz.U.' },
              { k: 'Wejście w życie', v: m.eif ? fmt(m.eif) : (isOrd ? 'sprawdź w Dz.U.' : 'przed podpisaniem'), s: sm ? `Sektor: ${sm.short}` : 'prawo krajowe' },
            ],
          })}
          ${renderCurrentTextBar(curTextCfg)}
          ${renderSignalsForUid(uid)}
        </section>

        ${renderPathSection({
          title: 'Ścieżka legislacyjna',
          regBarHtml,
          tracks: [{
            title: trackTitle,
            note: isOrd ? (m.code || 'Opublikowane w Dz.U.') : `Etap prac w ${m.org}`,
            provHtml: renderProvenancePill('verified', isOrd ? 'eli' : 'single'),
            eu: false,
            steps,
          }],
          footHtml: `<span><b>Podstawa trybu:</b> ${esc(basisNote)}</span>`,
        })}

        ${renderCardProvenanceFoot({
          code: m.code || m.id,
          routeHash: '#/min/' + encodeURIComponent(m.id),
          registry: isOrd ? 'ELI / Dziennik Ustaw' : `gov.pl (${m.org})`,
          rawStatus: [m.kind, m.st || '', m.eli || ''].filter(Boolean).join(' · '),
        })}
      </div>
    </div></div>`;
  }

  function vGuidance(rawId) {
    const idStr = decodeURIComponent(rawId || '');
    const g = (D.guidance || []).find(x => String(x.id) === idStr);
    if (!g) return `<div class="wrap-narrow"><div class="page-head"><a class="back-link" href="#/projekty">← Wróć do wyszukiwarki</a><h1>Nie znaleziono wytycznych ${esc(idStr)}</h1></div></div>`;
    const uid = 'guid:' + g.id;
    const sm = SECTOR_META[g.sector] || null;
    const steps = [
      { idx: 1, n: `Publikacja (${g.org || 'UE'})`, s: 'done', meta: 'Wytyczne oficjalne', d: g.d || '', url: g.u || '', linkLabel: 'Dokument', ext: true },
      { idx: 2, n: 'Stosowanie i rewizje', s: 'cur', meta: 'standard techniczny / interpretacyjny' },
    ];
    const regBarHtml = renderRegistryBar([
      g.u ? { url: g.u, label: `Publikacja ${g.org || 'UE'}` } : null,
      sm ? { url: '#/radar/' + sm.slug, label: `Radar: ${sm.short}`, ext: false } : null,
    ]);
    const curTextCfg = {
      tone: 'ok',
      version: `Oficjalne wytyczne techniczne (${g.org || 'UE'})`,
      date: g.d || '',
      note: 'Dokument interpretacyjny / techniczny (soft law) publikowany przez agencję UE lub Komisję Europejską — wyznacza praktykę wdrożenia i kontroli nadzorczych.',
      links: [
        g.u ? { url: g.u, label: `Otwórz dokument (${g.org || 'UE'})`, primary: true } : null,
        sm ? { url: '#/radar/' + sm.slug, label: `Radar: ${sm.short}`, ext: false } : null,
      ],
    };

    return `<div class="view"><div class="ed-wrap">
      ${renderBreadcrumbs([{ label: 'Start', href: '#/' }, { label: 'Wyszukiwarka', href: '#/projekty' }, { label: `Wytyczne · ${g.org || 'UE'}` }])}
      <div class="ed-stack">
        <section class="ed-hero">
          <div class="doc-top-bar" style="margin-top:0">
            <div class="doc-ids">UNIA EUROPEJSKA · WYTYCZNE OFICJALNE · ${esc(g.org || 'UE')}${g.tag ? ` · ${esc(g.tag.toUpperCase())}` : ''}</div>
            <button type="button" class="btn sm ${isWatched(uid) ? 'dark' : ''}" data-w="${esc(uid)}" onclick="window.__toggleWatch('${esc(uid)}')">${isWatched(uid) ? 'Obserwujesz ✓' : 'Obserwuj'}</button>
          </div>
          ${renderDocTitle(g.t || '')}

          ${renderVerdictCard({
            tone: 'ok',
            status: g.st || 'Wytyczne oficjalne',
            sub: g.d ? `Data publikacji: ${fmt(g.d)}` : 'Dokument aktywny',
            facts: [
              { k: 'Instytucja / agencja', v: g.org || 'Agencja UE', s: 'oficjalna publikacja UE' },
              { k: 'Pakiet regulacyjny', v: g.tag || (sm ? sm.short : 'Prawo UE'), s: sm ? `Sektor: ${sm.short}` : 'stosowanie praktyczne' },
              { k: 'Charakter prawny', v: 'Soft law (niewiążące)', s: 'art. 288 TFUE · wytyczne nadzorcze' },
            ],
          })}
          ${renderCurrentTextBar(curTextCfg)}
          ${renderSignalsForUid(uid)}
        </section>

        ${renderPathSection({
          title: 'Status dokumentu',
          regBarHtml,
          tracks: [{
            title: `Cykl wytycznych technicznych (${g.org || 'UE'} · soft law)`,
            note: 'Bez ścieżki ustawodawczej (art. 288 TFUE)',
            provHtml: renderProvenancePill('verified', 'single'),
            eu: true,
            steps,
          }],
          footHtml: `<span><b>Podstawa:</b> Wytyczne i dokumenty techniczne agencji UE (${esc(g.org || 'UE')}) nie podlegają procedurze ustawodawczej ani komitologii — stanowią oficjalny standard interpretacyjny stosowany przez organy nadzoru.</span>`,
        })}

        ${renderCardProvenanceFoot({
          code: g.id,
          routeHash: '#/wytyczne/' + encodeURIComponent(g.id),
          registry: g.org || 'Agencja UE',
          rawStatus: [g.org || '', g.tag || '', g.st || 'Wytyczne oficjalne'].filter(Boolean).join(' · '),
        })}
      </div>
    </div></div>`;
  }

  /* ---------- SECONDARY VIEWS: OVERDUE/TSUE, CONSULTATIONS + DELEGATED/IMPLEMENTING, CALENDAR, SOURCES ---------- */
  function vOverdue(q) {
    const init = new URLSearchParams(q || '').get('tab') || 'od';
    const cntNT = a => a.filter(u => !TECH_DIR.test(u.t)).length;
    const partialCount = D.overdue.filter(u => {
      if (TECH_DIR.test(u.t)) return false;
      const eu = u.proc ? euById.get(u.proc) : null;
      return !!(eu && directiveDelayInfo(eu).partialOverdue);
    }).length;
    const fullCount = cntNT(D.overdue) - partialCount;
    setTimeout(() => {
      const setTab = t => {
        ['od', 'up', 'tsue'].forEach(k => $('#ov-' + k)?.classList.toggle('hide', k !== t));
        $$('#ov-tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
        const isTsue = t === 'tsue';
        const tw = $('#ov-tw');
        const chk = $('#ov-tech');
        if (chk) chk.disabled = isTsue;
        if (tw) {
          tw.classList.toggle('is-disabled', isTsue);
          tw.title = isTsue ? 'Filtr dyrektyw technicznych dotyczy zakładek Po terminie i Nadchodzące' : '';
        }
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

    const row = (u, late) => {
      const eu = u.proc ? euById.get(u.proc) : null;
      const dli = eu ? directiveDelayInfo(eu) : null;
      const isPartial = late && !!dli?.partialOverdue;
      const subTxt = isPartial
        ? `częściowy termin · kolejny: ${fmt(dli.dlNextFuture)}`
        : (late ? `brak zgłoszeń NIM · ${plPlural(diffDays(u.dl, TODAY), 'dzień', 'dni', 'dni')}` : `za ${plPlural(diffDays(TODAY, u.dl), 'dzień', 'dni', 'dni')}`);
      const subClr = isPartial ? '#8A530B' : (late ? 'var(--red)' : 'var(--muted)');
      return `<tr class="${TECH_DIR.test(u.t) ? 'tech-r hide' : ''}">
      <td class="mono small" style="white-space:nowrap"><b>${fmt(u.dl)}</b><div class="xs" style="color:${subClr}">${subTxt}</div></td>
      <td class="small">${u.proc ? `<a href="#/eu/${encodeURIComponent(u.proc)}"><b>${esc(trunc(u.t, 165))}</b></a>` : `<a class="ext-link" href="https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:${u.c}" target="_blank" rel="noopener">${esc(trunc(u.t, 165))} ${ICO_EXT}</a>`}<div class="mono xs muted">${esc(u.c)}${u.proc ? ' · ' + esc(u.proc) : ''}</div></td>
      <td class="small">${u.cj?.length ? `<a class="ext-link mono xs" style="color:var(--red);font-weight:600" href="${esc(u.cj[0].url)}" target="_blank" rel="noopener">TSUE ${esc(u.cj[0].caseNo)} ${ICO_EXT}</a><br>` : ''}${u.wp?.length ? u.wp.map(w => `<a href="#/wp/${encodeURIComponent(w.num)}" class="mono xs"><b>${esc(w.num)}</b></a> <span class="xs muted">${esc(w.planned || '')}</span>`).join('<br>') : '<span class="xs muted">brak w Wykazie RM</span>'}</td>
    </tr>`;
    };

    return `<div class="view"><div class="wrap">
      ${renderBreadcrumbs([{ label: 'Start', href: '#/' }, { label: 'Terminy', href: '#/kalendarz' }, { label: 'Opóźnienia i TSUE' }])}
      <div class="page-head" style="padding-top:16px">
        ${renderTimeSubnav('opoznienia')}
        <h1>Opóźnienia i TSUE</h1>
        <p class="subtitle small">Terminy dyrektyw (CELLAR) zestawione ze zgłoszeniami Polski (NIM) oraz Wykazem prac RM.</p>
      </div>
      <div class="row-between mb-2">
        <div class="dtabs" id="ov-tabs" style="margin:0;border:0">
          <button type="button" class="dtab on" data-t="od">Po terminie (<span id="cnt-od">${cntNT(D.overdue)}</span>)</button>
          <button type="button" class="dtab" data-t="up">Nadchodzące (<span id="cnt-up">${cntNT(D.upcoming)}</span>)</button>
          <button type="button" class="dtab" data-t="tsue">TSUE (${D.infringements.length})</button>
        </div>
        <label id="ov-tw" class="noise-toggle"><input type="checkbox" id="ov-tech" checked> <span>ukryj dyrektywy techniczne Komisji</span></label>
      </div>
      ${partialCount > 0 ? `<p class="xs muted" style="margin:-4px 0 12px">Wskaźnik na stronie startowej (${fullCount}) obejmuje dyrektywy całkowicie po terminie wdrożenia; poniższa tabela pokazuje dodatkowo ${plPlural(partialCount, 'dyrektywę', 'dyrektywy', 'dyrektyw')} z przekroczonym terminem częściowym i otwartym terminem głównym.</p>` : ''}
      <div id="ov-od" class="list-panel tablewrap"><table class="ed"><thead><tr><th>Termin</th><th>Dyrektywa</th><th>Wykaz RM / TSUE</th></tr></thead><tbody>${D.overdue.map(u => row(u, true)).join('')}</tbody></table></div>
      <div id="ov-up" class="list-panel tablewrap hide"><table class="ed"><thead><tr><th>Termin</th><th>Dyrektywa</th><th>Wykaz RM</th></tr></thead><tbody>${D.upcoming.map(u => row(u, false)).join('')}</tbody></table></div>
      <div id="ov-tsue" class="list-panel tablewrap hide"><table class="ed"><thead><tr><th>Sprawa i data</th><th>Akt UE</th><th>Opis (CELLAR)</th></tr></thead><tbody>
        ${D.infringements.map(i => `<tr><td class="mono small" style="white-space:nowrap"><a class="ext-link" href="${esc(i.url)}" target="_blank" rel="noopener"><b>${esc(i.caseNo)}</b> ${ICO_EXT}</a><div class="xs muted">${fmt(i.date)}</div></td><td class="small">${i.actTitles.map(a => a.proc ? `<a href="#/eu/${encodeURIComponent(a.proc)}"><b>${esc(a.celex)}</b> · ${esc(trunc(a.title, 110))}</a>` : `<a class="ext-link" href="https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:${a.celex}" target="_blank" rel="noopener"><b>${esc(a.celex)}</b> · ${esc(trunc(a.title, 110))} ${ICO_EXT}</a>`).join('<br>')}</td><td class="small muted">${esc(trunc(i.title, 130))}</td></tr>`).join('')}
      </tbody></table></div>
    </div></div>`;
  }

  function compileSubQueryMatcher(rawQ) {
    const nq = norm(rawQ || '');
    if (!nq) return () => true;
    const tokens = nq.split(/\s+/).filter(Boolean);
    const concepts = matchConceptsForQuery(nq, tokens);
    const conceptIds = new Set(concepts.map(c => c.id));
    const conceptUids = new Set();
    const conceptTermsNorm = [];
    for (const c of concepts) {
      for (const u of getConceptTopicUidSet(c.id)) conceptUids.add(u);
      for (const term of c.terms || []) {
        const nt = norm(term);
        if (nt && nt.length >= 3) conceptTermsNorm.push(nt);
      }
      for (const bx of c.baseCelex || []) conceptTermsNorm.push(norm(bx));
    }
    const specs = tokens.map(makeTokenSpec);
    return (hayNorm, uid = '') => {
      if (uid && conceptUids.has(uid)) return true;
      if (uid) {
        const idx = uidToIdx.get(uid);
        if (idx != null) {
          const it = ALL[idx];
          if (conceptIds.size && it.conceptIds) {
            for (const cid of conceptIds) if (it.conceptIds.has(cid)) return true;
          }
          let allOk = true;
          for (let i = 0; i < specs.length; i++) {
            if (!matchSpecIn(specs[i], it.padAll, it.rawAll, it.nCodeCompact)) { allOk = false; break; }
          }
          if (allOk) return true;
        }
      }
      if (hayNorm) {
        if (tokens.every(t => hayNorm.includes(t) || (plStem(t) && hayNorm.includes(plStem(t))) || (enStem(t) && hayNorm.includes(enStem(t))))) return true;
        if (conceptTermsNorm.length && conceptTermsNorm.some(ct => hayNorm.includes(ct))) return true;
      }
      return false;
    };
  }

  function vConsult(qStr) {
    const params = new URLSearchParams(qStr || '');
    const initTab = ['open', 'sec', 'comit', 'pl'].includes(params.get('tab')) ? params.get('tab') : 'open';
    const voices = D.plVoices || [];
    const activeOpen = (D.openConsultations || []).filter(o => o.end && o.end >= TODAY);
    const allSec = D.secondaryActs || [];
    const openSecCnt = activeOpen.filter(o => /IMPL|DEL/.test(o.actType || '')).length;
    const openPropCnt = activeOpen.filter(o => /^PROP_/.test(o.actType || '')).length;
    const openOtherCnt = activeOpen.length - openSecCnt - openPropCnt;

    const openIndex = activeOpen.map(o => ({
      o,
      uid: 'hys:' + o.id,
      hay: norm(`${o.id} ${o.actType || ''} ${o.dg || ''} ${o.t || ''} ${o.te || ''} ${(o.topics || []).join(' ')}`),
    }));
    const secIndex = allSec.map(s => {
      const sid = s.id || s.c;
      return {
        s,
        sid,
        uid: 'sec:' + sid,
        hay: norm(`${sid} ${s.c || ''} ${s.cc || ''} ${s.proc || ''} ${s.base || ''} ${s.bCode || ''} ${s.bTitle || ''} ${s.dg || ''} ${s.t || ''} ${s.te || ''} ${secActFormInfo(s).full}`),
      };
    });
    const comitIndex = comitNormalized.map(c => ({
      c,
      uid: 'sec:' + c.id,
      hay: norm(`${c.c || ''} ${c.cm || ''} ${c.pt || ''} ${c.proc || ''} ${c.t || ''} ${c.te || ''} ${c.base || ''} ${c.op || ''} ${secActFormInfo(c).full}`),
    }));
    const plvIndex = voices.map(v => ({
      v,
      hay: norm(`${v.who || ''} ${v.ut || ''} ${v.initTitle || ''} ${v.excerpt || ''}`),
    }));

    const renderOpenRow = o => {
      const left = diffDays(TODAY, o.end);
      const leftTxt = left === 0 ? 'ostatni dzień' : (left === 1 ? 'został 1 dzień' : `${(left % 10 >= 2 && left % 10 <= 4 && (left % 100 < 12 || left % 100 > 14)) ? 'zostały' : 'zostało'} ${left} dni`);
      return `<tr data-k="${esc(o.actType)}"><td class="mono small" style="white-space:nowrap"><b>${fmt(o.end)}</b><div class="xs" style="color:${left <= 14 ? 'var(--red)' : 'var(--green)'}">${leftTxt}</div></td><td class="small muted" style="white-space:nowrap">${esc(ACT_TYPE_L[o.actType] || o.actType)}${o.dg ? `<div class="mono xs">${esc(o.dg)}</div>` : ''}</td><td class="small"><a href="#/hys/${encodeURIComponent(o.id)}"><b>${esc(o.t)}</b></a>${o.lang === 'en' ? ' <span class="mono xs muted">[EN]</span>' : ''}<div class="xs muted">${esc((o.topics || []).join(' · '))}${o.fb ? ' · ' + o.fb.toLocaleString('pl-PL') + ' opinii' : ''}</div></td><td style="white-space:nowrap"><a class="btn sm" href="${esc(o.u)}" target="_blank" rel="noopener">Zgłoś uwagę ${ICO_EXT}</a></td></tr>`;
    };
    const renderSecRow = s => {
      const sid = s.id || s.c;
      const sst = secActStatus(s);
      const fi = secActFormInfo(s);
      const showDate = (s.d && s.d <= TODAY) ? fmt(s.d) : (s.planD ? 'plan ' + fmt(s.planD) : '—');
      return `<tr>
        <td class="mono small" style="white-space:nowrap">${showDate}</td>
        <td style="white-space:nowrap"><span class="sec-tag ${s.k}">${esc(fi.shortTag)}</span></td>
        <td class="small"><a href="#/akt/${encodeURIComponent(sid)}"><b>${esc(trunc(s.t, 130))}</b></a>${s.te && s.te !== s.t ? `<div class="xs muted mt-1">${esc(trunc(s.te, 110))}</div>` : ''}</td>
        <td class="xs" style="white-space:nowrap"><span class="status-txt xs"><span class="sdot ${sst.dot}"></span>${esc(sst.txt)}</span>${s.proc ? `<div class="mono mt-1"><a class="ext-link" href="#/eu/${encodeURIComponent(s.proc)}">${esc(s.proc)} →</a></div>` : (s.bCode || s.base ? `<div class="mono muted mt-1">${esc(s.bCode || s.base)}</div>` : '')}</td>
      </tr>`;
    };
    const renderComitRow = c => {
      const pi = comitProcInfo(c.pt);
      return `<tr><td class="mono small" style="white-space:nowrap">${fmt(c.d)}</td><td class="mono small">${esc(c.cm)}<div class="xs muted" style="font-family:inherit">${esc(pi.short)}</div></td><td class="small">${esc(comitOpPl(c.op, c.pt, c.stTxt))}</td><td class="small"><a href="#/akt/${encodeURIComponent(c.id)}"><b>${esc(trunc(c.t, 140))}</b> →</a><div class="xs muted">${esc(c.base)}</div></td></tr>`;
    };
    const renderPlvRow = v => `<tr><td class="mono small" style="white-space:nowrap">${fmt(v.d)}</td><td class="small"><b>${esc(v.who)}</b><div class="xs muted">${esc(USER_TYPE_L[v.ut] || v.ut || 'Polska')}</div></td><td class="small"><a class="ext-link" href="${esc(v.u)}" target="_blank" rel="noopener"><b>${esc(v.initTitle)}</b> ${ICO_EXT}</a>${v.excerpt ? `<div class="xs muted mt-1">${esc(v.excerpt)}</div>` : ''}</td></tr>`;

    setTimeout(() => {
      let secLimit = 40;
      let cmLimit = 40;

      const setTab = t => {
        ['open', 'sec', 'comit', 'pl'].forEach(k => $('#co-' + k)?.classList.toggle('hide', k !== t));
        $$('#co-tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
      };
      $('#co-tabs').onclick = e => { const b = e.target.closest('button'); if (b) setTab(b.dataset.t); };

      const renderOpen = () => {
        const v = $('#co-f')?.value || '';
        const q = $('#co-open-q')?.value || '';
        const matchQ = compileSubQueryMatcher(q);
        const rows = openIndex.filter(({ o, uid, hay }) => {
          const k = o.actType || '';
          if (v === 'sec' && !/IMPL|DEL/.test(k)) return false;
          if (v === 'prop' && !/^PROP_/.test(k)) return false;
          if (v === 'other' && (/IMPL|DEL/.test(k) || /^PROP_/.test(k))) return false;
          return matchQ(hay, uid);
        });
        const cntEl = $('#co-open-cnt');
        if (cntEl) cntEl.textContent = rows.length.toLocaleString('pl-PL');
        $('#co-open-clr')?.classList.toggle('hide', !v && !q.trim());
        const tb = $('#co-ob');
        if (tb) tb.innerHTML = rows.length ? rows.map(r => renderOpenRow(r.o)).join('') : '<tr><td colspan="4" class="small muted">Brak konsultacji pasujących do filtra.</td></tr>';
      };

      const renderSec = () => {
        const q = $('#sec-q')?.value || '';
        const matchQ = compileSubQueryMatcher(q);
        const rows = secIndex.filter(({ uid, hay }) => matchQ(hay, uid));
        const shown = rows.slice(0, secLimit);
        const cntEl = $('#co-sec-cnt');
        if (cntEl) cntEl.textContent = rows.length.toLocaleString('pl-PL');
        $('#sec-clr')?.classList.toggle('hide', !q.trim());
        const tb = $('#co-sb');
        if (tb) tb.innerHTML = shown.length ? shown.map(r => renderSecRow(r.s)).join('') : '<tr><td colspan="4" class="small muted">Brak aktów delegowanych ani wykonawczych dla tego zapytania.</td></tr>';
        const moreEl = $('#sec-more-wrap');
        if (moreEl) {
          moreEl.innerHTML = rows.length > shown.length
            ? `<button type="button" class="btn" id="sec-more-btn">Pokaż więcej (wyświetlono ${shown.length.toLocaleString('pl-PL')} z ${rows.length.toLocaleString('pl-PL')})</button>`
            : '';
          $('#sec-more-btn')?.addEventListener('click', () => {
            const loadMore = () => { secLimit += 30; renderSec(); };
            if (isAccessUnlocked()) { loadMore(); return; }
            window.__openContactModal({
              mode: 'access',
              source: 'Konsultacje / Akty UE — Pokaż więcej',
              area: 'Cały serwis',
              note: q.trim() ? `Interesuje mnie pełna lista aktów UE dla zapytania: „${q.trim()}”.` : '',
              onUnlock: loadMore,
            });
          });
        }
      };

      const renderComit = () => {
        const q = $('#cm-q')?.value || '';
        const matchQ = compileSubQueryMatcher(q);
        const rows = comitIndex.filter(({ uid, hay }) => matchQ(hay, uid));
        const shown = rows.slice(0, cmLimit);
        const cntEl = $('#co-cm-cnt');
        if (cntEl) cntEl.textContent = rows.length.toLocaleString('pl-PL');
        $('#cm-clr')?.classList.toggle('hide', !q.trim());
        const tb = $('#co-cb');
        if (tb) tb.innerHTML = shown.length ? shown.map(r => renderComitRow(r.c)).join('') : '<tr><td colspan="4" class="small muted">Brak projektów komitologii dla tego zapytania.</td></tr>';
        const moreEl = $('#cm-more-wrap');
        if (moreEl) {
          moreEl.innerHTML = rows.length > shown.length
            ? `<button type="button" class="btn" id="cm-more-btn">Pokaż więcej (wyświetlono ${shown.length.toLocaleString('pl-PL')} z ${rows.length.toLocaleString('pl-PL')})</button>`
            : '';
          $('#cm-more-btn')?.addEventListener('click', () => {
            const loadMore = () => { cmLimit += 30; renderComit(); };
            if (isAccessUnlocked()) { loadMore(); return; }
            window.__openContactModal({
              mode: 'access',
              source: 'Komitologia KE — Pokaż więcej',
              area: 'Cały serwis',
              note: q.trim() ? `Interesuje mnie pełna lista komitologii KE dla zapytania: „${q.trim()}”.` : '',
              onUnlock: loadMore,
            });
          });
        }
      };

      const renderPlv = () => {
        const q = $('#plv-q')?.value || '';
        const matchQ = compileSubQueryMatcher(q);
        const rows = plvIndex.filter(({ hay }) => matchQ(hay));
        const cntEl = $('#co-plv-cnt');
        if (cntEl) cntEl.textContent = rows.length.toLocaleString('pl-PL');
        $('#plv-clr')?.classList.toggle('hide', !q.trim());
        const tb = $('#co-plb');
        if (tb) tb.innerHTML = rows.length ? rows.map(r => renderPlvRow(r.v)).join('') : '<tr><td colspan="3" class="small muted">Brak zgłoszeń pasujących do filtra.</td></tr>';
      };

      $('#co-f')?.addEventListener('change', renderOpen);
      $('#co-open-q')?.addEventListener('input', renderOpen);
      $('#co-open-clr')?.addEventListener('click', () => {
        if ($('#co-f')) $('#co-f').value = '';
        if ($('#co-open-q')) $('#co-open-q').value = '';
        renderOpen();
      });
      $('#sec-q')?.addEventListener('input', () => { secLimit = 40; renderSec(); });
      $('#sec-clr')?.addEventListener('click', () => { if ($('#sec-q')) $('#sec-q').value = ''; secLimit = 40; renderSec(); });
      $('#cm-q')?.addEventListener('input', () => { cmLimit = 40; renderComit(); });
      $('#cm-clr')?.addEventListener('click', () => { if ($('#cm-q')) $('#cm-q').value = ''; cmLimit = 40; renderComit(); });
      $('#plv-q')?.addEventListener('input', renderPlv);
      $('#plv-clr')?.addEventListener('click', () => { if ($('#plv-q')) $('#plv-q').value = ''; renderPlv(); });

      setTab(initTab);
      renderOpen();
      renderSec();
      renderComit();
      if (voices.length) renderPlv();
    }, 0);

    return `<div class="view"><div class="wrap">
      ${renderBreadcrumbs([{ label: 'Start', href: '#/' }, { label: 'Terminy', href: '#/kalendarz' }, { label: 'Konsultacje KE' }])}
      <div class="page-head" style="padding-top:16px">
        ${renderTimeSubnav('konsultacje')}
        <h1>Konsultacje KE</h1>
        <p class="subtitle small">Otwarte konsultacje Have Your Say, akty delegowane (RegDel) i projekty w Komitologii KE.</p>
      </div>
      <div class="dtabs" id="co-tabs">
        <button type="button" class="dtab ${initTab === 'open' ? 'on' : ''}" data-t="open">Otwarte (${activeOpen.length})</button>
        <button type="button" class="dtab ${initTab === 'sec' ? 'on' : ''}" data-t="sec">Akty UE (${allSec.length.toLocaleString('pl-PL')})</button>
        <button type="button" class="dtab ${initTab === 'comit' ? 'on' : ''}" data-t="comit">Komitologia (${comitNormalized.length.toLocaleString('pl-PL')})</button>
        <button type="button" class="dtab ${initTab === 'pl' ? 'on' : ''}" data-t="pl">Polska w KE (${voices.length})</button>
      </div>
      <div id="co-open" class="${initTab === 'open' ? '' : 'hide'}">
        <div class="fbar">
          <select id="co-f" aria-label="Filtruj rodzaj konsultacji">
            <option value="">Wszystkie otwarte (${activeOpen.length})</option>
            <option value="sec">Akty wykonawcze i delegowane (${openSecCnt})</option>
            <option value="prop">Wnioski legislacyjne (${openPropCnt})</option>
            <option value="other">Komunikaty, wytyczne i inne (${openOtherCnt})</option>
          </select>
          <input type="text" id="co-open-q" aria-label="Filtruj otwarte konsultacje KE" placeholder="Filtruj: temat, PPWR, ETS, dyrekcja KE…" style="flex:1;min-width:220px">
          <button type="button" id="co-open-clr" class="btn sm hide">Wyczyść</button>
          <span class="mono xs muted">Wyniki: <b id="co-open-cnt" style="color:var(--ink)">${activeOpen.length}</b></span>
        </div>
        <div class="list-panel tablewrap"><table class="ed"><thead><tr><th>Koniec okna</th><th>Rodzaj / DG</th><th>Inicjatywa (Have Your Say)</th><th></th></tr></thead><tbody id="co-ob"></tbody></table></div>
      </div>
      <div id="co-sec" class="${initTab === 'sec' ? '' : 'hide'}">
        <div class="fbar">
          <input type="text" id="sec-q" aria-label="Filtruj akty delegowane i wykonawcze" placeholder="Filtruj wszystkie ${allSec.length.toLocaleString('pl-PL')} aktów (PL/EN): CBAM, baterie, ESPR, CELEX…" style="flex:1;min-width:240px">
          <button type="button" id="sec-clr" class="btn sm hide">Wyczyść</button>
          <span class="mono xs muted">Wyniki: <b id="co-sec-cnt" style="color:var(--ink)">${allSec.length.toLocaleString('pl-PL')}</b></span>
          <a class="btn sm" href="#/projekty?scope=sec">Wyszukiwarka →</a>
        </div>
        <div class="list-panel tablewrap"><table class="ed"><thead><tr><th>Data</th><th>Rodzaj</th><th>Akt delegowany / wykonawczy UE</th><th>Etap / akt bazowy</th></tr></thead><tbody id="co-sb"></tbody></table></div>
        <div class="load-more" id="sec-more-wrap"></div>
      </div>
      <div id="co-comit" class="${initTab === 'comit' ? '' : 'hide'}">
        <div class="fbar">
          <input type="text" id="cm-q" aria-label="Filtruj projekty komitologii" placeholder="Filtruj PL lub EN: CBAM, PPWR, kod komitetu, akt podstawowy…" style="flex:1;min-width:240px">
          <button type="button" id="cm-clr" class="btn sm hide">Wyczyść</button>
          <span class="mono xs muted">Wyniki: <b id="co-cm-cnt" style="color:var(--ink)">${comitNormalized.length.toLocaleString('pl-PL')}</b></span>
        </div>
        <div class="list-panel tablewrap"><table class="ed"><thead><tr><th>Data</th><th>Komitet / tryb</th><th>Wynik</th><th>Projekt aktu wykonawczego (art. 291 TFUE)</th></tr></thead><tbody id="co-cb"></tbody></table></div>
        <div class="load-more" id="cm-more-wrap"></div>
      </div>
      <div id="co-pl" class="${initTab === 'pl' ? '' : 'hide'}">
        <div class="fbar">
          <input type="text" id="plv-q" aria-label="Filtruj zgłoszenia z Polski" placeholder="Filtruj: podmiot z Polski, nazwa inicjatywy KE…" style="flex:1;min-width:240px">
          <button type="button" id="plv-clr" class="btn sm hide">Wyczyść</button>
          <span class="mono xs muted">Wyniki: <b id="co-plv-cnt" style="color:var(--ink)">${voices.length}</b></span>
        </div>
        ${voices.length ? `<div class="list-panel tablewrap"><table class="ed"><thead><tr><th>Data</th><th>Podmiot z Polski</th><th>Inicjatywa KE i fragment uwagi</th></tr></thead><tbody id="co-plb"></tbody></table></div>` : '<p class="small muted">Brak nowych zgłoszeń organizacji z Polski w bieżącej turze konsultacji.</p>'}
      </div>
    </div></div>`;
  }

  function vCalendar(qStr) {
    const params = new URLSearchParams(qStr || '');
    const initSec = RADAR_DEFS[params.get('sector')] ? params.get('sector') : '';
    const initType = ['transposition', 'consultation', 'eu_apply'].includes(params.get('type')) ? params.get('type') : '';
    const initQ = params.get('q') || '';
    const KL = { transposition: 'Transpozycja dyrektywy', consultation: 'Koniec konsultacji KE', eu_apply: 'Stosowanie aktu UE' };
    const calUpcoming = (D.calendar || []).filter(e => e.d && e.d >= TODAY);
    const calIndex = calUpcoming.map(e => {
      const uid = e.proc ? 'eu:' + e.proc : '';
      const euObj = e.proc ? euById.get(e.proc) : null;
      const blob = `${e.t || ''} ${e.proc || ''} ${euObj?.t || ''} ${euObj?.te || ''} ${euObj?.act || ''}`;
      return { e, uid, blob, hay: norm(blob) };
    });

    const matchesCalSector = (entry, slug) => {
      if (!slug) return true;
      if (entry.uid && getSectorUidSet(slug).has(entry.uid)) return true;
      const cfg = RADAR_DEFS[slug];
      if (!cfg) return true;
      return cfg.tags.some(td => td.rx && td.rx.test(entry.blob));
    };

    setTimeout(() => {
      const selSec = $('#cal-sec');
      const selType = $('#cal-k');
      const inpQ = $('#cal-q');
      const clrBtn = $('#cal-clr');
      if (!selType || !$('#cal-b')) return;

      const syncCalUrl = () => {
        const sp = new URLSearchParams();
        if (selSec?.value) sp.set('sector', selSec.value);
        if (selType.value) sp.set('type', selType.value);
        if (inpQ?.value.trim()) sp.set('q', inpQ.value.trim());
        const nextHash = '#/kalendarz' + (sp.toString() ? '?' + sp.toString() : '');
        if (location.hash !== nextHash) {
          try { history.replaceState(null, '', nextHash); lastRoutedHash = nextHash; } catch {}
        }
      };

      const render = () => {
        const sec = selSec?.value || '';
        const k = selType.value || '';
        const q = inpQ?.value || '';
        const matchQ = compileSubQueryMatcher(q);
        const items = calIndex.filter(entry => {
          if (sec && !matchesCalSector(entry, sec)) return false;
          if (k && entry.e.k !== k) return false;
          return matchQ(entry.hay, entry.uid);
        });
        syncCalUrl();
        clrBtn?.classList.toggle('hide', !sec && !k && !q.trim());
        $('#cal-cnt').textContent = items.length.toLocaleString('pl-PL');
        $('#cal-b').innerHTML = items.length ? items.map(({ e }) => {
          const left = diffDays(TODAY, e.d);
          const leftTxt = left === 0 ? 'dziś' : (left === 1 ? 'jutro' : `za ${plPlural(left, 'dzień', 'dni', 'dni')}`);
          return `<tr>
          <td class="mono small" style="white-space:nowrap"><b>${fmt(e.d)}</b><div class="xs muted">${leftTxt}</div></td>
          <td class="small muted" style="white-space:nowrap">${KL[e.k] || e.k}</td>
          <td class="small">${e.proc ? `<a href="#/eu/${encodeURIComponent(e.proc)}"><b>${esc(e.t)}</b></a>` : `<a class="ext-link" href="${esc(e.u)}" target="_blank" rel="noopener"><b>${esc(e.t)}</b> ${ICO_EXT}</a>`}</td>
        </tr>`;
        }).join('') : '<tr><td colspan="3" class="small muted">Brak nadchodzących terminów dla wybranego filtra.</td></tr>';
      };

      selSec?.addEventListener('change', render);
      selType.addEventListener('change', render);
      inpQ?.addEventListener('input', render);
      clrBtn?.addEventListener('click', () => {
        if (selSec) selSec.value = '';
        selType.value = '';
        if (inpQ) inpQ.value = '';
        render();
      });
      render();
    }, 0);
    return `<div class="view"><div class="wrap">
      ${renderBreadcrumbs([{ label: 'Start', href: '#/' }, { label: 'Terminy' }])}
      <div class="page-head" style="padding-top:16px">
        ${renderTimeSubnav('kalendarz')}
        <h1>Terminy</h1>
        <p class="subtitle small">Nadchodzące terminy transpozycji dyrektyw, daty stosowania rozporządzeń UE i końce otwartych konsultacji KE.</p>
      </div>
      <div class="fbar">
        <select id="cal-sec" aria-label="Filtruj sektor terminów">
          <option value="" ${!initSec ? 'selected' : ''}>Wszystkie sektory</option>
          <option value="przemysl" ${initSec === 'przemysl' ? 'selected' : ''}>Przemysł &amp; Produkt</option>
          <option value="cyber" ${initSec === 'cyber' ? 'selected' : ''}>Cyber &amp; Produkty Cyfrowe</option>
          <option value="esg" ${initSec === 'esg' ? 'selected' : ''}>ESG &amp; Energia</option>
          <option value="finanse" ${initSec === 'finanse' ? 'selected' : ''}>Finanse &amp; Płatności</option>
        </select>
        <select id="cal-k" aria-label="Filtruj typ terminów">
          <option value="" ${!initType ? 'selected' : ''}>Wszystkie typy</option>
          <option value="transposition" ${initType === 'transposition' ? 'selected' : ''}>Transpozycja dyrektyw</option>
          <option value="consultation" ${initType === 'consultation' ? 'selected' : ''}>Konsultacje KE</option>
          <option value="eu_apply" ${initType === 'eu_apply' ? 'selected' : ''}>Stosowanie aktów UE</option>
        </select>
        <input type="text" id="cal-q" aria-label="Szukaj w terminach" value="${esc(initQ)}" placeholder="Filtruj: CBAM, PPWR, NIS2, dyrektywa…" style="flex:1;min-width:200px">
        <button type="button" id="cal-clr" class="btn sm hide">Wyczyść</button>
        <span class="mono xs muted">Zdarzeń: <b id="cal-cnt" style="color:var(--ink)"></b></span>
      </div>
      <div class="list-panel tablewrap"><table class="ed"><thead><tr><th>Data</th><th>Typ</th><th>Zdarzenie</th></tr></thead><tbody id="cal-b"></tbody></table></div>
    </div></div>`;
  }

  function vSources(qStr) {
    const s = D.stats;
    const secAllTotal = (D.secondaryActs || []).length + comitNormalized.length;
    const opName = CFG.operator?.name && !/\[UZUPEŁNIJ/i.test(CFG.operator.name) ? CFG.operator.name : 'Jakub Kaczmara (Signa)';
    const opAddress = CFG.operator?.address || 'ul. Skwerowa 38/4, 30-348 Kraków';
    const opEmail = CFG.contactEmail && !/\[UZUPEŁNIJ/i.test(CFG.contactEmail) ? CFG.contactEmail : 'kontakt@signaradar.pl';
    const wantRodo = new URLSearchParams(qStr || '').get('sekcja') === 'rodo';
    if (wantRodo) {
      setTimeout(() => { document.getElementById('rodo')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
    }
    return `<div class="view"><div class="wrap-narrow">
      ${renderBreadcrumbs([{ label: 'Start', href: '#/' }, { label: 'Źródła i RODO' }])}
      <div class="page-head" style="padding-top:16px"><h1>Źródła i RODO</h1><p class="subtitle small">Wszystkie dane, ścieżki i linki pochodzą wyłącznie z oficjalnych rejestrów UE i RP. Aktualizacja: <b>${fmtFreshness()}</b>.</p></div>
      <div class="radar-stats-bar mb-3" style="margin-top:0">
        <span class="rstat"><b>${s.euTotal.toLocaleString('pl-PL')}</b> procedur UE</span>
        <span class="rstat-sep"></span>
        <span class="rstat"><b>${secAllTotal.toLocaleString('pl-PL')}</b> aktów Poziomu 2</span>
        <span class="rstat-sep"></span>
        <span class="rstat"><b>${s.wplipTotal.toLocaleString('pl-PL')}</b> spraw w Wykazie RM</span>
        <span class="rstat-sep"></span>
        <span class="rstat"><b>${s.sejmTotal.toLocaleString('pl-PL')}</b> druków Sejmu</span>
      </div>
      <div class="list-panel tablewrap mb-3"><table class="ed"><thead><tr><th>Źródło</th><th>Zakres</th><th>Licencja</th></tr></thead><tbody>
        <tr><td><a class="ext-link" href="https://op.europa.eu/en/web/eu-vocabularies/cellar" target="_blank" rel="noopener"><b>Urząd Publikacji UE · CELLAR / EUR-Lex</b> ${ICO_EXT}</a></td><td class="small">Procedury UE 2020–2026 (COD, CNS, APP, NLE, BUD), oficjalne tytuły PL i EN, akty delegowane i wykonawcze (w tym REACH/CLP), terminy transpozycji, NIM, skargi TSUE</td><td class="small">CC0 / CC BY 4.0</td></tr>
        <tr><td><a class="ext-link" href="https://law-tracker.europa.eu/homepage?lang=pl" target="_blank" rel="noopener"><b>EU Law Tracker</b> ${ICO_EXT}</a></td><td class="small">Szybki międzyinstytucjonalny podgląd bieżącego etapu procedur zwykłych (COD) i dokumentów przejściowych</td><td class="small">Instytucje UE</td></tr>
        <tr><td><a class="ext-link" href="https://oeil.europarl.europa.eu/oeil/en" target="_blank" rel="noopener"><b>Parlament Europejski · OEIL</b> ${ICO_EXT}</a></td><td class="small">Karty procedur w Obserwatorium Legislacyjnym PE (komisje, mandaty, głosowania plenarne; serwis dostępny w EN/FR)</td><td class="small">Parlament Europejski</td></tr>
        <tr><td><a class="ext-link" href="https://data.consilium.europa.eu/" target="_blank" rel="noopener"><b>Rada UE · data.consilium.europa.eu</b> ${ICO_EXT}</a></td><td class="small">Publiczne pliki PDF Rady UE (noty legislacyjne, indywidualne mandaty i porozumienia wstępne oraz porządki obrad COREPER)</td><td class="small">Otwarty rejestr Rady UE</td></tr>
        <tr><td><a class="ext-link" href="https://webgate.ec.europa.eu/regdel/" target="_blank" rel="noopener"><b>Rejestr RegDel (KE / PE / Rada)</b> ${ICO_EXT}</a></td><td class="small">Akty delegowane UE (art. 290 TFUE): grupy ekspertów, okresy kontroli PE i Rady, przedłużenia i sprzeciwy (weta)</td><td class="small">Decyzja 2011/833/UE</td></tr>
        <tr><td><a class="ext-link" href="https://ec.europa.eu/transparency/comitology-register/screen/home?lang=en" target="_blank" rel="noopener"><b>Rejestr Komitologii (KE)</b> ${ICO_EXT}</a></td><td class="small">Projekty aktów wykonawczych Komisji (art. 291 TFUE, rozp. 182/2011) i wyniki głosowań komitetów państw członkowskich</td><td class="small">Decyzja 2011/833/UE</td></tr>
        <tr><td><a class="ext-link" href="https://ec.europa.eu/info/law/better-regulation/have-your-say_pl" target="_blank" rel="noopener"><b>Komisja Europejska · Have Your Say</b> ${ICO_EXT}</a></td><td class="small">Deterministyczne mapowanie COM → inicjatywa (ID, DG, pełne streszczenie PL, liczba opinii), otwarte konsultacje i głosy polskich organizacji</td><td class="small">Decyzja 2011/833/UE</td></tr>
        <tr><td><a class="ext-link" href="https://howtheyvote.eu/" target="_blank" rel="noopener"><b>HowTheyVote.eu (dane PE)</b> ${ICO_EXT}</a></td><td class="small">Głosowania imienne w Parlamencie Europejskim: rozkład 27 państw UE, frakcje oraz polscy europosłowie według partii (ładowane na żywo)</td><td class="small">Otwarta licencja</td></tr>
        <tr><td><a class="ext-link" href="https://www.gov.pl/web/premier/wplip-rm" target="_blank" rel="noopener"><b>KPRM · Wykaz prac legislacyjnych RM</b> ${ICO_EXT}</a></td><td class="small">Wszystkie ${s.wplipTotal} wpisów (ustawy U*, rozporządzenia R*, uchwały/dokumenty I*) z oficjalnego pliku CSV oraz zweryfikowane bezpośrednie linki <a class="ext-link" href="https://legislacja.rcl.gov.pl/lista" target="_blank" rel="noopener">RCL ${ICO_EXT}</a>.</td><td class="small">Informacja publiczna</td></tr>
        <tr><td><a class="ext-link" href="https://api.sejm.gov.pl/eli" target="_blank" rel="noopener"><b>Rozporządzenia MKiŚ, MC i MF (ELI API · gov.pl)</b> ${ICO_EXT}</a></td><td class="small">Opublikowane rozporządzenia Ministra Klimatu i Środowiska, Ministra Cyfryzacji oraz Ministra Finansów (2025–2026), projekty aktów MC (<a class="ext-link" href="https://www.gov.pl/web/cyfryzacja/projekty-aktow-prawnych" target="_blank" rel="noopener">gov.pl/cyfryzacja ${ICO_EXT}</a>) oraz dział prawny MKiŚ (<a class="ext-link" href="https://www.gov.pl/web/klimat/prawo" target="_blank" rel="noopener">gov.pl/klimat ${ICO_EXT}</a>; ${(D.ministerial || []).length} pozycji sektorowych).</td><td class="small">Informacja publiczna</td></tr>
        <tr><td><a class="ext-link" href="https://www.enisa.europa.eu/publications" target="_blank" rel="noopener"><b>ENISA · ESMA · EBA · AMLA · Wytyczne KE</b> ${ICO_EXT}</a></td><td class="small">Oficjalne wytyczne techniczne i portale wdrożeniowe dla CRA, NIS2, AI Act, CBAM/PPWR/ESPR, ESG/Energii (CSRD, ETS, RED III, EPBD, F-gazy) oraz Finansów (MiCA, AMLA, PSD3, CRR3, DORA; ${(D.guidance || []).length} pozycji).</td><td class="small">Instytucje UE</td></tr>
        <tr><td><a class="ext-link" href="https://www.sejm.gov.pl/Sejm10.nsf/proces.xsp" target="_blank" rel="noopener"><b>Sejm RP · Dziennik Ustaw · Monitor Polski</b> ${ICO_EXT}</a></td><td class="small">Wszystkie ${s.sejmTotal} procesów X kadencji (API Sejmu), druki i uchwały Senatu, teksty po III czytaniu, <a class="ext-link" href="https://dziennikustaw.gov.pl/DU" target="_blank" rel="noopener">Dziennik Ustaw ${ICO_EXT}</a> oraz <a class="ext-link" href="https://monitorpolski.gov.pl/MP" target="_blank" rel="noopener">Monitor Polski ${ICO_EXT}</a></td><td class="small">Art. 4 pr. aut.</td></tr>
      </tbody></table></div>

      <details class="quiet-disclosure mb-3" style="margin-top:0">
        <summary>Podstawy prawne ścieżek legislacyjnych (TFUE, Konstytucja RP, Regulaminy — stan: grudzień 2026)</summary>
        <div class="quiet-disclosure-body" style="padding:16px 20px">
          <p class="small muted mb-2" style="margin-top:0">Logika etapów w ${esc(CFG.brand)} odwzorowuje aktualne traktaty, rozporządzenia i regulaminy instytucji UE i RP oraz słowniki <a class="ext-link" href="https://op.europa.eu/en/web/eu-vocabularies" target="_blank" rel="noopener">EU Vocabularies ${ICO_EXT}</a>.</p>
          <div class="tablewrap"><table class="ed"><thead><tr><th>Poziom / akt</th><th>Identyfikator</th><th>Co reguluje w ścieżce</th></tr></thead><tbody>
            <tr><td><a class="ext-link" href="https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:12016E/TXT" target="_blank" rel="noopener"><b>TFUE i TUE (z Protokołami nr 1 i 2)</b> ${ICO_EXT}</a></td><td class="mono xs">12016E / 12016M</td><td class="small">Procedura zwykła COD (art. 294; 720 posłów PE, większość bezwzględna w II czyt. 361), specjalne CNS/APP (art. 289), umowy międzynar. (art. 218), akty delegowane (art. 290), wykonawcze KE i Rady (art. 291), publikacja (art. 297), budżet (art. 314), pomocniczość 8 tyg.</td></tr>
            <tr><td><a class="ext-link" href="https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:32024D3080" target="_blank" rel="noopener"><b>Regulamin KE (Decyzja 2024/3080)</b> ${ICO_EXT}</a></td><td class="mono xs">32024D3080</td><td class="small">Przyjmowanie wniosków COM w Kolegium KE (od 4.12.2024 r.; zastąpił C(2000) 3614)</td></tr>
            <tr><td><a class="ext-link" href="https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:02009D0937-20260101" target="_blank" rel="noopener"><b>Regulamin Rady UE · Regulamin PE (10. kad.)</b> ${ICO_EXT}</a></td><td class="mono xs">02009D0937-20260101</td><td class="small">Grupy robocze, COREPER, mandaty negocjacyjne, czytania i tryby PE po reformie „Parliament 2024” (<a class="ext-link" href="https://www.europarl.europa.eu/doceo/document/lastrules/TOC_PL.html" target="_blank" rel="noopener">Regulamin PE ${ICO_EXT}</a>)</td></tr>
            <tr><td><a class="ext-link" href="https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:32011R0182" target="_blank" rel="noopener"><b>Rozp. 182/2011 · Porozumienie 2016 · Dyr. 2015/1535</b> ${ICO_EXT}</a></td><td class="mono xs">32011R0182 · 32016Q0512(01) · 32015L1535</td><td class="small">Komitologia KE (art. 4–6), trilogi i tabele korelacji (<a class="ext-link" href="https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:32016Q0512(01)" target="_blank" rel="noopener">Porozumienie 2016 ${ICO_EXT}</a>), notyfikacja techniczna TRIS i okres <em>standstill</em> (<a class="ext-link" href="https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:32015L1535" target="_blank" rel="noopener">Dyr. 2015/1535 ${ICO_EXT}</a>)</td></tr>
            <tr><td><a class="ext-link" href="https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:32010R1093" target="_blank" rel="noopener"><b>Standardy techniczne ESA (Lamfalussy Poziom 2)</b> ${ICO_EXT}</a></td><td class="mono xs">1093/2010 · 1094/2010 · 1095/2010</td><td class="small">Standardy RTS (art. 10–14: konsultacje EBA/EIOPA/ESMA, przyjęcie KE i kontrola PE/Rady bez grup eksperckich KE) oraz ITS (art. 15: przyjęcie KE bez komitologii)</td></tr>
            <tr><td><a class="ext-link" href="https://dziennikustaw.gov.pl/DU/1997/483" target="_blank" rel="noopener"><b>Konstytucja RP</b> ${ICO_EXT}</a></td><td class="mono xs">Dz.U. 1997 poz. 483</td><td class="small">Ustawy i weto/TK (art. 118–123), ratyfikacja (art. 89–90), rozporządzenia RM (art. 92), uchwały RM (art. 93), budżet (art. 219–225), zmiana Konstytucji (art. 235), ogłoszenie (art. 88)</td></tr>
            <tr><td><a class="ext-link" href="https://dziennikustaw.gov.pl/DU/2024/1379" target="_blank" rel="noopener"><b>Współpraca UE · KSE · Lobbing · Inicjatywa obyw.</b> ${ICO_EXT}</a></td><td class="mono xs">DU/2024/1379 · DU/2024/562 · DU/2026/936 · DU/2018/2120</td><td class="small">Most UE → Polska (RM, Prezydent, Sejm, Senat), Komitet ds. Europejskich (<a class="ext-link" href="https://dziennikustaw.gov.pl/DU/2024/562" target="_blank" rel="noopener">KSE ${ICO_EXT}</a>), Wykaz RM (<a class="ext-link" href="https://dziennikustaw.gov.pl/DU/2026/936" target="_blank" rel="noopener">Lobbing ${ICO_EXT}</a>) oraz inicjatywa obywatelska (<a class="ext-link" href="https://dziennikustaw.gov.pl/DU/2018/2120" target="_blank" rel="noopener">DU/2018/2120 ${ICO_EXT}</a>)</td></tr>
            <tr><td><a class="ext-link" href="https://monitorpolski.gov.pl/MP/2026/404" target="_blank" rel="noopener"><b>Regulaminy RM, Sejmu, Senatu i ZTP</b> ${ICO_EXT}</a></td><td class="mono xs">MP/2026/404 · MP/2026/573 · MP/2025/1251 · DU/2026/300</td><td class="small">14 etapów RCL i tryb odrębny (§ 98–100 RM), tryb kodeksowy (art. 87–95), UE (rozdz. 5a) i konsultacje 30-dniowe (art. 34a od X 2024 r. · <a class="ext-link" href="https://monitorpolski.gov.pl/MP/2026/573" target="_blank" rel="noopener">Sejm ${ICO_EXT}</a>), Senat (<a class="ext-link" href="https://monitorpolski.gov.pl/MP/2025/1251" target="_blank" rel="noopener">Senat ${ICO_EXT}</a>) i <a class="ext-link" href="https://dziennikustaw.gov.pl/DU/2026/300" target="_blank" rel="noopener">ZTP ${ICO_EXT}</a></td></tr>
          </tbody></table></div>
        </div>
      </details>

      <div id="rodo" class="box small" style="scroll-margin-top:76px">
        <p style="margin-top:0"><b>Zastrzeżenie prawne:</b> ${esc(CFG.brand)} ma charakter wyłącznie informacyjny i nie stanowi porady prawnej. Wiążące są wyłącznie akty opublikowane w Dzienniku Urzędowym UE, Dzienniku Ustaw RP oraz Monitorze Polskim.</p>
        <p><b>Administrator danych i kontakt (art. 13 RODO / art. 5 UŚUDE):</b> Administratorem danych osobowych oraz operatorem serwisu <b>${esc(CFG.brand)}</b> (<code>signaradar.pl</code>) jest <b>${esc(opName)}</b>, adres: ${esc(opAddress)}, e-mail: <a class="ext-link" href="mailto:${esc(opEmail)}">${esc(opEmail)}</a>.</p>
        <p><b>Formularz kontaktowy i alerty e-mail (art. 6 ust. 1 lit. a RODO i art. 398 PKE):</b> Podanie adresu e-mail (oraz opcjonalnie imienia/firmy i wiadomości) w formularzu kontaktowym lub alertów jest dobrowolne. Dane przetwarzane są wyłącznie w celu odpowiedzi na zapytanie, realizacji kontaktu lub wysyłki powiadomień regulacyjnych Signa — do momentu wycofania zgody. Zgodę można wycofać w każdej chwili, pisząc na <a class="ext-link" href="mailto:${esc(opEmail)}">${esc(opEmail)}</a> (bez wpływu na zgodność wcześniejszego przetwarzania). Przysługuje Ci prawo dostępu do danych, ich sprostowania, usunięcia, ograniczenia przetwarzania, przenoszenia oraz wniesienia skargi do Prezesa Urzędu Ochrony Danych Osobowych (UODO).</p>
        <p style="margin-bottom:0"><b>Brak ciasteczek śledzących i odbiorcy techniczni:</b> Serwis nie używa plików cookies marketingowych, pikseli reklamowych ani zewnętrznych czcionek CDN; lista „Obserwowane” zapisywana jest lokalnie w <code>localStorage</code> przeglądarki. Serwis hostowany jest na infrastrukturze GitHub Pages (standardowe logi techniczne połączeń HTTP), formularze przekazują zgłoszenie przez bramkę Web3Forms, opcjonalne zbiorcze statystyki odwiedzin realizowane są w trybie bezciasteczkowym (Umami / GoatCounter, bez profilowania), a na wybranych kartach szczegółowych przeglądarka pobiera aktualne głosowania i etapy bezpośrednio z otwartych API publicznych <code>api.sejm.gov.pl</code> oraz <code>howtheyvote.eu</code>.</p>
      </div>
    </div></div>`;
  }

  function vAbout() {
    const contactEmail = CFG.contactEmail && !/\[UZUPEŁNIJ/i.test(CFG.contactEmail) ? CFG.contactEmail : 'kontakt@signaradar.pl';
    const founders = [
      {
        name: 'Lilianna Krawczyk',
        role: 'Prawo UE, ESG i legislacja',
        photo: 'assets/media/founder-lilianna.jpg?v=2',
        points: [
          'Od lat doradza firmom w sprawach ESG, energetyki i prawa produktowego UE — od CSRD po PPWR.',
          'Współtworzy standardy w Grupie Roboczej ds. ESG przy Ministerstwie Finansów.',
          'Absolwentka Prawa na UW (z wyróżnieniem) oraz Finansów międzynarodowych w SGH.',
        ],
      },
      {
        name: 'Jakub Kaczmara',
        role: 'Produkt, dane i operacje',
        photo: 'assets/media/founder-jakub.jpg?v=3',
        points: [
          'Projektuje systemy zmieniające rozproszone rejestry UE i Polski w jedno źródło danych.',
          'Prowadził strategię, operacje (EMEA) i analitykę w chmurze, doradztwie, przemyśle i e-commerce.',
          'Absolwent Metod Ilościowych (SGH) oraz Informatyki i Ekonometrii (UW).',
        ],
      },
    ];

    return `<div class="view"><div class="about-wrap">
      ${renderBreadcrumbs([{ label: 'Start', href: '#/' }, { label: 'O nas' }])}

      <section class="about-hero">
        <div class="about-eyebrow">O nas</div>
        <h1>Od projektu do ustawy, prosto.</h1>
        <p class="about-lead">Jedno miejsce dla prawa UE i Polski — aktualny etap, terminy i dokumenty źródłowe bez ręcznego szukania.</p>
      </section>

      <section class="about-sec" style="margin-top:8px">
        <div class="about-sec-head">
          <h2>Twórcy</h2>
        </div>
        <div class="about-founders">
          ${founders.map(f => `<article class="founder-card">
            <div class="founder-photo-wrap">
              <img class="founder-photo" src="${esc(f.photo)}" alt="${esc(f.name)} — ${esc(f.role)}" width="1200" height="900" loading="eager">
            </div>
            <div class="founder-body">
              <h3 class="founder-name">${esc(f.name)}</h3>
              <div class="founder-role">${esc(f.role)}</div>
              <ul class="founder-points">${f.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
            </div>
          </article>`).join('')}
        </div>
      </section>

      <section class="about-sec">
        <div class="about-stack">
          <div class="about-block">
            <h3>Dlaczego powstała ${esc(CFG.brand || 'Signa')}</h3>
            <p>Największą trudnością w pracy z nowymi regulacjami jest samo ustalenie, na jakim etapie znajduje się dany projekt — w Brukseli czy w Warszawie. Informacje są rozproszone po kilkunastu rejestrach, dlatego ${esc(CFG.brand || 'Signa')} spina cały proces legislacyjny w jedno przejrzyste miejsce. Rozwijamy platformę, która nie tylko śledzi aktualny status prac, lecz także wysyła alerty o nadchodzących projektach i postępach kluczowych ustaw, a docelowo analizuje prawdopodobieństwo wejścia przepisów w życie oraz przewidywany czas ich przyjęcia.</p>
          </div>
          <div class="about-block">
            <h3>Standard danych</h3>
            <ul class="about-list">
              <li><b>Wyłącznie źródła pierwotne:</b> EUR-Lex (CELLAR), RegDel, Rejestr Komitologii KE, Have Your Say, KPRM, RCL, Sejm RP i Dziennik Ustaw.</li>
              <li><b>Jawny poziom weryfikacji:</b> każde powiązanie między rejestrami ma znacznik pewności i bezpośredni link do dokumentu źródłowego.</li>
              <li><b>Kontrola jakości:</b> ponad 280 automatycznych testów spójności procedur, dat i linków przed każdą aktualizacją.</li>
            </ul>
          </div>
        </div>
      </section>

      <section class="about-sec">
        <div class="lead-card about-lead-card">
          <div class="lead-copy">
            <div class="lead-eyebrow">Kontakt</div>
            <h2>Napisz bezpośrednio do nas</h2>
            <p>Pytania o konkretny obszar regulacji, dostęp dla zespołu albo uwagi po pierwszych testach — wypełnij krótki formularz obok.</p>
            <div class="about-direct-meta">
              <span>E-mail bezpośredni: <a href="mailto:${esc(contactEmail)}">${esc(contactEmail)}</a></span>
              <a href="#/zrodla">Źródła i RODO →</a>
            </div>
          </div>
          <div class="lead-form-col">
            ${renderContactFormHtml({ idPrefix: 'about-c', sourceLabel: 'Podstrona O nas', compact: true })}
          </div>
        </div>
      </section>
    </div></div>`;
  }

  /* ---------- SECTOR RADARS (#/radar/przemysl, cyber, esg, finanse) + BRIEF PDF (#/brief/:scope) ---------- */
  const RADAR_DEFS = {
    przemysl: {
      slug: 'przemysl',
      sector: 'industry',
      title: 'Przemysł & Produkt',
      shortTitle: 'Przemysł & Produkt',
      kicker: 'Przemysł & Produkt · UE ↔ Polska',
      subtitle: 'Przepisy UE i Polski dla produktów i przemysłu: CBAM, PPWR/ROP, ESPR, EUDR, REACH i Baterie.',
      tags: [
        { id: 'all', label: 'Wszystkie' },
        { id: 'PPWR / ROP', label: 'PPWR / ROP', rx: /(?<![\p{L}\p{N}])ppwr(?![\p{L}\p{N}])|2025\/40|2022\/0396|32025R0040|2026\/429|32026D0429|2026\/0399|52026PC1162|circular economy|gospodarce o obiegu zamkniętym|(?<![\p{L}\p{N}])uc100(?![\p{L}\p{N}])|opakowan|packaging and packaging waste|kaucyjn|rozszerzon.*odpowiedzialnoś.*producent/iu },
        { id: 'CBAM', label: 'CBAM', rx: /(?<![\p{L}\p{N}])cbam(?![\p{L}\p{N}])|2023\/956|32023R0956|2021\/0214|2025\/2083|(?<![\p{L}\p{N}])uc38(?![\p{L}\p{N}])|\bdruk\s+1855\b|dostosowywania cen na granicach/iu },
        { id: 'ESPR', label: 'ESPR', rx: /(?<![\p{L}\p{N}])espr(?![\p{L}\p{N}])|2024\/1781|32024R1781|ecodesign for sustainable|ekoprojekt/iu },
        { id: 'EUDR', label: 'EUDR', rx: /(?<![\p{L}\p{N}])eudr(?![\p{L}\p{N}])|2023\/1115|32023R1115|deforestation|wylesian/iu },
        { id: 'REACH / CLP', label: 'REACH / CLP', rx: /(?<![\p{L}\p{N}])reach(?![\p{L}\p{N}])|1907\/2006|32006R1907|1272\/2008|32008R1272|(?<![\p{L}\p{N}])clp(?![\p{L}\p{N}])|chemikali|substancj.*chemiczn/iu },
        { id: 'Baterie', label: 'Baterie', rx: /2023\/1542|32023R1542|2020\/0353|batteries and waste batteries|baterii i zużytych baterii|(?<![\p{L}\p{N}])uc107(?![\p{L}\p{N}])/iu },
      ],
      presetUids: ['eu:2022/0396/COD', 'eu:2026/0399/COD', 'wp:UC100', 'eu:2025/0395/COD', 'eu:2021/0214/COD', 'eu:2022/0095/COD', 'eu:2021/0366/COD', 'eu:2020/0353/COD'],
      deadlines2027: [
        { d: '2027-01-06', tag: 'PPWR / ROP', kind: 'Konsultacje KE', t: 'Koniec konsultacji KE: Zwolnienie z ROP w odniesieniu do oczyszczania i opakowań', u: 'https://ec.europa.eu/info/law/better-regulation/have-your-say/initiatives/17993_pl' },
        { d: '2027-01-14', tag: 'PPWR / ROP', kind: 'Konsultacje KE', t: 'Koniec konsultacji KE: Wytyczne dot. ograniczeń formatów opakowań (Zał. V PPWR)', u: 'https://ec.europa.eu/info/law/better-regulation/have-your-say/initiatives/20156_pl' },
        { d: '2027-02-01', tag: 'CBAM', kind: 'Termin CBAM', t: 'Start sprzedaży certyfikatów CBAM za emisje z 2026 r. (rozp. 2025/2083: próg 50 t i 50% kwartalnie)', u: 'https://taxation-customs.ec.europa.eu/carbon-border-adjustment-mechanism_en' },
        { d: '2027-02-12', tag: 'PPWR / ROP', kind: 'Termin ustawowy UE', t: 'Art. 68 PPWR: termin dla Polski na ustanowienie kar administracyjnych i organu nadzoru (po wstrzymaniu UC100)', u: 'https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:32025R0040' },
        { d: '2027-02-19', tag: 'PPWR / ROP', kind: 'Konsultacje KE', t: 'Koniec konsultacji KE: Opakowania z tworzyw sztucznych z surowców biopochodnych (art. 8 PPWR)', u: 'https://ec.europa.eu/info/law/better-regulation/have-your-say/initiatives/19498_pl' },
        { d: '2027-03-15', tag: 'PPWR / ROP', kind: 'Termin krajowy PL', t: 'Roczne sprawozdanie BDO o produktach, opakowaniach i opłacie produktowej za 2026 r.', u: 'https://bdo.mos.gov.pl/' },
        { d: '2027-09-30', tag: 'CBAM', kind: 'Termin CBAM', t: 'Pierwsza roczna deklaracja CBAM i umorzenie certyfikatów za 2026 r. (termin zmieniony rozp. 2025/2083)', u: 'https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:32025R2083' },
      ],
    },
    cyber: {
      slug: 'cyber',
      sector: 'cyber',
      title: 'Cyber & Produkty Cyfrowe',
      shortTitle: 'Cyber & Produkty Cyfrowe',
      kicker: 'Cyber & Produkty Cyfrowe · UE ↔ ENISA / MC',
      subtitle: 'Przepisy UE i Polski dla sprzętu, IoT i software’u: CRA, AI Act, NIS2/KSC, DORA i wytyczne ENISA.',
      tags: [
        { id: 'all', label: 'Wszystkie' },
        { id: 'CRA', label: 'CRA', rx: /cyber resilience|2024\/2847|32024R2847|odporności cybernetyczn|important and critical products with digital elements|technical description.*digital elements|(?<![\p{L}\p{N}])cra(?![\p{L}\p{N}]).*(?:module|sbom|secure update|manufacturer|guidance)/iu },
        { id: 'AI Act', label: 'AI Act', rx: /2024\/1689|32024R1689|artificial intelligence|sztucznej inteligencji|(?<![\p{L}\p{N}])uc71(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])gpai(?![\p{L}\p{N}])|ai office/iu },
        { id: 'NIS2 / KSC', label: 'NIS2 / KSC', rx: /2022\/2555|32022L2555|2020\/0359|(?<![\p{L}\p{N}])nis\s?2(?![\p{L}\p{N}])|krajow.*system.*cyberbezpieczeństw|(?<![\p{L}\p{N}])uc32(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])ksc(?![\p{L}\p{N}])/iu },
        { id: 'DORA', label: 'DORA', rx: /(?<![\p{L}\p{N}])dora(?![\p{L}\p{N}])|2022\/2554|32022R2554|2020\/0266|operacyjnej odporności cyfrowej/iu },
        { id: 'ENISA / Cyber Act', label: 'ENISA / Cyber Act', rx: /(?<![\p{L}\p{N}])enisa(?![\p{L}\p{N}])|2019\/881|32019R0881|cybersecurity act|(?<![\p{L}\p{N}])eucc(?![\p{L}\p{N}])|certyfikacj.*cyberbezpieczeństw/iu },
      ],
      presetUids: ['eu:2022/0272/COD', 'eu:2021/0106/COD', 'eu:2020/0359/COD', 'eu:2020/0266/COD', 'wp:UC71', 'sejm:1955'],
      deadlines2027: [
        { d: '2027-04-03', tag: 'NIS2 / KSC', kind: 'Termin krajowy PL', t: 'KSC (wdrożenie NIS2): twardy termin wdrożenia zabezpieczeń, procedur i kontroli dostępu dla >70,5 tys. podmiotów w Wykazie KSC', u: 'https://www.biznes.gov.pl/pl/portal/005120' },
        { d: '2027-08-02', tag: 'AI Act', kind: 'Termin ustawowy UE', t: 'AI Act: pełna zgodność modeli GPAI wprowadzonych przed 2.08.2025 oraz obowiązki dla systemów wysokiego ryzyka z Zał. I (z zastrzeżeniem ew. korekt harmonogramu)', u: 'https://digital-strategy.ec.europa.eu/en/policies/guidelines-gpai-providers' },
        { d: '2027-12-11', tag: 'CRA', kind: 'Termin ustawowy UE', t: 'Cyber Resilience Act (2024/2847): pełne stosowanie wymagań cyberbezpieczeństwa, SBOM i oceny zgodności CE dla produktów z elementami cyfrowymi', u: 'https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:32024R2847' },
      ],
    },
    esg: {
      slug: 'esg',
      sector: 'esg',
      title: 'ESG & Energia',
      shortTitle: 'ESG & Energia',
      kicker: 'ESG & Energia · UE ↔ Polska',
      subtitle: 'Przepisy UE i Polski dla ESG i energii: CSRD/Omnibus, CSDDD, ETS/ETS2, RED III, EPBD i F-gazy.',
      tags: [
        { id: 'all', label: 'Wszystkie' },
        { id: 'CSRD / Omnibus', label: 'CSRD / Omnibus', rx: /(?<![\p{L}\p{N}])csrd(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])esrs(?![\p{L}\p{N}])|2021\/0104|32022L2464|2022\/2464|2025\/0045|32026L0470|2026\/470|2025\/0044|sprawozdawczości.*zrównoważonego rozwoju|sustainability reporting|(?<![\p{L}\p{N}])(?:UC14|UC93|UC136|UC155)(?![\p{L}\p{N}])/iu },
        { id: 'CSDDD', label: 'CSDDD', rx: /(?<![\p{L}\p{N}])(?:csddd|cs3d)(?![\p{L}\p{N}])|2022\/0051|32024L1760|2024\/1760|należytej staranności.*zrównoważonego rozwoju|sustainability due diligence/iu },
        { id: 'ETS / ETS2', label: 'ETS / ETS2', rx: /(?<![\p{L}\p{N}])ets\s?2?(?![\p{L}\p{N}])|2021\/0211|32023L0959|2023\/959|handlu uprawnieniami do emisji|emissions trading system|(?<![\p{L}\p{N}])UC39(?![\p{L}\p{N}])/iu },
        { id: 'RED III / OZE', label: 'RED III / OZE', rx: /(?<![\p{L}\p{N}])red\s?iii(?![\p{L}\p{N}])|2021\/0218|32023L2413|2023\/2413|2023\/0077|32024L1711|2024\/1711|odnawialnych źródeł energii|renewable energy|paliwa odnawialne|(?<![\p{L}\p{N}])(?:UC106|UC118|UC84)(?![\p{L}\p{N}])/iu },
        { id: 'EPBD / EED', label: 'EPBD / EED', rx: /(?<![\p{L}\p{N}])(?:epbd|eed)(?![\p{L}\p{N}])|2021\/0426|32024L1275|2024\/1275|2021\/0203|32023L1791|2023\/1791|2021\/0425|32024L1788|charakterystyki energetycznej budynków|energy performance of buildings|efektywności energetycznej|energy efficiency|(?<![\p{L}\p{N}])(?:UC178|UC174|UC77|UC121)(?![\p{L}\p{N}])/iu },
        { id: 'F-gazy', label: 'F-gazy', rx: /2022\/0099|32024R0573|2024\/573|fluorowanych gazów cieplarnianych|fluorinated greenhouse gases|f-gaz/iu },
      ],
      presetUids: ['eu:2025/0045/COD', 'eu:2021/0104/COD', 'eu:2022/0051/COD', 'eu:2021/0426/COD', 'eu:2021/0211/COD', 'eu:2021/0218/COD', 'eu:2022/0099/COD', 'sejm:3261'],
      deadlines2027: [
        { d: '2027-01-11', tag: 'ETS / ETS2', kind: 'Konsultacje KE', t: 'Koniec konsultacji KE: ETS2 — uproszczone metody weryfikacji dla podmiotów o niskim poziomie emisji', u: 'https://ec.europa.eu/info/law/better-regulation/have-your-say/initiatives/19792_pl' },
        { d: '2027-01-28', tag: 'RED III / OZE', kind: 'Konsultacje KE', t: 'Koniec konsultacji KE: Paliwa odnawialne — systemy certyfikacji w zakresie zrównoważonego rozwoju', u: 'https://ec.europa.eu/info/law/better-regulation/have-your-say/initiatives/14364_pl' },
        { d: '2027-02-01', tag: 'RED III / OZE', kind: 'Konsultacje KE', t: 'Koniec konsultacji KE: Paliwa odnawialne pochodzenia niebiologicznego (RFNBO) — kryteria produkcji', u: 'https://ec.europa.eu/info/law/better-regulation/have-your-say/initiatives/19592_pl' },
        { d: '2027-03-19', tag: 'CSRD / Omnibus', kind: 'Termin ustawowy UE', t: 'Dyrektywa Omnibus I (UE) 2026/470: termin transpozycji uproszczeń CSRD i CSDDD w państwach członkowskich (PL: Druk 3261 podpisany 22.12.2026)', u: 'https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:32026L0470' },
        { d: '2028-07-26', tag: 'CSDDD', kind: 'Termin ustawowy UE', t: 'Dyrektywa CSDDD (UE) 2024/1760: termin transpozycji przepisów o należytej staranności w łańcuchu wartości (po zmianach Omnibus I)', u: 'https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:32024L1760' },
      ],
    },
    finanse: {
      slug: 'finanse',
      sector: 'finance',
      title: 'Finanse & Płatności',
      shortTitle: 'Finanse & Płatności',
      kicker: 'Finanse & Płatności · UE ↔ Polska',
      subtitle: 'Przepisy UE i Polski dla banków, fintechów i krypto: MiCA, AML/AMLA, PSD3/PSR, CRR3/CRD6, FiDA i DORA.',
      tags: [
        { id: 'all', label: 'Wszystkie' },
        { id: 'MiCA', label: 'MiCA', rx: /(?<![\p{L}\p{N}])micar?(?![\p{L}\p{N}])|2020\/0265|32023R1114|2023\/1114|kryptoaktyw|markets in crypto-assets|(?<![\p{L}\p{N}])(?:UC2|UC131|UC152)(?![\p{L}\p{N}])/iu },
        { id: 'AML / AMLA', label: 'AML / AMLA', rx: /(?<![\p{L}\p{N}])(?:amlr|amla|amld6|6amld)(?![\p{L}\p{N}])|2021\/0239|2021\/0240|2021\/0250|32024R1624|32024R1620|32024L1640|2024\/1624|2024\/1620|2024\/1640|przeciwdziałani.*praniu pieniędzy|anti-money laundering|(?<![\p{L}\p{N}])UC75(?![\p{L}\p{N}])/iu },
        { id: 'PSD3 / PSR', label: 'PSD3 / PSR', rx: /(?<![\p{L}\p{N}])(?:psd3|psr)(?![\p{L}\p{N}])|2023\/0209|2023\/0210|2022\/0341|32024R0886|2024\/886|usług płatniczych|payment services|płatności natychmiastowych|instant credit transfers|(?<![\p{L}\p{N}])UC65(?![\p{L}\p{N}])/iu },
        { id: 'CRR3 / CRD6', label: 'CRR3 / CRD6', rx: /(?<![\p{L}\p{N}])(?:crr3|crd6|basel iii)(?![\p{L}\p{N}])|2021\/0342|2021\/0341|32024R1623|32024L1619|2024\/1623|2024\/1619|(?<![\p{L}\p{N}])UC96(?![\p{L}\p{N}])/iu },
        { id: 'FiDA / RIS', label: 'FiDA / RIS', rx: /(?<![\p{L}\p{N}])fida(?![\p{L}\p{N}])|2023\/0205|2023\/0167|open finance|dostępu do danych finansowych|financial data access|retail investment/iu },
        { id: 'DORA', label: 'DORA', rx: /(?<![\p{L}\p{N}])dora(?![\p{L}\p{N}])|2022\/2554|32022R2554|2020\/0266|operacyjnej odporności cyfrowej|(?<![\p{L}\p{N}])UC11(?![\p{L}\p{N}])/iu },
      ],
      presetUids: ['eu:2020/0265/COD', 'eu:2021/0239/COD', 'eu:2021/0240/COD', 'eu:2023/0209/COD', 'eu:2023/0210/COD', 'eu:2021/0342/COD', 'eu:2020/0266/COD', 'sejm:3163'],
      deadlines2027: [
        { d: '2027-01-11', tag: 'CRR3 / CRD6', kind: 'Termin ustawowy UE', t: 'CRD6 (UE) 2024/1619: termin stosowania nowych wymogów nadzorczych dla oddziałów banków z państw trzecich (PL: wdrożenie Dz.U. 2026 poz. 1206)', u: 'https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:32024L1619' },
        { d: '2027-07-10', tag: 'AML / AMLA', kind: 'Termin ustawowy UE', t: 'Pakiet AML: start bezpośredniego stosowania rozporządzenia AMLR (UE) 2024/1624 oraz główny termin transpozycji dyrektywy AMLD6 (UE) 2024/1640', u: 'https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:32024R1624' },
        { d: '2029-07-10', tag: 'AML / AMLA', kind: 'Termin ustawowy UE', t: 'AMLR (UE) 2024/1624: rozszerzenie bezpośrednich obowiązków AML m.in. na profesjonalne kluby i agentów sportowych', u: 'https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:32024R1624' },
      ],
    },
  };

  const RADAR_ORDER = ['przemysl', 'cyber', 'esg', 'finanse'];
  const RADAR_CONCEPT_MAP = {
    przemysl: { ppwr: 'PPWR / ROP', cea: 'PPWR / ROP', kaucja: 'PPWR / ROP', cbam: 'CBAM', espr: 'ESPR', eudr: 'EUDR', baterie: 'Baterie', reach: 'REACH / CLP', clp: 'REACH / CLP' },
    cyber: { cra: 'CRA', ai_act: 'AI Act', nis2: 'NIS2 / KSC', dora: 'DORA' },
    esg: { csrd: 'CSRD / Omnibus', csddd: 'CSDDD', ets: 'ETS / ETS2', red3: 'RED III / OZE', epbd: 'EPBD / EED', fgazy: 'F-gazy' },
    finanse: { mica: 'MiCA', aml: 'AML / AMLA', psd3: 'PSD3 / PSR', crr3: 'CRR3 / CRD6', fida: 'FiDA / RIS', dora: 'DORA' },
  };

  const radarDataCache = new Map();
  function getRadarData(slug) {
    const cfg = RADAR_DEFS[slug] || RADAR_DEFS.przemysl;
    if (radarDataCache.has(cfg.slug)) return radarDataCache.get(cfg.slug);
    const tagDefs = cfg.tags.filter(t => t.id !== 'all');
    const conceptMap = RADAR_CONCEPT_MAP[cfg.slug] || {};
    const matchTags = (text) => {
      const matched = [];
      for (const td of tagDefs) if (td.rx.test(text)) matched.push(td.id);
      return matched;
    };

    const items = [];
    for (const it of ALL) {
      if (it.kind === 'min' || it.kind === 'guid' || it.kind === 'hys') continue;
      const isPl = it.kind === 'wp' || it.kind === 'sejm';
      // Exclude non-binding Sejm appeals/reports from sectoral Polish legislative tracks
      if (it.kind === 'sejm' && !polishActKind(it.raw).isBill) continue;
      const blob = it.kind === 'sec'
        ? `${it.code} ${it.raw.cm || ''} ${it.title} ${it.titleEn || ''} ${it.raw.base || ''} ${it.raw.bTitle || ''}`
        : (isPl
          ? `${it.code} ${it.title} ${it.raw.wp || ''} ${(it.raw.eu || []).join(' ')} ${it.raw.g || ''} ${it.raw.sn?.desc || ''}`
          : `${it.code} ${it.raw.com || ''} ${it.title} ${it.titleEn || ''}`);
      // Exclude horizontal Public Procurement Act (2026/0265/COD) & known Polish false positives
      if (/\b2026\/0265\/COD\b|Public Procurement Act|on public contracts and concessions/i.test(blob)) continue;
      if (isPl && PL_SECTOR_EXCL.test(`${it.code} ${it.title}`)) continue;
      // Unconditionally exclude EHDS (Reg. 2025/327, Committee C131500) from Cyber radar
      if (cfg.slug === 'cyber' && /2025\/327|32025R0327|2022\/0140\/COD|\bC131500\b|HealthData@EU|MyHealth@EU|European Health Data Space|europejskiej przestrzeni danych dotyczących zdrowia/i.test(blob)) continue;
      const rTags = matchTags(blob);
      if (it.conceptIds) {
        for (const cid of it.conceptIds) {
          const mappedTag = conceptMap[cid];
          if (mappedTag && !rTags.includes(mappedTag)) rTags.push(mappedTag);
        }
      }
      if (rTags.length) {
        items.push({
          ...it,
          title: cleanWorkTitle(it.title),
          rTag: rTags[0],
          rTags,
          isNoise: isIndividualNoise(blob, it.code),
        });
      }
    }

    const euTech = items.filter(i => i.kind === 'sec' || i.kind === 'eu');
    const plBills = items.filter(i => i.kind === 'wp' || i.kind === 'sejm');
    const ministerial = (D.ministerial || []).filter(m => m.sector === cfg.sector);
    // Allow cross-sector guidance (e.g. DORA guidelines visible in both Cyber & Finanse, ENISA in Cyber)
    const guidance = (D.guidance || []).filter(g => g.sector === cfg.sector || matchTags(`${g.org || ''} ${g.tag || ''} ${g.t || ''}`).length > 0);
    const signals = (D.signals || []).filter(s => s.sector === cfg.sector);
    const changelog = (D.changelog || [])
      .filter(c => c.sector === cfg.sector && !/\b2026\/0265\/COD\b/i.test(`${c.code} ${c.t}`) && !((c.uid?.startsWith('wp:') || c.uid?.startsWith('sejm:')) && PL_SECTOR_EXCL.test(`${c.code} ${c.t}`)))
      .map(c => {
        const cleanT = cleanWorkTitle(c.t);
        const derivedTags = Array.isArray(c.tags) && c.tags.length ? c.tags : (c.tag ? [c.tag] : []);
        const noise = !!(c.noise || isIndividualNoise(`${c.code} ${cleanT} ${c.changeLabel || ''}`, c.code));
        return { ...c, t: cleanT, tags: derivedTags, tag: derivedTags[0] || c.tag, noise };
      });

    // Merge strictly OPEN (>= TODAY) HYS consultations matching this sector with curated verified 2027 deadlines
    const openCons = (D.openConsultations || [])
      .filter(o => o.end && o.end >= TODAY)
      .map(o => { const ts = matchTags(`${o.t} ${o.dg || ''}`); return { ...o, rTag: ts[0] || '', rTags: ts }; })
      .filter(o => o.rTag);
    const seenDl = new Set();
    const deadlines = [
      ...cfg.deadlines2027,
      ...openCons.map(o => ({ d: o.end, tag: o.rTag, kind: 'Konsultacje KE', t: `Koniec konsultacji KE: ${o.t}`, u: o.u })),
    ].filter(x => {
      if (!x.d || x.d < TODAY) return false;
      const k = `${x.d}|${x.u}`;
      return !seenDl.has(k) && seenDl.add(k);
    }).sort((a, b) => a.d.localeCompare(b.d));

    const harmonisedStds = ALL
      .filter(it => it.isHarmonisedStd && Array.isArray(it.stdSectors) && it.stdSectors.includes(cfg.slug))
      .map(it => ({ ...it, title: cleanWorkTitle(it.title) }))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const out = { cfg, items, euTech, plBills, ministerial, guidance, signals, changelog, deadlines, openCons, harmonisedStds };
    radarDataCache.set(cfg.slug, out);
    return out;
  }

  function renderAlertFormHTML(scopeLabel, formId) {
    const inpId = `${formId}-email`;
    const opName = CFG.operator?.name || 'Jakub Kaczmara (Signa)';
    return `<div class="alert-card">
      <h3>Alerty e-mail</h3>
      <p class="xs muted" style="margin:0 0 10px;line-height:1.45">Powiadomienia o zmianach i terminach: <b>${esc(scopeLabel)}</b>.</p>
      <form id="${esc(formId)}" onsubmit="event.preventDefault();window.__submitAlert(this,'${esc(scopeLabel)}')">
        <label class="field-label" for="${esc(inpId)}">Adres e-mail</label>
        <input id="${esc(inpId)}" class="field-input" type="email" required placeholder="imie@firma.pl" autocomplete="email">
        <label class="alert-check">
          <input type="checkbox" required>
          <span>Wyrażam zgodę na otrzymywanie alertów i kontakt e-mail od ${esc(opName)} (zgoda dobrowolna, art. 398 PKE · <a class="ext-link" href="#/zrodla?sekcja=rodo">RODO</a>).</span>
        </label>
        <button type="submit" class="btn dark sm" style="width:100%">Zapisz</button>
        <p class="alert-msg xs mt-2 hide" style="margin-bottom:0;line-height:1.45"></p>
      </form>
    </div>`;
  }

  function vRadar(slugRaw, qStr) {
    const slug = RADAR_DEFS[slugRaw] ? slugRaw : 'przemysl';
    const qsParams = new URLSearchParams(qStr || '');
    const openSigId = qsParams.get('sig') || '';
    const rd = getRadarData(slug);
    const { cfg, euTech, plBills, ministerial, guidance, signals, changelog, deadlines, harmonisedStds = [] } = rd;
    const isCyber = slug === 'cyber';
    const hasStdsTab = harmonisedStds.length > 0;
    let activeTag = 'all';
    const initTabParam = (qsParams.get('tab') || '').toLowerCase();
    let activeTab = (initTabParam === 'normy' && hasStdsTab) ? 'stds' : (['changes', 'eu', 'pl'].includes(initTabParam) ? initTabParam : 'changes');
    const daysByTab = { changes: 90, eu: 0, pl: 0, stds: 0 };
    let showNoise = false;
    let openOnly = false;
    let stdQuery = '';
    const limits = { changes: 12, eu: 12, pl: 12, min: 10, stds: 12 };

    window.__radarPreset = cfg.presetUids;
    window.__radarJump = id => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const daysAgo = iso => {
      if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return 9999;
      return Math.round((new Date(TODAY + 'T00:00:00Z') - new Date(iso.slice(0, 10) + 'T00:00:00Z')) / 86400000);
    };
    const withinDays = (iso, dLim) => !dLim || daysAgo(iso) <= dLim;

    const dedupChanges = list => {
      const seen = new Set();
      return list.filter(c => {
        const k = c.href || c.code || c.t;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    };

    function filterTag(list, getTags, getText) {
      if (activeTag === 'all') return list;
      const td = cfg.tags.find(t => t.id === activeTag);
      return list.filter(x => {
        const ts = getTags(x);
        if (Array.isArray(ts) ? ts.includes(activeTag) : ts === activeTag) return true;
        return !!(td?.rx && td.rx.test(getText(x)));
      });
    }

    function renderTagsHtml(tags, cls = '') {
      const arr = [...new Set((Array.isArray(tags) ? tags : [tags]).filter(Boolean))];
      return arr.map(t => `<span class="ltag ${cls}">${esc(t)}</span>`).join('');
    }

    function getScopedState() {
      const sigScoped = filterTag(signals, s => [s.tag], s => `${s.tag} ${s.title} ${s.summary}`);
      const dlScoped = filterTag(deadlines, x => [x.tag], x => `${x.tag} ${x.t}`);
      const chAll = dedupChanges(
        filterTag(changelog, c => c.tags || [c.tag], c => `${(c.tags || []).join(' ')} ${c.code} ${c.t} ${c.changeLabel}`)
          .filter(c => withinDays(c.d, daysByTab.changes))
      );
      const chNoiseCount = chAll.filter(c => c.noise).length;
      const chVis = showNoise ? chAll : chAll.filter(c => !c.noise);

      const euAll = filterTag(euTech, x => x.rTags || [x.rTag], x => `${(x.rTags || [x.rTag]).join(' ')} ${x.code} ${x.title} ${x.raw.base || ''}`)
        .filter(x => withinDays(x.date, daysByTab.eu))
        .filter(x => !openOnly || x.open);
      const euNoiseCount = euAll.filter(x => x.isNoise).length;
      const euVis = showNoise ? euAll : euAll.filter(x => !x.isNoise);
      const guidVis = filterTag(guidance, g => [g.tag], g => `${g.tag} ${g.org} ${g.t}`)
        .filter(g => withinDays(g.d, daysByTab.eu));

      const plRaw = filterTag(plBills, x => x.rTags || [x.rTag], x => `${(x.rTags || [x.rTag]).join(' ')} ${x.code} ${x.title}`)
        .filter(x => withinDays(x.date, daysByTab.pl))
        .filter(x => !openOnly || x.open);
      const sejmInPl = new Set(plRaw.filter(x => x.kind === 'sejm').map(x => x.raw?.n).filter(Boolean));
      const plVis = plRaw.filter(x => !(x.kind === 'wp' && x.raw?.sj && sejmInPl.has(x.raw.sj)));
      const minVis = (activeTag === 'all' ? ministerial : filterTag(ministerial, m => [m.org], m => `${m.org} ${m.code} ${m.t}`))
        .filter(m => withinDays(m.d, daysByTab.pl))
        .filter(m => !openOnly || m.kind !== 'ordinance');

      const stdTagBase = activeTag === 'all'
        ? harmonisedStds
        : filterTag(harmonisedStds, x => [x.stdArea], x => `${x.stdArea} ${x.code} ${x.title} ${x.raw?.base || ''} ${(x.stds || []).join(' ')}`);
      const stdScoped = stdTagBase.length ? stdTagBase : (activeTag === 'all' ? harmonisedStds : []);
      const stdTerms = norm(stdQuery).split(/\s+/).filter(Boolean);
      const stdVis = stdScoped
        .filter(x => withinDays(x.date, daysByTab.stds))
        .filter(x => !stdTerms.length || stdTerms.every(t => x.hayPl.includes(t) || x.hayEn.includes(t)));

      return { sigScoped, dlScoped, chVis, chNoiseCount, euVis, euNoiseCount, guidVis, plVis, minVis, stdVis };
    }

    function buildSignalsHtml(sc) {
      if (sc.sigScoped.length) return renderRadarSignalsV2(sc.sigScoped, openSigId);
      const tagLbl = cfg.tags.find(t => t.id === activeTag)?.label || activeTag;
      return `<div class="box subtle small muted">Brak pilnych sygnałów dla filtra „${esc(tagLbl)}”.</div>`;
    }

    function buildDeadlinesHtml(sc) {
      if (!sc.dlScoped.length) {
        const tagLbl = cfg.tags.find(t => t.id === activeTag)?.label || activeTag;
        return `<div class="box subtle small muted">Brak nadchodzących terminów dla filtra „${esc(tagLbl)}”.</div>`;
      }
      return `<div class="ed-dl-list">${sc.dlScoped.map(dl => {
        const left = diffDays(TODAY, dl.d);
        const badge = left === 0 ? 'dziś' : (left === 1 ? 'jutro' : (left <= 45 ? `za ${left} dni` : `za ${Math.round(left / 30)} mies.`));
        const cdCls = left <= 14 ? 'urgent' : (left <= 30 ? 'warn' : '');
        return `<a class="ed-dl-row" href="${esc(dl.u)}" title="${esc(dl.t)}" target="_blank" rel="noopener">
          <div class="ed-dl-date">
            <strong>${fmt(dl.d)}</strong>
            <span class="ed-dl-cd ${cdCls}">${esc(badge)}</span>
          </div>
          <span class="ed-dl-tag">${esc(dl.tag)}</span>
          <div class="ed-dl-title">${esc(dl.t)} ${ICO_EXT}</div>
        </a>`;
      }).join('')}</div>`;
    }

    function renderPeriodSubbar(curDays, countText, opts = {}) {
      const { showNoiseControl = false, noiseCount = 0, showOpenControl = false } = opts;
      const periods = [
        { d: 7, l: '7 dni' },
        { d: 30, l: '30 dni' },
        { d: 90, l: '90 dni' },
        { d: 0, l: 'Wszystkie' },
      ];
      const noiseDis = noiseCount === 0;
      return `<div class="radar-subbar">
        <div class="seg-group" role="group" aria-label="Zakres czasu">
          ${periods.map(p => `<button type="button" class="seg-btn ${curDays === p.d ? 'on' : ''}" data-days="${p.d}">${p.l}</button>`).join('')}
        </div>
        <div class="radar-subbar-right">
          ${showOpenControl ? `<label class="noise-toggle">
            <input type="checkbox" id="radar-open-toggle" ${openOnly ? 'checked' : ''}>
            <span>Tylko w toku</span>
          </label>` : ''}
          ${showNoiseControl ? `<label class="noise-toggle ${noiseDis ? 'is-disabled' : ''}" ${noiseDis ? 'title="Brak decyzji indywidualnych w bieżącym filtrze"' : ''}>
            <input type="checkbox" id="radar-noise-toggle" ${showNoise ? 'checked' : ''} ${noiseDis ? 'disabled' : ''}>
            <span>Decyzje indywidualne (${noiseCount})</span>
          </label>` : ''}
          <span class="mono xs muted">${countText}</span>
        </div>
      </div>`;
    }

    function buildFeedHtml(sc) {
      if (activeTab === 'changes') {
        const shown = sc.chVis.slice(0, limits.changes);
        const curD = daysByTab.changes;
        return `${renderPeriodSubbar(curD, plPlural(sc.chVis.length, 'zmiana', 'zmiany', 'zmian'), { showNoiseControl: true, noiseCount: sc.chNoiseCount })}
        ${shown.length ? `<div class="list-panel">
          ${shown.map(c => {
            const tagCls = c.changeType === 'revision' ? 'rev' : (c.changeType === 'published' ? 'pub' : (isCyber ? 'eu' : ''));
            const watchBtn = c.uid ? `<button type="button" class="btn sm ${isWatched(c.uid) ? 'dark' : ''}" data-w="${esc(c.uid)}" onclick="window.__toggleWatch('${esc(c.uid)}')">${isWatched(c.uid) ? 'Obserwujesz ✓' : 'Obserwuj'}</button>` : '';
            return `<div class="lrow">
              <div class="lrow-main">
                <a class="lrow-title" href="${esc(c.href)}" title="${esc(c.t)}" ${c.ext ? 'target="_blank" rel="noopener"' : ''}>${esc(c.t)}${c.ext ? ' ' + ICO_EXT : ''}</a>
                <div class="lrow-meta">
                  ${renderTagsHtml(c.tags || [c.tag], tagCls)}
                  <span class="mono">${fmt(c.d)}</span>
                  <span>·</span><span class="mono">${esc(c.code)}</span>
                  <span>·</span><span>${esc(c.changeLabel)}</span>
                </div>
              </div>
              ${watchBtn ? `<div class="lrow-act">${watchBtn}</div>` : ''}
            </div>`;
          }).join('')}
          ${sc.chVis.length > shown.length ? `<button type="button" class="list-foot-btn" data-more="changes">Pokaż więcej zmian (wyświetlono ${shown.length} z ${sc.chVis.length})</button>` : ''}
        </div>` : `<div class="box subtle small muted">Brak zmian${curD ? ` w ostatnich ${curD} dniach` : ''} dla wybranego filtra.${sc.chNoiseCount ? ' Możesz włączyć powyżej decyzje indywidualne lub wybrać zakres „Wszystkie”.' : ' Wybierz szerszy zakres czasu powyżej.'}</div>`}`;
      }

      if (activeTab === 'eu') {
        const shownActs = sc.euVis.slice(0, limits.eu);
        const curD = daysByTab.eu;
        const cntTxt = `${plPlural(sc.euVis.length, 'akt', 'akty', 'aktów')}${sc.guidVis.length ? ` + ${plPlural(sc.guidVis.length, 'wytyczna', 'wytyczne', 'wytycznych')}` : ''}`;
        return `${renderPeriodSubbar(curD, cntTxt, { showNoiseControl: true, noiseCount: sc.euNoiseCount, showOpenControl: true })}
        <div class="${sc.guidVis.length ? 'mb-3' : ''}">
          <div class="feed-col-head" style="margin-bottom:8px"><h3>Akty UE</h3><span class="mono xs muted">${sc.euVis.length}</span></div>
          ${shownActs.length ? `<div class="list-panel">
            ${shownActs.map(it => {
              const revN = it.raw?.revs?.length || 0;
              const annN = it.raw?.annexes?.length || 0;
              const stdPills = it.isHarmonisedStd && it.stds?.length ? renderStdPillsHtml(it.stds, it.raw?.stdTotal, [], 4) : '';
              return `<div class="lrow">
                <div class="lrow-main">
                  <a class="lrow-title" href="${it.href}" title="${esc(it.title)}">${esc(it.title)}</a>
                  ${stdPills}
                  <div class="lrow-meta">
                    ${renderTagsHtml(it.rTags || [it.rTag], isCyber ? 'eu' : '')}
                    <span class="mono">${esc(it.code)}</span>
                    ${it.date ? `<span>·</span><span class="mono">${fmt(it.date)}</span>` : ''}
                    <span>·</span><span>${esc(it.stTxt)}</span>
                    ${revN > 1 ? `<span class="ltag rev">${plPlural(revN, 'rewizja', 'rewizje', 'rewizji')}</span>` : ''}
                    ${annN ? `<span class="ltag">${annN} zał.</span>` : ''}
                  </div>
                </div>
                <div class="lrow-act"><button type="button" class="btn sm ${isWatched(it.uid) ? 'dark' : ''}" data-w="${esc(it.uid)}" onclick="window.__toggleWatch('${esc(it.uid)}')">${isWatched(it.uid) ? 'Obserwujesz ✓' : 'Obserwuj'}</button></div>
              </div>`;
            }).join('')}
            ${sc.euVis.length > shownActs.length ? `<button type="button" class="list-foot-btn" data-more="eu">Pokaż więcej aktów (wyświetlono ${shownActs.length} z ${sc.euVis.length})</button>` : ''}
          </div>` : `<div class="box subtle small muted">Brak aktów UE${openOnly ? ' w toku' : ''}${curD ? ` z ostatnich ${curD} dni` : ''} dla tego filtra.${(curD || openOnly) ? ' Zmień zakres czasu lub odznacz „Tylko w toku”.' : ''}</div>`}
        </div>
        ${sc.guidVis.length ? `<div>
          <div class="feed-col-head" style="margin-bottom:8px"><h3>Wytyczne i portale UE</h3><span class="mono xs muted">${sc.guidVis.length}</span></div>
          <div class="list-panel">${sc.guidVis.map(g => `<div class="lrow">
            <div class="lrow-main">
              <a class="lrow-title" href="#/wytyczne/${encodeURIComponent(g.id)}" title="${esc(g.t)}">${esc(g.t)}</a>
              <div class="lrow-meta"><span class="ltag eu">${esc(g.org)}</span><span>${esc(g.tag)}</span>${g.d ? `<span>·</span><span class="mono">${fmt(g.d)}</span>` : ''}</div>
            </div>
            <div class="lrow-act"><a class="btn sm" href="${esc(g.u)}" target="_blank" rel="noopener">Otwórz ${ICO_EXT}</a></div>
          </div>`).join('')}</div>
        </div>` : ''}`;
      }

      if (activeTab === 'stds') {
        const curD = daysByTab.stds;
        const stdRowsHtml = buildStdListHtml(sc);
        const totalCodes = sc.stdVis.reduce((sum, x) => sum + Math.max(x.stds?.length || 0, Number(x.raw?.stdTotal) || 0), 0);
        const cntTxt = `${plPlural(sc.stdVis.length, 'decyzja', 'decyzje', 'decyzji')}${totalCodes ? ` · ${totalCodes.toLocaleString('pl-PL')} norm` : ''}`;
        return `${renderPeriodSubbar(curD, cntTxt, {})}
        <div class="std-filter-bar radar-std-bar">
          <input type="search" id="radar-std-q" class="field-input" value="${esc(stdQuery)}" placeholder="${isCyber ? 'Filtruj normę lub obszar: EN 18031, EN 18286, AI Act, RED, 301 489…' : 'Filtruj normę lub obszar: ISO 13849, EN 18060, maszyny, baterie, ATEX, LVD…'}">
          <button type="button" id="radar-std-clr" class="btn sm ${stdQuery.trim() ? '' : 'hide'}">Wyczyść</button>
          <a class="btn sm" href="#/projekty?type=hstd">Wszystkie normy UE →</a>
        </div>
        <div id="radar-std-list">${stdRowsHtml}</div>
        <p class="std-legal-note">Wykaz urzędowy sygnatur z Dziennika Urzędowego UE (art. 10 ust. 6 rozp. 1025/2012). Pełne treści norm technicznych chronione są prawem autorskim i dystrybuowane przez PKN oraz CEN/CENELEC/ETSI.</p>`;
      }

      const shownBills = sc.plVis.slice(0, limits.pl);
      const shownMins = sc.minVis.slice(0, limits.min);
      const curD = daysByTab.pl;
      const plCntTxt = `${plPlural(sc.plVis.length, 'ustawa', 'ustawy', 'ustaw')}${sc.minVis.length ? ` + ${plPlural(sc.minVis.length, 'rozp.', 'rozp.', 'rozp.')}` : ''}`;
      return `${renderPeriodSubbar(curD, plCntTxt, { showOpenControl: true })}
      <div class="mb-3">
        <div class="feed-col-head" style="margin-bottom:8px"><h3>Ustawy (RM · Sejm)</h3><span class="mono xs muted">${sc.plVis.length}</span></div>
        ${shownBills.length ? `<div class="list-panel">
          ${shownBills.map(it => {
            const linkedWpCode = it.kind === 'sejm' && it.raw?.wp ? ` (${it.raw.wp})` : '';
            return `<div class="lrow">
              <div class="lrow-main">
                <a class="lrow-title" href="${it.href}" title="${esc(it.title)}">${esc(it.title)}</a>
                <div class="lrow-meta">
                  ${renderTagsHtml(it.rTags || [it.rTag])}
                  <span class="mono">${it.kind === 'wp' ? 'Wykaz RM' : 'Sejm RP'} · ${esc(it.code)}${esc(linkedWpCode)}</span>
                  ${it.date ? `<span>·</span><span class="mono">${fmt(it.date)}</span>` : ''}
                  <span>·</span><span>${esc(it.stTxt)}</span>
                </div>
              </div>
              <div class="lrow-act"><button type="button" class="btn sm ${isWatched(it.uid) ? 'dark' : ''}" data-w="${esc(it.uid)}" onclick="window.__toggleWatch('${esc(it.uid)}')">${isWatched(it.uid) ? 'Obserwujesz ✓' : 'Obserwuj'}</button></div>
            </div>`;
          }).join('')}
          ${sc.plVis.length > shownBills.length ? `<button type="button" class="list-foot-btn" data-more="pl">Pokaż więcej ustaw (wyświetlono ${shownBills.length} z ${sc.plVis.length})</button>` : ''}
        </div>` : `<div class="box subtle small muted">Brak projektów ustaw${openOnly ? ' w toku' : ''}${curD ? ` z ostatnich ${curD} dni` : ''} dla tego filtra.${(curD || openOnly) ? ' Zmień zakres czasu lub odznacz „Tylko w toku”.' : ''}</div>`}
      </div>
      <div>
        <div class="feed-col-head" style="margin-bottom:8px"><h3>Rozporządzenia ministerialne</h3><span class="mono xs muted">${sc.minVis.length}</span></div>
        ${shownMins.length ? `<div class="list-panel">
          ${shownMins.map(m => {
            const mUid = 'min:' + m.id;
            const mTitle = cleanWorkTitle(m.t);
            return `<div class="lrow">
              <div class="lrow-main">
                <a class="lrow-title" href="#/min/${encodeURIComponent(m.id)}" title="${esc(mTitle)}">${esc(mTitle)}</a>
                <div class="lrow-meta">
                  <span class="ltag ${m.kind === 'ordinance' ? 'pub' : 'rev'}">${esc(m.org)}</span>
                  <span class="mono">${esc(m.code)}</span>
                  ${m.d ? `<span>·</span><span class="mono">${fmt(m.d)}</span>` : ''}
                  <span>·</span><span>${esc(m.st)}</span>
                </div>
              </div>
              <div class="lrow-act">
                <button type="button" class="btn sm ${isWatched(mUid) ? 'dark' : ''}" data-w="${esc(mUid)}" onclick="window.__toggleWatch('${esc(mUid)}')">${isWatched(mUid) ? 'Obserwujesz ✓' : 'Obserwuj'}</button>
              </div>
            </div>`;
          }).join('')}
          ${sc.minVis.length > shownMins.length ? `<button type="button" class="list-foot-btn" data-more="min">Pokaż więcej rozporządzeń (wyświetlono ${shownMins.length} z ${sc.minVis.length})</button>` : ''}
        </div>` : `<div class="box subtle small muted">Brak rozporządzeń ministerialnych${openOnly ? ' w toku' : ''}${curD ? ` z ostatnich ${curD} dni` : ''} dla tego filtra.</div>`}
      </div>`;
    }

    function buildStdListHtml(sc) {
      const shownStds = sc.stdVis.slice(0, limits.stds);
      const terms = stdQuery.trim() ? stdQuery.trim().split(/\s+/).filter(Boolean) : [];
      if (!shownStds.length) {
        return `<div class="box subtle small muted">Brak decyzji ws. norm zharmonizowanych dla bieżącego filtra.${activeTag !== 'all' ? ' Kliknij „Wszystkie” powyżej, aby zobaczyć pełny wykaz norm sektora.' : ''}</div>`;
      }
      return `<div class="list-panel">
        ${shownStds.map(it => {
          const titleHtml = terms.length ? highlightMatch(it.title, terms) : esc(it.title);
          const pillsHtml = renderStdPillsHtml(it.stds, it.raw?.stdTotal, terms, 4);
          return `<div class="lrow">
            <div class="lrow-main">
              <a class="lrow-title" href="${it.href}" title="${esc(it.title)}">${titleHtml}</a>
              ${pillsHtml}
              <div class="lrow-meta">
                ${it.stdArea ? `<span class="ltag ${isCyber ? 'eu' : ''}">${esc(it.stdArea)}</span>` : ''}
                <span class="mono">${esc(it.code)}</span>
                ${it.date ? `<span>·</span><span class="mono">${fmt(it.date)}</span>` : ''}
                <span>·</span><span>Decyzja wykonawcza KE</span>
              </div>
            </div>
            <div class="lrow-act"><button type="button" class="btn sm ${isWatched(it.uid) ? 'dark' : ''}" data-w="${esc(it.uid)}" onclick="window.__toggleWatch('${esc(it.uid)}')">${isWatched(it.uid) ? 'Obserwujesz ✓' : 'Obserwuj'}</button></div>
          </div>`;
        }).join('')}
        ${sc.stdVis.length > shownStds.length ? `<button type="button" class="list-foot-btn" data-more="stds">Pokaż więcej decyzji (wyświetlono ${shownStds.length} z ${sc.stdVis.length})</button>` : ''}
      </div>`;
    }

    function bindMoreButtons() {
      const radarAreaLbl = ({ przemysl: 'Przemysł & Produkt', cyber: 'Cyber & AI', esg: 'ESG & Energia', finanse: 'Finanse' })[cfg.slug] || 'Cały serwis';
      $$('#radar-body [data-more]').forEach(b => b.addEventListener('click', () => {
        const key = b.dataset.more || 'changes';
        const loadMore = () => {
          if (Object.prototype.hasOwnProperty.call(limits, key)) limits[key] += 20;
          renderDynamic();
        };
        if (isAccessUnlocked()) { loadMore(); return; }
        const tagNote = activeTag && activeTag !== 'all' ? ` (pakiet: ${activeTag})` : '';
        window.__openContactModal({
          mode: 'access',
          source: `Radar ${cfg.shortTitle} — Pokaż więcej (${key})`,
          area: radarAreaLbl,
          note: `Interesuje mnie pełny dostęp do sektora ${cfg.shortTitle}${tagNote}.`,
          onUnlock: loadMore,
        });
      }));
    }

    function bindBodyControls() {
      $$('#radar-body [data-days]').forEach(b => b.addEventListener('click', () => {
        daysByTab[activeTab] = Number(b.dataset.days);
        limits.changes = 12; limits.eu = 12; limits.pl = 12; limits.min = 10; limits.stds = 12;
        renderDynamic();
      }));
      const nt = $('#radar-noise-toggle');
      if (nt) nt.addEventListener('change', () => {
        showNoise = nt.checked;
        limits.changes = 12; limits.eu = 12;
        renderDynamic();
      });
      const ot = $('#radar-open-toggle');
      if (ot) ot.addEventListener('change', () => {
        openOnly = ot.checked;
        limits.eu = 12; limits.pl = 12; limits.min = 10;
        renderDynamic();
      });
      const sq = $('#radar-std-q');
      const sqClr = $('#radar-std-clr');
      const updateStdListOnly = () => {
        const sc = getScopedState();
        const host = $('#radar-std-list');
        if (host) host.innerHTML = buildStdListHtml(sc);
        const tabStds = $('#radar-tabs [data-tab="stds"]');
        if (tabStds) tabStds.textContent = `Normy CE (${sc.stdVis.length})`;
        if (sqClr) sqClr.classList.toggle('hide', !stdQuery.trim());
        bindMoreButtons();
      };
      if (sq) sq.addEventListener('input', () => {
        stdQuery = sq.value;
        limits.stds = 12;
        updateStdListOnly();
      });
      if (sqClr) sqClr.addEventListener('click', () => {
        stdQuery = '';
        limits.stds = 12;
        if (sq) { sq.value = ''; sq.focus(); }
        updateStdListOnly();
      });
      bindMoreButtons();
    }

    function renderDynamic() {
      const sc = getScopedState();
      const sigHost = $('#radar-signals');
      const dlHost = $('#radar-deadlines');
      const dlCnt = $('#radar-dl-cnt');
      const bodyHost = $('#radar-body');
      if (sigHost) sigHost.innerHTML = buildSignalsHtml(sc);
      if (dlHost) dlHost.innerHTML = buildDeadlinesHtml(sc);
      if (dlCnt) dlCnt.textContent = plPlural(sc.dlScoped.length, 'termin', 'terminy', 'terminów');
      if (bodyHost) bodyHost.innerHTML = buildFeedHtml(sc);

      const tabCh = $('#radar-tabs [data-tab="changes"]');
      const tabEu = $('#radar-tabs [data-tab="eu"]');
      const tabPl = $('#radar-tabs [data-tab="pl"]');
      const tabStds = $('#radar-tabs [data-tab="stds"]');
      if (tabCh) tabCh.textContent = `Zmiany (${sc.chVis.length})`;
      if (tabEu) tabEu.textContent = `UE (${sc.euVis.length + sc.guidVis.length})`;
      if (tabPl) tabPl.textContent = `Polska (${sc.plVis.length + sc.minVis.length})`;
      if (tabStds) tabStds.textContent = `Normy CE (${sc.stdVis.length})`;

      bindBodyControls();
    }

    setTimeout(() => {
      $$('#radar-pills .rpill').forEach(b => b.addEventListener('click', () => {
        activeTag = b.dataset.tag;
        limits.changes = 12; limits.eu = 12; limits.pl = 12; limits.min = 10; limits.stds = 12;
        $$('#radar-pills .rpill').forEach(x => x.classList.toggle('on', x.dataset.tag === activeTag));
        renderDynamic();
      }));
      $$('#radar-tabs [data-tab]').forEach(b => b.addEventListener('click', () => {
        activeTab = b.dataset.tab;
        $$('#radar-tabs [data-tab]').forEach(x => x.classList.toggle('on', x.dataset.tab === activeTab));
        renderDynamic();
      }));
      bindBodyControls();
      if (openSigId) {
        const targetSig = $(`[data-sig-id="${CSS.escape(openSigId)}"]`);
        if (targetSig) targetSig.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 0);

    const initSc = getScopedState();
    const curIdx = RADAR_ORDER.indexOf(slug);
    const nextSlug = RADAR_ORDER[(curIdx + 1) % RADAR_ORDER.length];
    const nextCfg = RADAR_DEFS[nextSlug];
    const otherHref = `#/radar/${nextSlug}`;
    const otherLabel = `${nextCfg.shortTitle} →`;
    const opName = CFG.operator?.name || 'Jakub Kaczmara (Signa)';
    const packAllWatched = cfg.presetUids.length > 0 && cfg.presetUids.every(u => isWatched(u));

    return `<div class="view"><div class="ed-wrap">
      ${renderBreadcrumbs(
        [{ label: 'Start', href: '#/' }, { label: cfg.shortTitle }],
        `<a class="bc-right" href="${otherHref}">${otherLabel}</a>`
      )}

      <div class="ed-stack">
        <!-- HERO + SINGLE UNIFIED FILTER BAR -->
        <section class="ed-hero">
          <div class="ed-fresh">Aktualizacja: ${fmtFreshness()}</div>
          <div class="ed-hero-top">
            <h1>${esc(cfg.title)}</h1>
            <div class="radar-actions">
              <button type="button" class="btn sm" onclick="window.__radarJump('sec-alerts')">Alerty</button>
              <button type="button" class="btn sm ${packAllWatched ? 'dark' : ''}" id="radar-watch-pack" onclick="const n=window.__watchRadarPack();this.classList.add('dark');this.textContent=n?('Dodano +'+n+' ✓'):'Obserwujesz ✓'">${packAllWatched ? 'Obserwujesz ✓' : 'Obserwuj'}</button>
              <a class="btn dark sm" href="#/brief/${esc(slug)}">PDF</a>
            </div>
          </div>
          <p class="ed-hero-sub">${esc(cfg.subtitle)}</p>

          <div class="ed-filter-bar">
            <div class="pill-row" id="radar-pills" role="group" aria-label="Filtr regulacji">
              ${cfg.tags.map(t => `<button type="button" class="rpill ${isCyber ? 'cyber' : ''} ${activeTag === t.id ? 'on' : ''}" data-tag="${esc(t.id)}">${esc(t.label)}</button>`).join('')}
            </div>
            <nav class="ed-jumps" aria-label="Sekcje">
              <a href="javascript:void(0)" onclick="event.preventDefault();window.__radarJump('sec-signals')">Ważne</a>
              <a href="javascript:void(0)" onclick="event.preventDefault();window.__radarJump('sec-feed')">Przepisy</a>
              <a href="javascript:void(0)" onclick="event.preventDefault();window.__radarJump('sec-deadlines')">Terminy</a>
              <a href="javascript:void(0)" onclick="event.preventDefault();window.__radarJump('sec-alerts')">Pełny dostęp</a>
            </nav>
          </div>
        </section>

        <!-- WAŻNE TERAZ -->
        <section class="ed-sec" id="sec-signals">
          <div class="ed-sec-head">
            <div class="ed-sec-title"><h2>Ważne teraz</h2></div>
          </div>
          <div id="radar-signals">${buildSignalsHtml(initSc)}</div>
        </section>

        <!-- PRZEPISY (CORE WORKSPACE — ABOVE DEADLINES) -->
        <section class="ed-sec" id="sec-feed">
          <div class="ed-sec-head">
            <div class="ed-sec-title"><h2>Przepisy</h2></div>
            <div class="seg-group" id="radar-tabs" role="tablist" aria-label="Widok przepisów">
              <button type="button" class="seg-btn ${activeTab === 'changes' ? 'on' : ''}" data-tab="changes">Zmiany (${initSc.chVis.length})</button>
              <button type="button" class="seg-btn ${activeTab === 'eu' ? 'on' : ''}" data-tab="eu">UE (${initSc.euVis.length + initSc.guidVis.length})</button>
              <button type="button" class="seg-btn ${activeTab === 'pl' ? 'on' : ''}" data-tab="pl">Polska (${initSc.plVis.length + initSc.minVis.length})</button>
              ${hasStdsTab ? `<button type="button" class="seg-btn ${activeTab === 'stds' ? 'on' : ''}" data-tab="stds">Normy CE (${initSc.stdVis.length})</button>` : ''}
            </div>
          </div>
          <div id="radar-body">${buildFeedHtml(initSc)}</div>
        </section>

        <!-- NADCHODZĄCE TERMINY -->
        <section class="ed-sec" id="sec-deadlines">
          <div class="ed-sec-head">
            <div class="ed-sec-title"><h2>Nadchodzące terminy</h2></div>
            <span class="mono xs muted" id="radar-dl-cnt">${plPlural(initSc.dlScoped.length, 'termin', 'terminy', 'terminów')}</span>
          </div>
          <div id="radar-deadlines">${buildDeadlinesHtml(initSc)}</div>
        </section>

        <!-- KONTAKT I PEŁNY DOSTĘP -->
        <section class="ed-sec" id="sec-alerts">
          <div class="lead-card radar-lead-card">
            <div class="lead-copy">
              <div class="lead-eyebrow">Aby uzyskać pełny dostęp, wypełnij formularz</div>
              <h2>Zainteresowany?</h2>
              <p>Zostaw e-mail, jeśli chcesz dostawać alerty dla sektora <b>${esc(cfg.shortTitle)}</b>, przetestować platformę w zespole lub porozmawiać o wybranych regulacjach.</p>
              <a class="lead-about-link" href="#/o-nas">Poznaj twórców →</a>
            </div>
            <div class="lead-form-col">
              ${renderContactFormHtml({
                idPrefix: `radar-${cfg.slug}`,
                sourceLabel: `Radar: ${cfg.shortTitle}`,
                defaultArea: ({ przemysl: 'Przemysł & Produkt', cyber: 'Cyber & AI', esg: 'ESG & Energia', finanse: 'Finanse' })[cfg.slug] || 'Cały serwis',
                compact: true,
              })}
            </div>
          </div>
        </section>
      </div>
    </div></div>`;
  }

  function vBrief(scopeRaw, qStr) {
    const scope = (scopeRaw || 'watch').toLowerCase();
    const isRadar = Boolean(RADAR_DEFS[scope]);
    const baseDomain = CFG.domain || 'signaradar.pl';
    const contactMail = CFG.contactEmail || 'kontakt@signaradar.pl';
    const brandName = CFG.brand || 'Signa';
    const tagline = CFG.tagline || 'Radar Regulacji Unii Europejskiej i Polski';

    const cleanBriefTitle = (t, maxLen = 96) => {
      let s = cleanWorkTitle(t || '');
      s = s.replace(/^Wniosek\s+ROZPORZĄDZENIE\s+PARLAMENTU\s+EUROPEJSKIEGO\s+I\s+RADY\s+/i, 'Rozp. UE: ');
      s = s.replace(/^Wniosek\s+DYREKTYWA\s+PARLAMENTU\s+EUROPEJSKIEGO\s+I\s+RADY\s+/i, 'Dyrektywa UE: ');
      s = s.replace(/^Proposal\s+for\s+a\s+Regulation\s+of\s+the\s+European\s+Parliament\s+and\s+of\s+the\s+Council\s+/i, 'EU Reg. proposal: ');
      s = s.replace(/^Proposal\s+for\s+a\s+Directive\s+of\s+the\s+European\s+Parliament\s+and\s+of\s+the\s+Council\s+/i, 'EU Dir. proposal: ');
      s = s.replace(/^(?:Commission\s+Delegated\s+Regulation\s*[-–—:]?\s*)+/i, 'Delegated Reg.: ');
      s = s.replace(/^(?:Commission\s+Implementing\s+Regulation\s*[-–—:]?\s*)+/i, 'Implementing Reg.: ');
      s = s.replace(/^Rozporządzenie\s+wykonawcze\s+Komisji\s+/i, 'Rozp. wyk. KE ');
      s = s.replace(/^Rozporządzenie\s+delegowane\s+Komisji\s+/i, 'Rozp. del. KE ');
      s = s.replace(/^Rządowy\s+projekt\s+ustawy\s+o\s+zmianie\s+/i, 'Projekt nowelizacji: ');
      s = s.replace(/^Projekt\s+ustawy\s+o\s+zmianie\s+/i, 'Projekt nowelizacji: ');
      s = s.charAt(0).toUpperCase() + s.slice(1);
      if (s.length <= maxLen) return s;
      const cut = s.slice(0, maxLen).replace(/\s+\S*$/, '').replace(/[,;:\-–—]+$/, '').trim();
      return cut + '…';
    };

    const fmtCountdown = iso => {
      const left = diffDays(TODAY, iso);
      const cls = left <= 14 ? 'urgent' : (left <= 45 ? 'warn' : 'ok');
      const txt = left <= 0 ? 'dziś' : (left === 1 ? 'jutro' : (left <= 60 ? `za ${left} dni` : `za ${Math.round(left / 30)} mies.`));
      return `<span class="bp-cd ${cls}">${txt}</span>`;
    };

    const sevLabel = sev => sev === 'critical' ? 'Pilne' : (sev === 'warn' ? 'Uwaga' : 'Info');

    const quarterOf = iso => {
      if (!iso || !/^\d{4}-\d{2}/.test(iso)) return 'Bez daty';
      const yr = Number(iso.slice(0, 4));
      const mo = Number(iso.slice(5, 7));
      if (yr >= 2028) return `${yr} i później`;
      const q = Math.ceil(mo / 3);
      const roman = ['I', 'II', 'III', 'IV'][q - 1] || 'I';
      return `${roman} kwartał ${yr}`;
    };

    const renderPageHeader = (docTitle, sectionName) => `<div class="bp-run-head">
      <div class="bp-run-brand">${SIGNA_LOGO_SVG}<span><b>${esc(brandName)}</b> · ${esc(docTitle)}</span></div>
      <div class="bp-run-meta">${esc(sectionName)} · ${fmt(TODAY)}</div>
    </div>`;

    const renderPageFooter = (pageNo, totalPages) => `<footer class="bp-foot">
      <span><b>${esc(brandName)}</b> · ${esc(baseDomain)} · Oficjalne rejestry UE i RP</span>
      <span class="bp-foot-pg">Strona ${pageNo} z ${totalPages}</span>
    </footer>`;

    let title = 'Raport — Obserwowane';
    let sub = 'Zestawienie obserwowanych spraw UE i Polski z oficjalnych rejestrów';
    let backHref = '#/projekty';
    let backLabel = 'Wyszukiwarka';
    let pdfFile = '';
    let pdfDownloadName = '';
    let pagesHtml = '';

    if (isRadar) {
      const rd = getRadarData(scope);
      const cleanEu = rd.euTech.filter(x => !x.isNoise).length;
      const daysAgoBrief = iso => (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso))
        ? 9999
        : Math.round((new Date(TODAY + 'T00:00:00Z') - new Date(iso.slice(0, 10) + 'T00:00:00Z')) / 86400000);
      const cleanCh = rd.changelog.filter(c => !c.noise && daysAgoBrief(c.d) <= 90);
      const seenMove = new Set();
      const uniqueCh = cleanCh.filter(c => {
        const k = c.href || c.code || c.t;
        if (seenMove.has(k)) return false;
        seenMove.add(k);
        return true;
      });
      const sejmInPl = new Set(rd.plBills.filter(x => x.kind === 'sejm').map(x => x.raw?.n).filter(Boolean));
      const uniquePlCount = rd.plBills.filter(x => !(x.kind === 'wp' && x.raw?.sj && sejmInPl.has(x.raw.sj))).length;

      title = rd.cfg.title;
      sub = rd.cfg.subtitle;
      backHref = `#/radar/${scope}`;
      backLabel = rd.cfg.shortTitle;
      pdfFile = `./pdf/signa-raport-${scope}.pdf`;
      pdfDownloadName = `Signa-Raport-${scope}-${TODAY}.pdf`;

      const topSignals = rd.signals.slice(0, 3);
      const topDeadlines = rd.deadlines.slice(0, 4);
      const allDeadlines = rd.deadlines.slice(0, 12);
      const topRows = uniqueCh.slice(0, 10).map(c => ({
        tag: (c.tags && c.tags.length ? c.tags[0] : c.tag) || 'UE / PL',
        code: c.code,
        d: c.d,
        t: cleanBriefTitle(c.t, 92),
        st: c.changeLabel,
        url: c.ext ? c.href : `https://${baseDomain}/${c.href}`,
      }));

      const kpis = [
        { num: cleanEu + rd.guidance.length, lbl: 'Akty i wytyczne UE' },
        { num: uniquePlCount + rd.ministerial.length, lbl: 'Ustawy i rozp. PL' },
        { num: uniqueCh.length, lbl: 'Zmiany (90 dni)' },
        { num: rd.deadlines.length, lbl: 'Nadchodzące terminy' },
      ];

      // Group Page 2 deadlines by quarter
      const qGroups = [];
      for (const dl of allDeadlines) {
        const ql = quarterOf(dl.d);
        let grp = qGroups.find(g => g.label === ql);
        if (!grp) { grp = { label: ql, items: [] }; qGroups.push(grp); }
        grp.items.push(dl);
      }

      const page1 = `<section class="brief-page">
        <div class="bp-cover-head">
          <div class="bp-cover-main">
            <div class="bp-eyebrow">${SIGNA_LOGO_SVG}<span><b>${esc(brandName)}</b> · Raport regulacyjny UE ↔ PL</span></div>
            <h1 class="bp-title">${esc(title)}</h1>
            <p class="bp-sub">${esc(sub)}</p>
          </div>
          <div class="bp-meta-pill">
            <span class="bp-meta-k">Stan na dzień</span>
            <strong class="bp-meta-v">${fmt(TODAY)}</strong>
            <span class="bp-meta-s">Executive Brief · 3 str.</span>
          </div>
        </div>

        <div class="bp-kpi-row">
          ${kpis.map(k => `<div class="bp-kpi"><div class="bp-kpi-n">${k.num}</div><div class="bp-kpi-l">${esc(k.lbl)}</div></div>`).join('')}
        </div>

        <div class="bp-sec">
          <div class="bp-sec-h">
            <h2>Kluczowe decyzje i ryzyka</h2>
            <span>Najważniejsze sygnały z rejestrów UE i RP</span>
          </div>
          <div class="bp-sig-stack">
            ${topSignals.map(s => {
              const sev = s.severity || 'info';
              return `<article class="bp-sig ${esc(sev)}">
                <div class="bp-sig-top">
                  <div class="bp-sig-badges">
                    <span class="bp-tag">${esc(s.tag)}</span>
                    <span class="bp-sev ${esc(sev)}">${sevLabel(sev)}</span>
                  </div>
                  <span class="bp-sig-dt">${fmt(s.date)}</span>
                </div>
                <h3 class="bp-sig-t">${esc(s.title)}</h3>
                <p class="bp-sig-p">${esc(truncSentences(s.summary, 285))}</p>
                ${s.action ? `<div class="bp-sig-act"><b>Działanie:</b> ${esc(truncSentences(s.action, 220))}</div>` : ''}
              </article>`;
            }).join('')}
          </div>
        </div>

        <div class="bp-sec">
          <div class="bp-sec-h">
            <h2>Najbliższe twarde terminy</h2>
            <span>${plPlural(topDeadlines.length, 'najbliższa data', 'najbliższe daty', 'najbliższych dat')} obowiązków i konsultacji</span>
          </div>
          <div class="bp-dl-grid">
            ${topDeadlines.map(dl => `<a class="bp-dl-card" href="${esc(dl.u)}" target="_blank" rel="noopener">
              <div class="bp-dl-card-top">
                <strong>${fmt(dl.d)}</strong>
                ${fmtCountdown(dl.d)}
              </div>
              <div class="bp-dl-card-tag">${esc(dl.tag)} · ${esc(dl.kind)}</div>
              <div class="bp-dl-card-t">${esc(cleanBriefTitle(dl.t, 115))}</div>
            </a>`).join('')}
          </div>
        </div>

        ${renderPageFooter(1, 3)}
      </section>`;

      const page2 = `<section class="brief-page">
        ${renderPageHeader(title, 'Harmonogram obowiązków')}

        <div class="bp-sec" style="margin-top:0">
          <div class="bp-sec-h">
            <h2>Harmonogram obowiązków i konsultacji</h2>
            <span>${plPlural(allDeadlines.length, 'najbliższy termin', 'najbliższe terminy', 'najbliższych terminów')} · układ kwartalny</span>
          </div>
          <div class="bp-q-stack">
            ${qGroups.map(g => `<div class="bp-q-group">
              <div class="bp-q-bar"><span>${esc(g.label)}</span><span class="bp-q-cnt">${plPlural(g.items.length, 'pozycja', 'pozycje', 'pozycji')}</span></div>
              ${g.items.map(dl => `<div class="bp-q-row">
                <div class="bp-q-date">
                  <strong>${fmt(dl.d)}</strong>
                  ${fmtCountdown(dl.d)}
                </div>
                <div class="bp-q-area">
                  <span class="bp-tag">${esc(dl.tag)}</span>
                  <div class="bp-q-kind">${esc(dl.kind)}</div>
                </div>
                <div class="bp-q-main">
                  <a href="${esc(dl.u)}" target="_blank" rel="noopener">${esc(cleanBriefTitle(dl.t, 185))}</a>
                </div>
                <div class="bp-q-link"><a href="${esc(dl.u)}" target="_blank" rel="noopener">Źródło ↗</a></div>
              </div>`).join('')}
            </div>`).join('')}
          </div>
        </div>

        ${renderPageFooter(2, 3)}
      </section>`;

      const page3 = `<section class="brief-page">
        ${renderPageHeader(title, 'Załącznik rejestrów')}

        <div class="bp-sec" style="margin-top:0">
          <div class="bp-sec-h">
            <h2>Ostatnie zmiany w rejestrach UE ↔ PL</h2>
            <span>Zweryfikowane ruchy z ostatnich 90 dni (bez decyzji indywidualnych)</span>
          </div>
          ${topRows.length ? `<table class="bp-tbl">
            <thead>
              <tr>
                <th style="width:76px">Data</th>
                <th style="width:124px">Obszar i kod</th>
                <th>Akt / projekt oraz aktualny etap</th>
                <th style="width:66px;text-align:right">Karta</th>
              </tr>
            </thead>
            <tbody>
              ${topRows.map(r => `<tr>
                <td class="bp-tbl-dt">${fmt(r.d)}</td>
                <td><div class="bp-tbl-tag">${esc(r.tag)}</div><div class="bp-tbl-code">${esc(r.code)}</div></td>
                <td><div class="bp-tbl-t"><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.t)}</a></div><div class="bp-tbl-st">${esc(r.st)}</div></td>
                <td style="text-align:right"><a class="bp-open" href="${esc(r.url)}" target="_blank" rel="noopener">Signa ↗</a></td>
              </tr>`).join('')}
            </tbody>
          </table>` : '<p class="small muted">Brak zarejestrowanych zmian w ostatnich 90 dniach dla tego obszaru.</p>'}
        </div>

        <div class="bp-method">
          <div class="bp-method-h">Źródła oficjalne i nota informacyjna</div>
          <p>Dane pochodzą bezpośrednio z publicznych rejestrów: <b>EUR-Lex / CELLAR</b>, <b>RegDel (akty delegowane)</b>, <b>Rejestr Komitologii KE</b>, <b>Have Your Say</b>, <b>ENISA / EU AI Office / ESMA / EBA / AMLA</b> oraz polskich rejestrów <b>KPRM (Wykaz prac RM)</b>, <b>RCL</b>, <b>Sejm RP</b> i <b>ELI / Dziennik Ustaw</b>. Raport wygenerowano automatycznie w ${esc(brandName)} (${esc(baseDomain)}). Materiał ma charakter informacyjny i nie stanowi porady prawnej. Kontakt: ${esc(contactMail)}.</p>
        </div>

        ${renderPageFooter(3, 3)}
      </section>`;

      pagesHtml = page1 + page2 + page3;
    } else {
      const watched = watchlist.map(uid => resolveWatchItem(uid)).filter(Boolean);
      const sigSet = new Set();
      const signals = [];
      for (const it of watched) {
        for (const s of (D.signals || []).filter(sig => (sig.targets || []).includes(it.uid))) {
          if (!sigSet.has(s.id)) { sigSet.add(s.id); signals.push(s); }
        }
      }
      const rows = watched.slice(0, 40).map(it => ({
        tag: it.kind === 'eu' ? 'UE' : (it.kind === 'sec' ? 'UE Poziom 2' : (it.kind === 'wp' ? 'Wykaz RM' : (it.kind === 'min' ? `Rozp. ${it.org || 'PL'}` : 'Sejm RP'))),
        code: it.code,
        d: it.date,
        t: cleanBriefTitle(it.title, 100),
        st: it.stTxt,
        url: it.ext ? it.href : `https://${baseDomain}/${it.href}`,
      }));
      const euCnt = watched.filter(i => i.kind === 'eu' || i.kind === 'sec').length;
      const plCnt = watched.length - euCnt;
      const kpis = [
        { num: watched.length, lbl: 'Obserwowanych spraw' },
        { num: euCnt, lbl: 'Procedur i aktów UE' },
        { num: plCnt, lbl: 'Spraw w Polsce (RM / Sejm)' },
        { num: signals.length, lbl: 'Powiązanych sygnałów' },
      ];

      pagesHtml = `<section class="brief-page brief-page-flow">
        <div class="bp-cover-head">
          <div class="bp-cover-main">
            <div class="bp-eyebrow">${SIGNA_LOGO_SVG}<span><b>${esc(brandName)}</b> · ${esc(tagline)}</span></div>
            <h1 class="bp-title">${esc(title)}</h1>
            <p class="bp-sub">${esc(sub)}</p>
          </div>
          <div class="bp-meta-pill">
            <span class="bp-meta-k">Stan na dzień</span>
            <strong class="bp-meta-v">${fmt(TODAY)}</strong>
            <span class="bp-meta-s">Lista indywidualna</span>
          </div>
        </div>

        <div class="bp-kpi-row">
          ${kpis.map(k => `<div class="bp-kpi"><div class="bp-kpi-n">${k.num}</div><div class="bp-kpi-l">${esc(k.lbl)}</div></div>`).join('')}
        </div>

        ${signals.length ? `<div class="bp-sec">
          <div class="bp-sec-h">
            <h2>Powiązane sygnały krytyczne</h2>
            <span>${plPlural(signals.length, 'sygnał', 'sygnały', 'sygnałów')}</span>
          </div>
          <div class="bp-sig-stack">
            ${signals.slice(0, 3).map(s => `<article class="bp-sig ${esc(s.severity || 'info')}">
              <div class="bp-sig-top">
                <div class="bp-sig-badges"><span class="bp-tag">${esc(s.tag)}</span><span class="bp-sev ${esc(s.severity || 'info')}">${sevLabel(s.severity)}</span></div>
                <span class="bp-sig-dt">${fmt(s.date)}</span>
              </div>
              <h3 class="bp-sig-t">${esc(s.title)}</h3>
              <p class="bp-sig-p">${esc(truncSentences(s.summary, 210))}</p>
            </article>`).join('')}
          </div>
        </div>` : ''}

        <div class="bp-sec">
          <div class="bp-sec-h">
            <h2>Obserwowane sprawy</h2>
            <span>${plPlural(rows.length, 'pozycja', 'pozycje', 'pozycji')}</span>
          </div>
          ${rows.length ? `<table class="bp-tbl">
            <thead>
              <tr>
                <th style="width:76px">Data</th>
                <th style="width:124px">Rejestr i kod</th>
                <th>Sprawa i aktualny status</th>
                <th style="width:66px;text-align:right">Karta</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map(r => `<tr>
                <td class="bp-tbl-dt">${fmt(r.d)}</td>
                <td><div class="bp-tbl-tag">${esc(r.tag)}</div><div class="bp-tbl-code">${esc(r.code)}</div></td>
                <td><div class="bp-tbl-t"><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.t)}</a></div><div class="bp-tbl-st">${esc(r.st)}</div></td>
                <td style="text-align:right"><a class="bp-open" href="${esc(r.url)}" target="_blank" rel="noopener">Signa ↗</a></td>
              </tr>`).join('')}
            </tbody>
          </table>` : `<p class="small muted">Lista obserwowanych jest pusta. Dodaj sprawy przyciskiem „Obserwuj” lub wybierz gotowy raport powyżej (<a class="ext-link" href="#/brief/przemysl">Przemysł</a>, <a class="ext-link" href="#/brief/cyber">Cyber</a>, <a class="ext-link" href="#/brief/esg">ESG i Energia</a>, <a class="ext-link" href="#/brief/finanse">Finanse</a>).</p>`}
        </div>

        <div class="bp-method">
          <div class="bp-method-h">Nota informacyjna</div>
          <p>Zestawienie wygenerowane z oficjalnych rejestrów UE i RP w serwisie <b>${esc(brandName)}</b> (${esc(baseDomain)}). Materiał ma charakter informacyjny i nie stanowi porady prawnej. Kontakt: ${esc(contactMail)}.</p>
        </div>
        ${renderPageFooter(1, 1)}
      </section>`;
    }

    return `<div class="view"><div class="wrap">
      ${renderBreadcrumbs([{ label: 'Start', href: '#/' }, { label: backLabel, href: backHref }, { label: 'Raport PDF' }])}
      <div class="brief-bar no-print">
        <div class="brief-bar-left">
          <a class="btn sm ${scope === 'przemysl' ? 'dark' : ''}" href="#/brief/przemysl">Przemysł</a>
          <a class="btn sm ${scope === 'cyber' ? 'dark' : ''}" href="#/brief/cyber">Cyber</a>
          <a class="btn sm ${scope === 'esg' ? 'dark' : ''}" href="#/brief/esg">ESG i Energia</a>
          <a class="btn sm ${scope === 'finanse' ? 'dark' : ''}" href="#/brief/finanse">Finanse</a>
          <a class="btn sm ${scope === 'watch' ? 'dark' : ''}" href="#/brief/watch">Obserwowane (${watchlist.length})</a>
        </div>
        <div class="brief-bar-right">
          ${isRadar ? `<a class="btn dark sm" href="${esc(pdfFile)}" download="${esc(pdfDownloadName)}">Pobierz PDF ↓</a>
          <button type="button" class="btn sm" onclick="window.print()">Drukuj</button>` : `<button type="button" class="btn dark sm" onclick="window.print()">Zapisz PDF</button>`}
        </div>
      </div>

      <div class="brief-deck">${pagesHtml}</div>
    </div></div>`;
  }

  /* ---------- Watchlist Drawer ---------- */
  function renderDrawer() {
    const body = $('#drawer-body'); if (!body) return;
    const items = watchlist.map(uid => resolveWatchItem(uid)).filter(Boolean);
    body.innerHTML = `<div style="display:flex;gap:8px;margin-bottom:14px">
      <a class="btn dark sm" style="flex:1;justify-content:center" href="#/brief/watch" onclick="window.__closeDrawer()">PDF</a>
      ${items.length ? `<button type="button" class="btn sm" onclick="window.__clearWatch()">Wyczyść</button>` : ''}
    </div>
    ${items.length ? `<div class="list-panel">${items.map(it => `<div class="lrow" style="padding:11px 14px">
      <div class="lrow-main">
        <a href="${esc(it.href)}" title="${esc(it.title)}" ${it.ext ? 'target="_blank" rel="noopener"' : 'onclick="window.__closeDrawer()"'} class="lrow-title" style="font-size:13.5px">${esc(it.title)}${it.ext ? ' ' + ICO_EXT : ''}</a>
        <div class="lrow-meta mono xs">${esc(it.code)} · ${esc(it.stTxt)}</div>
      </div>
      <button type="button" class="btn sm" onclick="window.__toggleWatch('${esc(it.uid)}')">Usuń</button>
    </div>`).join('')}</div>` : `<div class="box subtle" style="padding:14px">
      <p class="small muted" style="margin:0 0 10px">Kliknij „Obserwuj” na dowolnej sprawie lub wybierz sektor:</p>
      <div style="display:flex;flex-direction:column;gap:6px">
        <button type="button" class="btn sm" onclick="window.__watchPreset('przemysl')">Przemysł (PPWR · CBAM · ESPR · EUDR)</button>
        <button type="button" class="btn sm" onclick="window.__watchPreset('cyber')">Cyber (CRA · AI Act · NIS2 · DORA)</button>
        <button type="button" class="btn sm" onclick="window.__watchPreset('esg')">ESG i Energia (CSRD · CSDDD · ETS · RED III)</button>
        <button type="button" class="btn sm" onclick="window.__watchPreset('finanse')">Finanse (MiCA · AML · PSD3 · CRR3)</button>
      </div>
    </div>`}
    <hr class="side-divider">
    ${renderAlertFormHTML('Obserwowane', 'drawer-alert-form')}`;
  }

  const PRESET_AREA_MAP = { przemysl: 'Przemysł & Produkt', cyber: 'Cyber & AI', esg: 'ESG & Energia', finanse: 'Finanse' };
  window.__toggleWatch = toggleWatch;
  window.__clearWatch = () => { watchlist = []; saveWatch(); renderDrawer(); };
  window.__watchPreset = slug => { const d = RADAR_DEFS[slug]; if (d) addWatchMany(d.presetUids, { area: PRESET_AREA_MAP[slug] || 'Cały serwis', source: `Obserwuj pakiet (${d.shortTitle})` }); };
  window.__watchRadarPack = () => {
    const slug = (location.hash.match(/^#\/radar\/([a-z]+)/i) || [])[1] || '';
    addWatchMany(window.__radarPreset || [], { area: PRESET_AREA_MAP[slug] || 'Cały serwis', source: `Radar — Obserwuj pakiet` });
  };
  window.__submitAlert = (form, scopeLabel) => handleAlertSubmit(form, scopeLabel);
  window.__openDrawer = () => { renderDrawer(); $('#overlay').classList.add('open'); $('#drawer').classList.add('open'); };
  window.__closeDrawer = () => { $('#overlay').classList.remove('open'); $('#drawer').classList.remove('open'); };

  let lastRoutedHash = '';
  let lastAllowedHash = '';
  let hasRenderedOnce = false;
  function resolveRouteDocMeta(r, rawSlug) {
    const id = decodeURIComponent(rawSlug || '');
    const uidMap = { eu: 'eu:' + id, akt: 'sec:' + id, wp: 'wp:' + id, sejm: 'sj:' + id, min: 'min:' + id };
    const it = uidMap[r] ? resolveWatchItem(uidMap[r]) : null;
    if (it) return { label: `${it.code} — ${trunc(it.title, 85)}`, area: watchAreaFromItem(it) };
    return { label: id || r, area: 'Cały serwis' };
  }
  function route() {
    processAccessParam();
    const incomingHash = location.hash;
    const h = incomingHash.replace(/^#\/?/, '');
    const [path, q] = h.split('?');
    const parts = path.split('/');
    const r = parts[0] || '';

    // Metered gate (Variant A): 4 free unique document cards; 5th unique card opens access modal
    if (DOC_ROUTES.has(r) && parts.length >= 2 && !isAccessUnlocked()) {
      const docSlug = parts.slice(1).join('/');
      const docKey = `${r}/${decodeURIComponent(docSlug)}`;
      const viewed = getViewedDocs();
      if (!viewed.includes(docKey)) {
        if (viewed.length >= FREE_DOC_LIMIT) {
          const targetHash = incomingHash;
          const meta = resolveRouteDocMeta(r, docSlug);
          if (!hasRenderedOnce) {
            hasRenderedOnce = true;
            lastAllowedHash = '#/';
            lastRoutedHash = '#/';
            if (typeof history !== 'undefined' && typeof history.replaceState === 'function') {
              history.replaceState(null, '', '#/');
            }
            document.title = `${CFG.brand || 'Signa'} · ${CFG.tagline || 'Radar Regulacji Unii Europejskiej i Polski'}`;
            $('#app').innerHTML = vLanding();
            $$('nav.main-nav a, .header-link').forEach(a => a.classList.toggle('on', a.dataset.r === ''));
          } else {
            const backHash = lastAllowedHash || '#/';
            lastRoutedHash = backHash;
            if (typeof history !== 'undefined' && typeof history.replaceState === 'function') {
              history.replaceState(null, '', backHash);
            } else {
              location.hash = backHash;
            }
          }
          openContactModal({
            mode: 'access',
            title: 'Obejrzałeś 4 bezpłatne karty spraw',
            sub: 'Zostaw e-mail, aby odblokować pełny dostęp do wszystkich ścieżek legislacyjnych, list i alertów w Signa.',
            source: 'Limit 4 kart spraw (5. dokument)',
            area: meta.area,
            note: `Chcę odblokować pełny dostęp (sprawa: ${meta.label}).`,
            onUnlock: () => {
              lastRoutedHash = '';
              location.hash = targetHash;
              route();
            },
          });
          return;
        }
        recordViewedDoc(docKey);
      }
    }

    routeSeq++;
    lastRoutedHash = incomingHash;
    lastAllowedHash = incomingHash || '#/';
    hasRenderedOnce = true;
    window.__closeDrawer();
    window.__closeContactModal();
    captureAttribution();
    const brand = CFG.brand || 'Signa';
    let pageTitle = `${brand} · ${CFG.tagline || 'Radar Regulacji Unii Europejskiej i Polski'}`;
    let html = '';
    if (r === '') html = vLanding();
    else if (r === 'radar') {
      const slug = RADAR_DEFS[parts[1]] ? parts[1] : 'przemysl';
      pageTitle = `${RADAR_DEFS[slug].title} · ${brand}`;
      html = vRadar(slug, q);
    } else if (r === 'brief') {
      const sc = (parts[1] || 'watch').toLowerCase();
      const scLbl = RADAR_DEFS[sc] ? RADAR_DEFS[sc].shortTitle : 'Obserwowane';
      pageTitle = `PDF (${scLbl}) · ${brand}`;
      html = vBrief(sc, q);
    } else if (r === 'projekty') {
      pageTitle = `Wyszukiwarka · ${brand}`;
      html = vSearch(q);
    } else if (r === 'eu') {
      const pid = decodeURIComponent(parts.slice(1).join('/'));
      pageTitle = `${pid} · Procedura UE · ${brand}`;
      html = vEU(parts.slice(1).join('/'));
    } else if (r === 'akt') {
      const aid = decodeURIComponent(parts.slice(1).join('/'));
      pageTitle = `${aid} · Akt UE · ${brand}`;
      html = vSecondaryAct(parts.slice(1).join('/'));
    } else if (r === 'wp') {
      const wid = decodeURIComponent(parts.slice(1).join('/'));
      pageTitle = `${wid} · Wykaz prac RM · ${brand}`;
      html = vWplip(parts.slice(1).join('/'));
    } else if (r === 'sejm') {
      const sid = decodeURIComponent(parts.slice(1).join('/'));
      pageTitle = `Druk ${sid} · Sejm RP · ${brand}`;
      html = vSejm(parts.slice(1).join('/'));
    } else if (r === 'hys') {
      const hid = decodeURIComponent(parts.slice(1).join('/'));
      pageTitle = `HYS #${hid} · Konsultacje KE · ${brand}`;
      html = vHys(parts.slice(1).join('/'));
    } else if (r === 'min') {
      const mid = decodeURIComponent(parts.slice(1).join('/'));
      pageTitle = `${mid} · Akt resortowy · ${brand}`;
      html = vMinisterial(parts.slice(1).join('/'));
    } else if (r === 'wytyczne') {
      const gid = decodeURIComponent(parts.slice(1).join('/'));
      pageTitle = `Wytyczne UE · ${brand}`;
      html = vGuidance(parts.slice(1).join('/'));
    } else if (r === 'opoznienia') {
      pageTitle = `Opóźnienia i TSUE · ${brand}`;
      html = vOverdue(q);
    } else if (r === 'konsultacje') {
      pageTitle = `Konsultacje KE · ${brand}`;
      html = vConsult(q);
    } else if (r === 'kalendarz') {
      pageTitle = `Terminy · ${brand}`;
      html = vCalendar(q);
    } else if (r === 'zrodla') {
      pageTitle = `Źródła i RODO · ${brand}`;
      html = vSources(q);
    } else if (r === 'o-nas' || r === 'onas' || r === 'kontakt') {
      pageTitle = `${r === 'kontakt' ? 'Kontakt' : 'O nas'} · ${brand}`;
      html = vAbout();
    } else html = vLanding();

    document.title = pageTitle;
    $('#app').innerHTML = html;
    if (r === 'kontakt') {
      setTimeout(() => {
        const el = $('#about-c-form');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        $('#about-c-email')?.focus();
      }, 40);
    } else {
      window.scrollTo(0, 0);
    }
    trackVirtualPage('/' + (path ? '#/' + path : ''));
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => enhanceVerdictExpands($('#app')));
    else setTimeout(() => enhanceVerdictExpands($('#app')), 0);
    const navKey = r === 'radar'
      ? `radar/${RADAR_DEFS[parts[1]] ? parts[1] : 'przemysl'}`
      : ((r === 'onas' || r === 'kontakt') ? 'o-nas' : (['eu', 'akt', 'wp', 'sejm', 'hys', 'min', 'wytyczne'].includes(r) ? 'projekty' : (['kalendarz', 'konsultacje', 'opoznienia'].includes(r) ? 'kalendarz' : r)));
    $$('nav.main-nav a, .header-link').forEach(a => a.classList.toggle('on', a.dataset.r === navKey));
  }

  window.__SIGNA_INTERNALS__ = {
    runSearch,
    computeFacetCounts,
    matchesSearchFacets,
    compileSubQueryMatcher,
    plStem,
    enStem,
    formatProseSentence,
    formatStageHtml,
    renderContactFormHtml,
    formatAttribution,
    renderDescription,
    LEGAL_CONCEPTS,
    renderConceptBanner,
    suggestFuzzyTokens,
    findMatchRanges,
    vLanding,
    vEU,
    vSecondaryAct,
    vSejm,
    vWplip,
    vHys,
    vMinisterial,
    vGuidance,
    vSearch,
    vRadar,
    vBrief,
    vConsult,
    vCalendar,
    vOverdue,
    vAbout,
    searchState,
    euStatus,
    wplipKind,
    polishActKind,
    secActFormInfo,
    senateStepLink,
    sejmPrintPdfUrl,
    truncSentences,
    dzuUrl,
    getRadarData,
    RADAR_DEFS,
    ALL,
    comitNormalized,
    euById,
    wpByNum,
    sjByNum,
    D,
    CFG,
  };

  saveWatch();
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { window.__closeDrawer(); window.__closeContactModal(); }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      const inp = $('#q-input') || $('#lp-q');
      if (inp) { inp.focus(); inp.select?.(); }
      else {
        location.hash = '#/projekty';
        setTimeout(() => { const q = $('#q-input'); if (q) q.focus(); }, 60);
      }
      return;
    }
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) {
      const inp = $('#q-input') || $('#lp-q');
      if (inp) { e.preventDefault(); inp.focus(); }
    }
  });
  const onNavChange = () => { if (location.hash !== lastRoutedHash) route(); };
  window.addEventListener('hashchange', onNavChange);
  window.addEventListener('popstate', onNavChange);
  if (!window.__SIGNA_HEADLESS__) {
    route();
    const warmVocab = () => { try { getSearchVocab(); } catch {} };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(warmVocab, { timeout: 1500 });
    else setTimeout(warmVocab, 350);
  }
};
if (window.__LAW_DATA__) window.__BOOT_APP__();
