#!/usr/bin/env node
// Logos des clubs — préparation (outil de développement, sur l'ordinateur ; jamais utilisé par l'application).
//
//   node outils/preparer-logos.mjs                    lit la feuille (lecture seule) et écrit logos/ATTENDUS.csv
//   node outils/preparer-logos.mjs --matchs M.csv     utilise un fichier CSV de l'onglet Matchs (sans réseau)
//   node outils/preparer-logos.mjs --hors-ligne       n'utilise que donnees-a-coller/ (aucune requête)
//
// Étape 1 — liste des équipes attendues : logos/ATTENDUS.csv, une ligne par équipe (une équipe présente dans
// plusieurs compétitions n'a qu'une ligne). Sources : l'onglet Equipes s'il est lisible et rempli, sinon
// donnees-a-coller/Equipes.csv, complété par les noms d'équipes de l'onglet Matchs et les alias.
// Les équipes fictives de la démonstration (dossier donnees/) sont écartées.
// Étape 2 — fichiers de logos/originaux/ (déposés ou collectés) rattachés aux équipes : nom = identifiant,
// sinon logos/correspondances.csv (fichier,equipe), sinon rapprochement des noms ; un doute → logos/a-verifier.csv.
// Étape 3 — logos refusés sur la planche (logos/refus.csv) retirés : les initiales reviennent.
// Étape 4 — fabrication : logos/<id>.webp (96 px) et logos/<id>-192.webp (192 px), marges blanches ou
// transparentes retirées, logo centré dans un carré transparent, 8 Ko au plus ; SVG copié après nettoyage.
// Étape 5 — donnees-a-coller/Equipes.csv : colonne du logo remplie (à coller dans l'onglet Equipes).
// Étape 6 — logos/apercu.html : planche de contrôle à ouvrir dans le navigateur.
// La feuille Google est seulement lue, jamais modifiée. Aucun fichier déposé par l'association n'est modifié.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ecrireCsv, lireCsv, estEquipeDemo, attribuerFichiers, lireRefus, typeReel, nettoyerSvg, majColonneLogo, pageApercu, initiales, LARGEUR_MIN } from './logos-commun.mjs';

globalThis.location = globalThis.location || { search: '' };
const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const R = (...p) => path.join(racine, ...p);
const { construireModele, lireOnglet } = await import(new URL('../js/donnees.js', import.meta.url));

const args = process.argv.slice(2);
const option = nom => { const i = args.indexOf(`--${nom}`); return i < 0 ? null : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
const lireJSON = f => JSON.parse(fs.readFileSync(R(f), 'utf8'));
const lireTexte = f => (fs.existsSync(R(f)) ? fs.readFileSync(R(f), 'utf8') : '');
const remarques = [];

// ── 1. Lecture des onglets (Equipes, Alias, Matchs) ──
const sources = lireJSON('config/sources.json');
const regles = lireJSON('config/regles-classement.json');
async function onglet(nom) {
  if (option('hors-ligne')) return '';
  try {
    const r = await lireOnglet(nom, sources);
    return r.absent ? '' : r.texte;
  } catch (e) { remarques.push(`Onglet ${nom} illisible (${e.message}).`); return ''; }
}
const nbLignes = csv => lireCsv(csv).length;
let equipesTexte = await onglet('Equipes'), aliasTexte = await onglet('Alias');
let origineEquipes = 'onglet Equipes de la feuille';
if (!nbLignes(equipesTexte)) {
  equipesTexte = lireTexte('donnees-a-coller/Equipes.csv');
  aliasTexte = nbLignes(aliasTexte) ? aliasTexte : lireTexte('donnees-a-coller/Alias.csv');
  origineEquipes = 'donnees-a-coller/Equipes.csv (l’onglet Equipes est vide ou illisible)';
}
let matchsTexte = '';
if (typeof option('matchs') === 'string') matchsTexte = fs.readFileSync(path.resolve(option('matchs')), 'utf8');
else matchsTexte = await onglet('Matchs');
if (!nbLignes(matchsTexte)) remarques.push('Onglet Matchs non lu : les compétitions de chaque équipe sont inconnues.');

// Toutes les compétitions comptent ici, même celles masquées dans l'application (le logo servira si elles reviennent)
const M = construireModele({ Equipes: equipesTexte, Alias: aliasTexte, Matchs: matchsTexte },
  { regles, clubs: lireJSON('config/clubs.json'), sources: { ...sources, competitions_masquees: [] } });

// ── 2. Une ligne par équipe ──
export const COLONNES_ATTENDUS = ['id_equipe', 'equipe', 'nom_court', 'sport', 'categorie', 'competitions', 'fichier_attendu', 'statut', 'logo', 'original'];
const competitionsDe = new Map();
for (const m of M.matchs) for (const c of [m.domicile, m.exterieur]) {
  if (!c.equipe) continue;
  if (!competitionsDe.has(c.equipe.id)) competitionsDe.set(c.equipe.id, new Set());
  competitionsDe.get(c.equipe.id).add(m.competition.nom);
}
const NOMS_SPORT = Object.fromEntries(M.sports.map(s => [s.id, s.nom]));
const equipes = [...M.equipes.values()].filter(e => !estEquipeDemo(e)).sort((a, b) => a.id.localeCompare(b.id));
const ids = new Set(equipes.map(e => e.id));
fs.mkdirSync(R('logos/originaux'), { recursive: true });

// Fichiers fabriqués lors de la préparation précédente (colonne « logo » de l'ancien ATTENDUS.csv) :
// eux seuls peuvent être remplacés ou supprimés ; tout autre fichier de logos/ est laissé tel quel.
const ancien = lireCsv(lireTexte('logos/ATTENDUS.csv'));
const fabriquesAvant = new Set(ancien.flatMap(l => (l.logo ? [l.logo, l.logo.replace(/\.webp$/, '-192.webp')] : [])));

// ── 3. Rattachement des fichiers déposés ou collectés ──
const IMAGE = /\.(png|jpe?g|webp|svg)$/i;
const originaux = fs.readdirSync(R('logos/originaux')).filter(f => IMAGE.test(f) && !f.startsWith('.'));
// Ancienne façon de faire : logos/<id>.png ou .jpg déposé directement dans logos/ (jamais modifié, sert d'original)
const deposesDirects = fs.readdirSync(R('logos')).filter(f => /\.(png|jpe?g)$/i.test(f) && ids.has(f.replace(/\.[^.]+$/, '')));
if (!fs.existsSync(R('logos/correspondances.csv'))) fs.writeFileSync(R('logos/correspondances.csv'), ecrireCsv(['fichier', 'equipe'], []));
const correspondances = lireCsv(lireTexte('logos/correspondances.csv'));
const pourRapprocher = equipes.map(e => ({ id: e.id, nom: e.nom, nomCourt: e.nomCourt, sport: e.sportId, alias: e.alias || [] }));
const { parEquipe, aVerifier } = attribuerFichiers(originaux, pourRapprocher, correspondances);
for (const f of deposesDirects) {
  const id = f.replace(/\.[^.]+$/, '');
  if (!parEquipe.has(id)) parEquipe.set(id, { fichier: f, comment: 'déposé dans logos/', direct: true });
}
fs.writeFileSync(R('logos/a-verifier.csv'), ecrireCsv(['fichier', 'etat', 'equipes_candidates', 'score'], aVerifier));

// ── 4. Refus de la planche de contrôle ──
const refus = lireRefus(lireTexte('logos/refus.csv'));
const sourcesWeb = new Map(lireCsv(lireTexte('logos/SOURCES.csv')).map(l => [l.fichier.replace(/^logos\/originaux\//, ''), l]));

// ── 5. Fabrication des fichiers affichés ──
let sharp = null;
try { sharp = (await import('sharp')).default; sharp.cache(false); } catch { /* outil d'images absent : signalé plus bas */ }
const POIDS_MAX = 8 * 1024;
async function webp(buf, taille) {
  const base = sharp(buf, { failOn: 'error' }).rotate().trim({ threshold: 12 })
    .resize(taille, taille, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } });
  // Sans perte ou qualité 90 : le plus léger des deux ; s'il dépasse 8 Ko, qualité réduite pas à pas
  const [sansPerte, q90] = [await base.clone().webp({ lossless: true, effort: 6 }).toBuffer(), await base.clone().webp({ quality: 90, alphaQuality: 100, effort: 6 }).toBuffer()];
  let dernier = sansPerte.length <= q90.length ? sansPerte : q90;
  if (dernier.length <= POIDS_MAX) return { donnees: dernier, ok: true };
  for (const q of [80, 70, 60, 50, 40, 30, 24]) {
    dernier = await base.clone().webp({ quality: q, alphaQuality: 90, effort: 6 }).toBuffer();
    if (dernier.length <= POIDS_MAX) return { donnees: dernier, ok: true };
  }
  return { donnees: dernier, ok: false };
}
const logoFinal = new Map(); // id → nom du fichier affiché (dans logos/)
const avertissements = [];
const fabriques = new Set(); // fichiers écrits par l'outil cette fois-ci
const ecrireSiPermis = (nom, donnees) => {
  const f = R('logos', nom);
  if (fs.existsSync(f) && !fabriquesAvant.has(nom)) { avertissements.push(`${nom} existe déjà et n'a pas été fabriqué par l'outil : laissé tel quel.`); return false; }
  if (!fs.existsSync(f) || !fs.readFileSync(f).equals(donnees)) fs.writeFileSync(f, donnees);
  fabriques.add(nom);
  return true;
};
for (const e of equipes) {
  const a = parEquipe.get(e.id);
  if (!a || refus.has(e.id)) continue;
  const chemin = a.direct ? R('logos', a.fichier) : R('logos/originaux', a.fichier);
  const buf = fs.readFileSync(chemin);
  const type = typeReel(buf);
  if (!type) { avertissements.push(`${a.fichier} : pas une image PNG, JPG, WebP ou SVG (premiers octets) — ignoré.`); continue; }
  if (type === 'svg') {
    const propre = nettoyerSvg(buf.toString('utf8'));
    if (!propre) { avertissements.push(`${a.fichier} : SVG refusé (script, image ou lien externe) — ignoré.`); continue; }
    if (ecrireSiPermis(`${e.id}.svg`, Buffer.from(propre, 'utf8'))) logoFinal.set(e.id, `${e.id}.svg`);
    continue;
  }
  if (!sharp) { avertissements.push('Outil d’images absent : lancez « npm install » dans le dossier yanasports-app.'); break; }
  try {
    const meta = await sharp(buf).metadata();
    if ((meta.width || 0) < LARGEUR_MIN) avertissements.push(`${a.fichier} : petite image (${meta.width} px de large) — utilisée quand même, elle sera floue en grand.`);
    const [p, g] = [await webp(buf, 96), await webp(buf, 192)];
    for (const [r, t] of [[p, 96], [g, 192]]) if (!r.ok) avertissements.push(`${e.id} : ${t} px plus lourd que 8 Ko même compressé (${Math.ceil(r.donnees.length / 1024)} Ko).`);
    if (ecrireSiPermis(`${e.id}.webp`, p.donnees)) { ecrireSiPermis(`${e.id}-192.webp`, g.donnees); logoFinal.set(e.id, `${e.id}.webp`); }
  } catch (err) { avertissements.push(`${a.fichier} : image illisible (${err.message}) — ignorée.`); }
}
// Fichiers fabriqués la fois précédente et qui ne servent plus (logo refusé, original retiré) : supprimés
const gardes = new Set([...logoFinal.values()].flatMap(f => [f, f.replace(/\.webp$/, '-192.webp')]));
for (const f of fabriquesAvant) if (!gardes.has(f) && fs.existsSync(R('logos', f))) fs.rmSync(R('logos', f));
// Logos déposés directement en .webp ou .svg dans logos/ sous le nom de l'équipe (non fabriqués) : utilisés tels quels
for (const e of equipes) {
  if (logoFinal.has(e.id) || refus.has(e.id)) continue;
  for (const ext of ['webp', 'svg']) if (fs.existsSync(R('logos', `${e.id}.${ext}`)) && !fabriquesAvant.has(`${e.id}.${ext}`)) { logoFinal.set(e.id, `${e.id}.${ext}`); break; }
}

// ── 6. logos/ATTENDUS.csv ──
const lignes = equipes.map(e => ({
  id_equipe: e.id, equipe: e.nom, nom_court: e.nomCourt && e.nomCourt !== e.nom ? e.nomCourt : '',
  sport: NOMS_SPORT[e.sportId] || e.sportId || '', categorie: e.categorie || '',
  competitions: [...(competitionsDe.get(e.id) || [])].sort().join(' ; '),
  fichier_attendu: e.id, statut: logoFinal.has(e.id) ? 'present' : (refus.has(e.id) ? 'refuse' : 'manquant'),
  logo: fabriques.has(logoFinal.get(e.id)) ? logoFinal.get(e.id) : '', // vide si le fichier affiché a été déposé tel quel
  original: parEquipe.get(e.id)?.fichier || '',
}));
fs.writeFileSync(R('logos/ATTENDUS.csv'), ecrireCsv(COLONNES_ATTENDUS, lignes));

// ── 6 bis. logos/logos.json : liste lue par l'application (identifiant de l'équipe → fichier affiché).
// L'application n'a donc pas besoin de la colonne logo_url de l'onglet Equipes (la feuille n'est jamais modifiée).
const liste = Object.fromEntries([...logoFinal.entries()].sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(R('logos/logos.json'), JSON.stringify(liste, null, 1) + '\n');

// ── 7. donnees-a-coller/Equipes.csv : colonne du logo ──
const csvEquipes = lireTexte('donnees-a-coller/Equipes.csv');
let colonne = '';
if (csvEquipes) {
  const r = majColonneLogo(csvEquipes, new Map(equipes.map(e => [e.id, logoFinal.get(e.id) || ''])));
  colonne = r.colonne;
  if (r.texte !== csvEquipes) fs.writeFileSync(R('donnees-a-coller/Equipes.csv'), r.texte);
  const absents = equipes.filter(e => !lireCsv(csvEquipes).some(l => (l.id_equipe || l.id) === e.id));
  if (absents.length) remarques.push(`${absents.length} équipe(s) vue(s) dans Matchs mais absente(s) de donnees-a-coller/Equipes.csv (non ajoutées) : ${absents.map(e => e.id).join(', ')}.`);
}

// ── 8. Planche de contrôle ──
const { couleurEquipe } = await import(new URL('../js/composants.js', import.meta.url));
const planche = equipes.map(e => {
  const a = parEquipe.get(e.id);
  const web = a && !a.direct ? sourcesWeb.get(a.fichier) : null;
  return {
    id: e.id, nom: e.nom, sport: NOMS_SPORT[e.sportId] || e.sportId, fichier: logoFinal.get(e.id) || '',
    couleur: couleurEquipe(e), initiales: initiales(e.nom), source: web ? web.source || 'web' : '', page: web ? web.page : '', refuse: refus.has(e.id),
  };
});
fs.writeFileSync(R('logos/apercu.html'), pageApercu(planche, { date: new Date().toISOString().slice(0, 10) }));

// ── Bilan ──
const n = s => lignes.filter(l => l.statut === s).length;
const poids = fs.readdirSync(R('logos')).filter(f => /\.(webp|svg|png|jpe?g)$/i.test(f)).reduce((t, f) => t + fs.statSync(R('logos', f)).size, 0)
  + (fs.existsSync(R('logos/demo')) ? fs.readdirSync(R('logos/demo')).reduce((t, f) => t + fs.statSync(R('logos/demo', f)).size, 0) : 0);
console.log(`Équipes : ${origineEquipes}${nbLignes(matchsTexte) ? ', complété par l’onglet Matchs' : ''}.`);
console.log(`logos/ATTENDUS.csv : ${lignes.length} équipes — ${n('present')} avec logo, ${n('manquant')} sans logo, ${n('refuse')} refusé(s).`);
console.log(`Fichiers dans logos/originaux/ : ${originaux.length} — ${aVerifier.length} à vérifier (logos/a-verifier.csv).`);
if (colonne) console.log(`donnees-a-coller/Equipes.csv : colonne « ${colonne} » remplie (${logoFinal.size} logo(s)).`);
console.log(`Poids des logos affichés : ${(poids / 1024).toFixed(0)} Ko${poids > 3 * 1024 * 1024 ? ' — ATTENTION : plus de 3 Mo' : ''}.`);
console.log('Planche de contrôle : ouvrez logos/apercu.html dans le navigateur.');
for (const r of [...remarques, ...avertissements]) console.log(`  ⚠ ${r}`);
