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
// Voile : pour chaque photo, la luminosité de la zone où se pose le texte (bas de l'image, percentile 95)
// est mesurée sur les images produites, et le voile vert nuit nécessaire est écrit dans le catalogue
// (« voile » : 0,15 pour une photo sombre, jusqu'à 0,7 pour une photo très claire).
//   node outils/preparer-photos.mjs --voiles     → mesure seulement, à partir de photos/web/ (sans les originaux)
// Cadrage réglé à la main : config/photos-cadrage.json (x, y, zoom par photo ; page exemples/cadrage.html) passe avant
// le point d'intérêt du catalogue. Le réglage utilisé est noté dans le catalogue (« recadrage »).
// Photo entière en 1200 et 480 px (« plein ») : sert à la page de réglage, et à l'application tant qu'un nouveau
// réglage n'a pas été repris ici.
// Options (pour les essais) : --originaux DOSSIER --sortie DOSSIER --catalogue FICHIER --csv FICHIER --cadrage FICHIER --prefixe photos/web

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fusionnerCadrage } from '../js/photos.js';
import { EXTENSIONS, estLogo, idPhoto, planDecoupes, planPleins, debutZoneTexte, PLEIN, cadre, lireExif, fusionnerCatalogue, csvPhotos, creditSuggere,
  LARGEUR_MIN_GRAND, FORMATS, texteUsage, conversionHeic, valeursParDefaut, luminanceZoneTexte, voileNecessaire } from './photos-commun.mjs';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = (nom, defaut) => { const i = args.indexOf(`--${nom}`); return i >= 0 && args[i + 1] ? args[i + 1] : defaut; };
const dossierOriginaux = path.resolve(option('originaux', path.join(racine, 'photos/originaux')));
const dossierWeb = path.resolve(option('sortie', path.join(racine, 'photos/web')));
const fichierCatalogue = path.resolve(option('catalogue', path.join(racine, 'photos/catalogue.json')));
const fichierCsv = path.resolve(option('csv', path.join(racine, 'donnees-a-coller/photos.csv')));
const fichierCadrage = path.resolve(option('cadrage', path.join(racine, 'config/photos-cadrage.json')));
const cadrage = fs.existsSync(fichierCadrage) ? JSON.parse(fs.readFileSync(fichierCadrage, 'utf8')) : {};
const prefixe = option('prefixe', 'photos/web').replace(/\/+$/, '');

let sharp;
try { sharp = (await import('sharp')).default; }
catch {
  console.error('L’outil d’images « sharp » n’est pas installé sur cet ordinateur.');
  console.error('Dans le dossier yanasports-app, lancez une fois :  npm install');
  process.exit(1);
}

// Luminosité de la zone de texte (percentile 95) sur chaque format produit : la plus forte compte
// (p : fiche de la photo, avec son réglage à la main ; adresse : fichier d'une variante)
async function mesurerVoile(p, adresse) {
  let y = 0;
  for (const [format, liste] of Object.entries(p.formats || {})) {
    if (format === PLEIN || !liste.length) continue;
    const f = adresse(liste.slice().sort((a, b) => b.largeur - a.largeur)[0]);
    if (!fs.existsSync(f)) continue;
    const { data, info } = await sharp(f).resize({ width: 320, withoutEnlargement: true }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    y = Math.max(y, luminanceZoneTexte(data, info.width, info.height, info.channels, debutZoneTexte(p, format)));
  }
  const luminance_texte = Math.round(y * 1000) / 1000; // le voile suit la valeur écrite, pas la valeur avant arrondi
  return { luminance_texte, voile: voileNecessaire(luminance_texte), voile_mesure: { ...p.point_interet, zoom: p.zoom || 1 } };
}

// Mode --voiles : mesure à partir des images déjà publiées (photos/web/), sans les originaux
if (args.includes('--voiles')) {
  const cat = JSON.parse(fs.readFileSync(fichierCatalogue, 'utf8'));
  const regle = fusionnerCadrage(cat, cadrage);
  for (const [id, p] of Object.entries(cat.photos)) {
    const m = await mesurerVoile(regle.photos[id], v => path.join(racine, v.fichier));
    p.voile = m.voile; p.luminance_texte = m.luminance_texte; p.voile_mesure = m.voile_mesure;
    console.log(`  ${id.padEnd(40)} luminosité du bas ${m.luminance_texte.toFixed(3)} → voile ${m.voile.toFixed(2)}${m.voile > 0.7 ? '  (au-dessus de 0,7 : photo très claire)' : ''}`);
  }
  // L'ordre des clés reste celui du catalogue ; voile et luminance_texte avant poids_ko et formats
  for (const p of Object.values(cat.photos)) {
    const { poids_ko, formats, ...reste } = p;
    for (const k of Object.keys(p)) delete p[k];
    Object.assign(p, reste, { poids_ko, formats });
  }
  fs.writeFileSync(fichierCatalogue, JSON.stringify(cat, null, 2) + '\n');
  console.log(`Voiles écrits dans ${path.relative(process.cwd(), fichierCatalogue)}`);
  process.exit(0);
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
  // Réglage à la main (config/photos-cadrage.json), sinon point d'intérêt du catalogue, sinon centre
  const depart = { photos: { [id]: { point_interet: avant.point_interet || valeursParDefaut(chemin).point_interet } } };
  const regle = fusionnerCadrage(depart, cadrage).photos[id];
  const point = regle.point_interet, zoom = regle.zoom || 1;
  const recadrage = regle.recadrage ? { x: point.x, y: point.y, zoom } : null;

  // Qualité : « petite » se mesure ; « sombre » est proposée si la photo est très foncée ; « floue » s'écrit à la main
  let qualiteMesuree = largeur < LARGEUR_MIN_GRAND ? 'petite' : 'ok';
  if (qualiteMesuree === 'ok') {
    const stats = await sharp(source).rotate().resize(256).greyscale().stats();
    if (stats.channels[0].mean < 45) qualiteMesuree = 'sombre';
  }
  if (qualiteMesuree === 'sombre' && avant.fond_nuit) qualiteMesuree = 'ok'; // photo de nuit au visage bien éclairé, vérifiée à la main
  const qualite = qualiteMesuree === 'petite' ? 'petite' : (['floue', 'sombre'].includes(avant.qualite) ? avant.qualite : qualiteMesuree);

  const plan = planDecoupes(id, largeur, hauteur, { qualite, banniere: (avant.usages || []).includes('banniere') });
  const formats = {};
  let octets = 0;
  // Pixels redressés, décodés une seule fois (pas de double compression), sans aucune métadonnée
  const { data: pixels, info } = await sharp(source).rotate().raw().toBuffer({ resolveWithObject: true });
  const brute = { raw: { width: info.width, height: info.height, channels: info.channels } };
  for (const d of plan) {
    const zone = cadre(info.width, info.height, FORMATS[d.format].ratio, point, zoom);
    const pipeline = sharp(pixels, brute).extract(zone).resize(d.largeur, d.hauteur, { fit: 'fill' });
    const res = await ecrireWebp(pipeline, path.join(dossierWeb, d.nom), d.poidsMax);
    octets += res.octets;
    if (res.depasse) problemes.push(`${d.nom} : ${Math.round(res.octets / 1024)} Ko, au-dessus de ${d.poidsMax} Ko.`);
    (formats[d.format] ||= []).push({ fichier: `${prefixe}/${d.nom}`, largeur: d.largeur, hauteur: d.hauteur });
  }
  // Photo entière, réduite
  const pleins = planPleins(id, info.width, info.height);
  for (const d of pleins) {
    const res = await ecrireWebp(sharp(pixels, brute).resize(d.largeur, d.hauteur, { fit: 'fill' }), path.join(dossierWeb, d.nom), d.poidsMax);
    (formats[PLEIN] ||= []).push({ fichier: `${prefixe}/${d.nom}`, largeur: d.largeur, hauteur: d.hauteur });
    if (res.depasse) problemes.push(`${d.nom} : ${Math.round(res.octets / 1024)} Ko, au-dessus de ${d.poidsMax} Ko.`);
  }
  // Anciennes découpes de cette photo qui ne servent plus
  const gardes = new Set([...plan, ...pleins].map(d => d.nom));
  for (const f of fs.readdirSync(dossierWeb)) {
    // (« us-sinnamary-basket » ne doit pas effacer « us-sinnamary-basket-f-1 »)
    if (f.startsWith(`${id}-`) && !gardes.has(f) && /^(16x9|4x5|1x1|plein)-\d+\.webp$/.test(f.slice(id.length + 1))) fs.unlinkSync(path.join(dossierWeb, f));
  }
  const poids_ko = Math.round(octets / 1024);
  const mesure = await mesurerVoile({ largeur, hauteur, point_interet: point, zoom, ...(recadrage ? { recadrage } : {}), formats }, v => path.join(dossierWeb, path.basename(v.fichier)));
  entrees.push({ id, original: chemin, largeur, hauteur, qualiteMesuree: qualite, formats, poids_ko, recadrage, ...mesure });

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
console.log(`Poids du dossier des photos publiées : ${(total / 1024 / 1024).toFixed(1)} Mo (40 Mo au plus).`);
console.log(`Catalogue : ${rel(fichierCatalogue)}`);
console.log(`À recopier dans la feuille (colonne photo) : ${rel(fichierCsv)}`);
const aVoir = Object.entries(catalogue.photos).filter(([, p]) => p.sport === 'inconnu' || !p.plan);
if (aVoir.length) console.log(`\n${aVoir.length} photo(s) à décrire dans le catalogue (sport, plan, point d’intérêt) : ${aVoir.map(([id]) => id).join(', ')}`);
if (total > 40 * 1024 * 1024) problemes.push('Le dossier des photos publiées dépasse 40 Mo : retirez des photos.');
if (problemes.length) { console.log('\nÀ regarder :'); for (const p of problemes) console.log(`  - ${p}`); }
