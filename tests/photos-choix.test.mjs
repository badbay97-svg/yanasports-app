// Choix des photos par emplacement (config/photos-choix.json) et cadrage sur le point d'intérêt.
// Règles : une photo = un sport (et une catégorie) ; page d'équipe = ses photos seulement ; fiche = la personne
// seulement ; un sportif nommé n'apparaît que sur sa fiche et sur la page de son équipe ; jamais deux fois la
// même photo sur un écran ; les événements et matchs de la sélection de Guyane prennent la photo de la sélection.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { construireModele } from '../js/donnees.js';
import { forcerMaintenant, lireDateGuyane } from '../js/temps.js';
import { definirCatalogue, definirChoix, nouvelEcran, photoAdmise, photoEmplacement, photoEvenement, estSelectionGuyane,
  equipeDe, categorieDe, estNominative, pointDansFormat, fusionnerCadrage, choisirPhoto, photoDecoupe } from '../js/photos.js';
import { positionObjet, positionZoom, pointDansCadre } from '../js/cadrage.js';
import { affichesDeLaSemaine, niveauCompetition, blocAffiches } from '../js/affiches.js';
import { vueAccueil, vueSport, tuileSport } from '../js/vues.js';
import { banniereEvenement } from '../js/evenement.js';
import { carteMatch } from '../js/composants.js';
import { vueClub } from '../js/vues-match.js';

const lire = f => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const CAT = JSON.parse(lire('photos/catalogue.json'));
const CADRAGE = JSON.parse(lire('config/photos-cadrage.json'));
const REGLE = fusionnerCadrage(CAT, CADRAGE); // catalogue + réglages à la main, comme dans l'application
const CHOIX = JSON.parse(lire('config/photos-choix.json'));
const regles = JSON.parse(lire('config/regles-classement.json'));
const sources = JSON.parse(lire('config/sources.json'));
const evenements = JSON.parse(lire('config/evenements.json'));
const SPORTS = ['football', 'futsal', 'handball', 'basketball', 'volleyball', 'athletisme'];
globalThis.location ??= new URL('https://exemple.test/yanasports-app/index.html');
const avec = (f, jour = '2026-12-16') => { definirCatalogue(CAT, CADRAGE); definirChoix(CHOIX); nouvelEcran(jour); try { return f(); } finally { definirCatalogue(null); definirChoix(null); nouvelEcran(null); } };
const idsImages = html => [...String(html).matchAll(/<img class="photo[^"]*" src="photos\/web\/([\w-]+?)-(?:16x9|4x5|1x1)-\d+\.webp"/g)].map(m => m[1]);
const listes = type => Object.entries(CHOIX[type] || {});

test('Fichier de choix : chaque photo citée existe dans le catalogue', () => {
  const ids = [CHOIX.selection_guyane.photo];
  for (const type of ['tuiles', 'bandes', 'vides', 'equipes', 'fiches', 'pages', 'evenements']) for (const [, l] of listes(type)) ids.push(...l);
  for (const id of ids) assert.ok(CAT.photos[id], `${id} : inconnue de photos/catalogue.json`);
});

test('Aucun sport croisé : tuiles, bandes et écrans vides ne prennent que des photos de leur sport', () => {
  for (const type of ['tuiles', 'bandes', 'vides']) {
    for (const [cle, l] of listes(type)) {
      const sport = SPORTS.find(x => cle === x || (type === 'bandes' && cle.startsWith(`${x}_`))); // bandes : sport ou identifiant de compétition
      assert.ok(sport, `${type} : sport inconnu ${cle}`);
      for (const id of l) {
        assert.equal(CAT.photos[id].sport, sport, `${type}.${sport} : ${id} est une photo de ${CAT.photos[id].sport}`);
        assert.ok(!estNominative(CAT.photos[id]), `${type}.${sport} : ${id} montre un sportif nommé`);
      }
    }
  }
  // Jamais une photo « autre » (ex. gemima-joseph-3) en décor de sport
  for (const [id, p] of Object.entries(CAT.photos)) {
    if (p.sport === 'autre') assert.ok(!photoAdmise(p, { type: 'tuile', sport: 'athletisme' }) && !photoAdmise(p, { type: 'bande' }), id);
  }
});

test('Page d’une équipe : seulement ses photos ; fiche : seulement la personne', () => {
  for (const [eq, l] of listes('equipes')) for (const id of l) assert.equal(equipeDe(CAT.photos[id]), eq, `${eq} : ${id}`);
  for (const [nom, l] of listes('fiches')) for (const id of l) assert.equal(CAT.photos[id].sportif_suggere, nom, `${nom} : ${id}`);
  // La photo d'une autre équipe est refusée, même du même sport
  assert.ok(!photoAdmise(CAT.photos['ara-handball-4'], { type: 'equipe', sport: 'handball', equipe: 'handball-m-geldar-de-kourou' }));
  assert.ok(photoAdmise(CAT.photos['geldar-handball-3'], { type: 'equipe', sport: 'handball', equipe: 'handball-m-geldar-de-kourou' }));
  // Un sportif nommé : sur la page de son équipe, oui ; en décor, non ; sur la fiche d'un autre, non
  const colino = CAT.photos['1-mickael-colino-foot-geldar'];
  assert.ok(photoAdmise(colino, { type: 'equipe', sport: 'football', equipe: 'football-m-le-geldar-de-kourou' }));
  assert.ok(!photoAdmise(colino, { type: 'tuile', sport: 'football' }) && !photoAdmise(colino, { type: 'evenement', sport: 'football' }));
  assert.ok(!photoAdmise(colino, { type: 'fiche', sportif: 'Guy Anakaba' }));
  assert.ok(!photoAdmise(CAT.photos['gemima-joseph-2'], { type: 'page' }), 'fiche seulement');
  for (const [id, p] of Object.entries(CAT.photos)) if (estNominative(p)) assert.ok(!(p.usages || []).includes('decor'), `${id} : nommé, jamais en décor`);
});

test('Catégorie respectée : pas de photo d’équipe féminine sur une compétition masculine', () => {
  assert.equal(categorieDe(CAT.photos['ara-handball-4']), 'feminin');
  assert.equal(categorieDe(CAT.photos['geldar-handball-11']), 'masculin');
  avec(() => {
    const masc = photoEmplacement('bandes', ['handball'], ['16x9', '4x5'], { sport: 'handball', categorie: 'masculin' }, { texteDessus: true });
    nouvelEcran('2026-12-16');
    const fem = photoEmplacement('bandes', ['handball'], ['16x9', '4x5'], { sport: 'handball', categorie: 'feminin' }, { texteDessus: true });
    assert.equal(categorieDe(CAT.photos[masc.id]), 'masculin');
    assert.equal(categorieDe(CAT.photos[fem.id]), 'feminin');
    nouvelEcran('2026-12-16');
    for (const sport of ['basketball', 'futsal']) for (const categorie of ['masculin', 'feminin']) {
      nouvelEcran('2026-12-16');
      const p = photoEmplacement('bandes', [sport], ['16x9', '4x5'], { sport, categorie }, { texteDessus: true });
      assert.equal(categorieDe(CAT.photos[p.id]), categorie, `${sport} ${categorie}`);
    }
  });
});

test('Barrages de la Gold Cup : le bandeau d’accueil prend la photo de la sélection de Guyane', () => {
  const M = construireModele({ Matchs: '' }, { regles, sources, evenements, photos: CAT });
  const e = M.evenements.find(x => /Gold Cup/.test(x.titre));
  assert.ok(e, 'événement de secours « Barrages de la Gold Cup »');
  avec(() => {
    assert.ok(estSelectionGuyane(e));
    const p = photoEvenement(e);
    assert.equal(p.id, 'selection-guyane-football');
    nouvelEcran('2026-12-16');
    const html = String(banniereEvenement(e, { maintenant: lireDateGuyane('2026-12-16T10:00') }));
    assert.deepEqual(idsImages(html), ['selection-guyane-football']);
    assert.match(html, /class="banniere avec-photo"[^>]*style="--voile:0\.\d+"/);
    assert.doesNotMatch(html, /bouton-jaune/, 'pas de bouton plein sur la photo');
    const avecLien = String(banniereEvenement({ ...e, lien: 'https://exemple.test/programme' }, { maintenant: lireDateGuyane('2026-12-16T10:00') }));
    assert.match(avecLien, /class="bouton bouton-verre"/, 'bouton en verre dépoli');
  });
  // Un autre événement qui contient « Guyane » mais n'est pas la sélection
  avec(() => assert.ok(!estSelectionGuyane({ titre: 'Finale de la Coupe de Guyane', sport: { id: 'football' } })));
  avec(() => assert.ok(!estSelectionGuyane({ titre: 'Sélection régionale de handball', sport: { id: 'handball' } }), 'autre sport'));
});

test('Carte d’un match de la sélection de Guyane : photo de la sélection en haut, sans texte dessus', () => {
  const textes = { Matchs: 'competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport\n'
    + 'Gold Cup,20/03/2027,20:00,GUYANE,HAITI,,,à venir,Barrages,football\nRégional 1,20/03/2027,15:00,CLUB A,CLUB B,,,à venir,J1,football\n' };
  forcerMaintenant(lireDateGuyane('2027-03-01T10:00'));
  const M = construireModele(textes, { regles, sources, photos: CAT });
  avec(() => {
    const [sel, autre] = M.matchs.sort((a, b) => a.domicile.texte.localeCompare(b.domicile.texte)).reverse();
    assert.ok(estSelectionGuyane(sel) && !estSelectionGuyane(autre));
    const html = String(carteMatch(sel));
    assert.match(html, /class="carte-match [^"]*avec-affiche"/);
    assert.deepEqual(idsImages(html), ['selection-guyane-football']);
    assert.match(html, /alt=""/, 'photo décorative');
    nouvelEcran('2026-12-16');
    assert.deepEqual(idsImages(carteMatch(autre)), []);
  });
});

test('Accueil : jamais deux fois la même photo ; tuiles voisines différentes ; tuiles du bon sport', () => {
  const textes = Object.fromEntries(fs.readdirSync(new URL('../donnees/', import.meta.url)).filter(f => f.endsWith('.csv'))
    .map(f => [f.replace('.csv', ''), lire(`donnees/${f}`)]));
  delete textes.Evenements;
  forcerMaintenant(lireDateGuyane('2026-12-10T10:00'));
  const M = construireModele(textes, { regles, sources, evenements, photos: CAT });
  avec(() => {
    const html = String(vueAccueil(M, { favoris: new Set() }).contenu);
    const ids = idsImages(html);
    assert.equal(new Set(ids).size, ids.length, `doublon : ${ids.join(', ')}`);
    assert.equal(ids[0], 'selection-guyane-football', 'bandeau des barrages');
    // Tuiles : chaque tuile a une photo de son sport (ou le motif)
    for (const [, sport, corps] of html.matchAll(/<a class="tuile-sport[^"]*" data-sport="(\w+)"[^>]*>([\s\S]*?)<\/a>/g)) {
      if ((CHOIX.tuiles_decoupees || []).includes(sport)) { assert.match(corps, new RegExp(`photos/web/decoupes/${CHOIX.decoupes[sport][0]}\\.webp`)); continue; }
      const [id] = idsImages(corps);
      if (id) assert.equal(CAT.photos[id].sport, sport, `tuile ${sport} : ${id}`);
      else assert.ok(!(CHOIX.tuiles[sport] || []).length || sport === 'football', `tuile ${sport} sans photo`);
    }
  });
});

test('Pages de sport : photo du sport et de la catégorie de la compétition, jamais sombre sous le texte', () => {
  const sombres = Object.entries(CAT.photos).filter(([, p]) => p.qualite === 'sombre').map(([id]) => id);
  const comps = [['handball', 'Prénationale masculine', 'masculin'], ['handball', 'Prénationale féminine', 'feminin'],
    ['football', 'Régional 1', ''], ['football', 'Féminin Régional 1', 'feminin'], ['basketball', 'Pré-Nationale féminine', 'feminin'],
    ['basketball', 'Pré-Nationale masculine', 'masculin'], ['futsal', 'Futsal Régional 1', ''], ['volleyball', 'Volley senior féminin poule A', 'feminin'], ['volleyball', 'Volley senior masculin poule A', 'masculin']];
  for (const [sport, nom, cat] of comps) {
    const textes = { Matchs: `competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport\n${nom},05/09/2026,19:00,A,B,1,0,terminé,J1,${sport}\n` };
    const M = construireModele(textes, { regles, sources, photos: CAT });
    avec(() => {
      const html = String(vueSport(M, { favoris: new Set(), paquet: null }, { parties: ['sport', sport], params: new URLSearchParams() }).contenu);
      const ids = idsImages(html);
      for (const id of ids) {
        assert.equal(CAT.photos[id].sport, sport, `${nom} : ${id}`);
        assert.ok(!sombres.includes(id), `${nom} : photo sombre ${id}`);
        if (cat) assert.ok(!categorieDe(CAT.photos[id]) || categorieDe(CAT.photos[id]) === cat, `${nom} : ${id} (${categorieDe(CAT.photos[id])})`);
      }
      if (nom === 'Féminin Régional 1' || nom === 'Volley senior masculin poule A') assert.equal(ids.length, 0, `${nom} : motif de la charte`);
    });
  }
});

test('Un changement de photo se fait dans le fichier de choix, sans toucher au code', () => {
  const M = construireModele({ Matchs: '' }, { regles, sources, photos: CAT });
  const s = { id: 'handball', nom: 'Handball' };
  avec(() => assert.deepEqual(idsImages(tuileSport(M, s)), [CHOIX.tuiles.handball[0]]));
  definirCatalogue(CAT, CADRAGE); definirChoix({ ...CHOIX, tuiles: { ...CHOIX.tuiles, handball: ['ara-handball-3'] } }); nouvelEcran('2026-12-16');
  try { assert.deepEqual(idsImages(tuileSport(M, s)), ['ara-handball-3']); }
  finally { definirCatalogue(null); definirChoix(null); nouvelEcran(null); }
});

// ── Cadrage : le point d'intérêt (visages) reste visible, au-dessus du texte, à toutes les largeurs ──
test('Calcul du cadrage : le point d’intérêt va à la place voulue quand l’image le permet', () => {
  // Image 4:5 dans un cadre plus large : on peut monter ou descendre l'image
  const pos = positionObjet(640, 800, 390, 300, { x: 50, y: 48 }, { x: 50, y: 30 });
  const ici = pointDansCadre(640, 800, 390, 300, { x: 50, y: 48 }, pos);
  assert.ok(Math.abs(ici.y - 30) < 0.5, `point à ${ici.y.toFixed(1)} %`);
  // Image trop juste : position bornée (l'image ne laisse jamais de vide)
  const borne = positionObjet(1200, 675, 390, 300, { x: 50, y: 10 }, { x: 50, y: 30 });
  assert.ok(borne.y >= 0 && borne.y <= 100);
});

// Largeurs d'écran contrôlées : 360, 390, 430 (téléphones), 768 (tablette), 1280 (ordinateur)
const LARGEURS = [360, 390, 430, 768, 1280];
const largeurBloc = l => Math.min(l, 704); // contenu de 680 px au plus, bandeaux bord à bord (−12 px de chaque côté)
const largeurTuile = l => (l >= 700 ? (Math.min(l, 704) - 24 - 20) / 3 : (l - 24 - 10) / 2);
const EMPLACEMENTS = [
  // [nom, liste de photos, formats, hauteur du cadre, largeur du cadre, cible, haut de la zone de texte (en %)]
  ['bandeau d’accueil', [CHOIX.selection_guyane.photo], ['16x9', '4x5'], 300, largeurBloc, { x: 50, y: 30 }, 58],
  ...SPORTS.flatMap(s => [
    [`bande ${s}`, CHOIX.bandes[s] || [], ['4x5', '16x9'], 188, l => largeurBloc(l) * 0.64, { x: 62, y: 40 }, 80],
    [`tuile ${s}`, CHOIX.tuiles[s] || [], ['1x1'], 130, largeurTuile, { x: 50, y: 34 }, 58],
  ]),
  ...Object.entries(CHOIX.equipes).map(([eq, l]) => [`équipe ${eq}`, l, ['16x9', '4x5'], 188, largeurBloc, { x: 50, y: 30 }, 58]),
];
test('Visages jamais sous le texte : point d’intérêt visible et au-dessus de la zone de texte (360 à 1 280 px)', () => {
  const problemes = [];
  for (const [nom, ids, formats, hc, lcDe, cible, zone] of EMPLACEMENTS) {
    for (const id of ids) {
      const p = REGLE.photos[id];
      const format = formats.find(f => p.formats[f] && !(f === '16x9' && ['petite', 'floue'].includes(p.qualite)));
      if (!format) continue;
      const v = p.formats[format][0];
      const pi = pointDansFormat(p, format);
      for (const l of LARGEURS) {
        const lc = lcDe(l);
        const pos = positionObjet(v.largeur, v.hauteur, lc, hc, pi, cible);
        const ici = pointDansCadre(v.largeur, v.hauteur, lc, hc, pi, pos);
        if (!(ici.x >= 8 && ici.x <= 92 && ici.y >= 4 && ici.y < zone)) problemes.push(`${nom} · ${id} · ${l} px : point à ${ici.x.toFixed(0)} % × ${ici.y.toFixed(0)} %`);
      }
    }
  }
  assert.deepEqual(problemes, []);
});

// ── Réglages à la main (config/photos-cadrage.json) ──
test('photos-cadrage.json : identifiants du catalogue, x et y de 0 à 100, zoom de 1 à 3', () => {
  for (const [id, c] of Object.entries(CADRAGE)) {
    if (id.startsWith('_')) continue;
    assert.ok(CAT.photos[id], `${id} : inconnue de photos/catalogue.json`);
    for (const k of ['x', 'y']) assert.ok(c[k] >= 0 && c[k] <= 100, `${id} : ${k}`);
    assert.ok(c.zoom === undefined || (c.zoom >= 1 && c.zoom <= 3), `${id} : zoom`);
  }
});
const FAUSSE = (formats = {}) => ({ photos: { a: { sport: 'football', largeur: 1000, hauteur: 1000, point_interet: { x: 50, y: 50 }, qualite: 'ok', voile: 0.3,
  formats: { '1x1': [{ fichier: 'photos/web/a-1x1-480.webp', largeur: 480, hauteur: 480 }], '16x9': [{ fichier: 'photos/web/a-16x9-640.webp', largeur: 640, hauteur: 360 }], ...formats } } } });
const PLEIN = { plein: [{ fichier: 'photos/web/a-plein-1200.webp', largeur: 1000, hauteur: 1000 }] };
test('Fusion : le réglage remplace le point d’intérêt ; photo absente ou valeur illisible : valeur du catalogue', () => {
  const cat = FAUSSE();
  assert.equal(fusionnerCadrage(cat, null), cat);
  assert.deepEqual(fusionnerCadrage(cat, { b: { x: 1, y: 1 } }).photos.a, cat.photos.a);
  const r = fusionnerCadrage(cat, { _aide: 'texte', a: { x: 20, y: 'haut', zoom: 9 } }).photos.a;
  assert.deepEqual(r.point_interet, { x: 20, y: 50 });
  assert.equal(r.zoom, 3, 'zoom borné');
  assert.deepEqual(cat.photos.a.point_interet, { x: 50, y: 50 }, 'le catalogue lu n’est pas modifié');
});
test('Réglage pas encore repris par l’outil : photo entière cadrée à l’affichage ; repris : image recadrée', () => {
  const reglage = { a: { x: 50, y: 20, zoom: 1.5 } };
  const p = choisirPhoto('a', '16x9', fusionnerCadrage(FAUSSE(PLEIN), reglage));
  assert.match(p.src, /a-plein-1200/); assert.deepEqual([p.pi, p.zoom], [{ x: 50, y: 20 }, 1.5]);
  const repris = FAUSSE(PLEIN); repris.photos.a.recadrage = { x: 50, y: 20, zoom: 1.5 };
  const q = choisirPhoto('a', '16x9', fusionnerCadrage(repris, reglage));
  assert.match(q.src, /a-16x9-640/); assert.equal(q.zoom, 1);
  // Sans photo entière : l'image recadrée, avec le point d'intérêt replacé dans ce recadrage (haut de la photo : 21,9 %)
  const s = choisirPhoto('a', '16x9', fusionnerCadrage(FAUSSE(), { a: { x: 50, y: 30 } }));
  assert.match(s.src, /a-16x9-640/);
  assert.ok(Math.abs(s.pi.y - (300 - 219) / 562 * 100) < 0.3, `point à ${s.pi.y} %`);
});
test('Zoom : la fenêtre visible reste dans le cadre et contient le point d’intérêt', () => {
  assert.equal(positionZoom(1000, 1000, 300, 200, { x: 50, y: 50 }, undefined, 1).fenetre, null);
  for (const x of [0, 30, 100]) for (const y of [0, 55, 100]) for (const zoom of [1.1, 2, 3]) {
    const { y: pos, fenetre: f } = positionZoom(1000, 1000, 300, 200, { x, y }, { x: 50, y: 30 }, zoom);
    assert.ok(f.x >= -1e-6 && f.y >= -1e-6 && f.x + f.l <= 300 + 1e-6 && f.y + f.h <= 200 + 1e-6, `${x},${y},${zoom}`);
    const px = x * 3, py = y * 3 - pos / 100 * 100; // image de 300 × 300 dans un cadre de 300 × 200
    assert.ok(px >= f.x - 0.2 && px <= f.x + f.l + 0.2 && py >= f.y - 0.2 && py <= f.y + f.h + 0.2, `point visible ${x},${y},${zoom}`);
  }
});

// ── Présentations retenues le 21 décembre 2026 : B (bandes de sport), C (handball seulement), F (affiches) ──
const pageSport = (sport, nom) => {
  const M = construireModele({ Matchs: `competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport\n${nom},05/09/2026,19:00,A,B,1,0,terminé,J1,${sport}\n` }, { regles, sources, photos: CAT });
  return avec(() => String(vueSport(M, { favoris: new Set(), paquet: null }, { parties: ['sport', sport], params: new URLSearchParams() }).contenu));
};
test('Découpe qui déborde : handball masculin et futsal (plusieurs joueurs) ; aucun autre sport, même si le fichier de choix le demande', () => {
  assert.match(pageSport('handball', 'Prénationale masculine'), /bande-decoupe[\s\S]*photos\/web\/decoupes\/geldar-handball-11\.webp/);
  assert.match(pageSport('handball', 'Prénationale féminine'), /bande-demi/, 'pas de découpe de groupe féminine : demi arrière-plan');
  for (const [s, n] of [['football', 'Régional 1'], ['basketball', 'Pré-Nationale féminine'], ['athletisme', 'Meeting']]) assert.doesNotMatch(pageSport(s, n), /bande-decoupe/, s);
  for (const n of ['Futsal Régional 1', 'Futsal féminin Régional 1', 'Coupe de France futsal']) assert.match(pageSport('futsal', n), /bande-groupe[\s\S]*photos\/web\/decoupes\/montage-futsal\.webp/, n);
  assert.deepEqual(Object.keys(CHOIX.decoupes), ['handball', 'futsal']);
  definirCatalogue(CAT, CADRAGE); nouvelEcran('2026-12-16');
  try {
    definirChoix({ ...CHOIX, decoupes: { athletisme: ['athletisme-2'], football: ['selection-guyane-football'], handball: ['geldar-handball-10'] } });
    for (const s of ['athletisme', 'football', 'handball']) assert.equal(photoDecoupe(s, 'masculin'), null, `${s} (un seul sportif, ou autre sport)`);
  } finally { definirCatalogue(null); definirChoix(null); nouvelEcran(null); }
});
test('Bande du football masculin : toujours l’Étoile de Matoury, sans tour du jour ; football féminin : jamais une photo masculine', () => {
  definirCatalogue(CAT, CADRAGE); definirChoix(CHOIX);
  try {
    const bande = (jour, categorie) => { nouvelEcran(jour); return photoEmplacement('bandes', ['football'], ['4x5', '16x9'], { sport: 'football', categorie }, { chaqueJour: true }); };
    for (const jour of ['2026-12-31', '2027-01-01', '2027-01-02']) {
      assert.equal(bande(jour, 'masculin')?.id, 'etoile-matoury-foot', jour);
      assert.equal(bande(jour, 'feminin'), null, jour);
    }
  } finally { definirCatalogue(null); definirChoix(null); nouvelEcran(null); }
});
const MATCHS = `competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport
Régional 2,2027-01-08,18:00,A,B,,,à venir,,football
Pré-Nationale masculine,2027-01-08,19:00,C,D,,,à venir,,basket
Prénationale masculine,2027-01-10,10:00,ASC LE GELDAR DE KOUROU,F,,,à venir,,handball
Coupe de Guyane,2027-01-09,15:45,G,H,,,à venir,,football
Régional 1,2027-01-09,18:00,I,J,,,à venir,,football
Régional 1,2027-01-09,15:45,K,L,,,reporté,,football
Régional 1,2027-01-11,15:45,M,N,,,à venir,,football
Régional 1,2027-01-02,15:45,O,P,1,0,terminé,,football
`;
const noms = ms => ms.map(m => m.domicile.texte);
test('Affiches de la semaine : vendredi à dimanche, par niveau puis par heure, 3 au plus ; bloc masqué sans match', () => {
  const M = construireModele({ Matchs: MATCHS }, { regles, sources, photos: CAT });
  const le = t => lireDateGuyane(t);
  assert.deepEqual(noms(affichesDeLaSemaine(M, [], le('2027-01-06T10:00'))), ['I', 'G', 'ASC LE GELDAR DE KOUROU']);
  assert.deepEqual(noms(affichesDeLaSemaine(M, [], le('2027-01-10T23:30'))), ['I', 'G', 'ASC LE GELDAR DE KOUROU'], 'dimanche soir en Guyane : même semaine');
  assert.deepEqual(noms(affichesDeLaSemaine(M, [], le('2027-01-02T10:00'))), ['O'], 'moins de 3 matchs : ceux qui existent');
  assert.deepEqual(affichesDeLaSemaine(M, [], le('2027-02-01T10:00')), []);
  assert.deepEqual(['Régional 1', 'Coupe de Guyane', 'Prénationale féminine', 'Pré-Nationale masculine', 'Régional 2', 'Futsal Régional 1', 'Féminin Régional 1', 'Volley senior'].map(niveauCompetition), [0, 1, 2, 3, 4, 4, 4, 4]);
  // Choix forcé : dans l'ordre du fichier ; identifiant inconnu ou match d'une semaine passée : ignorés
  const id = n => M.matchs.find(m => m.domicile.texte === n).id;
  assert.deepEqual(noms(affichesDeLaSemaine(M, [id('A'), 'inconnu', id('O'), id('C')], le('2027-01-08T10:00'))), ['A', 'C']);
  assert.equal(affichesDeLaSemaine(M, [id('O')], le('2027-01-08T10:00')).length, 3, 'rien d’utilisable : choix automatique');
  forcerMaintenant(le('2027-01-08T10:00'));
  avec(() => {
    const html = String(blocAffiches(M)), ids = idsImages(html);
    assert.equal((html.match(/class="affiche[ "]/g) || []).length, 3);
    assert.equal(new Set(ids).size, ids.length, 'pas deux fois la même photo');
    assert.ok(ids.includes('etoile-matoury-foot') && !ids.includes('selection-guyane-football'), ids.join());
    for (const i of ids) assert.ok(!estNominative(CAT.photos[i]), i);
  });
  forcerMaintenant(le('2027-02-01T10:00'));
  avec(() => assert.equal(String(blocAffiches(M)), ''));
});

test('Bande d’un sport : une photo différente chaque jour, toujours de la bonne catégorie', () => {
  const textes = { Matchs: 'competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport\nPrénationale féminine,05/09/2026,19:00,A,B,1,0,terminé,J1,handball\n' };
  const M = construireModele(textes, { regles, sources, photos: CAT });
  const vues = new Set();
  for (const jour of ['2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10', '2027-01-11']) {
    avec(() => {
      const ids = idsImages(String(vueSport(M, { favoris: new Set(), paquet: null }, { parties: ['sport', 'handball'], params: new URLSearchParams() }).contenu));
      assert.equal(ids.length, 1, jour);
      assert.equal(categorieDe(CAT.photos[ids[0]]) || 'feminin', 'feminin', ids[0]);
      vues.add(ids[0]);
    }, jour);
  }
  assert.ok(vues.size >= 4, [...vues].join(', '));
  assert.ok(vues.has('ara-handball-4'), 'les photos déjà en place restent dans le tour');
});

test('Club en avant : ARA de Macouria montre ses joueuses, à l’accueil et sur la page du club', () => {
  assert.ok(!CHOIX.vignettes_clubs.includes('handball-m-ara-de-macouria'));
  for (const [club, id] of Object.entries(CHOIX.club_en_avant)) assert.ok(CHOIX.equipes[id] && club, id);
  const textes = { Matchs: 'competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport\n'
    + 'Prénationale masculine,05/09/2026,19:00,ASC ARA DE MACOURIA,B,1,0,terminé,J1,handball\nPrénationale féminine,05/09/2026,19:00,ASC ARA DE MACOURIA,B,1,0,terminé,J1,handball\n' };
  const M = construireModele(textes, { regles, sources, photos: CAT, clubs: JSON.parse(fs.readFileSync(new URL('../config/clubs.json', import.meta.url), 'utf8')) });
  const page = qs => avec(() => idsImages(String(vueClub(M, { favoris: new Set(), paquet: null }, { parties: ['club', 'asc-ara-de-macouria'], params: new URLSearchParams(qs) }).contenu)))[0];
  assert.equal(page(''), 'ara-handball-4');
  assert.match(page('s=handball-masculin'), /^ara-handball-m-/);
});
