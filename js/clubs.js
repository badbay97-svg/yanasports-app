// Noms des équipes et clubs (config/clubs.json).
// 1. Traduit l'écriture de la fédération (« BR KOUROU 3 ») en nom affiché (« BR KOUROU »), par sport et par genre.
// 2. Réunit les équipes d'un même club (sports et genres différents, équipe réserve) sous un identifiant commun.
// La feuille n'est jamais modifiée : un nouveau relevé qui recrée les anciens noms donne le même résultat.

// « BR KOUROU 3 » : un numéro d'un seul chiffre, à part, à la fin. « ASC MATOURY 88 » et « A.S.C. 316 » n'en ont pas.
const NUMERO = /\s+[1-9]$/;
export const sansNumero = nom => String(nom || '').trim().replace(NUMERO, '');
export const aUnNumero = nom => NUMERO.test(String(nom || '').trim());

// normaliser : js/donnees.js (majuscules, accents et points ne comptent pas)
export function lecteurDeNoms(config, normaliser) {
  const table = new Map();
  for (const [sport, genres] of Object.entries((config && config.noms) || {})) {
    for (const [genre, noms] of Object.entries(genres)) {
      for (const [ecriture, cible] of Object.entries(noms)) table.set(`${sport}|${genre}|${normaliser(ecriture)}`, cible);
    }
  }
  const numeros = new Set((config && config.numeros_officiels) || []);
  const cibles = new Set([...table].map(([cle, cible]) => cle.split('|').slice(0, 2).concat(normaliser(cible)).join('|')));
  return (texte, sportId, categorie) => {
    const base = `${sportId}|${categorie || 'masculin'}|`, cle = base + normaliser(texte);
    const nom = table.get(cle) || texte;
    // Numéro jamais classé : affiché tel quel, et signalé
    const aClasser = !!config && aUnNumero(nom) && !numeros.has(sportId) && !table.has(cle) && !cibles.has(cle);
    return { nom, aClasser };
  };
}

// Clubs : colonne « club » de l'onglet Equipes, sinon « clubs » du fichier, sinon le nom sans son numéro.
// Pose eq.club sur chaque équipe et renvoie Map(id du club → { id, nom, logo, equipes }).
export function reunirClubs(equipes, config, normaliser, ordreSports) {
  const connus = new Map(), noms = new Map();
  for (const c of (config && config.clubs) || []) {
    noms.set(c.id, c.nom);
    for (const e of [c.nom, ...(c.ecritures || [])]) connus.set(normaliser(e), c.id);
  }
  const clubs = new Map();
  for (const eq of equipes) {
    const nom = sansNumero(eq.nom), n = normaliser(nom);
    const id = eq.clubEcrit || connus.get(n) || n.replace(/ /g, '-') || eq.id;
    if (!clubs.has(id)) clubs.set(id, { id, nom: noms.get(id) || nom, equipes: [] });
    clubs.get(id).equipes.push(eq);
    eq.club = clubs.get(id);
  }
  const rang = eq => [ordreSports.get(eq.sportId) ?? 99, eq.categorie === 'feminin' ? 1 : 0];
  for (const club of clubs.values()) {
    club.equipes.sort((a, b) => {
      const [sa, ga] = rang(a), [sb, gb] = rang(b);
      return sa - sb || ga - gb || a.nom.localeCompare(b.nom, 'fr', { numeric: true });
    });
    // Un club = un logo : une équipe sans logo prend celui d'une autre équipe du club (même sport d'abord)
    const avec = club.equipes.filter(e => e.logo);
    for (const e of club.equipes) {
      if (e.logo || !avec.length) continue;
      const source = avec.find(x => x.sportId === e.sportId) || avec[0];
      e.logo = /^(oui|yes|1|x|vrai|true)$/i.test(source.logo) ? `${source.id}.webp` : source.logo;
    }
    club.logo = avec.length ? (/^(oui|yes|1|x|vrai|true)$/i.test(avec[0].logo) ? `${avec[0].id}.webp` : avec[0].logo) : '';
    // Un logo par sport, affichés ensemble (config « logos_groupes »)
    const groupe = ((config && config.logos_groupes) || {})[club.id] || [];
    club.logos = groupe.map(id => club.equipes.find(e => e.id === id && e.logo)).filter(Boolean);
  }
  return clubs;
}
