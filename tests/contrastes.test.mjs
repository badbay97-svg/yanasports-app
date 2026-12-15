// Vérifie que chaque couple texte / fond de la feuille de style atteint 4,5:1 (norme WCAG AA).
import test from 'node:test';
import assert from 'node:assert/strict';

const lum = hex => {
  const [r, g, b] = hex.replace('#', '').match(/../g).map(x => parseInt(x, 16) / 255)
    .map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const COUPLES = [
  ['texte sur carte', '#1a1a1a', '#ffffff'],
  ['texte secondaire sur carte', '#4a4a4a', '#ffffff'],
  ['texte secondaire sur fond', '#4a4a4a', '#f4f5f2'],
  ['titre blanc sur en-tête vert', '#ffffff', '#0b5137'],
  ['lien vert sur fond', '#0b5137', '#f4f5f2'],
  ['badge Terminé', '#0b5137', '#e3f1ea'],
  ['badge En cours', '#a3170f', '#fde8e7'],
  ['badge Reporté/Annulé', '#8a3800', '#fdebd3'],
  ['badge Forfait', '#1d4ed8', '#e6edfc'],
  ['badge À venir', '#1a1a1a', '#eceeea'],
  ['équipe inconnue', '#8a3800', '#ffffff'],
  ['encart écart', '#5c2600', '#fdebd3'],
  ['encart conforme', '#0a3d2a', '#e3f1ea'],
  ['bandeau hors ligne', '#4d3b00', '#fff7d6'],
  ['badge Bientôt disponible', '#4a4a4a', '#eceeea'],
  ['tuile sport bientôt', '#1a1a1a', '#f7f8f5'],
  ['onglet inactif', '#4a4a4a', '#ffffff'],
  ['segment inactif', '#1a1a1a', '#eceeea'],
  ['étoile équipe suivie (carte)', '#6b5200', '#ffffff'],
  ['étoile équipe suivie (ligne surlignée)', '#6b5200', '#fff6d1'],
  ['texte ligne surlignée', '#1a1a1a', '#fff6d1'],
  ['message passager', '#ffffff', '#1a1a1a'],
  ['bouton plein', '#ffffff', '#0b5137'],
];

for (const [nom, texte, fond] of COUPLES) {
  test(`Contraste ≥ 4,5 : ${nom}`, () => {
    const c = contraste(texte, fond);
    assert.ok(c >= 4.5, `${nom} : ${c.toFixed(2)}:1`);
  });
}

import { COULEURS_PASTILLE } from '../js/composants.js';
test('Pastilles d’équipe : initiales blanches lisibles sur chaque couleur', () => {
  for (const c of COULEURS_PASTILLE) assert.ok(contraste('#ffffff', c) >= 4.5, `${c} : ${contraste('#ffffff', c).toFixed(2)}`);
});
