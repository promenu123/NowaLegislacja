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
  const title = `${config.brand} · ${config.tagline || 'Radar regulacji technicznych · UE ↔ PL'}`;
  const desc = 'Signa — radar regulacji technicznych UE ↔ PL. Monitoruj projekty wykonawcze z Brukseli, akty delegowane, konsultacje KE oraz wdrożenia w Polsce.';
  const headStyles = standalone
    ? `<style>${buildInlinedFontsCss()}\n${css}</style>`
    : `<link rel="stylesheet" href="assets/fonts/fonts.css">\n  <link rel="stylesheet" href="assets/styles.css?v=${cssVer}">`;
  const scripts = standalone
    ? buildStandaloneScripts()
    : `<script src="assets/data.js?v=${dataVer}"></script>\n  <script src="assets/app.js?v=${jsVer}"></script>`;

  const logoSvg = `<svg class="brand-svg" width="38" height="38" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <polygon points="18.00,1.35 18.76,3.25 20.81,3.39 19.23,4.70 19.73,6.69 18.00,5.60 16.27,6.69 16.77,4.70 15.19,3.39 17.24,3.25" fill="#1E3A8A"/>
          <circle cx="24.85" cy="6.14" r="5.80" fill="#0284C7" fill-opacity="0.22"/>
          <polygon points="24.85,2.09 25.90,4.69 28.70,4.88 26.54,6.69 27.23,9.41 24.85,7.92 22.47,9.41 23.16,6.69 21.00,4.88 23.80,4.69" fill="#0284C7"/>
          <polygon points="29.86,8.20 30.63,10.10 32.67,10.24 31.10,11.55 31.60,13.54 29.86,12.45 28.13,13.54 28.63,11.55 27.06,10.24 29.10,10.10" fill="#1E3A8A"/>
          <polygon points="31.70,15.05 32.46,16.95 34.51,17.09 32.93,18.40 33.43,20.39 31.70,19.30 29.97,20.39 30.47,18.40 28.89,17.09 30.94,16.95" fill="#1E3A8A"/>
          <polygon points="29.86,21.90 30.63,23.80 32.67,23.94 31.10,25.25 31.60,27.24 29.86,26.15 28.13,27.24 28.63,25.25 27.06,23.94 29.10,23.80" fill="#1E3A8A"/>
          <polygon points="24.85,26.91 25.61,28.81 27.66,28.95 26.08,30.27 26.58,32.25 24.85,31.16 23.12,32.25 23.62,30.27 22.04,28.95 24.09,28.81" fill="#1E3A8A"/>
          <polygon points="18.00,28.75 18.76,30.65 20.81,30.79 19.23,32.10 19.73,34.09 18.00,33.00 16.27,34.09 16.77,32.10 15.19,30.79 17.24,30.65" fill="#1E3A8A"/>
          <polygon points="11.15,26.91 11.91,28.81 13.96,28.95 12.38,30.27 12.88,32.25 11.15,31.16 9.42,32.25 9.92,30.27 8.34,28.95 10.39,28.81" fill="#1E3A8A"/>
          <polygon points="6.14,21.90 6.90,23.80 8.94,23.94 7.37,25.25 7.87,27.24 6.14,26.15 4.40,27.24 4.90,25.25 3.33,23.94 5.37,23.80" fill="#1E3A8A"/>
          <polygon points="4.30,15.05 5.06,16.95 7.11,17.09 5.53,18.40 6.03,20.39 4.30,19.30 2.57,20.39 3.07,18.40 1.49,17.09 3.54,16.95" fill="#1E3A8A"/>
          <polygon points="6.14,8.20 6.90,10.10 8.94,10.24 7.37,11.55 7.87,13.54 6.14,12.45 4.40,13.54 4.90,11.55 3.33,10.24 5.37,10.10" fill="#1E3A8A"/>
          <polygon points="11.15,3.19 11.91,5.09 13.96,5.22 12.38,6.54 12.88,8.52 11.15,7.43 9.42,8.52 9.92,6.54 8.34,5.22 10.39,5.09" fill="#1E3A8A"/>
        </svg>`;
  const faviconRaw = `<svg width="36" height="36" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg"><rect width="36" height="36" rx="8" fill="#1E3A8A"/><polygon points="18.00,3.20 18.69,4.85 20.47,5.00 19.11,6.16 19.53,7.90 18.00,6.97 16.47,7.90 16.89,6.16 15.53,5.00 17.31,4.85" fill="#FFFFFF"/><circle cx="24.10" cy="7.43" r="5.20" fill="#38BDF8" fill-opacity="0.22"/><polygon points="24.10,3.83 25.05,6.12 27.52,6.32 25.64,7.94 26.22,10.35 24.10,9.05 21.98,10.35 22.56,7.94 20.68,6.32 23.15,6.12" fill="#38BDF8"/><polygon points="28.57,9.30 29.25,10.95 31.04,11.10 29.68,12.26 30.09,14.00 28.57,13.07 27.04,14.00 27.45,12.26 26.09,11.10 27.88,10.95" fill="#FFFFFF"/><polygon points="30.20,15.40 30.89,17.05 32.67,17.20 31.31,18.36 31.73,20.10 30.20,19.17 28.67,20.10 29.09,18.36 27.73,17.20 29.51,17.05" fill="#FFFFFF"/><polygon points="28.57,21.50 29.25,23.15 31.04,23.30 29.68,24.46 30.09,26.20 28.57,25.27 27.04,26.20 27.45,24.46 26.09,23.30 27.88,23.15" fill="#FFFFFF"/><polygon points="24.10,25.97 24.79,27.62 26.57,27.76 25.21,28.93 25.63,30.67 24.10,29.74 22.57,30.67 22.99,28.93 21.63,27.76 23.41,27.62" fill="#FFFFFF"/><polygon points="18.00,27.60 18.69,29.25 20.47,29.40 19.11,30.56 19.53,32.30 18.00,31.37 16.47,32.30 16.89,30.56 15.53,29.40 17.31,29.25" fill="#FFFFFF"/><polygon points="11.90,25.97 12.59,27.62 14.37,27.76 13.01,28.93 13.43,30.67 11.90,29.74 10.37,30.67 10.79,28.93 9.43,27.76 11.21,27.62" fill="#FFFFFF"/><polygon points="7.43,21.50 8.12,23.15 9.91,23.30 8.55,24.46 8.96,26.20 7.43,25.27 5.91,26.20 6.32,24.46 4.96,23.30 6.75,23.15" fill="#FFFFFF"/><polygon points="5.80,15.40 6.49,17.05 8.27,17.20 6.91,18.36 7.33,20.10 5.80,19.17 4.27,20.10 4.69,18.36 3.33,17.20 5.11,17.05" fill="#FFFFFF"/><polygon points="7.43,9.30 8.12,10.95 9.91,11.10 8.55,12.26 8.96,14.00 7.43,13.07 5.91,14.00 6.32,12.26 4.96,11.10 6.75,10.95" fill="#FFFFFF"/><polygon points="11.90,4.83 12.59,6.49 14.37,6.63 13.01,7.80 13.43,9.54 11.90,8.60 10.37,9.54 10.79,7.80 9.43,6.63 11.21,6.49" fill="#FFFFFF"/></svg>`;
  const faviconHref = standalone ? `data:image/svg+xml,${encodeURIComponent(faviconRaw)}` : `favicon.svg?v=${shortHash(faviconRaw)}`;

  const siteUrl = config.domain ? `https://${config.domain.replace(/^https?:\/\//, '').replace(/\/+$/, '')}/` : '';
  return `<!DOCTYPE html>
<html lang="pl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${desc}">
  ${siteUrl ? `<link rel="canonical" href="${siteUrl}">\n  <meta property="og:url" content="${siteUrl}">` : ''}
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${desc}">
  <link rel="icon" type="image/svg+xml" href="${faviconHref}">
  ${headStyles}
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
        <a href="#/radar/przemysl" data-r="radar/przemysl">Przemysł</a>
        <a href="#/radar/cyber" data-r="radar/cyber">Cyber</a>
        <a href="#/projekty" data-r="projekty">Wyszukiwarka</a>
        <a href="#/kalendarz" data-r="kalendarz">Terminy</a>
      </nav>
      <button type="button" class="watch-pill" onclick="window.__openDrawer()">
        <span>Obserwowane</span>
        <span class="watch-count" id="watch-count">0</span>
      </button>
    </div>
  </header>

  <main id="app"><div class="wrap" style="padding:64px 0;color:#64748B">Ładowanie bazy spraw z UE i Polski…</div></main>

  <footer class="site-footer">
    <div class="wrap footer-grid">
      <div class="footer-brand">
        <div class="footer-brand-name">${config.brand}</div>
        <div class="footer-tagline">${config.tagline || 'Radar regulacji technicznych · UE ↔ PL'}</div>
        <p class="footer-note">Monitoring regulacji technicznych UE i Polski oparty na oficjalnych rejestrach publicznych. Serwis ma charakter informacyjny i nie stanowi porady prawnej.</p>
      </div>
      <div class="footer-col">
        <div class="footer-col-h">Radary sektorowe</div>
        <a href="#/radar/przemysl">Przemysł &amp; Produkt</a>
        <a href="#/radar/cyber">Cyber &amp; Produkty Cyfrowe</a>
        <a href="#/brief/przemysl">Brief PDF: Przemysł</a>
        <a href="#/brief/cyber">Brief PDF: Cyber</a>
      </div>
      <div class="footer-col">
        <div class="footer-col-h">Narzędzia i terminy</div>
        <a href="#/projekty">Wyszukiwarka spraw</a>
        <a href="#/kalendarz">Kalendarz terminów (.ics)</a>
        <a href="#/konsultacje">Konsultacje KE i Komitologia</a>
        <a href="#/opoznienia">Opóźnienia i TSUE</a>
      </div>
      <div class="footer-col">
        <div class="footer-col-h">Informacje i kontakt</div>
        <a href="#/zrodla">Źródła i metodologia</a>
        <a href="#/zrodla?sekcja=rodo">Prywatność i RODO</a>
        ${config.contactEmail ? `<a href="mailto:${config.contactEmail}">${config.contactEmail}</a>` : ''}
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

  ${scripts}
  <!-- BUILD_SYNC_PENDING -->
</body>
</html>`;
}

const FAVICON_SVG = `<svg width="36" height="36" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="36" height="36" rx="8" fill="#1E3A8A"/>
  <polygon points="18.00,3.20 18.69,4.85 20.47,5.00 19.11,6.16 19.53,7.90 18.00,6.97 16.47,7.90 16.89,6.16 15.53,5.00 17.31,4.85" fill="#FFFFFF"/>
  <circle cx="24.10" cy="7.43" r="5.20" fill="#38BDF8" fill-opacity="0.22"/>
  <polygon points="24.10,3.83 25.05,6.12 27.52,6.32 25.64,7.94 26.22,10.35 24.10,9.05 21.98,10.35 22.56,7.94 20.68,6.32 23.15,6.12" fill="#38BDF8"/>
  <polygon points="28.57,9.30 29.25,10.95 31.04,11.10 29.68,12.26 30.09,14.00 28.57,13.07 27.04,14.00 27.45,12.26 26.09,11.10 27.88,10.95" fill="#FFFFFF"/>
  <polygon points="30.20,15.40 30.89,17.05 32.67,17.20 31.31,18.36 31.73,20.10 30.20,19.17 28.67,20.10 29.09,18.36 27.73,17.20 29.51,17.05" fill="#FFFFFF"/>
  <polygon points="28.57,21.50 29.25,23.15 31.04,23.30 29.68,24.46 30.09,26.20 28.57,25.27 27.04,26.20 27.45,24.46 26.09,23.30 27.88,23.15" fill="#FFFFFF"/>
  <polygon points="24.10,25.97 24.79,27.62 26.57,27.76 25.21,28.93 25.63,30.67 24.10,29.74 22.57,30.67 22.99,28.93 21.63,27.76 23.41,27.62" fill="#FFFFFF"/>
  <polygon points="18.00,27.60 18.69,29.25 20.47,29.40 19.11,30.56 19.53,32.30 18.00,31.37 16.47,32.30 16.89,30.56 15.53,29.40 17.31,29.25" fill="#FFFFFF"/>
  <polygon points="11.90,25.97 12.59,27.62 14.37,27.76 13.01,28.93 13.43,30.67 11.90,29.74 10.37,30.67 10.79,28.93 9.43,27.76 11.21,27.62" fill="#FFFFFF"/>
  <polygon points="7.43,21.50 8.12,23.15 9.91,23.30 8.55,24.46 8.96,26.20 7.43,25.27 5.91,26.20 6.32,24.46 4.96,23.30 6.75,23.15" fill="#FFFFFF"/>
  <polygon points="5.80,15.40 6.49,17.05 8.27,17.20 6.91,18.36 7.33,20.10 5.80,19.17 4.27,20.10 4.69,18.36 3.33,17.20 5.11,17.05" fill="#FFFFFF"/>
  <polygon points="7.43,9.30 8.12,10.95 9.91,11.10 8.55,12.26 8.96,14.00 7.43,13.07 5.91,14.00 6.32,12.26 4.96,11.10 6.75,10.95" fill="#FFFFFF"/>
  <polygon points="11.90,4.83 12.59,6.49 14.37,6.63 13.01,7.80 13.43,9.54 11.90,8.60 10.37,9.54 10.79,7.80 9.43,6.63 11.21,6.49" fill="#FFFFFF"/>
</svg>
`;
fs.writeFileSync(path.join(PUB, 'favicon.svg'), FAVICON_SVG, 'utf8');
fs.writeFileSync(path.join(ASSETS, 'styles.css'), css, 'utf8');
fs.writeFileSync(path.join(ASSETS, 'app.js'), js, 'utf8');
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
