// Photos : préparation (outils/preparer-photos.mjs), catalogue, colonnes photo/credit_photo, règles d'affichage.
// Trois photos FACTICES servent d'essai (tests/photos-test/, aplats de couleur de la charte) :
//   factice-rouge-paysage.jpg   1600 × 900, avec auteur, copyright et position GPS fictifs (qui doivent disparaître)
//   Factice Vert Portrait.jpg   enregistrée couchée (1000 × 800) avec l'étiquette « tourner de 90° » : 800 × 1000 redressée
//   factice_bleu_carré.png      500 × 500, sans métadonnées
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { estLogo, idPhoto, planDecoupes, cadre, lireExif, fusionnerCatalogue, csvPhotos, creditSuggere, sportDuNom, valeursParDefaut, texteUsage } from '../outils/photos-commun.mjs';
import { choisirPhoto, imgPhoto, definirCatalogue, nouvelEcran, photoDe, photoDecor, photoOuDecor, estAdresseWeb, texteAlternatif, limiterPhotosVisibles } from '../js/photos.js';
import { construireModele } from '../js/donnees.js';
import { carteActu, carteSportif } from '../js/composants.js';
import { carteUne } from '../js/vues.js';
import { banniereEvenement } from '../js/evenement.js';
import { etatVide } from '../js/pictos.js';
import { lireDateGuyane } from '../js/temps.js';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const essais = path.join(racine, 'tests/photos-test');
const regles = JSON.parse(fs.readFileSync(path.join(racine, 'config/regles-classement.json'), 'utf8'));
const sources = JSON.parse(fs.readFileSync(path.join(racine, 'config/sources.json'), 'utf8'));

// Catalogue fictif construit comme le ferait l'outil, puis complété « à la main »
const entree = (id, original, l, hh, qualite = 'ok') => {
  const formats = {};
  for (const d of planDecoupes(id, l, hh, { qualite })) (formats[d.format] ||= []).push({ fichier: `photos/web/${d.nom}`, largeur: d.largeur, hauteur: d.hauteur });
  return { id, original, largeur: l, hauteur: hh, qualiteMesuree: qualite, formats };
};
const fabriquerCatalogue = () => {
  const c = fusionnerCatalogue(null, [
    entree('factice-rouge-paysage', 'factice-rouge-paysage.jpg', 1600, 900),
    entree('factice-vert-portrait', 'sportifs/Factice Vert Portrait.jpg', 800, 1000, 'petite'),
    entree('factice-bleu-carre', 'factice_bleu_carré.png', 500, 500, 'petite'),
    entree('decor-basket-1', 'basket/decor-basket-1.jpg', 1600, 900),
    entree('decor-basket-2', 'basket/decor-basket-2.jpg', 1600, 900),
    entree('decor-foot-1', 'football/decor-foot-1.jpg', 1600, 900),
  ]);
  Object.assign(c.photos['factice-rouge-paysage'], { sport: 'futsal', plan: 'action', alt: 'Fond rouge "uni"', usages: ['banniere'] });
  return c;
};
const CATALOGUE = fabriquerCatalogue();

test('Nom d’une photo : celui du fichier, sans dossier, accents ni espaces', () => {
  assert.equal(idPhoto('Gold Cup 2025.JPG'), 'gold-cup-2025');
  assert.equal(idPhoto('factice_bleu_carré.png'), 'factice-bleu-carre');
  assert.equal(idPhoto('sportifs/Factice Vert Portrait.jpg'), 'factice-vert-portrait');
  assert.equal(idPhoto('gold-cup-2025'), 'gold-cup-2025');
});

test('Sport et usages par défaut : d’après le dossier et le nom du fichier, jamais d’après l’image', () => {
  assert.equal(sportDuNom('basket/finale.jpg'), 'basketball');
  assert.equal(sportDuNom('Futsal R1 J9.jpg'), 'futsal');
  assert.equal(sportDuNom('foot-stade.jpg'), 'football');
  assert.equal(sportDuNom('Aïkido stage.jpg'), 'aikido');
  assert.equal(sportDuNom('IMG_0001.jpg'), 'inconnu');
  assert.deepEqual(valeursParDefaut('sportifs/alex-exemple.jpg').usages, ['fiche'], 'photo rattachée : pas de décor');
  assert.deepEqual(valeursParDefaut('sportifs/alex-exemple.jpg').rattachement, { type: 'sportif', id: 'alex-exemple' });
  assert.deepEqual(valeursParDefaut('volley/salle.jpg').usages, ['decor']);
  assert.deepEqual(valeursParDefaut('IMG_0001.jpg').usages, [], 'sport inconnu : pas de décor tant qu’elle n’est pas décrite');
});

test('Découpes : 16:9, 4:5 et 1:1 aux bonnes tailles, jamais agrandies ; petite ou floue : pas de 16:9', () => {
  const tailles = (l, hh, qualite) => planDecoupes('x', l, hh, { qualite }).map(d => `${d.format}:${d.largeur}x${d.hauteur}`);
  assert.deepEqual(tailles(1600, 900), ['16x9:1200x675', '16x9:640x360', '4x5:640x800', '1x1:480x480', '1x1:160x160']);
  assert.deepEqual(tailles(800, 1000, 'petite'), ['4x5:640x800', '1x1:480x480', '1x1:160x160']);
  assert.deepEqual(tailles(1600, 900, 'floue'), ['4x5:640x800', '1x1:480x480', '1x1:160x160']);
  assert.deepEqual(tailles(500, 500, 'petite'), ['4x5:400x500', '1x1:480x480', '1x1:160x160']);
  for (const [l, hh] of [[1600, 900], [800, 1000], [500, 500], [300, 2000]]) {
    for (const d of planDecoupes('x', l, hh)) assert.ok(d.largeur <= l && d.hauteur <= hh, `${d.nom} plus grand que ${l} × ${hh}`);
  }
  const poids = Object.fromEntries(planDecoupes('x', 1600, 900).map(d => [`${d.format}-${d.largeur}`, d.poidsMax]));
  assert.deepEqual([poids['16x9-1200'], poids['1x1-480'], poids['1x1-160']], [120, 40, 40]);
});

test('Recadrage autour du point d’intérêt, sans sortir de la photo', () => {
  // Point à droite d'une photo paysage : le cadre carré est poussé vers la droite
  assert.deepEqual(cadre(1600, 900, 1, { x: 60, y: 50 }), { left: 510, top: 0, width: 900, height: 900 });
  // Point tout au bord : le cadre reste dans la photo
  assert.deepEqual(cadre(1600, 900, 1, { x: 100, y: 0 }), { left: 700, top: 0, width: 900, height: 900 });
  // Portrait 4:5 dans une photo verticale, point en haut (visage)
  assert.deepEqual(cadre(800, 2000, 4 / 5, { x: 50, y: 10 }), { left: 0, top: 0, width: 800, height: 1000 });
  assert.deepEqual(cadre(800, 2000, 4 / 5, { x: 50, y: 60 }), { left: 0, top: 700, width: 800, height: 1000 });
  // Le point d'intérêt est toujours dans le cadre quand c'est possible
  for (const x of [0, 10, 33, 50, 77, 100]) for (const y of [0, 25, 50, 90, 100]) {
    const c = cadre(1600, 900, 16 / 9, { x, y }), px = x / 100 * 1600, py = y / 100 * 900;
    assert.ok(px >= c.left && px <= c.left + c.width && py >= c.top && py <= c.top + c.height, `${x},${y}`);
  }
});

test('Métadonnées lues dans les fichiers factices (avant nettoyage)', () => {
  const rouge = lireExif(fs.readFileSync(path.join(essais, 'factice-rouge-paysage.jpg')));
  assert.deepEqual(rouge, { auteur: 'Photographe Test', copyright: 'Association Test', gps: true, orientation: 1 });
  assert.equal(creditSuggere(rouge), 'Photographe Test');
  const vert = lireExif(fs.readFileSync(path.join(essais, 'Factice Vert Portrait.jpg')));
  assert.equal(vert.orientation, 6); assert.equal(vert.gps, false); assert.equal(creditSuggere(vert), '');
  assert.equal(lireExif(fs.readFileSync(path.join(essais, 'factice_bleu_carré.png'))), null);
  assert.equal(lireExif(Buffer.from('pas une image')), null);
});

test('Catalogue : ce qui est écrit à la main est gardé quand l’outil repasse', () => {
  const ancien = { photos: { 'factice-rouge-paysage': { sport: 'futsal', plan: 'action', point_interet: { x: 70, y: 30 }, qualite: 'floue', usages: ['decor'], alt: 'Description', formats: {} } } };
  const c = fusionnerCatalogue(ancien, [entree('factice-rouge-paysage', 'factice-rouge-paysage.jpg', 1600, 900)]);
  const p = c.photos['factice-rouge-paysage'];
  assert.deepEqual([p.sport, p.plan, p.point_interet, p.qualite, p.usages, p.alt], ['futsal', 'action', { x: 70, y: 30 }, 'floue', ['decor'], 'Description']);
  assert.equal(p.orientation, 'paysage');
  assert.equal('credit' in p, false, 'aucun crédit dans le catalogue : il vient de la feuille');
  // « petite » se mesure et l'emporte
  const petite = fusionnerCatalogue(ancien, [entree('factice-rouge-paysage', 'factice-rouge-paysage.jpg', 800, 450, 'petite')]);
  assert.equal(petite.photos['factice-rouge-paysage'].qualite, 'petite');
});

test('photos.csv : fichier, valeur à copier, usage, dimensions, poids, crédit suggéré', () => {
  const csv = csvPhotos([{ fichier_original: 'A, b.jpg', photo: 'a-b', usage: 'décor', equipe_suggeree: 'CLUB', sportif_suggere: '', dimensions: '10 × 10', poids_ko: 3, credit_suggere: 'X "Y"', remarque: '' }]);
  assert.equal(csv, 'fichier_original,photo,usage,equipe_suggeree,sportif_suggere,dimensions,poids_ko,credit_suggere,remarque\n"A, b.jpg",a-b,décor,CLUB,,10 × 10,3,"X ""Y""",\n');
  assert.match(texteUsage(CATALOGUE.photos['factice-vert-portrait']), /Sportifs › photo/);
  assert.match(texteUsage(CATALOGUE.photos['decor-basket-1']), /décor basketball/);
});

test('Choix d’une photo : tailles (srcset), dimensions, texte alternatif factuel, crédit de la feuille seulement', () => {
  const p = choisirPhoto('factice-rouge-paysage', '16x9', CATALOGUE);
  assert.equal(p.src, 'photos/web/factice-rouge-paysage-16x9-1200.webp');
  assert.deepEqual([p.largeur, p.hauteur], [1200, 675]);
  assert.equal(p.srcset, 'photos/web/factice-rouge-paysage-16x9-640.webp 640w, photos/web/factice-rouge-paysage-16x9-1200.webp 1200w');
  assert.equal(p.alt, 'Fond rouge "uni"');
  assert.equal(p.credit, '', 'pas de crédit sans la colonne credit_photo');
  assert.equal(choisirPhoto('factice-bleu-carre', '1x1', CATALOGUE, { credit: 'Auteur de la feuille' }).credit, 'Auteur de la feuille');
  // Photo petite : jamais en grand format
  assert.equal(choisirPhoto('factice-vert-portrait', '16x9', CATALOGUE), null);
  assert.equal(choisirPhoto('factice-vert-portrait', '4x5', CATALOGUE).src, 'photos/web/factice-vert-portrait-4x5-640.webp');
  // Texte alternatif : factuel, jamais un nom deviné
  assert.equal(texteAlternatif({ sport: 'basketball', plan: 'action' }, 'Pré-Nationale masculine'), 'Action de jeu, basket — Pré-Nationale masculine');
  assert.equal(texteAlternatif({ sport: 'inconnu', plan: '' }), 'Photo');
});

test('Aucune photo prise ailleurs : adresse web, nom inconnu ou fichier hors de photos/ refusés', () => {
  for (const v of ['https://exemple.org/photo.jpg', '//exemple.org/a.webp', 'www.exemple.org/a.jpg', 'data:image/png;base64,AAAA']) {
    assert.ok(estAdresseWeb(v), v);
    assert.equal(choisirPhoto(v, '16x9', CATALOGUE), null, v);
  }
  assert.equal(choisirPhoto('inconnue', '16x9', CATALOGUE), null);
  assert.equal(choisirPhoto('factice-rouge-paysage', '16x9', null), null);
  const piege = { photos: { a: { formats: { '1x1': [{ fichier: 'https://exemple.org/a.webp', largeur: 10, hauteur: 10 }] } },
    b: { formats: { '1x1': [{ fichier: 'photos/../../secret.webp', largeur: 10, hauteur: 10 }] } } } };
  assert.equal(choisirPhoto('a', '1x1', piege), null);
  assert.equal(choisirPhoto('b', '1x1', piege), null);
});

test('Balise <img> : largeur, hauteur, srcset, chargement différé (sauf bandeau), texte alternatif, fond d’attente', () => {
  const html = String(imgPhoto(choisirPhoto('factice-rouge-paysage', '16x9', CATALOGUE), { sizes: '100vw' }));
  assert.match(html, /^<img class="photo" /);
  assert.match(html, /width="1200"/); assert.match(html, /height="675"/);
  assert.match(html, /srcset="photos\/web\/factice-rouge-paysage-16x9-640\.webp 640w, /);
  assert.match(html, /loading="lazy"/);
  assert.match(html, /alt="Fond rouge &quot;uni&quot;"/);
  const haut = String(imgPhoto(choisirPhoto('decor-basket-1', '16x9', CATALOGUE), { prioritaire: true }));
  assert.match(haut, /alt="Photo de basket"/); assert.match(haut, /fetchpriority="high"/); assert.doesNotMatch(haut, /loading=/);
  assert.equal(String(imgPhoto(null)), '');
  assert.match(fs.readFileSync(path.join(racine, 'css/app.css'), 'utf8'), /img\.photo \{ background-color:/);
});

test('Décor : toujours du bon sport, même photo toute la journée, rotation le lendemain', () => {
  definirCatalogue(CATALOGUE);
  try {
    const choix = jour => { nouvelEcran(jour); return photoDecor('basketball', '16x9', 'bande').id; };
    const lundi = choix('2027-03-01');
    assert.equal(choix('2027-03-01'), lundi, 'même jour, même photo');
    assert.notEqual(choix('2027-03-02'), lundi, 'jour suivant, autre photo');
    for (const j of ['2027-03-01', '2027-03-02', '2027-03-03']) {
      nouvelEcran(j);
      assert.match(photoDecor('basketball', '16x9', 'bande').id, /^decor-basket-/);
      assert.equal(photoDecor('football', '16x9', 'bande').id, 'decor-foot-1');
    }
    nouvelEcran('2027-03-01');
    assert.equal(photoDecor('handball', '16x9', 'bande'), null, 'aucune photo de handball : motif de la charte');
    assert.equal(photoDecor('futsal', '16x9', 'bande'), null, 'une photo sans l’usage « decor » ne sert pas de décor');
  } finally { definirCatalogue(null); nouvelEcran(null); }
});

test('Jamais la même photo deux fois sur un même écran', () => {
  definirCatalogue(CATALOGUE);
  try {
    nouvelEcran('2027-03-01');
    const a = photoDecor('basketball', '1x1', 'tuile'), b = photoDecor('basketball', '16x9', 'bande');
    assert.ok(a && b && a.id !== b.id);
    assert.equal(photoDecor('basketball', '16x9', 'vide'), null, 'plus de photo de basket disponible sur cet écran');
    nouvelEcran('2027-03-01');
    assert.ok(photoDe({ photo: 'factice-rouge-paysage' }, '16x9'));
    assert.equal(photoDe({ photo: 'factice-rouge-paysage' }, '1x1'), null, 'déjà montrée sur cet écran');
    // Écran suivant : on repart de zéro
    nouvelEcran('2027-03-01');
    assert.ok(photoDe({ photo: 'factice-rouge-paysage' }, '1x1'));
  } finally { definirCatalogue(null); nouvelEcran(null); }
});

test('Fiche d’un sportif et page d’équipe : jamais de photo de décor ; décor ailleurs', () => {
  definirCatalogue(CATALOGUE);
  try {
    nouvelEcran('2027-03-01');
    assert.equal(photoDe({ nom: 'Exemple', photo: '' }, '4x5'), null);
    const s = String(carteSportif({ id: 's1', nom: 'Exemple', sport: { id: 'basketball', nom: 'Basket' } }));
    assert.doesNotMatch(s, /<img/, 'carte nominative sans photo rattachée : aucune image');
    // Bandeau d'événement de basket sans photo : décor de basket
    const ev = { titre: 'Tournoi test', aLaUne: true, debut: '2027-03-13', fin: '2027-03-13', sport: { id: 'basketball', nom: 'Basket' } };
    nouvelEcran('2027-03-01');
    assert.match(String(banniereEvenement(ev, { maintenant: lireDateGuyane('2027-03-01T10:00') })), /decor-basket-\d-16x9-1200\.webp/);
    // État vide d'un sport : photo de décor de ce sport ; sinon le dessin
    nouvelEcran('2027-03-01');
    assert.match(String(etatVide('Rien', { sport: 'football' })), /class="etat-vide avec-photo"[\s\S]*decor-foot-1/);
    assert.match(String(etatVide('Rien', { sport: 'handball' })), /etat-vide-rond/);
    assert.doesNotMatch(String(etatVide('Rien', { sport: 'football', photo: false })), /<img/);
  } finally { definirCatalogue(null); nouvelEcran(null); }
});

test('Colonnes photo et credit_photo lues dans Evenements, Competitions, Equipes, Actus et Sportifs', () => {
  const textes = {
    Matchs: 'competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport\nRégional 1,05/09/2026,19:00,CLUB A,CLUB B,2,1,terminé,J1,football\n',
    Competitions: 'id,sport_id,nom,photo\nfoot-r1,football,Régional 1,decor-foot-1\n',
    Equipes: 'id_equipe,nom_officiel,sport,photo,credit_photo\nfoot-a,CLUB A,football,factice-rouge-paysage,Auteur A\nfoot-b,CLUB B,football,,\n',
    Actus: 'titre,media,url,date_utc,photo,credit_photo\nUn titre,Média,https://exemple.org/a,2026-12-01T10:00:00Z,factice-bleu-carre,Auteur B\nAutre titre,Média,https://exemple.org/b,2026-12-01T10:00:00Z,https://exemple.org/photo.jpg,\n',
    Sportifs: 'nom,pays,sport_id,photo,credit_photo\nExemple,France,football,photo-absente,\n',
    Evenements: 'titre,date_debut,a_la_une,photo,credit_photo\nTournoi test,2027-03-13,oui,factice-rouge-paysage,Auteur C\n',
  };
  const M = construireModele(textes, { regles, sources, photos: CATALOGUE });
  assert.equal(M.competitionsParId.get('foot-r1').photo, 'decor-foot-1');
  assert.deepEqual([M.equipes.get('foot-a').photo, M.equipes.get('foot-a').creditPhoto], ['factice-rouge-paysage', 'Auteur A']);
  assert.deepEqual([M.actus[0].photo, M.actus[0].creditPhoto], ['factice-bleu-carre', 'Auteur B']);
  assert.equal(M.actus[1].photo, '', 'adresse web ignorée');
  assert.equal(M.sportifs[0].photo, 'photo-absente');
  assert.deepEqual([M.evenements[0].photo, M.evenements[0].creditPhoto], ['factice-rouge-paysage', 'Auteur C']);
  assert.ok(M.alertes.some(a => a.onglet === 'Actus' && /adresse web n’est pas utilisée/.test(a.message)));
  assert.ok(M.alertes.some(a => a.onglet === 'Sportifs' && /Photo « photo-absente » introuvable/.test(a.message)));
  const M2 = construireModele(textes, { regles, sources });
  assert.ok(!M2.alertes.some(a => /introuvable pour/.test(a.message)), 'sans catalogue, rien de signalé');
});

test('Affichage : vignettes, bandeau photo avec « © » seulement si credit_photo ; sinon motif de la charte', () => {
  const maintenant = lireDateGuyane('2027-03-01T10:00');
  const ev = { titre: 'Tournoi test', aLaUne: true, debut: '2027-03-13', fin: '2027-03-13', photo: 'factice-rouge-paysage', creditPhoto: 'Auteur C' };
  try {
    definirCatalogue(CATALOGUE); nouvelEcran('2027-03-01');
    const actu = String(carteActu({ titre: 'Titre', url: 'https://exemple.org/a', media: 'Média', photo: 'factice-bleu-carre' }));
    assert.match(actu, /class="carte avec-vignette"/);
    assert.match(actu, /<img class="photo" src="photos\/web\/factice-bleu-carre-1x1-480\.webp"/);
    const sportif = String(carteSportif({ id: 's1', nom: 'Exemple', photo: 'factice-vert-portrait' }));
    assert.match(sportif, /factice-vert-portrait-1x1-160\.webp 160w/);
    assert.doesNotMatch(actu + sportif, /©/, 'credit_photo vide : rien sous la vignette');
    nouvelEcran('2027-03-01');
    const actuCredit = String(carteActu({ titre: 'T', url: 'https://exemple.org/a', photo: 'factice-bleu-carre', creditPhoto: 'Auteur A' }));
    assert.match(actuCredit, /<span class="vignette">[\s\S]*<\/span><span class="credit-vignette">© Auteur A<\/span>/, '« © » sous la vignette');
    const sportifCredit = String(carteSportif({ id: 's2', nom: 'Ex', photo: 'factice-vert-portrait', creditPhoto: 'Auteur S' }));
    assert.match(sportifCredit, /class="credit-vignette">© Auteur S/);
    nouvelEcran('2027-03-01');
    assert.match(String(carteUne({ titre: 'T', url: 'https://exemple.org/a', photo: 'factice-bleu-carre', creditPhoto: 'Auteur U' })), /class="credit-vignette">© Auteur U/);
    nouvelEcran('2027-03-01');
    assert.doesNotMatch(String(carteUne({ titre: 'T', url: 'https://exemple.org/a', sport: { id: 'basketball' } })), /©/, 'décor : jamais de crédit');
    nouvelEcran('2027-03-01');
    const bandeau = String(banniereEvenement(ev, { maintenant }));
    assert.match(bandeau, /class="banniere avec-photo"/);
    assert.match(bandeau, /© Auteur C/);
    assert.match(bandeau, /fetchpriority="high"/);
    nouvelEcran('2027-03-01');
    assert.doesNotMatch(String(banniereEvenement({ ...ev, creditPhoto: '' }, { maintenant })), /©/, 'credit_photo vide : rien');
  } finally { definirCatalogue(null); nouvelEcran(null); }
  assert.match(String(banniereEvenement(ev, { maintenant })), /class="banniere motif-charte"/);
  assert.doesNotMatch(String(carteActu({ titre: 'T', url: 'https://exemple.org/a', photo: 'factice-bleu-carre' })), /<img/);
});

// Faux document : des images placées à une hauteur donnée (l'accueil sur un écran de 1 024 px de haut)
function fauxAccueil(hauteurs, groupe = []) {
  const ecouteurs = [];
  const fenetre = { scrollY: 0, innerHeight: 1024, addEventListener: (t, f) => ecouteurs.push(f), removeEventListener: () => {} };
  const grille = {};
  const imgs = hauteurs.map((top, i) => {
    const classes = new Set(['photo']);
    return { i, getBoundingClientRect: () => ({ top, bottom: top + 100, width: 100 }),
      closest: () => (groupe.includes(i) ? grille : null),
      classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c) } };
  });
  const barre = { getBoundingClientRect: () => ({ top: 960 }) };
  const racine = { ownerDocument: { querySelector: () => barre }, querySelectorAll: () => imgs };
  return { racine, fenetre, imgs, ecouteurs };
}

test('Accueil : au plus 3 photos visibles à l’ouverture, les suivantes montrées au premier défilement', () => {
  // Bandeau, À la une, puis 6 tuiles dont 5 à l'écran (tablette) et la 6e sous la barre d'onglets
  const { racine: accueil, fenetre, imgs, ecouteurs } = fauxAccueil([64, 430, 800, 800, 800, 910, 910, 1100], [2, 3, 4, 5, 6, 7]);
  const masquees = limiterPhotosVisibles(accueil, 3, fenetre);
  // Les tuiles apparaissent ensemble : la 3e place n'est pas donnée à une seule tuile
  assert.deepEqual(masquees.map(x => x.i), [2, 3, 4, 5, 6]);
  const visibles = imgs.filter(x => x.getBoundingClientRect().top < 960 && !x.classList.contains('photo-differee'));
  assert.ok(visibles.length <= 3, `${visibles.length} photos visibles`);
  fenetre.scrollY = 10; ecouteurs.forEach(f => f());
  assert.ok(imgs[2].classList.contains('photo-differee'), 'défilement de quelques pixels (retour en haut) : rien ne change');
  fenetre.scrollY = 200; ecouteurs.forEach(f => f());
  assert.ok(imgs.every(x => !x.classList.contains('photo-differee')), 'après défilement : toutes montrées');
  // Téléphone : 3 photos au plus à l'écran → rien n'est masqué
  assert.deepEqual(limiterPhotosVisibles(fauxAccueil([64, 430, 1000, 1000]).racine, 3, fauxAccueil([]).fenetre), []);
  // Sans groupe : seule la 4e photo est masquée
  const libre = fauxAccueil([64, 300, 500, 700]);
  assert.deepEqual(limiterPhotosVisibles(libre.racine, 3, libre.fenetre).map(x => x.i), [3]);
  // Page déjà défilée (mise à jour des données) : ce n'est plus l'ouverture
  const defilee = fauxAccueil([64, 300, 500, 700]); defilee.fenetre.scrollY = 500;
  assert.deepEqual(limiterPhotosVisibles(defilee.racine, 3, defilee.fenetre), []);
  const app = fs.readFileSync(path.join(racine, 'js/app.js'), 'utf8');
  assert.match(app, /if \(vue\.accueil\) limiterPhotosVisibles\(\$\('contenu'\), 3\)/);
  assert.match(fs.readFileSync(path.join(racine, 'js/vues.js'), 'utf8'), /class="grille-sports" data-groupe-photos/);
});

test('Démonstration (?demo) : photos factices décrites, rangées dans photos/demo, reliées aux données fictives', () => {
  const cat = JSON.parse(fs.readFileSync(path.join(racine, 'photos/demo/catalogue.json'), 'utf8'));
  const ids = Object.keys(cat.photos);
  assert.ok(ids.length >= 10);
  for (const [id, p] of Object.entries(cat.photos)) {
    assert.match(p.alt, /^Photo factice/, `${id} : texte alternatif`);
    for (const f of Object.values(p.formats).flat()) {
      assert.match(f.fichier, /^photos\/demo\/[\w.-]+\.webp$/, f.fichier);
      assert.ok(fs.existsSync(path.join(racine, f.fichier)), f.fichier);
    }
  }
  // Chaque sport d'équipe a au moins une photo de décor
  for (const sport of ['football', 'futsal', 'basketball', 'handball', 'volleyball'])
    assert.ok(ids.some(id => cat.photos[id].sport === sport && cat.photos[id].usages.includes('decor')), sport);
  // Toutes les photos citées dans donnees/ existent dans le catalogue de démonstration
  for (const onglet of ['Actus', 'Sportifs', 'Equipes', 'Competitions', 'Evenements']) {
    const [entete, ...lignes] = fs.readFileSync(path.join(racine, `donnees/${onglet}.csv`), 'utf8').trim().split('\n');
    const col = entete.split(',').indexOf('photo');
    assert.ok(col >= 0, `${onglet} : colonne photo`);
    for (const l of lignes) { const v = l.split(',')[col]; if (v) assert.ok(cat.photos[v], `${onglet} : ${v}`); }
  }
  assert.match(fs.readFileSync(path.join(racine, 'js/donnees.js'), 'utf8'), /modeDemo\(\) \? 'photos\/demo\/catalogue\.json' : 'photos\/catalogue\.json'/);
});

test('Photos publiées : 15 Mo au plus, originaux jamais sur GitHub, aucune photo préchargée', () => {
  assert.match(fs.readFileSync(path.join(racine, '.gitignore'), 'utf8'), /^photos\/originaux\/$/m);
  let total = 0;
  const parcourir = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== 'originaux') parcourir(p); } else total += fs.statSync(p).size;
  } };
  parcourir(path.join(racine, 'photos'));
  assert.ok(total <= 15 * 1024 * 1024, `${(total / 1024 / 1024).toFixed(1)} Mo`);
  const index = fs.readFileSync(path.join(racine, 'index.html'), 'utf8');
  assert.doesNotMatch(index, /rel="preload"[^>]*as="image"/);
  const cat = JSON.parse(fs.readFileSync(path.join(racine, 'photos/catalogue.json'), 'utf8'));
  assert.ok(cat.photos && typeof cat.photos === 'object');
});

// Essai complet de l'outil, seulement si « sharp » est installé (npm install) sur cet ordinateur
let sharp = null;
try { sharp = (await import('sharp')).default; sharp.cache(false); } catch { /* outil d'images non installé */ }
test('Outil preparer-photos.mjs sur les photos factices : WebP sans métadonnées, redressés, recadrés, catalogue et photos.csv',
  { skip: sharp ? false : 'sharp non installé (lancez npm install pour cet essai)' }, async () => {
    const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'yanasports-photos-'));
    const originaux = path.join(dossier, 'originaux');
    fs.mkdirSync(path.join(originaux, 'sportifs'), { recursive: true });
    fs.copyFileSync(path.join(essais, 'factice-rouge-paysage.jpg'), path.join(originaux, 'factice-rouge-paysage.jpg'));
    fs.copyFileSync(path.join(essais, 'factice_bleu_carré.png'), path.join(originaux, 'factice_bleu_carré.png'));
    fs.copyFileSync(path.join(essais, 'Factice Vert Portrait.jpg'), path.join(originaux, 'sportifs', 'Factice Vert Portrait.jpg'));
    // Faux HEIC illisible : doit être signalé avec la commande de conversion, pas ignoré
    fs.writeFileSync(path.join(originaux, 'IMG_0001.HEIC'), 'pas une image');
    // Photo factice avec un carré blanc à droite (80 %, 30 %) : le recadrage doit le garder
    await sharp({ create: { width: 1600, height: 900, channels: 3, background: '#0b2e17' } })
      .composite([{ input: { create: { width: 120, height: 120, channels: 3, background: '#ffffff' } }, left: 1220, top: 210 }])
      .jpeg().toFile(path.join(originaux, 'factice-futsal-point.jpg'));
    const catalogue = path.join(dossier, 'catalogue.json');
    const lancer = () => execFileSync(process.execPath, [path.join(racine, 'outils/preparer-photos.mjs'),
      '--originaux', originaux, '--sortie', path.join(dossier, 'web'), '--catalogue', catalogue, '--csv', path.join(dossier, 'photos.csv'),
      '--cadrage', path.join(dossier, 'cadrage.json')],
      { encoding: 'utf8' });
    try {
      const sortie = lancer();
      assert.match(sortie, /4 photos préparées/);
      assert.match(sortie, /IMG_0001\.HEIC : format HEIC non lu[\s\S]*sips -s format jpeg[\s\S]*magick/);
      const fichiers = fs.readdirSync(path.join(dossier, 'web')).sort();
      for (const f of fichiers) {
        const m = await sharp(path.join(dossier, 'web', f)).metadata();
        assert.equal(m.format, 'webp', f);
        assert.equal(m.exif, undefined, `${f} : métadonnées EXIF restantes`);
        assert.equal(m.xmp, undefined, `${f} : métadonnées XMP restantes`);
        const [, format, l] = f.match(/-(16x9|4x5|1x1|plein)-(\d+)\.webp$/);
        assert.equal(m.width, Number(l), f);
        if (format === 'plein') { if (/plein-1200/.test(f)) assert.ok(fs.statSync(path.join(dossier, 'web', f)).size <= 130 * 1024, f); continue; }
        const ratio = { '16x9': 16 / 9, '4x5': 4 / 5, '1x1': 1 }[format];
        assert.ok(Math.abs(m.width / m.height - ratio) < 0.01, `${f} : ${m.width} × ${m.height}`);
        const ko = fs.statSync(path.join(dossier, 'web', f)).size / 1024;
        if (/16x9-1200/.test(f)) assert.ok(ko <= 120, `${f} : ${ko} Ko`);
        if (/1x1-(480|160)/.test(f)) assert.ok(ko <= 40, `${f} : ${ko} Ko`);
      }
      // Photo petite (800 px de large une fois redressée) : pas de 16:9 ; portrait 4:5 bien vertical
      assert.ok(!fichiers.some(f => f.startsWith('factice-vert-portrait-16x9')));
      assert.ok(fichiers.includes('factice-vert-portrait-4x5-640.webp'));
      // Couleur conservée (aplat), aucune retouche
      const { data } = await sharp(path.join(dossier, 'web', 'factice-rouge-paysage-1x1-160.webp')).raw().toBuffer({ resolveWithObject: true });
      assert.ok(Math.abs(data[0] - 196) < 8 && data[1] < 40, `rouge : ${data[0]},${data[1]},${data[2]}`);

      let cat = JSON.parse(fs.readFileSync(catalogue, 'utf8'));
      assert.deepEqual(Object.keys(cat.photos), ['factice-bleu-carre', 'factice-futsal-point', 'factice-rouge-paysage', 'factice-vert-portrait']);
      const vert = cat.photos['factice-vert-portrait'];
      assert.deepEqual([vert.largeur, vert.hauteur, vert.orientation, vert.qualite], [800, 1000, 'portrait', 'petite']);
      assert.deepEqual(vert.rattachement, { type: 'sportif', id: 'factice-vert-portrait' });
      assert.equal(cat.photos['factice-futsal-point'].sport, 'futsal');
      assert.deepEqual(cat.photos['factice-futsal-point'].usages, ['decor']);
      const csv = fs.readFileSync(path.join(dossier, 'photos.csv'), 'utf8');
      assert.match(csv, /^factice-rouge-paysage\.jpg,factice-rouge-paysage,.*,1600 × 900,\d+,Photographe Test,position GPS retirée$/m);
      assert.match(csv, /^sportifs\/Factice Vert Portrait\.jpg,factice-vert-portrait,fiche du sportif/m);

      // Point d'intérêt sur le carré blanc, puis deuxième passage : le carré est au centre du recadrage carré,
      // et ce qui a été écrit à la main est gardé
      cat.photos['factice-futsal-point'].point_interet = { x: 80, y: 30 };
      cat.photos['factice-futsal-point'].alt = 'Carré blanc factice';
      fs.writeFileSync(catalogue, JSON.stringify(cat));
      lancer();
      cat = JSON.parse(fs.readFileSync(catalogue, 'utf8'));
      assert.equal(cat.photos['factice-futsal-point'].alt, 'Carré blanc factice');
      const carre = await sharp(path.join(dossier, 'web', 'factice-futsal-point-1x1-480.webp')).raw().toBuffer({ resolveWithObject: true });
      const pixel = (x, y) => carre.data[(y * carre.info.width + x) * carre.info.channels];
      // Le carré blanc (centre à 1280 × 270 dans l'original) se trouve dans le cadre recadré
      const cadreCarre = cadre(1600, 900, 1, { x: 80, y: 30 });
      const cx = Math.round((1280 - cadreCarre.left) / cadreCarre.width * 480), cy = Math.round((270 - cadreCarre.top) / cadreCarre.height * 480);
      assert.ok(pixel(cx, cy) > 230, `carré blanc perdu au recadrage (${pixel(cx, cy)})`);

      // Réglage à la main : il passe avant le catalogue, zoom compris, et il est noté dans « recadrage »
      fs.writeFileSync(path.join(dossier, 'cadrage.json'), JSON.stringify({ 'factice-futsal-point': { x: 80, y: 30, zoom: 2 } }));
      cat.photos['factice-futsal-point'].point_interet = { x: 20, y: 80 };
      fs.writeFileSync(catalogue, JSON.stringify(cat));
      lancer();
      cat = JSON.parse(fs.readFileSync(catalogue, 'utf8'));
      const point = cat.photos['factice-futsal-point'];
      assert.deepEqual(point.recadrage, { x: 80, y: 30, zoom: 2 });
      assert.deepEqual(point.point_interet, { x: 20, y: 80 }, 'le point du catalogue reste écrit');
      const z = await sharp(path.join(dossier, 'web', 'factice-futsal-point-1x1-480.webp')).raw().toBuffer({ resolveWithObject: true });
      const blancs = d => { let n = 0; for (let i = 0; i < d.data.length; i += d.info.channels) if (d.data[i] > 200) n++; return n / (d.info.width * d.info.height); };
      assert.ok(Math.abs(blancs(z) / blancs(carre) - 4) < 0.3, 'zoom 2 : carré quatre fois plus étendu');
    } finally { fs.rmSync(dossier, { recursive: true, force: true }); }
  });

// ── Photos réelles de l'association (photos/catalogue.json) ──
const VRAI = JSON.parse(fs.readFileSync(path.join(racine, 'photos/catalogue.json'), 'utf8'));
const PLANS = ['portrait', 'action', 'groupe', 'public', 'lieu'];
const USAGES = ['decor', 'fiche', 'equipe', 'banniere', 'vignette'];

test('Le logo n’est pas une photo : ni dans le catalogue, ni dans photos/web/', () => {
  assert.ok(estLogo('yanasports-logo.png') && estLogo('yanasports-logo.png.png') && estLogo('photos/web/yanasports-logo-1x1-160.webp'));
  assert.ok(!estLogo('ara-handball-1.jpg'));
  assert.ok(!Object.keys(VRAI.photos).some(estLogo));
  assert.ok(!fs.readdirSync(path.join(racine, 'photos/web')).some(estLogo));
});

test('Catalogue réel : chaque photo est décrite (sport, plan, point d’intérêt, usages, texte alternatif)', () => {
  for (const [id, p] of Object.entries(VRAI.photos)) {
    assert.ok(VRAI._sports.includes(p.sport) && p.sport !== 'inconnu', `${id} : sport`);
    assert.ok(PLANS.includes(p.plan), `${id} : plan`);
    assert.ok(p.point_interet.x >= 0 && p.point_interet.x <= 100 && p.point_interet.y >= 0 && p.point_interet.y <= 100, `${id} : point`);
    assert.ok(p.usages.length && p.usages.every(u => USAGES.includes(u)), `${id} : usages`);
    assert.ok(p.alt && p.alt.length > 10, `${id} : texte alternatif`);
    // Une photo de décor montre un vrai sport (le décor doit être celui de la page)
    if (p.usages.includes('decor')) assert.ok(!['autre', 'inconnu'].includes(p.sport), `${id} : décor sans sport`);
    // Une petite photo : jamais en 16:9. Exception voulue par l'association (décembre 2026) : la photo de la sélection
    // de Guyane sert au bandeau des barrages, en 4:5 seulement (cadrée sur le point d'intérêt), jamais en 16:9.
    if (p.qualite === 'petite') {
      assert.ok(!p.formats['16x9'], `${id} : 16:9`);
      if (p.usages.includes('banniere')) assert.ok(p.formats['4x5'] && p.largeur >= 1000, `${id} : bandeau en 4:5 seulement, original de 1000 px au moins`);
    }
    for (const v of Object.values(p.formats).flat()) assert.ok(fs.existsSync(path.join(racine, v.fichier)), v.fichier);
  }
});

test('Catalogue réel : le texte alternatif ne nomme personne ; un nom suggéré vient du nom du fichier', () => {
  for (const [id, p] of Object.entries(VRAI.photos)) {
    if (p.sportif_suggere) for (const mot of p.sportif_suggere.split(/\s+/).filter(m => m.length > 3)) {
      assert.ok(!p.alt.includes(mot), `${id} : nom dans le texte alternatif`);
      assert.ok(id.includes(idPhoto(mot)), `${id} : ${mot} absent du nom du fichier`);
    }
  }
});

test('Photo sombre : jamais dans un bandeau avec du texte dessus', () => {
  definirCatalogue(VRAI);
  const sombres = Object.entries(VRAI.photos).filter(([, p]) => p.qualite === 'sombre').map(([id]) => id);
  assert.ok(sombres.length);
  for (const id of sombres) {
    nouvelEcran('2026-12-16');
    assert.equal(photoDe({ photo: id }, '16x9', '', { texteDessus: true }), null, id);
    nouvelEcran('2026-12-16');
    assert.ok(photoDe({ photo: id }, '1x1'), `${id} : reste possible en vignette`);
  }
  for (let j = 1; j <= 31; j++) for (const sport of ['football', 'handball', 'basketball', 'athletisme']) {
    nouvelEcran(`2026-12-${String(j).padStart(2, '0')}`);
    const p = photoDecor(sport, '16x9', 'bande', '', { texteDessus: true });
    if (p) { assert.ok(!sombres.includes(p.id), `${sport} : ${p.id}`); assert.equal(p.sport, sport); }
  }
  definirCatalogue(null);
});
