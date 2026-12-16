#!/usr/bin/env node
// Détoure (retire le fond) une ou plusieurs photos du catalogue, pour les mises en page « découpe »
// (exemples C, E et G de exemples/photos.html). Outil de développement : l'application ne le charge jamais.
//
//   Une seule fois, sur l'ordinateur :   npm install --no-save @imgly/background-removal-node
//   (sinon, si Python est installé :      pip install "rembg[cli]")
//   Puis :                                node outils/detourer-photos.mjs athletisme-2 ara-handball-3 …
//
// Source : l'ORIGINAL de photos/originaux/ (meilleure qualité des bords). S'il n'est pas sur cet ordinateur,
// l'outil s'arrête, sauf avec --depuis-web : il prend alors la plus grande version déjà publiée dans photos/web/
// (4:5 pour une photo en hauteur ou carrée, 16:9 pour une photo en largeur). Aucune image n'est prise sur Internet.
//
// Résultat, pour chaque photo :
//   photos/web/decoupes/<nom>.webp    WebP avec transparence, 800 px de large au plus, moins de 150 Ko
//   captures/decoupes/<nom>.jpg       contrôle : la découpe posée sur fond sombre et sur fond clair
//   photos/catalogue.json             "decoupe": "photos/web/decoupes/<nom>.webp" (et "decoupe_depuis")
//
// REGARDEZ chaque contrôle : cheveux, mains ou ballon coupés ? Retirez la découpe (le contrôle reste) :
//   node outils/detourer-photos.mjs --retirer <nom>
// Les fiches de la page Ailleurs (sportifs) ne sont jamais détourées : refusé par l'outil.
// L'outil ne reconnaît personne : il sépare un premier plan du fond, sans lire les visages.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const DEPUIS_WEB = args.includes('--depuis-web');
const RETIRER = args.includes('--retirer');
const ids = args.filter(a => !a.startsWith('--'));
const fichierCatalogue = path.join(racine, 'photos/catalogue.json');
const dossierDecoupes = path.join(racine, 'photos/web/decoupes');
const dossierControle = path.join(racine, 'captures/decoupes');
export const LARGEUR_MAX = 800;
export const POIDS_MAX_KO = 150;

const catalogue = JSON.parse(fs.readFileSync(fichierCatalogue, 'utf8'));
const enregistrer = () => fs.writeFileSync(fichierCatalogue, JSON.stringify(catalogue, null, 2) + '\n');

if (!ids.length) {
  console.log('Indiquez le nom d’une ou plusieurs photos du catalogue, par exemple :');
  console.log('  node outils/detourer-photos.mjs athletisme-2 ara-handball-3');
  process.exit(0);
}

if (RETIRER) {
  for (const id of ids) {
    const p = catalogue.photos[id];
    if (!p) { console.log(`${id} : inconnue du catalogue`); continue; }
    const f = path.join(dossierDecoupes, `${id}.webp`);
    if (fs.existsSync(f)) fs.unlinkSync(f);
    delete p.decoupe; delete p.decoupe_depuis;
    // L'image de contrôle reste dans captures/decoupes/ : elle montre pourquoi la découpe a été écartée
    console.log(`${id} : découpe retirée (contrôle gardé : captures/decoupes/${id}.jpg)`);
  }
  enregistrer();
  process.exit(0);
}

let sharp;
try { sharp = (await import('sharp')).default; }
catch { console.error('« sharp » manque : lancez une fois  npm install'); process.exit(1); }

// Détourage : @imgly/background-removal-node, sinon rembg (Python), sinon rien
async function moteur() {
  try {
    const { removeBackground } = await import('@imgly/background-removal-node');
    return { nom: '@imgly/background-removal-node', detourer: async png => {
      const blob = await removeBackground(new Blob([png], { type: 'image/png' }), { model: 'medium', output: { format: 'image/png' } });
      return Buffer.from(await blob.arrayBuffer());
    } };
  } catch { /* essai suivant */ }
  try {
    execFileSync('rembg', ['--help'], { stdio: 'ignore' });
    return { nom: 'rembg', detourer: async png => execFileSync('rembg', ['i', '-', '-'], { input: png, maxBuffer: 64 * 1024 * 1024 }) };
  } catch { /* aucun outil */ }
  return null;
}
const m = await moteur();
if (!m) {
  console.error('Aucun outil de détourage sur cet ordinateur.');
  console.error('  npm install --no-save @imgly/background-removal-node     (ou : pip install "rembg[cli]")');
  console.error('Sans détourage, les mises en page utilisent un fondu en dégradé (exemple B).');
  process.exit(1);
}
console.log(`Détourage avec ${m.nom}`);

// Plus grande version publiée : 4:5 pour une photo en hauteur ou carrée, 16:9 pour une photo en largeur
function versionWeb(p) {
  const ordre = p.orientation === 'paysage' ? ['16x9', '4x5', '1x1'] : ['4x5', '16x9', '1x1'];
  for (const f of ordre) {
    const v = (p.formats[f] || []).slice().sort((a, b) => b.largeur - a.largeur)[0];
    if (v && fs.existsSync(path.join(racine, v.fichier))) return v.fichier;
  }
  return null;
}

fs.mkdirSync(dossierDecoupes, { recursive: true });
fs.mkdirSync(dossierControle, { recursive: true });
for (const id of ids) {
  const p = catalogue.photos[id];
  if (!p) { console.log(`✗ ${id} : inconnue du catalogue`); continue; }
  if (p.sportif_suggere && (p.usages || []).includes('fiche') && !(p.usages || []).includes('equipe')) {
    console.log(`✗ ${id} : photo de fiche d’un sportif (page Ailleurs), jamais détourée`); continue;
  }
  const original = path.join(racine, 'photos/originaux', p.original || '');
  let source, depuis;
  if (p.original && fs.existsSync(original)) { source = original; depuis = 'original'; }
  else if (DEPUIS_WEB && versionWeb(p)) { depuis = versionWeb(p); source = path.join(racine, depuis); }
  else { console.log(`✗ ${id} : original absent de photos/originaux/ (ajoutez --depuis-web pour partir de la version publiée)`); continue; }

  // Image redressée, ramenée à 1600 px au plus (assez pour 800 px de découpe), sans métadonnées
  const png = await sharp(source).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).png().toBuffer();
  const detoure = await m.detourer(png);
  // Bords transparents retirés, 800 px de large au plus
  const rogne = await sharp(detoure).trim({ threshold: 1 }).toBuffer();
  const pipeline = sharp(rogne).resize({ width: LARGEUR_MAX, withoutEnlargement: true });
  let buf;
  for (let q = 82; q >= 40; q -= 6) {
    buf = await pipeline.clone().webp({ quality: q, alphaQuality: 90, effort: 5 }).toBuffer();
    if (buf.length <= POIDS_MAX_KO * 1024) break;
  }
  const sortie = path.join(dossierDecoupes, `${id}.webp`);
  fs.writeFileSync(sortie, buf);
  const meta = await sharp(buf).metadata();

  // Contrôle : sur vert nuit et sur fond clair, côte à côte
  const h = 520, w = Math.round(meta.width * h / meta.height);
  const vue = await sharp(buf).resize({ height: h }).toBuffer();
  await sharp({ create: { width: w * 2 + 30, height: h + 20, channels: 3, background: '#f4f7ec' } })
    .composite([
      { input: { create: { width: w + 10, height: h + 20, channels: 3, background: '#0b2e17' } }, left: 0, top: 0 },
      { input: vue, left: 5, top: 10 }, { input: vue, left: w + 25, top: 10 },
    ]).jpeg({ quality: 72 }).toFile(path.join(dossierControle, `${id}.jpg`));

  p.decoupe = `photos/web/decoupes/${id}.webp`;
  p.decoupe_depuis = depuis;
  console.log(`✓ ${id} : ${meta.width} × ${meta.height}, ${Math.round(buf.length / 1024)} Ko (depuis ${depuis}) → contrôle captures/decoupes/${id}.jpg`);
}
enregistrer();
console.log('\nRegardez chaque contrôle avant d’utiliser une découpe. Bords abîmés : --retirer <nom>.');
