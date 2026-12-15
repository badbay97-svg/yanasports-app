// Futsal Régional 1 : vérification du barème 4-2-1 sur le classement de l'annexe A.
//
// ATTENTION — source NON OFFICIELLE : visuel Instagram marqué « contenu IA », classement après la J9
// (transmis par l'association). Il sert seulement à vérifier l'arithmétique du barème,
// pas à remplir l'application. Seule la ligue fait foi.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const regles = JSON.parse(fs.readFileSync(new URL('../config/regles-classement.json', import.meta.url)));
const { victoire, nul, defaite } = regles.sports.futsal;

// rang, équipe, points, joués, V, N, D, différence (tel qu'affiché sur le visuel)
const ANNEXE_J9 = [
  [1, 'AASK', 28, 9, 6, 1, 2, +10],
  [2, 'AS Golden Stars', 28, 8, 6, 2, 0, +16],
  [3, 'Le Ruban Noir', 26, 9, 4, 5, 0, +15],
  [4, 'Montjoly Futsal Club MFC', 26, 7, 6, 1, 0, +21],
  [5, 'ASC Arc en Ciel Guyanais', 25, 9, 5, 1, 3, +8],
  [6, 'All Stars de la Crick', 24, 9, 5, 0, 4, +14],
  [7, 'A.F BR Kourou', 20, 9, 3, 2, 4, +2],
  [8, 'Zénith Piratsky', 18, 9, 3, 0, 6, -12],
  [9, 'FC Soula', 15, 9, 2, 0, 7, -24],
  [10, 'AFC Cayenne', 15, 9, 2, 0, 7, -12],
  [11, 'NST51', 13, 9, 1, 1, 7, -23],
  [12, 'ASC Agouado', 12, 8, 2, 0, 6, -15],
];

test('Futsal : barème 4-2-1 dans config/regles-classement.json', () => {
  assert.deepEqual([victoire, nul, defaite], [4, 2, 1]);
});

test('Annexe A : V + N + D = joués pour les 12 équipes', () => {
  for (const [, nom, , j, v, n, d] of ANNEXE_J9) assert.equal(v + n + d, j, nom);
});

test('Annexe A : le barème 4-2-1 redonne les points affichés pour 11 équipes sur 12', () => {
  const ecarts = [];
  for (const [, nom, pts, , v, n, d] of ANNEXE_J9) {
    const calcule = v * victoire + n * nul + d * defaite;
    if (calcule !== pts) ecarts.push({ nom, calcule, affiche: pts });
  }
  assert.equal(ecarts.length, 1);
  // ASC Agouado : 2V 0N 6D = 14 points calculés, 12 affichés.
  // Écart inexpliqué, à confirmer (forfait ou pénalité) : aucune règle n'est codée pour ce cas.
  assert.deepEqual(ecarts[0], { nom: 'ASC Agouado', calcule: 14, affiche: 12 });
});

test('Annexe A : la somme des différences de buts est nulle', () => {
  assert.equal(ANNEXE_J9.reduce((s, l) => s + l[7], 0), 0);
});
