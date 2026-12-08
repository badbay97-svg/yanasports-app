// Tests automatiques des calculs. Lancer : node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { lireCSV, csvEnObjets } from '../js/csv.js';
import { lireDateUTC, cleJour, heure, dateCourte } from '../js/temps.js';
import { calculerClassement, comparerAvecOfficiel, POINTS_PAR_DEFAUT } from '../js/classement.js';
import { construireModele, normaliser, lireStatut } from '../js/donnees.js';

test('CSV : guillemets, virgules et retours à la ligne', () => {
  const l = lireCSV('a,b,c\r\n1,"x, y","dit ""bonjour"""\n2,"ligne\nsuivante",\n');
  assert.deepEqual(l, [['a', 'b', 'c'], ['1', 'x, y', 'dit "bonjour"'], ['2', 'ligne\nsuivante', '']]);
  const o = csvEnObjets('﻿Id , Nom\nx,Équipe A\n,\n');
  assert.equal(o.length, 1);
  assert.equal(o[0].id, 'x');
  assert.equal(o[0].nom, 'Équipe A');
});

test('Heure de Guyane = UTC - 3, sans heure d’été', () => {
  const d = lireDateUTC('2026-12-09T00:30:00Z'); // 21:30 la veille en Guyane
  assert.equal(heure(d), '21:30');
  assert.equal(cleJour(d), '2026-12-08');
  assert.equal(dateCourte(d), 'mar. 8 déc.');
  const ete = lireDateUTC('2026-07-14T18:00:00Z'); // pas de changement l'été
  assert.equal(heure(ete), '15:00');
  assert.equal(lireDateUTC('pas une date'), null);
  assert.equal(heure(lireDateUTC('2026-12-08 22:00')), '19:00');
});

test('Noms et statuts tolérants', () => {
  assert.equal(normaliser('  Éq. B  '), 'eq b');
  assert.equal(lireStatut('Reporté'), 'reporte');
  assert.equal(lireStatut('à venir'), 'a_venir');
  assert.equal(lireStatut('En cours'), 'en_cours');
  assert.equal(lireStatut('n’importe quoi'), null);
});

// Petit outil : fabrique des matchs pour les tests
const eq = id => ({ id, nom: `Équipe ${id}` });
const E = { A: eq('A'), B: eq('B'), C: eq('C'), D: eq('D') };
const match = (d, e, sd, se, statut = 'termine', forfait = null) =>
  ({ domicile: { equipe: E[d] }, exterieur: { equipe: E[e] }, scoreDom: sd, scoreExt: se, statut, forfait });

test('Football 4-2-1-0 : victoire 4, nul 2, défaite 1, forfait 0', () => {
  const regle = { ...POINTS_PAR_DEFAUT.football, departage: [] };
  const c = calculerClassement([
    match('A', 'B', 2, 0), match('C', 'D', 1, 1), match('A', 'C', 0, 3),
    match('B', 'D', 3, 0, 'forfait', 'ext'),
    match('B', 'C', null, null, 'a_venir'), // ne compte pas
    match('A', 'D', null, null, 'reporte'),  // ne compte pas
  ], regle);
  const pts = Object.fromEntries(c.map(l => [l.equipe.id, l.points]));
  assert.deepEqual(pts, { A: 5, B: 5, C: 6, D: 2 });
  const d = c.find(l => l.equipe.id === 'D');
  assert.equal(d.joues, 2); assert.equal(d.forfaits, 1); assert.equal(d.nuls, 1);
});

test('Départage par confrontation directe', () => {
  const regle = { ...POINTS_PAR_DEFAUT.football, departage: ['points', 'particulier', 'difference'] };
  // A et B à égalité de points ; B a battu A → B devant malgré une moins bonne différence
  const c = calculerClassement([
    match('A', 'C', 9, 0), match('B', 'A', 1, 0), match('C', 'B', 1, 0),
    match('A', 'D', 1, 0), match('B', 'D', 1, 0), match('C', 'D', 0, 5),
  ], regle);
  // A et B : 9 pts (B a battu A) ; C et D : 6 pts (D a battu C)
  assert.deepEqual(c.map(l => l.equipe.id), ['B', 'A', 'D', 'C']);
  const ia = c.findIndex(l => l.equipe.id === 'A'), ib = c.findIndex(l => l.equipe.id === 'B');
  assert.equal(c[ia].points, c[ib].points);
  assert.ok(ib < ia, 'B doit être devant A (victoire directe)');
});

test('Basketball 2-1-0', () => {
  const regle = { ...POINTS_PAR_DEFAUT.basketball, departage: [] };
  const c = calculerClassement([match('A', 'B', 80, 70), match('B', 'A', 60, 0, 'forfait', 'ext')], regle);
  const pts = Object.fromEntries(c.map(l => [l.equipe.id, l.points]));
  assert.deepEqual(pts, { A: 2 + 0, B: 1 + 2 });
});

test('Volley-ball : 3-0/3-1 → 3-0 ; 3-2 → 2-1', () => {
  const regle = { ...POINTS_PAR_DEFAUT.volleyball, departage: [] };
  const c = calculerClassement([match('A', 'B', 3, 1), match('C', 'D', 3, 2), match('B', 'D', 0, 3)], regle);
  const pts = Object.fromEntries(c.map(l => [l.equipe.id, l.points]));
  assert.deepEqual(pts, { A: 3, B: 0, C: 2, D: 1 + 3 });
});

test('Comparaison avec le classement officiel', () => {
  const regle = { ...POINTS_PAR_DEFAUT.football, departage: [] };
  const calc = calculerClassement([match('A', 'B', 1, 0)], regle);
  assert.deepEqual(comparerAvecOfficiel([{ equipe: E.A, rang: 1, points: 4, joues: 1 }, { equipe: E.B, rang: 2, points: 1, joues: 1 }], calc), []);
  const ecarts = comparerAvecOfficiel([{ equipe: E.A, rang: 1, points: 5, joues: 1 }], calc);
  assert.equal(ecarts.length, 2); // écart de points pour A, B absente
});

test('Alias : plusieurs écritures, une seule équipe ; inconnue signalée', () => {
  const M = construireModele({
    Sports: 'id,nom\nfootball,Football\n',
    Competitions: 'id,sport_id,nom\nc1,football,Champ\n',
    Equipes: 'id,sport_id,nom\nfb-a,football,Équipe A\nfb-b,football,Équipe B\n',
    Alias: 'alias,equipe_id\nAS Équipe B,fb-b\n',
    Matchs: 'id,competition_id,date_utc,domicile,exterieur,score_dom,score_ext,statut\n' +
      'm1,c1,2026-12-05T22:00:00Z,EQUIPE A,AS Équipe B,1,0,terminé\n' +
      'm2,c1,2026-12-06T22:00:00Z,Équipe Z,équipe b,,,à venir\n',
  });
  assert.equal(M.matchs[0].domicile.equipe.id, 'fb-a');
  assert.equal(M.matchs[0].exterieur.equipe.id, 'fb-b');
  assert.equal(M.matchs[1].exterieur.equipe.id, 'fb-b');
  assert.equal(M.matchs[1].domicile.equipe, null);
  assert.equal(M.equipes.size, 2, 'aucune équipe créée en silence');
  assert.ok(M.alertes.some(a => a.message.includes('Équipe Z')));
});
