import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { construireModele } from '../js/donnees.js';
import { calculerClassement } from '../js/classement.js';

const regles = JSON.parse(fs.readFileSync(new URL('../config/regles-classement.json', import.meta.url), 'utf8'));
const TETE = 'competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport\n';
const table = (lignes, nom, r = regles) => {
  const M = construireModele({ Matchs: TETE + lignes }, { regles: r, sources: {} });
  const ms = M.matchs.filter(m => m.competition.nom === nom);
  return Object.fromEntries(calculerClassement(ms, ms[0].competition.regle).map(l => [l.equipe.nom, l]));
};

test('Football : 3-1-0 dans toutes les compétitions, points retirés déduits', () => {
  const t = table('Régional 2,2026-12-12,15:45,E.J. BALATE,F.C. OYAPOCK,0,3,terminé [dom:FORFAIT],,football\nRégional 2,2026-09-05,15:45,E.J. BALATE,A.S.C. KARIB,5,3,terminé,,football\n', 'Régional 2');
  const de = n => Object.values(t).find(l => l.equipe.nom.toUpperCase().includes(n));
  assert.equal(de('BALATE').points, 1); // 3 - 2
  assert.equal(de('BALATE').retires, 2);
  assert.equal(de('OYAPOCK').points, 2); // 3 - 1
  assert.equal(de('KARIB').points, 0);
});

test('Résultat retenu : défaite des deux équipes, buts officiels, score affiché inchangé', () => {
  const lignes = 'Régional 3,2026-11-08,15:45,A.S. TOTO-NOTO,E. FILANTE IRACOUBO,1,1,terminé,,football\n';
  const M = construireModele({ Matchs: TETE + lignes }, { regles, sources: {} });
  assert.equal(M.matchs[0].scoreDom, 1);
  const t = Object.values(table(lignes, 'Régional 3'));
  for (const l of t) { assert.equal(l.perdus, 1); assert.equal(l.nuls, 0); assert.equal(l.contre, 3); assert.equal(l.pour, 0); }
});

test('Résultat retenu en futsal : nul pour l’un, pénalité pour l’autre ; une autre date ne change rien', () => {
  const l = d => `Futsal Régional 1,${d},10:00,RUBAN NOIR,A.S.C. AGOUADO,6,0,terminé [ext:PÉNALITÉ],,futsal\n`;
  assert.deepEqual(Object.values(table(l('2026-09-13'), 'Futsal Régional 1')).map(x => x.points), [2, 0]);
  assert.deepEqual(Object.values(table(l('2026-09-14'), 'Futsal Régional 1')).map(x => x.points), [4, 0]);
});
