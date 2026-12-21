// Voile local sur les photos (décembre 2026) : le texte blanc posé sur une photo reste lisible (≥ 4,5:1),
// d'après la luminosité MESURÉE de chaque photo (zone du texte, percentile 95, photos/catalogue.json)
// et SON voile — plus d'après un cas théorique. Si une photo échoue : augmenter son « voile » seulement
// (ou relancer node outils/preparer-photos.mjs --voiles, qui le recalcule).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { luminance, luminanceVoilee, contrasteSur, voileNecessaire, luminanceZoneTexte, debutZoneTexte, TEXTES_SUR_PHOTO,
  VOILE_MIN, VOILE_MAX_HABITUEL, grisDeLuminance } from '../outils/photos-commun.mjs';
import { voileDe, VOILE_DEFAUT, fusionnerCadrage, choisirPhoto } from '../js/photos.js';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOGUE = JSON.parse(fs.readFileSync(path.join(racine, 'photos/catalogue.json'), 'utf8'));
const CADRAGE = JSON.parse(fs.readFileSync(path.join(racine, 'config/photos-cadrage.json'), 'utf8'));
const css = fs.readFileSync(path.join(racine, 'css/app.css'), 'utf8');
const PHOTOS = Object.entries(CATALOGUE.photos);
const BLANC = TEXTES_SUR_PHOTO.blanc, JAUNE = TEXTES_SUR_PHOTO.jaune;
// Couleur sRGB (0–255) obtenue en posant une couche vert nuit d'opacité a sur un gris de luminance y
const VN = [11, 46, 23];
const sousVerre = (yFond, a) => { const g = grisDeLuminance(yFond); return luminance(...VN.map(v => a * v + (1 - a) * g)); };
const jeton = nom => Number((css.match(new RegExp(`--${nom}:\\s*([0-9.]+)`)) || [])[1]);
const alphaVerre = nom => Number((css.match(new RegExp(`--${nom}:\\s*rgba\\(11, 46, 23, ([0-9.]+)\\)`)) || [])[1]);

test('Chaque photo a sa mesure (zone du texte, percentile 95) et son voile, entre 0,15 et 0,9', () => {
  for (const [id, p] of PHOTOS) {
    assert.ok(Number.isFinite(p.luminance_texte) && p.luminance_texte >= 0 && p.luminance_texte <= 1, `${id} : luminance_texte`);
    assert.ok(Number.isFinite(p.voile) && p.voile >= VOILE_MIN && p.voile <= 0.9, `${id} : voile ${p.voile}`);
    assert.equal(voileDe(p), p.voile, `${id} : voile lu par l’application`);
  }
});

for (const [id, p] of PHOTOS) {
  test(`Texte lisible sur la photo « ${id} » avec son voile (${p.voile})`, () => {
    const fond = luminanceVoilee(p.luminance_texte, p.voile);
    const cBlanc = contrasteSur(BLANC, fond), cJaune = contrasteSur(JAUNE, fond);
    assert.ok(cBlanc >= 4.5, `titre blanc : ${cBlanc.toFixed(2)}:1 — augmentez « voile » de ${id}`);
    assert.ok(cJaune >= 4.5, `compte à rebours jaune : ${cJaune.toFixed(2)}:1 — augmentez « voile » de ${id}`);
    // Étiquette et bouton en verre dépoli (vert nuit 42 % de plus) : texte jaune et blanc encore plus lisibles
    const verre = sousVerre(fond, alphaVerre('verre-fond'));
    assert.ok(contrasteSur(JAUNE, verre) >= 4.5 && contrasteSur(BLANC, verre) >= 4.5, `${id} : étiquette ou bouton en verre`);
    // Pas plus de voile que nécessaire (au 0,05 près), sauf réglage à la main plus fort
    assert.ok(p.voile >= voileNecessaire(p.luminance_texte) - 1e-9, `${id} : voile plus faible que le calcul`);
  });
}

test('Une photo sombre ne reçoit presque pas de voile ; une photo très claire en reçoit plus', () => {
  assert.equal(voileNecessaire(0), VOILE_MIN);
  assert.equal(voileNecessaire(0.15), VOILE_MIN);
  assert.ok(voileNecessaire(1) <= VOILE_MAX_HABITUEL + 1e-9, 'photo toute blanche : 0,7 au plus');
  let avant = 0;
  for (let y = 0; y <= 1.0001; y += 0.05) { const v = voileNecessaire(y); assert.ok(v >= avant, `croissant (${y})`); avant = v; }
  const sombres = PHOTOS.filter(([, p]) => p.luminance_texte < 0.25);
  for (const [id, p] of sombres) assert.ok(p.voile <= 0.3, `${id} : photo sombre, voile ${p.voile}`);
  // Les voiles réels restent loin de l'ancien voile uniforme (0,74 → 0,96 sur toute la hauteur)
  for (const [id, p] of PHOTOS) assert.ok(p.voile <= VOILE_MAX_HABITUEL, `${id} : ${p.voile} > 0,7 (photo très claire ?)`);
});

test('Mesure : percentile 95 de la zone du texte (bas de l’image), pas la moyenne', () => {
  // Image 10 × 10 : haut blanc, bas noir avec 6 % de pixels blancs → le percentile 95 voit les blancs
  const l = 10, hh = 10, data = new Uint8Array(l * hh * 3);
  for (let y = 0; y < hh; y++) for (let x = 0; x < l; x++) {
    const blanc = y < 4 || (y >= 4 && x === 0 && y < 8);
    data.fill(blanc ? 255 : 0, (y * l + x) * 3, (y * l + x) * 3 + 3);
  }
  assert.equal(luminanceZoneTexte(data, l, hh, 3), 1, 'les pixels clairs de la zone comptent');
  const noir = new Uint8Array(l * hh * 3); noir.fill(255, 0, 4 * l * 3); // seul le haut est blanc : hors zone
  assert.equal(luminanceZoneTexte(noir, l, hh, 3), 0, 'le haut de l’image ne compte pas');
});

test('Feuille de style : voile local seulement, haut de la photo à nu, ombre des titres, verre dépoli avec repli', () => {
  assert.ok(jeton('voile-haut') <= 0.05, '--voile-haut proche de 0');
  assert.ok(jeton('voile-texte') >= VOILE_DEFAUT - 1e-9 || jeton('voile-texte') >= 0.7, 'voile par défaut (photo non mesurée) : pire cas');
  assert.ok(parseFloat(css.match(/--zone-texte:\s*([0-9.]+)%/)[1]) <= 45, 'le voile plein couvre 45 % du bas au plus');
  // Plus de voile sur toute la hauteur (ancien dégradé du haut vers le bas)
  assert.doesNotMatch(css, /avec-photo::after\s*\{[^}]*180deg/, 'ancien voile pleine hauteur');
  assert.match(css, /--degrade-voile:\s*linear-gradient\(0deg,[^;]*var\(--voile, var\(--voile-texte\)\)/);
  for (const bloc of ['banniere-contenu', 'tuile-sport.avec-photo::after', 'fe-entete.avec-photo::after']) {
    assert.match(css, new RegExp(`${bloc.replace(/[.:]/g, m => `\\${m}`)}[^{]*\\{[^}]*var\\(--degrade-voile\\)`), bloc);
  }
  assert.match(css, /text-shadow:\s*var\(--ombre-texte\)/);
  assert.match(css, /backdrop-filter:\s*blur\(6px\)/);
  assert.match(css, /-webkit-backdrop-filter:\s*blur\(6px\)/);
  assert.match(css, /@supports not \(\(-webkit-backdrop-filter: blur\(6px\)\) or \(backdrop-filter: blur\(6px\)\)\)/);
  const a = alphaVerre('verre-fond');
  assert.ok(a >= 0.35 && a <= 0.45, `verre : vert nuit à ${a}`);
  assert.match(css, /--verre-bord:\s*rgba\(255, 255, 255, \.35\)/);
  assert.match(css, /\.bouton-verre \{[^}]*min-height: 44px/, 'cible tactile de 44 px');
  // Repli sans flou : texte blanc lisible même sur une photo toute blanche
  assert.ok(contrasteSur(BLANC, sousVerre(1, alphaVerre('verre-repli'))) >= 4.5, 'repli du verre');
});

test('Le voile de l’application est celui du catalogue (variable --voile posée sur le bloc)', async () => {
  const { definirCatalogue, nouvelEcran, photoDe, styleVoile } = await import('../js/photos.js');
  definirCatalogue(CATALOGUE, CADRAGE);
  try {
    nouvelEcran('2026-12-16');
    const p = photoDe({ photo: 'etoile-matoury-foot' }, '16x9', '', { texteDessus: true });
    assert.equal(p.voile, CATALOGUE.photos['etoile-matoury-foot'].voile);
    assert.equal(String(styleVoile(p)), ` style="--voile:${p.voile}"`);
  } finally { definirCatalogue(null); nouvelEcran(null); }
});

test('Réglage changé à la main sans nouvelle mesure : voile suffisant même pour une photo toute blanche', () => {
  const regle = fusionnerCadrage(CATALOGUE, { 'geldar-handball-9': { x: 10, y: 90 } });
  const p = choisirPhoto('geldar-handball-9', '16x9', regle);
  assert.ok(p.voile >= voileNecessaire(1), `voile ${p.voile}`);
});

// Si l'outil d'images est installé (npm install), la mesure du catalogue est vérifiée sur les vraies images
let sharp = null;
try { sharp = (await import('sharp')).default; } catch { /* outil absent : test passé */ }
test('Mesure du catalogue identique à une nouvelle mesure des images publiées', { skip: !sharp && 'sharp non installé' }, async () => {
  for (const id of ['selection-guyane-football', 'geldar-handball-11', 'la-tours-feminines-1']) {
    const p = fusionnerCadrage(CATALOGUE, CADRAGE).photos[id];
    let y = 0;
    for (const [format, l] of Object.entries(p.formats)) {
      if (format === 'plein') continue;
      const v = l.slice().sort((a, b) => b.largeur - a.largeur)[0];
      const { data, info } = await sharp(path.join(racine, v.fichier)).resize({ width: 320, withoutEnlargement: true }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      y = Math.max(y, luminanceZoneTexte(data, info.width, info.height, info.channels, debutZoneTexte(p, format)));
    }
    assert.ok(Math.abs(y - p.luminance_texte) < 0.01, `${id} : ${y.toFixed(3)} mesuré, ${p.luminance_texte} au catalogue`);
    assert.equal(voileNecessaire(y), p.voile, id);
  }
});
