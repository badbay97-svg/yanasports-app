// Logos des clubs : rapprochement des noms de fichiers, contrôle des fichiers, collecte (avec un FAUX réseau :
// aucun site n'est contacté), préparation, refus, et affichage de la pastille dans l'application.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rapprocher, typeReel, nettoyerSvg, lireRefus, cleNom, initiales, lireCsv, ecrireCsv, attribuerFichiers, majColonneLogo, pageApercu } from '../outils/logos-commun.mjs';
import { collecter, pagesCompetition, versFormatAccepte, controlerImage, lirePage, clubSurPage, imagesCandidates, creerReseau, federationDe, pageBloquee, ERREURS_MAX_SOURCE } from '../outils/collecter-logos.mjs';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBPVP8 ')]);

// ── Rapprochement des noms ──
const EQUIPES = [
  { id: 'football-m-asc-le-geldar-de-kourou', nom: 'ASC Le Geldar de Kourou', sport: 'football', alias: ['Geldar'] },
  { id: 'futsal-m-asc-le-geldar-de-kourou', nom: 'ASC Le Geldar de Kourou', sport: 'futsal', alias: [] },
  { id: 'handball-f-asc-ara-de-macouria', nom: 'ASC Ara de Macouria', sport: 'handball', alias: [] },
  { id: 'handball-m-asc-ara-de-macouria', nom: 'ASC Ara de Macouria', sport: 'handball', alias: [] },
  { id: 'football-m-as-et-matoury', nom: 'AS Étoile Matoury', nomCourt: 'Étoile Matoury', sport: 'football', alias: [] },
  { id: 'basketball-f-asc-tours', nom: 'ASC Tours', sport: 'basketball', alias: [] },
];

test('rapprochement : nom de fichier égal à l’identifiant → certain', () => {
  const r = rapprocher('handball-f-asc-ara-de-macouria.png', EQUIPES);
  assert.equal(r.etat, 'certain');
  assert.deepEqual(r.equipes, ['handball-f-asc-ara-de-macouria']);
});
test('rapprochement : accents, casse, points, tirets, « logo », « ASC » ignorés → certain, équipes F et M du club', () => {
  const r = rapprocher('Logo_A.S.C.-ARA-de-Macouria.PNG', EQUIPES);
  assert.equal(r.etat, 'certain');
  assert.deepEqual(r.equipes.sort(), ['handball-f-asc-ara-de-macouria', 'handball-m-asc-ara-de-macouria']);
});
test('rapprochement : nom court reconnu → certain', () => {
  const r = rapprocher('etoile matoury.jpg', EQUIPES);
  assert.equal(r.etat, 'certain');
  assert.deepEqual(r.equipes, ['football-m-as-et-matoury']);
});
test('rapprochement : même club dans deux sports → ambigu ; le mot de sport tranche', () => {
  assert.equal(rapprocher('blason geldar de kourou.png', EQUIPES).etat, 'ambigu');
  const r = rapprocher('geldar-kourou-futsal.png', EQUIPES);
  assert.equal(r.etat, 'certain');
  assert.deepEqual(r.equipes, ['futsal-m-asc-le-geldar-de-kourou']);
});
test('rapprochement : ressemblance partielle → douteux (jamais appliqué) ; rien de commun → aucun', () => {
  const r = rapprocher('ara kourou.png', EQUIPES);
  assert.equal(r.etat, 'douteux');
  assert.deepEqual(r.equipes, []);
  assert.ok(r.candidats.length >= 1);
  assert.equal(rapprocher('photo-vacances.png', EQUIPES).etat, 'aucun');
  assert.equal(rapprocher('logo.png', EQUIPES).etat, 'aucun');
});
test('cleNom et initiales', () => {
  assert.equal(cleNom('A.S.C. Le Géldar de Kourou'), 'geldar kourou');
  assert.equal(initiales('ASC Ara de Macouria'), 'AM');
});

// ── Fichiers ──
test('vrai type lu dans les premiers octets, jamais d’après le nom', () => {
  assert.equal(typeReel(PNG), 'png');
  assert.equal(typeReel(JPG), 'jpg');
  assert.equal(typeReel(WEBP), 'webp');
  assert.equal(typeReel(Buffer.from('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"></svg>')), 'svg');
  assert.equal(typeReel(Buffer.from('<html><body>pas une image</body></html>')), null);
  assert.equal(typeReel(Buffer.from('MZ\x90\x00 programme')), null);
  assert.equal(typeReel(Buffer.from('GIF89a')), null);
});
test('SVG avec script, gestionnaire d’événement, image ou lien externe → refusé', () => {
  const svg = c => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">${c}</svg>`;
  assert.equal(nettoyerSvg(svg('<script>alert(1)</script>')), null);
  assert.equal(nettoyerSvg(svg('<circle r="4" onload="alert(1)"/>')), null);
  assert.equal(nettoyerSvg(svg('<image href="https://exemple.org/x.png"/>')), null);
  assert.equal(nettoyerSvg(svg('<a href="#x"><circle r="4"/></a>')), null);
  assert.equal(nettoyerSvg(svg('<style>@import url(https://exemple.org/a.css)</style>')), null);
  assert.equal(nettoyerSvg(svg('<foreignObject><div/></foreignObject>')), null);
  assert.equal(nettoyerSvg('<!DOCTYPE svg [<!ENTITY x "y">]>' + svg('')), null);
  const propre = nettoyerSvg(svg('<!-- note --><metadata>auteur</metadata><use href="#a"/><circle id="a" r="4" fill="#123"/>'));
  assert.ok(propre && !propre.includes('note') && !propre.includes('auteur') && propre.includes('<circle'));
});
test('contrôle d’une image : type, poids, largeur, SVG', async () => {
  const dims = largeur => async () => ({ width: largeur });
  assert.equal((await controlerImage(Buffer.from('<html></html>'), dims(500))).ok, false);
  assert.match((await controlerImage(PNG, dims(64))).raison, /trop petite/);
  assert.match((await controlerImage(Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]), dims(500))).raison, /2 Mo/);
  assert.match((await controlerImage(PNG, async () => { throw new Error('x'); })).raison, /illisible/);
  const ok = await controlerImage(PNG, dims(256));
  assert.equal(ok.ok, true);
  assert.equal(ok.ext, 'png');
  assert.equal((await controlerImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'), dims(0))).ok, false);
  assert.equal((await controlerImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>'), dims(0))).ext, 'svg');
});
test('refus de la planche : refus.csv lu, lignes vides ignorées', () => {
  const r = lireRefus('equipe,refus\nfootball-m-a,refus\nfootball-m-b,\nfootball-m-c,x\n');
  assert.deepEqual([...r].sort(), ['football-m-a', 'football-m-c']);
});
test('CSV : écriture puis lecture (virgules et guillemets)', () => {
  const t = ecrireCsv(['a', 'b'], [{ a: 'x, "y"', b: 'z' }]);
  assert.deepEqual(lireCsv(t), [{ a: 'x, "y"', b: 'z' }]);
});

// ── Collecte avec un faux réseau ──
const FED = 'https://www.ffhandball.fr/competitions/guyane/';
const PAGE_CLUB = 'https://www.ffhandball.fr/clubs/asc-ara-de-macouria/';
const IMG = 'https://www.ffhandball.fr/medias/ara.png';
function fauxReseau(pages) {
  const appels = [];
  return {
    appels,
    get requetes() { return appels.length; },
    async lire(url) {
      appels.push(url);
      const p = pages[url];
      if (!p) return { statut: 404, url, corps: Buffer.from('introuvable'), type: 'text/html' };
      if (p === 'refus') throw Object.assign(new Error('fetch failed'), { cause: { code: 'ECONNREFUSED' } });
      return { statut: p.statut || 200, url: p.url || url, corps: Buffer.isBuffer(p.corps) ? p.corps : Buffer.from(p.corps), type: '' };
    },
  };
}
const equipeAra = { id_equipe: 'handball-f-asc-ara-de-macouria', equipe: 'ASC Ara de Macouria', sport: 'Handball', sport_id: 'handball' };
const pageFed = `<html><head><title>Régional Guyane</title></head><body><img src="/bandeau.png" alt="FFHandball">
  <a href="/clubs/asc-ara-de-macouria/">ASC Ara de Macouria</a><a href="/clubs/autre/">HBC Autre</a><a href="https://pub.example.com/">Partenaire</a></body></html>`;
const pageClub = `<html><head><title>ASC Ara de Macouria — club</title><meta property="og:image" content="/medias/og.jpg"></head>
  <body><img src="/bandeau.png" alt="FFHandball"><img src="/medias/ara.png" alt="Logo ASC Ara de Macouria"><p>Club de handball de Macouria</p></body></html>`;

function options(reseau, extra = {}) {
  const ecrits = {};
  return {
    ecrits,
    o: {
      equipes: [equipeAra], departs: { handball: FED }, pages: [], reseau, etat: {}, dossier: '/faux/logos/originaux',
      deposes: new Set(), echeance: Infinity, maintenant: () => new Date('2026-12-16T10:00:00Z'),
      lireDimensions: async () => ({ width: 300 }), ecrireFichier: (f, d) => { ecrits[f] = d; }, ...extra,
    },
  };
}

test('collecte : page de compétition → page du club (nom vérifié) → logo au nom du club, provenance notée', async () => {
  const reseau = fauxReseau({ [FED]: { corps: pageFed }, [PAGE_CLUB]: { corps: pageClub }, [IMG]: { corps: PNG } });
  const { o, ecrits } = options(reseau);
  await collecter(o);
  assert.deepEqual(Object.keys(ecrits), ['/faux/logos/originaux/handball-f-asc-ara-de-macouria.png']);
  assert.equal(o.etat.trouves.length, 1);
  const t = o.etat.trouves[0];
  assert.equal(t.page, PAGE_CLUB);
  assert.equal(t.image, IMG);
  assert.equal(t.source, 'web : www.ffhandball.fr');
  assert.equal(t.date, '2026-12-16');
  assert.ok(!reseau.appels.some(u => u.includes('pub.example.com') || u.includes('/clubs/autre/')), 'aucun lien hors club ni hors fédération suivi');
  assert.ok(!reseau.appels.includes('https://www.ffhandball.fr/bandeau.png'), 'image de la page de départ écartée');
});
test('collecte : nom du club absent de la page → rien téléchargé, introuvable avec la raison', async () => {
  const reseau = fauxReseau({ [FED]: { corps: pageFed }, [PAGE_CLUB]: { corps: '<title>Autre chose</title><img src="/medias/ara.png" alt="logo">' }, [IMG]: { corps: PNG } });
  const { o, ecrits } = options(reseau);
  await collecter(o);
  assert.deepEqual(ecrits, {});
  assert.equal(o.etat.equipes[equipeAra.id_equipe].resultat, 'introuvable');
  assert.match(o.etat.equipes[equipeAra.id_equipe].raison, /nom du club ne figure pas/);
  assert.ok(!reseau.appels.includes(IMG));
});
test('collecte : fichier qui n’est pas une image ou trop petit → refusé', async () => {
  for (const [corps, dims, motif] of [[Buffer.from('<html>pas une image</html>'), 300, /premiers octets/], [PNG, 60, /trop petite/]]) {
    const reseau = fauxReseau({ [FED]: { corps: pageFed }, [PAGE_CLUB]: { corps: pageClub }, [IMG]: { corps }, 'https://www.ffhandball.fr/medias/og.jpg': { corps } });
    const { o, ecrits } = options(reseau, { lireDimensions: async () => ({ width: dims }) });
    await collecter(o);
    assert.deepEqual(ecrits, {});
    assert.match(o.etat.equipes[equipeAra.id_equipe].raison, motif);
  }
});
test('collecte : fichier déjà déposé par l’association → jamais remplacé, aucune requête', async () => {
  const reseau = fauxReseau({});
  const { o, ecrits } = options(reseau, { deposes: new Set([equipeAra.id_equipe]) });
  await collecter(o);
  assert.deepEqual(ecrits, {});
  assert.equal(reseau.appels.length, 0);
});
test('collecte : page de connexion (réseau social) → on passe sans insister', async () => {
  const FB = 'https://www.facebook.com/araMacouria';
  const reseau = fauxReseau({ [FED]: { statut: 403, corps: 'interdit' }, [FB]: { url: 'https://www.facebook.com/login/?next=x', corps: '<title>Facebook</title>' } });
  const { o, ecrits } = options(reseau, { pages: [{ id_equipe: equipeAra.id_equipe, type: 'facebook', url: FB }] });
  await collecter(o);
  assert.deepEqual(ecrits, {});
  assert.equal(o.etat.sources['web : facebook'].refus, 1);
  assert.equal(reseau.appels.filter(u => u.includes('facebook')).length, 1);
});
test('collecte : page de compétition inaccessible lue une seule fois ; source abandonnée après 5 erreurs de suite ; reprise', async () => {
  const equipes = Array.from({ length: 8 }, (_, i) => ({ ...equipeAra, id_equipe: `handball-m-club-${i}`, equipe: `Club ${i}` }));
  const pages = equipes.map((e, i) => ({ id_equipe: e.id_equipe, type: 'club', url: `https://clubs.exemple.gf/club-${i}` }));
  const reseau = fauxReseau({ [FED]: 'refus' });
  const { o } = options(reseau, { equipes, pages });
  await collecter(o);
  assert.equal(reseau.appels.filter(u => u === FED).length, 1, 'page de compétition en panne : pas redemandée');
  assert.equal(o.etat.sources['web : clubs.exemple.gf'].arretee, true);
  assert.equal(reseau.appels.filter(u => u.includes('clubs.exemple.gf')).length, ERREURS_MAX_SOURCE, 'plus aucune requête après l’abandon');
  assert.ok(Object.values(o.etat.equipes).every(e => e.resultat === 'introuvable'));
  const avant = reseau.appels.length;
  await collecter(o); // reprise : tout est déjà fait
  assert.equal(reseau.appels.length, avant);
});
test('collecte : 3 pages au plus par équipe ; arrêt propre à l’échéance', async () => {
  const liens = Array.from({ length: 6 }, (_, i) => `<a href="/clubs/ara-${i}/">ASC Ara de Macouria</a>`).join('');
  const reseau = fauxReseau({ [FED]: { corps: liens } });
  const { o } = options(reseau);
  await collecter(o);
  assert.equal(reseau.appels.filter(u => u.includes('/clubs/')).length, 3);
  const { o: o2 } = options(fauxReseau({}), { echeance: 0 });
  const r = await collecter(o2);
  assert.equal(r.arretEcheance, true);
});
test('collecte : sport sans site de fédération reconnu ni page officielle → aucune requête', async () => {
  const reseau = fauxReseau({});
  const { o } = options(reseau, { departs: { handball: 'https://www.exemple-tiers.com/logos/' } });
  await collecter(o);
  assert.equal(reseau.appels.length, 0);
  assert.match(o.etat.equipes[equipeAra.id_equipe].raison, /aucune page officielle/);
});
test('collecte : club absent de la page de départ → page de SA compétition (une seule lecture pour toutes les équipes)', async () => {
  const COMPET = 'https://www.ffhandball.fr/competitions/guyane/excellence-feminine/';
  const depart = '<a href="/competitions/guyane/excellence-feminine/">Excellence féminine</a><a href="/competitions/guyane/u13/">U13</a>';
  const reseau = fauxReseau({ [FED]: { corps: depart }, [COMPET]: { corps: pageFed }, [PAGE_CLUB]: { corps: pageClub }, [IMG]: { corps: PNG } });
  const autre = { ...equipeAra, id_equipe: 'handball-f-autre', equipe: 'HBC Inconnu', competitions: 'Excellence féminine' };
  const { o, ecrits } = options(reseau, { equipes: [{ ...equipeAra, competitions: 'Excellence féminine' }, autre] });
  await collecter(o);
  assert.equal(Object.keys(ecrits).length, 1);
  assert.equal(reseau.appels.filter(u => u === COMPET).length, 1);
  assert.ok(!reseau.appels.some(u => u.includes('/u13/')));
  assert.deepEqual(pagesCompetition({ competitions: 'Régional 1 ; Coupe de Guyane' }, [{ url: 'a', texte: 'Coupe de Guyane' }, { url: 'b', texte: 'Régional 1' }, { url: 'c', texte: 'Régional 2' }]), ['a', 'b']);
});
test('réseau : une requête par seconde au plus et User-Agent clair', async () => {
  let t = 0;
  const attentes = [], entetes = [];
  const r = creerReseau({
    userAgent: 'Yanasports', horloge: () => t, attendre: async ms => { attentes.push(ms); t += ms; },
    fetchFn: async (url, init) => { entetes.push(init.headers['User-Agent']); return new Response('ok'); },
  });
  await r.lire('https://a/'); await r.lire('https://b/');
  assert.deepEqual(attentes, [1000]);
  assert.deepEqual(entetes, ['Yanasports', 'Yanasports']);
});
test('lecture de page, fédérations, blocage', () => {
  const p = lirePage(pageClub, PAGE_CLUB);
  assert.equal(p.ogImage, 'https://www.ffhandball.fr/medias/og.jpg');
  assert.ok(clubSurPage(equipeAra, p));
  assert.deepEqual(imagesCandidates(equipeAra, p, new Set(['https://www.ffhandball.fr/bandeau.png'])), [IMG, 'https://www.ffhandball.fr/medias/og.jpg']);
  assert.equal(federationDe('https://epreuves.fff.fr/competition/x').nom, 'FFF');
  assert.equal(federationDe('https://fff.fr.exemple.com/'), null);
  assert.ok(pageBloquee({ statut: 200, url: 'https://www.instagram.com/accounts/login/' }));
  assert.ok(pageBloquee({ statut: 429, url: 'x' }));
  assert.ok(!pageBloquee({ statut: 200, url: 'https://club.fr/' }, '<p>Bienvenue</p>'));
});

// ── Préparation : rattachement, colonne logo, planche ──
test('rattachement : identifiant > correspondances.csv > rapprochement certain ; doutes à vérifier', () => {
  const { parEquipe, aVerifier } = attribuerFichiers(
    ['basketball-f-asc-tours.png', 'tours-vieux.png', 'blason ara de macouria.png', 'geldar.png', 'mystere.jpg', 'ara kourou.png'],
    EQUIPES, [{ fichier: 'mystere.jpg', equipe: 'AS Étoile Matoury' }, { fichier: 'geldar.png', equipe: 'futsal-m-asc-le-geldar-de-kourou' }]);
  assert.equal(parEquipe.get('basketball-f-asc-tours').fichier, 'basketball-f-asc-tours.png');
  assert.equal(parEquipe.get('football-m-as-et-matoury').fichier, 'mystere.jpg');
  assert.equal(parEquipe.get('futsal-m-asc-le-geldar-de-kourou').fichier, 'geldar.png');
  assert.equal(parEquipe.has('football-m-asc-le-geldar-de-kourou'), false, 'la correspondance ne vaut que pour l’équipe nommée');
  assert.equal(parEquipe.get('handball-f-asc-ara-de-macouria').fichier, 'blason ara de macouria.png');
  assert.deepEqual(aVerifier.map(a => [a.fichier, a.etat]).sort(), [['ara kourou.png', 'douteux'], ['tours-vieux.png', 'douteux']]);
});
test('rattachement : deux fichiers certains pour la même équipe → aucun pris, les deux à vérifier', () => {
  const { parEquipe, aVerifier } = attribuerFichiers(['ASC Tours.png', 'logo asc tours.jpg'], EQUIPES);
  assert.equal(parEquipe.has('basketball-f-asc-tours'), false);
  assert.equal(aVerifier.length, 2);
  assert.equal(attribuerFichiers(['x.png'], EQUIPES, [{ fichier: 'x.png', equipe: 'Club inconnu' }]).aVerifier[0].etat, 'correspondance inconnue');
});
test('colonne du logo : logo_url gardé (nom de la feuille), sinon colonne logo ajoutée ; le reste ne bouge pas', () => {
  const avant = 'id_equipe,nom_officiel,ville,logo_url\nfootball-m-a,Club A,Cayenne,\nfootball-m-b,"Club, B",Kourou,ancien.png\n';
  const r = majColonneLogo(avant, new Map([['football-m-a', 'football-m-a.webp'], ['football-m-b', '']]));
  assert.equal(r.colonne, 'logo_url');
  assert.equal(r.texte, 'id_equipe,nom_officiel,ville,logo_url\nfootball-m-a,Club A,Cayenne,football-m-a.webp\nfootball-m-b,"Club, B",Kourou,\n');
  const sans = majColonneLogo('id_equipe,nom_officiel\nfootball-m-a,Club A\n', new Map([['football-m-a', 'football-m-a.svg']]));
  assert.equal(sans.colonne, 'logo');
  assert.equal(sans.texte, 'id_equipe,nom_officiel,logo\nfootball-m-a,Club A,football-m-a.svg\n');
});
test('planche : logo ou initiales, badge « web » et case « refuser » seulement pour un logo venu du web, refus déjà faits gardés', () => {
  const html = pageApercu([
    { id: 'football-m-a', nom: 'Club <A>', sport: 'Football', fichier: 'football-m-a.webp', couleur: '#1d741b', initiales: 'CA', source: 'web : epreuves.fff.fr', page: 'https://epreuves.fff.fr/club/1' },
    { id: 'football-m-b', nom: 'Club B', sport: 'Football', fichier: 'football-m-b.webp', couleur: '#0b5fa5', initiales: 'CB', source: '' },
    { id: 'football-m-c', nom: 'Club C', sport: 'Football', fichier: '', couleur: '#c4122f', initiales: 'CC', source: '', refuse: true },
  ]);
  assert.match(html, /<img src="football-m-a\.webp" alt="Club &lt;A&gt;"/);
  assert.ok(!html.includes('Club <A>'), 'nom échappé');
  assert.equal((html.match(/class="badge">web</g) || []).length, 1);
  assert.equal((html.match(/type="checkbox"/g) || []).length, 1);
  assert.match(html, /value="football-m-a"/);
  assert.match(html, />CC</);
  assert.match(html, /const anciens = \["football-m-c"\]/);
  assert.match(html, /refus\.csv/);
  assert.match(html, /onerror=/, 'fichier absent : pas d’image cassée');
  assert.ok(!/src="https?:/.test(html), 'aucune image chargée depuis un autre site');
});

// ── Affichage dans l'application ──
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pastille, fichierLogo, miniLogo, carteMatch } from '../js/composants.js';
import { mentionLogos } from '../js/vues-plus.js';
const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('fichier du logo : nom de fichier, « oui » → .webp, démonstration ; rien d’autre', () => {
  assert.equal(fichierLogo({ id: 'football-m-a', logo: 'football-m-a.webp' }), 'logos/football-m-a.webp');
  assert.equal(fichierLogo({ id: 'football-m-a', logo: 'oui' }), 'logos/football-m-a.webp');
  assert.equal(fichierLogo({ id: 'fb-a', logo: 'demo/fb-a.svg' }), 'logos/demo/fb-a.svg');
  for (const l of ['', 'non', 'https://exemple.org/logo.png', '../secret.png', 'a b.png', 'x.gif', 'javascript:alert(1)', 'autre/x.png', '.webp']) {
    assert.equal(fichierLogo({ id: 'football-m-a', logo: l }), null, l);
  }
});
test('pastille sans logo : initiales sur la couleur de l’équipe, aucune image', () => {
  const html = String(pastille({ id: 'football-m-a', nom: 'ASC Ara de Macouria' }));
  assert.match(html, /^<span class="pastille" style="--fond-pastille:#[0-9a-f]{6}" aria-hidden="true">AM<\/span>$/);
  assert.ok(!html.includes('<img'));
});
test('pastille avec logo : rond clair, alt = nom, taille, chargement différé, repli sur les initiales si le fichier manque', () => {
  const html = String(pastille({ id: 'football-m-a', nom: 'ASC Ara de Macouria', logo: 'football-m-a.webp' }));
  assert.match(html, /class="pastille avec-logo"/);
  assert.match(html, />AM<img /, 'initiales gardées dessous pour le repli');
  assert.match(html, /src="logos\/football-m-a\.webp"/);
  assert.match(html, /alt="ASC Ara de Macouria"/);
  assert.match(html, /width="36" height="36"/);
  assert.match(html, /loading="lazy"/);
  assert.ok(!html.includes('srcset="'), '44 px : le fichier de 96 px suffit');
  assert.match(html, /onerror="[^"]*classList\.remove\(&#39;avec-logo&#39;\)[^"]*this\.remove\(\)/);
  const grand = String(pastille({ id: 'football-m-a', nom: 'Club', logo: 'football-m-a.webp' }, '', 96, null, { prioritaire: true }));
  assert.match(grand, /class="pastille pastille-96 avec-logo"/);
  assert.match(grand, /srcset="logos\/football-m-a\.webp 96w, logos\/football-m-a-192\.webp 192w" sizes="88px"/);
  assert.match(grand, /width="88" height="88"/);
  assert.ok(!grand.includes('loading="lazy"'), 'en haut de page : chargé tout de suite');
  assert.match(grand, /removeAttribute\(&#39;srcset&#39;\)/, '192 px absent : on garde le 96 px');
  const svg = String(pastille({ id: 'fb-a', nom: 'Équipe A', logo: 'demo/fb-a.svg' }, '', 64));
  assert.ok(!svg.includes('srcset="'));
});
test('nom d’équipe échappé dans le texte alternatif', () => {
  const html = String(pastille({ id: 'x', nom: 'Club "<b>"', logo: 'x.webp' }));
  assert.ok(!html.includes('<b>'));
});
test('classement : petit logo seulement s’il existe, place vide sinon', () => {
  assert.match(String(miniLogo({ id: 'a', nom: 'A', logo: 'a.webp' })), /<span class="mini-logo" aria-hidden="true"><img src="logos\/a\.webp" alt="A" width="24" height="24" loading="lazy"/);
  assert.equal(String(miniLogo({ id: 'b', nom: 'B' })), '<span class="mini-logo" aria-hidden="true"></span>');
});
test('carte de match : pastilles avec logo ou initiales', () => {
  const eq = (id, logo) => ({ id, nom: `Club ${id}`, logo, sportId: 'football' });
  const m = { id: 'm1', statut: 'a_venir', competition: { nom: 'R1', nomCourt: 'R1', sportId: 'football' }, domicile: { equipe: eq('a', 'a.webp') }, exterieur: { equipe: eq('b', '') } };
  const html = String(carteMatch(m));
  assert.equal((html.match(/class="pastille avec-logo"/g) || []).length, 1);
  assert.equal((html.match(/<img /g) || []).length, 1);
});
test('mention sur les logos : adresse de config/contact.json, sinon celle de l’association', () => {
  assert.match(String(mentionLogos({ contact: { adresse: '' } })), /Retrait sur simple demande à <a class="lien-discret" href="mailto:yanasports973@gmail\.com/);
  assert.match(String(mentionLogos({})), /mailto:yanasports973@gmail\.com/);
  const html = String(mentionLogos({ contact: { adresse: 'contact@exemple.org' } }));
  assert.match(html, /Logos : propriété de leurs clubs, utilisés pour identifier les équipes\. Retrait sur simple demande à <a class="lien-discret" href="mailto:contact@exemple\.org\?subject=/);
  assert.match(String(mentionLogos({ contact: { adresse: 'Yanasports, BP 1, Cayenne' } })), /demande à Yanasports, BP 1, Cayenne\.<\/p>/);
  const cfg = JSON.parse(fs.readFileSync(path.join(racine, 'config/contact.json'), 'utf8'));
  assert.equal(typeof cfg.adresse, 'string');
});
test('dossier logos/ : moins de 3 Mo, logos de démonstration propres, aucune image hors logos/ ni originaux sur GitHub', () => {
  let total = 0;
  const parcourir = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const c = path.join(d, f.name);
    if (f.isDirectory()) { if (f.name !== 'originaux') parcourir(c); } else total += fs.statSync(c).size;
  } };
  parcourir(path.join(racine, 'logos'));
  assert.ok(total < 3 * 1024 * 1024, `${(total / 1024 / 1024).toFixed(2)} Mo`);
  for (const f of fs.readdirSync(path.join(racine, 'logos/demo')).filter(f => f.endsWith('.svg'))) {
    assert.ok(nettoyerSvg(fs.readFileSync(path.join(racine, 'logos/demo', f), 'utf8')), f);
  }
  const ignore = fs.readFileSync(path.join(racine, '.gitignore'), 'utf8');
  assert.match(ignore, /^logos\/originaux\/$/m);
  for (const f of fs.readdirSync(path.join(racine, 'logos')).filter(f => /\.webp$/.test(f))) {
    assert.ok(fs.statSync(path.join(racine, 'logos', f)).size <= 8 * 1024, `${f} : plus de 8 Ko`);
  }
});

test('collecte : image AVIF demandée en WebP au même serveur', async () => {
  const AVIF = 'https://api.ffbb.com/assets/abc?height=300&fit=contain&format=avif';
  const WEBP_URL = 'https://api.ffbb.com/assets/abc?height=300&fit=contain&format=webp';
  const page = pageClub.replace('/medias/ara.png', AVIF);
  const reseau = fauxReseau({ [FED]: { corps: pageFed }, [PAGE_CLUB]: { corps: page }, [WEBP_URL]: { corps: WEBP } });
  const { o, ecrits } = options(reseau);
  await collecter(o);
  assert.ok(!reseau.appels.includes(AVIF));
  assert.deepEqual(Object.keys(ecrits), ['/faux/logos/originaux/handball-f-asc-ara-de-macouria.webp']);
  assert.equal(versFormatAccepte('https://x.fr/a.png?w=2'), 'https://x.fr/a.png?w=2');
});
test('collecte : même image pour plusieurs clubs (logo de la ligue, image par défaut) → refusée pour tous', async () => {
  const GENERIQUE = 'https://www.ffhandball.fr/medias/defaut.png?h=300';
  const clubs = [['asc-ara-de-macouria', 'ASC Ara de Macouria'], ['hbc-kourou', 'HBC Kourou'], ['us-matoury', 'US Matoury']];
  const pages = { [FED]: { corps: clubs.map(([s, n]) => `<a href="/clubs/${s}/">${n}</a>`).join('') }, [GENERIQUE.replace('h=300', 'h=220')]: { corps: PNG }, [GENERIQUE]: { corps: PNG } };
  for (const [s, n] of clubs) pages[`https://www.ffhandball.fr/clubs/${s}/`] = { corps: `<title>${n}</title><img src="${s === 'us-matoury' ? GENERIQUE.replace('h=300', 'h=220') : GENERIQUE}" alt="logo">` };
  const equipes = clubs.map(([s, n]) => ({ ...equipeAra, id_equipe: `handball-f-${s}`, equipe: n }));
  equipes.push({ ...equipeAra, id_equipe: 'handball-m-asc-ara-de-macouria' }); // même club, autre équipe : pas un doublon
  const supprimes = [];
  const { o } = options(fauxReseau(pages), { equipes, supprimerFichier: f => supprimes.push(f) });
  await collecter(o);
  assert.equal(o.etat.trouves.length, 0);
  assert.equal(supprimes.length, 2, 'les deux équipes d’Ara, prises avant de voir le doublon, sont retirées');
  for (const e of equipes) {
    assert.equal(o.etat.equipes[e.id_equipe].resultat, 'introuvable');
    assert.match(o.etat.equipes[e.id_equipe].raison, /image générique/);
  }
});

// logos/logos.json : l'application trouve les logos sans la colonne logo_url de l'onglet Equipes (vide)
import { construireModele } from '../js/donnees.js';
test('logos/logos.json : logo des équipes créées depuis Matchs, rien d’autre ne change', () => {
  const regles = JSON.parse(fs.readFileSync(path.join(racine, 'config/regles-classement.json'), 'utf8'));
  const matchs = 'competition,sport,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut\nRégionale 1,football,2026-12-12,19:00,Le Club A,Le Club B,1,0,terminé\n';
  const sans = construireModele({ Matchs: matchs }, { regles, sources: {} });
  const ids = [...sans.equipes.keys()];
  assert.equal(ids.length, 2);
  assert.ok([...sans.equipes.values()].every(e => !e.logo));
  const avec = construireModele({ Matchs: matchs }, { regles, sources: {}, logos: { [ids[0]]: `${ids[0]}.webp`, toString: 1 } });
  assert.equal(avec.equipes.get(ids[0]).logo, `${ids[0]}.webp`);
  assert.equal(fichierLogo(avec.equipes.get(ids[0])), `logos/${ids[0]}.webp`);
  assert.ok(!avec.equipes.get(ids[1]).logo);
  const liste = JSON.parse(fs.readFileSync(path.join(racine, 'logos/logos.json'), 'utf8'));
  for (const [id, f] of Object.entries(liste)) assert.ok(fs.existsSync(path.join(racine, 'logos', f)), `${id} : ${f} manquant`);
});
