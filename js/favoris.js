// Équipes et clubs suivis (« favoris »), enregistrés uniquement sur l'appareil.
// Rien n'est envoyé nulle part.
// Une équipe est enregistrée par son identifiant ; un club par « club:<identifiant du club> » : toutes ses équipes
// sont suivies, y compris une équipe qui arrive plus tard.

const CLE = 'yanasports-favoris';
export const cleClub = id => `club:${id}`;

export function lireFavoris() {
  try { return new Set(JSON.parse(localStorage.getItem(CLE)) || []); } catch { return new Set(); }
}
function ecrire(f) {
  try { localStorage.setItem(CLE, JSON.stringify([...f])); } catch { /* mémoire indisponible */ }
}

export const suivie = (favoris, equipe) => !!equipe && (favoris.has(equipe.id) || (!!equipe.club && favoris.has(cleClub(equipe.club.id))));
export const clubSuivi = (favoris, club) => favoris.has(cleClub(club.id)) || club.equipes.every(e => favoris.has(e.id));

// Ajoute ou retire une équipe. Si tout le club était suivi, ses autres équipes restent suivies.
export function changerEquipe(favoris, equipe) {
  const f = new Set(favoris);
  if (!suivie(f, equipe)) return f.add(equipe.id);
  if (equipe.club && f.delete(cleClub(equipe.club.id))) for (const e of equipe.club.equipes) f.add(e.id);
  f.delete(equipe.id);
  return f;
}
// Ajoute ou retire un club entier.
export function changerClub(favoris, club) {
  const f = new Set(favoris), suivi = clubSuivi(f, club);
  for (const e of club.equipes) f.delete(e.id);
  if (suivi) f.delete(cleClub(club.id)); else f.add(cleClub(club.id));
  return f;
}
// Équipes renommées (config/clubs.json « anciens_identifiants ») : l'ancien identifiant devient le nouveau.
export function renommer(favoris, anciens = {}) {
  return new Set([...favoris].map(id => (Object.hasOwn(anciens, id) ? anciens[id] : id)));
}

export function basculerFavori(equipe) { const f = changerEquipe(lireFavoris(), equipe); ecrire(f); return suivie(f, equipe); }
export function basculerClub(club) { const f = changerClub(lireFavoris(), club); ecrire(f); return clubSuivi(f, club); }
export function mettreAJourFavoris(anciens) {
  const avant = lireFavoris(), apres = renommer(avant, anciens);
  if ([...avant].some(id => !apres.has(id))) ecrire(apres);
  return apres;
}
