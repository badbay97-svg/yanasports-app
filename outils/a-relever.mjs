#!/usr/bin/env node
// Relevé automatique : quels matchs regarder sur les sites des fédérations ?
//   node outils/a-relever.mjs FEUILLE.csv [--jours 10]
// FEUILLE.csv : export de l'onglet Matchs. Les réglages et config/corrections.json sont appliqués.
// Colonnes : compétition | date | domicile | extérieur (écrits comme dans la feuille, à recopier dans corrections.json) | jour et heure.
// Affiche : 1. les matchs passés sans score, 2. les matchs des prochains jours, 3. les corrections qui ne servent pas.
import fs from 'node:fs';
import { construireModele } from '../js/donnees.js';
import * as T from '../js/temps.js';

const args = process.argv.slice(2), i = args.indexOf('--jours');
const jours = i >= 0 ? Number(args[i + 1]) : 10;
const lire = f => JSON.parse(fs.readFileSync(new URL(`../config/${f}.json`, import.meta.url), 'utf8'));
const [regles, sources, clubs, corrections, lieux] = ['regles-classement', 'sources', 'clubs', 'corrections', 'lieux'].map(lire);
const M = construireModele({ Matchs: fs.readFileSync(args[0], 'utf8') }, { regles, sources, clubs, corrections, lieux });
const auj = T.cleJour(T.maintenant()), ligne = m => `${m.feuille.competition} | ${m.feuille.date} | ${m.feuille.domicile} | ${m.feuille.exterieur} | joué le ${T.cleJour(m.date)} à ${T.heure(m.date)}${m.statut === 'a_venir' ? '' : ` (${m.statut})`}`;
const ouverts = M.matchs.filter(m => m.date && m.statut === 'a_venir').sort((a, b) => a.date - b.date);
const passes = ouverts.filter(m => m.date < T.maintenant()), suite = ouverts.filter(m => m.date >= T.maintenant() && T.cleJour(m.date) <= T.decalerJour(auj, jours));
console.log(`Guyane : ${auj} ${T.heure(T.maintenant())}\n\n${passes.length} match(s) passé(s) sans score\n${passes.map(ligne).join('\n')}`);
console.log(`\n${suite.length} match(s) dans les ${jours} jours\n${suite.map(ligne).join('\n')}`);
const sansJour = M.matchs.filter(m => !m.date && m.statut === 'a_venir');
console.log(`\n${sansJour.length} match(s) sans jour fixé : demander la date et l'heure\n${sansJour.map(m => `${m.feuille.competition} | ${m.feuille.domicile} | ${m.feuille.exterieur} | ${m.dateTexte}`).join('\n')}`);
const inutiles = M.corrections.filter(c => !c.ligne);
console.log(`\n${inutiles.length} correction(s) sans effet (déjà dans la feuille, ou match introuvable)\n${inutiles.map(c => `${c.competition} | ${c.date} | ${c.domicile} – ${c.exterieur}`).join('\n')}`);
