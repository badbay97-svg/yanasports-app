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
// La feuille Google est seulement lue, jamais modifiée.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ecrireCsv, lireCsv, estEquipeDemo } from './logos-commun.mjs';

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
  { regles, sources: { ...sources, competitions_masquees: [] } });

// ── 2. Une ligne par équipe ──
export const COLONNES_ATTENDUS = ['id_equipe', 'equipe', 'nom_court', 'sport', 'categorie', 'competitions', 'fichier_attendu', 'statut'];
const competitionsDe = new Map();
for (const m of M.matchs) for (const c of [m.domicile, m.exterieur]) {
  if (!c.equipe) continue;
  if (!competitionsDe.has(c.equipe.id)) competitionsDe.set(c.equipe.id, new Set());
  competitionsDe.get(c.equipe.id).add(m.competition.nom);
}
const NOMS_SPORT = Object.fromEntries(M.sports.map(s => [s.id, s.nom]));
// Fichier attendu : l'identifiant de l'équipe (déjà en minuscules sans accent), dans logos/originaux/
const present = id => fs.existsSync(R('logos', `${id}.webp`)) || fs.existsSync(R('logos', `${id}.svg`))
  || (fs.existsSync(R('logos/originaux')) && fs.readdirSync(R('logos/originaux')).some(f => f.replace(/\.[^.]+$/, '') === id));
const equipes = [...M.equipes.values()].filter(e => !estEquipeDemo(e)).sort((a, b) => a.id.localeCompare(b.id));
const lignes = equipes.map(e => ({
  id_equipe: e.id, equipe: e.nom, nom_court: e.nomCourt && e.nomCourt !== e.nom ? e.nomCourt : '',
  sport: NOMS_SPORT[e.sportId] || e.sportId || '', categorie: e.categorie || '',
  competitions: [...(competitionsDe.get(e.id) || [])].sort().join(' ; '),
  fichier_attendu: e.id, statut: present(e.id) ? 'present' : 'manquant',
}));
fs.mkdirSync(R('logos'), { recursive: true });
fs.writeFileSync(R('logos/ATTENDUS.csv'), ecrireCsv(COLONNES_ATTENDUS, lignes));

const n = s => lignes.filter(l => l.statut === s).length;
console.log(`Équipes : ${origineEquipes}${nbLignes(matchsTexte) ? ', complété par l’onglet Matchs' : ''}.`);
console.log(`logos/ATTENDUS.csv : ${lignes.length} équipes — ${n('present')} logo(s) présent(s), ${n('manquant')} manquant(s).`);
for (const r of remarques) console.log(`  ⚠ ${r}`);
