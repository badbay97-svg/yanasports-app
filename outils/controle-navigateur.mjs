// Contrôle PWA et accessibilité dans un navigateur de téléphone SIMULÉ (iPhone et Android),
// en mode avion et en connexion lente. Résultats à recopier dans docs/TESTS.md.
//
// Facultatif : demande Playwright et Chromium (présents sur la machine de contrôle). Ce n'est pas un vrai
// Safari ni un vrai téléphone : la liste de docs/TESTS.md reste à faire à la main sur les téléphones.
//
// Usage, dans le dossier yanasports-app :
//   python3 -m http.server 8080 --bind 127.0.0.1      (dans un autre terminal)
//   node outils/controle-navigateur.mjs [adresse]      (par défaut http://127.0.0.1:8080/index.html)
// La feuille est seulement lue, comme par l'application.

import { createRequire } from 'node:module';

let playwright;
try { playwright = createRequire(import.meta.url)('playwright'); }
catch { console.log('Playwright n’est pas installé : faites le contrôle à la main avec docs/TESTS.md.'); process.exit(0); }
const { chromium, devices } = playwright;

const BASE = process.argv[2] || 'http://127.0.0.1:8080/index.html';
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined;
const nav = await chromium.launch(proxy ? { proxy } : {});
const bilan = [];
const noter = (appareil, controle, ok, detail = '') => {
  bilan.push({ appareil, controle, ok, detail });
  console.log(`${ok ? '✓' : '✗'} [${appareil}] ${controle}${detail ? ' — ' + detail : ''}`);
};
const attendreContenu = page => page.waitForFunction(() => {
  const c = document.querySelector('#contenu');
  return c && c.textContent.trim() && !/Chargement/.test(c.textContent);
}, null, { timeout: 60000 });

const PAGES = [
  ['Accueil', '#/'], ['Sports', '#/sports'], ['Football R1, classement', '#/sport/football?c=football_regional_1&v=classement'],
  ['Basket, résultats', '#/sport/basketball?v=resultats'], ['Actus', '#/actus'], ['Ailleurs', '#/ailleurs'],
  ['Plus', '#/plus'], ['Vérifier la feuille', '#/plus/verification'],
];

// Contrôles d'accessibilité sur la page affichée
const auditerPage = page => page.evaluate(() => {
  const visible = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[hidden]'); };
  const nom = el => (el.getAttribute('aria-label') || (el.getAttribute('aria-labelledby') || '').split(' ').map(id => document.getElementById(id)?.textContent || '').join(' ')
    || el.textContent || [...el.querySelectorAll('img[alt]')].map(i => i.alt).join(' ') || el.getAttribute('title') || '').trim();
  const interactifs = [...document.querySelectorAll('a[href], button, summary, input, select, textarea, [role="button"], [tabindex]:not([tabindex="-1"])')].filter(visible);
  const sansNom = interactifs.filter(el => !nom(el)).map(el => el.outerHTML.slice(0, 80));
  // Cibles tactiles : 44 × 44 px au moins, sauf liens dans une phrase (exception admise par les règles d'accessibilité)
  const dansTexte = el => el.tagName === 'A' && getComputedStyle(el).display === 'inline' && el.parentElement
    && /^(P|LI|SPAN|SMALL|STRONG|EM|TD|DD)$/.test(el.parentElement.tagName) && el.parentElement.textContent.trim().length > el.textContent.trim().length + 3;
  const petites = interactifs.filter(el => !dansTexte(el)).map(el => [el, el.getBoundingClientRect()])
    .filter(([, r]) => r.width < 44 - 0.5 || r.height < 44 - 0.5)
    .map(([el, r]) => `${el.tagName.toLowerCase()} « ${nom(el).slice(0, 30)} » ${Math.round(r.width)}×${Math.round(r.height)}`);
  const imagesSansAlt = [...document.querySelectorAll('img')].filter(i => !i.hasAttribute('alt')).length;
  const titres = [...document.querySelectorAll('h1, h2, h3, h4')].filter(visible).map(t => Number(t.tagName[1]));
  const sauts = titres.filter((n, i) => i > 0 && n > titres[i - 1] + 1).length;
  const debord = document.scrollingElement.scrollWidth - innerWidth;
  return { lang: document.documentElement.lang, sansNom, petites, imagesSansAlt, h1: titres.filter(n => n === 1).length, sauts, debord,
    regionVivante: !!document.querySelector('[aria-live]') };
});

for (const [appareil, profil] of [['iPhone 13 (simulé)', devices['iPhone 13']], ['Pixel 7 (simulé)', devices['Pixel 7']]]) {
  const ctx = await nav.newContext({ ...profil, serviceWorkers: 'allow' });
  const page = await ctx.newPage();
  const erreurs = []; page.on('pageerror', e => erreurs.push(e.message));
  const autresSites = new Set();
  page.on('request', r => { const u = new URL(r.url()); if (!['127.0.0.1', 'localhost', 'docs.google.com'].includes(u.hostname) && !u.hostname.endsWith('googleusercontent.com')) autresSites.add(u.hostname); });

  // 1. Premier chargement, installation (manifeste, service worker)
  const t0 = Date.now();
  await page.goto(BASE + '#/'); await attendreContenu(page);
  noter(appareil, 'Accueil affiché (premier chargement, connexion normale)', true, `${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const manifeste = await page.evaluate(async () => { const l = document.querySelector('link[rel="manifest"]'); if (!l) return null; const m = await (await fetch(l.href)).json(); return m; });
  noter(appareil, 'Manifeste : nom, plein écran, icônes 192 et 512, icône masquable',
    !!manifeste && manifeste.display === 'standalone' && ['192x192', '512x512'].every(t => manifeste.icons.some(i => i.sizes === t)) && manifeste.icons.some(i => i.purpose === 'maskable'));
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); await attendreContenu(page);
  noter(appareil, 'Service worker actif après rechargement', await page.evaluate(() => !!navigator.serviceWorker.controller));

  // 2. Accessibilité, page par page, taille de texte normale puis « très grande »
  for (const taille of ['normal', 'tres-grand']) {
    await page.evaluate(t => { if (t === 'normal') localStorage.removeItem('yanasports-taille'); else localStorage.setItem('yanasports-taille', t); }, taille);
    for (const [nomPage, h] of PAGES) {
      await page.goto(BASE + h); await attendreContenu(page); await page.waitForTimeout(300);
      const a = await auditerPage(page);
      const probleme = [a.lang !== 'fr' && 'langue', a.sansNom.length && `${a.sansNom.length} élément(s) sans nom`, a.imagesSansAlt && 'image sans texte alternatif',
        a.h1 !== 1 && `${a.h1} titre(s) h1`, a.sauts && 'niveau de titre sauté', a.debord > 1 && `déborde de ${a.debord} px`].filter(Boolean);
      noter(appareil, `${nomPage} · texte ${taille === 'normal' ? 'normal' : 'très grand'} : lecteur d’écran, débordement`, !probleme.length, probleme.join(', '));
      if (taille === 'normal') noter(appareil, `${nomPage} : cibles tactiles ≥ 44 px`, !a.petites.length, a.petites.slice(0, 6).join(' ; '));
    }
  }
  await page.evaluate(() => localStorage.removeItem('yanasports-taille'));

  // 3. Mode avion : on coupe le réseau, on rouvre, on navigue (pages chargées à la demande comprises)
  await page.goto(BASE + '#/sport/football?c=football_regional_1&v=resultats'); await attendreContenu(page);
  const ficheMatch = await page.locator('a.carte-match').first().getAttribute('href');
  for (const [, h] of PAGES) { await page.goto(BASE + h); await attendreContenu(page); }
  await page.goto(BASE + ficheMatch); await attendreContenu(page);
  await ctx.setOffline(true);
  await page.goto(BASE + '#/'); await attendreContenu(page);
  const bandeau = await page.locator('#bandeau, .bandeau-hors-ligne, [role="status"]').allTextContents();
  noter(appareil, 'Mode avion : l’accueil s’ouvre, bandeau « Données du … · Pas de connexion »', /Pas de connexion/.test(bandeau.join(' ')), bandeau.join(' ').replace(/\s+/g, ' ').slice(0, 90));
  let horsLigneOk = true;
  for (const [nomPage, h] of [...PAGES, ['Fiche de match', ficheMatch]]) {
    await page.goto(BASE + h); await attendreContenu(page);
    if (/pas encore été enregistrée|Impossible de charger/.test(await page.locator('#contenu').textContent())) { horsLigneOk = false; noter(appareil, `Mode avion : ${nomPage}`, false); }
  }
  noter(appareil, 'Mode avion : toutes les pages contrôlées restent consultables', horsLigneOk);
  await ctx.setOffline(false);
  noter(appareil, 'Aucune erreur JavaScript', !erreurs.length, erreurs.slice(0, 3).join(' | '));
  noter(appareil, 'Aucune requête vers un autre site que la feuille', !autresSites.size, [...autresSites].join(', '));
  await ctx.close();
}

// 4. Mouvements réduits : aucune animation ni transition quand le téléphone le demande
{
  const ctx = await nav.newContext({ ...devices['Pixel 7'], reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(BASE + '#/'); await attendreContenu(page);
  const animes = await page.evaluate(() => [...document.querySelectorAll('*')].filter(el => {
    const s = getComputedStyle(el);
    const duree = v => Math.max(...v.split(',').map(x => parseFloat(x) * (x.trim().endsWith('ms') ? 1 : 1000)));
    return duree(s.transitionDuration) > 10 || (s.animationName !== 'none' && duree(s.animationDuration) > 10);
  }).map(el => el.className || el.tagName).slice(0, 5));
  noter('Pixel 7 (simulé)', 'Mouvements réduits (prefers-reduced-motion) : aucune animation', !animes.length, animes.join(', '));
  await ctx.close();
}

// 5. Connexion lente (≈ « 3G lente » : 400 kbit/s, 400 ms de latence), premier puis second chargement
{
  const ctx = await nav.newContext({ ...devices['Pixel 7'] });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 400 * 1024 / 8, uploadThroughput: 400 * 1024 / 8 });
  const t0 = Date.now();
  await page.goto(BASE + '#/', { waitUntil: 'commit' });
  await page.waitForFunction(() => document.querySelector('#contenu')?.textContent.trim(), null, { timeout: 60000 });
  const premierTexte = (Date.now() - t0) / 1000;
  const sansPageBlanche = await page.evaluate(() => /Chargement|Aujourd|Les sports/.test(document.querySelector('#contenu').textContent));
  await attendreContenu(page);
  const accueil = (Date.now() - t0) / 1000;
  noter('Pixel 7 (simulé)', 'Connexion lente, 1er chargement : texte « Chargement… » puis accueil, sans page blanche', sansPageBlanche, `premier texte ${premierTexte.toFixed(1)} s, accueil ${accueil.toFixed(1)} s`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  const t1 = Date.now();
  await page.reload({ waitUntil: 'commit' });
  await page.waitForFunction(() => /Aujourd|Les sports/.test(document.querySelector('#contenu')?.textContent || ''), null, { timeout: 60000 });
  noter('Pixel 7 (simulé)', 'Connexion lente, 2e chargement : accueil tout de suite (données enregistrées)', true, `${((Date.now() - t1) / 1000).toFixed(1)} s`);
  await ctx.close();
}

await nav.close();
const ko = bilan.filter(b => !b.ok);
console.log(`\n${bilan.length - ko.length} contrôle(s) réussi(s), ${ko.length} à revoir.`);
process.exitCode = ko.length ? 1 : 0;
