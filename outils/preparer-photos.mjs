#!/usr/bin/env node
// Prépare les photos de l'association pour l'application.
//
//   1. Déposez les photos d'origine dans photos/originaux/ (ce dossier n'est jamais envoyé sur GitHub),
//      éventuellement rangées dans sportifs/, equipes/, evenements/, actus/ (ou un dossier au nom d'un sport).
//   2. Une seule fois : npm install            (installe l'outil d'images « sharp », pour cet ordinateur seulement)
//   3. Puis :          node outils/preparer-photos.mjs
//
// Pour chaque photo : redressée, recadrée autour de son point d'intérêt (photos/catalogue.json), en WebP :
// 16:9 en 1200 (≤ 120 Ko) et 640 px, 4:5 en 640 px, 1:1 en 480 et 160 px (≤ 40 Ko). Aucune retouche, aucun filtre,
// aucun texte incrusté. Aucune métadonnée dans les fichiers produits (position GPS, appareil, date… retirées).
// Résultat :
//   photos/web/                    les images à publier
//   photos/catalogue.json          la fiche de chaque photo (sport, plan, point d'intérêt, qualité, usages…)
//   donnees-a-coller/photos.csv    le nom de chaque photo à écrire dans la colonne « photo » de la feuille,
//                                  son usage, son poids et l'auteur trouvé dans le fichier (credit_suggere, jamais affiché)
//
// L'outil ne reconnaît personne : il ne lit pas les visages et ne nomme personne.
// Options (pour les essais) : --originaux DOSSIER --sortie DOSSIER --catalogue FICHIER --csv FICHIER --prefixe photos/web

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXTENSIONS, estLogo, idPhoto, planDecoupes, cadre, lireExif, fusionnerCatalogue, csvPhotos, creditSuggere,
  LARGEUR_MIN_GRAND, FORMATS, texteUsage, conversionHeic, valeursParDefaut } from './photos-commun.mjs';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = (nom, defaut) => { const i = args.indexOf(`--${nom}`); return i >= 0 && args[i + 1] ? args[i + 1] : defaut; };
const dossierOriginaux = path.resolve(option('originaux', path.join(racine, 'photos/originaux')));
const dossierWeb = path.resolve(option('sortie', path.join(racine, 'photos/web')));
const fichierCatalogue = path.resolve(option('catalogue', path.join(racine, 'photos/catalogue.json')));
const fichierCsv = path.resolve(option('csv', path.join(racine, 'donnees-a-coller/photos.csv')));
const prefixe = option('prefixe', 'photos/web').replace(/\/+$/, '');

let sharp;
try { sharp = (await import('sharp')).default; }
catch {
  console.error('L’outil d’images « sharp » n’est pas installé sur cet ordinateur.');
  console.error('Dans le dossier yanasports-app, lancez une fois :  npm install');
  process.exit(1);
}

if (!fs.existsSync(dossierOriginaux)) {
  fs.mkdirSync(dossierOriginaux, { recursive: true });
  console.log(`Dossier créé : ${path.relative(process.cwd(), dossierOriginaux)}. Déposez-y vos photos, puis relancez l’outil.`);
  process.exit(0);
}
// Photos à la racine et dans les sous-dossiers (un niveau)
const originaux = [];
for (const e of fs.readdirSync(dossierOriginaux, { withFileTypes: true })) {
  if (e.isFile() && EXTENSIONS.test(e.name)) originaux.push(e.name);
  else if (e.isDirectory()) {
    for (const f of fs.readdirSync(path.join(dossierOriginaux, e.name))) if (EXTENSIONS.test(f)) originaux.push(`${e.name}/${f}`);
  }
}
originaux.sort();
// Le logo (yanasports-logo…) n'est pas une photo : copié tel quel dans charte/ s'il n'y est pas encore, jamais recadré
for (const chemin of originaux.filter(estLogo)) {
  const ext = (/\.(png|jpe?g|svg|webp)$/i.exec(chemin) || ['.png'])[0].toLowerCase().replace('.jpeg', '.jpg');
  const cible = path.join(racine, 'charte', `logo${ext}`);
  if (!fs.readdirSync(path.join(racine, 'charte')).some(f => /^logo\.(png|jpe?g|svg|webp)$/i.test(f))) {
    fs.copyFileSync(path.join(dossierOriginaux, chemin), cible);
    console.log(`Logo copié sans modification : ${path.relative(process.cwd(), cible)} (puis : node outils/preparer-logo.mjs)`);
  }
}
originaux.splice(0, originaux.length, ...originaux.filter(c => !estLogo(c)));
if (!originaux.length) { console.log('Aucune photo dans photos/originaux/ (formats lus : JPG, PNG, WEBP, TIFF, AVIF, HEIC).'); process.exit(0); }
fs.mkdirSync(dossierWeb, { recursive: true });

const ancien = fs.existsSync(fichierCatalogue) ? JSON.parse(fs.readFileSync(fichierCatalogue, 'utf8')) : { photos: {} };
const entrees = [], lignesCsv = [], problemes = [];
const idsVus = new Map();

// WebP au poids maximum demandé : la qualité baisse par paliers si besoin (jamais de retouche)
async function ecrireWebp(pipeline, fichier, poidsMaxKo) {
  for (let q = 80; q >= 40; q -= 8) {
    const buf = await pipeline.clone().webp({ quality: q, effort: 5 }).toBuffer();
    if (!poidsMaxKo || buf.length <= poidsMaxKo * 1024 || q - 8 < 40) { fs.writeFileSync(fichier, buf); return { octets: buf.length, depasse: poidsMaxKo && buf.length > poidsMaxKo * 1024 }; }
  }
}

for (const chemin of originaux) {
  const id = idPhoto(chemin);
  if (!id) { problemes.push(`${chemin} : nom illisible, renommez-le (lettres et chiffres).`); continue; }
  if (idsVus.has(id)) { problemes.push(`${chemin} : même nom que ${idsVus.get(id)} (${id}), renommez l’un des deux.`); continue; }
  idsVus.set(id, chemin);
  const source = fs.readFileSync(path.join(dossierOriginaux, chemin));
  let meta;
  try { meta = await sharp(source).metadata(); if (!meta.width) throw new Error('dimensions inconnues'); }
  catch (e) {
    problemes.push(/\.hei[cf]$/i.test(chemin)
      ? `${chemin} : format HEIC non lu par sharp sur cet ordinateur. Convertissez-le en JPG puis relancez — ${conversionHeic(chemin)}`
      : `${chemin} : illisible (${e.message}). Enregistrez-la en JPG et recommencez.`);
    continue;
  }
  const exif = lireExif(meta.exif);
  const tourne = (meta.orientation || 1) >= 5; // photo prise en portrait : largeur et hauteur échangées
  const largeur = tourne ? meta.height : meta.width, hauteur = tourne ? meta.width : meta.height;
  const avant = (ancien.photos && ancien.photos[id]) || {};
  const point = avant.point_interet || valeursParDefaut(chemin).point_interet;

  // Qualité : « petite » se mesure ; « sombre » est proposée si la photo est très foncée ; « floue » s'écrit à la main
  let qualiteMesuree = largeur < LARGEUR_MIN_GRAND ? 'petite' : 'ok';
  if (qualiteMesuree === 'ok') {
    const stats = await sharp(source).rotate().resize(256).greyscale().stats();
    if (stats.channels[0].mean < 45) qualiteMesuree = 'sombre';
  }
  const qualite = qualiteMesuree === 'petite' ? 'petite' : (['floue', 'sombre'].includes(avant.qualite) ? avant.qualite : qualiteMesuree);

  const plan = planDecoupes(id, largeur, hauteur, { qualite });
  const formats = {};
  let octets = 0;
  // Pixels redressés, décodés une seule fois (pas de double compression), sans aucune métadonnée
  const { data: pixels, info } = await sharp(source).rotate().raw().toBuffer({ resolveWithObject: true });
  const brute = { raw: { width: info.width, height: info.height, channels: info.channels } };
  for (const d of plan) {
    const zone = cadre(info.width, info.height, FORMATS[d.format].ratio, point);
    const pipeline = sharp(pixels, brute).extract(zone).resize(d.largeur, d.hauteur, { fit: 'fill' });
    const res = await ecrireWebp(pipeline, path.join(dossierWeb, d.nom), d.poidsMax);
    octets += res.octets;
    if (res.depasse) problemes.push(`${d.nom} : ${Math.round(res.octets / 1024)} Ko, au-dessus de ${d.poidsMax} Ko.`);
    (formats[d.format] ||= []).push({ fichier: `${prefixe}/${d.nom}`, largeur: d.largeur, hauteur: d.hauteur });
  }
  // Anciennes découpes de cette photo qui ne servent plus
  const gardes = new Set(plan.map(d => d.nom));
  for (const f of fs.readdirSync(dossierWeb)) {
    if (f.startsWith(`${id}-`) && !gardes.has(f) && /-(16x9|4x5|1x1)-\d+\.webp$/.test(f)) fs.unlinkSync(path.join(dossierWeb, f));
  }
  const poids_ko = Math.round(octets / 1024);
  entrees.push({ id, original: chemin, largeur, hauteur, qualiteMesuree: qualite, formats, poids_ko });

  const remarques = [];
  if (qualite === 'petite') remarques.push(`photo petite (moins de ${LARGEUR_MIN_GRAND} px de large) : pas de grand format`);
  if (qualite === 'sombre') remarques.push('photo sombre : à vérifier');
  if (exif && exif.gps) remarques.push('position GPS retirée');
  lignesCsv.push({ id, chemin, dimensions: `${largeur} × ${hauteur}`, poids_ko, credit_suggere: creditSuggere(exif), remarques });
}

const catalogue = fusionnerCatalogue(ancien, entrees);
// Anciennes entrées du logo : retirées du catalogue et de photos/web/
for (const id of Object.keys(catalogue.photos).filter(estLogo)) delete catalogue.photos[id];
for (const f of fs.readdirSync(dossierWeb)) if (estLogo(f)) fs.unlinkSync(path.join(dossierWeb, f));
const lignes = lignesCsv.map(l => ({
  fichier_original: l.chemin, photo: l.id, usage: texteUsage(catalogue.photos[l.id]),
  equipe_suggeree: catalogue.photos[l.id].equipe_suggeree, sportif_suggere: catalogue.photos[l.id].sportif_suggere, dimensions: l.dimensions,
  poids_ko: l.poids_ko, credit_suggere: l.credit_suggere, remarque: l.remarques.join(' ; '),
}));
fs.mkdirSync(path.dirname(fichierCatalogue), { recursive: true });
fs.writeFileSync(fichierCatalogue, JSON.stringify(catalogue, null, 2) + '\n');
fs.mkdirSync(path.dirname(fichierCsv), { recursive: true });
fs.writeFileSync(fichierCsv, csvPhotos(lignes));

const rel = f => path.relative(process.cwd(), f) || f;
console.log(`${entrees.length} photo${entrees.length > 1 ? 's' : ''} préparée${entrees.length > 1 ? 's' : ''} → ${rel(dossierWeb)}`);
for (const e of entrees) {
  const p = catalogue.photos[e.id];
  console.log(`  ${e.id}  (${e.largeur} × ${e.hauteur}, ${p.qualite}, sport : ${p.sport}, ${Object.values(e.formats).flat().length} images, ${e.poids_ko} Ko)`);
}
const total = fs.readdirSync(dossierWeb).reduce((s, f) => s + fs.statSync(path.join(dossierWeb, f)).size, 0);
console.log(`Poids du dossier des photos publiées : ${(total / 1024 / 1024).toFixed(1)} Mo (15 Mo au plus).`);
console.log(`Catalogue : ${rel(fichierCatalogue)}`);
console.log(`À recopier dans la feuille (colonne photo) : ${rel(fichierCsv)}`);
const aVoir = Object.entries(catalogue.photos).filter(([, p]) => p.sport === 'inconnu' || !p.plan);
if (aVoir.length) console.log(`\n${aVoir.length} photo(s) à décrire dans le catalogue (sport, plan, point d’intérêt) : ${aVoir.map(([id]) => id).join(', ')}`);
if (total > 15 * 1024 * 1024) problemes.push('Le dossier des photos publiées dépasse 15 Mo : retirez des photos.');
if (problemes.length) { console.log('\nÀ regarder :'); for (const p of problemes) console.log(`  - ${p}`); }
