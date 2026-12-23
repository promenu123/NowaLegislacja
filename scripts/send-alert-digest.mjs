#!/usr/bin/env node
/**
 * Signa — Generator alertów regulacyjnych HTML (gotowy do wysyłki e-mail / Gmail / SMTP).
 *
 * Użycie:
 *   node scripts/send-alert-digest.mjs --sector industry --out /tmp/signa-alert-przemysl.html
 *   node scripts/send-alert-digest.mjs --sector cyber --out /tmp/signa-alert-cyber.html
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function arg(name, fallback) {
  const idx = process.argv.indexOf(`--${name}`);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const SECTOR = arg('sector', 'industry');
const OUT_FILE = arg('out', `/tmp/signa-alert-${SECTOR}.html`);

const dataset = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'dataset.json'), 'utf8'));
const signals = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'editorial-signals.json'), 'utf8'));
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));

const SITE_URL = `https://${cfg.domain || 'signaradar.pl'}`;
const TODAY = new Date().toISOString().slice(0, 10);

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}.${m}.${y}`;
}

function daysBetween(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
  const a = new Date(TODAY + 'T00:00:00Z');
  const b = new Date(iso.slice(0, 10) + 'T00:00:00Z');
  return Math.round((b - a) / 86400000);
}

const SECTOR_META = {
  industry: {
    name: 'Przemysł & Produkt',
    subtitle: 'CBAM · PPWR / ROP · ESPR · EUDR · REACH / CLP · Baterie',
    radarPath: '/#/radar/przemysl',
    briefPath: '/#/brief/przemysl',
    tags: new Set(['CBAM', 'PPWR / ROP', 'ESPR', 'EUDR', 'REACH / CLP', 'Baterie']),
    deadlines: [
      { date: '2027-02-01', tag: 'CBAM', label: 'Start sprzedaży certyfikatów CBAM (emisje za 2026 r., rozp. 2025/2083)', route: '/#/eu/2025%2F0039%2FCOD' },
      { date: '2027-02-12', tag: 'PPWR / ROP', label: 'Termin z art. 68 PPWR na polskie przepisy o karach i organie nadzoru', route: '/#/eu/2022%2F0396%2FCOD' },
      { date: '2027-03-15', tag: 'PPWR / ROP', label: 'Roczne sprawozdanie BDO i opłata produktowa za 2026 r.', route: '/#/radar/przemysl' },
      { date: '2027-08-18', tag: 'Baterie', label: 'Paszport baterii i pełne wymogi należytej staranności (UE 2023/1542)', route: '/#/eu/2020%2F0353%2FCOD' },
      { date: '2027-09-30', tag: 'CBAM', label: 'Pierwsza roczna deklaracja CBAM i umorzenie certyfikatów za 2026 r.', route: '/#/eu/2025%2F0039%2FCOD' },
    ],
  },
  cyber: {
    name: 'Cyber & Digital',
    subtitle: 'CRA · AI Act · NIS2 / KSC · DORA · ENISA',
    radarPath: '/#/radar/cyber',
    briefPath: '/#/brief/cyber',
    tags: new Set(['CRA', 'AI Act', 'NIS2 / KSC', 'DORA']),
    deadlines: [
      { date: '2027-04-03', tag: 'NIS2 / KSC', label: 'Twardy termin wdrożenia zabezpieczeń dla 70,5 tys. podmiotów w Wykazie KSC', route: '/#/sejm/1955' },
      { date: '2027-08-02', tag: 'AI Act', label: 'Pełne stosowanie wymogów dla systemów AI wysokiego ryzyka (załącznik III)', route: '/#/eu/2021%2F0106%2FCOD' },
      { date: '2027-12-11', tag: 'CRA', label: 'Pełne stosowanie Cyber Resilience Act: wymagania CE, SBOM i oceny zgodności', route: '/#/eu/2022%2F0272%2FCOD' },
    ],
  },
};

const meta = SECTOR_META[SECTOR] || SECTOR_META.industry;
const sectorSignals = signals.filter(s => s.sector === SECTOR);

// Count real open consultations matching sector tags (end >= TODAY)
const openConsAll = (dataset.openConsultations || []).filter(c => !c.end || c.end >= TODAY);
const sectorOpenCons = openConsAll.filter(c => {
  const hay = `${c.t || ''} ${c.te || ''} ${(c.topics || []).join(' ')} ${c.dg || ''}`.toLowerCase();
  if (SECTOR === 'industry') return /\b(cbam|ppwr|packaging|opakow|espr|ecodesign|ekoprojekt|eudr|deforest|wylesi|reach|clp|batter|bateri|waste|odpad|circular|obiegu zamkni|chemikal|chemical)\b/i.test(hay);
  return /\b(cyber|cra|nis2|ai act|artificial intelligence|sztuczn|dora|enisa|digital|cyfrow)\b/i.test(hay);
});

const ST_PL = {
  pending: 'W toku legislacyjnym',
  adopted: 'Przyjęty (czeka na publikację / wejście w życie)',
  published: 'Opublikowany w Dz.Urz. UE',
  withdrawn: 'Wycofany',
  PUBLISHED: 'Opublikowany w Dz.Urz. UE',
  ADOPTED: 'Przyjęty przez KE',
};

// Gather real recent movements from dataset.changelog (filtered for sector, excluding individual noise)
const allChg = (dataset.changelog || []).filter(c => {
  if (c.noise) return false;
  if (c.sector === SECTOR) return true;
  if (Array.isArray(c.tags) && c.tags.some(t => meta.tags.has(t))) return true;
  return false;
});
const cutoff30 = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
const recent30Count = allChg.filter(c => (c.d || '') >= cutoff30).length;

// Pick top 5 diverse, clean recent movements
const seenUid = new Set();
const topMovements = [];
for (const c of allChg.sort((a, b) => String(b.d || '').localeCompare(String(a.d || '')))) {
  if (topMovements.length >= 5) break;
  if (!c.t || seenUid.has(c.uid || c.href)) continue;
  seenUid.add(c.uid || c.href);
  let route = c.href ? (/^https?:\/\//i.test(c.href) ? c.href : (c.href.startsWith('#') ? '/' + c.href : c.href)) : meta.radarPath;
  if (!c.href && c.uid) {
    if (c.uid.startsWith('eu:')) route = `/#/eu/${encodeURIComponent(c.uid.slice(3))}`;
    else if (c.uid.startsWith('sec:')) route = `/#/akt/${encodeURIComponent(c.uid.slice(4))}`;
    else if (c.uid.startsWith('comit:')) route = `/#/akt/${encodeURIComponent(c.uid.slice(6))}`;
    else if (c.uid.startsWith('wp:')) route = `/#/wp/${encodeURIComponent(c.uid.slice(3))}`;
    else if (c.uid.startsWith('sejm:')) route = `/#/sejm/${encodeURIComponent(c.uid.slice(5))}`;
  }
  const rawKind = c.changeLabel || ST_PL[c.st] || c.st || 'Aktualizacja rejestru';
  const fullUrl = /^https?:\/\//i.test(route) ? route : `${SITE_URL}${route}`;
  topMovements.push({
    date: c.d,
    tag: (c.tags && c.tags[0]) || c.tag || 'UE / PL',
    code: c.code || '',
    title: c.t.length > 135 ? c.t.slice(0, 132).replace(/\s+\S*$/, '') + '…' : c.t,
    kind: rawKind,
    url: fullUrl,
  });
}

const deadlinesNext90 = meta.deadlines.filter(d => {
  const diff = daysBetween(d.date);
  return diff !== null && diff >= 0 && diff <= 90;
}).length;

const genIso = dataset.generated || dataset.generatedAt || '';
const updatedStr = genIso
  ? fmtDate(genIso.slice(0, 10)) + ' · ' + genIso.slice(11, 16) + ' UTC'
  : fmtDate(TODAY);

const sevStyle = (sev) => {
  if (sev === 'critical') return { border: '#DC2626', bg: '#FEF2F2', badgeBg: '#FEE2E2', badgeTx: '#991B1B', label: 'SYGNAŁ KRYTYCZNY' };
  if (sev === 'warn') return { border: '#D97706', bg: '#FFFBEB', badgeBg: '#FEF3C7', badgeTx: '#92400E', label: 'WAŻNY TERMIN' };
  return { border: '#0284C7', bg: '#F0F9FF', badgeBg: '#E0F2FE', badgeTx: '#075985', label: 'NOWA INICJATYWA' };
};

const signalsHtml = sectorSignals.map(s => {
  const st = sevStyle(s.severity);
  const srcLinks = (s.sources || []).slice(0, 2).map(src =>
    `<a href="${esc(src.url)}" style="color:#0284C7;text-decoration:none;font-weight:600;">${esc(src.label)} ↗</a>`
  ).join(' &nbsp;·&nbsp; ');
  const deepLink = `${SITE_URL}${meta.radarPath}?sig=${encodeURIComponent(s.id)}`;
  return `
  <tr>
    <td style="padding:0 0 14px 0;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#FFFFFF;border:1px solid #E2E8F0;border-left:4px solid ${st.border};border-radius:8px;">
        <tr>
          <td style="padding:16px 18px;">
            <div style="margin-bottom:8px;">
              <span style="display:inline-block;background:${st.badgeBg};color:${st.badgeTx};font-size:10px;font-weight:700;letter-spacing:0.06em;padding:3px 8px;border-radius:4px;">${st.label}</span>
              <span style="display:inline-block;background:#F1F5F9;color:#334155;font-size:11px;font-weight:600;padding:3px 8px;border-radius:4px;margin-left:6px;">${esc(s.tag)}</span>
              <span style="color:#64748B;font-size:11px;margin-left:8px;">Zweryfikowano: ${fmtDate(s.checked || s.date)}</span>
            </div>
            <div style="font-size:15px;line-height:1.4;font-weight:700;color:#0F172A;margin-bottom:8px;">
              <a href="${esc(deepLink)}" style="color:#0F172A;text-decoration:none;">${esc(s.title)}</a>
            </div>
            <div style="font-size:13px;line-height:1.55;color:#334155;margin-bottom:10px;">
              ${esc(s.summary)}
            </div>
            <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:6px;padding:10px 12px;font-size:12.5px;line-height:1.5;color:#0F172A;margin-bottom:10px;">
              <strong style="color:#1E3A8A;">Co zrobić teraz:</strong> ${esc(s.action)}
            </div>
            <div style="font-size:11.5px;color:#64748B;">
              Źródła: ${srcLinks} &nbsp;·&nbsp; <a href="${esc(deepLink)}" style="color:#1E3A8A;font-weight:700;text-decoration:none;">Otwórz w Signa →</a>
            </div>
          </td>
        </tr>
      </table>
    </td>
  </tr>`;
}).join('');

const deadlinesHtml = meta.deadlines.map((d, idx) => {
  const days = daysBetween(d.date);
  const daysLabel = days === null ? '—' : days <= 60
    ? `<span style="color:#DC2626;font-weight:700;">za ${days} dni</span>`
    : `<span style="color:#475569;font-weight:600;">za ${days} dni</span>`;
  const borderBottom = idx < meta.deadlines.length - 1 ? 'border-bottom:1px solid #E2E8F0;' : '';
  return `
  <tr>
    <td style="padding:10px 12px;${borderBottom}font-size:12.5px;font-weight:700;color:#0F172A;white-space:nowrap;vertical-align:top;">
      ${fmtDate(d.date)}<br><span style="font-size:11px;font-weight:500;">${daysLabel}</span>
    </td>
    <td style="padding:10px 8px;${borderBottom}vertical-align:top;white-space:nowrap;">
      <span style="display:inline-block;background:#E0F2FE;color:#075985;font-size:10.5px;font-weight:700;padding:2px 7px;border-radius:4px;">${esc(d.tag)}</span>
    </td>
    <td style="padding:10px 12px;${borderBottom}font-size:12.5px;line-height:1.45;color:#1E293B;vertical-align:top;">
      <a href="${esc(SITE_URL + d.route)}" style="color:#0F172A;text-decoration:none;">${esc(d.label)}</a>
    </td>
  </tr>`;
}).join('');

const movementsHtml = topMovements.map((m, idx) => {
  const borderBottom = idx < topMovements.length - 1 ? 'border-bottom:1px solid #E2E8F0;' : '';
  return `
  <tr>
    <td style="padding:10px 12px;${borderBottom}font-size:12px;color:#64748B;white-space:nowrap;vertical-align:top;">${fmtDate(m.date)}</td>
    <td style="padding:10px 8px;${borderBottom}vertical-align:top;white-space:nowrap;">
      <span style="display:inline-block;background:#F1F5F9;color:#1E3A8A;font-size:10.5px;font-weight:700;padding:2px 7px;border-radius:4px;">${esc(m.tag)}</span>
    </td>
    <td style="padding:10px 12px;${borderBottom}font-size:12.5px;line-height:1.45;color:#0F172A;vertical-align:top;">
      <a href="${esc(m.url)}" style="color:#0F172A;text-decoration:none;font-weight:600;">${esc(m.title)}</a>
      <div style="font-size:11px;color:#64748B;margin-top:3px;">${esc(m.kind)} &nbsp;·&nbsp; <a href="${esc(m.url)}" style="color:#0284C7;text-decoration:none;">Karta sprawy →</a></div>
    </td>
  </tr>`;
}).join('');

const openConsHtml = sectorOpenCons.slice(0, 3).map((c, idx) => {
  const days = daysBetween(c.end);
  const borderBottom = idx < Math.min(sectorOpenCons.length, 3) - 1 ? 'border-bottom:1px solid #E2E8F0;' : '';
  const url = c.u || c.url || `${SITE_URL}/#/konsultacje`;
  return `
  <tr>
    <td style="padding:9px 12px;${borderBottom}font-size:12px;font-weight:700;color:${days !== null && days <= 21 ? '#DC2626' : '#0F172A'};white-space:nowrap;vertical-align:top;">
      do ${fmtDate(c.end)}${days !== null ? `<br><span style="font-size:10.5px;font-weight:500;color:#64748B;">(${days} dni)</span>` : ''}
    </td>
    <td style="padding:9px 12px;${borderBottom}font-size:12.5px;line-height:1.4;color:#0F172A;vertical-align:top;">
      <a href="${esc(url)}" style="color:#0F172A;text-decoration:none;font-weight:600;">${esc((c.t || c.te || '').slice(0, 140))}</a>
      <div style="font-size:11px;color:#64748B;margin-top:2px;">Have Your Say (Komisja Europejska) &nbsp;·&nbsp; <a href="${esc(url)}" style="color:#0284C7;text-decoration:none;">Zgłoś opinię ↗</a></div>
    </td>
  </tr>`;
}).join('');

const html = `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Signa · Alert regulacyjny (${esc(meta.name)})</title>
</head>
<body style="margin:0;padding:0;background-color:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F1F5F9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="640" cellspacing="0" cellpadding="0" style="max-width:640px;width:100%;">
          <!-- TOP PREHEADER BAR -->
          <tr>
            <td style="padding:0 4px 10px 4px;font-size:11.5px;color:#64748B;">
              Signa · Próbny alert tygodniowy z żywych rejestrów UE ↔ PL &nbsp;·&nbsp; Stan danych: ${esc(updatedStr)}
            </td>
          </tr>

          <!-- HEADER CARD -->
          <tr>
            <td style="background:#1E3A8A;border-radius:12px 12px 0 0;padding:22px 26px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <div style="font-size:21px;font-weight:800;letter-spacing:-0.02em;color:#FFFFFF;line-height:1.1;">
                      <span style="color:#38BDF8;">★</span> Signa
                    </div>
                    <div style="font-size:12px;color:#BFDBFE;margin-top:4px;">
                      Radar regulacji technicznych · UE ↔ PL
                    </div>
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span style="display:inline-block;background:rgba(56,189,248,0.18);border:1px solid rgba(56,189,248,0.45);color:#E0F2FE;font-size:11.5px;font-weight:700;padding:5px 11px;border-radius:999px;">
                      ${esc(meta.name)}
                    </span>
                    <div style="font-size:11px;color:#93C5FD;margin-top:5px;">Wydanie z ${fmtDate(TODAY)}</div>
                  </td>
                </tr>
              </table>
              <div style="margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.16);font-size:12px;color:#DBEAFE;">
                Zakres alertu: <strong style="color:#FFFFFF;">${esc(meta.subtitle)}</strong>
              </div>
            </td>
          </tr>

          <!-- MAIN WHITE BODY -->
          <tr>
            <td style="background:#FFFFFF;padding:24px 26px;border-left:1px solid #E2E8F0;border-right:1px solid #E2E8F0;">
              <!-- KPI STRIP -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:22px;">
                <tr>
                  <td width="32%" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:12px 14px;text-align:left;">
                    <div style="font-size:22px;font-weight:800;color:#DC2626;line-height:1.1;">${deadlinesNext90}</div>
                    <div style="font-size:11px;color:#64748B;margin-top:4px;line-height:1.3;">Terminy w ciągu 90 dni</div>
                  </td>
                  <td width="2%"></td>
                  <td width="32%" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:12px 14px;text-align:left;">
                    <div style="font-size:22px;font-weight:800;color:#1E3A8A;line-height:1.1;">${sectorOpenCons.length}</div>
                    <div style="font-size:11px;color:#64748B;margin-top:4px;line-height:1.3;">Otwarte konsultacje KE</div>
                  </td>
                  <td width="2%"></td>
                  <td width="32%" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:12px 14px;text-align:left;">
                    <div style="font-size:22px;font-weight:800;color:#0284C7;line-height:1.1;">${recent30Count}</div>
                    <div style="font-size:11px;color:#64748B;margin-top:4px;line-height:1.3;">Zmian w rejestrach (30 dni)</div>
                  </td>
                </tr>
              </table>

              <!-- SECTION 1: CRITICAL SIGNALS -->
              <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#1E3A8A;margin-bottom:10px;">
                1. Kluczowe sygnały do decyzji zarządu / compliance
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:10px;">
                ${signalsHtml}
              </table>

              <!-- SECTION 2: UPCOMING DEADLINES -->
              <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#1E3A8A;margin:16px 0 10px 0;">
                2. Najbliższe twarde terminy (2027)
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E2E8F0;border-radius:8px;border-collapse:separate;border-spacing:0;overflow:hidden;margin-bottom:20px;">
                ${deadlinesHtml}
              </table>

              ${sectorOpenCons.length ? `
              <!-- SECTION 3: OPEN CONSULTATIONS -->
              <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#1E3A8A;margin:16px 0 10px 0;">
                3. Otwarte konsultacje Komisji Europejskiej (Have Your Say)
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E2E8F0;border-radius:8px;border-collapse:separate;border-spacing:0;overflow:hidden;margin-bottom:20px;">
                ${openConsHtml}
              </table>` : ''}

              <!-- SECTION 4: RECENT MOVEMENTS -->
              <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#1E3A8A;margin:16px 0 10px 0;">
                ${sectorOpenCons.length ? '4' : '3'}. Ostatnie ruchy w Brukseli i Warszawie (bez szumu indywidualnego)
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E2E8F0;border-radius:8px;border-collapse:separate;border-spacing:0;overflow:hidden;margin-bottom:24px;">
                ${movementsHtml}
              </table>

              <!-- CTA BUTTONS -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;">
                <tr>
                  <td style="padding:18px 20px;text-align:center;">
                    <div style="font-size:13.5px;font-weight:700;color:#0F172A;margin-bottom:12px;">
                      Potrzebujesz skrótu na spotkanie z zarządem lub działem jakości?
                    </div>
                    <a href="${esc(SITE_URL + meta.briefPath)}" style="display:inline-block;background:#1E3A8A;color:#FFFFFF;font-size:13px;font-weight:700;text-decoration:none;padding:11px 20px;border-radius:8px;margin:4px;">
                      Otwórz Executive Brief PDF (1 str. A4) →
                    </a>
                    <a href="${esc(SITE_URL + meta.radarPath)}" style="display:inline-block;background:#FFFFFF;color:#1E3A8A;border:1px solid #CBD5E1;font-size:13px;font-weight:700;text-decoration:none;padding:10px 18px;border-radius:8px;margin:4px;">
                      Pełny Radar ${esc(meta.name)}
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- FOOTER -->
          <tr>
            <td style="background:#F8FAFC;border:1px solid #E2E8F0;border-top:none;border-radius:0 0 12px 12px;padding:18px 26px;font-size:11.5px;line-height:1.55;color:#64748B;">
              <strong style="color:#334155;">${esc(cfg.operator?.name || 'Jakub Kaczmara (Signa)')}</strong> · ${esc(cfg.operator?.address || 'ul. Skwerowa 38/4, 30-348 Kraków')} · <a href="mailto:${esc(cfg.contactEmail || 'kontakt@signaradar.pl')}" style="color:#0284C7;text-decoration:none;">${esc(cfg.contactEmail || 'kontakt@signaradar.pl')}</a><br>
              Źródła danych: EUR-Lex (CELLAR), OEIL, RegDel, Rejestr Komitologii, Have Your Say, RCL, Wykaz RM, API Sejmu RP, ELI. Monitor ma charakter informacyjny i nie stanowi porady prawnej.<br>
              <a href="${esc(SITE_URL)}/#/zrodla?sekcja=rodo" style="color:#475569;text-decoration:underline;">Prywatność i RODO (art. 13)</a> &nbsp;·&nbsp;
              <a href="mailto:${esc(cfg.contactEmail || 'kontakt@signaradar.pl')}?subject=Rezygnacja%20z%20alert%C3%B3w%20Signa" style="color:#475569;text-decoration:underline;">Wypisz się z alertów jednym mailem</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

fs.writeFileSync(OUT_FILE, html, 'utf8');
console.log(`OK: generated ${OUT_FILE} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB) | sector=${SECTOR} | signals=${sectorSignals.length} | openCons=${sectorOpenCons.length} | movements=${topMovements.length}`);
