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
  const title = `${config.brand} · prawo UE i Polski od A do Z`;
  const desc = 'Sprawdź, na jakim etapie jest projekt z Brukseli lub ustawa w Polsce. Dane z baz UE (CELLAR, Have Your Say, Komitologia) i polskich rejestrów (Wykaz prac RM, Sejm, ELI).';
  const headStyles = standalone
    ? `<style>${buildInlinedFontsCss()}\n${css}</style>`
    : `<link rel="stylesheet" href="assets/fonts/fonts.css">\n  <link rel="stylesheet" href="assets/styles.css?v=${cssVer}">`;
  const scripts = standalone
    ? buildStandaloneScripts()
    : `<script src="assets/data.js?v=${dataVer}"></script>\n  <script src="assets/app.js?v=${jsVer}"></script>`;

  const secPaths = `<path d="M24.2 8.8C23.7 6.1 21.1 4.5 18 4.5C14.3 4.5 11.8 6.5 11.8 9.2C11.8 11.8 13.8 13.3 18.1 15.1C22.4 16.9 24.6 18.1 24.6 20.1C24.6 21.6 22.1 22.6 18 22.6C14.6 22.6 12.1 20.8 11.5 18.4"/><path d="M11.8 27.2C12.3 29.9 14.9 31.5 18 31.5C21.7 31.5 24.2 29.5 24.2 26.8C24.2 24.2 22.2 22.7 17.9 20.9C13.6 19.1 11.4 17.9 11.4 15.9C11.4 14.4 13.9 13.4 18 13.4C21.4 13.4 23.9 15.2 24.5 17.6"/>`;
  const logoSvg = `<svg class="brand-svg" width="32" height="32" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <clipPath id="lp-top"><polygon points="0,0 34.4,0 0,34.4"/></clipPath>
            <clipPath id="lp-bot"><polygon points="1.6,36 36,1.6 36,36"/></clipPath>
          </defs>
          <g clip-path="url(#lp-bot)" stroke="#152224" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round">${secPaths}</g>
          <g transform="translate(1.1 -1.5)" clip-path="url(#lp-top)" stroke="#1E5B5E" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round">${secPaths}</g>
          <circle cx="29.6" cy="6.4" r="3" fill="#E0533C"/>
        </svg>`;
  const faviconRaw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect width="36" height="36" rx="9" fill="#152224"/><defs><clipPath id="t"><polygon points="0,0 33.8,0 0,33.8"/></clipPath><clipPath id="b"><polygon points="2.2,36 36,2.2 36,36"/></clipPath></defs><g clip-path="url(#b)" fill="none" stroke="#F3F6F6" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">${secPaths}</g><g transform="translate(1.3 -1.6)" clip-path="url(#t)" fill="none" stroke="#62C7C9" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">${secPaths}</g><circle cx="29.6" cy="6.4" r="3.2" fill="#E0533C"/></svg>`;
  const faviconHref = `data:image/svg+xml,${encodeURIComponent(faviconRaw)}`;

  return `<!DOCTYPE html>
<html lang="pl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${desc}">
  <link rel="icon" type="image/svg+xml" href="${faviconHref}">
  ${headStyles}
</head>
<body>
  <header class="site-header">
    <div class="wrap header-row">
      <a class="brand" href="#/">
        ${logoSvg}
        <span class="brand-word"><span>Legis</span><span class="brand-pulse">Pulse</span></span>
      </a>
      <nav class="main-nav" aria-label="Nawigacja">
        <a href="#/" data-r="">Start</a>
        <a href="#/projekty" data-r="projekty">Wyszukiwarka</a>
        <a href="#/opoznienia" data-r="opoznienia">Opóźnienia i TSUE</a>
        <a href="#/konsultacje" data-r="konsultacje">Konsultacje KE</a>
        <a href="#/kalendarz" data-r="kalendarz">Kalendarz .ics</a>
        <a href="#/zrodla" data-r="zrodla">Źródła</a>
      </nav>
      <button type="button" class="watch-pill" onclick="window.__openDrawer()">
        <span>Obserwowane</span>
        <span class="watch-count" id="watch-count">0</span>
      </button>
    </div>
  </header>

  <main id="app"><div class="wrap" style="padding:64px 0;color:#607477">Ładowanie bazy spraw z UE i Polski…</div></main>

  <footer class="site-footer">
    <div class="wrap footer-row">
      <span><b>${config.brand}</b> · Oficjalne dane UE i RP. Informacja, nie porada prawna.</span>
      <span class="footer-links">
        <a href="#/projekty">Wyszukiwarka</a>
        <a href="#/kalendarz">Kalendarz .ics</a>
        <a href="#/zrodla">Źródła i RODO</a>
      </span>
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

fs.writeFileSync(path.join(ASSETS, 'styles.css'), css, 'utf8');
fs.writeFileSync(path.join(ASSETS, 'app.js'), js, 'utf8');
fs.writeFileSync(path.join(ASSETS, 'data.js'), `window.__SITE_CONFIG__=${safeJson(config)};window.__LAW_DATA__=${safeJson(dataset)};`, 'utf8');
fs.writeFileSync(path.join(PUB, 'index.html'), renderShell({ standalone: false }), 'utf8');
fs.writeFileSync(path.join(PUB, '.nojekyll'), '', 'utf8');
console.log('Built production site in', PUB);

const idx = process.argv.indexOf('--standalone');
if (idx >= 0 && process.argv[idx + 1]) {
  const target = process.argv[idx + 1];
  fs.writeFileSync(target, renderShell({ standalone: true }), 'utf8');
  console.log('Built standalone HTML:', target, (fs.statSync(target).size / 1024).toFixed(1), 'KB');
}
