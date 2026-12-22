// Collecte des logos FFF (outils/collecter-logos-fff.mjs) : noms, regroupement des clubs, association,
// robots.txt, et déroulé d'une collecte sur un faux serveur (pauses, cache, budget, blocage 403).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lireCsv } from '../outils/logos-commun.mjs';
import {
  normaliser, memeNom, construireClubs, associer, candidatsDe, robotsPermet, collecter, cleClub,
  urlRecherche, urlLogo, lignesSources, lignesAVerifier, lignesIntrouvables, ATTENTES_BLOCAGE_MIN, SOURCE_FFF,
} from '../outils/collecter-logos-fff.mjs';

const ATTENDUS = lireCsv(fs.readFileSync(new URL('../logos/ATTENDUS.csv', import.meta.url), 'utf8'));

test('noms : minuscules, sans accents, sans ponctuation, sans AS/ASC/US/FC', () => {
  assert.equal(normaliser('A.S.C. Agouado'), 'agouado');
  assert.equal(normaliser('Zénith Piratsky'), 'zenith piratsky');
  assert.equal(normaliser('US St-Elie'), 'saint elie');
  assert.ok(memeNom('ASC Agouado', 'ASC AGOUADO'));
  assert.ok(memeNom('AJ de Balata', 'A.J. BALATA'));
  assert.ok(!memeNom('US Matoury', 'AS MATOURY'), 'sigles contradictoires');
  assert.ok(!memeNom('ASC Agouado', 'ASC AGOUADO 2000'));
});

test('clubs : 84 équipes de football et de futsal, regroupées par club (les « 2 », « 3 » avec leur club)', () => {
  const clubs = construireClubs(ATTENDUS);
  assert.equal(clubs.reduce((t, c) => t + c.equipes.length, 0), 84);
  assert.equal(clubs.length, 59);
  assert.equal(cleClub('futsal-m-montjoly-fc-2'), 'montjoly-fc');
  const yana = clubs.find(c => c.cle === 'yana-sport-elite');
  assert.equal(yana.equipes.length, 4);
  assert.ok(clubs.every(c => c.textes.length >= 1 && c.textes.length <= 3));
  assert.ok(!clubs.some(c => /basket|volley|hand/.test(c.equipes.map(q => q.id).join())));
});

test('association : sûr, à vérifier, introuvable', () => {
  const club = { noms: ['US Matoury'] };
  assert.equal(associer(club, []).statut, 'introuvable');
  assert.equal(associer(club, [{ nom: 'U.S. MATOURY', clCod: '1' }]).statut, 'sur');
  assert.equal(associer(club, [{ nom: 'US MATOURY FOOTBALL', clCod: '1' }]).statut, 'a-verifier', 'nom proche');
  // Plusieurs résultats : seulement si un seul a exactement le même nom, sigle compris
  const plusieurs = [{ nom: 'US MATOURY', clCod: '1' }, { nom: 'AS ETOILE MATOURY', clCod: '2' }];
  assert.equal(associer(club, plusieurs).choisi.clCod, '1');
  assert.equal(associer({ noms: ['Matoury'] }, plusieurs).statut, 'a-verifier');
  // Le même club en double (même clCod) ne compte qu'une fois
  assert.equal(associer(club, [{ nom: 'US MATOURY', clCod: '1' }, { nom: 'US MATOURY', clCod: '1' }]).statut, 'sur');
});

test('réponse de l’API : clé hydra:member', () => {
  const r = candidatsDe({ 'hydra:member': [{ nom: 'ASC AGOUADO', clNo: 12, clCod: 548358 }, { nom: 'sans code' }] });
  assert.deepEqual(r, [{ nom: 'ASC AGOUADO', clNo: '12', clCod: '548358' }]);
  assert.equal(urlRecherche('Grand Santi'), 'https://epreuves.fff.fr/api/data/clubs?nom=Grand%20Santi&ligue_cgNo=137');
  assert.equal(urlLogo('548358'), 'https://cdn-transverse.azureedge.net/phlogos/BC548358.jpg');
});

test('robots.txt : /api/ interdit ou permis', () => {
  assert.equal(robotsPermet('User-agent: *\nDisallow: /api/', 'Yanasports-logos', '/api/data/clubs'), false);
  assert.equal(robotsPermet('User-agent: *\nDisallow: /admin', 'Yanasports-logos', '/api/data/clubs'), true);
  assert.equal(robotsPermet('User-agent: *\nDisallow: /\nAllow: /api/data/', 'Yanasports-logos', '/api/data/clubs'), true);
  assert.equal(robotsPermet('User-agent: Yanasports-logos\nDisallow: /api\n\nUser-agent: *\nDisallow:', 'Yanasports-logos', '/api/data/clubs'), false);
  assert.equal(robotsPermet('', 'Yanasports-logos', '/api/data/clubs'), true);
});

// ── Faux serveur ──
const JPG = n => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(3000, n)]);
function faux({ clubs = {}, refus = () => false } = {}) {
  const appels = [];
  const fetch = async (url, init) => {
    appels.push({ url, init });
    const rep = (status, type, corps) => ({ status, headers: new Map([['content-type', type]]), text: async () => String(corps), arrayBuffer: async () => corps });
    if (refus(url, appels.length)) return rep(403, 'text/html', '<h1>Application Momentanément indisponible...</h1>');
    const u = new URL(url);
    if (u.hostname === 'epreuves.fff.fr') {
      const nom = u.searchParams.get('nom');
      const membres = Object.entries(clubs).filter(([n]) => n.toLowerCase().includes(nom.toLowerCase())).map(([n, cod]) => ({ nom: n, clNo: 1, clCod: cod }));
      return rep(200, 'application/ld+json; charset=utf-8', JSON.stringify({ 'hydra:member': membres }));
    }
    const cod = url.match(/BC(\d+)\.jpg$/)[1];
    return rep(200, 'image/jpeg', JPG(Number(cod) % 250));
  };
  return { fetch, appels };
}
function contexte(clubsListe, serveur, autres = {}) {
  const cache = new Map(), fichiers = new Map(), journal = [], pauses = [];
  let t = Date.parse('2026-12-16T12:00:00Z');
  const o = {
    clubs: clubsListe, etat: {}, fetch: serveur.fetch, alea: () => 0.5, maintenant: () => new Date(t),
    attendre: async ms => { pauses.push(ms); t += ms; }, userAgent: 'Yanasports-logos/1.0 (association loi 1901; contact : )',
    max: 50, test: false, sansAttente: false, choix: new Map(),
    cache: { lire: x => cache.get(x) || null, ecrire: (x, d) => cache.set(x, d) },
    fichiers: { existe: id => [...fichiers.keys()].some(f => f.startsWith(id + '.')), ecrire: (n, b) => fichiers.set(n, b), supprimer: n => fichiers.delete(n) },
    journal: x => journal.push(x), sauver: () => {}, ...autres,
  };
  return { o, cache, fichiers, journal, pauses };
}
const club = (cle, noms, textes, equipes = [`football-m-${cle}`]) => ({ cle, noms, textes, equipes: equipes.map(id => ({ id, nom: noms[0] })) });

test('collecte : test Agouado, puis logos copiés pour chaque équipe du club, une requête à la fois', async () => {
  const s = faux({ clubs: { 'ASC AGOUADO': '548358', 'US MATOURY': '111', 'AS ETOILE MATOURY': '222' } });
  const clubs = [club('asc-agouado', ['ASC Agouado'], ['Agouado'], ['football-f-asc-agouado', 'football-m-asc-agouado', 'futsal-m-asc-agouado']),
    club('us-matoury', ['US Matoury'], ['US Matoury', 'Matoury']), club('inconnu', ['FC Inconnu'], ['Inconnu', 'Nulle'])];
  const c = contexte(clubs, s, { test: true });
  await collecter(c.o);
  assert.equal(s.appels.length, 1, 'le test fait une seule requête');
  assert.equal(c.o.etat.clubs['asc-agouado'].clCod, '548358');
  assert.equal(s.appels[0].init.headers.Accept, 'application/json');
  assert.deepEqual(Object.keys(s.appels[0].init.headers).sort(), ['Accept', 'User-Agent']);

  // Série complète, même état : la recherche Agouado vient du cache
  const d = contexte(clubs, s, { etat: c.o.etat });
  for (const [k, v] of c.cache) d.cache.set(k, v);
  await collecter(d.o);
  const recherches = s.appels.filter(a => a.url.includes('/api/')).map(a => new URL(a.url).searchParams.get('nom'));
  assert.deepEqual(recherches, ['Agouado', 'US Matoury', 'Inconnu', 'Nulle'], 'jamais deux fois la même recherche');
  assert.deepEqual([...d.fichiers.keys()].sort(), ['football-f-asc-agouado.jpg', 'football-m-asc-agouado.jpg', 'football-m-us-matoury.jpg', 'futsal-m-asc-agouado.jpg']);
  assert.equal(s.appels.filter(a => a.url.includes('BC548358')).length, 1, 'un seul téléchargement par club');
  assert.equal(d.o.etat.clubs.inconnu.statut, 'introuvable');
  // Pauses de 6 à 10 s entre deux requêtes (aucune avant la première de la série)
  assert.equal(d.pauses.length, 4, "5 requêtes, 4 pauses");
  assert.ok(d.pauses.every(ms => ms >= 6000 && ms <= 10000));
  // Fichiers de résultat
  const sources = lignesSources(clubs, d.o.etat, [{ equipe: 'basketball-f-x', fichier: 'basketball-f-x.png', source: 'FFBB' }]);
  assert.equal(sources.filter(l => l.source === SOURCE_FFF).length, 4);
  assert.ok(sources.some(l => l.equipe === 'basketball-f-x'), 'les autres sources sont gardées');
  const l = sources.find(x => x.equipe === 'futsal-m-asc-agouado');
  assert.equal(l.clCod, '548358'); assert.equal(l.image, urlLogo('548358')); assert.equal(l.nom_officiel, 'ASC Agouado');
  assert.equal(lignesIntrouvables(clubs, d.o.etat).length, 1);
});

test('collecte : plusieurs candidats → à vérifier, puis choix à la main (choix-fff.csv)', async () => {
  const s = faux({ clubs: { 'AS ETOILE MATOURY': '222', 'ETOILE MATOURY FUTSAL': '333' } });
  const clubs = [club('as-et-matoury', ['AS Et. Matoury'], ['Matoury'])];
  const c = contexte(clubs, s);
  await collecter(c.o);
  assert.equal(c.o.etat.clubs['as-et-matoury'].statut, 'a-verifier');
  assert.match(lignesAVerifier(clubs, c.o.etat)[0].candidats, /AS ETOILE MATOURY \(clCod 222\)/);
  assert.equal(c.fichiers.size, 0, 'rien téléchargé sans certitude');
  const d = contexte(clubs, s, { etat: c.o.etat, choix: new Map([['as-et-matoury', '222']]) });
  for (const [k, v] of c.cache) d.cache.set(k, v);
  const avant = s.appels.length;
  await collecter(d.o);
  assert.equal(s.appels.length - avant, 1, 'seulement le logo, la recherche vient du cache');
  assert.ok(d.fichiers.has('football-m-as-et-matoury.jpg'));
});

test('collecte : --max limite la série, et la reprise continue où elle s’est arrêtée', async () => {
  const s = faux({ clubs: { 'ASC KARIB': '1', 'ASC ARMIRE': '2', 'ASC LCM': '3' } });
  const clubs = [club('asc-armire', ['ASC Armire'], ['Armire']), club('asc-karib', ['ASC Karib'], ['Karib']), club('asc-lcm', ['ASC LCM'], ['LCM'])];
  const c = contexte(clubs, s, { max: 3 });
  const r = await collecter(c.o);
  assert.equal(s.appels.length, 3);
  assert.match(r.arret, /série de 3/);
  const d = contexte(clubs, s, { etat: c.o.etat, max: 10 });
  for (const [k, v] of c.cache) d.cache.set(k, v);
  for (const [k, v] of c.fichiers) d.fichiers.set(k, v);
  await collecter(d.o);
  assert.equal(s.appels.length, 6, '3 recherches + 3 logos, sans doublon');
  assert.equal(d.fichiers.size, 3);
});

test('blocage 403 : arrêt immédiat, attente de 15 min, une seule requête de test, pauses doublées ensuite', async () => {
  let bloque = true;
  const s = faux({ clubs: { 'ASC KARIB': '1', 'ASC ARMIRE': '2' }, refus: (url, n) => bloque && n === 2 });
  const clubs = [club('asc-armire', ['ASC Armire'], ['Armire']), club('asc-karib', ['ASC Karib'], ['Karib'])];
  const c = contexte(clubs, s);
  await collecter(c.o);
  assert.ok(c.pauses.includes(ATTENTES_BLOCAGE_MIN[0] * 60000), 'attente de 15 min');
  assert.equal(c.o.etat.blocage.facteur, 2);
  assert.equal(c.o.etat.blocage.echecs, 1);
  const apres = c.pauses.slice(c.pauses.indexOf(15 * 60000) + 1);
  assert.ok(apres.every(ms => ms >= 12000), 'pauses doublées après le blocage');
  assert.equal(c.fichiers.size, 2);
});

test('blocage 403 répété : 15 min, 60 min, puis arrêt avec heure de reprise', async () => {
  const s = faux({ clubs: { 'ASC KARIB': '1' }, refus: () => true });
  const clubs = [club('asc-karib', ['ASC Karib'], ['Karib'])];
  const c = contexte(clubs, s);
  const r = await collecter(c.o);
  assert.equal(s.appels.length, 3, 'une requête + deux requêtes de test, pas une de plus');
  assert.deepEqual(c.pauses, [15 * 60000, 60 * 60000]);
  assert.equal(c.o.etat.blocage.arret, true);
  assert.ok(c.o.etat.blocage.reessayer_apres);
  assert.match(r.arret, /3 échecs/);
});

test('blocage : page HTML au lieu du JSON traitée comme un refus ; --sans-attente s’arrête sans attendre', async () => {
  const s = faux();
  s.fetch = async url => { s.appels.push({ url }); return { status: 200, headers: new Map([['content-type', 'text/html']]), text: async () => '<html>indisponible</html>' }; };
  const c = contexte([club('asc-karib', ['ASC Karib'], ['Karib'])], s, { sansAttente: true });
  await collecter(c.o);
  assert.equal(s.appels.length, 1);
  assert.deepEqual(c.pauses, []);
  assert.ok(c.o.etat.blocage.prochain_essai);
  assert.equal(c.cache.size, 0, 'une page de refus n’est pas mise en cache');
});

test('logo refusé : trop petit, pas une image, ou image identique pour plusieurs clubs', async () => {
  const s = faux({ clubs: { 'ASC KARIB': '1', 'ASC ARMIRE': '2', 'ASC LCM': '3' } });
  const base = s.fetch;
  s.fetch = async (url, init) => {
    if (url.endsWith('BC1.jpg')) { s.appels.push({ url }); return { status: 200, headers: new Map([['content-type', 'image/jpeg']]), arrayBuffer: async () => Buffer.from([0xff, 0xd8, 0xff, 1]) }; }
    if (/BC[23]\.jpg$/.test(url)) { s.appels.push({ url }); return { status: 200, headers: new Map([['content-type', 'image/jpeg']]), arrayBuffer: async () => JPG(7) }; }
    return base(url, init);
  };
  const clubs = [club('asc-karib', ['ASC Karib'], ['Karib']), club('asc-armire', ['ASC Armire'], ['Armire']), club('asc-lcm', ['ASC LCM'], ['LCM'])];
  const c = contexte(clubs, s);
  await collecter(c.o);
  assert.match(c.o.etat.clubs['asc-karib'].logo, /trop petit/);
  assert.equal(c.fichiers.size, 0, 'les deux images identiques sont retirées');
  assert.equal(c.o.etat.clubs['asc-armire'].statut, 'a-verifier');
});

test('un logo déjà déposé n’est jamais remplacé ni retéléchargé', async () => {
  const s = faux({ clubs: { 'ASC KARIB': '1' } });
  const clubs = [club('asc-karib', ['ASC Karib'], ['Karib'])];
  const c = contexte(clubs, s);
  c.fichiers.set('football-m-asc-karib.png', Buffer.from('à moi'));
  await collecter(c.o);
  assert.equal(s.appels.filter(a => a.url.includes('azureedge')).length, 0);
  assert.equal(c.fichiers.get('football-m-asc-karib.png').toString(), 'à moi');
});

test('pause longue (30 à 60 s) toutes les 10 requêtes', async () => {
  const s = faux();
  const clubs = Array.from({ length: 12 }, (_, i) => club(`club-${i}`, [`Club ${i}`], [`Nom${i}`]));
  const c = contexte(clubs, s);
  await collecter(c.o);
  assert.equal(s.appels.length, 12);
  assert.equal(c.pauses.length, 11);
  assert.ok(c.pauses[9] >= 30000 && c.pauses[9] <= 60000, 'avant la 11e requête');
  assert.ok(c.pauses.filter(ms => ms >= 30000).length === 1);
});
