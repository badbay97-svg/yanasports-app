// Équipes suivies (« favoris »), enregistrées uniquement sur l'appareil.
// Rien n'est envoyé nulle part.

const CLE = 'yanasports-favoris';

export function lireFavoris() {
  try { return new Set(JSON.parse(localStorage.getItem(CLE)) || []); } catch { return new Set(); }
}

// Ajoute ou retire une équipe. Renvoie true si l'équipe est maintenant suivie.
export function basculerFavori(id) {
  const f = lireFavoris();
  if (f.has(id)) f.delete(id); else f.add(id);
  try { localStorage.setItem(CLE, JSON.stringify([...f])); } catch { /* mémoire indisponible */ }
  return f.has(id);
}
