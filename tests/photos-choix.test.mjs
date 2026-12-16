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
  equipeDe, categorieDe, estNominative, pointDansFormat } from '../js/photos.js';
import { positionObjet, pointDansCadre } from '../js/cadrage.js';
import { vueAccueil, vueSport, tuileSport } from '../js/vues.js';
import { banniereEvenement } from '../js/evenement.js';
import { carteMatch } from '../js/composants.js';

const lire = f => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const CAT = JSON.parse(lire('photos/catalogue.json'));
const CHOIX = JSON.parse(lire('config/photos-choix.json'));
const regles = JSON.parse(lire('config/regles-classement.json'));
const sources = JSON.parse(lire('config/sources.json'));
const evenements = JSON.parse(lire('config/evenements.json'));
const SPORTS = ['football', 'futsal', 'handball', 'basketball', 'volleyball', 'athletisme'];
globalThis.location ??= new URL('https://exemple.test/yanasports-app/index.html');
const avec = f => { definirCatalogue(CAT); definirChoix(CHOIX); nouvelEcran('2026-12-16'); try { return f(); } finally { definirCatalogue(null); definirChoix(null); nouvelEcran(null); } };
const idsImages = html => [...String(html).matchAll(/<img class="photo[^"]*" src="photos\/web\/([\w-]+?)-(?:16x9|4x5|1x1)-\d+\.webp"/g)].map(m => m[1]);
const listes = type => Object.entries(CHOIX[type] || {});

test('Fichier de choix : chaque photo citée existe dans le catalogue', () => {
  const ids = [CHOIX.selection_guyane.photo];
  for (const type of ['tuiles', 'bandes', 'vides', 'equipes', 'fiches', 'pages', 'evenements']) for (const [, l] of listes(type)) ids.push(...l);
  for (const id of ids) assert.ok(CAT.photos[id], `${id} : inconnue de photos/catalogue.json`);
});

test('Aucun sport croisé : tuiles, bandes et écrans vides ne prennent que des photos de leur sport', () => {
  for (const type of ['tuiles', 'bandes', 'vides']) {
    for (const [sport, l] of listes(type)) {
      assert.ok(SPORTS.includes(sport), `${type} : sport inconnu ${sport}`);
      for (const id of l) {
        assert.equal(CAT.photos[id].sport, sport, `${type}.${sport} : ${id} est une photo de ${CAT.photos[id].sport}`);
        assert.ok(!estNominative(CAT.photos[id]), `${type}.${sport} : ${id} montre un sportif nommé`);
      }
    }
  }
  // Un sport sans photo garde le motif : futsal et volley-ball n'ont pas de photo
  for (const sport of ['futsal', 'volleyball']) assert.deepEqual(CHOIX.tuiles[sport], [], sport);
  // Jamais une photo « autre » (ex. gemima-joseph-3) en décor de sport
  for (const [id, p] of Object.entries(CAT.photos)) {
    if (p.sport === 'autre') assert.ok(!photoAdmise(p, { type: 'tuile', sport: 'athletisme' }) && !photoAdmise(p, { type: 'bande' }), id);
  }
});

test('Page d’une équipe : seulement ses photos ; fiche : seulement la personne', () => {
  for (const [eq, l] of listes('equipes')) for (const id of l) assert.equal(equipeDe(CAT.photos[id]), eq, `${eq} : ${id}`);
  for (const [nom, l] of listes('fiches')) for (const id of l) assert.equal(CAT.photos[id].sportif_suggere, nom, `${nom} : ${id}`);
  // La photo d'une autre équipe est refusée, même du même sport
  assert.ok(!photoAdmise(CAT.photos['ara-handball-4'], { type: 'equipe', sport: 'handball', equipe: 'handball-m-asc-le-geldar-de-kourou' }));
  assert.ok(photoAdmise(CAT.photos['geldar-handball-3'], { type: 'equipe', sport: 'handball', equipe: 'handball-m-asc-le-geldar-de-kourou' }));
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
    assert.equal(photoEmplacement('bandes', ['basketball'], ['16x9', '4x5'], { sport: 'basketball', categorie: 'masculin' }, { texteDessus: true }), null,
      'basket masculin : aucune photo d’équipe masculine → motif');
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
    ['basketball', 'Pré-Nationale masculine', 'masculin'], ['futsal', 'Futsal Régional 1', ''], ['volleyball', 'Volley senior féminin poule A', 'feminin']];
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
      if (['futsal', 'volleyball'].includes(sport) || nom === 'Féminin Régional 1') assert.equal(ids.length, 0, `${nom} : motif de la charte`);
    });
  }
});

test('Un changement de photo se fait dans le fichier de choix, sans toucher au code', () => {
  const M = construireModele({ Matchs: '' }, { regles, sources, photos: CAT });
  const s = { id: 'handball', nom: 'Handball' };
  avec(() => assert.deepEqual(idsImages(tuileSport(M, s)), [CHOIX.tuiles.handball[0]]));
  definirCatalogue(CAT); definirChoix({ ...CHOIX, tuiles: { ...CHOIX.tuiles, handball: ['ara-handball-3'] } }); nouvelEcran('2026-12-16');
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
    [`bande ${s}`, CHOIX.bandes[s] || [], ['16x9', '4x5'], 188, largeurBloc, { x: 50, y: 32 }, 58],
    [`tuile ${s}`, CHOIX.tuiles[s] || [], ['1x1'], 130, largeurTuile, { x: 50, y: 34 }, 58],
  ]),
  ...Object.entries(CHOIX.equipes).map(([eq, l]) => [`équipe ${eq}`, l, ['16x9', '4x5'], 188, largeurBloc, { x: 50, y: 30 }, 58]),
];
test('Visages jamais sous le texte : point d’intérêt visible et au-dessus de la zone de texte (360 à 1 280 px)', () => {
  const problemes = [];
  for (const [nom, ids, formats, hc, lcDe, cible, zone] of EMPLACEMENTS) {
    for (const id of ids) {
      const p = CAT.photos[id];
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
