// Application installable et hors ligne : le service worker garde tous les fichiers nécessaires.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const racine = new URL('../', import.meta.url);
const lire = chemin => fs.readFileSync(new URL(chemin, racine), 'utf8');
const sw = lire('sw.js');
const coquille = [...sw.match(/const COQUILLE = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);

test('Version du cache : yanasports-v54', () => {
  assert.match(sw, /const CACHE = 'yanasports-v54'/);
});

test('Page de test des photos (exemples/) : jamais mise en cache, jamais indexée, jamais liée depuis l’application', () => {
  assert.match(sw, /\/exemples\//, 'sw.js doit laisser passer exemples/ sans le garder');
  assert.ok(!coquille.some(f => f.startsWith('exemples/')));
  for (const f of ['photos.html', 'cadrage.html']) assert.match(lire(`exemples/${f}`), /<meta name="robots" content="noindex/, f);
  assert.doesNotMatch(lire('exemples/cadrage.html'), /document\.cookie|localStorage|sessionStorage/, 'page de réglage : ni cookie ni mémoire');
  for (const f of ['index.html', ...fs.readdirSync(new URL('js/', racine)).map(f => `js/${f}`)]) assert.doesNotMatch(lire(f), /exemples\//, f);
});

test('Chaque fichier de l’application est gardé pour le hors-ligne', () => {
  const attendus = [
    'index.html', 'manifest.webmanifest', 'css/app.css', 'photos/catalogue.json',
    ...fs.readdirSync(new URL('js/', racine)).filter(f => f.endsWith('.js')).map(f => `js/${f}`),
    ...fs.readdirSync(new URL('config/', racine)).filter(f => f.endsWith('.json')).map(f => `config/${f}`),
    ...fs.readdirSync(new URL('fonts/', racine)).filter(f => f.endsWith('.woff2')).map(f => `fonts/${f}`),
  ];
  for (const f of attendus) assert.ok(coquille.includes(f), `${f} absent de sw.js (COQUILLE)`);
  for (const f of coquille) if (f !== './') assert.ok(fs.existsSync(new URL(f, racine)), `${f} listé dans sw.js mais introuvable`);
});

test('Manifeste : nom, couleurs de la charte, icônes 192 et 512', () => {
  const m = JSON.parse(lire('manifest.webmanifest'));
  assert.equal(m.name, 'Yanasports');
  assert.equal(m.display, 'standalone');
  assert.equal(m.theme_color, '#0b2e17');
  assert.equal(m.background_color, '#0b2e17');
  for (const t of ['192x192', '512x512']) assert.ok(m.icons.some(i => i.sizes === t), `icône ${t}`);
  for (const i of m.icons) assert.ok(fs.existsSync(new URL(i.src, racine)), i.src);
});

test('Aucune requête vers un autre site que la feuille Google (pas de traceur, pas de police en ligne)', () => {
  const fichiers = ['index.html', 'css/app.css', 'sw.js', ...fs.readdirSync(new URL('js/', racine)).map(f => `js/${f}`)];
  for (const f of fichiers) {
    const texte = lire(f);
    for (const [url] of texte.matchAll(/https?:\/\/[^\s'"`)<>]+/g)) {
      let hote;
      try { hote = new URL(url.replace(/[${}].*$/, '')).hostname; } catch { continue; } // « https://… » dans un commentaire
      if (!hote) continue;
      // Liens que l'on OUVRE (pas des requêtes) : cartes, médias, sources officielles, licence
      const lienOuvert = /google\.[a-z]+$|openstreetmap|w3\.org|wa\.me|ffbb|fff\.fr|ffhandball|ffvolley|github/.test(hote);
      assert.ok(hote === 'docs.google.com' || lienOuvert, `${f} : ${url}`);
    }
    assert.doesNotMatch(texte, /googletagmanager|google-analytics|facebook\.net|fonts\.googleapis/, f);
  }
  assert.doesNotMatch(lire('index.html'), /<script[^>]+src="https?:/);
});

test('Police : fichier local de moins de 40 Ko et sa licence OFL', () => {
  const polices = fs.readdirSync(new URL('fonts/', racine)).filter(f => f.endsWith('.woff2'));
  assert.ok(polices.length >= 1);
  for (const f of polices) assert.ok(fs.statSync(new URL(`fonts/${f}`, racine)).size <= 40 * 1024, f);
  assert.match(lire('fonts/OFL.txt'), /SIL OPEN FONT LICENSE/i);
  assert.match(lire('css/app.css'), /font-display:\s*swap/);
});

import zlib from 'node:zlib';
// Limite relevée de 60 à 64 Ko en décembre 2026 (photos plus visibles : choix des photos par emplacement,
// voile local propre à chaque photo, cadrage sur le point d'intérêt — environ 4 Ko compressés de plus).
// Puis à 66 Ko (logos des clubs : image, repli sur les initiales, mini-logos des classements — environ 1,5 Ko).
// Puis à 72 Ko (cadrage réglable et ses 31 réglages, bandes de sport, affiches de la semaine, vignettes des clubs — environ 6 Ko).
// Puis à 76 Ko (noms des équipes, clubs et favoris par club : config/clubs.json et js/clubs.js — environ 4 Ko).
// 22 décembre 2026 : plafond passé de 76 à 80 Ko pour config/lieux.json (adresses des stades et salles ; le lieu de chaque match est dans la feuille).
// Puis à 82 Ko (recherche : champ et loupe ; noms affichés des compétitions ; config/corrections.json). Le moteur js/recherche.js, lui, ne se charge qu'à l'ouverture.
// 23 décembre 2026 : 86 Ko (photos de 5 clubs de plus dans config/photos-choix.json, choix du sport sur la page d'un club).
// 27 décembre 2026 : 86 Ko (classements et logos groupés sur la page d'un club, mise à jour automatique).
// 31 décembre 2026 : 90 Ko (place pour les scores et les dates du relevé automatique dans config/corrections.json).
test('Accueil léger : 90 Ko compressés au plus (hors photos et police)', () => {
  // Modules chargés au démarrage : app.js et ses imports statiques (les autres pages se chargent à l'ouverture)
  const vus = new Set();
  const suivre = f => {
    if (vus.has(f)) return; vus.add(f);
    for (const [, dep] of lire(f).matchAll(/^import [^;]*? from '\.\/([\w-]+\.js)';/gm)) suivre(`js/${dep}`);
  };
  suivre('js/app.js');
  assert.ok(!vus.has('js/audit.js') && !vus.has('js/vues-verification.js'), 'l’audit ne doit pas charger avec l’accueil');
  assert.ok(!vus.has('js/recherche.js'), 'la recherche ne doit pas charger avec l’accueil');
  const fichiers = ['index.html', 'css/app.css', 'manifest.webmanifest', ...vus,
    ...fs.readdirSync(new URL('config/', racine)).filter(f => f.endsWith('.json')).map(f => `config/${f}`)];
  const total = fichiers.reduce((s, f) => s + zlib.gzipSync(fs.readFileSync(new URL(f, racine)), { level: 9 }).length, 0);
  assert.ok(total <= 90 * 1024, `${(total / 1024).toFixed(1)} Ko compressés`);
});

test('Logo officiel : source intacte, versions légères, icônes et en-tête', async () => {
  const index = lire('index.html');
  // En-tête : le logo, texte alternatif « Yanasports », plus de logotype en texte
  assert.match(index, /<img class="logo-image" src="charte\/logo-80\.webp" srcset="charte\/logo-80\.webp 1x, charte\/logo-160\.webp 2x"[^>]* alt="Yanasports">/);
  assert.doesNotMatch(index, /logo-texte|logo-trait|icone\.svg/);
  assert.match(index, /rel="apple-touch-icon" sizes="180x180" href="apple-touch-icon\.png"/);
  assert.match(index, /rel="icon" href="icons\/favicon-32\.png"/);
  const m = JSON.parse(lire('manifest.webmanifest'));
  assert.ok(m.icons.some(i => i.purpose === 'maskable' && i.sizes === '512x512'));
  for (const f of ['charte/logo-80.webp', 'charte/logo-160.webp', 'apple-touch-icon.png', 'icons/icone-180.png', 'icons/icone-masquable-512.png', 'icons/favicon-32.png', 'icons/favicon-48.png']) {
    assert.ok(fs.existsSync(new URL(f, racine)), f);
    assert.ok(coquille.includes(f), `${f} absent de sw.js`);
  }
  let sharp;
  try { sharp = (await import('sharp')).default; } catch { return; } // outil d'images non installé : contrôle des tailles sauté
  const source = await sharp(fs.readFileSync(new URL('charte/logo.png', racine))).metadata();
  assert.deepEqual([source.width, source.height], [910, 860], 'logo source modifié');
  // En-tête : emblème sans fond (charte/logo-transparent.png), coins transparents
  const emblemeSource = await sharp(fs.readFileSync(new URL('charte/logo-transparent.png', racine))).metadata();
  const ratio = emblemeSource.width / emblemeSource.height;
  for (const [f, h] of [['charte/logo-80.webp', 80], ['charte/logo-160.webp', 160]]) {
    const x = await sharp(fs.readFileSync(new URL(f, racine))).metadata();
    assert.equal(x.height, h, f);
    assert.ok(Math.abs(x.width / x.height - ratio) < 0.02, `${f} : proportions`);
    const coin = await sharp(fs.readFileSync(new URL(f, racine))).ensureAlpha().extract({ left: 0, top: 0, width: 1, height: 1 }).raw().toBuffer();
    assert.equal(coin[3], 0, `${f} : fond transparent`);
  }
  for (const [f, c] of [['apple-touch-icon.png', 180], ['apple-touch-icon-precomposed.png', 180], ['icons/icone-180.png', 180], ['icons/icone-192.png', 192], ['icons/icone-512.png', 512], ['icons/icone-masquable-512.png', 512], ['icons/favicon-32.png', 32]]) {
    const x = await sharp(fs.readFileSync(new URL(f, racine))).metadata();
    assert.deepEqual([x.width, x.height], [c, c], f);
  }
  // Icône masquable : rien d'autre que le fond en dehors des 80 % du centre
  const { data, info } = await sharp(fs.readFileSync(new URL('icons/icone-masquable-512.png', racine))).raw().toBuffer({ resolveWithObject: true });
  const px = (x, y) => [...data.slice((y * info.width + x) * info.channels, (y * info.width + x) * info.channels + 3)].join();
  const fond = px(0, 0);
  for (let k = 0; k < 512; k += 4) for (const [x, y] of [[k, 50], [k, 461], [50, k], [461, k]]) assert.equal(px(x, y), fond, `masquable : pixel ${x},${y} hors zone sûre`);
});
