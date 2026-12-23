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

  const logoSvg = `<svg class="brand-svg" width="32" height="32" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <polygon points="18.00,3.15 18.53,4.67 20.14,4.70 18.86,5.68 19.32,7.22 18.00,6.30 16.68,7.22 17.14,5.68 15.86,4.70 17.47,4.67" fill="#1E3A8A"/>
          <circle cx="24.30" cy="7.09" r="5.94" fill="#0284C7" fill-opacity="0.20"/>
          <polygon points="24.30,3.49 25.15,5.92 27.72,5.98 25.67,7.53 26.42,10.00 24.30,8.53 22.18,10.00 22.93,7.53 20.88,5.98 23.45,5.92" fill="#0284C7"/>
          <polygon points="28.91,9.45 29.44,10.97 31.05,11.00 29.77,11.98 30.23,13.52 28.91,12.60 27.59,13.52 28.06,11.98 26.77,11.00 28.38,10.97" fill="#1E3A8A"/>
          <polygon points="30.60,15.75 31.13,17.27 32.74,17.30 31.46,18.28 31.92,19.82 30.60,18.90 29.28,19.82 29.74,18.28 28.46,17.30 30.07,17.27" fill="#1E3A8A"/>
          <polygon points="28.91,22.05 29.44,23.57 31.05,23.60 29.77,24.58 30.23,26.12 28.91,25.20 27.59,26.12 28.06,24.58 26.77,23.60 28.38,23.57" fill="#1E3A8A"/>
          <polygon points="24.30,26.66 24.83,28.18 26.44,28.22 25.16,29.19 25.62,30.73 24.30,29.81 22.98,30.73 23.44,29.19 22.16,28.22 23.77,28.18" fill="#1E3A8A"/>
          <polygon points="18.00,28.35 18.53,29.87 20.14,29.90 18.86,30.88 19.32,32.42 18.00,31.50 16.68,32.42 17.14,30.88 15.86,29.90 17.47,29.87" fill="#1E3A8A"/>
          <polygon points="11.70,26.66 12.23,28.18 13.84,28.22 12.56,29.19 13.02,30.73 11.70,29.81 10.38,30.73 10.84,29.19 9.56,28.22 11.17,28.18" fill="#1E3A8A"/>
          <polygon points="7.09,22.05 7.62,23.57 9.23,23.60 7.94,24.58 8.41,26.12 7.09,25.20 5.77,26.12 6.23,24.58 4.95,23.60 6.56,23.57" fill="#1E3A8A"/>
          <polygon points="5.40,15.75 5.93,17.27 7.54,17.30 6.26,18.28 6.72,19.82 5.40,18.90 4.08,19.82 4.54,18.28 3.26,17.30 4.87,17.27" fill="#1E3A8A"/>
          <polygon points="7.09,9.45 7.62,10.97 9.23,11.00 7.94,11.98 8.41,13.52 7.09,12.60 5.77,13.52 6.23,11.98 4.95,11.00 6.56,10.97" fill="#1E3A8A"/>
          <polygon points="11.70,4.84 12.23,6.36 13.84,6.39 12.56,7.37 13.02,8.91 11.70,7.99 10.38,8.91 10.84,7.37 9.56,6.39 11.17,6.36" fill="#1E3A8A"/>
        </svg>`;
  const faviconRaw = `<svg width="36" height="36" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg"><rect width="36" height="36" rx="8" fill="#1E3A8A"/><polygon points="18.00,4.80 18.47,6.15 19.90,6.18 18.76,7.05 19.18,8.42 18.00,7.60 16.82,8.42 17.24,7.05 16.10,6.18 17.53,6.15" fill="#FFFFFF"/><circle cx="23.60" cy="8.30" r="5.28" fill="#38BDF8" fill-opacity="0.20"/><polygon points="23.60,5.10 24.35,7.26 26.64,7.31 24.82,8.70 25.48,10.89 23.60,9.58 21.72,10.89 22.38,8.70 20.56,7.31 22.85,7.26" fill="#38BDF8"/><polygon points="27.70,10.40 28.17,11.75 29.60,11.78 28.46,12.65 28.88,14.02 27.70,13.20 26.52,14.02 26.94,12.65 25.80,11.78 27.23,11.75" fill="#FFFFFF"/><polygon points="29.20,16.00 29.67,17.35 31.10,17.38 29.96,18.25 30.38,19.62 29.20,18.80 28.02,19.62 28.44,18.25 27.30,17.38 28.73,17.35" fill="#FFFFFF"/><polygon points="27.70,21.60 28.17,22.95 29.60,22.98 28.46,23.85 28.88,25.22 27.70,24.40 26.52,25.22 26.94,23.85 25.80,22.98 27.23,22.95" fill="#FFFFFF"/><polygon points="23.60,25.70 24.07,27.05 25.50,27.08 24.36,27.95 24.78,29.32 23.60,28.50 22.42,29.32 22.84,27.95 21.70,27.08 23.13,27.05" fill="#FFFFFF"/><polygon points="18.00,27.20 18.47,28.55 19.90,28.58 18.76,29.45 19.18,30.82 18.00,30.00 16.82,30.82 17.24,29.45 16.10,28.58 17.53,28.55" fill="#FFFFFF"/><polygon points="12.40,25.70 12.87,27.05 14.30,27.08 13.16,27.95 13.58,29.32 12.40,28.50 11.22,29.32 11.64,27.95 10.50,27.08 11.93,27.05" fill="#FFFFFF"/><polygon points="8.30,21.60 8.77,22.95 10.20,22.98 9.06,23.85 9.48,25.22 8.30,24.40 7.12,25.22 7.54,23.85 6.40,22.98 7.83,22.95" fill="#FFFFFF"/><polygon points="6.80,16.00 7.27,17.35 8.70,17.38 7.56,18.25 7.98,19.62 6.80,18.80 5.62,19.62 6.04,18.25 4.90,17.38 6.33,17.35" fill="#FFFFFF"/><polygon points="8.30,10.40 8.77,11.75 10.20,11.78 9.06,12.65 9.48,14.02 8.30,13.20 7.12,14.02 7.54,12.65 6.40,11.78 7.83,11.75" fill="#FFFFFF"/><polygon points="12.40,6.30 12.87,7.65 14.30,7.68 13.16,8.55 13.58,9.92 12.40,9.10 11.22,9.92 11.64,8.55 10.50,7.68 11.93,7.65" fill="#FFFFFF"/></svg>`;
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
  <polygon points="18.00,4.80 18.47,6.15 19.90,6.18 18.76,7.05 19.18,8.42 18.00,7.60 16.82,8.42 17.24,7.05 16.10,6.18 17.53,6.15" fill="#FFFFFF"/>
  <circle cx="23.60" cy="8.30" r="5.28" fill="#38BDF8" fill-opacity="0.20"/>
  <polygon points="23.60,5.10 24.35,7.26 26.64,7.31 24.82,8.70 25.48,10.89 23.60,9.58 21.72,10.89 22.38,8.70 20.56,7.31 22.85,7.26" fill="#38BDF8"/>
  <polygon points="27.70,10.40 28.17,11.75 29.60,11.78 28.46,12.65 28.88,14.02 27.70,13.20 26.52,14.02 26.94,12.65 25.80,11.78 27.23,11.75" fill="#FFFFFF"/>
  <polygon points="29.20,16.00 29.67,17.35 31.10,17.38 29.96,18.25 30.38,19.62 29.20,18.80 28.02,19.62 28.44,18.25 27.30,17.38 28.73,17.35" fill="#FFFFFF"/>
  <polygon points="27.70,21.60 28.17,22.95 29.60,22.98 28.46,23.85 28.88,25.22 27.70,24.40 26.52,25.22 26.94,23.85 25.80,22.98 27.23,22.95" fill="#FFFFFF"/>
  <polygon points="23.60,25.70 24.07,27.05 25.50,27.08 24.36,27.95 24.78,29.32 23.60,28.50 22.42,29.32 22.84,27.95 21.70,27.08 23.13,27.05" fill="#FFFFFF"/>
  <polygon points="18.00,27.20 18.47,28.55 19.90,28.58 18.76,29.45 19.18,30.82 18.00,30.00 16.82,30.82 17.24,29.45 16.10,28.58 17.53,28.55" fill="#FFFFFF"/>
  <polygon points="12.40,25.70 12.87,27.05 14.30,27.08 13.16,27.95 13.58,29.32 12.40,28.50 11.22,29.32 11.64,27.95 10.50,27.08 11.93,27.05" fill="#FFFFFF"/>
  <polygon points="8.30,21.60 8.77,22.95 10.20,22.98 9.06,23.85 9.48,25.22 8.30,24.40 7.12,25.22 7.54,23.85 6.40,22.98 7.83,22.95" fill="#FFFFFF"/>
  <polygon points="6.80,16.00 7.27,17.35 8.70,17.38 7.56,18.25 7.98,19.62 6.80,18.80 5.62,19.62 6.04,18.25 4.90,17.38 6.33,17.35" fill="#FFFFFF"/>
  <polygon points="8.30,10.40 8.77,11.75 10.20,11.78 9.06,12.65 9.48,14.02 8.30,13.20 7.12,14.02 7.54,12.65 6.40,11.78 7.83,11.75" fill="#FFFFFF"/>
  <polygon points="12.40,6.30 12.87,7.65 14.30,7.68 13.16,8.55 13.58,9.92 12.40,9.10 11.22,9.92 11.64,8.55 10.50,7.68 11.93,7.65" fill="#FFFFFF"/>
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
