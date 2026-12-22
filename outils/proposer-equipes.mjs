// Propose le contenu des onglets Equipes et Alias à partir des noms écrits dans Matchs.
// LECTURE SEULE : la feuille n'est pas modifiée. Le résultat est écrit dans deux fichiers à vérifier,
// puis à importer vous-même dans la feuille (voir donnees-a-coller/LISEZMOI.md) :
//   donnees-a-coller/Equipes.csv   (colonnes de modeles/Equipes.csv)
//   donnees-a-coller/Alias.csv     (colonnes de modeles/Alias.csv)
//
//   node outils/proposer-equipes.mjs              → lit la feuille (adresses de config/sources.json)
//   node outils/proposer-equipes.mjs Matchs.csv   → lit un fichier CSV de l'onglet Matchs
//
// Les identifiants proposés sont ceux que l'application utilise déjà quand Equipes est vide :
// les équipes suivies par les visiteurs (« Mes équipes ») restent donc suivies après l'import.
// Seules les équipes absentes de l'onglet Equipes actuel sont proposées (compétitions masquées comprises).
// Rien n'est inventé : pas de ville, pas de logo, pas d'accent ajouté. Seuls les noms du futsal R1
// viennent d'une table donnée par l'association (TABLE_FUTSAL_R1 ci-dessous).

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

globalThis.location = globalThis.location || { search: '' };
const racine = new URL('../', import.meta.url);
const { construireModele, lireOnglet, normaliser } = await import(new URL('js/donnees.js', racine));

// Noms donnés par l'association pour le futsal Régional 1 (nom écrit dans Matchs → nom affiché, nom court)
export const TABLE_FUTSAL_R1 = {
  'A. F. C. CAYENNE': ['AFC Cayenne'],
  'A.S. GOLDEN STARS': ['AS Golden Stars'],
  'A.S.C. AGOUADO': ['ASC Agouado'],
  'A.S.C. ARC EN CIEL': ['ASC Arc-en-Ciel Guyanais', 'Arc-en-Ciel'],
  'A.S.C.J.Q.': ['ASCJQ'],
  'AASK': ['AASK'],
  'BR KOUROU': ['BR Kourou'],
  'FC SOULA': ['FC Soula'],
  'MONTJOLY F.C.': ['Montjoly Futsal Club', 'Montjoly FC'],
  'NST51 FUTSAL': ['NST51 Futsal'],
  'RUBAN NOIR': ['Le Ruban Noir'],
  'ZENITH': ['Zénith Piratsky', 'Zénith'],
};

// Sigles de clubs laissés en majuscules (en plus des mots sans voyelle et des mots avec chiffres)
const SIGLES = new Set(['AS', 'ASC', 'AC', 'US', 'FC', 'SC', 'CS', 'CSC', 'JS', 'ES', 'EJ', 'OC', 'RC', 'AJ', 'AF', 'AFC',
  'AOM', 'AASK', 'ASL', 'ASCJQ', 'ASCO', 'ASCFK', 'USL', 'UJ', 'HBC', 'BC', 'VB', 'VBC', 'HB', 'CA', 'SA', 'SCK', 'LCM', 'BR', 'COSMA']);
const PETITS_MOTS = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'sur', 'a']);

// « A.S.C. ARMIRE » → « ASC Armire » ; « LOYOLA O.C » → « Loyola OC » ; « E. FILANTE » → « E. Filante »
export function proposerNom(brut) {
  const jetons = String(brut || '').trim().split(/\s+/).filter(Boolean);
  // 1. Sigles à points : « A.S.C. », « A.S », « O.C », « A.O.M » → « ASC », « AS », « OC », « AOM »
  //    et suites de lettres isolées « A. F. C. » → « AFC ». Une initiale seule (« E. ») reste telle quelle.
  const mots = [];
  for (let i = 0; i < jetons.length; i++) {
    const j = jetons[i];
    if (/^([A-Za-z]\.)+[A-Za-z]?\.?$/.test(j) && j.replace(/\./g, '').length >= 2) { mots.push({ t: j.replace(/\./g, ''), sigle: true }); continue; }
    if (/^[A-Za-z]\.$/.test(j)) {
      let k = i; const lettres = [];
      while (k < jetons.length && /^[A-Za-z]\.$/.test(jetons[k])) lettres.push(jetons[k++][0]);
      if (lettres.length >= 2) { mots.push({ t: lettres.join(''), sigle: true }); i = k - 1; continue; }
      mots.push({ t: j.toUpperCase(), initiale: true }); continue;
    }
    mots.push({ t: j });
  }
  // 2. Majuscules : sigles, mots sans voyelle et mots avec chiffres en capitales ; petits mots en minuscules
  return mots.map(({ t, sigle, initiale }, i) => {
    if (sigle || initiale) return t.toUpperCase();
    const nu = t.replace(/\.$/, '');
    if (/\d/.test(t)) return t.toUpperCase();
    if (SIGLES.has(nu.toUpperCase())) return nu.toUpperCase();
    if (!/[aeiouyAEIOUYÀ-ÿ]/.test(nu)) return nu.toUpperCase();
    const bas = t.toLowerCase();
    if (i > 0 && PETITS_MOTS.has(bas)) return bas;
    return bas.replace(/(^|[-'’])(\p{L})/gu, (x, sep, c) => sep + c.toUpperCase()); // « TOTO-NOTO » → « Toto-Noto »
  }).join(' ');
}

const csv = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const ligneCSV = cols => cols.map(csv).join(',');

// Propositions pour toutes les équipes créées automatiquement (absentes de l'onglet Equipes)
export function proposer(M, clubs = null) {
  const equipes = [], alias = [];
  const auto = [...M.equipes.values()].filter(e => e.automatique)
    .sort((a, b) => a.sportId.localeCompare(b.sportId) || (a.categorie || '').localeCompare(b.categorie || '') || a.nom.localeCompare(b.nom, 'fr'));
  for (const e of auto) {
    const table = e.sportId === 'futsal' ? TABLE_FUTSAL_R1[e.nom] : null;
    const nom = table ? table[0] : proposerNom(e.nom);
    const court = table && table[1] ? table[1] : '';
    equipes.push({ id_equipe: e.id, nom_officiel: nom, nom_court: court, sport: e.sportId, categorie: e.categorie || 'masculin', ville: '', logo_url: '', club: e.club ? e.club.id : '' });
    // Alias seulement si le nom écrit dans Matchs ne se retrouve pas tout seul (majuscules, points et accents ne comptent pas)
    if (![nom, court].some(n => n && normaliser(n) === normaliser(e.nom))) {
      alias.push({ alias: e.nom, id_equipe: e.id, source: 'Nom écrit dans Matchs' });
    }
  }
  // Écritures des fédérations traduites par config/clubs.json (« BR KOUROU 3 » → l'équipe « BR KOUROU » du futsal féminin)
  const parNom = new Map(auto.map(e => [`${e.sportId}|${e.categorie || 'masculin'}|${normaliser(e.nom)}`, e]));
  for (const [sport, genres] of Object.entries((clubs && clubs.noms) || {})) for (const [genre, noms] of Object.entries(genres)) {
    for (const [ecriture, cible] of Object.entries(noms)) {
      const e = parNom.get(`${sport}|${genre}|${normaliser(cible)}`);
      if (e && normaliser(ecriture) !== normaliser(cible)) alias.push({ alias: ecriture, id_equipe: e.id, source: 'Écriture de la fédération' });
    }
  }
  return { equipes, alias };
}

export const COLONNES_EQUIPES = ['id_equipe', 'nom_officiel', 'nom_court', 'sport', 'categorie', 'ville', 'logo_url', 'club'];
export const COLONNES_ALIAS = ['alias', 'id_equipe', 'source'];

// ── Lancement en ligne de commande ──
if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  const lireJSON = f => JSON.parse(fs.readFileSync(new URL(f, racine), 'utf8'));
  const sources = lireJSON('config/sources.json');
  const regles = lireJSON('config/regles-classement.json');
  const clubs = lireJSON('config/clubs.json');
  const textes = {};
  for (const onglet of ['Matchs', 'Equipes', 'Alias']) {
    if (onglet === 'Matchs' && process.argv[2]) { textes.Matchs = fs.readFileSync(process.argv[2], 'utf8'); continue; }
    try { textes[onglet] = (await lireOnglet(onglet, sources)).texte; }
    catch (e) { if (onglet === 'Matchs') { console.error(`Impossible de lire Matchs : ${e.message}`); process.exit(1); } }
  }
  // Compétitions masquées comprises : si l'une est réaffichée plus tard, ses équipes seront déjà connues.
  const M = construireModele(textes, { regles, clubs, sources: { ...sources, competitions_masquees: [] } });
  const { equipes, alias } = proposer(M, clubs);
  const dossier = new URL('donnees-a-coller/', racine);
  fs.mkdirSync(dossier, { recursive: true });
  fs.writeFileSync(new URL('Equipes.csv', dossier), [ligneCSV(COLONNES_EQUIPES), ...equipes.map(e => ligneCSV(COLONNES_EQUIPES.map(c => e[c])))].join('\n') + '\n');
  fs.writeFileSync(new URL('Alias.csv', dossier), [ligneCSV(COLONNES_ALIAS), ...alias.map(a => ligneCSV(COLONNES_ALIAS.map(c => a[c])))].join('\n') + '\n');
  console.log(`${equipes.length} équipes proposées → donnees-a-coller/Equipes.csv`);
  console.log(`${alias.length} alias proposés → donnees-a-coller/Alias.csv`);
  console.log('À vérifier avant import : noms sans accent ajouté, villes et logos vides. Voir donnees-a-coller/LISEZMOI.md.');
}
