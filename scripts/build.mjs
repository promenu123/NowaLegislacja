#!/usr/bin/env node
/**
 * Builds:
 * 1. Multi-file production site in ./public/
 * 2. Optional self-contained single-file HTML preview (--standalone <path>)
 *    with embedded Nunito/IBM Plex Mono WOFF2 fonts & gzip-compressed real dataset (~1.35 MB total).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUB = path.join(ROOT, 'public');
const ASSETS = path.join(PUB, 'assets');
const FONTS_DIR = path.join(ASSETS, 'fonts');
fs.mkdirSync(ASSETS, { recursive: true });

const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));
const dataset = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/dataset.json'), 'utf8'));
const css = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf8');
const js = fs.readFileSync(path.join(ROOT, 'src/app.js'), 'utf8');

const safeJson = obj => JSON.stringify(obj).replace(/<\//g, '<\\/');
const dataBundle = `window.__SITE_CONFIG__=${safeJson(config)};window.__LAW_DATA__=${safeJson(dataset)};`;
const shortHash = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 8);
const cssVer = shortHash(css);
const jsVer = shortHash(js);
const dataVer = shortHash(dataBundle);

function buildInlinedFontsCss() {
  const fcssPath = path.join(FONTS_DIR, 'fonts.css');
  if (!fs.existsSync(fcssPath)) return '';
  const fcss = fs.readFileSync(fcssPath, 'utf8');
  return fcss.replace(/url\(([^)]+\.woff2)\)/g, (_, file) => {
    const fp = path.join(FONTS_DIR, file.replace(/['"]/g, '').trim());
    if (!fs.existsSync(fp)) return `url(${file})`;
    const b64 = fs.readFileSync(fp).toString('base64');
    return `url(data:font/woff2;base64,${b64})`;
  });
}

function buildStandaloneScripts() {
  const gzB64 = zlib.gzipSync(Buffer.from(JSON.stringify(dataset), 'utf8'), { level: 9 }).toString('base64');
  // Wrap base64 at 4000 chars per line so editors and artifact sync never see a multi-MB single line
  const wrapped = gzB64.match(/.{1,4000}/g).join('\n');
  return `<script>window.__SITE_CONFIG__=${safeJson(config)};</script>
  <script>${js}</script>
  <script type="text/plain" id="__law_gz__">
${wrapped}
</script>
  <script>
  (async function () {
    try {
      const b64 = document.getElementById('__law_gz__').textContent.replace(/\\s+/g, '');
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const ds = new DecompressionStream('gzip');
      const text = await new Response(new Blob([bytes]).stream().pipeThrough(ds)).text();
      window.__LAW_DATA__ = JSON.parse(text);
      window.__BOOT_APP__();
    } catch (e) {
      document.getElementById('app').innerHTML = '<div class="wrap" style="padding:48px 0"><h2>Nie udało się uruchomić podglądu</h2><p class="muted">Otwórz plik w aktualnej przeglądarce (Chrome, Safari, Edge lub Firefox). Szczegóły: ' + String(e) + '</p></div>';
    }
  })();
  </script>`;
}

function renderShell({ standalone }) {
  const title = `${config.brand} · ${config.tagline || 'Radar Regulacji Unii Europejskiej i Polski'}`;
  const desc = 'Signa — Radar Regulacji Unii Europejskiej i Polski. Monitoruj projekty z Brukseli, akty delegowane, komitologię, konsultacje KE oraz wdrożenia w Polsce.';
  const headStyles = standalone
    ? `<style>${buildInlinedFontsCss()}\n${css}</style>`
    : `<link rel="stylesheet" href="assets/fonts/fonts.css">\n  <link rel="stylesheet" href="assets/styles.css?v=${cssVer}">`;
  const scripts = standalone
    ? buildStandaloneScripts()
    : `<script src="assets/data.js?v=${dataVer}"></script>\n  <script src="assets/app.js?v=${jsVer}"></script>`;

  const logoSvg = `<svg class="brand-svg" width="38" height="38" viewBox="0 0 42 42" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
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
          <path class="sig-w1" d="M 24.82 5.20 A 5.10 5.10 0 0 1 31.39 8.99" stroke="#0284C7" stroke-width="2" stroke-linecap="round"/>
          <path class="sig-w2" d="M 24.14 2.17 A 8.20 8.20 0 0 1 34.36 8.07" stroke="#0284C7" stroke-width="1.8" stroke-linecap="round" stroke-opacity="0.52"/>
        </svg>`;
  const faviconRaw = `<svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg"><rect width="40" height="40" rx="9" fill="#1E3A8A"/><polygon points="18.80,6.05 19.48,7.67 21.23,7.81 19.89,8.96 20.30,10.66 18.80,9.75 17.30,10.66 17.71,8.96 16.37,7.81 18.12,7.67" fill="#FFFFFF"/><polygon points="29.37,12.15 30.04,13.77 31.79,13.91 30.46,15.06 30.86,16.76 29.37,15.85 27.87,16.76 28.27,15.06 26.94,13.91 28.69,13.77" fill="#FFFFFF"/><polygon points="31.00,18.25 31.68,19.87 33.43,20.01 32.09,21.16 32.50,22.86 31.00,21.95 29.50,22.86 29.91,21.16 28.57,20.01 30.32,19.87" fill="#FFFFFF"/><polygon points="29.37,24.35 30.04,25.97 31.79,26.11 30.46,27.26 30.86,28.96 29.37,28.05 27.87,28.96 28.27,27.26 26.94,26.11 28.69,25.97" fill="#FFFFFF"/><polygon points="24.90,28.82 25.58,30.44 27.33,30.58 25.99,31.72 26.40,33.43 24.90,32.52 23.40,33.43 23.81,31.72 22.47,30.58 24.22,30.44" fill="#FFFFFF"/><polygon points="18.80,30.45 19.48,32.07 21.23,32.21 19.89,33.36 20.30,35.06 18.80,34.15 17.30,35.06 17.71,33.36 16.37,32.21 18.12,32.07" fill="#FFFFFF"/><polygon points="12.70,28.82 13.38,30.44 15.13,30.58 13.79,31.72 14.20,33.43 12.70,32.52 11.20,33.43 11.61,31.72 10.27,30.58 12.02,30.44" fill="#FFFFFF"/><polygon points="8.23,24.35 8.91,25.97 10.66,26.11 9.33,27.26 9.73,28.96 8.23,28.05 6.74,28.96 7.14,27.26 5.81,26.11 7.56,25.97" fill="#FFFFFF"/><polygon points="6.60,18.25 7.28,19.87 9.03,20.01 7.69,21.16 8.10,22.86 6.60,21.95 5.10,22.86 5.51,21.16 4.17,20.01 5.92,19.87" fill="#FFFFFF"/><polygon points="8.23,12.15 8.91,13.77 10.66,13.91 9.33,15.06 9.73,16.76 8.23,15.85 6.74,16.76 7.14,15.06 5.81,13.91 7.56,13.77" fill="#FFFFFF"/><polygon points="12.70,7.68 13.38,9.30 15.13,9.45 13.79,10.59 14.20,12.30 12.70,11.38 11.20,12.30 11.61,10.59 10.27,9.45 12.02,9.30" fill="#FFFFFF"/><circle cx="24.90" cy="10.23" r="2.55" fill="#38BDF8"/><path d="M 23.45 5.76 A 4.70 4.70 0 0 1 29.50 9.26" stroke="#38BDF8" stroke-width="1.9" stroke-linecap="round"/><path d="M 22.81 2.93 A 7.60 7.60 0 0 1 32.27 8.40" stroke="#38BDF8" stroke-width="1.7" stroke-linecap="round" stroke-opacity="0.52"/></svg>`;
  const faviconHref = standalone ? `data:image/svg+xml,${encodeURIComponent(faviconRaw)}` : `favicon.svg?v=${shortHash(faviconRaw)}`;

  const siteUrl = config.domain ? `https://${config.domain.replace(/^https?:\/\//, '').replace(/\/+$/, '')}/` : '';
  const ogSrcPath = path.join(ROOT, 'src/media/og-signa.png');
  const ogVer = fs.existsSync(ogSrcPath) ? shortHash(fs.readFileSync(ogSrcPath)) : '2';
  const ogImageUrl = siteUrl ? `${siteUrl}assets/media/og-signa.png?v=${ogVer}` : '';
  const ana = config.analytics || {};
  let analyticsTag = '';
  if (!standalone) {
    if (ana.umamiWebsiteId) {
      const uSrc = ana.umamiScriptUrl || 'https://cloud.umami.is/script.js';
      const uDom = ana.domains ? ` data-domains="${ana.domains}"` : '';
      analyticsTag = `\n  <script defer src="${uSrc}" data-website-id="${ana.umamiWebsiteId}"${uDom}></script>`;
    } else if (ana.goatcounterCode) {
      analyticsTag = `\n  <script data-goatcounter="https://${ana.goatcounterCode}.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>`;
    }
  }
  return `<!DOCTYPE html>
<html lang="pl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${desc}">
  ${siteUrl ? `<link rel="canonical" href="${siteUrl}">\n  <meta property="og:url" content="${siteUrl}">` : ''}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${config.brand}">
  <meta property="og:locale" content="pl_PL">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${desc}">
  ${ogImageUrl ? `<meta property="og:image" content="${ogImageUrl}">\n  <meta property="og:image:width" content="1200">\n  <meta property="og:image:height" content="630">\n  <meta name="twitter:card" content="summary_large_image">\n  <meta name="twitter:title" content="${title}">\n  <meta name="twitter:description" content="${desc}">\n  <meta name="twitter:image" content="${ogImageUrl}">` : ''}
  <link rel="icon" type="image/svg+xml" href="${faviconHref}">
  ${headStyles}${analyticsTag}
</head>
<body>
  <header class="site-header">
    <div class="wrap header-row">
      <a class="brand" href="#/">
        ${logoSvg}
        <span class="brand-word">${config.brand}</span>
      </a>
      <nav class="main-nav" aria-label="Nawigacja główna">
        <a href="#/" data-r="">Start</a>
        <a href="#/projekty" data-r="projekty">Wyszukiwarka</a>
        <a href="#/radar/przemysl" data-r="radar/przemysl">Przemysł</a>
        <a href="#/radar/cyber" data-r="radar/cyber">Cyber</a>
        <a href="#/radar/esg" data-r="radar/esg">ESG i Energia</a>
        <a href="#/radar/finanse" data-r="radar/finanse">Finanse</a>
        <a href="#/kalendarz" data-r="kalendarz">Terminy</a>
      </nav>
      <div class="header-right">
        <a class="header-link" href="#/o-nas" data-r="o-nas">O nas</a>
        <button type="button" class="header-cta" onclick="window.__openContactModal({source:'Nawigacja górna'})">Alerty</button>
        <button type="button" class="watch-pill" onclick="window.__openDrawer()">
          <span>Obserwowane</span>
          <span class="watch-count" id="watch-count">0</span>
        </button>
      </div>
    </div>
  </header>

  <main id="app"><div class="wrap" style="padding:64px 0;color:#64748B">Ładowanie bazy spraw z UE i Polski…</div></main>

  <footer class="site-footer">
    <div class="wrap footer-grid">
      <div class="footer-brand">
        <div class="footer-brand-name">${config.brand}</div>
        <div class="footer-tagline">${config.tagline || 'Radar Regulacji Unii Europejskiej i Polski'}</div>
        <p class="footer-note">Monitoring regulacji Unii Europejskiej i Polski oparty na oficjalnych rejestrach publicznych. Serwis ma charakter informacyjny i nie stanowi porady prawnej.</p>
      </div>
      <div class="footer-col">
        <div class="footer-col-h">Radary</div>
        <a href="#/radar/przemysl">Przemysł &amp; Produkt</a>
        <a href="#/radar/cyber">Cyber &amp; Produkty Cyfrowe</a>
        <a href="#/radar/esg">ESG &amp; Energia</a>
        <a href="#/radar/finanse">Finanse &amp; Płatności</a>
      </div>
      <div class="footer-col">
        <div class="footer-col-h">Narzędzia</div>
        <a href="#/projekty">Wyszukiwarka</a>
        <a href="#/kalendarz">Terminy</a>
        <a href="#/konsultacje">Konsultacje KE</a>
        <a href="#/opoznienia">Opóźnienia i TSUE</a>
      </div>
      <div class="footer-col">
        <div class="footer-col-h">Informacje</div>
        <a href="#/o-nas">O nas</a>
        <a href="#/zrodla">Źródła i RODO</a>
        <a href="#/zrodla?sekcja=rodo">Prywatność</a>
        <a href="#kontakt" onclick="event.preventDefault();window.__openContactModal({source:'Stopka'})">Kontakt</a>
      </div>
    </div>
  </footer>

  <div class="overlay" id="overlay" onclick="window.__closeDrawer()"></div>
  <aside class="drawer" id="drawer" aria-label="Obserwowane i alerty">
    <div class="drawer-head">
      <div>
        <div style="font-weight:700;font-size:15px">Obserwowane</div>
        <div class="xs muted">Zapisane lokalnie w Twojej przeglądarce</div>
      </div>
      <button type="button" class="icon-close" onclick="window.__closeDrawer()" aria-label="Zamknij">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    <div class="drawer-body" id="drawer-body"></div>
  </aside>

  <div class="contact-overlay" id="contact-overlay" onclick="window.__closeContactModal()"></div>
  <div class="contact-modal" id="contact-modal" role="dialog" aria-modal="true" aria-labelledby="contact-modal-title">
    <div class="contact-modal-head">
      <div>
        <div class="contact-modal-title" id="contact-modal-title">Porozmawiajmy o Signa</div>
        <div class="contact-modal-sub" id="contact-modal-sub">Zostaw kontakt — odezwiemy się bezpośrednio.</div>
      </div>
      <button type="button" class="icon-close" onclick="window.__closeContactModal()" aria-label="Zamknij">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    <div class="contact-modal-body" id="contact-modal-body"></div>
  </div>

  ${scripts}
  <!-- BUILD_SYNC_PENDING -->
</body>
</html>`;
}

const FAVICON_SVG = `<svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="40" height="40" rx="9" fill="#1E3A8A"/>
  <polygon points="18.80,6.05 19.48,7.67 21.23,7.81 19.89,8.96 20.30,10.66 18.80,9.75 17.30,10.66 17.71,8.96 16.37,7.81 18.12,7.67" fill="#FFFFFF"/>
  <polygon points="29.37,12.15 30.04,13.77 31.79,13.91 30.46,15.06 30.86,16.76 29.37,15.85 27.87,16.76 28.27,15.06 26.94,13.91 28.69,13.77" fill="#FFFFFF"/>
  <polygon points="31.00,18.25 31.68,19.87 33.43,20.01 32.09,21.16 32.50,22.86 31.00,21.95 29.50,22.86 29.91,21.16 28.57,20.01 30.32,19.87" fill="#FFFFFF"/>
  <polygon points="29.37,24.35 30.04,25.97 31.79,26.11 30.46,27.26 30.86,28.96 29.37,28.05 27.87,28.96 28.27,27.26 26.94,26.11 28.69,25.97" fill="#FFFFFF"/>
  <polygon points="24.90,28.82 25.58,30.44 27.33,30.58 25.99,31.72 26.40,33.43 24.90,32.52 23.40,33.43 23.81,31.72 22.47,30.58 24.22,30.44" fill="#FFFFFF"/>
  <polygon points="18.80,30.45 19.48,32.07 21.23,32.21 19.89,33.36 20.30,35.06 18.80,34.15 17.30,35.06 17.71,33.36 16.37,32.21 18.12,32.07" fill="#FFFFFF"/>
  <polygon points="12.70,28.82 13.38,30.44 15.13,30.58 13.79,31.72 14.20,33.43 12.70,32.52 11.20,33.43 11.61,31.72 10.27,30.58 12.02,30.44" fill="#FFFFFF"/>
  <polygon points="8.23,24.35 8.91,25.97 10.66,26.11 9.33,27.26 9.73,28.96 8.23,28.05 6.74,28.96 7.14,27.26 5.81,26.11 7.56,25.97" fill="#FFFFFF"/>
  <polygon points="6.60,18.25 7.28,19.87 9.03,20.01 7.69,21.16 8.10,22.86 6.60,21.95 5.10,22.86 5.51,21.16 4.17,20.01 5.92,19.87" fill="#FFFFFF"/>
  <polygon points="8.23,12.15 8.91,13.77 10.66,13.91 9.33,15.06 9.73,16.76 8.23,15.85 6.74,16.76 7.14,15.06 5.81,13.91 7.56,13.77" fill="#FFFFFF"/>
  <polygon points="12.70,7.68 13.38,9.30 15.13,9.45 13.79,10.59 14.20,12.30 12.70,11.38 11.20,12.30 11.61,10.59 10.27,9.45 12.02,9.30" fill="#FFFFFF"/>
  <circle cx="24.90" cy="10.23" r="2.55" fill="#38BDF8"/>
  <path d="M 23.45 5.76 A 4.70 4.70 0 0 1 29.50 9.26" stroke="#38BDF8" stroke-width="1.9" stroke-linecap="round"/>
  <path d="M 22.81 2.93 A 7.60 7.60 0 0 1 32.27 8.40" stroke="#38BDF8" stroke-width="1.7" stroke-linecap="round" stroke-opacity="0.52"/>
</svg>
`;
fs.writeFileSync(path.join(PUB, 'favicon.svg'), FAVICON_SVG, 'utf8');
fs.writeFileSync(path.join(ASSETS, 'styles.css'), css, 'utf8');
fs.writeFileSync(path.join(ASSETS, 'app.js'), js, 'utf8');
const SRC_MEDIA = path.join(ROOT, 'src', 'media');
if (fs.existsSync(SRC_MEDIA)) {
  const PUB_MEDIA = path.join(ASSETS, 'media');
  fs.mkdirSync(PUB_MEDIA, { recursive: true });
  for (const f of fs.readdirSync(SRC_MEDIA)) {
    const srcP = path.join(SRC_MEDIA, f);
    if (fs.statSync(srcP).isFile()) fs.copyFileSync(srcP, path.join(PUB_MEDIA, f));
  }
}
fs.writeFileSync(path.join(ASSETS, 'data.js'), `window.__SITE_CONFIG__=${safeJson(config)};window.__LAW_DATA__=${safeJson(dataset)};`, 'utf8');
fs.writeFileSync(path.join(PUB, 'index.html'), renderShell({ standalone: false }), 'utf8');
fs.writeFileSync(path.join(PUB, '.nojekyll'), '', 'utf8');
const customDomain = String(config.domain || '').replace(/^https?:\/\//, '').replace(/\/.*$/, '').trim();
if (customDomain && !customDomain.endsWith('.github.io')) {
  fs.writeFileSync(path.join(PUB, 'CNAME'), `${customDomain}\n`, 'utf8');
}
const baseOrigin = customDomain ? `https://${customDomain}` : 'https://signaradar.pl';
const lastMod = (dataset.generated || new Date().toISOString()).slice(0, 10);
fs.writeFileSync(path.join(PUB, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${baseOrigin}/sitemap.xml\n`, 'utf8');
fs.writeFileSync(
  path.join(PUB, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${baseOrigin}/</loc><lastmod>${lastMod}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>\n</urlset>\n`,
  'utf8',
);
console.log('Built production site in', PUB);

const idx = process.argv.indexOf('--standalone');
if (idx >= 0 && process.argv[idx + 1]) {
  const target = process.argv[idx + 1];
  fs.writeFileSync(target, renderShell({ standalone: true }), 'utf8');
  console.log('Built standalone HTML:', target, (fs.statSync(target).size / 1024).toFixed(1), 'KB');
}
