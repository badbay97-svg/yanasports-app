#!/usr/bin/env node
// Prépare le logo officiel de Yanasports pour l'application (outil de développement, sur l'ordinateur).
//
//   Source : charte/logo.png (ou .jpg / .webp), déposée par l'association. Elle n'est JAMAIS modifiée.
//   Une seule fois : npm install      puis :  node outils/preparer-logo.mjs
//
// Produit, sans redessiner, recolorer ni déformer le logo (proportions gardées, aucun détourage) :
//   (charte/logo-transparent.png, emblème sans fond fourni par l'association, sert aux deux premières s'il existe)
//   charte/logo-80.webp, charte/logo-160.webp   en-tête (40 px de haut, et 80 px pour les écrans denses), À propos, Plus
//   icons/icone-180.png                          icône de l'écran d'accueil de l'iPhone
//   icons/icone-192.png, icons/icone-512.png     icônes de l'application (Android)
//   icons/icone-masquable-512.png                icône « masquable » : logo dans les 80 % du centre (zone sûre)
//   icons/favicon-32.png, icons/favicon-48.png   icône de l'onglet du navigateur
// Les icônes carrées sont complétées par la couleur du fond du logo lui-même (lue dans son coin), jamais une autre.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let sharp;
try { sharp = (await import('sharp')).default; }
catch {
  console.error('L’outil d’images « sharp » n’est pas installé. Dans le dossier yanasports-app, lancez une fois :  npm install');
  process.exit(1);
}

const nomSource = fs.readdirSync(path.join(racine, 'charte')).find(f => /^logo\.(png|jpe?g|webp)$/i.test(f));
if (!nomSource) { console.error('Aucun logo trouvé : déposez charte/logo.png (ou .jpg) puis relancez.'); process.exit(1); }
const source = path.join(racine, 'charte', nomSource);
const avant = fs.readFileSync(source);
const meta = await sharp(avant).metadata();

// Couleur de fond du logo : son pixel en haut à gauche (blanc pour le logo actuel)
const { data } = await sharp(avant).extract({ left: 0, top: 0, width: 1, height: 1 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const fond = { r: data[0], g: data[1], b: data[2], alpha: data[3] / 255 };
const opaque = { ...fond, alpha: 1 };

const sorties = [];
const ecrire = async (pipeline, relatif) => {
  const fichier = path.join(racine, relatif);
  await pipeline.toFile(fichier);
  sorties.push(`${relatif} (${Math.round(fs.statSync(fichier).size / 1024)} Ko)`);
};

// En-tête : la version sans fond de l'association si elle est là ; les icônes gardent le logo sur fond blanc
const transparent = path.join(racine, 'charte/logo-transparent.png');
const sourceEntete = fs.existsSync(transparent) ? fs.readFileSync(transparent) : avant;
// Versions légères pour l'en-tête : hauteur fixe, largeur proportionnelle (aucune déformation)
for (const hauteur of [80, 160]) {
  await ecrire(sharp(sourceEntete).resize({ height: hauteur }).webp({ quality: 90, effort: 6 }), `charte/logo-${hauteur}.webp`);
}

// Icône carrée : le logo entier, centré, dans part × part du carré, complété par la couleur de son propre fond
async function icone(cote, part, relatif) {
  const boite = Math.round(cote * part);
  const logo = await sharp(avant).resize({ width: boite, height: boite, fit: 'inside' }).png().toBuffer();
  const m = await sharp(logo).metadata();
  await ecrire(sharp({ create: { width: cote, height: cote, channels: 4, background: opaque } })
    .composite([{ input: logo, left: Math.round((cote - m.width) / 2), top: Math.round((cote - m.height) / 2) }])
    .flatten({ background: opaque }).png({ compressionLevel: 9 }), relatif);
}
await icone(180, 0.92, 'icons/icone-180.png');
// À la racine : adresse que l'iPhone consulte par défaut
await icone(180, 0.92, 'apple-touch-icon.png');
await icone(180, 0.92, 'apple-touch-icon-precomposed.png');
await icone(192, 0.92, 'icons/icone-192.png');
await icone(512, 0.92, 'icons/icone-512.png');
await icone(512, 0.80, 'icons/icone-masquable-512.png'); // zone sûre : 80 % du centre
await icone(32, 1, 'icons/favicon-32.png');
await icone(48, 1, 'icons/favicon-48.png');

if (!fs.readFileSync(source).equals(avant)) { console.error('Erreur : le fichier source a changé.'); process.exit(1); }
console.log(`Logo source : charte/${nomSource} (${meta.width} × ${meta.height} px), non modifié.`);
for (const s of sorties) console.log(`  ✓ ${s}`);
console.log('Pensez à changer le nom du cache dans sw.js pour que les téléphones prennent les nouvelles icônes.');
