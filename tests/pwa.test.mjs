// Application installable et hors ligne : le service worker garde tous les fichiers nécessaires.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const racine = new URL('../', import.meta.url);
const lire = chemin => fs.readFileSync(new URL(chemin, racine), 'utf8');
const sw = lire('sw.js');
const coquille = [...sw.match(/const COQUILLE = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);

test('Version du cache : yanasports-v4', () => {
  assert.match(sw, /const CACHE = 'yanasports-v4'/);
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
test('Accueil léger : 60 Ko compressés au plus (hors photos et police)', () => {
  // Modules chargés au démarrage : app.js et ses imports statiques (les autres pages se chargent à l'ouverture)
  const vus = new Set();
  const suivre = f => {
    if (vus.has(f)) return; vus.add(f);
    for (const [, dep] of lire(f).matchAll(/^import [^;]*? from '\.\/([\w-]+\.js)';/gm)) suivre(`js/${dep}`);
  };
  suivre('js/app.js');
  assert.ok(!vus.has('js/audit.js') && !vus.has('js/vues-verification.js'), 'l’audit ne doit pas charger avec l’accueil');
  const fichiers = ['index.html', 'css/app.css', 'manifest.webmanifest', ...vus,
    ...fs.readdirSync(new URL('config/', racine)).filter(f => f.endsWith('.json')).map(f => `config/${f}`)];
  const total = fichiers.reduce((s, f) => s + zlib.gzipSync(fs.readFileSync(new URL(f, racine)), { level: 9 }).length, 0);
  assert.ok(total <= 60 * 1024, `${(total / 1024).toFixed(1)} Ko compressés`);
});
