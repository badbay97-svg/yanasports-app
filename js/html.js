// Écriture sûre du HTML.
// Tout texte venant de la feuille est « échappé » : impossible d'y glisser du code.
class Brut { constructor(s) { this.s = s; } toString() { return this.s; } }
export const brut = s => new Brut(s);
const echapper = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rendre = v => (v == null || v === false) ? '' : v instanceof Brut ? v.s : Array.isArray(v) ? v.map(rendre).join('') : echapper(v);
export function h(morceaux, ...valeurs) {
  let sortie = morceaux[0];
  valeurs.forEach((v, i) => { sortie += rendre(v) + morceaux[i + 1]; });
  return new Brut(sortie);
}
