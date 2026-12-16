// Captures d'écran au format téléphone (390 × 844 px), pour comparer avant / après une modification.
//
// Facultatif : demande Playwright et Chromium (présents sur la machine de contrôle).
// Usage, dans le dossier yanasports-app :
//   node outils/captures.mjs DOSSIER PREFIXE [--demo] [--sombre] [--pleine] [--aujourdhui 2026-12-10T10:00] [--pages nom=#/route,…]
// Exemple : node outils/captures.mjs captures/apres p3 --pages accueil=#/,actus=#/actus
// --pleine : toute la hauteur de la page (sinon : ce que montre l'écran à l'ouverture).
// Un petit serveur local est lancé le temps des captures. La feuille Google est seulement lue, comme par l'application.

import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

let playwright;
try { playwright = createRequire(import.meta.url)('playwright'); }
catch { console.log('Playwright n’est pas installé : captures impossibles sur cet ordinateur.'); process.exit(0); }

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = nom => { const i = args.indexOf(`--${nom}`); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : null; };
const AVEC_VALEUR = ['--pages', '--aujourdhui'];
const [dossier = 'captures/apres', prefixe = 'capture'] = args.filter((a, i) => !a.startsWith('--') && !AVEC_VALEUR.includes(args[i - 1]));
const PAGES_PAR_DEFAUT = 'accueil=#/,sports=#/sports,actus=#/actus,ailleurs=#/ailleurs,plus=#/plus';
const pages = String(option('pages') || PAGES_PAR_DEFAUT).split(',').map(x => { const k = x.indexOf('='); return [x.slice(0, k), x.slice(k + 1)]; });

// Serveur de fichiers minimal (lecture seule, dossier de l'application)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.csv': 'text/csv', '.ico': 'image/x-icon' };
const serveur = http.createServer((req, res) => {
  const chemin = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const fichier = path.join(racine, chemin === '/' ? 'index.html' : chemin);
  if (!fichier.startsWith(racine) || !fs.existsSync(fichier) || fs.statSync(fichier).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(fichier)] || 'application/octet-stream' });
  fs.createReadStream(fichier).pipe(res);
});
await new Promise(r => serveur.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${serveur.address().port}/index.html`;

const parametres = [option('demo') && 'demo', option('aujourdhui') && `aujourdhui=${option('aujourdhui')}`].filter(Boolean).join('&');
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined;
const nav = await playwright.chromium.launch(proxy ? { proxy } : {});
const contexte = await nav.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
  colorScheme: option('sombre') ? 'dark' : 'light', locale: 'fr-FR', serviceWorkers: 'block',
});
const page = await contexte.newPage();
fs.mkdirSync(path.join(racine, dossier), { recursive: true });
let n = 0;
for (const [nom, route] of pages) {
  n++;
  await page.goto(`${base}${parametres ? `?${parametres}` : ''}${route}`);
  await page.waitForFunction(() => { const c = document.querySelector('#contenu'); return c && c.textContent.trim() && !/Chargement/.test(c.textContent); }, null, { timeout: 60000 });
  await page.waitForTimeout(600);
  const fichier = path.join(dossier, `${prefixe}-${String(n).padStart(2, '0')}-${nom}.png`);
  await page.screenshot({ path: path.join(racine, fichier), fullPage: !!option('pleine') });
  console.log(`✓ ${fichier}`);
}
await nav.close();
serveur.close();
